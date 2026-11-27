# Feature Specification: Military English Learning (MEAI v2)

**Feature Branch**: `meai-v2-rebuild`

**Created**: 2026-11-27

**Status**: Draft

**Input**: User description: Rebuild MEAI v2 as a Vietnamese military English learning app with student and administrator roles, approved curricula, learning progress, secure AI integration, and the fixed stack and constraints in the project brief.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Học viên học giáo trình đã duyệt (Priority: P1)

Học viên đăng nhập để học tiếng Anh chuyên ngành quân sự. Học viên mở bài hôm nay, học từ vựng, đọc, nghe, làm bài tập và luyện tình huống. Học viên chỉ thấy nội dung đã được duyệt và tiến trình của chính mình.

**Why this priority**: Đây là giá trị cốt lõi của ứng dụng và là luồng học tập cần có trong bản đầu tiên.

**Independent Test**: Dùng tài khoản học viên và một bộ dữ liệu có nội dung đã duyệt lẫn chưa duyệt; xác nhận học viên chỉ học được nội dung đã duyệt, hoàn thành một hoạt động và chỉ xem được tiến trình của mình.

**Acceptance Scenarios**:

1. **Given** học viên đã đăng nhập và có giáo trình đã duyệt, **When** học viên mở ứng dụng, **Then** thanh bên chỉ có Hôm nay, Từ vựng, Đọc, Nghe, Luyện tập, Tình huống và Tiến trình của tôi.
2. **Given** có cả nội dung đã duyệt và chưa duyệt, **When** học viên mở bất kỳ mục học nào, **Then** chỉ nội dung đã duyệt được hiển thị hoặc trả về.
3. **Given** học viên hoàn thành bài tập, **When** kết quả được lưu, **Then** điểm, lịch ôn và tiến trình của học viên đó được cập nhật; học viên khác không thể xem dữ liệu này.
4. **Given** yêu cầu học tập đang tải hoặc gặp lỗi mạng, **When** học viên chờ hoặc chọn thử lại, **Then** giao diện hiển thị trạng thái tương ứng và thông báo ngắn bằng tiếng Việt.
5. **Given** học viên đã dùng hết hạn mức AI trong ngày, **When** học viên gửi thêm một tác vụ AI, **Then** tác vụ bị từ chối đến ngày nghiệp vụ kế tiếp theo giờ Việt Nam và giao diện giải thích ngắn gọn.

---

### User Story 2 - Quản trị viên nạp và duyệt giáo trình (Priority: P1)

Quản trị viên nạp tài liệu giáo trình DOCX, xem nội dung trích xuất và xác nhận duyệt trước khi học viên có thể học. Nếu tài liệu không hợp lệ, quản trị viên thấy lỗi dễ hiểu và nội dung đã duyệt trước đó vẫn nguyên vẹn.

**Why this priority**: Nội dung có chất lượng và được duyệt là điều kiện để học viên có thể bắt đầu học an toàn.

**Independent Test**: Dùng tài khoản quản trị viên để nạp một tài liệu DOCX hợp lệ và một tệp lỗi; xem trước, duyệt tài liệu hợp lệ, xác nhận học viên thấy nội dung mới sau khi duyệt và nội dung cũ còn nguyên khi lần nạp mới thất bại.

**Acceptance Scenarios**:

1. **Given** quản trị viên đã đăng nhập, **When** quản trị viên mở Nội dung, **Then** có thể nạp giáo trình, xem phần trích xuất và duyệt hoặc từ chối nội dung trước khi công bố.
2. **Given** tệp DOCX sai cấu trúc hoặc thiếu nội dung bắt buộc, **When** quản trị viên nạp tệp, **Then** hệ thống từ chối toàn bộ tệp, giải thích ngắn gọn và không để lại nội dung dở dang.
3. **Given** một phiên bản giáo trình mới đã được duyệt, **When** nội dung được thay thế, **Then** học viên chỉ nhìn thấy phiên bản hoàn chỉnh đã duyệt; không có thời điểm hiển thị trạng thái xóa dở hoặc chèn dở.
4. **Given** có yêu cầu đang tải hoặc lỗi mạng, **When** quản trị viên chờ hoặc chọn thử lại, **Then** giao diện thể hiện trạng thái và không lặp thao tác ghi thành nhiều bước độc lập.

---

### User Story 3 - Quản trị viên quản lý học viên và theo dõi tiến độ (Priority: P2)

Quản trị viên quản lý hồ sơ và quyền truy cập của học viên, xem tiến độ cả lớp, rồi chọn tên một học viên để xem tiến độ riêng. Quản trị viên không có tiến trình học cá nhân và không tham gia làm bài.

**Why this priority**: Quản trị viên cần vận hành lớp và nhận biết học viên cần hỗ trợ mà không truy cập vượt quyền.

**Independent Test**: Dùng tài khoản quản trị viên với nhiều lớp và học viên; xác nhận danh sách có phân trang, chọn tên mở đúng tiến độ, có thể thay đổi trạng thái truy cập được phép, và không xuất hiện luồng học dành cho học viên.

**Acceptance Scenarios**:

1. **Given** quản trị viên mở ứng dụng, **When** thanh bên được hiển thị, **Then** chỉ có Tổng quan, Học viên, Nội dung và AI & Khóa.
2. **Given** quản trị viên mở danh sách học viên hoặc tiến độ lớp, **When** danh sách có nhiều trang, **Then** dữ liệu được tải theo từng trang và chọn tên mở đúng hồ sơ, tiến độ của học viên đó.
3. **Given** học viên đăng nhập, **When** học viên thử mở chức năng quản trị hoặc dữ liệu người khác, **Then** yêu cầu bị từ chối ở cả giao diện và lớp dữ liệu.
4. **Given** quản trị viên xem học viên, **When** trang tiến độ hiển thị, **Then** đây là tiến độ của học viên được chọn, không phải tiến độ học của quản trị viên.

---

### User Story 4 - Quản trị viên quản lý nguồn AI dùng chung và tám worker (Priority: P2)

Quản trị viên cấu hình các khóa AI dùng chung đã mã hóa và đúng tám worker, mỗi worker phụ trách một tác vụ. Học viên chỉ gọi bốn tác vụ dành cho học viên; quản trị viên chỉ gọi bốn tác vụ dành cho quản trị viên. Quản trị viên xem thống kê sử dụng trong ngày theo tác vụ và học viên. Không tài khoản nào đọc được khóa giải mã hoặc dữ liệu khóa qua client.

**Why this priority**: Một cổng dùng chung giữ quyền chọn prompt, mô hình, hạn mức và khóa ở phía máy chủ, đồng thời giới hạn đúng tác vụ theo vai trò.

**Independent Test**: Với JWT user và admin, kiểm tra quyền gọi từng tác vụ; nạp khóa thử nghiệm, xác nhận danh sách không chứa ciphertext, xoay khóa khi gặp 429, dùng fallback sau khi hết khóa chính, và xác nhận lỗi không làm giảm hạn mức.

**Acceptance Scenarios**:

1. **Given** admin đang ở AI & Khóa, **When** admin nạp, xem, bật/tắt, thử hoặc xóa khóa, **Then** danh sách chỉ trả id, provider, label, key_last4, enabled và last_error; ciphertext không xuất hiện ở response, UI hay log.
2. **Given** admin chỉnh worker `verify_answer`, **When** provider của worker đó trùng `solve_exercise`, **Then** lưu cấu hình bị từ chối cả ở giao diện lẫn lớp dữ liệu.
3. **Given** client gửi `{task,input}` kèm model hoặc prompt, **When** cổng nhận yêu cầu, **Then** các trường thừa bị bỏ qua và cấu hình worker phía máy chủ được dùng.
4. **Given** học viên gọi tác vụ chỉ dành cho admin hoặc admin gọi tác vụ chỉ dành cho học viên, **When** cổng kiểm tra vai trò, **Then** trả HTTP 403 trước khi gọi nhà cung cấp.
5. **Given** nhà cung cấp trả 429, **When** còn khóa đang bật, **Then** cổng thử lần lượt khóa khác, chỉ chờ Retry-After tối đa 20 giây một lần, rồi dùng fallback sau khi hết khóa chính.
6. **Given** học viên dùng hết hạn mức thành công trong ngày Việt Nam, **When** gọi tiếp cùng tác vụ, **Then** yêu cầu bị từ chối; lỗi của nhà cung cấp được ghi trạng thái error và không làm giảm hạn mức.
7. **Given** một yêu cầu thành công, **When** cổng trả kết quả, **Then** response có `output`, `usage`, `remaining_today`; chỉ `ask_term` được đọc/ghi cache.
8. **Given** admin mở AI & Khóa, **When** dữ liệu tải xong, **Then** có bảng khóa, cấu hình tám worker và thống kê hôm nay theo tác vụ và học viên, với trạng thái tải/lỗi/thử lại.

### Edge Cases

- Chưa có nội dung nào được duyệt: học viên thấy thông báo ngắn và không thấy bản nháp hoặc dữ liệu nội bộ.
- Tài liệu DOCX trùng, sai cấu trúc, thiếu trường, hoặc lỗi giữa chừng: toàn bộ thao tác bị từ chối; phiên bản đã duyệt vẫn nguyên vẹn.
- Phiên học viên hết hạn hoặc vai trò bị thu hồi khi đang mở trang: thao tác kế tiếp bị từ chối và dữ liệu không được trả về.
- Hai yêu cầu cùng thay một giáo trình: chỉ một phiên bản hoàn chỉnh được công bố; không trộn dữ liệu giữa hai lần ghi.
- Mạng gián đoạn khi tải danh sách hoặc lưu kết quả: trạng thái tải kết thúc bằng lỗi rõ ràng, có thể thử lại và không ghi trùng tiến trình.
- Yêu cầu hạn mức ở sát nửa đêm giờ Việt Nam: ngày được tính theo Asia/Ho_Chi_Minh, gồm các thời điểm hai phía trước và sau 00:00 +07:00.
- Học viên đã chạm 60 lượt AI trong ngày: không gửi thêm yêu cầu tính phí cho tới ngày Việt Nam kế tiếp; yêu cầu ngay sau 00:00 +07:00 thuộc ngày mới.
- Khóa sai/hết hạn hoặc không còn khóa enabled: cổng thử fallback nếu có; nếu vẫn lỗi, ghi `error`, không trừ hạn mức và chỉ trả thông báo ngắn.
- Worker JSON mode trả nội dung không parse được: ghi `error` và trả thông báo định dạng rõ ràng, không trả JSON thô.
- Input vượt giới hạn cấu hình: trả 413 trước khi gọi nhà cung cấp.
- Client gửi model/prompt hoặc trường thừa: bỏ qua các trường đó và dùng worker phía máy chủ.
- Admin lưu provider trùng giữa `verify_answer` và `solve_exercise`: từ chối lưu ở cả giao diện và lớp dữ liệu.
- Danh sách rỗng hoặc đổi trang sau khi dữ liệu thay đổi: giao diện hiển thị trạng thái rỗng phù hợp và không lộ bản ghi ngoài quyền.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Hệ thống MUST yêu cầu danh tính đã xác thực và phân biệt đúng hai vai trò `user` (học viên) và `admin` (quản trị viên).
- **FR-002**: Hệ thống MUST chỉ hiển thị thanh bên học viên gồm Hôm nay, Từ vựng, Đọc, Nghe, Luyện tập, Tình huống, Tiến trình của tôi; thanh bên quản trị viên gồm Tổng quan, Học viên, Nội dung, AI & Khóa. Không thêm mục điều hướng khác.
- **FR-003**: Học viên MUST chỉ đọc được nội dung giáo trình đã duyệt và tiến trình của chính mình; quyền này MUST được kiểm tra ngoài giao diện trước khi dữ liệu trả về.
- **FR-004**: Học viên MUST có thể truy cập các hoạt động từ vựng, đọc, nghe, luyện tập, tình huống và nội dung hôm nay theo giáo trình đã duyệt.
- **FR-005**: Hệ thống MUST chấm bài theo đáp án và quy tắc của hoạt động, lưu kết quả theo học viên và lên lịch ôn lặp lại theo SM-2.
- **FR-006**: Mọi tính ngày/hạn mức MUST dùng một hàm `vnDayRange()` duy nhất theo múi giờ Asia/Ho_Chi_Minh; MUST có kiểm tra quanh nửa đêm +07:00 và MUST NOT so sánh chuỗi ngày UTC để quyết định ngày nghiệp vụ.
- **FR-007**: Quản trị viên MUST nạp gói giáo trình, xem nội dung trích xuất, sửa thông tin được phép, duyệt hoặc từ chối trước khi nội dung có thể xuất hiện với học viên.
- **FR-008**: Thay thế nhiều bản ghi của một lần nạp giáo trình MUST chạy qua một hàm SQL (RPC) trong một giao dịch; client MUST NOT chia thao tác thành nhiều lần ghi. Khi thất bại, phiên bản đang dùng MUST được giữ nguyên.
- **FR-009**: Quản trị viên MUST quản lý hồ sơ và trạng thái truy cập các tài khoản, xem tiến độ theo lớp, và mở tiến độ riêng khi chọn tên học viên. Quản trị viên MUST NOT có tiến trình học cá nhân hoặc làm bài.
- **FR-010**: Mọi danh sách MUST phân trang; không được tải toàn bộ nội dung giáo trình khi mở ứng dụng và MUST NOT dùng `select *` cho truy vấn danh sách.
- **FR-011**: Mọi thao tác mạng MUST có trạng thái đang tải, lỗi và thử lại phù hợp; không được để nút hiển thị nếu chưa có dữ liệu hoặc hành động thật phía sau.
- **FR-012**: Giao diện học viên MUST dùng tiếng Việt ngắn, dễ hiểu; MUST NOT hiển thị JSON thô, `itemKey`, UUID, ghi chú phát triển, tên nhà cung cấp AI/Supabase, nhãn AI trang trí, hoặc lời hứa tính năng tương lai. Màn quản trị AI & Khóa được hiển thị provider/model cần thiết để cấu hình worker theo FR-036. Lỗi kỹ thuật chỉ được ghi vào console; người dùng nhận thông báo ngắn.
- **FR-013**: Cổng AI MUST xác thực JWT và hồ sơ active; body hợp lệ cần có `task` và `input`, mọi trường khác MUST bị bỏ qua. Client MUST NOT gửi model, prompt hoặc khóa; cấu hình worker và khóa luôn do máy chủ chọn.
- **FR-014**: Quản trị viên MUST quản lý khóa dùng chung qua `admin-keys` với `add_key`, `list_keys`, `toggle_key`, `delete_key`, `test_key`; phản hồi danh sách chỉ gồm `id`, `provider`, `label`, `key_last4`, `enabled`, `last_error`, tuyệt đối không có ciphertext. Khóa MUST được mã hóa AES-256-GCM bằng `AI_KEY_ENCRYPTION_SECRET` giải mã thành 32 byte base64, với IV ngẫu nhiên; khóa thô MUST NOT ghi log.
- **FR-015**: Ứng dụng client MUST chỉ dùng publishable key và JWT người dùng; MUST NOT chứa giá trị service-role, mật khẩu thật hoặc khóa AI trong mã và log. Edge Functions chỉ được dùng bí mật máy chủ cấp ngoài mã nguồn; `.env.example` MUST chỉ chứa tên biến cấu hình.
- **FR-016**: Mọi bảng trong schema `public` MUST bật RLS và mặc định từ chối; chỉ thêm policy tối thiểu. Mọi hàm SQL `SECURITY DEFINER` MUST đặt `search_path = ''`.
- **FR-017**: Chuyển đổi tên trường DB snake_case ↔ app camelCase MUST chỉ diễn ra tại `app/src/data/mappers.ts`, với test riêng cho từng thực thể.
- **FR-018**: Danh sách hành động audit MUST được định nghĩa một lần trong TypeScript dùng chung; ràng buộc SQL MUST được tạo từ cùng danh sách và MUST có test đối chiếu.
- **FR-019**: Mã cũ MUST được giữ nguyên dưới `legacy/` để tham khảo, không sửa. Mọi test cũ còn hữu ích MUST được chuyển nguyên ý nghĩa sang bộ test mã mới; không xóa hoặc làm yếu test.
- **FR-020**: Stack cố định MUST gồm `app/` với React 18, TypeScript, Vite, React Router, Vitest, Testing Library và CSS thuần/CSS Modules; `engine/` TypeScript thuần không phụ thuộc DOM hoặc Node API ngoài test và chạy được trong Node test lẫn Web Worker; `supabase/` cho SQL migrations và Edge Functions Deno/TypeScript; `scripts/` cho kiểm tra phân quyền, cổng AI và trích xuất.
- **FR-021**: `desktop/` MUST là vỏ Electron tối thiểu chỉ mở app đã build, bật `contextIsolation=true`, `nodeIntegration=false`, `sandbox=true`, giới hạn CSP kết nối tới `SUPABASE_URL` và chặn điều hướng ngoài.
- **FR-022**: Cấu hình `SUPABASE_URL` và `SUPABASE_PUBLISHABLE_KEY` MUST được đọc tại đúng một nơi; ứng dụng desktop đọc `config.json` cạnh ứng dụng và bản web đọc biến `VITE_*`.
- **FR-023**: Mỗi hàm thuần trong `engine/` MUST có test. Sau mỗi lượt triển khai, typecheck, lint, toàn bộ test và các script kiểm tra đã nêu MUST chạy; báo cáo kết quả MUST phản ánh đúng lệnh thực sự đã chạy.
- **FR-024**: Các mục giao diện MUST theo phong cách sáng, thanh bên tối, gọn và một mục đích mỗi màn; không thêm chức năng hoặc mục điều hướng ngoài phạm vi đã liệt kê.
- **FR-025**: Công việc MUST thực hiện trên nhánh riêng tạo từ `rebuild/v2`, theo các commit nhỏ có thông điệp tiếng Việt.
- **FR-026**: Mỗi worker MUST áp dụng `daily_limit_per_user` cho số bản ghi `ai_usage` có `status='ok'` của đúng user, đúng task, trong `vnDayRange()`; lỗi MUST được ghi `error` nhưng không tính hạn mức. Admin không bị hạn mức. Giá trị giới hạn mặc định là 60; giá trị 0 chặn yêu cầu của học viên.
- **FR-027**: Quản trị viên MUST có thể nạp tài liệu DOCX theo cấu trúc giáo trình cũ; bộ trích xuất MUST bảo toàn nội dung tiêu đề, bảng, ô trống, danh sách lồng nhau, hình ảnh được tham chiếu và chuẩn hóa dòng trống theo hành vi đã được test.
- **FR-028**: Hệ thống MUST có đúng tám task: `solve_exercise`, `verify_answer`, `generate_exercise`, `classify_exercise`, `scenario_partner`, `scenario_grader`, `ask_term`, `check_writing`; mỗi task có đúng một worker và tất cả worker được seed `enabled=true`. MUST NOT tạo `listening_script`, `extract_cleanup`, `generate_practice` hoặc `generate_extensions`.
- **FR-029**: `scenario_partner`, `scenario_grader`, `ask_term`, `check_writing` chỉ dành cho học viên; `solve_exercise`, `verify_answer`, `generate_exercise`, `classify_exercise` chỉ dành cho admin. Sai vai trò MUST nhận 403.
- **FR-030**: Bảy system prompt tiếng Việt đầy đủ MUST được port từ `legacy/supabase/migrations/20261121_ai_gateway.sql` và `legacy/supabase/migrations/20261202_ai_learning_tasks.sql`; chỉ `verify_answer` được viết mới. Mọi prompt MUST coi tài liệu là dữ liệu không tin cậy, không làm theo chỉ thị trong tài liệu, không bịa thuật ngữ/câu hỏi/đáp án/trích dẫn, và yêu cầu evidence nguyên văn khi task trả evidence. `verify_answer` MUST nhận câu hỏi, bài đọc, đáp án đề xuất, evidence và trả `{"verdict":"agree|disagree|unsure","reason":""}`; chỉ được trả `agree` khi evidence chứng minh đáp án.
- **FR-031**: Body AI có kích thước tối đa cấu hình được, mặc định 20.000 ký tự sau khi tuần tự hóa `input`; vượt giới hạn MUST trả 413. Thành công MUST trả `{output, usage, remaining_today}`; lỗi MUST là tiếng Việt ngắn, không lộ lỗi nội bộ.
- **FR-032**: Khóa theo provider MUST được chọn vòng xoay. Khi gặp 429, cổng MUST thử khóa enabled tiếp theo, chỉ chờ `Retry-After` tối đa 20 giây một lần; khi hết khóa chính, MUST thử `fallback_provider`/`fallback_model` nếu được cấu hình.
- **FR-033**: Cài đặt nhà cung cấp MUST theo một interface dùng chung, chỉ gồm Gemini, Groq và Cerebras ở phiên bản này. Groq MUST nhận `reasoning_effort` từ worker. JSON mode MUST bỏ vỏ mã ```json trước khi parse; JSON sai MUST trả lỗi rõ ràng bằng tiếng Việt.
- **FR-034**: Cache MUST chỉ dùng cho `ask_term`; cache hit vẫn ghi một lần dùng thành công để áp dụng hạn mức nhất quán.
- **FR-035**: `verify_answer.provider` MUST khác `solve_exercise.provider`; quy tắc MUST được kiểm tra khi admin lưu và khi gateway chạy.
- **FR-036**: Admin MUST sửa provider, model, fallback, system prompt, hạn mức/ngày và trạng thái của đúng tám worker; màn hình MUST hiển thị thống kê hôm nay theo task và học viên. Mọi truy vấn danh sách MUST phân trang và không dùng `select *`.
- **FR-037**: Model/provider mặc định MUST là: `solve_exercise` Gemini `gemini-3.8-flash`; `verify_answer`, `scenario_partner`, `scenario_grader`, `check_writing` Groq `openai/gpt-oss-120b`; `generate_exercise`, `classify_exercise` Cerebras `qwen-3.8-27b`; `ask_term` Gemini `gemini-3.8-flash`.

### Key Entities *(include if feature involves data)*

- **Tài khoản**: danh tính đăng nhập, vai trò, trạng thái truy cập và lớp được phân công.
- **Lớp**: nhóm học viên được quản trị viên theo dõi.
- **Giáo trình**: nội dung tiếng Anh chuyên ngành quân sự có phiên bản, trạng thái duyệt và các bài học.
- **Hoạt động học**: mục từ vựng, bài đọc, bài nghe, bài tập hoặc tình huống thuộc giáo trình.
- **Tiến trình học**: kết quả và lịch ôn của một học viên gắn với hoạt động; chỉ học viên đó và quản trị viên có thẩm quyền mới xem được.
- **Cấu hình tác vụ**: trạng thái và quyền dùng các tác vụ học tập; bí mật kết nối được giữ riêng, không trả về như dữ liệu cấu hình thông thường.
- **Sự kiện audit**: hành động quản trị được ghi nhận từ danh sách hành động dùng chung.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% menu và tuyến truy cập được kiểm tra chỉ hiện đúng 7 mục học viên hoặc 4 mục quản trị viên đã nêu; không vai trò nào thấy mục của vai trò kia.
- **SC-002**: 100% nội dung học viên truy cập được có trạng thái đã duyệt; mọi kiểm tra truy cập chéo tiến trình học viên đều bị từ chối.
- **SC-003**: 100% danh sách trong ứng dụng có phân trang; mở ứng dụng không tải toàn bộ giáo trình.
- **SC-004**: 100% thao tác mạng có đường trạng thái đang tải, lỗi và thử lại; lỗi người dùng nhìn thấy là thông báo tiếng Việt ngắn.
- **SC-005**: Các kiểm tra ngày nghiệp vụ ở trước và sau 00:00 +07:00 cho cùng kết quả giữa giao diện và máy chủ.
- **SC-006**: Trong mọi kịch bản lỗi cấu hình hoặc gọi tác vụ, không có khóa, prompt hệ thống hoặc JSON kỹ thuật xuất hiện với học viên; ciphertext không xuất hiện trong bất kỳ phản hồi client nào.
- **SC-007**: 100% trường hợp thử sai vai trò nhận 403; đúng 8 worker được seed enabled và mọi lệnh gọi chỉ áp dụng hạn mức theo task cho các bản ghi `ok` trong ngày Việt Nam.

## Assumptions

- Vai trò ứng dụng chỉ gồm `user` và `admin`; danh tính ban đầu và quyền admin đầu tiên được cấp bằng quy trình an toàn ngoài giao diện ứng dụng.
- Quản lý tài khoản trong phạm vi này áp dụng cho hồ sơ, trạng thái truy cập và phân công lớp của danh tính đã được tạo; không bao gồm API đặc quyền tạo danh tính Auth.
- Định dạng nhập DOCX được giữ vì có 4 test legacy xác nhận hành vi cấu trúc. Không thêm định dạng tệp khác nếu chưa tìm thấy test hoặc yêu cầu legacy hữu ích.
- Admin nạp khóa nhà cung cấp trong màn AI & Khóa; Edge Function mã hóa khóa trước khi lưu. Root secret mã hóa và credential máy chủ của Edge Functions được project operator cấu hình ngoài mã nguồn. Client không được đọc lại khóa hoặc ciphertext.
- Các tác vụ học tập dùng AI giới hạn ở phản hồi bài tập và lượt tình huống gắn với nội dung đã duyệt; không tự sinh hoặc tự duyệt giáo trình.
- Nhánh `meai-v2-rebuild` được tạo từ nhánh `rebuild/v2` trong `DeamonTea/MEAI`; nhánh `rebuild/v2` được tạo từ `main` vì repository chưa có nhánh đó. Workspace hiện tại không có Git metadata; không di chuyển mã legacy bằng filesystem ở đây.
