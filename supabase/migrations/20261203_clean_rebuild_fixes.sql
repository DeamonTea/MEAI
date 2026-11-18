-- Dọn dẹp sau khi dựng lại CSDL từ schema tổng hợp.
-- 1. Trigger audit đổi quyền phải nằm trên public.profiles; bản cũ bị tạo trên
--    public.users rồi theo lệnh rename thành users_legacy nên không bao giờ chạy.
-- 2. Xóa bảng legacy rỗng users_legacy sau khi chắc chắn không còn khóa ngoại.
begin;

create or replace function public.meai_audit_role_change()
returns trigger
language plpgsql
security definer
set search_path = 'public'
as $$
begin
  if old.role is distinct from new.role then
    insert into public.admin_audit_logs(actor_id, action, target_type, target_id, details)
    values (auth.uid(), 'user_role_changed', 'user', new.id::text,
      jsonb_build_object('old_role', old.role, 'new_role', new.role));
  end if;
  return new;
end;
$$;
revoke all on function public.meai_audit_role_change() from public, anon, authenticated;

do $$
begin
  if to_regclass('public.profiles') is null then
    raise exception 'Thiếu bảng public.profiles. Hãy chạy supabase/migrations/20261119_auth_rls.sql trước.';
  end if;
  if to_regclass('public.users_legacy') is not null then
    drop trigger if exists meai_audit_role_change on public.users_legacy;
  end if;
end $$;

drop trigger if exists meai_audit_role_change on public.profiles;
create trigger meai_audit_role_change
  after update of role on public.profiles
  for each row execute function public.meai_audit_role_change();

do $$
declare
  ref record;
  remaining bigint;
begin
  if to_regclass('public.users_legacy') is null then
    return;
  end if;
  for ref in
    select con.conname, con.conrelid::regclass::text as tbl
    from pg_constraint con
    where con.contype = 'f' and con.confrelid = 'public.users_legacy'::regclass
  loop
    raise warning 'Giữ users_legacy: bảng % còn khóa ngoại %.', ref.tbl, ref.conname;
    return;
  end loop;
  execute 'select count(*) from public.users_legacy' into remaining;
  if remaining > 0 then
    raise warning 'Giữ users_legacy vì còn % dòng dữ liệu.', remaining;
    return;
  end if;
  drop table public.users_legacy;
end $$;

do $$
declare
  workers integer;
begin
  select count(*) into workers from public.ai_workers;
  if workers < 12 then
    raise warning 'ai_workers chỉ có % tác vụ. Hãy chạy supabase/migrations/20261202_ai_learning_tasks.sql.', workers;
  end if;
end $$;

commit;
