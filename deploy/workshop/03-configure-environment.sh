#!/usr/bin/env bash
# shellcheck source=deploy/workshop/common.sh
source "$(dirname -- "${BASH_SOURCE[0]}")/common.sh"
require_root
lock_workshop
[[ -r $RDS_CA ]] || die "Run step 01 first."
info "Step 03: write the private service environment. The RDS master password is not needed."
[[ ! -L $ENV_FILE ]] || die "Refusing to overwrite an environment symlink."
if [[ -e $ENV_FILE ]] && ! confirm "Replace $ENV_FILE?"; then info "Unchanged."; exit 0; fi
origin=$(prompt "Application origin (http://PUBLIC_IP or http://HOSTNAME; no trailing slash)")
host=$(prompt "RDS DNS endpoint (no port)")
db=$(prompt "Database name" letgo)
app=$(prompt "Application database username" letgo_app)
region=$(prompt "AWS Region of the S3 bucket" eu-west-1)
bucket=$(prompt "Private S3 bucket name")
public_base=$(prompt "Optional existing HTTPS image base URL (Enter for private presigned URLs)")
valid_origin "$origin" || die "Use an HTTP or HTTPS origin without a port, path or trailing slash."
valid_dns "$host" && valid_identifier "$db" && valid_identifier "$app" ||
  die "Check the RDS DNS endpoint and the database and application role names."
valid_region "$region" && valid_bucket "$bucket" || die "Check the AWS Region and bucket name."
if [[ -n $public_base ]]; then
  [[ $public_base =~ ^https://([^/]+)(/[a-zA-Z0-9._/-]*)?$ ]] &&
    valid_dns "${BASH_REMATCH[1]}" || die "Use an HTTPS hostname and optional simple path."
fi
password=$(secret "Application database password")
encoded=$(printf '%s' "$password" | uri_encode)
unset password
dsn="postgresql://${app}:${encoded}@${host}:5432/${db}?sslmode=verify-full&sslrootcert=${RDS_CA}"
unset encoded
secure=false
[[ $origin != https://* ]] || secure=true

work=$(mktemp /etc/.letgo-env.XXXXXXXX)
trap 'rm -f -- "$work"' EXIT
render_environment "$origin" "$secure" "$dsn" "$region" "$bucket" "$public_base" > "$work"
unset dsn
chown letgo:letgo "$work"
chmod 0600 "$work"
mv -Tf -- "$work" "$ENV_FILE"
info "Saved $ENV_FILE (letgo:letgo, mode 0600). Run step 04 to build and start with these settings."
