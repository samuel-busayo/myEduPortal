-- ==============================================================================
-- Supabase Data API Compatibility & Hardening Migration
-- Reference: https://github.com/orgs/supabase/discussions/45329
-- ==============================================================================
-- Supabase Breaking Change Summary:
-- Starting April 28, 2026 (opt-in), May 30, 2026 (new project default), and
-- October 30, 2026 (enforced across all existing projects), Supabase will no longer
-- automatically grant SELECT, INSERT, UPDATE, DELETE on tables in schema 'public'
-- to roles: 'anon', 'authenticated', and 'service_role'.
--
-- IMPACT ON MYPORTAL:
-- 1. Direct PostgreSQL Connections (Prisma ORM):
--    - myportal accesses the database via Prisma using direct connection strings
--      (postgresql://postgres:...@db...:5432/postgres).
--    - As confirmed in Discussion #45329 ("If your app reads and writes Postgres
--      over a direct connection, this change will not affect you"), direct ORM
--      queries connect as the table owner ('postgres') and are UNTOUCHED.
-- 2. Supabase Storage:
--    - Files (passports, e-notes, logos) use the 'storage' schema ('storage.objects'),
--      which has dedicated managed grants and is UNTOUCHED.
-- 3. Supabase Data API / PostgREST / GraphQL:
--    - If you or any third-party tool queries tables in 'public' via PostgREST
--      (e.g., https://<project-ref>.supabase.co/rest/v1/... or supabase.from('...'))
--      using service_role or authenticated, explicit GRANT statements are required.
-- ==============================================================================

-- 1. Ensure service_role has full administrative access to all tables & sequences in public
-- (Required for PostgREST / Supabase Data API access using SUPABASE_SERVICE_ROLE_KEY)
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL ROUTINES IN SCHEMA public TO service_role;

-- 2. Ensure default privileges for FUTURE objects created by postgres in schema public
-- grant full access to service_role (so new Prisma migrations are automatically accessible to service_role)
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public 
    GRANT ALL ON TABLES TO service_role;

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public 
    GRANT ALL ON SEQUENCES TO service_role;

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public 
    GRANT ALL ON ROUTINES TO service_role;

-- ==============================================================================
-- OPTIONAL HARDENING (SUPABASE DISCUSSION #45329 RECOMMENDATION):
-- If you want to adopt the strict security posture immediately and prevent
-- new tables from being exposed to 'anon' and 'authenticated' automatically:
-- ==============================================================================
-- ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public 
--     REVOKE SELECT, INSERT, UPDATE, DELETE ON TABLES FROM anon, authenticated;
-- ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public 
--     REVOKE USAGE, SELECT ON SEQUENCES FROM anon, authenticated;
-- ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public 
--     REVOKE EXECUTE ON FUNCTIONS FROM anon, authenticated;
