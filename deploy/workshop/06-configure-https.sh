#!/usr/bin/env bash
# shellcheck source=deploy/workshop/common.sh
source "$(dirname -- "${BASH_SOURCE[0]}")/common.sh"
# shellcheck source=deploy/workshop/nginx.sh
source "$WORKSHOP_DIR/nginx.sh"
require_root
lock_workshop
info "Step 06 (optional): use your DNS hostname and Certbot webroot to enable HTTPS."
info "Set the public DNS A record to this EC2 public IPv4 address. Allow inbound TCP 80 and 443."
origin=$(read_origin)
old_host=${origin#*://}
host=$(prompt "Public DNS hostname" "$old_host")
ip=$(prompt "EC2 public IPv4 from the Console")
email=$(prompt "Certbot contact email")
valid_dns "$host" && valid_ipv4 "$ip" && valid_email "$email" ||
  die "Enter a DNS hostname, EC2 public IPv4, and contact email."
if [[ $origin == https://* && $host != "$old_host" ]]; then
  die "This script supports rerunning HTTPS only for the already configured hostname."
fi
records=$(dig +time=4 +tries=2 +short A "$host" | awk '/^[0-9.]+$/' | sort -u)
[[ $records == "$ip" ]] || die "DNS does not resolve exclusively to the entered IPv4. Check the A record and TTL."
records=$(dig +time=4 +tries=2 +short AAAA "$host")
[[ $records != *:* ]] || die "Remove the AAAA record for this IPv4-only workshop host."
[[ -L $NGINX_LINK && -f $NGINX_SITE ]] || die "Complete step 05 first."
health http://127.0.0.1:3000/api/health || die "Restore application health before changing HTTPS."
confirm "Request or reuse a Let's Encrypt certificate for $host under its subscriber agreement?" ||
  { info "Unchanged."; exit 0; }
DEBIAN_FRONTEND=noninteractive apt-get install -y certbot

snapshot_nginx
env_backup=$(mktemp /etc/.letgo-env-backup.XXXXXXXX)
env_new=
challenge=
changed=false
env_changed=false
cleanup() {
  local result=$?
  if [[ $changed == true ]]; then
    info "Restoring the previous Nginx configuration."
    restore_nginx || info "Restore failed; inspect $nginx_backup and run nginx -t."
  fi
  if [[ $env_changed == true ]]; then
    mv -Tf -- "$env_backup" "$ENV_FILE"
    systemctl restart "$SERVICE" || info "Application restart failed; inspect journalctl -u $SERVICE."
  fi
  rm -f -- "$env_backup" ${env_new:+"$env_new"} ${challenge:+"$challenge"}
  return "$result"
}
trap cleanup EXIT
cp -p -- "$ENV_FILE" "$env_backup"

# Give the new name a port 80 vhost while retaining the current HTTP name.
if [[ $origin == http://* ]]; then
  changed=true
  alias=
  [[ $host == "$old_host" ]] || alias=$old_host
  activate_nginx http "$host" "$alias"
fi
dir="$ACME_ROOT/.well-known/acme-challenge"
install -d -m 0755 "$dir" "$ACME_ROOT/.well-known"
challenge=$(mktemp "$dir/letgo-check.XXXXXXXX")
printf '%s\n' 'letgo-workshop-acme-check' > "$challenge"
chmod 0644 "$challenge"
[[ $(http --retry 4 --retry-delay 1 --retry-all-errors --resolve "$host:80:127.0.0.1" "http://$host/.well-known/acme-challenge/${challenge##*/}") == letgo-workshop-acme-check ]] ||
  die "Nginx did not serve the local ACME challenge. Check the virtual host and webroot."
if ! certbot certonly --webroot -w "$ACME_ROOT" --cert-name "$host" -d "$host" \
  --email="$email" --agree-tos --non-interactive --keep-until-expiring; then
  die "Certificate issuance failed. Check public DNS, security groups and port 80; the previous site will be restored."
fi

env_new=$(mktemp /etc/.letgo-env-https.XXXXXXXX)
sed -e "s|^APP_URL=.*$|APP_URL=\"https://$host\"|" \
  -e 's|^COOKIE_SECURE=.*$|COOKIE_SECURE="true"|' "$ENV_FILE" > "$env_new"
grep -qx 'COOKIE_SECURE="true"' "$env_new" || die "Run step 03 to recreate the expected environment file."
chown letgo:letgo "$env_new"
env_changed=true
mv -Tf -- "$env_new" "$ENV_FILE"
systemctl restart "$SERVICE"
wait_for_health || die "Application did not become healthy with the HTTPS environment."
changed=true
activate_nginx https "$host"
health --retry 4 --retry-delay 1 --retry-all-errors --resolve "$host:443:127.0.0.1" "https://$host/api/health" ||
  die "HTTPS health check failed."
redirect=$(http --resolve "$host:80:127.0.0.1" -o /dev/null -w '%{redirect_url}' "http://$host/api/health")
[[ $redirect == "https://$host/api/health" ]] || die "HTTP did not redirect to the expected HTTPS origin."
[[ $(http --resolve "$host:80:127.0.0.1" "http://$host/.well-known/acme-challenge/${challenge##*/}") == letgo-workshop-acme-check ]] ||
  die "The ACME webroot must remain accessible over HTTP."
changed=false
env_changed=false
info "PASS: HTTPS health, HTTP redirect and preserved ACME path."

install -d -m 0755 /etc/letsencrypt/renewal-hooks/deploy
install -m 0755 "$TEMPLATES/reload-nginx.sh" /etc/letsencrypt/renewal-hooks/deploy/letgo-reload-nginx
systemctl enable --now certbot.timer
systemctl is-active --quiet certbot.timer || die "HTTPS works, but the renewal timer is not active."
if ! certbot renew --cert-name "$host" --dry-run --run-deploy-hooks; then
  die "HTTPS works, but the renewal dry run failed. Keep port 80 open and retry using Certbot or rerun step 06."
fi
info "PASS: Certbot timer and renewal dry run with Nginx reload hook."
