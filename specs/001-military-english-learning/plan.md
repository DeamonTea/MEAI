# Implementation Plan: Military English Learning (MEAI v2)

**Branch**: `meai-v2-rebuild` | **Date**: 2026-11-27 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/001-military-english-learning/spec.md`

## Summary

Rebuild MEAI as a role-separated Vietnamese military English learning app. The web app
provides only the specified student and admin routes; a pure TypeScript engine owns
curriculum rules, exercise grading, SM-2, and Ho Chi Minh City day ranges. Supabase stores
approved curriculum and per-student progress under RLS, with one transactional curriculum
RPC and a user-JWT AI gateway. Electron is a hardened shell around the built web app.
Existing source and tests remain unchanged under `legacy/`.

## Technical Context

**Language/Version**: TypeScript 5.x strict mode; React 18; Deno TypeScript Edge Functions;
SQL for Supabase migrations; JavaScript only in preserved legacy code.

**Primary Dependencies**: Vite, React Router, Vitest, Testing Library, Electron, and the
Supabase JavaScript client. CSS Modules or plain CSS only; no heavy UI framework.

**Storage**: Supabase Auth and Postgres. Runtime desktop config is adjacent `config.json`;
web runtime config uses `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`.

**Testing**: Vitest + Testing Library for app and engine; Node-compatible engine tests;
legacy behavior coverage ported from the 13 exercise tests and 4 DOCX structure tests
confirmed on `main`. Run typecheck, lint, all tests, and all three required scripts.

**Target Platform**: Modern browser and Windows x64 Electron desktop, inferred from the
legacy package target. Supabase hosted Postgres and Deno Edge Functions.

**Project Type**: Fixed multi-project monorepo: web app, pure engine, Electron shell,
Supabase migrations/functions, and validation scripts.

**Performance Goals**: No fixed throughput SLA was specified. Load only the visible page
and selected lesson; paginate lists at 50 rows per page by default; do not block the UI
while extracting a curriculum.

**Constraints**: No service-role key, real password, or AI secret in app code or logs;
public tables deny by default with RLS; SQL definer functions use an empty search path;
client AI request contains only `task` and `input`; preserve legacy unchanged.

**Scale/Scope**: Two roles and exactly 7 student and 4 admin navigation entries. Multiple
classes and paginated learner/content/progress lists. No additional roles, menu items, or
unrequested user-facing features.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **I. Requirements Traceability — PASS**: Each user journey and fixed rule traces to the
  feature specification; tasks will map to stories and requirements.
- **II. Correctness and Verification — PASS**: Pure engine behavior will have tests;
  17 confirmed legacy behavior tests will be ported, and test/lint/typecheck/script results
  will be reported truthfully.
- **III. Security and Privacy — PASS**: JWT-scoped access, RLS default deny, no
  service-role or AI key in the client, server-side task validation, and redacted UI errors.
- **IV. Maintainable Interfaces — PASS**: DB mapping has one adapter; AI and SQL RPC
  contracts are documented; audit action values have one shared source.
- **V. Simplicity and Focus — PASS**: Use only the requested stack and routes; no UI
  framework or additional product capability is introduced.
- **Engineering Constraints — PASS**: Stack, role boundaries, transaction, and privacy
  requirements come directly from the feature brief.

## Project Structure

### Documentation (this feature)

```text
specs/001-military-english-learning/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── ai-gateway.md
│   └── curriculum-rpc.md
└── tasks.md
```

### Source Code (repository root)

```text
legacy/                         # byte-for-byte preserved old source and tests
app/
├── package.json
└── src/
    ├── app/
    ├── components/
    ├── data/mappers.ts
    ├── features/student/
    ├── features/admin/
    ├── routes/
    ├── workers/
    ├── config/
    └── tests/
engine/
├── package.json
├── src/curriculum/
├── src/grading/
├── src/review/
├── src/dates/
├── src/audit/
└── tests/
desktop/
├── package.json
└── src/main.ts, src/preload.ts
supabase/
├── migrations/
├── functions/ai-gateway/
└── config.toml
scripts/check-permissions.mjs
scripts/check-ai-gateway.mjs
scripts/check-extraction.mjs
docs/PLAN-meai-v2.md
docs/QUESTIONS.md
package.json
.env.example
```

**Structure Decision**: Use the exact multi-root structure required by the user brief.
Keep `legacy/` read-only and move old implementation files there on the new branch. Use
`app/` for UI and file-format adapters, `engine/` for DOM/Node-free deterministic rules,
and Supabase for persistence and the authenticated gateway. The only snake_case/camelCase
boundary is `app/src/data/mappers.ts`.

## Architecture and Data Flow

1. The one config reader selects desktop runtime values from adjacent `config.json` or
   web values from `VITE_*`; only the URL and publishable key are exposed.
2. Supabase Auth provides the user JWT. Route guards control navigation; RLS and server
   authorization enforce the same role and ownership rules on every request.
3. Admin imports are decoded by a worker adapter and normalized by pure engine extractors;
   draft content remains private until approved.
4. One SQL RPC replaces a curriculum version in a transaction. Published content reads
   are paginated and limited to approved versions.
5. Learning and review actions write per-user progress. `vnDayRange()` is the shared
   timezone boundary used by app and server-facing logic.
6. AI calls contain only `{task, input}` plus the authenticated transport headers. The
   Edge Function validates the user and task, reads server-only deployment secrets, and
   never returns provider, prompt, model, or secret details.
7. Audit actions are declared in shared TypeScript and a generated SQL check is validated
   against that list in a test.

## Phase 0 Research

Research findings, decisions, and source links are in [research.md](research.md). The
security boundary for AI key management is recorded in `docs/QUESTIONS.md`: project
operators provision the secret outside the app; app admins see status and control task
availability without receiving the secret.

## Phase 1 Design

- [Data model](data-model.md) defines account, class, curriculum, lesson item, progress,
  review schedule, task configuration, and audit entities and relationships.
- [AI gateway contract](contracts/ai-gateway.md) fixes the authenticated request and
  response boundary.
- [Curriculum RPC contract](contracts/curriculum-rpc.md) fixes atomic replace and approval.
- [Quickstart](quickstart.md) lists implementation commands and end-to-end validation
  scenarios.

## Constitution Check (Post-Design)

- **I. Requirements Traceability — PASS**: The model, contracts, and quickstart trace to
  the four user stories and FR-001–FR-027.
- **II. Correctness and Verification — PASS**: Test gates cover pure engine functions,
  mapper entities, role routing, security policies, imported legacy cases, and scripts.
- **III. Security and Privacy — PASS**: No service-role path is designed; secrets remain
  deployment-managed; RLS, atomic RPC, and server-side role checks remain mandatory.
- **IV. Maintainable Interfaces — PASS**: Contracts define stable data boundaries and
  one mapping layer; generated audit constraints avoid duplicated action lists.
- **V. Simplicity and Focus — PASS**: The design uses only the fixed structure and exact
  navigation menus; no extra UI capability is included.
- **Engineering Constraints — PASS**: User requirements are represented in the design.

## Complexity Tracking

No constitution violations or additional projects are introduced.
