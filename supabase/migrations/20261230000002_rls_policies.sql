-- ============================================================================
-- Scoopy Clear — Phase 3 Migration 0002: Row Level Security & Storage Policies
-- Default-deny posture: strict per-user isolation enforced inside PostgreSQL.
-- ============================================================================

-- Enable RLS on every public table
alter table public.plans enable row level security;
alter table public.profiles enable row level security;
alter table public.workspaces enable row level security;
alter table public.projects enable row level security;
alter table public.project_requirements enable row level security;
alter table public.project_brief_sections enable row level security;
alter table public.project_deliverables enable row level security;
alter table public.project_questions enable row level security;
alter table public.project_attachments enable row level security;
alter table public.analysis_usage_logs enable row level security;

-- Lock down direct column updates on profiles billing/quota fields
revoke update (plan_id, monthly_quota_override, per_minute_limit_override)
  on public.profiles from anon, authenticated;

-- Lock down direct writes on plans & usage logs from client roles
revoke insert, update, delete on public.plans from anon, authenticated;
revoke insert, update, delete on public.analysis_usage_logs from anon, authenticated;

-- ----------------------------------------------------------------------------
-- 1. plans (read-only for authenticated users)
-- ----------------------------------------------------------------------------
drop policy if exists "Authenticated users can view active plans" on public.plans;
create policy "Authenticated users can view active plans"
  on public.plans for select
  to authenticated
  using (is_active = true);

-- ----------------------------------------------------------------------------
-- 2. profiles (user can view/update/delete only their own profile)
-- ----------------------------------------------------------------------------
drop policy if exists "Users can view own profile" on public.profiles;
create policy "Users can view own profile"
  on public.profiles for select
  to authenticated
  using (id = (select auth.uid()));

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update
  to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

drop policy if exists "Users can delete own profile" on public.profiles;
create policy "Users can delete own profile"
  on public.profiles for delete
  to authenticated
  using (id = (select auth.uid()));

-- ----------------------------------------------------------------------------
-- 3. workspaces (strict owner isolation)
-- ----------------------------------------------------------------------------
drop policy if exists "Users can view own workspaces" on public.workspaces;
create policy "Users can view own workspaces"
  on public.workspaces for select
  to authenticated
  using (owner_id = (select auth.uid()));

drop policy if exists "Users can insert own workspaces" on public.workspaces;
create policy "Users can insert own workspaces"
  on public.workspaces for insert
  to authenticated
  with check (owner_id = (select auth.uid()));

drop policy if exists "Users can update own workspaces" on public.workspaces;
create policy "Users can update own workspaces"
  on public.workspaces for update
  to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

drop policy if exists "Users can delete own non-personal workspaces" on public.workspaces;
create policy "Users can delete own non-personal workspaces"
  on public.workspaces for delete
  to authenticated
  using (owner_id = (select auth.uid()) and is_personal = false);

-- ----------------------------------------------------------------------------
-- 4. projects (strict owner + workspace ownership check)
-- ----------------------------------------------------------------------------
drop policy if exists "Users can view own projects" on public.projects;
create policy "Users can view own projects"
  on public.projects for select
  to authenticated
  using (owner_id = (select auth.uid()));

drop policy if exists "Users can insert own projects" on public.projects;
create policy "Users can insert own projects"
  on public.projects for insert
  to authenticated
  with check (
    owner_id = (select auth.uid())
    and exists (
      select 1 from public.workspaces w
      where w.id = workspace_id
        and w.owner_id = (select auth.uid())
    )
  );

drop policy if exists "Users can update own projects" on public.projects;
create policy "Users can update own projects"
  on public.projects for update
  to authenticated
  using (owner_id = (select auth.uid()))
  with check (
    owner_id = (select auth.uid())
    and exists (
      select 1 from public.workspaces w
      where w.id = workspace_id
        and w.owner_id = (select auth.uid())
    )
  );

drop policy if exists "Users can delete own projects" on public.projects;
create policy "Users can delete own projects"
  on public.projects for delete
  to authenticated
  using (owner_id = (select auth.uid()));

-- ----------------------------------------------------------------------------
-- 5. project_requirements (inherited project ownership)
-- ----------------------------------------------------------------------------
drop policy if exists "Users can manage own project requirements" on public.project_requirements;
create policy "Users can manage own project requirements"
  on public.project_requirements for all
  to authenticated
  using (
    exists (
      select 1 from public.projects p
      where p.id = project_id
        and p.owner_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.projects p
      where p.id = project_id
        and p.owner_id = (select auth.uid())
    )
  );

-- ----------------------------------------------------------------------------
-- 6. project_brief_sections (inherited project ownership)
-- ----------------------------------------------------------------------------
drop policy if exists "Users can manage own project brief sections" on public.project_brief_sections;
create policy "Users can manage own project brief sections"
  on public.project_brief_sections for all
  to authenticated
  using (
    exists (
      select 1 from public.projects p
      where p.id = project_id
        and p.owner_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.projects p
      where p.id = project_id
        and p.owner_id = (select auth.uid())
    )
  );

-- ----------------------------------------------------------------------------
-- 7. project_deliverables (inherited project ownership)
-- ----------------------------------------------------------------------------
drop policy if exists "Users can manage own project deliverables" on public.project_deliverables;
create policy "Users can manage own project deliverables"
  on public.project_deliverables for all
  to authenticated
  using (
    exists (
      select 1 from public.projects p
      where p.id = project_id
        and p.owner_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.projects p
      where p.id = project_id
        and p.owner_id = (select auth.uid())
    )
  );

-- ----------------------------------------------------------------------------
-- 8. project_questions (inherited project ownership)
-- ----------------------------------------------------------------------------
drop policy if exists "Users can manage own project questions" on public.project_questions;
create policy "Users can manage own project questions"
  on public.project_questions for all
  to authenticated
  using (
    exists (
      select 1 from public.projects p
      where p.id = project_id
        and p.owner_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.projects p
      where p.id = project_id
        and p.owner_id = (select auth.uid())
    )
  );

-- ----------------------------------------------------------------------------
-- 9. project_attachments (owner + project ownership check)
-- ----------------------------------------------------------------------------
drop policy if exists "Users can view own project attachments" on public.project_attachments;
create policy "Users can view own project attachments"
  on public.project_attachments for select
  to authenticated
  using (owner_id = (select auth.uid()));

drop policy if exists "Users can insert own project attachments" on public.project_attachments;
create policy "Users can insert own project attachments"
  on public.project_attachments for insert
  to authenticated
  with check (
    owner_id = (select auth.uid())
    and exists (
      select 1 from public.projects p
      where p.id = project_id
        and p.owner_id = (select auth.uid())
    )
  );

drop policy if exists "Users can delete own project attachments" on public.project_attachments;
create policy "Users can delete own project attachments"
  on public.project_attachments for delete
  to authenticated
  using (owner_id = (select auth.uid()));

-- ----------------------------------------------------------------------------
-- 10. analysis_usage_logs (read-only own telemetry; writes go via RPC)
-- ----------------------------------------------------------------------------
drop policy if exists "Users can view own usage logs" on public.analysis_usage_logs;
create policy "Users can view own usage logs"
  on public.analysis_usage_logs for select
  to authenticated
  using (user_id = (select auth.uid()));

-- ----------------------------------------------------------------------------
-- 11. Private Storage Bucket: client-attachments (upload UI deferred to Phase 4)
--     Path convention: {auth.uid()}/{project_id}/{uuid}-{filename}
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'client-attachments',
  'client-attachments',
  false,
  10485760,
  array[
    'application/pdf',
    'text/plain',
    'text/markdown',
    'image/png',
    'image/jpeg',
    'image/webp'
  ]
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Users can read own attachment files" on storage.objects;
create policy "Users can read own attachment files"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'client-attachments'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Users can upload own attachment files" on storage.objects;
create policy "Users can upload own attachment files"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'client-attachments'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Users can update own attachment files" on storage.objects;
create policy "Users can update own attachment files"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'client-attachments'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'client-attachments'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Users can delete own attachment files" on storage.objects;
create policy "Users can delete own attachment files"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'client-attachments'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
