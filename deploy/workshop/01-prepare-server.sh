#!/usr/bin/env bash
# shellcheck source=deploy/workshop/common.sh
source "$(dirname -- "${BASH_SOURCE[0]}")/common.sh"
require_root
[[ $(uname -m) == x86_64 ]] &&
  grep -qx 'ID=ubuntu' /etc/os-release &&
  grep -qx 'VERSION_ID="24.04"' /etc/os-release ||
  die "Launch an Ubuntu Server 24.04 LTS (x86_64) workshop instance."
lock_workshop
info "Step 01: install packages, prepare the LetGo account, and install the AWS RDS CA."
export DEBIAN_FRONTEND=noninteractive
apt-get update
apt-get install -y ca-certificates curl gnupg nginx git postgresql-client python3 jq openssl iproute2 dnsutils

work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
if ! supported_node 2>/dev/null || [[ ! -x /usr/bin/node || ! -x /usr/bin/npm ]]; then
  # NodeSource's signed APT repository, scoped to its own key (not global trust).
  curl --disable --proto '=https' -fsSL --retry 3 \
    https://deb.nodesource.com/gpgkey/nodesource-repo.gpg.key -o "$work/nodesource.asc"
  fingerprint=$(gpg --homedir "$work" --batch --with-colons --show-keys "$work/nodesource.asc" |
    awk -F: '$1=="pub" {primary=1} $1=="fpr" && primary {print $10; primary=0}')
  [[ $fingerprint == 6F71F525282841EEDAF851B42F59B5F99B1BE0B4 ]] ||
    die "Unexpected NodeSource signing key. Check the current NodeSource Ubuntu installation instructions."
  gpg --homedir "$work" --batch --dearmor --output "$work/nodesource.gpg" "$work/nodesource.asc"
  install -d -m 0755 /etc/apt/keyrings
  install -m 0644 "$work/nodesource.gpg" /etc/apt/keyrings/letgo-nodesource.gpg
  printf '%s\n' 'deb [arch=amd64 signed-by=/etc/apt/keyrings/letgo-nodesource.gpg] https://deb.nodesource.com/node_22.x nodistro main' \
    > "$work/letgo-node22.list"
  install -m 0644 "$work/letgo-node22.list" /etc/apt/sources.list.d/letgo-node22.list
  apt-get update
  apt-get install -y 'nodejs=22.*'
fi
PATH=/usr/bin:/bin supported_node || die "Expected system Node.js 22.12 or newer on the 22 line."
info "Node $(/usr/bin/node --version) · npm $(PATH=/usr/bin:/bin /usr/bin/npm --version)"

swap=/swapfile-letgo-marketplace
if [[ -z $(swapon --noheadings --show=NAME) ]] &&
  ! awk '!/^ *#/ && $3 == "swap" {found=1} END {exit !found}' /etc/fstab &&
  [[ ! -e $swap && ! -L $swap ]] &&
  (( $(awk '$1=="MemTotal:" {print $2}' /proc/meminfo) < 4000000 )) &&
  (( $(df -Pk / | awk 'NR==2 {print $4}') >= 4194304 )); then
  info "Adding 2 GiB swap for the production build."
  install -m 0600 /dev/null "$swap"
  if dd if=/dev/zero of="$swap" bs=1M count=2048 status=none &&
    mkswap "$swap" && swapon "$swap"; then
    printf '%s none swap sw 0 0\n' "$swap" >> /etc/fstab
  else
    rm -f -- "$swap"
    info "Swap could not be enabled. Use a larger instance if the build runs out of memory."
  fi
else
  info "Swap unchanged (existing swap or swap file, enough memory, or less than 4 GiB free disk)."
fi

if ! id letgo >/dev/null 2>&1; then
  useradd --system --user-group --home-dir /var/lib/letgo-marketplace \
    --create-home --shell /usr/sbin/nologin letgo
fi
[[ $(getent passwd letgo | cut -d: -f6,7) == /var/lib/letgo-marketplace:/usr/sbin/nologin ]] ||
  die "The existing letgo account is not the expected non-login service user."
install -d -m 0750 -o letgo -g letgo /var/lib/letgo-marketplace
install -d -m 0755 "$APP_DIR" "$APP_DIR/releases" "$CONFIG_DIR" "$CONFIG_DIR/certs" "$ACME_ROOT"
install -d -m 0700 "$CONFIG_DIR/backups"
curl --disable --proto '=https' -fsSL --retry 3 \
  https://truststore.pki.rds.amazonaws.com/global/global-bundle.pem -o "$work/rds.pem"
openssl crl2pkcs7 -nocrl -certfile "$work/rds.pem" -out /dev/null ||
  die "The downloaded RDS CA bundle is not valid PEM."
install -m 0644 "$work/rds.pem" "$RDS_CA"
systemctl enable --now nginx
info "Ready: system Node/npm, Nginx, PostgreSQL client, letgo service account, releases directory, and RDS CA."
