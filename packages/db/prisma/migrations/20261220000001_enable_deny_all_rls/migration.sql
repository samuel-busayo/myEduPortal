-- Enforce Deny-All Row Level Security across all public PostgreSQL tables so
-- Supabase Data API (anon / authenticated) cannot read or mutate tenant records.
-- Prisma server runtime connects via table owner/postgres (bypassrls) while server-side
-- tenancy and RBAC checks enforce schoolId isolation.

DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN
        SELECT tablename
        FROM pg_tables
        WHERE schemaname = 'public'
        ORDER BY tablename
    LOOP
        EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', r.tablename);
        EXECUTE format('REVOKE ALL ON TABLE public.%I FROM anon, authenticated;', r.tablename);
    END LOOP;
END $$;

ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated;

