# shellcheck shell=bash disable=SC2034
# Shared by the workshop entry points. No configuration is sourced.
set +x
set -euo pipefail
umask 077
ulimit -c 0
trap 'exit 130' INT
trap 'exit 143' TERM
export PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
export LC_ALL=C

WORKSHOP_DIR=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)
TEMPLATES="$WORKSHOP_DIR/../templates"
APP_DIR=/opt/letgo-marketplace
CONFIG_DIR=/etc/letgo-marketplace
ENV_FILE=/etc/letgo-marketplace.env
RDS_CA="$CONFIG_DIR/certs/rds-global-bundle.pem"
SERVICE=letgo-marketplace.service
NGINX_SITE=/etc/nginx/sites-available/letgo-marketplace
NGINX_LINK=/etc/nginx/sites-enabled/letgo-marketplace
ACME_ROOT=/var/www/letgo-marketplace-acme

info() { printf '%s\n' "$*"; }
die() { printf 'ERROR: %s\n' "$*" >&2; exit 1; }
require_root() { [[ $EUID -eq 0 ]] || die "Run this script with sudo bash."; }
lock_workshop() {
  exec 9>/run/lock/letgo-marketplace.lock
  flock -n 9 || die "Another LetGo workshop script is running."
}
prompt() {
  local question=$1 default=${2-} value
  printf '%s%s: ' "$question" "${default:+ [$default]}" >&2
  IFS= read -r value || die "An interactive Session Manager terminal is required."
  printf '%s' "${value:-$default}"
}
secret() {
  local value
  printf '%s: ' "$1" >&2
  IFS= read -rs value || die "An interactive Session Manager terminal is required."
  printf '\n' >&2
  [[ -n $value ]] || die "The password cannot be empty."
  printf '%s' "$value"
}
confirm() {
  local answer
  answer=$(prompt "$1 (y/N)" N)
  [[ $answer == [yY] || $answer == [yY][eE][sS] ]]
}
valid_identifier() { [[ $1 =~ ^[a-z][a-z0-9_]{0,62}$ && $1 != pg_* ]]; }
valid_dns() {
  [[ ${#1} -le 253 && $1 =~ ^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]([a-z0-9-]{0,61}[a-z0-9])?$ ]]
}
valid_ipv4() {
  local octet
  local -a octets
  [[ $1 =~ ^[0-9]{1,3}(\.[0-9]{1,3}){3}$ ]] || return 1
  IFS=. read -ra octets <<< "$1"
  for octet in "${octets[@]}"; do
    [[ $octet == 0 || $octet != 0* ]] && (( 10#$octet <= 255 )) || return 1
  done
}
valid_host() { valid_dns "$1" || valid_ipv4 "$1"; }
valid_origin() { [[ $1 =~ ^https?://([^/]+)$ ]] && valid_host "${BASH_REMATCH[1]}"; }
valid_bucket() {
  [[ $1 =~ ^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$ && $1 != *..* && $1 != *.-* && $1 != *-.* ]] &&
    ! valid_ipv4 "$1"
}
valid_region() { [[ $1 =~ ^[a-z]{2}(-[a-z]+)+-[0-9]+$ ]]; }
valid_email() {
  # Match the app's normal sign-in email syntax.
  local domain=${1##*@} pattern="^([A-Za-z0-9_'+-]+[.])*[A-Za-z0-9_'+-]*[A-Za-z0-9_+-]@([A-Za-z0-9][A-Za-z0-9-]*[.])+[A-Za-z]{2,}$"
  [[ ${#1} -le 254 && $1 =~ $pattern ]] && valid_dns "${domain,,}"
}
supported_node() { node -e 'const [major, minor] = process.versions.node.split(".").map(Number); process.exit(major === 22 && minor >= 12 ? 0 : 1)' ; }
uri_encode() {
  python3 -c 'import sys; from urllib.parse import quote_from_bytes; print(quote_from_bytes(sys.stdin.buffer.read(), safe=""))'
}
# Printable ASCII needs no SASLprep transformation. PostgreSQL accepts a
# precomputed verifier, so the cleartext password never appears in DDL.
scram_verifier() {
  python3 -c '
import base64, hashlib, hmac, os, sys
encode = lambda data: base64.b64encode(data).decode("ascii")
salt = os.urandom(16)
salted = hashlib.pbkdf2_hmac("sha256", sys.stdin.buffer.read(), salt, 4096)
stored = hashlib.sha256(hmac.digest(salted, b"Client Key", "sha256")).digest()
server = hmac.digest(salted, b"Server Key", "sha256")
print(f"SCRAM-SHA-256$4096:{encode(salt)}${encode(stored)}:{encode(server)}")
'
}
render_environment() {
  local origin=$1 secure=$2 dsn=$3 region=$4 bucket=$5 public_base=$6 line
  while IFS= read -r line; do
    line=${line//@APP_URL@/$origin}
    line=${line//@COOKIE_SECURE@/$secure}
    # Quoted replacement preserves the literal ampersand in the DSN on Bash 5.2+.
    line=${line//@DATABASE_URL@/"$dsn"}
    line=${line//@AWS_REGION@/$region}
    line=${line//@S3_BUCKET_NAME@/$bucket}
    line=${line//@S3_PUBLIC_BASE_URL@/$public_base}
    printf '%s\n' "$line"
  done < "$TEMPLATES/application.env.example"
}
as_letgo() {
  runuser -u letgo -- env -i HOME=/var/lib/letgo-marketplace USER=letgo PATH=/usr/bin:/bin "$@" 9>&-
}
read_origin() {
  local origin
  origin=$(awk -F '"' '/^APP_URL="[^"]+"$/ {print $2}' "$ENV_FILE")
  valid_origin "$origin" || die "No valid APP_URL in $ENV_FILE. Run step 03."
  printf '%s' "$origin"
}
set_current() {
  local temp
  temp=$(mktemp -d "$APP_DIR/.switch.XXXXXXXX")
  if ! ln -s -- "$1" "$temp/current" || ! mv -Tf -- "$temp/current" "$APP_DIR/current"; then
    rm -f -- "$temp/current"
    rmdir -- "$temp"
    return 1
  fi
  rmdir -- "$temp"
}
http() {
  curl --disable --noproxy '*' --fail --silent --show-error --connect-timeout 4 --max-time 12 "$@"
}
health() {
  http "$@" | python3 -c 'import json,sys; v=json.load(sys.stdin); sys.exit(not (v.get("status")==v.get("database")=="ok"))'
}
wait_for_health() {
  local attempt
  for ((attempt=0; attempt<20; attempt++)); do
    if health http://127.0.0.1:3000/api/health 2>/dev/null; then return 0; fi
    sleep 1
  done
  return 1
}
