begin;

-- MEAI Auth/RLS transition. Run after the base schema and the 20261112 migrations.
-- Keep the old account rows and UUIDs in users_legacy for the migration script.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique,
  full_name text not null default '',
  role text not null default 'user' check (role in ('admin', 'user')),
  class_name text not null default '',
  active boolean not null default true,
  must_change_password boolean not null default true,
  created_at timestamptz not null default now(),
  constraint profiles_username_lowercase check (username = lower(username))
);

do $$
begin
  if to_regclass('public.users_legacy') is null and to_regclass('public.users') is not null then
    alter table public.users rename to users_legacy;
  end if;
  if to_regclass('public.users_legacy') is not null then
    alter table public.users_legacy add column if not exists class_name text not null default '';
    alter table public.users_legacy enable row level security;
    revoke all on table public.users_legacy from anon, authenticated;
  end if;
end
$$;

alter table public.units add column if not exists published boolean not null default true;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'admin' and p.active
  );
$$;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- Keep compatibility with old policies/functions while moving them off users.
create or replace function public.meai_is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_admin();
$$;
revoke all on function public.meai_is_admin() from public, anon;
grant execute on function public.meai_is_admin() to authenticated;

create or replace function public.meai_mark_password_changed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.encrypted_password is distinct from old.encrypted_password then
    update public.profiles
    set must_change_password = false
    where id = new.id;
  end if;
  return new;
end;
$$;
revoke all on function public.meai_mark_password_changed() from public, anon, authenticated;
drop function if exists public.clear_must_change();
drop trigger if exists meai_mark_password_changed on auth.users;
create trigger meai_mark_password_changed
  after update of encrypted_password on auth.users
  for each row execute function public.meai_mark_password_changed();

-- The app calls this after auth.updateUser(). The trigger above must already
-- have cleared the flag; direct RPC calls cannot bypass a required password change.
create or replace function public.clear_must_change()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and active and must_change_password
  ) then
    raise exception 'Password must be changed through Supabase Auth first.';
  end if;
end;
$$;
revoke all on function public.clear_must_change() from public, anon;
grant execute on function public.clear_must_change() to authenticated;

-- Repoint every existing FK from the renamed legacy table. NOT VALID preserves
-- rows until migrate-legacy-users.mjs creates matching Auth/profile records.
do $$
declare
  fk record;
  definition text;
begin
  if to_regclass('public.users_legacy') is null then
    return;
  end if;
  for fk in
    select con.oid, ns.nspname, rel.relname, con.conname,
           pg_catalog.pg_get_constraintdef(con.oid) as definition
    from pg_catalog.pg_constraint con
    join pg_catalog.pg_class rel on rel.oid = con.conrelid
    join pg_catalog.pg_namespace ns on ns.oid = rel.relnamespace
    where con.contype = 'f' and con.confrelid = 'public.users_legacy'::regclass
  loop
    definition := regexp_replace(fk.definition,
      'REFERENCES (public[.])?users_legacy[(]',
      'REFERENCES public.profiles(', 'g');
    execute format('alter table %I.%I drop constraint %I', fk.nspname, fk.relname, fk.conname);
    execute format('alter table %I.%I add constraint %I %s not valid',
      fk.nspname, fk.relname, fk.conname, definition);
  end loop;
end
$$;

-- Make RLS and privileges deny-by-default for every current public table.
do $$
declare
  item record;
begin
  for item in
    select ns.nspname, rel.relname
    from pg_catalog.pg_class rel
    join pg_catalog.pg_namespace ns on ns.oid = rel.relnamespace
    where ns.nspname = 'public' and rel.relkind in ('r', 'p')
  loop
    execute format('alter table %I.%I enable row level security', item.nspname, item.relname);
    execute format('revoke all on table %I.%I from anon, authenticated', item.nspname, item.relname);
  end loop;
  execute 'revoke all on all sequences in schema public from anon, authenticated';
end
$$;

-- Remove any older public policies so no permissive policy remains by OR.
do $$
declare
  item record;
begin
  for item in
    select schemaname, tablename, policyname
    from pg_catalog.pg_policies
    where schemaname = 'public'
  loop
    execute format('drop policy if exists %I on %I.%I',
      item.policyname, item.schemaname, item.tablename);
  end loop;
end
$$;

-- Remove policies from the previous custom-login model. The legacy table is
-- optional: a from-scratch rebuild never creates it.
do $$
begin
  if to_regclass('public.users_legacy') is null then
    return;
  end if;
  drop policy if exists users_read_self_or_admin on public.users_legacy;
  drop policy if exists users_insert_admin on public.users_legacy;
  drop policy if exists users_update_admin on public.users_legacy;
  drop policy if exists users_delete_admin on public.users_legacy;
end
$$;

drop policy if exists books_read_authenticated on public.books;
drop policy if exists books_admin_write on public.books;
drop policy if exists units_read_authenticated on public.units;
drop policy if exists units_admin_write on public.units;
drop policy if exists units_approval_update_admin on public.units;
drop policy if exists unit_items_read_authenticated on public.unit_items;
drop policy if exists unit_items_admin_write on public.unit_items;
drop policy if exists learning_history_read_self_or_admin on public.learning_history;
drop policy if exists learning_history_insert_self on public.learning_history;
drop policy if exists vocabulary_reviews_read_self_or_admin on public.vocabulary_reviews;
drop policy if exists vocabulary_reviews_write_self on public.vocabulary_reviews;
drop policy if exists reminders_read_self_or_admin on public.reminders;
drop policy if exists reminders_update_self on public.reminders;
drop policy if exists reminders_admin_write on public.reminders;
drop policy if exists ai_usage_read_self_or_admin on public.ai_usage;
drop policy if exists ai_usage_insert_self on public.ai_usage;
drop policy if exists exercise_attempts_read_self_or_admin on public.exercise_attempts;
drop policy if exists exercise_attempts_insert_self on public.exercise_attempts;
drop policy if exists content_reports_read_own_or_admin on public.content_reports;
drop policy if exists content_reports_insert_self on public.content_reports;
drop policy if exists content_reports_update_admin on public.content_reports;
drop policy if exists admin_audit_logs_read_admin on public.admin_audit_logs;
drop policy if exists admin_audit_logs_insert_admin on public.admin_audit_logs;

-- Profiles are readable only by their owner or an active Admin. All writes go
-- through the trusted admin-users Edge Function. A password-change trigger
-- clears must_change_password only after Supabase Auth stores a new password.
drop policy if exists profiles_read_self_or_admin on public.profiles;
create policy profiles_read_self_or_admin on public.profiles
  for select to authenticated
  using ((id = (select auth.uid()) and active) or (select public.is_admin()));
grant select on public.profiles to authenticated;

-- Shared curriculum is readable by active users; only Admins can edit it.
drop policy if exists books_read_active on public.books;
create policy books_read_active on public.books for select to authenticated
  using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.active));
drop policy if exists books_write_admin on public.books;
create policy books_write_admin on public.books for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
grant select, insert, update, delete on public.books to authenticated;

drop policy if exists units_read_published_or_admin on public.units;
create policy units_read_published_or_admin on public.units for select to authenticated
  using ((select public.is_admin()) or (
    published and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.active)
  ));
drop policy if exists units_write_admin on public.units;
create policy units_write_admin on public.units for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
grant select, insert, update, delete on public.units to authenticated;

drop policy if exists unit_items_read_active on public.unit_items;
create policy unit_items_read_active on public.unit_items for select to authenticated
  using ((select public.is_admin()) or (
    exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.active)
    and exists (select 1 from public.units u where u.id = unit_items.unit_id and u.published)
  ));
drop policy if exists unit_items_write_admin on public.unit_items;
create policy unit_items_write_admin on public.unit_items for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
grant select, insert, update, delete on public.unit_items to authenticated;

-- Admins may inspect learner progress but cannot create or change progress.
drop policy if exists learning_history_read_self_or_admin on public.learning_history;
create policy learning_history_read_self_or_admin on public.learning_history for select to authenticated
  using ((user_id = (select auth.uid()) and exists (
    select 1 from public.profiles p where p.id = (select auth.uid()) and p.active and p.role = 'user'
  )) or (select public.is_admin()));
drop policy if exists learning_history_insert_user_self on public.learning_history;
create policy learning_history_insert_user_self on public.learning_history for insert to authenticated
  with check (user_id = (select auth.uid()) and exists (
    select 1 from public.profiles p where p.id = (select auth.uid()) and p.active and p.role = 'user'
  ));
drop policy if exists learning_history_update_user_self on public.learning_history;
create policy learning_history_update_user_self on public.learning_history for update to authenticated
  using (user_id = (select auth.uid()) and exists (
    select 1 from public.profiles p where p.id = (select auth.uid()) and p.active and p.role = 'user'
  ))
  with check (user_id = (select auth.uid()) and exists (
    select 1 from public.profiles p where p.id = (select auth.uid()) and p.active and p.role = 'user'
  ));
grant select, insert, update on public.learning_history to authenticated;

drop policy if exists vocabulary_reviews_read_self_or_admin on public.vocabulary_reviews;
create policy vocabulary_reviews_read_self_or_admin on public.vocabulary_reviews for select to authenticated
  using ((user_id = (select auth.uid()) and exists (
    select 1 from public.profiles p where p.id = (select auth.uid()) and p.active and p.role = 'user'
  )) or (select public.is_admin()));
drop policy if exists vocabulary_reviews_write_user_self on public.vocabulary_reviews;
drop policy if exists vocabulary_reviews_insert_user_self on public.vocabulary_reviews;
create policy vocabulary_reviews_insert_user_self on public.vocabulary_reviews for insert to authenticated
  with check (user_id = (select auth.uid()) and exists (
    select 1 from public.profiles p where p.id = (select auth.uid()) and p.active and p.role = 'user'
  ));
drop policy if exists vocabulary_reviews_update_user_self on public.vocabulary_reviews;
create policy vocabulary_reviews_update_user_self on public.vocabulary_reviews for update to authenticated
  using (user_id = (select auth.uid()) and exists (
    select 1 from public.profiles p where p.id = (select auth.uid()) and p.active and p.role = 'user'
  )) with check (user_id = (select auth.uid()) and exists (
    select 1 from public.profiles p where p.id = (select auth.uid()) and p.active and p.role = 'user'
  ));
grant select, insert, update on public.vocabulary_reviews to authenticated;

drop policy if exists reminders_read_user_self on public.reminders;
create policy reminders_read_user_self on public.reminders for select to authenticated
  using (user_id = (select auth.uid()) and exists (
    select 1 from public.profiles p where p.id = (select auth.uid()) and p.active and p.role = 'user'
  ));
drop policy if exists reminders_update_user_self on public.reminders;
create policy reminders_update_user_self on public.reminders for update to authenticated
  using (user_id = (select auth.uid()) and exists (
    select 1 from public.profiles p where p.id = (select auth.uid()) and p.active and p.role = 'user'
  )) with check (user_id = (select auth.uid()) and exists (
    select 1 from public.profiles p where p.id = (select auth.uid()) and p.active and p.role = 'user'
  ));
drop policy if exists reminders_insert_admin on public.reminders;
create policy reminders_insert_admin on public.reminders for insert to authenticated
  with check ((select public.is_admin()));
grant select, insert, update on public.reminders to authenticated;

drop policy if exists ai_usage_read_self_or_admin on public.ai_usage;
create policy ai_usage_read_self_or_admin on public.ai_usage for select to authenticated
  using ((user_id = (select auth.uid()) and exists (
    select 1 from public.profiles p where p.id = (select auth.uid()) and p.active and p.role = 'user'
  )) or (select public.is_admin()));
grant select on public.ai_usage to authenticated;

drop policy if exists exercise_attempts_read_self_or_admin on public.exercise_attempts;
create policy exercise_attempts_read_self_or_admin on public.exercise_attempts for select to authenticated
  using ((user_id = (select auth.uid()) and exists (
    select 1 from public.profiles p where p.id = (select auth.uid()) and p.active and p.role = 'user'
  )) or (select public.is_admin()));
drop policy if exists exercise_attempts_insert_user_self on public.exercise_attempts;
create policy exercise_attempts_insert_user_self on public.exercise_attempts for insert to authenticated
  with check (user_id = (select auth.uid()) and exists (
    select 1 from public.profiles p where p.id = (select auth.uid()) and p.active and p.role = 'user'
  ));
grant select, insert on public.exercise_attempts to authenticated;

drop policy if exists content_reports_read_own_or_admin on public.content_reports;
create policy content_reports_read_own_or_admin on public.content_reports for select to authenticated
  using ((reporter_id = (select auth.uid()) and exists (
    select 1 from public.profiles p where p.id = (select auth.uid()) and p.active
  )) or (select public.is_admin()));
drop policy if exists content_reports_insert_self on public.content_reports;
create policy content_reports_insert_self on public.content_reports for insert to authenticated
  with check (reporter_id = (select auth.uid()) and exists (
    select 1 from public.profiles p where p.id = (select auth.uid()) and p.active
  ));
drop policy if exists content_reports_update_admin on public.content_reports;
create policy content_reports_update_admin on public.content_reports for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
grant select, insert, update on public.content_reports to authenticated;

alter table public.admin_audit_logs drop constraint if exists admin_audit_logs_action_check;
alter table public.admin_audit_logs add constraint admin_audit_logs_action_check check (action in (
  'user_created', 'users_excel_imported', 'user_role_changed', 'ai_keys_changed',
  'unit_approval_changed', 'user_password_reset', 'user_active_changed',
  'exercise_answer_confirmed'
));
drop policy if exists admin_audit_logs_read_admin on public.admin_audit_logs;
create policy admin_audit_logs_read_admin on public.admin_audit_logs for select to authenticated
  using ((select public.is_admin()));
drop policy if exists admin_audit_logs_insert_admin on public.admin_audit_logs;
create policy admin_audit_logs_insert_admin on public.admin_audit_logs for insert to authenticated
  with check ((select public.is_admin()) and actor_id = (select auth.uid()));
grant select, insert on public.admin_audit_logs to authenticated;
grant usage, select on sequence public.admin_audit_logs_id_seq to authenticated;

-- Read-only diagnostic for scripts/check-rls.mjs. Only active Admins can call it.
create or replace function public.meai_public_rls_status()
returns table (table_name text, row_security boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select c.relname::text, c.relrowsecurity
  from pg_catalog.pg_class c
  join pg_catalog.pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind in ('r', 'p')
    and (select public.is_admin())
  order by c.relname;
$$;
revoke all on function public.meai_public_rls_status() from public, anon;
grant execute on function public.meai_public_rls_status() to authenticated;

commit;
