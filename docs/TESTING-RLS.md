# Thiết lập và kiểm tra Supabase Auth/RLS

## Thứ tự triển khai

1. Với project mới, chạy schema tổng hợp `supabase/MEAI-Supabase-schema.sql`. Nếu dùng schema gốc thay file tổng hợp, chạy các migration `20261112` theo thứ tự tên tệp. Với project đã có dữ liệu, không chạy lại schema tổng hợp hoặc migration cũ.
2. Chạy `supabase/migrations/20261119_auth_rls.sql` trong SQL Editor. Migration đổi tên bảng `users` thành `users_legacy`, giữ nguyên UUID/dữ liệu và chuyển các khóa ngoại sang `profiles` ở trạng thái `NOT VALID` cho đến khi tài khoản cũ được chuyển.
3. Tạo Edge Function: `supabase functions deploy admin-users`. Đặt `SUPABASE_SERVICE_ROLE_KEY` bằng Supabase CLI secrets; khóa này chỉ dùng trong Edge Function và script di chuyển tài khoản.
4. Tạo Admin đầu tiên bằng các bước dưới đây, rồi mới cho học viên đăng nhập.

## Tạo Admin đầu tiên

Tài khoản mặc định `admin1` không còn được tạo hoặc chuyển. Trong Supabase Dashboard, tạo người dùng Auth có email tổng hợp dạng `tenadmin@meai.local` và mật khẩu tạm mạnh. Sau đó, trong SQL Editor, thay `tenadmin` và email bằng giá trị vừa tạo rồi chạy:

```sql
insert into public.profiles (id, username, full_name, role, active, must_change_password)
select id, 'tenadmin', 'Quản trị viên', 'admin', true, true
from auth.users
where email = 'tenadmin@meai.local'
on conflict (id) do update
set username = excluded.username,
    full_name = excluded.full_name,
    role = 'admin',
    active = true,
    must_change_password = true;
```

Đăng nhập bằng username `tenadmin`, sau đó đổi mật khẩu theo yêu cầu.

## Chuyển tài khoản cũ

Chạy script từ PowerShell với `SUPABASE_URL` và `SUPABASE_SERVICE_ROLE_KEY` đặt trong môi trường phiên hiện tại. Tệp `.env.example` chỉ liệt kê tên biến; không điền khóa thật hoặc commit tệp chứa khóa.

```powershell
$env:SUPABASE_URL = 'https://<project-ref>.supabase.co'
$env:SUPABASE_SERVICE_ROLE_KEY = '<khóa chỉ dùng cho script di chuyển>'
node scripts/migrate-legacy-users.mjs
```

Script giữ UUID cũ, bỏ qua `admin1`, chuyển từng dòng độc lập và ghi mật khẩu tạm vào `legacy-user-temporary-passwords.csv`. Tệp này bị `.gitignore` loại trừ; chuyển mật khẩu riêng cho học viên rồi xóa tệp khỏi máy. Chạy lại sẽ bỏ qua hồ sơ đã có.

## Tạo tài khoản thử

Sau khi Admin đầu tiên đăng nhập, tạo hai tài khoản `usera` và `userb` từ màn Quản trị dữ liệu. Tải file Excel mật khẩu tạm, đăng nhập từng tài khoản một lần và đổi mật khẩu. Dùng ít nhất một giáo trình có Unit để kiểm tra quyền ghi nội dung và tiến trình.

Đặt các biến môi trường `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` (hoặc `SUPABASE_ANON_KEY`), `TEST_ADMIN_USER`, `TEST_ADMIN_PASS`, `TEST_USER_A_USER`, `TEST_USER_A_PASS`, `TEST_USER_B_USER`, `TEST_USER_B_PASS`, rồi chạy:

```powershell
npm test
node scripts/check-rls.mjs
```

Script in `PASS`/`FAIL` cho từng kiểm tra, tạo dữ liệu giáo trình tạm dưới Admin để thử quyền ghi rồi dọn dữ liệu fixture đó. Nếu Supabase chưa được cấu hình, script thoát khác 0 và không được xem là đạt.

Ứng dụng Electron đọc `SUPABASE_URL` và `SUPABASE_PUBLISHABLE_KEY` từ `config.json` cạnh ứng dụng hoặc từ biến môi trường. Không nhập khóa Supabase trong giao diện. Phiên Auth được lưu mã hóa bằng `safeStorage`.
