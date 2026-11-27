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

### AIUsage

One accepted AI request for a student and its server timestamp.

| Field | Type | Constraint |
|---|---|---|
| `id` | UUID | Required primary key |
| `user_id` | UUID | Required; references a student profile |
| `task` | enum | Required; one of the gateway allowlisted learning tasks |
| `created_at` | timestamptz | Required; server generated |

The 60-request limit is computed over the half-open range from `vnDayRange()` for the
current Asia/Ho_Chi_Minh calendar date. Never compare UTC date strings.

### AITaskConfig

Non-secret configuration for task availability. Provider names and secret values are not
stored in or returned by the admin-facing record.

| Field | Type | Constraint |
|---|---|---|
| `task` | enum | Required primary key; one of the gateway allowlisted learning tasks |
| `enabled` | boolean | Required; defaults to false |
| `updated_by` | UUID | Required; admin profile |
| `updated_at` | timestamptz | Required |

Actual AI secrets are configured outside the app in the deployment secret store.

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
verified against the SQL CHECK constraint by a test.

## Relationships and Access

- A class has many student profiles; each student profile has at most one active class.
- A curriculum has many versions; a version has ordered curriculum items.
- A student profile has many learning attempts and review states.
- A student may count only their own accepted AI requests toward the daily quota.
- Admins read all class progress and update administrative data through authorized paths;
  admins never receive a learner `ReviewState` of their own.
- RLS is enabled on every `public` table. With zero policies, access is denied. Admin
  policies check the authenticated role in trusted profile data, not a client-supplied role.
