R2 AI gateway implementation plan
1. Update the feature specification with the eight task workers, role matrix, quotas, key rotation, JSON handling, and exact response/error behavior.
2. Update the implementation plan, data model, AI gateway and key-management contracts, questions, and quickstart assumptions for R2.1–R2.5.
3. Port prompt text from legacy/supabase/migrations/20261121_ai_gateway.sql and 20261202_ai_learning_tasks.sql for the seven named legacy tasks; author only verify_answer anew.
4. Add migrations for ai_keys, ai_workers, ai_usage, ai_cache, RLS, audit action CHECK, and exactly eight enabled worker seeds.
5. Implement shared AI provider interface, Gemini/Groq/Cerebras adapters, key rotation, 429 retry, fallback, JSON parsing, quota, and ask_term-only cache.
6. Implement admin-keys and ai-gateway Edge Functions with authenticated role checks, AES-256-GCM, sanitized output, and common audit actions.
7. Add engine and Edge Function unit tests for vnDayRange boundaries, key rotation, retries, quota, provider mismatch, and error accounting.
8. Add app/src/data/ai.ts and the admin AI & Khóa screen for keys, workers, and today’s usage statistics.
9. Port useful legacy tests unchanged under legacy/; implement scripts/check-gateway.mjs and preserve all legacy assertions.
10. Run the required typecheck, lint, all tests, and permission, AI gateway, and extraction checks; mark tasks only after observed success.
