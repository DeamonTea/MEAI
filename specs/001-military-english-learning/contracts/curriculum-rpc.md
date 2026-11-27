# Contract: Curriculum Draft and Publication RPCs

All functions are called with the current admin JWT and the publishable key. Each SQL
`SECURITY DEFINER` function sets `search_path = ''`, qualifies every object name, and checks
that the caller is an active admin. No client sequence performs the constituent writes.

## `save_curriculum_draft`

Accepts one complete curriculum payload (metadata and ordered items). Validates required
fields and supported item kinds, then saves the complete draft in one database transaction.
If validation or any write fails, the transaction rolls back and the current approved
version is unchanged. The result identifies the saved draft version for admin preview.

## `approve_curriculum_version`

Accepts one draft version ID. Rechecks caller role and draft ownership/status, records the
reviewer and timestamp, and changes the curriculum's current approved version pointer in
one transaction. Students can read the new version only after commit. The previous approved
version remains available until that commit succeeds.

## `reject_curriculum_version`

Accepts one draft version ID and a bounded Vietnamese review note. Marks the draft rejected
atomically and leaves the current approved version unchanged.

## Shared guarantees

- Admin preview is paginated and contains explicit columns.
- Student queries return only the current approved version.
- Failed writes leave the previous approved version and its items unchanged.
- Audit actions use the shared TypeScript action list; SQL CHECK values are generated and
  compared by a test.
- No procedure accepts a client-supplied actor ID or role as authorization.
