#!/usr/bin/env bash
# shellcheck source=deploy/workshop/common.sh
source "$(dirname -- "${BASH_SOURCE[0]}")/common.sh"
require_root
info "Step 08: check the service and its proxy on this instance. This does not perform S3 or browser workflows."
failures=0
check() {
  local label=$1
  shift
  if "$@" >/dev/null 2>&1; then
    printf 'PASS  %s\n' "$label"
  else
    printf 'FAIL  %s\n' "$label"
    ((failures+=1))
  fi
}
skip() { printf 'SKIP  %s\n' "$1"; }
binding() {
  ss -H -ltn 'sport = :3000' | awk '
    $4=="127.0.0.1:3000" {good=1; next}
    NF {bad=1}
    END {exit !(good && !bad)}'
}
env_permissions() { [[ ! -L $ENV_FILE && $(stat -c '%U:%G %a' "$ENV_FILE") == 'letgo:letgo 600' ]]; }
ca_check() { as_letgo test -r "$RDS_CA" && openssl crl2pkcs7 -nocrl -certfile "$RDS_CA" -out /dev/null; }
PATH=/usr/bin:/bin check "System Node.js 22.12+ on the 22 line" supported_node
check "LetGo application service active (journalctl -u $SERVICE)" systemctl is-active --quiet "$SERVICE"
check "Nginx configuration valid (nginx -t)" nginx -t
check "Port 3000 listens only on 127.0.0.1 (ss -ltn)" binding
check "Standalone application and database health" health http://127.0.0.1:3000/api/health
check "Environment file ownership letgo:letgo and mode 0600" env_permissions
check "AWS RDS CA bundle readable by letgo and valid PEM" ca_check

if origin=$(read_origin 2>/dev/null); then
  host=${origin#*://}
  port=80
  [[ $origin != https://* ]] || port=443
  via_proxy=(--resolve "$host:$port:127.0.0.1")
  check "Application accessible through Nginx at $origin (local Host/SNI test)" \
    health "${via_proxy[@]}" "$origin/api/health"
  work=$(mktemp -d)
  trap 'rm -rf -- "$work"' EXIT
  pages() {
    http "${via_proxy[@]}" "$origin/login" -o "$work/login"
  }
  asset() {
    local suffix=$1 expected=$2 path type
    path=$(python3 - "$work/login" "$suffix" <<'PY'
import re, sys
with open(sys.argv[1]) as page:
    match = re.search(r'["\'](/_next/static/[-a-zA-Z0-9_./]+\.' + sys.argv[2] + r')["\']', page.read())
if not match:
    sys.exit(1)
print(match.group(1))
PY
) || return 1
    type=$(http "${via_proxy[@]}" -o "$work/asset" -w '%{content_type}' "$origin$path") || return 1
    [[ -s $work/asset && $type == *"$expected"* ]]
  }
  public_asset() {
    local type
    type=$(http "${via_proxy[@]}" -o "$work/logo" -w '%{content_type}' "$origin/logo.svg") || return 1
    [[ -s $work/logo && $type == image/svg+xml* ]]
  }
  if pages; then
    check "Generated CSS served through Nginx" asset css text/css
    check "Generated JavaScript served through Nginx" asset js javascript
  else
    check "Login page loads for static asset inspection" false
    skip "CSS and JavaScript checks require the login page"
  fi
  check "Public logo served through Nginx" public_asset
  if [[ $port == 443 ]]; then
    renewal() {
      local config="/etc/letsencrypt/renewal/$host.conf"
      systemctl is-active --quiet certbot.timer &&
        systemctl is-enabled --quiet certbot.timer &&
        test -x /etc/letsencrypt/renewal-hooks/deploy/letgo-reload-nginx &&
        grep -Eq '^authenticator[[:space:]]*=[[:space:]]*webroot$' "$config" &&
        grep -Fq "$ACME_ROOT" "$config"
    }
    check "TLS hostname and trust through Nginx" http "${via_proxy[@]}" "$origin/login"
    check "Certificate not expiring in the next 7 days" \
      openssl x509 -checkend 604800 -noout -in "/etc/letsencrypt/live/$host/fullchain.pem"
    check "Certbot webroot renewal config, timer and deploy hook" renewal
    skip "Live renewal test (step 06 performs the Certbot dry run)"
  else
    skip "TLS certificate and renewal (HTTP only)"
  fi
else
  check "Valid application URL in $ENV_FILE" false
  skip "Nginx accessibility, assets and TLS need a valid application URL"
fi
skip "External reachability from a student's network (open the URL in a browser)"
skip "S3 upload/read/delete, sign-in, and listing/admin flows (see the browser checklist)"
if (( failures > 0 )); then die "$failures check(s) failed. See deploy/README.md for troubleshooting."; fi
info "All executed deployment checks passed."
