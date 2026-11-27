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

### User Story 4 - Quản trị viên quản lý kết nối và khóa dùng cho tác vụ học tập (Priority: P2)

Quản trị viên kiểm soát trạng thái kết nối và quyền dùng các tác vụ học tập. Vì thông tin cấu hình khóa máy chủ cần quyền quản trị dự án, thao tác nạp hoặc xoay khóa được thực hiện ngoài ứng dụng bởi người vận hành được ủy quyền; ứng dụng không nhận hoặc trả lại giá trị bí mật. Học viên chỉ dùng tác vụ gắn với bài học, không chọn mô hình hay gửi chỉ dẫn hệ thống.

**Why this priority**: Tác vụ hỗ trợ học tập cần hoạt động mà không làm lộ bí mật hoặc cho phép client tự chọn quyền xử lý.

**Independent Test**: Với cấu hình bí mật thử nghiệm, xác nhận quản trị viên thấy trạng thái kết nối và quyền tác vụ nhưng không đọc được giá trị khóa; học viên chỉ gọi tác vụ được phép và giao diện không hiển thị nhà cung cấp hay tên nội bộ.

**Acceptance Scenarios**:

1. **Given** quản trị viên mở AI & Khóa, **When** cấu hình tác vụ hoặc tình trạng khóa thay đổi bởi người vận hành được ủy quyền, **Then** ứng dụng hiển thị trạng thái mới nhưng không cho xem giá trị bí mật.
2. **Given** học viên yêu cầu phản hồi bài tập hoặc lượt tình huống được hỗ trợ, **When** yêu cầu được gửi, **Then** chỉ tác vụ và dữ liệu đầu vào được gửi; hệ thống tự kiểm tra quyền và chọn cấu hình phía máy chủ.
3. **Given** khóa bị vô hiệu hóa, tác vụ không hợp lệ hoặc dịch vụ không khả dụng, **When** học viên gửi yêu cầu, **Then** hệ thống không tiết lộ bí mật hay lỗi kỹ thuật và hiển thị thông báo tiếng Việt ngắn kèm khả năng thử lại khi phù hợp.

---

### Edge Cases

- Chưa có nội dung nào được duyệt: học viên thấy thông báo ngắn và không thấy bản nháp hoặc dữ liệu nội bộ.
- Tài liệu DOCX trùng, sai cấu trúc, thiếu trường, hoặc lỗi giữa chừng: toàn bộ thao tác bị từ chối; phiên bản đã duyệt vẫn nguyên vẹn.
- Phiên học viên hết hạn hoặc vai trò bị thu hồi khi đang mở trang: thao tác kế tiếp bị từ chối và dữ liệu không được trả về.
- Hai yêu cầu cùng thay một giáo trình: chỉ một phiên bản hoàn chỉnh được công bố; không trộn dữ liệu giữa hai lần ghi.
- Mạng gián đoạn khi tải danh sách hoặc lưu kết quả: trạng thái tải kết thúc bằng lỗi rõ ràng, có thể thử lại và không ghi trùng tiến trình.
- Yêu cầu hạn mức ở sát nửa đêm giờ Việt Nam: ngày được tính theo Asia/Ho_Chi_Minh, gồm các thời điểm hai phía trước và sau 00:00 +07:00.
- Học viên đã chạm 60 lượt AI trong ngày: không gửi thêm yêu cầu tính phí cho tới ngày Việt Nam kế tiếp; yêu cầu ngay sau 00:00 +07:00 thuộc ngày mới.
- Khóa bị sai hoặc tác vụ AI không có quyền: yêu cầu thất bại đóng, không hiện tên nhà cung cấp, bí mật, JSON thô hay thông tin nội bộ.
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
- **FR-012**: Giao diện MUST dùng tiếng Việt ngắn, dễ hiểu; MUST NOT hiển thị JSON thô, `itemKey`, UUID, ghi chú phát triển, tên nhà cung cấp AI/Supabase, nhãn AI trang trí, hoặc lời hứa tính năng tương lai. Lỗi kỹ thuật chỉ được ghi vào console; người dùng nhận thông báo ngắn.
- **FR-013**: Cổng tác vụ học tập MUST xác thực JWT, chỉ chấp nhận dữ liệu `{task, input}`, tự xác định prompt/mô hình/khóa ở phía máy chủ và từ chối tác vụ ngoài danh sách cho phép. Client MUST NOT gửi mô hình, prompt hệ thống hoặc khóa.
- **FR-014**: Quản trị viên MUST xem trạng thái kết nối và quản lý quyền dùng tác vụ; việc nạp/xoay khóa máy chủ MUST dùng cấu hình được bảo vệ ngoài ứng dụng, không dùng `service_role` trong app. Bí mật MUST NOT được đọc lại, ghi vào log, đóng gói trong ứng dụng hoặc trả về client.
- **FR-015**: Ứng dụng MUST chỉ dùng publishable key và JWT người dùng; MUST NOT chứa `service_role`, mật khẩu thật hoặc khóa AI trong mã và log. `.env.example` MUST chỉ chứa tên biến cấu hình.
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
- **FR-026**: Học viên MUST bị giới hạn 60 lượt AI mỗi ngày theo Asia/Ho_Chi_Minh, giữ nguyên giới hạn đã có trong mã cũ; yêu cầu vượt hạn mức MUST bị từ chối trước khi gọi dịch vụ bên ngoài.
- **FR-027**: Quản trị viên MUST có thể nạp tài liệu DOCX theo cấu trúc giáo trình cũ; bộ trích xuất MUST bảo toàn nội dung tiêu đề, bảng, ô trống, danh sách lồng nhau, hình ảnh được tham chiếu và chuẩn hóa dòng trống theo hành vi đã được test.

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
- **SC-006**: Trong mọi kịch bản lỗi cấu hình hoặc gọi tác vụ, không có khóa, prompt hệ thống, mô hình nội bộ hoặc JSON kỹ thuật xuất hiện với người dùng.

## Assumptions

- Vai trò ứng dụng chỉ gồm `user` và `admin`; danh tính ban đầu và quyền admin đầu tiên được cấp bằng quy trình an toàn ngoài giao diện ứng dụng.
- Quản lý tài khoản trong phạm vi này áp dụng cho hồ sơ, trạng thái truy cập và phân công lớp của danh tính đã được tạo; không bao gồm API đặc quyền tạo danh tính Auth.
- Định dạng nhập DOCX được giữ vì có 4 test legacy xác nhận hành vi cấu trúc. Không thêm định dạng tệp khác nếu chưa tìm thấy test hoặc yêu cầu legacy hữu ích.
- Khóa tác vụ được cấu hình trong kho bí mật phía máy chủ bởi project operator ngoài ứng dụng; giao diện chỉ nhận trạng thái và quản lý quyền dùng tác vụ. Không tạo endpoint ứng dụng để đọc hoặc ghi khóa nếu việc đó cần quyền quản trị dự án hoặc làm lộ bí mật.
- Các tác vụ học tập dùng AI giới hạn ở phản hồi bài tập và lượt tình huống gắn với nội dung đã duyệt; không tự sinh hoặc tự duyệt giáo trình.
- Nhánh `meai-v2-rebuild` được tạo từ nhánh `rebuild/v2` trong `DeamonTea/MEAI`; nhánh `rebuild/v2` được tạo từ `main` vì repository chưa có nhánh đó. Workspace hiện tại không có Git metadata; không di chuyển mã legacy bằng filesystem ở đây.
