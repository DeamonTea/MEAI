# Kế hoạch 10 dòng — MEAI v2

1. Dùng nhánh `meai-v2-rebuild` tạo từ `rebuild/v2` (được tạo từ `main` vì nhánh chưa tồn tại); dùng commit nhỏ tiếng Việt và giữ mã hiện hữu nguyên vẹn dưới `legacy/`.
2. Tạo `app/` với React 18, TypeScript, Vite, React Router, Vitest, Testing Library, CSS thuần/CSS Modules, `src/routes/`, `src/components/`, `src/data/mappers.ts` và giao diện sáng/sidebar tối.
3. Tạo `engine/src/` TypeScript thuần không DOM/Node API (trừ test), chạy trong Node test và Web Worker; port DOCX extraction từ `legacy/src/import-worker.cjs`, bài tập từ `exercises.cjs`, quy tắc từ `core.cjs`/`main.cjs` và `vnDayRange()`.
4. Tạo mapper cho từng thực thể ở `app/src/data/mappers.ts` và test snake_case ↔ camelCase tại `app/src/data/mappers.test.ts`.
5. Tạo `supabase/migrations/` cho hồ sơ, lớp, giáo trình, tiến trình và nhật ký; mọi bảng `public` bật RLS, mặc định từ chối; hàm `SECURITY DEFINER` đặt `search_path = ''`.
6. Tạo RPC giao dịch cho thay nội dung giáo trình và định nghĩa hành động audit một lần trong TypeScript, kèm kiểm tra ràng buộc SQL sinh từ danh sách đó.
7. Tạo `supabase/functions/ai-gateway/` bằng Deno/TypeScript, nhận `{task,input}`, xác thực JWT và giới hạn tác vụ; khóa cấu hình ngoài app bởi project operator, admin app chỉ xem trạng thái/quyền dùng.
8. Tạo `desktop/` với Electron tối thiểu (context isolation, không Node integration, sandbox), CSP chỉ kết nối `SUPABASE_URL`, chặn điều hướng ngoài; một bộ đọc `config.json`/`VITE_*`; `.env.example` chỉ có tên biến.
9. Tạo `scripts/` cho kiểm tra phân quyền, cổng AI và trích xuất; giữ `legacy/test/*.test.cjs` nguyên trạng và port ít nhất `exercises.test.cjs` cùng `docx-structure.test.cjs` sang test mới.
10. Tạo `docs/` hướng dẫn và câu hỏi; xác minh typecheck, lint, toàn bộ test cùng ba script kiểm tra trước khi kết thúc mỗi lượt triển khai.
