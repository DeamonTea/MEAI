# Contract: AI Gateway

## Request

- Method: `POST`
- Authentication: valid user JWT in `Authorization`; publishable key in `apikey`.
- Request body has exactly two top-level fields:

```json
{
  "task": "exercise_feedback | scenario_turn",
  "input": {}
}
```

- `task` is a required allowlisted string. Unknown task names are rejected.
- `input` is validated for the selected task, bounded in size, and tied to content the
  authenticated student may access. It cannot select a model or provider.
- Extra top-level properties, including `model`, `prompt`, `apiKey`, or credential fields,
  are rejected.

## Authorization and privacy

- JWT verification remains enabled.
- The function checks active profile, role, task enablement, approval status of referenced
  content, and the student's 60-request daily quota before contacting the AI service.
- Admin configuration routes can change task availability and view connection status; they
  do not accept or return provider secrets. Project operators set deployment secrets outside
  the app.
- Server logs may record a request ID and safe error category, never user secrets, provider
  keys, full prompts, or raw student content.

## Success response

```json
{
  "result": {
    "text": "..."
  }
}
```

The result is task-specific validated output. The response never includes provider names,
model identifiers, system prompts, or secret values.

## Failure responses

| Status | Meaning | App behavior |
|---|---|---|
| 401 | Missing, expired, or invalid user JWT | Ask the user to sign in again in short Vietnamese copy |
| 403 | Inactive profile, disallowed task, or unauthorized lesson | Deny without returning protected data |
| 422 | Invalid or oversized task input | Show a short Vietnamese correction message |
| 429 | 60-request local-day quota reached | Show when the quota resets using Vietnam local time |
| 503 | Secret not configured or service unavailable | Show a short error and retry option; do not expose technical details |

All UI calls have loading, error, and retry states. No provider or internal error label is
rendered to users.
