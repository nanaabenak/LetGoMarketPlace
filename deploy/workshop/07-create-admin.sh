#!/usr/bin/env bash
# shellcheck source=deploy/workshop/common.sh
source "$(dirname -- "${BASH_SOURCE[0]}")/common.sh"
require_root
lock_workshop
info "Step 07: create or promote a LetGo administrator using the installed release."
origin=$(read_origin)
[[ $origin == https://* ]] || info "HTTP does not encrypt browser sign-ins. Use only a disposable workshop password until HTTPS is configured."
[[ -L $APP_DIR/current && -r $APP_DIR/current/package.json ]] || die "Run step 04 first."
name=$(prompt "Administrator display name" "Platform Administrator")
email=$(prompt "Administrator email")
[[ ${#name} -ge 2 && ${#name} -le 160 && $name != *[[:cntrl:]]* ]] ||
  die "Enter a short display name without control characters."
valid_email "$email" || die "Enter a valid email address."
password=$(secret "Administrator password (12–128 characters)")
repeat=$(secret "Confirm administrator password")
[[ $password == "$repeat" && ${#password} -ge 12 && ${#password} -le 128 ]] ||
  die "Passwords must match and be 12–128 characters long."
unset repeat
confirm "Create or promote $email? An existing account's password will be replaced." ||
  { info "Unchanged."; exit 0; }

# The secret travels over stdin, then the short-lived child's environment.
# Do not pass an env assignment with the password as an argument to runuser/env.
if ! printf '%s\0' "$name" "$email" "$password" | as_letgo bash -euc '
  cd -- "$1"
  IFS= read -r -d "" ADMIN_NAME
  IFS= read -r -d "" ADMIN_EMAIL
  IFS= read -r -d "" ADMIN_PASSWORD
  export ADMIN_NAME ADMIN_EMAIL ADMIN_PASSWORD
  exec npm run create-admin
' bash "$APP_DIR/current"; then
  die "Administrator bootstrap failed. Check the error and the deployed database."
fi
unset password
info "PASS: administrator is ready. Sign in at $origin/login and open /admin."
