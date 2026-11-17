# Kiểm kê API dữ liệu hiện tại

Đọc `src/main.cjs`, `src/preload.cjs` và các chỗ gọi `window.meai.*` trong `src/renderer.js` trước khi sửa mã. Các handler dưới đây là toàn bộ 45 kênh IPC hiện có. `db` hiện là `meai-next.json`; một số handler đã gọi Supabase REST bằng `fetch`, rồi cập nhật lại `db` qua `save()`. Thay thế sẽ dùng `supabase-js` với session JWT hiện tại; không dùng service-role trong ứng dụng.

| IPC / API renderer | Hiện tại: cục bộ / sync | Truy vấn Supabase thay thế | Quyền |
|---|---|---|---|
| `state` / `meai.state` | Đọc `db.books`, `settings`, `sessions`, `reviewStatus`; login mới kéo cloud rồi lưu JSON | `content.listBooks` + `content.listUnits` phân trang; chỉ metadata; lấy nhắc nhở/ôn tập riêng theo tài khoản; chưa lấy `unit_items` | Admin và User đang hoạt động; nội dung theo RLS, tiến trình chỉ User của chính mình |
| `login` / `meai.login` | Supabase Auth + profile, sau đó đồng bộ sách và tiến trình vào JSON | `auth.signInWithPassword`, `profiles.select` theo `auth.uid()`, sau đó tải metadata cần thiết | Chưa đăng nhập; profile chỉ chủ tài khoản/active Admin |
| `change-password` / `meai.changePassword` | Supabase Auth và RPC | `auth.updateUser` + `rpc('clear_must_change')` | Tài khoản đang đăng nhập, bắt buộc đổi mật khẩu |
| `logout` / `meai.logout` | Đăng xuất Auth; giữ JSON | `auth.signOut`, xóa trạng thái trong bộ nhớ | Tài khoản đang đăng nhập |
| `admin-data` / `meai.adminData` | Đọc phần lớn dữ liệu từ Supabase REST; thống kê ở main | `admin.listLearners`, `admin.listHistory`, `admin.getOverview`, `admin.listReports`, `admin.listAuditLogs`, phân trang | Admin; chỉ User mới có thống kê tiến trình |
| `create-user` / `meai.createUser` | Gọi `admin-users`; mật khẩu tạm giữ trong bộ nhớ | `functions.invoke('admin-users')`; profile do Edge Function quản lý | Admin |
| `select-users-excel` / `meai.selectUsersExcel` | Đọc Excel cục bộ; truy vấn tên đăng nhập đã có | `admin.listUsernames` qua Supabase; giữ file Excel và bản xem trước trong bộ nhớ | Admin |
| `bulk-create-users` / `meai.bulkCreateUsers` | Gọi `admin-users`; mật khẩu tạm giữ trong bộ nhớ | `functions.invoke('admin-users')` | Admin |
| `set-user-active` / `meai.setUserActive` | Gọi `admin-users` | `functions.invoke('admin-users')` | Admin |
| `reset-user-password` / `meai.resetUserPassword` | Đọc profile rồi gọi `admin-users`; mật khẩu tạm trong bộ nhớ | `admin.getUser` + `functions.invoke('admin-users')` | Admin |
| `download-created-passwords` / `meai.downloadCreatedPasswords` | Xuất danh sách mật khẩu tạm đang giữ trong bộ nhớ | Không truy vấn CSDL; Excel tạo bằng main | Admin |
| `send-reminders` / `meai.sendReminders` | Ghi Supabase REST | `progress.insertReminders` | Admin; chỉ gửi tới User |
| `ack-reminders` / `meai.ackReminders` | Cập nhật REST theo `user_id` | `progress.markRemindersRead` | User của chính mình |
| `practice-history` / `meai.savePracticeResult` | Ghi `learning_history` qua REST | `progress.insertLearningHistory` | User của chính mình |
| `score-original-exercises` / `meai.scoreOriginalExercises` | Đọc Unit từ JSON, chấm tại main, ghi attempts/history lên Supabase, rồi save JSON | `content.getUnit`; giữ nguyên `gradeExerciseItems`; `progress.insertExerciseAttempts` + `progress.insertLearningHistory` | User của chính mình |
| `exercise-history` / `meai.exerciseHistory` | Đọc Supabase REST và nhóm kết quả | `progress.listExerciseAttempts` phân trang | User của chính mình |
| `my-progress` / `meai.myProgress` | Đọc lịch sử/điểm/AI usage từ REST | `progress.listLearningHistory`, `progress.listAIUsage`; Admin xem một User theo RLS | User của chính mình; Admin xem User được chọn |
| `ai-admin-data` / `meai.aiAdminData` | Đọc worker/usage bằng REST, khóa qua Edge Function | `admin.listAIWorkers`, `admin.listAIUsage`; `functions.invoke('admin-keys')` | Admin |
| `ai-admin-action` / `meai.aiAdminAction` | Gọi Edge Function, ghi audit qua REST | `functions.invoke('admin-keys')` + `admin.insertAuditLog` | Admin |
| `save-ai-worker` / `meai.saveAIWorker` | Cập nhật worker và audit qua REST | `admin.updateAIWorker` + `admin.insertAuditLog` | Admin |
| `import-text` / `meai.importText` | Tách Unit trong main, lưu JSON và đồng bộ cloud | `content.createBook`, `content.createUnits`, `content.insertUnitItems`; xử lý văn bản vẫn cục bộ | Admin |
| `import-url` / `meai.importUrl` | Tải/trích xuất URL, lưu JSON rồi đồng bộ cloud | `content.findBookBySource` nếu có dấu vết tương ứng; sau đó `content.createBook`, `createUnits`, `insertUnitItems` | Admin; tải URL bên ngoài vẫn ở main |
| `import` / `meai.importBook` | Đọc PDF/DOCX/PPTX/TXT/MD cục bộ, lưu JSON rồi đồng bộ cloud | `content.createBook`, `content.createUnits`, `content.insertUnitItems` sau phân tích cục bộ | Admin |
| `analyze-book` / `meai.analyzeBook` | Dùng `db`, ghi từng Unit qua REST và JSON | `content.getBook`/`getUnit`, ghi `units.analysis_meta` và `unit_items` qua supabase-js | Admin |
| `analyze-unit` / `meai.analyzeUnit` | Dùng `db`, ghi qua REST và JSON | `content.getUnit`, `content.updateUnitAnalysis` | Admin |
| `create-exercise-answers` / `meai.createExerciseAnswers` | Đọc bài từ JSON; ghi đáp án qua REST và JSON | `content.getUnit`, AI qua gateway, `content.updateExerciseItems` | Admin |
| `create-book-exercise-answers` / `meai.createBookExerciseAnswers` | Đọc sách từ JSON; ghi qua REST và JSON | `content.getBook`/`getUnit`, AI qua gateway, cập nhật item | Admin |
| `stop-exercise-answers` / `meai.stopExerciseAnswers` | Chỉ cờ dừng trong bộ nhớ | Không truy vấn CSDL | Admin |
| `review-exercise-answer` / `meai.reviewExerciseAnswer` | Đọc JSON, cập nhật item qua REST, rồi save JSON | `content.updateExerciseItem` | Admin |
| `generate-similar-exercises` / `meai.generateSimilarExercises` | Đọc JSON, AI gateway, insert REST, cập nhật JSON | `content.getUnit`, gateway, `content.insertUnitItems` | Admin |
| `set-unit-approval` / `meai.setUnitApproval` | Đọc JSON, cập nhật REST, cập nhật JSON và audit | `content.updateApproval` + `admin.insertAuditLog` | Admin |
| `update-vocabulary` / `meai.updateVocabulary` | Đọc JSON, cập nhật item REST và JSON | `content.updateVocabularyItem` | Admin |
| `report-content` / `meai.reportContent` | Đọc nội dung từ JSON rồi ghi REST | `content.getUnit` để xác thực ID; `content.insertContentReport` | User/Admin đang hoạt động; người báo là chính mình |
| `resolve-content-report` / `meai.resolveContentReport` | Cập nhật REST | `admin.updateContentReport` | Admin |
| `generate-practice` / `meai.generatePractice` | Đọc/sửa JSON, persist bộ luyện vào `unit_items` | `content.getUnit`; AI gateway theo cấu hình hiện có; `content.insertUnitItems` | Admin |
| `generate-extensions` / `meai.generateExtensions` | Đọc/sửa JSON, ghi `unit_items` REST | `content.getUnit`; AI gateway theo cấu hình hiện có; `content.insertUnitItems` | Theo quyền hiện hành; nội dung ghi cần Admin RLS |
| `check-writing` / `meai.checkWriting` | Đọc JSON và lịch sử REST, AI, ghi lịch sử | `content.getUnit`, `progress.listWritingHistory`, gateway theo cấu hình hiện có, `progress.insertLearningHistory` | User của chính mình |
| `chat-start` / `meai.chatStart` | Đọc JSON, tạo session trong `db.sessions`, gọi gateway | `content.getUnit`, `progress.createConversationSession` | User của chính mình |
| `chat-reply` / `meai.chatReply` | Đọc/sửa `db.sessions`, ghi history REST/JSON, gọi gateway | `progress.getConversationSession`, `progress.updateConversationSession`, `progress.insertLearningHistory` | User sở hữu session |
| `chat-feedback` / `meai.chatFeedback` | Đọc/sửa `db.sessions`, ghi history, gọi gateway | `progress.getConversationSession`, cập nhật feedback/session và lịch sử | User sở hữu session |
| `ask` / `meai.ask` | Đọc Unit từ JSON; gọi gateway | `content.getUnit`; gateway | User đang đăng nhập |
| `delete-book` / `meai.deleteBook` | Xóa từ JSON và Supabase | `content.deleteBook` (cascade theo FK) | Admin |
| `review-mark` / `meai.markReview` | SM-2 chạy tại main, upsert review REST rồi cập nhật JSON | Giữ nguyên SM-2; `progress.getReview` + `progress.upsertReview` | User của chính mình |
| `backup` / `meai.backup` | Xuất snapshot từ `db` sang JSON cục bộ do người dùng chọn | `content.listBooks`; không tạo DB/cache cục bộ | Admin/User đang đăng nhập |
| `export-book` / `meai.exportBook` | Xuất sách đang có trong `db` | `content.getBook` + nội dung Unit cần xuất | Admin/User đang đăng nhập |

## Quyết định trước khi sửa

- `window.api.*` không tồn tại trong mã hiện tại; giao diện gọi `window.meai.*`. Sẽ giữ nguyên các tên IPC/bridge đang thực sự được dùng.
- `unit_items` sẽ chỉ được tải khi mở nội dung Unit; màn danh sách chỉ nhận metadata và truy vấn đếm nhẹ khi UI cần số lượng.
- Tải và phân tích giáo trình vẫn chạy ở máy Admin; ghi qua `content.js` bằng session Supabase hiện tại.
- Nội dung giáo trình và tiến trình legacy phải được đẩy lên Supabase trước khi xóa file JSON. Migration một lần phải chạy dưới JWT chủ sở hữu và báo lỗi rõ; không tự xóa file nếu còn dòng chưa chuyển được.
- Phiên hội thoại hiện lưu local, không có bảng chuyên dụng. Đề xuất thêm `conversation_sessions` với RLS theo `user_id` để giữ session/feedback qua đăng xuất.
- Import URL hiện chống trùng bằng SHA-256 trong JSON, nhưng schema `books` không có hash/source URL. Không thêm cột nội dung ngoài yêu cầu; truy vấn trùng sẽ dựa trên tên/filename nếu URL khớp. Ghi nhận đây là thay đổi hạn chế của khả năng chống trùng.
