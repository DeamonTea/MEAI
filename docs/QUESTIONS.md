# Câu hỏi cần xác nhận: Supabase Auth/RLS

- Nếu tài khoản `admin1` mặc định là tài khoản Admin duy nhất hiện có, ai sẽ là Admin đầu tiên sau khi bỏ qua tài khoản mặc định trong quá trình di chuyển? Phương án an toàn tạm thời: không chuyển tài khoản mặc định; tạo Admin mới thủ công qua Supabase Dashboard/SQL Editor trước khi cho người dùng đăng nhập. Không cấp đặc quyền tự động cho tài khoản đầu tiên.

## Cổng AI dùng chung

- `analyzeUnit` (tóm tắt/CEFR và dự phòng cấu trúc không chuẩn) vẫn chưa có task tương ứng trong cổng AI nên chỉ trả cảnh báo, không gửi dữ liệu đi. Các luồng `classifyExerciseSet`, `generatePractice`, `generateExtensions` và `checkWriting` đã có task riêng (`classify_exercise`, `generate_practice`, `generate_extensions`, `check_writing`) trong `20261202_ai_learning_tasks.sql`; Admin có thể sửa prompt, model và hạn mức của các worker này trong mục AI & Khóa.
- Mã hiện tại không có prompt cho `extract_cleanup`, `verify_answer` hoặc `listening_script`. Để không tự viết prompt mới, migration sẽ tạo worker tắt với prompt rỗng cho các task này; cần cung cấp prompt nguyên văn trước khi bật.
- Tài liệu không nêu danh sách model ID mặc định cụ thể. Tôi sẽ dùng model/provider đang xuất hiện trong mã hiện tại cho worker đã có prompt; worker còn thiếu prompt để trống và tắt cho tới khi Admin cấu hình.
- Tác vụ `verify_answer` không có lời gọi hiện tại để kiểm tra khác provider với `solve_exercise`; gateway và giao diện sẽ cưỡng chế khác provider khi lưu hoặc chạy cấu hình.

## Lớp dữ liệu Supabase

- Prompt lớp dữ liệu không nêu tên nhánh; dùng nhánh riêng `codex/supabase-data-layer` theo mục tiêu công việc. Xác nhận nếu cần tên khác.
- Mã hiện tại công khai `window.meai.*`, không `window.api.*`; để không phá giao diện sẽ giữ API đang tồn tại.
- Phiên hội thoại đang lưu trong JSON cục bộ, không có bảng phù hợp. Phương án ít mất dữ liệu nhất là thêm `conversation_sessions` riêng với RLS theo `user_id`.
- File `meai-next.json` có thể chứa nội dung giáo trình và dữ liệu cũ chưa đồng bộ. Chỉ xóa sau khi kiểm tra đủ dữ liệu đã ghi lên Supabase; nếu bị RLS từ chối thì giữ lại file và báo cáo thay vì làm mất dữ liệu.
- `books` hiện không có cột hash/source URL; sẽ không thêm cột nội dung ngoài phạm vi. Import trùng sẽ dùng tên/filename làm tiêu chí khả dụng và có thể không phát hiện cùng nội dung với tên khác.

## Học theo các mục lớn

- Phạm vi “không phân thành Unit” được hiểu là không dùng Unit làm điều hướng hay bước học cho học viên. Giữ `books`/`units` làm nguồn gốc nội bộ để truy nguồn nội dung và bảo toàn dữ liệu cũ.
- Ứng dụng hiện chỉ có Speech Synthesis của thiết bị, chưa có tệp giọng đọc ổn định trong Storage. Tạm dùng giọng có sẵn; âm thanh được tạo/lưu dùng chung cần quyết định nhà cung cấp TTS riêng.
- Để không sửa migration đã có, lượt nghe được ghi vào `learning_history` với `activity_type='reading'` và `metadata.activityMode='listening'`; dashboard tách riêng số liệu nghe/đọc từ metadata.
- Đáp án đang nằm cùng JSON nội dung bài tập mà học viên có quyền đọc qua RLS. Muốn bảo vệ đáp án và điểm khỏi client giả mạo cần tách đáp án sang vùng chỉ server/Admin đọc và chấm qua server; việc này cần phạm vi/migration riêng, không âm thầm thay trong đợt đổi điều hướng.
