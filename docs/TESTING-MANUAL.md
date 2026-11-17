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
