# Báo cáo rà soát bảo mật MEAI

Ngày cập nhật: 2026-11-16

## Thay đổi trong nhánh Auth/RLS

- Đăng nhập chuyển sang Supabase Auth với email tổng hợp từ username. Ứng dụng chỉ cấu hình publishable key; phiên đăng nhập được lưu mã hóa bằng Electron `safeStorage`.
- Bảng `users` được đổi tên thành `users_legacy` nhưng không xóa dữ liệu. Các khóa ngoại được chuyển sang `profiles` ở trạng thái `NOT VALID` để chờ script giữ nguyên UUID tạo tài khoản Auth và hồ sơ tương ứng.
- Các bảng trong schema `public` bật RLS, quyền anon bị thu hồi, chính sách cũ bị loại bỏ và chỉ được cấp lại quyền tối thiểu cho vai trò `authenticated`.
- `profiles` không cho client ghi. Tài khoản chỉ được tạo, đặt lại mật khẩu hoặc khóa/mở khóa bằng Edge Function `admin-users`, nơi JWT được xác thực lại và vai trò/active được kiểm tra bằng client server.
- Tài khoản mới và tài khoản di chuyển phải đổi mật khẩu ở lần đăng nhập đầu. Trigger chỉ xóa cờ bắt buộc sau khi Supabase Auth ghi mật khẩu mới; RPC `clear_must_change` xác nhận trạng thái đó. Không còn tài khoản mặc định trong schema tổng hợp.
- Script di chuyển và script kiểm tra chỉ nhận khóa qua biến môi trường. Tệp mật khẩu chuyển đổi bị `.gitignore` loại trừ; mật khẩu không được ghi vào log.

## Giới hạn chưa được xác minh hoặc ngoài phạm vi

- Migration SQL, Edge Function và `scripts/check-rls.mjs` cần chạy trên Supabase thật. Nếu không có project/ba tài khoản thử, chưa thể xác nhận chính sách và hành vi trực tiếp.
- Nếu `admin1` là Admin duy nhất, cần tạo Admin đầu tiên thủ công qua Supabase Dashboard/SQL Editor trước khi chuyển học viên. `docs/QUESTIONS.md` ghi nhận điểm này.
- Luồng gọi AI và API key Gemini/Groq/Cerebras chưa được chuyển khỏi ứng dụng trong prompt Auth/RLS này. Đây là việc lớn ngoài phạm vi và vẫn cần chuyển sang Edge Function trước khi phân phối cho máy/người dùng không tin cậy.
- `ai_usage` không nhận ghi trực tiếp từ client theo policy mới; việc ghi quota cần đi cùng phần chuyển cổng AI sang Edge Function.
- File `config.json` cạnh ứng dụng chứa URL và publishable key; không chứa khóa đặc quyền. Cần cấu hình riêng cho mỗi bản phát hành.
