# Kiểm tra thủ công: lớp dữ liệu Supabase

Ngày ghi nhận: 2026-11-17

| Kịch bản | Kết quả |
|---|---|
| User đăng nhập, mở Unit, nộp bài và thấy tiến trình | Chưa chạy trong môi trường này: chưa có URL Supabase và tài khoản thử được cấp. |
| Admin mở danh sách học viên, chọn học viên và xem tiến trình | Chưa chạy trong môi trường này: cần Supabase test cùng tài khoản Admin/User. |
| User B không thấy tiến trình User A | Chưa chạy thủ công; cần chạy `scripts/check-rls.mjs` trên Supabase test có đủ 3 tài khoản. |
| Tắt mạng rồi thao tác đọc/ghi | Chưa chạy thủ công; khi lỗi SDK trả thông báo kết nối Supabase, dữ liệu không được ghi vào bộ nhớ tạm. |
| Mở Unit theo nhu cầu | Đã kiểm tra mã: state chỉ tải metadata/index phân trang; nội dung Unit được lấy qua `load-unit-content` khi mở Unit. |
| Quyền Storage audio | Chưa chạy trên Supabase; migration tạo bucket private và policy đọc user đang hoạt động, ghi Admin. |

Không có kết quả live nào được giả định. Sau khi áp dụng migration, cần chạy các dòng chưa chạy trên một project Supabase thử nghiệm trước khi phát hành.

## Kiểm tra luồng học theo kỹ năng

| Kịch bản | Kết quả |
|---|---|
| User đăng nhập và thấy Hôm nay, Từ vựng, Đọc, Nghe, Luyện tập, Tiến trình của tôi | Chưa chạy bằng tài khoản Supabase trong lượt này. |
| User xem danh sách học liệu theo từng kỹ năng và bấm Xem thêm | Kiểm tra mã: IPC truy vấn một loại `unit_items` mỗi lần, phân trang 40 dòng, lọc Unit đã duyệt/xuất bản. |
| User ôn từ, đọc/nghe, nộp bộ bài và xem tiến trình | Chưa chạy trên Supabase; các kênh ghi tiến trình yêu cầu schema migration hiện có trong thư mục. |
| Admin không thấy mục Hôm nay hay Tiến trình của mình; vẫn quản lý nguồn và học viên | Kiểm tra mã: điều hướng tách theo vai trò; Admin không đi qua các IPC yêu cầu User. Chưa xác nhận bằng phiên Admin thật. |
| Nghe bài đọc | Kiểm tra mã: phát bằng Speech Synthesis của thiết bị; không có file âm thanh lưu trong Storage. |

Trước khi kiểm tra tay trên project đang dùng, chạy migration cần thiết theo thứ tự đã có trong hướng dẫn schema. Không chạy lại toàn bộ schema tổng hợp trên CSDL đang có; schema tổng hợp dành cho dựng mới. Migration `20261204_sectioned_learning.sql` hiện có cập nhật trạng thái duyệt các Unit đã published nhưng pending thành approved, nên cần rà nội dung đó trước khi áp dụng lên dữ liệu production.
