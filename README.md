# MEAI Next Managed

Ứng dụng học tiếng Anh chuyên ngành quân sự bằng Electron.

## Phát triển và kiểm tra

```powershell
npm install
npm start
npm test
```

Đóng gói Windows x64 bằng `npm run pack:win`.

## Cấu hình Supabase

Ứng dụng dùng Supabase Auth, RLS và publishable key. Đặt `SUPABASE_URL` cùng `SUPABASE_PUBLISHABLE_KEY` trong `config.json` cạnh ứng dụng hoặc biến môi trường. Giao diện không có ô nhập khóa. Phiên đăng nhập được lưu bằng Electron `safeStorage`.

Với project mới, chạy schema tổng hợp `supabase/MEAI-Supabase-schema.sql`, rồi `supabase/migrations/20261119_auth_rls.sql`. Nếu dùng schema gốc thay file tổng hợp, chạy các migration cũ theo thứ tự tên trước migration mới. Với project đã có dữ liệu, chỉ chạy migration mới sau các migration hiện hữu; không chạy lại schema tổng hợp trên dữ liệu đang dùng. Hướng dẫn chi tiết và thứ tự nằm trong [docs/TESTING-RLS.md](docs/TESTING-RLS.md).

Triển khai `supabase/functions/admin-users` bằng Supabase CLI. Tạo Admin đầu tiên bằng Supabase Auth và SQL Editor; hệ thống không tạo tài khoản mặc định. Script `scripts/migrate-legacy-users.mjs` chuyển tài khoản cũ giữ UUID và bỏ qua `admin1`.

Tạo `.env` cục bộ từ danh sách tên biến trong `.env.example` khi chạy script di chuyển hoặc kiểm tra. Không đưa khóa thật vào repo. Mật khẩu tạm chỉ được trả một lần và có thể tải thành file Excel từ màn Quản trị dữ liệu.

`scripts/check-rls.mjs` kiểm tra quyền với một Admin và hai học viên thử. Cần Supabase đã triển khai migration và Edge Function cùng các biến thử trong `.env`.

Các thay đổi trong nhánh Auth/RLS này không chuyển luồng gọi AI. Cấu hình AI hiện có được giữ nguyên trong phạm vi prompt này.
