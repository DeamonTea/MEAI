begin;

create table if not exists public.conversation_sessions (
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

alter table public.conversation_sessions add column if not exists book_title text not null default '';
alter table public.conversation_sessions add column if not exists unit_title text not null default '';
alter table public.conversation_sessions enable row level security;
revoke all on table public.conversation_sessions from public, anon, authenticated;
grant select, insert, update on table public.conversation_sessions to authenticated;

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

create index if not exists conversation_sessions_user_created_idx
  on public.conversation_sessions(user_id, created_at desc);

create or replace function public.meai_unit_index()
returns table (
  id uuid,
  book_id uuid,
  unit_name text,
  approval_status text,
  reviewed_by_name text,
  reviewed_at timestamptz,
  published boolean,
  created_at timestamptz,
  has_analysis boolean,
  vocabulary_count bigint,
  exercise_count bigint
)
language sql
stable
security invoker
set search_path = ''
as $$
  select u.id, u.book_id, u.unit_name, u.approval_status, u.reviewed_by_name,
         u.reviewed_at, u.published, u.created_at,
         (u.analysis_meta is not null or exists (
           select 1 from public.unit_items i
           where i.unit_id = u.id and i.source = 'gemini_parsed'
         )) as has_analysis,
         (select count(*) from public.unit_items i
          where i.unit_id = u.id and i.item_type = 'vocabulary' and i.source = 'gemini_parsed') as vocabulary_count,
         (select count(*) from public.unit_items i
          where i.unit_id = u.id and i.item_type = 'exercise'
            and i.source in ('gemini_parsed', 'ai_generated')
            and coalesce(i.content ->> 'legacyPractice', 'false') <> 'true') as exercise_count
  from public.units u
  order by u.created_at, u.id;
$$;
revoke all on function public.meai_unit_index() from public, anon;
grant execute on function public.meai_unit_index() to authenticated;

insert into storage.buckets(id, name, public)
values ('audio', 'audio', false)
on conflict (id) do update set public = false;

drop policy if exists meai_audio_read_active on storage.objects;
create policy meai_audio_read_active on storage.objects
  for select to authenticated
  using (bucket_id = 'audio' and exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.active
  ));
drop policy if exists meai_audio_insert_admin on storage.objects;
create policy meai_audio_insert_admin on storage.objects
  for insert to authenticated
  with check (bucket_id = 'audio' and (select public.is_admin()));
drop policy if exists meai_audio_update_admin on storage.objects;
create policy meai_audio_update_admin on storage.objects
  for update to authenticated
  using (bucket_id = 'audio' and (select public.is_admin()))
  with check (bucket_id = 'audio' and (select public.is_admin()));
drop policy if exists meai_audio_delete_admin on storage.objects;
create policy meai_audio_delete_admin on storage.objects
  for delete to authenticated
  using (bucket_id = 'audio' and (select public.is_admin()));

commit;
