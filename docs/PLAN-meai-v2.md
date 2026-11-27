# Kế hoạch 10 dòng — MEAI v2

1. Dùng nhánh `meai-v2-rebuild` tạo từ `rebuild/v2`; commit nhỏ bằng tiếng Việt và giữ nguyên mã cũ dưới `legacy/`.
2. Tạo `app/` với React 18, TypeScript, Vite, React Router, Vitest, Testing Library, CSS thuần/CSS Modules, mapper một lớp và giao diện sáng/sidebar tối.
3. Tạo `engine/` TypeScript thuần không DOM/Node API (trừ test), chạy trong Node và Web Worker; port trích xuất DOCX, chấm bài, SM-2, ngày giờ.
4. Tạo `app/src/data/mappers.ts` và test chuyển snake_case/camelCase cho từng thực thể.
5. Tạo migrations Supabase cho tài khoản, lớp, giáo trình, tiến trình, AI và audit; mọi bảng public bật RLS mặc định từ chối; SQL definer đặt `search_path = ''`.
6. Tạo RPC giao dịch cho thay nội dung giáo trình; định nghĩa audit action một lần trong TypeScript và sinh/kiểm tra SQL CHECK từ danh sách đó.
7. Tạo hai Edge Function `ai-gateway` và `admin-keys`; admin quản lý khóa mã hóa AES-256-GCM cùng đúng tám worker; client chỉ gửi `{task,input}` và không đọc ciphertext.
8. Tạo `desktop/` Electron tối thiểu với sandbox, context isolation, CSP giới hạn Supabase, chặn điều hướng ngoài và một bộ đọc cấu hình; `.env.example` chỉ có tên biến.
9. Giữ nguyên mọi mã/test legacy, port mọi test hữu ích (gồm bài tập, DOCX và AI) và tạo ba script phân quyền, cổng AI, trích xuất.
10. Chạy typecheck, lint, toàn bộ test và ba script sau mỗi lượt triển khai; báo kết quả đúng theo lệnh thực chạy.
