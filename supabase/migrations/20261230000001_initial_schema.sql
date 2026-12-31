-- ============================================================================
-- Scoopy Clear — Phase 3 Migration 0001: Initial Schema, Constraints & Triggers
-- Compatible with Supabase SQL Editor and `supabase db push`
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Subscription Plans (configurable quotas for Free, Pro, and future tiers)
-- ----------------------------------------------------------------------------
create table if not exists public.plans (
  id text primary key,
  name text not null,
  monthly_analysis_quota integer not null check (monthly_analysis_quota >= 0),
  per_minute_limit integer not null check (per_minute_limit >= 1),
  max_attachments_per_project integer not null default 3 check (max_attachments_per_project >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now()
);

-- Seed default configurable plan limits (Free: 50/mo, 5/min)
insert into public.plans (id, name, monthly_analysis_quota, per_minute_limit, max_attachments_per_project, is_active)
values
  ('free', 'Free', 50, 5, 3, true),
  ('pro', 'Pro', 500, 20, 20, true)
on conflict (id) do nothing;

-- ----------------------------------------------------------------------------
-- 2. User Profiles (1:1 with auth.users)
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text not null default '',
  avatar_url text,
  preferred_theme text not null default 'light' check (preferred_theme in ('light', 'dark')),
  plan_id text not null default 'free' references public.plans (id),
  monthly_quota_override integer check (monthly_quota_override is null or monthly_quota_override >= 0),
  per_minute_limit_override integer check (per_minute_limit_override is null or per_minute_limit_override >= 1),
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now()
);

create index if not exists idx_profiles_plan_id on public.profiles (plan_id);

-- ----------------------------------------------------------------------------
-- 3. Workspaces (multi-user-ready isolation boundary; personal workspace auto-created)
-- ----------------------------------------------------------------------------
create table if not exists public.workspaces (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  name text not null check (pg_catalog.char_length(pg_catalog.btrim(name)) between 1 and 120),
  slug text not null check (pg_catalog.char_length(pg_catalog.btrim(slug)) between 1 and 120),
  is_personal boolean not null default true,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  unique (owner_id, slug)
);

create index if not exists idx_workspaces_owner_id on public.workspaces (owner_id);

-- ----------------------------------------------------------------------------
-- 4. Projects (saved AI analysis sessions + immutable baseline snapshot)
-- ----------------------------------------------------------------------------
create table if not exists public.projects (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  owner_id uuid not null references public.profiles (id) on delete cascade,
  title text not null check (pg_catalog.char_length(pg_catalog.btrim(title)) between 1 and 160),
  raw_request text not null check (pg_catalog.char_length(raw_request) between 1 and 5000),
  status text not null default 'draft' check (status in ('draft', 'ready', 'archived')),
  sufficiency text check (sufficiency is null or sufficiency in ('sufficient', 'insufficient')),
  insufficiency_reason text not null default '',
  model_used text,
  baseline_snapshot jsonb,
  verification_stats jsonb,
  analyzed_at timestamptz,
  archived_at timestamptz,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now()
);

create index if not exists idx_projects_owner_updated on public.projects (owner_id, updated_at desc);
create index if not exists idx_projects_workspace_created on public.projects (workspace_id, created_at desc);
create index if not exists idx_projects_owner_status on public.projects (owner_id, status);

-- ----------------------------------------------------------------------------
-- 5. Project Requirements (Confirmed, Unclear, Missing)
--    DB-level CHECK guarantees Missing items can NEVER hold invented quotes.
-- ----------------------------------------------------------------------------
create table if not exists public.project_requirements (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  kind text not null check (kind in ('confirmed', 'unclear', 'missing')),
  category text check (
    category is null or category in ('Feature', 'Deliverable', 'Constraint', 'Requirement')
  ),
  title text not null check (pg_catalog.char_length(pg_catalog.btrim(title)) >= 1),
  description text,
  why_unclear text,
  clarification_needed text,
  why_it_matters text,
  status_label text not null default 'To be confirmed',
  source_quote text,
  start_index integer check (start_index is null or start_index >= 0),
  end_index integer check (end_index is null or end_index >= 0),
  sort_order integer not null default 0,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  constraint chk_missing_no_source_quote check (kind <> 'missing' or source_quote is null),
  constraint chk_quote_required_for_grounded check (
    kind = 'missing' or (source_quote is not null and pg_catalog.char_length(pg_catalog.btrim(source_quote)) >= 1)
  ),
  constraint chk_valid_span_bounds check (
    (start_index is null and end_index is null)
    or (start_index is not null and end_index is not null and end_index > start_index)
  )
);

create index if not exists idx_project_requirements_lookup
  on public.project_requirements (project_id, kind, sort_order);

-- ----------------------------------------------------------------------------
-- 6. Project Brief Sections (10 editable sections)
-- ----------------------------------------------------------------------------
create table if not exists public.project_brief_sections (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  section_key text not null check (pg_catalog.char_length(pg_catalog.btrim(section_key)) between 1 and 80),
  title text not null check (pg_catalog.char_length(pg_catalog.btrim(title)) >= 1),
  content text not null default '',
  badge text not null default 'none' check (badge in ('none', 'unclear', 'error')),
  badge_label text,
  rows integer not null default 2 check (rows between 2 and 10),
  sort_order integer not null default 0,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now(),
  unique (project_id, section_key)
);

create index if not exists idx_project_brief_sections_order
  on public.project_brief_sections (project_id, sort_order);

-- ----------------------------------------------------------------------------
-- 7. Project Deliverables Checklist
-- ----------------------------------------------------------------------------
create table if not exists public.project_deliverables (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  name text not null check (pg_catalog.char_length(pg_catalog.btrim(name)) >= 1),
  description text not null default '',
  status text not null default 'needs_clarification' check (
    status in ('confirmed', 'needs_clarification', 'unspecified')
  ),
  evidence text,
  checked boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now()
);

create index if not exists idx_project_deliverables_order
  on public.project_deliverables (project_id, sort_order);

-- ----------------------------------------------------------------------------
-- 8. Project Client Questions (High / Medium / Low)
-- ----------------------------------------------------------------------------
create table if not exists public.project_questions (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  priority text not null check (priority in ('high', 'medium', 'low')),
  question text not null check (pg_catalog.char_length(pg_catalog.btrim(question)) >= 1),
  why_it_matters text not null default '',
  sort_order integer not null default 0,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now()
);

create index if not exists idx_project_questions_lookup
  on public.project_questions (project_id, priority, sort_order);

-- ----------------------------------------------------------------------------
-- 9. Project Attachments Metadata (UI deferred to Phase 4; bucket ready now)
-- ----------------------------------------------------------------------------
create table if not exists public.project_attachments (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  owner_id uuid not null references public.profiles (id) on delete cascade,
  storage_path text not null unique,
  file_name text not null check (pg_catalog.char_length(pg_catalog.btrim(file_name)) between 1 and 255),
  mime_type text not null,
  size_bytes bigint not null check (size_bytes > 0 and size_bytes <= 10485760),
  created_at timestamptz not null default pg_catalog.now()
);

create index if not exists idx_project_attachments_project on public.project_attachments (project_id);
create index if not exists idx_project_attachments_owner on public.project_attachments (owner_id);

-- ----------------------------------------------------------------------------
-- 10. Analysis Usage Logs (server-side quota & rate-limit telemetry)
--     Stores NO raw client request text and NO API keys.
-- ----------------------------------------------------------------------------
create table if not exists public.analysis_usage_logs (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  project_id uuid references public.projects (id) on delete set null,
  model_used text,
  http_status integer not null,
  error_code text,
  counted_for_monthly_quota boolean not null default false,
  counted_for_rate_limit boolean not null default true,
  input_char_count integer not null default 0 check (input_char_count >= 0 and input_char_count <= 5000),
  duration_ms integer check (duration_ms is null or duration_ms >= 0),
  created_at timestamptz not null default pg_catalog.now()
);

create index if not exists idx_analysis_usage_user_created
  on public.analysis_usage_logs (user_id, created_at desc);

create index if not exists idx_analysis_usage_quota
  on public.analysis_usage_logs (user_id, counted_for_monthly_quota, created_at desc);

-- ----------------------------------------------------------------------------
-- 11. Triggers: updated_at, parent project touch, profile privilege guard, signup
-- ----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := pg_catalog.now();
  return new;
end;
$$;

drop trigger if exists trg_plans_updated_at on public.plans;
create trigger trg_plans_updated_at
  before update on public.plans
  for each row execute function public.set_updated_at();

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists trg_workspaces_updated_at on public.workspaces;
create trigger trg_workspaces_updated_at
  before update on public.workspaces
  for each row execute function public.set_updated_at();

drop trigger if exists trg_projects_updated_at on public.projects;
create trigger trg_projects_updated_at
  before update on public.projects
  for each row execute function public.set_updated_at();

drop trigger if exists trg_project_requirements_updated_at on public.project_requirements;
create trigger trg_project_requirements_updated_at
  before update on public.project_requirements
  for each row execute function public.set_updated_at();

drop trigger if exists trg_project_brief_sections_updated_at on public.project_brief_sections;
create trigger trg_project_brief_sections_updated_at
  before update on public.project_brief_sections
  for each row execute function public.set_updated_at();

drop trigger if exists trg_project_deliverables_updated_at on public.project_deliverables;
create trigger trg_project_deliverables_updated_at
  before update on public.project_deliverables
  for each row execute function public.set_updated_at();

drop trigger if exists trg_project_questions_updated_at on public.project_questions;
create trigger trg_project_questions_updated_at
  before update on public.project_questions
  for each row execute function public.set_updated_at();

-- Keep parent project.updated_at fresh whenever any child item is edited
create or replace function public.touch_parent_project()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_project_id uuid;
begin
  v_project_id := coalesce(new.project_id, old.project_id);
  if v_project_id is not null then
    update public.projects
      set updated_at = pg_catalog.now()
      where id = v_project_id;
  end if;
  return coalesce(new, old);
end;
$$;

drop trigger if exists trg_touch_project_from_requirements on public.project_requirements;
create trigger trg_touch_project_from_requirements
  after insert or update or delete on public.project_requirements
  for each row execute function public.touch_parent_project();

drop trigger if exists trg_touch_project_from_brief on public.project_brief_sections;
create trigger trg_touch_project_from_brief
  after insert or update or delete on public.project_brief_sections
  for each row execute function public.touch_parent_project();

drop trigger if exists trg_touch_project_from_deliverables on public.project_deliverables;
create trigger trg_touch_project_from_deliverables
  after insert or update or delete on public.project_deliverables
  for each row execute function public.touch_parent_project();

drop trigger if exists trg_touch_project_from_questions on public.project_questions;
create trigger trg_touch_project_from_questions
  after insert or update or delete on public.project_questions
  for each row execute function public.touch_parent_project();

-- Prevent authenticated users from self-upgrading plan or quota override columns
create or replace function public.protect_profile_billing_fields()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('authenticated', 'anon') then
    if new.plan_id is distinct from old.plan_id
       or new.monthly_quota_override is distinct from old.monthly_quota_override
       or new.per_minute_limit_override is distinct from old.per_minute_limit_override
       or new.id is distinct from old.id then
      raise exception 'Billing and quota fields cannot be modified by clients.'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_profile_billing_fields on public.profiles;
create trigger trg_protect_profile_billing_fields
  before update on public.profiles
  for each row execute function public.protect_profile_billing_fields();

-- Auto-create profile + personal workspace on new auth.users signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url, plan_id)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    new.raw_user_meta_data ->> 'avatar_url',
    'free'
  )
  on conflict (id) do nothing;

  insert into public.workspaces (owner_id, name, slug, is_personal)
  values (
    new.id,
    'Personal Workspace',
    'personal',
    true
  )
  on conflict (owner_id, slug) do nothing;

  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.touch_parent_project() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
