#!/usr/bin/env bash
# shellcheck source=deploy/workshop/common.sh
source "$(dirname -- "${BASH_SOURCE[0]}")/common.sh"
require_root
lock_workshop
[[ -r $RDS_CA ]] || die "Run step 01 first."
info "Step 02: enable pg_trgm and give a dedicated PostgreSQL login permission to run LetGo migrations."
info "Use the database created in the RDS Console. No database or role will be reset."
host=$(prompt "RDS DNS endpoint (no port)")
db=$(prompt "Database name" letgo)
master=$(prompt "RDS master username")
app=$(prompt "Application database username" letgo_app)
valid_dns "$host" || die "Enter the DNS endpoint, not a URL or IP address."
valid_identifier "$db" && valid_identifier "$master" && valid_identifier "$app" ||
  die "Use lowercase SQL names: start with a letter, then letters, numbers or underscores (max 63)."
[[ $master != "$app" ]] || die "The application and master usernames must differ."
master_password=$(secret "RDS master password")
app_password=$(secret "Application database password (12+ printable ASCII characters)")
[[ $app_password =~ ^[[:print:]]{12,128}$ ]] || die "Use 12–128 printable ASCII characters for the application password."

verifier=$(printf '%s' "$app_password" | scram_verifier)
export PGSSLMODE=verify-full PGSSLROOTCERT="$RDS_CA" PGCONNECT_TIMEOUT=8 PGPASSFILE=/dev/null
psql_db() { psql -X -w -v ON_ERROR_STOP=1 -h "$host" -p 5432 -d "$db" "$@"; }
if ! PGPASSWORD="$master_password" LETGO_DB_ROLE="$app" LETGO_DB_VERIFIER="$verifier" \
  psql_db -U "$master" -f "$TEMPLATES/initialize-database.sql" >/dev/null 2>&1; then
  die "Database setup failed. Check the endpoint, CA, RDS security group, database name, and master login/permissions. Reuse only a dedicated unprivileged application login."
fi
unset master_password verifier
if ! PGPASSWORD="$app_password" psql_db -U "$app" -At \
  -c "SELECT 1 WHERE has_schema_privilege(current_user, 'public', 'USAGE') AND has_schema_privilege(current_user, 'public', 'CREATE') AND EXISTS (SELECT FROM pg_stat_ssl WHERE pid=pg_backend_pid() AND ssl)" \
  2>/dev/null | grep -qx 1; then
  die "Application login or verified TLS failed. For an existing role, enter its current password; this script does not reset it."
fi
unset app_password
info "Verified the application role can connect with TLS. Next: step 03 (reuse this application password)."
