# Research — MEAI v2

## 1. User JWT and Edge Function authorization

**Decision**: Keep JWT verification enabled for user-facing Edge Functions. The client sends
the user's JWT in `Authorization` and the publishable key in `apikey`; the function uses a
caller-scoped database client and enforces the task allowlist and role permissions.

**Rationale**: Supabase documents this header split and recommends user-scoped access for
requests serving the signed-in caller. This meets the brief without a `service_role` key.

**Alternatives considered**: A service-role client would bypass RLS and violates the brief;
turning off JWT verification would leave the function without the required platform check.

Sources: [Securing Edge Functions](https://supabase.com/docs/guides/functions/auth),
[Authorization headers](https://supabase.com/docs/guides/functions/auth-headers).

## 2. AI secret provisioning

**Decision**: Configure AI secrets outside the application through the project operator's
protected deployment workflow. The admin screen reports whether a task is configured and
controls task availability; it never accepts, returns, or logs secret values.

**Rationale**: Supabase Edge Function secrets are set through Dashboard or CLI workflows
that require project Owner/Admin permissions. An app JWT cannot safely rotate them. Vault
offers encrypted storage but is currently Public Alpha and would require a separately
reviewed read privilege path. The user's ban on privileged keys and secret exposure makes
out-of-band provisioning the safest current choice.

**Alternatives considered**: An admin-facing secret write endpoint would require broader
project credentials or a carefully isolated Vault mechanism not specified or approved by
the brief. Returning a decrypted Vault value to the browser is rejected.

Sources: [Edge Function secrets](https://supabase.com/docs/guides/functions/secrets),
[Supabase Vault](https://supabase.com/docs/guides/database/vault),
[Vault feature status](https://supabase.com/features/vault).

## 3. Database access and privileged functions

**Decision**: Enable RLS on every `public` table with no policies by default, then add only
role- and owner-scoped policies required by a story. Any `SECURITY DEFINER` function uses
`SET search_path = ''` and schema-qualified names, and explicitly checks the caller role.

**Rationale**: This follows the user's non-negotiable constraints and Supabase's database
guidance. Atomic curriculum replacement is a single transaction-backed RPC.

**Alternatives considered**: Client-side multi-step delete/insert and broad table policies
are rejected because they can expose partial state or unrelated records.

Sources: [Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security),
[Database functions](https://supabase.com/docs/guides/database/functions).

## 4. Electron security and runtime configuration

**Decision**: Explicitly set `contextIsolation: true`, `nodeIntegration: false`, and
`sandbox: true`; load only the built local app; deny navigation and new windows. Read the
adjacent `config.json` in one trusted main-process config module and expose only the URL and
publishable key through a narrow preload API. Restrict CSP `connect-src` to the validated
configured Supabase origin.

**Rationale**: Electron recommends context isolation, sandboxing, restrictive CSP, and
blocking unexpected navigation. The brief requires a runtime desktop config and one reader.

**Alternatives considered**: Enabling Node in the renderer or allowing arbitrary external
navigation/network origins is rejected.

Sources: [Electron security](https://www.electronjs.org/docs/latest/tutorial/security),
[Context isolation](https://www.electronjs.org/docs/latest/tutorial/context-isolation),
[WebContents navigation controls](https://www.electronjs.org/docs/latest/api/web-contents).

## 5. Web configuration and worker boundary

**Decision**: A single app-facing config module reads `VITE_SUPABASE_URL` and
`VITE_SUPABASE_PUBLISHABLE_KEY` for web builds. Treat all `VITE_*` values as public. Keep
file-byte decoding in an app Web Worker adapter; the pure engine receives normalized text
or structural data and owns deterministic extraction, grading, SM-2, and date rules.

**Rationale**: Vite bundles `VITE_*` values into client code. Its worker support allows
file parsing to remain off the UI thread while keeping `engine/` free of DOM and Node APIs.

**Alternatives considered**: Putting secrets in Vite variables or importing Electron/Node
file APIs into `engine/` is rejected.

Sources: [Vite environment variables](https://vite.dev/guide/env-and-mode),
[Vite Web Workers](https://vite.dev/guide/features.html#web-workers).

## 6. Legacy behavior and test migration

**Decision**: Preserve the original source and tests under `legacy/` without edits. Port the
behavior of exercise parsing/grading and DOCX structure extraction into new tests before
changing those behaviors. Seventeen useful tests are confirmed in
`test/exercises.test.cjs` (13) and `test/docx-structure.test.cjs` (4); inventory all other
tests after a local checkout. The old `package.json` defines no test script.

**Rationale**: The confirmed tests encode behavior the new implementation must preserve;
the old README also documents custom login and service-role use that must not be carried over.

**Alternatives considered**: Editing old tests, weakening assertions, or assuming the two
confirmed files are the complete test inventory is rejected.

Sources: `DeamonTea/MEAI` `main` branch `README.md`, `package.json`,
`test/exercises.test.cjs`, and `test/docx-structure.test.cjs`.

The old main process also defines a 60-request daily AI quota and calculates its date in
`Asia/Ho_Chi_Minh`. Preserve the value and move the calendar boundary to the shared pure
`vnDayRange()` helper; test both sides of local midnight.
