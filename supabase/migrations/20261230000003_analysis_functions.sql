-- ============================================================================
-- Scoopy Clear — Phase 3 Migration 0003: Atomic RPCs & Quota Enforcement
-- All functions derive identity strictly from auth.uid() (never client user_id).
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Check per-minute rate limit AND monthly quota using configurable plan limits
--    Default Free plan: 50 analyses/month, 5 requests/minute.
-- ----------------------------------------------------------------------------
create or replace function public.check_analysis_rate_limit()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_plan_id text;
  v_monthly_limit integer;
  v_minute_limit integer;
  v_monthly_used integer;
  v_minute_used integer;
  v_month_start timestamptz;
  v_minute_ago timestamptz;
  v_oldest_in_window timestamptz;
  v_retry_after integer := 0;
begin
  if v_uid is null then
    raise exception 'Authentication required.' using errcode = '28000';
  end if;

  select
    p.plan_id,
    coalesce(p.monthly_quota_override, pl.monthly_analysis_quota),
    coalesce(p.per_minute_limit_override, pl.per_minute_limit)
  into v_plan_id, v_monthly_limit, v_minute_limit
  from public.profiles p
  join public.plans pl on pl.id = p.plan_id
  where p.id = v_uid;

  if v_plan_id is null then
    v_plan_id := 'free';
    v_monthly_limit := 50;
    v_minute_limit := 5;
  end if;

  v_month_start := pg_catalog.date_trunc('month', pg_catalog.now() at time zone 'utc') at time zone 'utc';
  v_minute_ago := pg_catalog.now() - interval '60 seconds';

  select pg_catalog.count(*)::integer
  into v_monthly_used
  from public.analysis_usage_logs l
  where l.user_id = v_uid
    and l.counted_for_monthly_quota = true
    and l.created_at >= v_month_start;

  select pg_catalog.count(*)::integer, pg_catalog.min(l.created_at)
  into v_minute_used, v_oldest_in_window
  from public.analysis_usage_logs l
  where l.user_id = v_uid
    and l.counted_for_rate_limit = true
    and l.created_at >= v_minute_ago;

  if v_minute_used >= v_minute_limit then
    if v_oldest_in_window is not null then
      v_retry_after := greatest(
        1,
        pg_catalog.ceil(extract(epoch from ((v_oldest_in_window + interval '60 seconds') - pg_catalog.now())))::integer
      );
    else
      v_retry_after := 60;
    end if;

    return pg_catalog.jsonb_build_object(
      'allowed', false,
      'reason', 'rate_limit_minute',
      'plan_id', v_plan_id,
      'monthly_limit', v_monthly_limit,
      'monthly_used', v_monthly_used,
      'per_minute_limit', v_minute_limit,
      'minute_used', v_minute_used,
      'retry_after_seconds', v_retry_after
    );
  end if;

  if v_monthly_used >= v_monthly_limit then
    return pg_catalog.jsonb_build_object(
      'allowed', false,
      'reason', 'quota_monthly_exceeded',
      'plan_id', v_plan_id,
      'monthly_limit', v_monthly_limit,
      'monthly_used', v_monthly_used,
      'per_minute_limit', v_minute_limit,
      'minute_used', v_minute_used,
      'retry_after_seconds', 0
    );
  end if;

  return pg_catalog.jsonb_build_object(
    'allowed', true,
    'reason', 'ok',
    'plan_id', v_plan_id,
    'monthly_limit', v_monthly_limit,
    'monthly_used', v_monthly_used,
    'per_minute_limit', v_minute_limit,
    'minute_used', v_minute_used,
    'retry_after_seconds', 0
  );
end;
$$;

-- ----------------------------------------------------------------------------
-- 2. Record usage telemetry (prevents client-side tampering with usage logs)
-- ----------------------------------------------------------------------------
create or replace function public.log_analysis_usage(
  p_project_id uuid default null,
  p_model_used text default null,
  p_http_status integer default 200,
  p_error_code text default null,
  p_counted_for_monthly_quota boolean default false,
  p_counted_for_rate_limit boolean default true,
  p_input_char_count integer default 0,
  p_duration_ms integer default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_valid_project_id uuid := null;
  v_log_id uuid;
begin
  if v_uid is null then
    raise exception 'Authentication required.' using errcode = '28000';
  end if;

  if p_project_id is not null then
    select id into v_valid_project_id
    from public.projects
    where id = p_project_id
      and owner_id = v_uid;
  end if;

  insert into public.analysis_usage_logs (
    user_id,
    project_id,
    model_used,
    http_status,
    error_code,
    counted_for_monthly_quota,
    counted_for_rate_limit,
    input_char_count,
    duration_ms
  )
  values (
    v_uid,
    v_valid_project_id,
    p_model_used,
    p_http_status,
    p_error_code,
    coalesce(p_counted_for_monthly_quota, false),
    coalesce(p_counted_for_rate_limit, true),
    least(5000, greatest(0, coalesce(p_input_char_count, 0))),
    case when p_duration_ms is not null and p_duration_ms >= 0 then p_duration_ms else null end
  )
  returning id into v_log_id;

  return v_log_id;
end;
$$;

-- ----------------------------------------------------------------------------
-- 3. Atomically create or update a project with all verified analysis children
-- ----------------------------------------------------------------------------
create or replace function public.save_analysis_project(
  p_project_id uuid default null,
  p_title text default 'Untitled Project',
  p_raw_request text default '',
  p_sufficiency text default 'sufficient',
  p_insufficiency_reason text default '',
  p_model_used text default null,
  p_baseline_snapshot jsonb default null,
  p_verification_stats jsonb default null,
  p_analyzed_at timestamptz default null,
  p_confirmed jsonb default '[]'::jsonb,
  p_unclear jsonb default '[]'::jsonb,
  p_missing jsonb default '[]'::jsonb,
  p_brief_sections jsonb default '[]'::jsonb,
  p_deliverables jsonb default '[]'::jsonb,
  p_questions jsonb default '[]'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_workspace_id uuid;
  v_project_id uuid;
  v_title text;
  v_elem jsonb;
  v_idx integer;
begin
  if v_uid is null then
    raise exception 'Authentication required.' using errcode = '28000';
  end if;

  if pg_catalog.char_length(pg_catalog.btrim(coalesce(p_raw_request, ''))) = 0
     or pg_catalog.char_length(p_raw_request) > 5000 then
    raise exception 'Invalid raw_request length.' using errcode = '22023';
  end if;

  v_title := pg_catalog.left(
    coalesce(nullif(pg_catalog.btrim(p_title), ''), 'Untitled Project'),
    160
  );

  if p_project_id is not null then
    -- Verify ownership before overwriting an existing project on Reanalyse
    select id, workspace_id
    into v_project_id, v_workspace_id
    from public.projects
    where id = p_project_id
      and owner_id = v_uid
    for update;

    if v_project_id is null then
      raise exception 'Project not found or access denied.' using errcode = '42501';
    end if;

    update public.projects
    set
      title = v_title,
      raw_request = p_raw_request,
      sufficiency = p_sufficiency,
      insufficiency_reason = coalesce(p_insufficiency_reason, ''),
      model_used = p_model_used,
      baseline_snapshot = p_baseline_snapshot,
      verification_stats = p_verification_stats,
      analyzed_at = coalesce(p_analyzed_at, pg_catalog.now()),
      updated_at = pg_catalog.now()
    where id = v_project_id
      and owner_id = v_uid;

    delete from public.project_requirements where project_id = v_project_id;
    delete from public.project_brief_sections where project_id = v_project_id;
    delete from public.project_deliverables where project_id = v_project_id;
    delete from public.project_questions where project_id = v_project_id;
  else
    -- Ensure user's personal workspace exists
    select id into v_workspace_id
    from public.workspaces
    where owner_id = v_uid
      and is_personal = true
    order by created_at asc
    limit 1;

    if v_workspace_id is null then
      insert into public.workspaces (owner_id, name, slug, is_personal)
      values (v_uid, 'Personal Workspace', 'personal', true)
      returning id into v_workspace_id;
    end if;

    insert into public.projects (
      workspace_id,
      owner_id,
      title,
      raw_request,
      status,
      sufficiency,
      insufficiency_reason,
      model_used,
      baseline_snapshot,
      verification_stats,
      analyzed_at
    )
    values (
      v_workspace_id,
      v_uid,
      v_title,
      p_raw_request,
      'draft',
      p_sufficiency,
      coalesce(p_insufficiency_reason, ''),
      p_model_used,
      p_baseline_snapshot,
      p_verification_stats,
      coalesce(p_analyzed_at, pg_catalog.now())
    )
    returning id into v_project_id;
  end if;

  -- Insert Confirmed requirements
  v_idx := 0;
  for v_elem in select * from pg_catalog.jsonb_array_elements(coalesce(p_confirmed, '[]'::jsonb))
  loop
    insert into public.project_requirements (
      project_id, kind, category, title, description, source_quote, start_index, end_index, sort_order
    )
    values (
      v_project_id,
      'confirmed',
      coalesce(v_elem ->> 'category', 'Requirement'),
      coalesce(v_elem ->> 'title', 'Confirmed Requirement'),
      v_elem ->> 'description',
      v_elem ->> 'sourceQuote',
      case when (v_elem ? 'startIndex') and pg_catalog.jsonb_typeof(v_elem -> 'startIndex') = 'number'
           then (v_elem ->> 'startIndex')::integer else null end,
      case when (v_elem ? 'endIndex') and pg_catalog.jsonb_typeof(v_elem -> 'endIndex') = 'number'
           then (v_elem ->> 'endIndex')::integer else null end,
      v_idx
    );
    v_idx := v_idx + 1;
  end loop;

  -- Insert Unclear requirements
  v_idx := 0;
  for v_elem in select * from pg_catalog.jsonb_array_elements(coalesce(p_unclear, '[]'::jsonb))
  loop
    insert into public.project_requirements (
      project_id, kind, title, why_unclear, clarification_needed, source_quote, start_index, end_index, sort_order
    )
    values (
      v_project_id,
      'unclear',
      coalesce(v_elem ->> 'title', 'Unclear Requirement'),
      v_elem ->> 'whyUnclear',
      v_elem ->> 'clarificationNeeded',
      v_elem ->> 'sourceQuote',
      case when (v_elem ? 'startIndex') and pg_catalog.jsonb_typeof(v_elem -> 'startIndex') = 'number'
           then (v_elem ->> 'startIndex')::integer else null end,
      case when (v_elem ? 'endIndex') and pg_catalog.jsonb_typeof(v_elem -> 'endIndex') = 'number'
           then (v_elem ->> 'endIndex')::integer else null end,
      v_idx
    );
    v_idx := v_idx + 1;
  end loop;

  -- Insert Missing decisions (source_quote strictly NULL)
  v_idx := 0;
  for v_elem in select * from pg_catalog.jsonb_array_elements(coalesce(p_missing, '[]'::jsonb))
  loop
    insert into public.project_requirements (
      project_id, kind, title, why_it_matters, status_label, source_quote, sort_order
    )
    values (
      v_project_id,
      'missing',
      coalesce(v_elem ->> 'title', 'Missing Decision'),
      v_elem ->> 'whyItMatters',
      coalesce(nullif(v_elem ->> 'statusLabel', ''), 'To be confirmed'),
      null,
      v_idx
    );
    v_idx := v_idx + 1;
  end loop;

  -- Insert Brief sections
  v_idx := 0;
  for v_elem in select * from pg_catalog.jsonb_array_elements(coalesce(p_brief_sections, '[]'::jsonb))
  loop
    insert into public.project_brief_sections (
      project_id, section_key, title, content, badge, badge_label, rows, sort_order
    )
    values (
      v_project_id,
      coalesce(nullif(v_elem ->> 'id', ''), 'section-' || (v_idx + 1)::text),
      coalesce(v_elem ->> 'title', 'Section ' || (v_idx + 1)::text),
      coalesce(v_elem ->> 'content', ''),
      coalesce(nullif(v_elem ->> 'badge', ''), 'none'),
      v_elem ->> 'badgeLabel',
      least(10, greatest(2, coalesce((v_elem ->> 'rows')::integer, 2))),
      v_idx
    );
    v_idx := v_idx + 1;
  end loop;

  -- Insert Deliverables
  v_idx := 0;
  for v_elem in select * from pg_catalog.jsonb_array_elements(coalesce(p_deliverables, '[]'::jsonb))
  loop
    insert into public.project_deliverables (
      project_id, name, description, status, evidence, checked, sort_order
    )
    values (
      v_project_id,
      coalesce(v_elem ->> 'name', 'Deliverable'),
      coalesce(v_elem ->> 'description', ''),
      coalesce(nullif(v_elem ->> 'status', ''), 'needs_clarification'),
      nullif(pg_catalog.btrim(coalesce(v_elem ->> 'evidence', '')), ''),
      coalesce((v_elem ->> 'checked')::boolean, false),
      v_idx
    );
    v_idx := v_idx + 1;
  end loop;

  -- Insert Client Questions
  v_idx := 0;
  for v_elem in select * from pg_catalog.jsonb_array_elements(coalesce(p_questions, '[]'::jsonb))
  loop
    insert into public.project_questions (
      project_id, priority, question, why_it_matters, sort_order
    )
    values (
      v_project_id,
      coalesce(nullif(v_elem ->> 'priority', ''), 'medium'),
      coalesce(v_elem ->> 'question', ''),
      coalesce(v_elem ->> 'whyItMatters', ''),
      v_idx
    );
    v_idx := v_idx + 1;
  end loop;

  return v_project_id;
end;
$$;

-- ----------------------------------------------------------------------------
-- 4. Atomically reset editable brief sections back to baseline_snapshot
-- ----------------------------------------------------------------------------
create or replace function public.reset_project_brief_from_baseline(p_project_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_snapshot jsonb;
  v_sections jsonb;
  v_elem jsonb;
  v_idx integer := 0;
begin
  if v_uid is null then
    raise exception 'Authentication required.' using errcode = '28000';
  end if;

  select baseline_snapshot
  into v_snapshot
  from public.projects
  where id = p_project_id
    and owner_id = v_uid
  for update;

  if not found then
    raise exception 'Project not found or access denied.' using errcode = '42501';
  end if;

  v_sections := coalesce(v_snapshot -> 'briefSections', '[]'::jsonb);
  if pg_catalog.jsonb_array_length(v_sections) = 0 then
    return false;
  end if;

  delete from public.project_brief_sections where project_id = p_project_id;

  for v_elem in select * from pg_catalog.jsonb_array_elements(v_sections)
  loop
    insert into public.project_brief_sections (
      project_id, section_key, title, content, badge, badge_label, rows, sort_order
    )
    values (
      p_project_id,
      coalesce(nullif(v_elem ->> 'id', ''), 'section-' || (v_idx + 1)::text),
      coalesce(v_elem ->> 'title', 'Section ' || (v_idx + 1)::text),
      coalesce(v_elem ->> 'content', ''),
      coalesce(nullif(v_elem ->> 'badge', ''), 'none'),
      v_elem ->> 'badgeLabel',
      least(10, greatest(2, coalesce((v_elem ->> 'rows')::integer, 2))),
      v_idx
    );
    v_idx := v_idx + 1;
  end loop;

  return true;
end;
$$;

-- Restrict RPC execute permissions strictly to authenticated role
revoke all on function public.check_analysis_rate_limit() from public, anon;
grant execute on function public.check_analysis_rate_limit() to authenticated;

revoke all on function public.log_analysis_usage(uuid, text, integer, text, boolean, boolean, integer, integer) from public, anon;
grant execute on function public.log_analysis_usage(uuid, text, integer, text, boolean, boolean, integer, integer) to authenticated;

revoke all on function public.save_analysis_project(uuid, text, text, text, text, text, jsonb, jsonb, timestamptz, jsonb, jsonb, jsonb, jsonb, jsonb, jsonb) from public, anon;
grant execute on function public.save_analysis_project(uuid, text, text, text, text, text, jsonb, jsonb, timestamptz, jsonb, jsonb, jsonb, jsonb, jsonb, jsonb) to authenticated;

revoke all on function public.reset_project_brief_from_baseline(uuid) from public, anon;
grant execute on function public.reset_project_brief_from_baseline(uuid) to authenticated;
