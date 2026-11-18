-- MEAI sectioned learning: readings, learning goals, and activity tracking.
-- Safe to run more than once. Existing curriculum rows are preserved.

begin;

-- 1. Learning history can now record reading and vocabulary sessions.
alter table public.learning_history
  add column if not exists duration_seconds integer not null default 0;
alter table public.learning_history
  add column if not exists metadata jsonb not null default '{}'::jsonb;

alter table public.learning_history
  drop constraint if exists learning_history_activity_type_check;
alter table public.learning_history
  add constraint learning_history_activity_type_check
  check (activity_type in ('exercise', 'writing', 'conversation', 'reading', 'vocabulary'));

alter table public.learning_history
  drop constraint if exists learning_history_duration_check;
alter table public.learning_history
  add constraint learning_history_duration_check
  check (duration_seconds >= 0 and duration_seconds <= 86400);

create index if not exists learning_history_user_created_idx
  on public.learning_history(user_id, created_at desc);
create index if not exists learning_history_user_activity_idx
  on public.learning_history(user_id, activity_type, created_at desc);

-- 2. Personal study goals (one row per learner).
create table if not exists public.learning_goals (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  daily_minutes integer not null default 20 check (daily_minutes between 5 and 240),
  weekly_minutes integer not null default 120 check (weekly_minutes between 15 and 1680),
  target_score integer not null default 80 check (target_score between 40 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.learning_goals enable row level security;
revoke all on public.learning_goals from anon, authenticated;
grant select, insert, update on public.learning_goals to authenticated;

drop policy if exists learning_goals_read_self_or_admin on public.learning_goals;
create policy learning_goals_read_self_or_admin on public.learning_goals
  for select to authenticated
  using (
    (user_id = (select auth.uid()) and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.active and p.role = 'user'
    ))
    or (select public.is_admin())
  );

drop policy if exists learning_goals_insert_self on public.learning_goals;
create policy learning_goals_insert_self on public.learning_goals
  for insert to authenticated
  with check (user_id = (select auth.uid()) and exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.active and p.role = 'user'
  ));

drop policy if exists learning_goals_update_self on public.learning_goals;
create policy learning_goals_update_self on public.learning_goals
  for update to authenticated
  using (user_id = (select auth.uid()) and exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.active and p.role = 'user'
  ))
  with check (user_id = (select auth.uid()) and exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.active and p.role = 'user'
  ));

-- 3. Learners only see approved, published curriculum. Admins keep full access.
drop policy if exists units_read_authenticated on public.units;
drop policy if exists units_read_published_or_admin on public.units;
create policy units_read_published_or_admin on public.units
  for select to authenticated
  using (
    (select public.is_admin())
    or (
      published
      and approval_status = 'approved'
      and exists (
        select 1 from public.profiles p
        where p.id = (select auth.uid()) and p.active
      )
    )
  );

drop policy if exists unit_items_read_authenticated on public.unit_items;
drop policy if exists unit_items_read_active on public.unit_items;
create policy unit_items_read_active on public.unit_items
  for select to authenticated
  using (
    (select public.is_admin())
    or (
      exists (
        select 1 from public.profiles p
        where p.id = (select auth.uid()) and p.active
      )
      and exists (
        select 1 from public.units u
        where u.id = unit_items.unit_id
          and u.published
          and u.approval_status = 'approved'
      )
    )
  );

-- 4. Keep the already imported sample curriculum visible after approval gating.
-- New imports still start as "pending" and must be approved by an Admin.
update public.units
set approval_status = 'approved',
    reviewed_at = coalesce(reviewed_at, now()),
    reviewed_by_name = coalesce(nullif(reviewed_by_name, ''), 'Di trú nội dung')
where approval_status = 'pending' and published;

commit;
