# Kế hoạch: supabase-auth-rls

- Đọc luồng hiện tại: `src/main.cjs`, `src/preload.cjs`, `src/renderer.js`, `src/excel.cjs`, schema/migrations và cấu hình Electron.
- Sửa `src/main.cjs`, `src/preload.cjs`, `src/renderer.js`, `src/excel.cjs` để dùng Supabase Auth/JWT và quản lý tài khoản qua IPC.
- Tạo `src/supabase-client.js` để khởi tạo Supabase client với publishable key và phiên lưu bằng `safeStorage`.
- Tạo migration mới `supabase/migrations/20261120_auth_rls.sql`; không sửa migration cũ; cập nhật schema tổng hợp để bỏ tài khoản mặc định.
- Tạo Edge Function `supabase/functions/admin-users/index.ts` cho tạo, nhập lô, đặt lại mật khẩu và khóa/mở tài khoản.
- Tạo `scripts/migrate-legacy-users.mjs` và `scripts/check-rls.mjs` để chuyển tài khoản cũ và kiểm tra quyền.
- Tạo `docs/TESTING-RLS.md`, `.env.example`; sửa `.gitignore`, `README.md`, `package.json` và lockfile cho cấu hình, hướng dẫn và thư viện được yêu cầu.
- Thêm kiểm thử cục bộ cho logic tài khoản; không đụng AI, trích xuất giáo trình hay tiến trình học ngoài việc áp dụng quyền dữ liệu.
- Không xóa file hoặc dữ liệu người dùng; không có file cần xóa trong phạm vi này.
