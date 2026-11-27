# Contract: Shared AI Gateway

## Client request

- Method: `POST` to the `ai-gateway` Edge Function.
- Authentication: active authenticated user JWT in `Authorization`; publishable key in `apikey`.
- Client helper: `app/src/data/ai.ts` exposes one `callTask(task, input)` function and invokes the function with exactly `{task, input}`.
- The server requires `task` and `input`; it ignores every other top-level property, including `model`, `prompt`, and key-like fields.
- The serialized `input` limit is configured by `AI_MAX_INPUT_CHARS`, default 20,000 characters. Larger inputs return 413.

## Tasks and roles

| Role | Allowed tasks |
|---|---|
| `user` | `scenario_partner`, `scenario_grader`, `ask_term`, `check_writing` |
| `admin` | `solve_exercise`, `verify_answer`, `generate_exercise`, `classify_exercise` |

Inactive accounts receive 403. A valid task used by the wrong role receives 403. Unknown task names are rejected. There is exactly one enabled worker seeded for each of the eight tasks and no worker for any other task.

## Quota and dates

- `engine/vnDayRange()` is the single shared timezone boundary helper for both client and Edge Function code.
- For students, count only `ai_usage` rows where `user_id` and `task` match, `status='ok'`, and `created_at` is in the half-open range `[start,end)`.
- Each worker's `daily_limit_per_user` applies independently; default seed is 60, zero blocks student calls. Admins are unlimited.
- Every completed provider call and cache hit is recorded as `ok`; failures are recorded as `error` and do not count. No raw prompts, content, or secrets are written to logs.

## Worker execution

- Worker config is read from `ai_workers`; the client cannot choose provider, model, prompt, JSON mode, or credentials.
- `verify_answer.provider` must differ from `solve_exercise.provider`. Check it at save time and before each gateway execution.
- A shared provider interface has Gemini, Groq, and Cerebras adapters. The design leaves a base-URL option in the interface for a future OpenAI-compatible adapter, without adding another provider now.
- Select enabled keys in round-robin order. For a 429, move to the next enabled key. Honor `Retry-After` once per request, capped at 20 seconds. After primary keys are exhausted, attempt configured `fallback_provider`/`fallback_model`.
- Groq receives the worker's `reasoning_effort` when set.
- When `json_mode` is true, remove an outer JSON code fence (or plain triple-backtick fence), parse JSON, and return a short explicit Vietnamese format error if parsing fails.
- Only `ask_term` uses `ai_cache`; cache hits still count as successful usage. Cache keys include task, canonical input, and worker revision.

## Success response

```json
{
  "output": {},
  "usage": {"input_tokens": 0, "output_tokens": 0},
  "remaining_today": 59
}
```

`remaining_today` is `null` for admins and otherwise reflects successful usage for the selected task. The response never returns ciphertext, raw keys, prompt configuration, or internal provider errors.

## Failure responses

| Status | Meaning | Safe Vietnamese message |
|---|---|---|
| 401 | Missing, expired, or invalid JWT | Cần đăng nhập lại. |
| 403 | Inactive account, worker disabled, or wrong role | Bạn chưa được phép dùng tác vụ này. |
| 413 | Input over configured size limit | Nội dung gửi lên quá dài. |
| 429 | Successful daily quota exhausted | Bạn đã dùng hết lượt hôm nay. |
| 502 | Provider or fallback failure | Chưa thể hoàn tất yêu cầu. Vui lòng thử lại. |
| 502 | JSON-mode parse failure | Phản hồi chưa đúng định dạng. Vui lòng thử lại. |

Never return provider credentials or internal error details. Record safe technical details only in server logs, with secrets and user content redacted.
