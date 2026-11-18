# Kế hoạch sửa nút mở giáo trình

- Đọc `src/learning-renderer.js`, `src/renderer.js` và `src/data/content.js` trước khi đổi điều hướng.
- Sửa duy nhất `src/learning-renderer.js`: cho phép Admin vào lại màn `book` để đọc, duyệt và kiểm tra giáo trình.
- Giữ màn giáo trình chỉ dành cho Admin; User tiếp tục học qua các mục kỹ năng.
- Không tự đổi trạng thái duyệt/xuất bản và không thay RLS; nội dung học viên chỉ hiện khi đã duyệt/xuất bản.
- Thêm test hồi quy kiểm tra Admin được phép vào màn nguồn giáo trình, nếu test renderer hiện có hỗ trợ.
- Chạy `node --check` cho file sửa và `npm test`; không chạy thao tác Supabase live.
