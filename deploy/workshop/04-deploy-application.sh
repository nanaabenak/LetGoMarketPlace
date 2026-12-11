#!/usr/bin/env bash
# shellcheck source=deploy/workshop/common.sh
source "$(dirname -- "${BASH_SOURCE[0]}")/common.sh"
require_root
lock_workshop
(( $# <= 1 )) || die "Usage: sudo bash $0 [local-commit-or-tag]"
[[ ! -L $ENV_FILE && -f $ENV_FILE && $(stat -c '%U:%G %a' "$ENV_FILE") == 'letgo:letgo 600' ]] ||
  die "Run step 03; expected $ENV_FILE with owner letgo:letgo and mode 0600."
[[ -r $RDS_CA ]] || die "Run step 01 first."
PATH=/usr/bin:/bin supported_node || die "Run step 01 to install a supported system Node.js."
repo=$(cd -- "$WORKSHOP_DIR/../.." && pwd -P)
operator=${SUDO_USER:-root}
as_git() { runuser -u "$operator" -- env -u GIT_DIR -u GIT_WORK_TREE git -C "$repo" "$@" 9>&-; }
sha=$(as_git rev-parse --verify --end-of-options "${1:-HEAD}^{commit}") ||
  die "Use a checked-out Git repository and an existing local commit or tag."
info "Step 04: build committed revision $sha, audit dependencies, migrate and switch the service after the build."
info "Working-tree edits are not deployed. Migrations can outlive an application rollback."
old=
if [[ -L $APP_DIR/current ]]; then
  old=$(readlink -f -- "$APP_DIR/current")
  [[ $old == "$APP_DIR"/releases/* && -f $old/.next/standalone/server.js ]] ||
    die "Current symlink does not refer to a healthy release directory layout."
elif [[ -e $APP_DIR/current ]]; then
  die "$APP_DIR/current must be a release symlink."
fi

release=$(mktemp -d "$APP_DIR/releases/$(date -u +%Y%m%dT%H%M%SZ)-${sha:0:8}.XXXXXX")
chown letgo:letgo "$release"
chmod 0750 "$release"
info "Release: $release"
as_git archive --format=tar "$sha" | as_letgo tar -xf - -C "$release"
for file in .env .env.production .env.local .env.production.local; do
  [[ ! -e $release/$file && ! -L $release/$file ]] ||
    die "Remove the tracked $file from the revision before building."
done
as_letgo bash -euc '
  cd -- "$1"
  npm ci --include=dev
  result=0
  npm audit || result=1
  npm audit --omit=dev || result=1
  if (( result )); then
    printf "%s\n" "Dependency audit failed (see findings or registry errors above). The active release is unchanged." >&2
    exit 1
  fi
  # Build without the private dotenv link; Next may otherwise trace/copy it.
  AWS_EC2_METADATA_DISABLED=true npm run build
' bash "$release"

standalone="$release/.next/standalone"
[[ -s $standalone/server.js && -s $standalone/public/logo.svg && -d $standalone/.next/static ]] ||
  die "Build is missing its standalone server, public assets or static assets."
[[ -n $(find "$standalone/.next/static" -type f -name '*.css' -print -quit) &&
   -n $(find "$standalone/.next/static" -type f -name '*.js' -print -quit) ]] ||
  die "Build is missing CSS or JavaScript chunks."
[[ -z $(find "$standalone" \( -name '.env' -o -name '.env.production' -o -name '.env.local' \
  -o -name '.env.production.local' -o -name 'letgo-marketplace.env' \) -print -quit) ]] ||
  die "An environment file was found in the standalone artifact; it was not activated."
as_letgo ln -s -- "$ENV_FILE" "$release/.env"
info "Applying committed migrations and seeding categories only."
as_letgo bash -euc '
  cd -- "$1"
  npm run db:deploy
  SEED_DEMO=false ADMIN_EMAIL= ADMIN_NAME= ADMIN_PASSWORD= npm run db:seed
' bash "$release"

unit="/etc/systemd/system/$SERVICE"
work=$(mktemp -d "$CONFIG_DIR/.release.XXXXXXXX")
switched=false
had_unit=false
if [[ -f $unit ]]; then cp -p -- "$unit" "$work/unit"; had_unit=true; fi
restore_release() {
  local result=$?
  if [[ $switched == true ]]; then
    info "Release activation failed; restoring the previous service and release."
    if [[ $had_unit == true ]]; then cp -p -- "$work/unit" "$unit"; else rm -f -- "$unit"; fi
    systemctl daemon-reload || true
    if [[ -n $old && $had_unit == true ]]; then
      set_current "$old" && systemctl restart "$SERVICE" || info "Automatic restart failed; see the rollback guide."
    else
      systemctl stop "$SERVICE" || true
      if [[ -n $old ]]; then set_current "$old"; else rm -f -- "$APP_DIR/current"; fi
    fi
  fi
  rm -rf -- "$work"
  return "$result"
}
trap restore_release EXIT
switched=true
install -m 0644 "$TEMPLATES/$SERVICE" "$unit"
systemctl daemon-reload
set_current "$release"
systemctl restart "$SERVICE"
wait_for_health || die "Application did not become healthy. Inspect journalctl -u $SERVICE; migrations were not rolled back."
systemctl enable "$SERVICE"
switched=false
info "PASS: standalone application and database respond at http://127.0.0.1:3000/api/health."
info "Active release: $release. Prior releases are retained. Continue to step 05."
