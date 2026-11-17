-- Cho phép Admin đang hoạt động dùng thử Hỏi AI/Hội thoại như học viên.
-- Admin chỉ đọc/ghi phiên hội thoại của chính mình; học viên vẫn giữ nguyên quyền cũ.
-- Chạy sau 20261121_ai_gateway.sql.
begin;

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
