-- Cho phép Admin đang hoạt động dùng thử Hỏi AI/Hội thoại như học viên.
-- Migration này tự tạo bảng conversation_sessions nếu dự án chưa chạy
-- 20261120_data_layer_storage.sql, nên có thể chạy độc lập và chạy lại nhiều lần.
begin;

do $$
begin
  if to_regclass('public.profiles') is null then
    raise exception 'Thiếu bảng public.profiles. Hãy chạy supabase/migrations/20261120_auth_rls.sql trước.';
  end if;
  if to_regclass('public.conversation_sessions') is null then
    if to_regclass('public.books') is null or to_regclass('public.units') is null then
      raise exception 'Thiếu bảng public.books/public.units. Hãy chạy supabase/MEAI-Supabase-schema.sql trên CSDL mới trước.';
    end if;
    create table public.conversation_sessions (
      id uuid primary key,
      user_id uuid not null references auth.users(id) on delete cascade,
      book_id uuid not null references public.books(id) on delete cascade,
      unit_id uuid not null references public.units(id) on delete cascade,
      book_title text not null default '',
      unit_title text not null default '',
      scenario_id text not null default 'unit_free',
      scenario_label text not null default '',
      scenario text not null default '',
      history jsonb not null default '[]'::jsonb,
      feedback jsonb,
      created_at timestamptz not null default now(),
      updated_at timestamptz not null default now(),
      ended_at timestamptz
    );
  end if;
end $$;

alter table public.conversation_sessions add column if not exists book_title text not null default '';
alter table public.conversation_sessions add column if not exists unit_title text not null default '';
alter table public.conversation_sessions add column if not exists scenario_id text not null default 'unit_free';
alter table public.conversation_sessions add column if not exists scenario_label text not null default '';
alter table public.conversation_sessions add column if not exists scenario text not null default '';
alter table public.conversation_sessions add column if not exists history jsonb not null default '[]'::jsonb;
alter table public.conversation_sessions add column if not exists feedback jsonb;
alter table public.conversation_sessions add column if not exists created_at timestamptz not null default now();
alter table public.conversation_sessions add column if not exists updated_at timestamptz not null default now();
alter table public.conversation_sessions add column if not exists ended_at timestamptz;
alter table public.conversation_sessions enable row level security;
revoke all on table public.conversation_sessions from public, anon, authenticated;
grant select, insert, update on table public.conversation_sessions to authenticated;
create index if not exists conversation_sessions_user_created_idx
  on public.conversation_sessions(user_id, created_at desc);

drop policy if exists conversation_sessions_read_self on public.conversation_sessions;
create policy conversation_sessions_read_self on public.conversation_sessions
  for select to authenticated
  using (user_id = (select auth.uid()) and exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.active and p.role in ('user', 'admin')
  ));

drop policy if exists conversation_sessions_insert_self on public.conversation_sessions;
create policy conversation_sessions_insert_self on public.conversation_sessions
  for insert to authenticated
  with check (user_id = (select auth.uid()) and exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.active and p.role in ('user', 'admin')
  ));

drop policy if exists conversation_sessions_update_self on public.conversation_sessions;
create policy conversation_sessions_update_self on public.conversation_sessions
  for update to authenticated
  using (user_id = (select auth.uid()) and exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.active and p.role in ('user', 'admin')
  ))
  with check (user_id = (select auth.uid()) and exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.active and p.role in ('user', 'admin')
  ));

commit;
