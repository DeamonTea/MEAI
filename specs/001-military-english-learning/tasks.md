# Tasks: Military English Learning (MEAI v2)

**Input**: Design documents from `specs/001-military-english-learning/`

**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`

**Tests**: Included because the specification requires tests for every pure engine function,
mapper entity, role boundary, AI gateway, extraction behavior, and validation script.

**Organization**: Setup and shared foundation first, then one phase per user story in
priority order. Preserve the old implementation and tests under `legacy/` without edits.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Different files, no dependency on an incomplete task.
- **[Story]**: User story label from `spec.md`.
- Every task names the file or directory it creates or changes.

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Preserve the old application, then establish the new fixed monorepo.

- [ ] T001 Move all existing tracked application files, including `README.md`, `package.json`, `src/`, `supabase/`, and `test/`, into `legacy/` on `meai-v2-rebuild`, preserving their relative paths and file contents byte-for-byte; exclude `.git/` and newly authored `docs/` and `specs/`.
- [ ] T002 Inventory `legacy/test/` and record every test file, its runner, and behavior covered in `docs/QUESTIONS.md`; include the confirmed `legacy/test/exercises.test.cjs` and `legacy/test/docx-structure.test.cjs` without editing them.
- [ ] T003 Create root `package.json` workspaces and root scripts for install, typecheck, lint, and all tests across `app/`, `engine/`, and `desktop/`.
- [ ] T004 [P] Create `app/package.json`, `app/vite.config.ts`, `app/index.html`, `app/tsconfig.json`, and `app/src/main.tsx` for React 18 + TypeScript + Vite + React Router + Vitest + Testing Library; use plain CSS or CSS Modules.
- [ ] T005 [P] Create `engine/package.json`, `engine/tsconfig.json`, and `engine/vitest.config.ts` for strict, DOM-free and Node-API-free TypeScript that can run under Node tests and be bundled for Web Workers.
- [ ] T006 [P] Create `desktop/package.json`, `desktop/tsconfig.json`, `desktop/src/main.ts`, and `desktop/src/preload.ts` for the minimal Electron shell.
- [ ] T007 [P] Create `supabase/config.toml`, `supabase/migrations/`, `supabase/functions/ai-gateway/`, and `supabase/tests/` for Deno TypeScript functions and SQL migrations.
- [ ] T008 [P] Create `scripts/check-permissions.mjs`, `scripts/check-gateway.mjs`, and `scripts/check-extraction.mjs` entry points with non-secret test fixtures.
- [ ] T009 Create root `tsconfig.base.json`, `eslint.config.js`, `vitest.workspace.ts`, `.gitignore`, and `.env.example`; `.env.example` contains only `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` names, with no values.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Authentication, role enforcement, config, shared data boundaries, and common
reliability behavior required by every story.

- [ ] T010 [P] Add failing RLS and role-claim tests in `supabase/tests/roles_rls.test.sql` for unauthenticated, student, and admin reads/writes before adding policies.
- [ ] T011 Implement profile/class tables and default-deny RLS in `supabase/migrations/202611270001_profiles_classes.sql` using `data-model.md` as canonical for UserProfile.id, UserProfile.role, UserProfile.status, UserProfile.display_name, UserProfile.class_id, UserProfile.created_at, Class.id, Class.name, Class.status, and Class.created_at.
- [ ] T012 Implement Supabase Auth session loading and trusted role lookup in `app/src/auth/session.ts`, `app/src/auth/RoleProvider.tsx`, and `app/src/data/auth-client.ts`; never accept role claims from local UI state as authorization.
- [ ] T013 [P] Add failing runtime-config tests in `app/src/config/config.test.ts` for web values, desktop-injected values, missing values, malformed URLs, and publishable-key-only configuration.
- [ ] T014 Implement the single app-facing config reader in `app/src/config/config.ts`; consume web `VITE_*` values or the narrow desktop preload config, and expose only `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`.
- [ ] T015 [P] Add `vnDayRange()` tests in `engine/tests/vn-day-range.test.ts` for the half-open Vietnam-local day range, 23:59 +07:00, 00:00 +07:00, and UTC date rollover.
- [ ] T016 Implement the sole `vnDayRange()` function in `engine/src/dates/vn-day-range.ts`; use Asia/Ho_Chi_Minh and return explicit start/end instants without comparing UTC date strings.
- [ ] T017 [P] Add failing shared-action and generated-SQL parity tests in `engine/tests/audit-actions.test.ts` before defining audit actions.
- [ ] T018 Define audit actions once in `engine/src/audit/actions.ts`, generate the SQL CHECK constraint through `scripts/generate-audit-check.mjs`, and add the audit table migration in `supabase/migrations/202611270002_audit.sql`; apply `data-model.md` definitions for AuditEvent.id, AuditEvent.actor_id, AuditEvent.action, AuditEvent.target_type, AuditEvent.target_id, and AuditEvent.created_at.
- [ ] T019 [P] Add failing loading/error/retry component tests in `app/src/components/AsyncState.test.tsx` for idle, loading, failure, retry, and success states.
- [ ] T020 Implement `app/src/components/AsyncState.tsx` and Vietnamese safe-error mapping in `app/src/errors/user-message.ts`; technical details go to console and user messages stay short.
- [ ] T021 Implement the only snake_case/camelCase mapping layer in `app/src/data/mappers.ts` and per-entity tests in `app/src/data/mappers.test.ts` for UserProfile.id, UserProfile.role, UserProfile.status, UserProfile.display_name, UserProfile.class_id, UserProfile.created_at, Class.id, Class.name, Class.status, and Class.created_at, following `data-model.md` exactly.

**Checkpoint**: New app shell, trusted auth, config, shared date helper, audit source,
mappers, and async states are ready before story work begins.

---

## Phase 3: User Story 1 - Học viên học giáo trình đã duyệt (Priority: P1) 🎯 MVP

**Goal**: A student can study approved lessons, complete activities, and view only their
own learning and review progress.

**Independent Test**: Seed approved and draft lesson fixtures, sign in as a student, use
the exact student menu, complete an exercise, and verify only approved content and that
student's own progress are available.

### Tests for User Story 1

- [ ] T022 [P] [US1] Port all 13 exercise cases from `legacy/test/exercises.test.cjs` into `engine/tests/grading-legacy.test.ts`, preserving assertions for parsing, classification, evidence, score eligibility, variants, and generated-item validation.
- [ ] T023 [P] [US1] Add SM-2 tests in `engine/tests/sm2.test.ts` for first review, successful repetitions, failed review reset, minimum ease factor, and due-date calculation.
- [ ] T024 [P] [US1] Add RLS and explicit-column pagination tests in `supabase/tests/student_progress.test.sql` for student ownership, approved item access, and cross-student denial.
- [ ] T025 [P] [US1] Add student route/menu tests in `app/src/features/student/student-routes.test.tsx` for the seven exact links and absence of every admin link.

### Implementation for User Story 1

- [ ] T026 [US1] Implement pure `gradeExercise()` in `engine/src/grading/grade-exercise.ts` and pure `calculateSM2()` in `engine/src/review/sm2.ts`, using only values covered by T022–T023.
- [ ] T027 [US1] Add learning attempt and review-state schema, constraints, indexes, and default-deny RLS in `supabase/migrations/202611270003_learning_progress.sql`, following `data-model.md` for LearningAttempt.id, LearningAttempt.user_id, LearningAttempt.item_id, LearningAttempt.attempt_number, LearningAttempt.score, LearningAttempt.status, LearningAttempt.completed_at, ReviewState.user_id, ReviewState.item_id, ReviewState.repetitions, ReviewState.ease_factor, ReviewState.interval_days, ReviewState.due_at, and ReviewState.last_reviewed_at.
- [ ] T028 [US1] Extend `app/src/data/mappers.ts` and `app/src/data/mappers.test.ts` for LearningAttempt.id, LearningAttempt.user_id, LearningAttempt.item_id, LearningAttempt.attempt_number, LearningAttempt.score, LearningAttempt.status, LearningAttempt.completed_at, ReviewState.user_id, ReviewState.item_id, ReviewState.repetitions, ReviewState.ease_factor, ReviewState.interval_days, ReviewState.due_at, and ReviewState.last_reviewed_at per `data-model.md`.
- [ ] T029 [US1] Implement approved-content and student-progress repositories in `app/src/data/student-repository.ts` with explicit columns, 50-row pagination, current approved version filters, and ownership-scoped progress queries; never use `select *`.
- [ ] T030 [US1] Implement student navigation and route guards in `app/src/features/student/StudentNavigation.tsx` and `app/src/routes/student-routes.tsx` with only Hôm nay, Từ vựng, Đọc, Nghe, Luyện tập, Tình huống, and Tiến trình của tôi.
- [ ] T031 [US1] Implement student screens in `app/src/features/student/TodayPage.tsx`, `VocabularyPage.tsx`, `ReadingPage.tsx`, and `ListeningPage.tsx` using only approved paginated data.
- [ ] T032 [US1] Implement exercise and authored-scenario screens in `app/src/features/student/PracticePage.tsx` and `app/src/features/student/ScenarioPage.tsx`; grade answers with `gradeExercise()` and record completion only for the signed-in student.
- [ ] T033 [US1] Implement the personal progress page in `app/src/features/student/MyProgressPage.tsx` and persist attempts/review schedules through `app/src/data/student-repository.ts`; cite the `LearningAttempt` and `ReviewState` constraints in `data-model.md` when mapping fields.
- [ ] T034 [US1] Apply `AsyncState` loading/error/retry handling to all student network actions in `app/src/features/student/`; add UI assertions that no raw JSON, UUID, `itemKey`, provider name, or technical error appears.

**Checkpoint**: A student can complete a learning journey using only approved content and
see only personal progress.

---

## Phase 4: User Story 2 - Quản trị viên nạp và duyệt giáo trình (Priority: P1)

**Goal**: An admin imports DOCX curriculum, reviews extracted structure, and publishes a
complete approved version atomically.

**Independent Test**: Import a valid and malformed DOCX as admin, verify the legacy
structure behaviors, preview a draft, approve it, and confirm no partial publication or
change to the prior approved version on failure.

### Tests for User Story 2

- [ ] T035 [P] [US2] Port all 4 cases from `legacy/test/docx-structure.test.cjs` into `app/src/workers/docx-structure.test.ts`, preserving assertions for headings, table cells including empty cells, nested ordered lists, image references, and blank normalization.
- [ ] T036 [P] [US2] Add pure extraction tests in `engine/tests/extract-curriculum.test.ts` for every exported function in `engine/src/curriculum/`, including required-field validation, ordering, normalization, and rejection of unsupported structures.
- [ ] T037 [P] [US2] Add rollback and admin-only tests in `supabase/tests/curriculum-rpc.test.sql` for draft save, approval, rejection, and simulated multi-row write failure.
- [ ] T038 [P] [US2] Add worker adapter tests in `app/src/workers/curriculum-import.worker.test.ts` for valid DOCX, corrupt archive, missing document body, progress events, and sanitized errors.

### Implementation for User Story 2

- [ ] T039 [US2] Implement pure `normalizeDocxStructure()` and `extractCurriculum()` in `engine/src/curriculum/normalize-docx.ts` and `engine/src/curriculum/extract-curriculum.ts`; give every pure exported function a test in `engine/tests/`.
- [ ] T040 [US2] Implement the DOCX byte-decoding worker adapter in `app/src/workers/curriculum-import.worker.ts`; keep document libraries and file APIs outside `engine/` and return normalized lesson data only.
- [ ] T041 [US2] Add curriculum, version, and item tables with validation, indexes, and default-deny RLS in `supabase/migrations/202611270004_curriculum.sql`, following `data-model.md` for Curriculum.id, Curriculum.title, Curriculum.status, Curriculum.current_approved_version_id, Curriculum.created_by, Curriculum.created_at, CurriculumVersion.id, CurriculumVersion.curriculum_id, CurriculumVersion.version_number, CurriculumVersion.status, CurriculumVersion.source_name, CurriculumVersion.created_by, CurriculumVersion.approved_by, CurriculumVersion.approved_at, CurriculumVersion.created_at, CurriculumItem.id, CurriculumItem.version_id, CurriculumItem.kind, CurriculumItem.position, CurriculumItem.content, and CurriculumItem.created_at.
- [ ] T042 [US2] Extend `app/src/data/mappers.ts` and `app/src/data/mappers.test.ts` for Curriculum.id, Curriculum.title, Curriculum.status, Curriculum.current_approved_version_id, Curriculum.created_by, Curriculum.created_at, CurriculumVersion.id, CurriculumVersion.curriculum_id, CurriculumVersion.version_number, CurriculumVersion.status, CurriculumVersion.source_name, CurriculumVersion.created_by, CurriculumVersion.approved_by, CurriculumVersion.approved_at, CurriculumVersion.created_at, CurriculumItem.id, CurriculumItem.version_id, CurriculumItem.kind, CurriculumItem.position, CurriculumItem.content, and CurriculumItem.created_at according to `data-model.md`.
- [ ] T043 [US2] Implement `save_curriculum_draft`, `approve_curriculum_version`, and `reject_curriculum_version` in `supabase/migrations/202611270005_curriculum_rpcs.sql`; each multi-row write is one transaction, every `SECURITY DEFINER` function sets `search_path = ''`, and checks the admin JWT.
- [ ] T044 [US2] Implement paginated curriculum list, DOCX import, and admin preview in `app/src/features/admin/ContentPage.tsx` and `app/src/features/admin/CurriculumPreview.tsx`; students cannot read drafts.
- [ ] T045 [US2] Implement approve/reject actions and retryable network states in `app/src/features/admin/CurriculumReview.tsx`; publish only through the RPC contract in `contracts/curriculum-rpc.md`.
- [ ] T046 [US2] Implement `scripts/check-extraction.mjs` to run the imported DOCX behavior cases and `engine/src/curriculum/` tests without changing files under `legacy/`.

**Checkpoint**: Admin preview, review, and publication pass rollback checks; students see
only the committed approved version.

---

## Phase 5: User Story 3 - Quản trị viên quản lý học viên và theo dõi tiến độ (Priority: P2)

**Goal**: An admin manages existing account profiles and class assignments, views paginated
class progress, and opens an individual learner's progress by selecting their name.

**Independent Test**: Sign in as admin with multiple students/classes, change an allowed
profile status, page through a roster, open a learner by name, and verify the admin has no
student learning route or personal progress.

### Tests for User Story 3

- [ ] T047 [P] [US3] Add admin navigation and route tests in `app/src/features/admin/admin-routes.test.tsx` for exactly Tổng quan, Học viên, Nội dung, and AI & Khóa, with no student learning links or admin learning attempts.
- [ ] T048 [P] [US3] Add class, account, and progress RLS tests in `supabase/tests/admin_progress.test.sql`; verify admin reads, student denials, profile update limits, and class scoping.

### Implementation for User Story 3

- [ ] T049 [US3] Implement admin navigation and guarded routes in `app/src/features/admin/AdminNavigation.tsx` and `app/src/routes/admin-routes.tsx` with only the four specified destinations.
- [ ] T050 [US3] Implement paginated roster and allowed profile updates in `app/src/data/admin-repository.ts`, following `data-model.md` for UserProfile.id, UserProfile.role, UserProfile.status, UserProfile.display_name, UserProfile.class_id, UserProfile.created_at, Class.id, Class.name, Class.status, and Class.created_at; do not create Auth identities from the client.
- [ ] T051 [US3] Implement class overview and individual drill-down in `app/src/features/admin/OverviewPage.tsx`, `LearnersPage.tsx`, and `LearnerProgressPage.tsx`; selecting a learner name opens that learner's class-scoped progress with pagination.
- [ ] T052 [US3] Add minimal admin-only progress read policies and profile update policies in `supabase/migrations/202611270006_admin_policies.sql`; test both roles in `supabase/tests/admin_progress.test.sql` and prevent admin attempt creation.
- [ ] T053 [US3] Implement `scripts/check-permissions.mjs` to verify the exact role menus, route gates, RLS defaults, and cross-student progress denial.

**Checkpoint**: Admin roster and progress views work while admin and student permissions
remain isolated in both routes and database policies.

---

## Phase 6: User Story 4 - Quản trị viên quản lý nguồn AI dùng chung và tám worker (Priority: P2)

**Goal**: Admins manage encrypted shared keys and exactly eight task workers; gateway calls enforce JWT role, per-task successful-call limits, key rotation, fallback, and `ask_term`-only caching.

**Independent Test**: Exercise each action with user/admin JWTs and mocked providers; verify key ciphertext is never returned, extra request fields are ignored, role/limit/provider mismatch fails closed, 429 rotates through enabled keys, errors do not count, and response shape is stable.

### Tests for User Story 4

- [ ] T054 [P] [US4] Add mocked provider orchestration tests in `supabase/functions/_shared/ai-provider.test.ts` for three adapters, round-robin key selection, 429 retry timing capped at 20 seconds once, fallback after primary-key exhaustion, JSON-fence cleanup, invalid JSON, and Groq `reasoning_effort`.
- [ ] T055 [P] [US4] Add quota tests in `engine/tests/ai-quota.test.ts` for each-task successful counts, errors excluded, admin unlimited, zero limit denied, cache hits counted, and both sides of Vietnam-local midnight using `vnDayRange()`.
- [ ] T056 [P] [US4] Add Edge Function contract tests in `supabase/functions/ai-gateway/index.test.ts` for JWT/active status, exact role-task matrix and 403, ignored model/prompt fields, 20,000-character default/configured 413 boundary, response shape, sanitized failures, and ask_term-only cache.
- [ ] T057 [P] [US4] Add `supabase/functions/admin-keys/index.test.ts` for user JWT 403, all five actions, list response excluding ciphertext/key-like strings, AES-GCM IV uniqueness, and safe provider test errors.
- [ ] T058 [P] [US4] Add SQL policy/constraint tests in `supabase/tests/ai_gateway.test.sql` for RLS default-deny, keys/cache inaccessible to both user and admin clients, workers admin-only, usage admin-only, exactly eight task values, and verify_answer provider separation.

### Implementation for User Story 4

- [ ] T059 [US4] Add `ai_keys`, `ai_workers`, `ai_usage`, and `ai_cache` with required columns, indexes, default-deny RLS, least-privilege grants, only-ask_term cache check, and server-only access in `supabase/migrations/202611270007_ai_gateway.sql`.
- [ ] T060 [US4] Seed exactly the eight requested workers, all enabled, with specified model defaults and prompt text ported from `legacy/supabase/migrations/20261121_ai_gateway.sql` and `legacy/supabase/migrations/20261202_ai_learning_tasks.sql`; write only `verify_answer` prompt anew, enforce its provider mismatch with a database trigger plus UI validation, and extend the shared audit-action list and generated SQL CHECK parity test for key/worker actions.
- [ ] T061 [US4] Add the shared provider interface and Gemini, Groq, Cerebras implementations in `supabase/functions/_shared/ai-provider.ts`; support an optional base URL in the interface without adding another provider, and forward Groq `reasoning_effort`.
- [ ] T062 [US4] Add shared key rotation, bounded 429 Retry-After, fallback, JSON-fence parsing, token usage normalization, and `ask_term` cache helpers in `supabase/functions/_shared/ai-orchestration.ts`; unit-test every pure helper.
- [ ] T063 [US4] Implement AES-256-GCM key encryption/decryption using `AI_KEY_ENCRYPTION_SECRET` in `supabase/functions/_shared/key-crypto.ts`; validate base64 decodes to 32 bytes, use a random IV, and never log plaintext or ciphertext.
- [ ] T064 [US4] Implement the admin-only `supabase/functions/admin-keys/index.ts` actions `add_key`, `list_keys`, `toggle_key`, `delete_key`, and `test_key`; list responses exclude `key_ciphertext`, and mutations write shared-list audit events.
- [ ] T065 [US4] Implement `supabase/functions/ai-gateway/index.ts` with JWT and active-profile checks, the exact role/task matrix, ignored extra body fields, configured input cap, worker validation, provider selection, fallback, safe Vietnamese errors, and `{output,usage,remaining_today}` response.
- [ ] T066 [US4] Enforce per-worker quotas and usage in `supabase/functions/ai-gateway/index.ts` with `engine/vnDayRange()`; count only `status='ok'`, record failures as `error`, exempt admins, count cache hits, and expose no direct client writes.
- [ ] T067 [US4] Extend `app/src/data/mappers.ts` and `app/src/data/mappers.test.ts` for safe AI key metadata, AIWorker, and AIUsage; assert the app mapper never receives or maps `key_ciphertext` or `ai_cache`.
- [ ] T068 [US4] Implement `app/src/data/ai.ts` with the sole `callTask(task,input)` helper invoking `supabase.functions.invoke('ai-gateway')` and sending only `{task,input}`.
- [ ] T069 [US4] Implement `app/src/features/admin/AiKeysPage.tsx` with paginated key metadata plus Thử/Xóa actions, password key entry cleared after saving, paginated configuration for the eight workers with provider/model fields and verify provider warning, and paginated today-by-task/by-learner statistics; include loading/error/retry states.
- [ ] T070 [US4] Implement `scripts/check-gateway.mjs` to verify user JWT gets 403 from `admin-keys`, key/cache reads fail for user and admin JWT clients, `list_keys` has no ciphertext or key-like string, client model/prompt are ignored, quotas reject excess successful calls but exclude provider errors, and equal `verify_answer`/`solve_exercise` providers are rejected.

**Checkpoint**: Exactly eight enabled workers are configurable; only allowed roles can call each task; keys remain server-only; quotas, retry, fallback, JSON parsing, cache, and stats satisfy the mocked checks.

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Validate the complete scope and update run instructions.

- [ ] T071 [P] Update `specs/001-military-english-learning/quickstart.md` with commands that exist in root `package.json` and observed outcomes from all three scripts, including `scripts/check-gateway.mjs`.
- [ ] T072 Run root typecheck, lint, all Vitest/Deno tests, `scripts/check-permissions.mjs`, `scripts/check-gateway.mjs`, `scripts/check-extraction.mjs`, and every useful test inventoried under `legacy/test/`; fix failures without deleting or weakening any test.

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: Begin with T001–T002 to preserve and inventory existing behavior;
  then create root/workspace configuration. Story work waits until T009 completes.
- **Foundational (Phase 2)**: Depends on Setup and blocks every user story.
- **User Stories (Phase 3+)**: Depend on Phase 2. US1 and US2 are both P1; they can develop
  independently against fixtures, then integrate through approved curriculum.
- **Polish (Phase 7)**: Depends on all four stories.

### User Story Dependencies

- **US1 (P1)**: Starts after foundation; independently testable using approved curriculum
  fixtures. Production import integration uses US2's published curriculum.
- **US2 (P1)**: Starts after foundation; independently testable with admin fixture data.
- **US3 (P2)**: Starts after profile/class foundation; class progress reads US1 attempts.
- **US4 (P2)**: Starts after auth, date helper, audit action source, and task types. Its tests
  can run against mocked providers; admin UI integrates after the AI schema and Edge Functions.

### Within Each User Story

- Tests are written before their implementation tasks.
- Schema and mapper tasks cite `data-model.md`; that document is the canonical source for
  field constraints.
- Engine pure functions are implemented only with corresponding tests.
- UI routes use repositories and authorization contracts; they do not contain DB field
  conversion logic.
- No task may modify a file under `legacy/` after T001.

### Parallel Opportunities

- After T003, setup tasks T004–T008 can proceed in parallel because they create files in
  separate project roots.
- In Phase 2, config, date, audit, and async-state tests can proceed in parallel before
  their respective implementations; database role tests are also independent.
- US1 grading/SM-2 tests and US2 DOCX/import tests are separate file sets and can proceed
  in parallel after foundation.
- US3 tests can proceed alongside US4 gateway contract tests; implementation integration
  waits only on the shared schema and auth tasks identified above.

## Parallel Example: User Story 1

```text
Task T022: Port exercise behavior tests to engine/tests/grading-legacy.test.ts
Task T023: Add SM-2 tests to engine/tests/sm2.test.ts
Task T024: Add student progress RLS tests to supabase/tests/student_progress.test.sql
Task T025: Add student navigation tests to app/src/features/student/student-routes.test.tsx
```

## Implementation Strategy

### MVP First

1. Complete Setup and Foundational phases.
2. Complete US1 for student learning with approved fixture content.
3. Complete US2 before production use so admins can load and approve real DOCX curricula.
4. Validate US1 and US2 independently, then integrate published content.

### Incremental Delivery

1. Deliver the P1 learning and curriculum approval flows.
2. Add P2 class/account oversight.
3. Add P2 AI gateway and task controls.
4. Run the complete validation set after each implementation prompt.

## Notes

- `[P]` means separate files with no unfinished dependency; same-file work remains sequential.
- `[US1]`–`[US4]` map directly to the four user stories in `spec.md`.
- Every data-model field constraint is cited by `data-model.md` and `Entity.field` in an
  implementing task.
- Keep all legacy files under `legacy/` unchanged; port test behavior into new tests.
- Use small commits with Vietnamese messages on `meai-v2-rebuild`.
