#!/usr/bin/env bash
# Offline checks; no root, AWS services or system configuration changes.
set -euo pipefail
repo=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../.." && pwd -P)
node_bin=$(command -v node)
# shellcheck source=deploy/workshop/common.sh
source "$repo/deploy/workshop/common.sh"
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT

for script in "$WORKSHOP_DIR"/*.sh "$TEMPLATES/reload-nginx.sh"; do bash -n "$script"; done

reject() { if "$@"; then die "Invalid input was accepted by $1"; fi; }
valid_origin http://203.0.113.1
valid_origin https://workshop.example.org
valid_identifier letgo_app
valid_bucket letgo-workshop-images
valid_region eu-west-1
valid_email 'student+admin@workshop.example.org'
reject valid_origin 'https://workshop.example.org;include/etc/nginx/conf'
reject valid_origin 'https://name:password@workshop.example.org'
reject valid_origin 'https://workshop.example.org:3000'
reject valid_host '256.0.0.1'
reject valid_ipv4 '001.0.0.1'
reject valid_identifier "a';DROP"
reject valid_identifier pg_reserved
reject valid_bucket 'letgo..workshop'
reject valid_region 'eu-west-1;'
reject valid_email '-admin@workshop.example.org --dry-run'

password='Plain !$%&#:;/?@[\]"'
encoded=$(printf '%s' "$password" | uri_encode)
dsn="postgresql://letgo_app:$encoded@db.example.org:5432/letgo?sslmode=verify-full&sslrootcert=$RDS_CA"
render_environment https://workshop.example.org true "$dsn" eu-west-1 letgo-workshop-images '' > "$work/.env"
printf '%s' "$password" | env -u DATABASE_URL -u COOKIE_SECURE -u SEED_DEMO -u S3_PUBLIC_BASE_URL \
  "$node_bin" --env-file "$work/.env" -e '
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const database = new URL(process.env.DATABASE_URL);
assert.equal(decodeURIComponent(database.password), readFileSync(0, "utf8"));
assert.equal(database.searchParams.get("sslmode"), "verify-full");
assert.equal(database.searchParams.get("sslrootcert"), "/etc/letgo-marketplace/certs/rds-global-bundle.pem");
assert.equal(process.env.COOKIE_SECURE, "true");
assert.equal(process.env.SEED_DEMO, "false");
assert.equal(process.env.S3_PUBLIC_BASE_URL, "");
'
! grep -Fq -- "$password" "$work/.env" || die "Plaintext password in generated config."
! grep -Eq '^(@|AWS_ACCESS_KEY_ID|AWS_SECRET_ACCESS_KEY|ADMIN_)' "$work/.env" || die "Unexpected generated config field."

python3 - "$repo/deploy/iam/s3-access-policy.json" <<'PY'
import json, sys
with open(sys.argv[1]) as f:
    policy = json.load(f)
assert policy["Version"] == "2012-10-17"
statement, = policy["Statement"]
assert statement["Effect"] == "Allow"
assert set(statement["Action"]) == {"s3:PutObject", "s3:GetObject", "s3:DeleteObject"}
assert set(statement["Resource"]) == {
    "arn:aws:s3:::REPLACE_WITH_WORKSHOP_BUCKET/listings/*",
    "arn:aws:s3:::REPLACE_WITH_WORKSHOP_BUCKET/avatars/*",
}
PY

# Test atomic release-pointer replacement using disposable, inactive releases.
APP_DIR="$work/app"
mkdir -p "$APP_DIR/releases/old" "$APP_DIR/releases/new"
set_current "$APP_DIR/releases/old"
set_current "$APP_DIR/releases/new"
[[ $(readlink "$APP_DIR/current") == "$APP_DIR/releases/new" && -d $APP_DIR/releases/old ]]

# Exercise the exact Nginx snapshot/restore code without a system service.
CONFIG_DIR="$work/config"
NGINX_SITE="$work/site"
NGINX_LINK="$work/enabled"
mkdir -p "$CONFIG_DIR/backups"
# shellcheck source=deploy/workshop/nginx.sh
source "$WORKSHOP_DIR/nginx.sh"
nginx() { [[ $1 == -t && ${NGINX_TEST_OK:-yes} == yes ]]; }
systemctl() { [[ $* == 'reload nginx' ]]; }
snapshot_nginx
activate_nginx http workshop.example.org
grep -q 'server_name workshop.example.org;' "$NGINX_SITE"
snapshot_nginx
NGINX_TEST_OK=no
reject activate_nginx https workshop.example.org
NGINX_TEST_OK=yes
restore_nginx
grep -qx '# LetGo workshop: HTTP' "$NGINX_SITE"
[[ -L $NGINX_LINK ]]
info "PASS: Bash syntax, input rejection, password round-trip, JSON policy, release switch and Nginx rollback."

if nginx_bin=$(type -P nginx); then
  cert="$work/cert"
  mkdir "$cert"
  openssl req -x509 -newkey rsa:2048 -nodes -days 1 -subj /CN=workshop.example.org \
    -keyout "$cert/privkey.pem" -out "$cert/fullchain.pem" 2>/dev/null
  for mode in http https; do
    sed -e 's/@HOST@/workshop.example.org/g' -e 's/@ALIAS@//g' \
      -e 's/listen 80;/listen 127.0.0.1:18080;/' -e 's/listen 443 ssl;/listen 127.0.0.1:18443 ssl;/' \
      -e "s|/etc/letsencrypt/live/workshop.example.org|$cert|g" \
      -e "s|/etc/letgo-marketplace/nginx-proxy.conf|$TEMPLATES/nginx-proxy.conf|g" \
      "$TEMPLATES/nginx-$mode.conf" > "$work/site.conf"
    {
      printf 'pid %s/nginx.pid;\nevents {}\nhttp {\naccess_log off;\n' "$work"
      for kind in client_body proxy fastcgi uwsgi scgi; do printf '%s_temp_path %s/%s;\n' "$kind" "$work" "$kind"; done
      printf 'include %s/site.conf;\n}\n' "$work"
    } > "$work/nginx.conf"
    "$nginx_bin" -e stderr -t -p "$work" -c "$work/nginx.conf"
  done
  info "PASS: Nginx syntax accepted both HTTP and HTTPS templates."
else
  info "SKIP: nginx executable unavailable; template rollback test used a stubbed validator."
fi
