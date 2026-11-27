# Contract: Admin Keys

## Request and authorization

- Method: `POST` to `admin-keys` with an active admin JWT and publishable key.
- Students receive 403 for every action. The function derives the actor from the JWT and checks the active admin profile.
- Supported actions are exactly `add_key`, `list_keys`, `toggle_key`, `delete_key`, and `test_key`.

## Actions

- `add_key`: accepts `{action, provider, label, key}`; validates the provider and key, encrypts before persistence, and returns only key metadata.
- `list_keys`: returns only `{id, provider, label, key_last4, enabled, last_error}`. It never selects ciphertext into the response object.
- `toggle_key`: accepts `{action, id, enabled}` and returns the same safe metadata.
- `delete_key`: accepts `{action, id}` and returns `{ok:true}`.
- `test_key`: accepts `{action, id}`, decrypts only in the function, sends a provider-specific test request, and returns `{ok:true}` or a short Vietnamese failure. It records a safe error status and never logs the key.

All add, toggle, delete, test, and worker-configuration changes create an admin audit event using the shared TypeScript action list and matching SQL CHECK values.

## Encryption

- `AI_KEY_ENCRYPTION_SECRET` is a base64-encoded 32-byte root key held only in the Edge Function secret store.
- Use AES-256-GCM with a fresh cryptographically random IV for each key. Store a versioned envelope containing IV and ciphertext.
- Never store plaintext keys, return ciphertext, or write keys to application/server logs. The client key field uses password input and is cleared immediately after the save attempt completes.
- RLS is enabled and default-deny for `ai_keys`; client JWTs, including admin JWTs, cannot read `key_ciphertext` through PostgREST.
