# Câu hỏi và giả định an toàn — MEAI v2

Các mục dưới đây được ghi nhận để quyết định khi checkout đúng repo; theo yêu cầu, dùng giả định an toàn để tiếp tục đặc tả.

1. **Checkout/nhánh đích:** Remote `DeamonTea/MEAI` hiện có `main` và hai nhánh Codex; chưa có `rebuild/v2`. Để đáp ứng yêu cầu về ancestry, đã tạo `rebuild/v2` từ `main` và nhánh `meai-v2-rebuild` từ `rebuild/v2`. Clone local bị chặn do workspace không có kết nối GitHub; không dùng thao tác filesystem để đổi mã gốc.
2. **Test/mã legacy:** Mã cũ hiện nằm trên `main`; `package.json` không khai báo test script. Đã xác nhận `test/exercises.test.cjs` (13 test) và `test/docx-structure.test.cjs` (4 test); connector không thể liệt kê thư mục nên còn khả năng có test khác. Giả định an toàn: giữ `main` nguyên trạng, kiểm kê đầy đủ sau khi có checkout, chuyển mã cũ sang `legacy/`, port mọi test hữu ích sang test mới và không sửa/yếu test gốc.
3. **Tài khoản/Auth:** “Quản lý tài khoản” không nêu thao tác vòng đời Auth cụ thể. Giả định an toàn: quản lý hồ sơ, trạng thái truy cập và phân công vai trò cho danh tính đã xác thực; không tạo/xóa danh tính qua API đặc quyền và không nhúng khóa đặc quyền. Cấp quyền admin ban đầu thực hiện ngoài ứng dụng.
4. **Khóa AI (giả định R1, được R2 thay thế):** R2 yêu cầu admin ứng dụng nạp/thử/bật/tắt/xóa khóa qua `admin-keys`; khóa được AES-256-GCM mã hóa trước khi ghi DB. Chỉ `AI_KEY_ENCRYPTION_SECRET` và credential máy chủ do nền tảng cấp được cấu hình ngoài mã nguồn. Client không thể đọc ciphertext hay credential máy chủ.
5. **Định dạng giáo trình:** Đã xác nhận 4 test legacy cho cấu trúc DOCX (heading, bảng/ô trống, danh sách lồng nhau, hình ảnh, chuẩn hóa dòng trống). Giả định an toàn: giữ DOCX làm định dạng nhập ban đầu; định dạng khác chỉ được thêm nếu tìm thấy test hoặc yêu cầu legacy hữu ích.


## R2 — quyết định an toàn để tiếp tục

6. **Nguồn migration/prompt R1:** Hai migration được nêu trong R2 không có trên `main` hoặc nhánh `meai-v2-rebuild`; chúng được tìm thấy trên nhánh tham chiếu `codex/learning-categories`. Dùng đúng nội dung hai migration đó làm nguồn prompt khi port vào mã mới; giữ bản nguồn trong `legacy/` không sửa.
7. **Quyền đọc bí mật ở Edge Function:** Client chỉ dùng publishable key và JWT. Edge Functions dùng bí mật nền tảng được cấp ngoài mã nguồn để đọc ciphertext, xác thực người gọi và ghi usage; không đóng gói giá trị service-role trong client/mã nguồn và không ghi bí mật ra log.
8. **Nhà cung cấp trên màn hình cấu hình:** R2.4 yêu cầu admin cấu hình provider/model và xem nhà cung cấp trong bảng khóa; coi đây là ngoại lệ chỉ trong màn admin AI & Khóa đối với quy tắc ẩn tên nhà cung cấp ở giao diện học viên. Không hiển thị thông tin đó cho học viên.
9. **Giới hạn bằng 0:** Worker `daily_limit_per_user=0` từ chối lượt gọi của học viên (fail closed); admin vẫn không bị giới hạn.
10. **Prompt cũ và yêu cầu chung:** Port phần prompt tác vụ cũ nguyên ý; thêm tiền tố/chỉ dẫn chung bắt buộc của R2 nếu migration cũ thiếu quy tắc nguồn không tin cậy hoặc evidence nguyên văn. `verify_answer` là prompt mới duy nhất.
11. **R1 test inventory:** Nhánh tham chiếu có thêm `test/ai-learning-tasks.test.cjs` và `test/ai-worker-config.test.cjs` ngoài các test trên `main`; kiểm kê/port toàn bộ test hữu ích sau khi có local checkout, không sửa bản gốc.
