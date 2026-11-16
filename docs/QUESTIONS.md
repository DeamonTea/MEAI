# Câu hỏi cần xác nhận: Supabase Auth/RLS

- Nếu tài khoản `admin1` mặc định là tài khoản Admin duy nhất hiện có, ai sẽ là Admin đầu tiên sau khi bỏ qua tài khoản mặc định trong quá trình di chuyển? Phương án an toàn tạm thời: không chuyển tài khoản mặc định; tạo Admin mới thủ công qua Supabase Dashboard/SQL Editor trước khi cho người dùng đăng nhập. Không cấp đặc quyền tự động cho tài khoản đầu tiên.

## Cổng AI dùng chung

- Mã hiện tại còn `analyzeUnit` (tóm tắt/CEFR và dự phòng cấu trúc không chuẩn), `classifyExerciseSet`, `generatePractice`, `generateExtensions` và `checkWriting`; không tác vụ nào tương đương chính xác với 8 task được cho phép. Theo phạm vi, không thêm worker cho chúng. Tạm thời các luồng này sẽ báo rõ task chưa được hỗ trợ qua gateway; cần xác nhận task nào muốn đưa vào một prompt tiếp theo.
- Mã hiện tại không có prompt cho `extract_cleanup`, `verify_answer` hoặc `listening_script`. Để không tự viết prompt mới, migration sẽ tạo worker tắt với prompt rỗng cho các task này; cần cung cấp prompt nguyên văn trước khi bật.
- Tài liệu không nêu danh sách model ID mặc định cụ thể. Tôi sẽ dùng model/provider đang xuất hiện trong mã hiện tại cho worker đã có prompt; worker còn thiếu prompt để trống và tắt cho tới khi Admin cấu hình.
- Tác vụ `verify_answer` không có lời gọi hiện tại để kiểm tra khác provider với `solve_exercise`; gateway và giao diện sẽ cưỡng chế khác provider khi lưu hoặc chạy cấu hình.
