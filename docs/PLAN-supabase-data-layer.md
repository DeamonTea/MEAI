# Kế hoạch: chuyển lớp dữ liệu sang Supabase

- Đã đọc `src/main.cjs`, `src/preload.cjs`, `src/renderer.js`, client Supabase, schema, RLS migrations và hai script kiểm tra.
- Đã lập và rà `docs/MIGRATION-API.md`; giữ nguyên các tên IPC đang dùng qua `window.meai`.
- Sẽ tạo `src/data/content.js`, `src/data/progress.js`, `src/data/admin.js`; thay REST thô bằng supabase-js trong các module này.
- Sẽ sửa `src/main.cjs`, `src/preload.cjs`, `src/renderer.js`, `src/index.html` để bỏ JSON/sync, tải nội dung theo nhu cầu và áp CSP/điều hướng an toàn.
- Sẽ tạo migration idempotent `supabase/migrations/20261120_data_layer_storage.sql` cho bucket riêng tư `audio` và bảng phiên hội thoại nếu cần để giữ dữ liệu hiện có.
- Sẽ cập nhật `supabase/MEAI-Supabase-schema.sql`, `.env.example`, `docs/QUESTIONS.md` và tạo `docs/TESTING-MANUAL.md`.
- Sẽ thêm kiểm thử cho phân trang/lazy loading, quyền dữ liệu và CSP; không thay đổi logic trích xuất, chấm điểm hay SM-2.
- Sẽ chạy `npm test`, `scripts/check-rls.mjs`, `scripts/check-gateway.mjs`, kiểm tra cú pháp/grep; kiểm tra live chỉ trên Supabase test.
- Các file DB cục bộ hiện có được xem là dữ liệu người dùng; không xóa trước khi chuyển/kiểm chứng thành công.
