#!/usr/bin/env bash
# Requires local PostgreSQL binaries (PG_BINDIR optional), Node 22 + npm ci.
# Starts its own loopback TLS cluster; does not read or connect to a real DB.
set -euo pipefail
repo=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../.." && pwd -P)
original_path=$PATH
pg_bin=${PG_BINDIR:-$(dirname -- "$(command -v initdb)")}
# shellcheck source=deploy/workshop/common.sh
source "$repo/deploy/workshop/common.sh"
export PATH=$original_path
work=$(mktemp -d)
started=false
server=
cleanup() {
  if [[ -n $server ]]; then kill "$server" 2>/dev/null || true; wait "$server" 2>/dev/null || true; fi
  if [[ $started == true ]]; then run_pg pg_ctl -D "$work/data" -m fast -w stop >/dev/null; fi
  rm -rf -- "$work"
}
trap cleanup EXIT
run_pg() {
  local binary=$1
  shift
  LD_LIBRARY_PATH="${PG_LIBRARY_PATH:-${LD_LIBRARY_PATH:-}}" "$pg_bin/$binary" "$@"
}
port=$(python3 -c 'import socket; s=socket.socket(); s.bind(("127.0.0.1",0)); print(s.getsockname()[1])')
openssl req -x509 -newkey rsa:2048 -nodes -days 1 -subj /CN=localhost \
  -addext subjectAltName=DNS:localhost -keyout "$work/key.pem" -out "$work/ca.pem" 2>/dev/null
chmod 0600 "$work/key.pem"
run_pg initdb -D "$work/data" --username=test_super --auth-local=trust --auth-host=scram-sha-256 >/dev/null
run_pg pg_ctl -D "$work/data" -l "$work/pg.log" -o \
  "-h 127.0.0.1 -p $port -k $work -c ssl=on -c ssl_cert_file=$work/ca.pem -c ssl_key_file=$work/key.pem" -w start >/dev/null
started=true

local_psql() { psql -X -v ON_ERROR_STOP=1 -h "$work" -p "$port" "$@"; }
local_psql -U test_super -d postgres -c 'CREATE ROLE letgo_master LOGIN CREATEROLE;'
local_psql -U test_super -d postgres -c 'CREATE DATABASE letgo OWNER letgo_master;'
password='Disposable !$%&#:;/?@[\]"'
verifier=$(printf '%s' "$password" | scram_verifier)
run_init() {
  LETGO_DB_ROLE=$1 LETGO_DB_VERIFIER=$2 local_psql -U letgo_master -d letgo \
    -f "$TEMPLATES/initialize-database.sql"
}
run_init letgo_app "$verifier"
# Rerunning with another verifier must not overwrite the existing role password.
run_init letgo_app "$(printf '%s' 'A different password!' | scram_verifier)"
if run_init test_super "$verifier" >/dev/null 2>&1; then die "Privileged role re-use was accepted."; fi
app_psql() {
  PGPASSWORD="$password" PGSSLMODE=verify-full PGSSLROOTCERT="$work/ca.pem" \
    psql -X -w -v ON_ERROR_STOP=1 -p "$port" -U letgo_app -d letgo "$@"
}
app_psql -h localhost -Atc "SELECT ssl FROM pg_stat_ssl WHERE pid=pg_backend_pid()" | grep -qx t
if app_psql -h 127.0.0.1 -c 'SELECT 1' >"$work/mismatch" 2>&1; then die "Hostname validation failed."; fi
grep -Ei 'does not match|mismatch' "$work/mismatch" >/dev/null

encoded=$(printf '%s' "$password" | uri_encode)
export DATABASE_URL="postgresql://letgo_app:$encoded@localhost:$port/letgo?sslmode=verify-full&sslrootcert=$work/ca.pem"
export ADMIN_EMAIL='' ADMIN_NAME='' ADMIN_PASSWORD='' SEED_DEMO=false
cd "$repo"
npm run db:generate
npm run db:deploy
npm run db:seed
npm run db:deploy
app_psql -h localhost -Atc 'SELECT count(*) FROM "_prisma_migrations" WHERE finished_at IS NOT NULL' | grep -qx 2
app_psql -h localhost -Atc 'SELECT count(*) FROM "Category"' | grep -Eq '^[1-9][0-9]*$'
app_psql -h localhost -Atc 'SELECT count(*) FROM "User"' | grep -qx 0
ADMIN_NAME='Workshop test' ADMIN_EMAIL='admin@example.test' ADMIN_PASSWORD='Disposable-Admin42!' npm run create-admin
app_psql -h localhost -Atc "SELECT role FROM \"User\" WHERE email='admin@example.test'" | grep -qx ADMIN
info "PASS: $(run_pg postgres --version), SCRAM, TLS, repeatable bootstrap and migrations, category-only seed."

if [[ -n ${WORKSHOP_STANDALONE:-} ]]; then
  app_port=$(python3 -c 'import socket; s=socket.socket(); s.bind(("127.0.0.1",0)); print(s.getsockname()[1])')
  origin="http://127.0.0.1:$app_port"
  (
    cd "$WORKSHOP_STANDALONE"
    export APP_URL="$origin" HOSTNAME=127.0.0.1 PORT="$app_port" COOKIE_SECURE=false
    export STORAGE_DRIVER=local EMAIL_DRIVER=console REQUIRE_EMAIL_VERIFICATION=false
    exec node server.js
  ) >"$work/app.log" 2>&1 &
  server=$!
  health --retry 8 --retry-delay 1 --retry-all-errors "$origin/api/health"
  http "$origin/logo.svg" -o "$work/logo"
  http "$origin/login" -o "$work/login"
  for suffix in css js; do
    path=$(python3 - "$work/login" "$suffix" <<'PY'
import re, sys
with open(sys.argv[1]) as page:
    asset = re.search(r'["\'](/_next/static/[-a-zA-Z0-9_./]+\.' + sys.argv[2] + r')["\']', page.read())
if not asset:
    sys.exit(1)
print(asset.group(1))
PY
)
    http "$origin$path" -o "$work/$suffix"
    [[ -s $work/$suffix ]]
  done
  [[ -s $work/logo ]]
  info "PASS: standalone app health, CSS, JS and public logo on the disposable database."
fi
