#!/usr/bin/env bash
# shellcheck source=deploy/workshop/common.sh
source "$(dirname -- "${BASH_SOURCE[0]}")/common.sh"
# shellcheck source=deploy/workshop/nginx.sh
source "$WORKSHOP_DIR/nginx.sh"
require_root
lock_workshop
info "Step 05: connect the public HTTP listener to LetGo on localhost. Existing sites are left in place."
origin=$(read_origin)
[[ $origin == http://* ]] || die "HTTPS is configured in the environment. This step will not downgrade it."
host=$(prompt "Public IPv4 or hostname (same as APP_URL)" "${origin#http://}")
[[ $host == "${origin#http://}" ]] || die "Use the same host as APP_URL or rerun step 03 and step 04."
health http://127.0.0.1:3000/api/health || die "Run step 04 and check the application health first."
if [[ -f $NGINX_SITE ]] && grep -qx '# LetGo workshop: HTTPS' "$NGINX_SITE"; then
  die "An HTTPS site is already configured. This step will not overwrite it."
fi

snapshot_nginx
cleanup() {
  local result=$?
  if (( result != 0 )); then restore_nginx || info "Restore failed; inspect $nginx_backup and run nginx -t."; fi
}
trap cleanup EXIT
activate_nginx http "$host"
health --retry 4 --retry-delay 1 --retry-all-errors --resolve "$host:80:127.0.0.1" "http://$host/api/health" ||
  die "HTTP health through Nginx failed; restoring the previous Nginx configuration."
info "PASS: HTTP proxy and database health for http://$host (tested locally). Open that URL in your browser."
