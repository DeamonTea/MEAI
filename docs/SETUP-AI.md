# Cấu hình cổng AI MEAI

## Thứ tự cập nhật CSDL

1. Trên CSDL mới, chạy `supabase/MEAI-Supabase-schema.sql` một lần.
2. Chạy các migration theo thứ tự tên, bảo đảm `20261120_auth_rls.sql` đã chạy.
3. Chạy `supabase/migrations/20261121_ai_gateway.sql` trong Supabase SQL Editor hoặc CLI.
4. Chạy `supabase/migrations/20261201_admin_conversation_access.sql` để Admin đang hoạt động có thể dùng thử Hỏi AI/Hội thoại; học viên vẫn giữ nguyên quyền.
5. Chạy `supabase/migrations/20261202_ai_learning_tasks.sql` để bật các tab Luyện tập AI, Học liệu mở rộng, Luyện viết và nhận diện dạng bài tập.

Hai migration mới có thể chạy lại nhiều lần: `20261201` tự tạo bảng `conversation_sessions` nếu dự án chưa chạy `20261120_data_layer_storage.sql`; `20261202` yêu cầu bảng AI gateway đã có từ `20261121`. Nếu chưa chạy bước nào, SQL Editor sẽ báo rõ tên migration cần chạy trước.

## Lỗi thường gặp khi đăng nhập

- **"Không tải được dữ liệu từ Supabase"** hoặc **"Thiếu hàm Supabase meai_unit_index"**: dự án chưa chạy `supabase/migrations/20261120_data_layer_storage.sql`. Đây là migration tạo hàm `meai_unit_index()` mà ứng dụng dùng để tải danh sách Unit. Chạy lại theo đúng thứ tự: `20261120_auth_rls.sql` → `20261120_data_layer_storage.sql` → `20261121_ai_gateway.sql` → `20261201_admin_conversation_access.sql` → `20261202_ai_learning_tasks.sql`.
- **"Thiếu bảng Supabase …"**: thông báo nêu tên bảng còn thiếu; chạy migration tương ứng ở trên.
- **"Supabase từ chối quyền truy cập"**: kiểm tra tài khoản còn `active`, đúng `role`, và đã chạy đủ migration RLS.

Nếu dự án đang dùng Supabase Auth và các migration trước đó, chỉ chạy các migration mới chưa áp dụng (`20261121_ai_gateway.sql`, `20261201_admin_conversation_access.sql`, `20261202_ai_learning_tasks.sql`); không chạy lại file schema tổng hợp trên dữ liệu đang hoạt động.

## Edge Function và secrets

Từ thư mục dự án, đăng nhập Supabase CLI và liên kết dự án đúng `project-ref`. Cấu hình `SUPABASE_SERVICE_ROLE_KEY` trong secrets của Supabase, không đặt vào `config.json`, `.env` dùng bởi ứng dụng, mã nguồn hay gói cài đặt.

Tạo khóa mã hóa AES-256-GCM ngẫu nhiên 32 byte, gửi thẳng vào Supabase Secrets rồi xóa biến PowerShell:

```powershell
$AI_KEY_ENCRYPTION_SECRET = node -e "process.stdout.write(require('node:crypto').randomBytes(32).toString('base64'))"
npx supabase secrets set AI_KEY_ENCRYPTION_SECRET=$AI_KEY_ENCRYPTION_SECRET --project-ref <PROJECT_REF>
Remove-Variable AI_KEY_ENCRYPTION_SECRET
```

Nếu `SUPABASE_SERVICE_ROLE_KEY` chưa có trong secrets của project, đặt riêng bằng Supabase CLI; không commit hoặc gửi khóa này vào ứng dụng:

```powershell
npx supabase secrets set SUPABASE_SERVICE_ROLE_KEY=<SERVICE_ROLE_KEY> --project-ref <PROJECT_REF>
```

Deploy hai function mới:

```powershell
npx supabase functions deploy admin-keys --project-ref <PROJECT_REF>
npx supabase functions deploy ai-gateway --project-ref <PROJECT_REF>
```

`admin-users` tiếp tục dùng function đã có. Có thể kiểm tra tên secrets bằng `npx supabase secrets list --project-ref <PROJECT_REF>`; lệnh này không hiển thị giá trị.

## Thiết lập trong ứng dụng

1. Cập nhật ứng dụng và đăng nhập bằng Admin.
2. Mở **AI & Khóa**, thêm API key theo nhà cung cấp, bấm **Thử**, rồi bật key.
3. Kiểm tra 5 worker có prompt lấy từ mã cũ đã bật. Ba worker `extract_cleanup`, `verify_answer`, `listening_script` được tạo ở trạng thái tắt vì mã hiện tại không có prompt tương ứng; không bật khi chưa có prompt được duyệt.
4. Lưu cấu hình worker sau khi sửa; `verify_answer` phải dùng nhà cung cấp khác `solve_exercise`. Hạn mức `0` nghĩa là không giới hạn lượt/ngày; Admin luôn không bị giới hạn.

Khóa đã nhập được gửi tới `admin-keys` để mã hóa và lưu trong `ai_keys`; danh sách trong ứng dụng chỉ trả nhãn và 4 ký tự cuối. Khóa mã hóa gốc chỉ được lưu ở Supabase Secrets. Mất khóa mã hóa gốc sẽ khiến các API key đã lưu không thể giải mã.

Cổng AI mặc định giới hạn dữ liệu đầu vào ở 20.000 ký tự JSON. Có thể đặt secret `AI_MAX_INPUT_CHARS` để đổi giới hạn (từ 1.000 đến 100.000). Cache tùy chọn được dùng ngầm cho `extract_cleanup`, `listening_script` và `ask_term`; người dùng ứng dụng không đọc hoặc ghi được bảng `ai_cache`.

## Kiểm tra live trên project thử

`scripts/check-gateway.mjs` tạo lượt gọi AI, tạm đổi cấu hình worker `ask_term`, sau đó tự khôi phục. Chỉ dùng project Supabase thử và tài khoản User dùng riêng, không dùng production. Thêm các biến tên trong `.env.example` vào `.env` local, bật hai cờ kiểm tra rồi chạy:

```powershell
$env:AI_GATEWAY_LIVE_TEST = 'true'
$env:AI_GATEWAY_TEST_ALLOW_MUTATION = 'true'
node scripts/check-gateway.mjs
```

Script không in mật khẩu hay khóa. Sau khi chạy, xác nhận worker `ask_term` đã trở lại cấu hình ban đầu trong Supabase Dashboard.
