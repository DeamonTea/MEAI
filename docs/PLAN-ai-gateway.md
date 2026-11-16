# Kế hoạch: cổng AI dùng chung

| Lời gọi AI hiện tại | Tác vụ đích |
| --- | --- |
| `AI.solveExerciseSet` / `create-exercise-answers` | `solve_exercise` |
| `AI.generateSimilarExerciseSet` / `generate-similar-exercises` | `generate_exercise` |
| `AI.conversationReply` / `chat-start`, `chat-reply` | `scenario_partner` |
| `AI.conversationFeedback` / `chat-feedback` | `scenario_grader` |
| `AI.ask` / `ask` | `ask_term` |
| `AI.analyzeUnit`, `AI.classifyExerciseSet`, `AI.generatePractice`, `AI.generateExtensions`, `AI.checkWriting` | Ngoài 8 task cho phép; ghi vào `docs/QUESTIONS.md`, không tự thêm task |
| `AI.test` / `test-ai` | `admin-keys` action `test_key`, thao tác quản trị khóa |

- Đã đọc `src/ai.cjs`, `src/key-rotation.cjs`, mọi lời gọi AI trong `src/main.cjs`, `src/preload.cjs`, `src/core.cjs`, các test liên quan, luồng Supabase, `renderer.js` và mẫu `admin-users`.
- Sẽ sửa `src/ai.cjs`, `src/main.cjs`, `src/preload.cjs`, `src/renderer.js`, `src/core.cjs`, `supabase/MEAI-Supabase-schema.sql` và tạo migration `20261121_ai_gateway.sql`.
- Sẽ tạo Edge Functions `supabase/functions/ai-gateway/index.ts`, `supabase/functions/admin-keys/index.ts`, `docs/SETUP-AI.md`, `docs/QUESTIONS.md` (nếu chưa có) và `scripts/check-gateway.mjs`.
- Sẽ thêm `test/ai-worker-config.test.cjs` cho quy tắc không trùng provider giữa `verify_answer` và `solve_exercise`.
- Sẽ tạo `supabase/functions/_shared/gateway-utils.cjs`; cập nhật `test/ai-request.test.cjs`, `test/ai-analysis.test.cjs`, `test/exercises.test.cjs` để kiểm tra luồng gateway/provider mới, giữ các kiểm tra retry, quota, token cắt, phân tích ngoài phạm vi và kiểm chứng bài.
- Sẽ xóa `src/key-rotation.cjs` sau khi chuyển vòng xoay khóa sang Edge Function; không sửa/xóa migration cũ.
- Sẽ kiểm tra thay đổi trên nhánh `codex/ai-gateway`, chạy `npm test` và kiểm tra tĩnh/lint phù hợp; kiểm tra live cần cấu hình Supabase riêng.
