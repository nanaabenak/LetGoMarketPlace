-- Input is supplied to psql through environment variables, not argv.
\getenv app_role LETGO_DB_ROLE
\getenv verifier LETGO_DB_VERIFIER

BEGIN;
SELECT pg_advisory_xact_lock(70605281);
-- An existing role is never altered. Refuse elevated or inherited identities.
SELECT EXISTS (
  SELECT FROM pg_roles r
  WHERE r.rolname = :'app_role'
    AND (NOT r.rolcanlogin OR r.rolsuper OR r.rolcreatedb OR r.rolcreaterole
         OR r.rolbypassrls OR r.rolreplication
         OR EXISTS (SELECT FROM pg_auth_members m WHERE m.member = r.oid))
) AS unsafe_role \gset
\if :unsafe_role
  DO $$ BEGIN RAISE EXCEPTION 'Refusing to reuse a privileged, inherited, or non-login role'; END $$;
\endif
CREATE EXTENSION IF NOT EXISTS pg_trgm;
SELECT format('CREATE ROLE %I LOGIN PASSWORD %L', :'app_role', :'verifier')
WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname = :'app_role') \gexec
SELECT format('GRANT CONNECT ON DATABASE %I TO %I', current_database(), :'app_role') \gexec
SELECT format('GRANT USAGE, CREATE ON SCHEMA public TO %I', :'app_role') \gexec
COMMIT;
