# Quickstart Validation Guide — MEAI v2

## Prerequisites

- Node.js and npm versions declared by the implementation checkout.
- A local Supabase environment or test project with migrations applied and test accounts
  for `user` and `admin` roles.
- Set the Edge Function `AI_KEY_ENCRYPTION_SECRET` to a base64 value that decodes to 32
  bytes, outside the repository. Admins add provider credentials from AI & Khóa; tests use
  fake provider keys only.
- The old source retained under `legacy/`; no old files are modified.

## Setup and checks

From the repository root:

```sh
npm install
npm run typecheck
npm run lint
npm test
node scripts/check-permissions.mjs
node scripts/check-gateway.mjs
node scripts/check-extraction.mjs
```

Run the complete set at the end of each implementation prompt. Record the actual command
and result; do not report a check that was not run.

## End-to-end scenarios

1. **Approved learning**: Sign in as a student with an approved curriculum and a draft
   curriculum. Verify only approved content is available; finish a vocabulary or exercise
   item; verify the student sees only their own score and review schedule.
2. **Role separation**: Sign in separately as `user` and `admin`. Verify the exact menus
   and attempt direct navigation/data reads across roles. The UI and database must both
   deny cross-role access.
3. **Curriculum import**: Import valid and malformed DOCX files. Preview valid
   extraction, reject malformed input, and confirm no partial writes. Approve a draft and
   verify it becomes visible only after the RPC commits.
4. **Legacy behavior**: Run the new Vitest ports of every useful legacy test, including
   `legacy/test/exercises.test.cjs`, `legacy/test/docx-structure.test.cjs`,
   `legacy/test/ai-learning-tasks.test.cjs`, and `legacy/test/ai-worker-config.test.cjs`.
   Preserve assertions for grading, parsing, evidence, document structure, worker config,
   and AI task behavior; include any other useful tests found during checkout.
5. **Timezone and quota**: Test requests immediately before and after midnight in
   `Asia/Ho_Chi_Minh`; the request count resets at 00:00 +07:00. Verify the 61st successful request for the same task
   for the same task for the same task within a local day is rejected before the external AI call.
6. **AI boundary**: Call the gateway with valid `{task,input}` and with extra model,
   prompt, and key fields. The client sends only `{task,input}`; the server ignores extra
   fields. Failures show short Vietnamese errors and never reveal credentials or provider internals.
7. **Network recovery**: Simulate failed list and save requests. Each relevant screen
   shows loading, error, and retry states; retry does not duplicate an attempt or partial
   curriculum write.

## Expected outcome

All typecheck, lint, unit, role, AI gateway, and extraction checks pass. Each list is
paginated, the app does not download every curriculum on startup, and no secret or internal
technical identifier appears in user-facing UI.

