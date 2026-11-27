# Data Model — MEAI v2

This model defines the persistent records and invariants required by the feature. Every
table in `public` has RLS enabled and no access policy until the smallest required
role/ownership policies are added. List reads use explicit columns and pagination.

## Entities

### UserProfile

Application profile linked one-to-one to an authenticated identity.

| Field | Type | Constraint |
|---|---|---|
| `id` | UUID | Required primary key; matches the authenticated identity ID |
| `role` | enum | Required; exactly `user` or `admin` |
| `status` | enum | Required; `active` or `suspended` |
| `display_name` | text | Required; trimmed length 1–120 |
| `class_id` | UUID, nullable | References `Class.id`; null for admins or unassigned students |
| `created_at` | timestamptz | Required |

An admin may manage allowed profile fields and access status. The app does not create
authentication identities or grant the first admin role.

### Class

An administrative group of students. One active class assignment per student in this
version. Admins may read all classes; students may read only their assigned class label.

| Field | Type | Constraint |
|---|---|---|
| `id` | UUID | Required primary key |
| `name` | text | Required; trimmed length 1–120 |
| `status` | enum | Required; `active` or `archived` |
| `created_at` | timestamptz | Required |

### Curriculum

Stable course identity that can have multiple reviewable versions.

| Field | Type | Constraint |
|---|---|---|
| `id` | UUID | Required primary key |
| `title` | text | Required; trimmed length 1–200 |
| `status` | enum | Required; `active` or `archived` |
| `current_approved_version_id` | UUID, nullable | References the current published `CurriculumVersion.id` |
| `created_by` | UUID | Required; references `UserProfile.id` with admin role |
| `created_at` | timestamptz | Required |

### CurriculumVersion

An immutable-after-approval snapshot of extracted curriculum content.

| Field | Type | Constraint |
|---|---|---|
| `id` | UUID | Required primary key |
| `curriculum_id` | UUID | Required; references `Curriculum.id` |
| `version_number` | integer | Required; at least 1; unique per curriculum |
| `status` | enum | Required; `draft`, `approved`, or `rejected` |
| `source_name` | text | Required; trimmed length 1–255 |
| `created_by` | UUID | Required; admin profile |
| `approved_by` | UUID, nullable | Admin profile when approved |
| `approved_at` | timestamptz, nullable | Set only when approved |
| `created_at` | timestamptz | Required |

Only the version referenced by `current_approved_version_id` is visible to students.
Draft versions are visible to admins only.

### CurriculumItem

An ordered piece of lesson content within a version.

| Field | Type | Constraint |
|---|---|---|
| `id` | UUID | Required primary key |
| `version_id` | UUID | Required; references `CurriculumVersion.id` |
| `kind` | enum | Required; `vocabulary`, `reading`, `listening`, `exercise`, or `scenario` |
| `position` | integer | Required; at least 0; unique within a version |
| `content` | JSONB | Required object validated by `kind` before draft save |
| `created_at` | timestamptz | Required |

Student read policies follow the owning version's approved pointer. `content` is delivered
only for the current approved version and requested page.

### LearningAttempt

One completed or in-progress learner interaction with an activity.

| Field | Type | Constraint |
|---|---|---|
| `id` | UUID | Required primary key |
| `user_id` | UUID | Required; references an active `UserProfile` with role `user` |
| `item_id` | UUID | Required; references an approved `CurriculumItem` |
| `attempt_number` | integer | Required; at least 1; unique per user and item |
| `score` | numeric, nullable | Between 0 and 100 |
| `status` | enum | Required; `in_progress` or `completed` |
| `completed_at` | timestamptz, nullable | Set when completed |

Students may read and write only their own attempts. Admins may read attempts for class
oversight but do not create attempts.

### ReviewState

SM-2 scheduling state for a student's vocabulary item.

| Field | Type | Constraint |
|---|---|---|
| `user_id` | UUID | Required; references a student profile |
| `item_id` | UUID | Required; references an approved vocabulary item |
| `repetitions` | integer | Required; at least 0 |
| `ease_factor` | numeric | Required; at least 1.3 |
| `interval_days` | integer | Required; at least 0 |
| `due_at` | timestamptz | Required |
| `last_reviewed_at` | timestamptz, nullable | Most recent review timestamp |

Composite primary key: (`user_id`, `item_id`). All schedule changes are derived by the pure
engine SM-2 function. Daily date ranges come only from `vnDayRange()`.

### AIKey

One provider credential stored as authenticated ciphertext. Only Edge Functions access this
entity; neither admin nor student JWT clients can read or mutate it directly.

| Field | Type | Constraint |
|---|---|---|
| `id` | UUID | Primary key |
| `provider` | enum | `gemini`, `groq`, or `cerebras` |
| `label` | text | Admin-provided label |
| `key_ciphertext` | text | AES-256-GCM envelope; never returned to client |
| `key_last4` | text | Last four characters only |
| `enabled` | boolean | Whether the key is eligible for rotation |
| `created_at` | timestamptz | Server timestamp |
| `last_error` | text, nullable | Sanitized provider status only |
| `last_error_at` | timestamptz, nullable | Timestamp of the last failure |
| `last_used_at` | timestamptz, nullable | Internal round-robin ordering state |

RLS is enabled with no client policies or grants. Edge Functions use a server-only
platform credential to access the table; the application never receives it.

### AIWorker

One configurable worker per supported task. The primary key enforces exactly one row per
task; the migration seeds exactly the eight tasks listed in the feature specification.

| Field | Type | Constraint |
|---|---|---|
| `task` | enum | Primary key; exactly one of the eight allowlisted tasks |
| `title` | text | Required Vietnamese admin label |
| `provider` | enum | `gemini`, `groq`, or `cerebras` |
| `model` | text | Required configured model identifier |
| `fallback_provider` | enum, nullable | Supported provider |
| `fallback_model` | text, nullable | Required when fallback provider is set |
| `system_prompt` | text | Required Vietnamese prompt |
| `temperature` | numeric | 0–2 |
| `max_output_tokens` | integer | 1–6000 |
| `reasoning_effort` | text, nullable | Forwarded by Groq adapter when configured |
| `json_mode` | boolean | Whether output must parse as JSON |
| `daily_limit_per_user` | integer | 0–10000; zero denies student requests |
| `enabled` | boolean | Seeded true for all eight workers |
| `updated_at` | timestamptz | Server timestamp |

Only active admins can read or update worker configuration through the client. A database
constraint trigger and the UI both reject a `verify_answer` provider equal to
`solve_exercise` provider. The gateway also rechecks this invariant before a call.

### AIUsage

One accepted gateway outcome for a user and task. Both successful and failed provider
attempts are recorded; only `status='ok'` contributes to quotas.

| Field | Type | Constraint |
|---|---|---|
| `id` | UUID | Primary key |
| `user_id` | UUID | Required authenticated actor |
| `task` | enum | Exactly one of the eight gateway tasks |
| `status` | enum | `ok` or `error` |
| `provider` | text | Configured primary provider for the request |
| `model` | text | Configured primary model for the request |
| `input_tokens` | integer | Nonnegative, default 0 |
| `output_tokens` | integer | Nonnegative, default 0 |
| `latency_ms` | integer | Nonnegative, default 0 |
| `created_at` | timestamptz | Server timestamp |

RLS is enabled. Active admins may read paginated usage rows for statistics. Clients cannot
insert or update usage; Edge Functions write records using a server-only credential.

### AICache

A cached output. The task check allows only `ask_term`; its key incorporates the task,
canonical input, and worker revision. Cache hits still create an `ok` usage record.

| Field | Type | Constraint |
|---|---|---|
| `hash` | text | Primary key, SHA-256 |
| `task` | text | Check constraint `task = 'ask_term'` |
| `output` | jsonb | Required parsed output |
| `created_at` | timestamptz | Server timestamp |

RLS is enabled with no client policies or grants. Only the gateway accesses this table.

### AuditEvent

Append-only record of an allowed administrative action.

| Field | Type | Constraint |
|---|---|---|
| `id` | UUID | Required primary key |
| `actor_id` | UUID | Required; references an admin profile |
| `action` | enum/check | Required; generated from the shared TypeScript action list |
| `target_type` | text | Required; one of the documented entity types |
| `target_id` | UUID, nullable | Target entity ID where applicable |
| `created_at` | timestamptz | Required; server generated |

The accepted `action` values are generated from one shared TypeScript definition and
verified against the SQL CHECK constraint by a test. AI management adds `ai_key_added`,
`ai_key_toggled`, `ai_key_deleted`, `ai_key_tested`, and `ai_worker_updated` to that single
source; key tests record only a safe outcome.

## Relationships and Access

- A class has many student profiles; each student profile has at most one active class.
- A curriculum has many versions; a version has ordered curriculum items.
- A student profile has many learning attempts and review states.
- A student may count only their own successful `ai_usage` records for the requested task inside the Vietnam-local day range.
- Admins read usage statistics and update worker configuration through authorized paths; the admin-keys Edge Function alone accesses encrypted key rows.
- Provider and task enums are constrained by SQL checks; no task outside the eight-task allowlist is valid.
  admins never receive a learner `ReviewState` of their own.
- RLS is enabled on every `public` table. With zero policies, access is denied. Admin
  policies check the authenticated role in trusted profile data, not a client-supplied role.
