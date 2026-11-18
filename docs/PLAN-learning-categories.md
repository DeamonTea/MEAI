# Kế hoạch: học theo các mục lớn

- Sửa `src/index.html` và thêm `src/learning-renderer.js`: màn học viên bắt đầu từ kế hoạch và các mục Từ vựng, Đọc, Nghe, Luyện tập, Tiến trình; Admin giữ thư viện làm nơi quản lý nguồn. `src/renderer.js` hiện có được giữ để bảo toàn các màn quản trị và luồng cũ.
- Sửa `src/data/content.js` và `src/main.cjs`: tải nội dung theo loại, có phân trang và giữ thông tin sách/Unit làm nguồn trích dẫn nội bộ.
- Sửa `src/preload.cjs` để chỉ thêm IPC tối thiểu cần cho danh mục học và dashboard; giữ nguyên các API hiện có.
- Nối `src/data/learning.js` và `src/data/progress.js` vào tiến trình học, mục tiêu cá nhân và gợi ý bước học tiếp theo; không tạo tiến trình cho Admin.
- Tạo mục Nghe từ bài đọc hiện có bằng Speech Synthesis; không gọi worker `listening_script` đang thiếu prompt, không thêm khóa hay nhà cung cấp mới.
- Rà soát `supabase/migrations/20261204_sectioned_learning.sql` và đồng bộ schema tổng hợp; nếu cần thêm cấu trúc, tạo migration idempotent và giữ nguyên dữ liệu cũ.
- Thêm `node:test` cho gợi ý học, phân loại danh mục và ánh xạ nguồn (`test/learning-dashboard.test.cjs`, `test/learning-content.test.cjs`); giữ nguyên toàn bộ test cũ.
- Không xóa bảng giáo trình/Unit, migration, dữ liệu hoặc chức năng Admin; không triển khai migration lên project Supabase trong lượt này.
