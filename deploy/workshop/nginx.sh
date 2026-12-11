# shellcheck shell=bash
# Shared Nginx snapshot and transaction functions (requires common.sh).
NGINX_PROXY="$CONFIG_DIR/nginx-proxy.conf"

snapshot_nginx() {
  local item
  for item in "$NGINX_SITE" "$NGINX_PROXY"; do
    [[ ! -L $item ]] || die "Unexpected symlink: $item."
  done
  if [[ -e $NGINX_SITE ]]; then
    grep -Eq '^# LetGo workshop: (HTTP|HTTPS)$' "$NGINX_SITE" ||
      die "There is an unmanaged site at $NGINX_SITE. Back it up and move it before using the workshop scripts."
  fi
  if [[ -e $NGINX_LINK || -L $NGINX_LINK ]]; then
    [[ -L $NGINX_LINK && $(readlink -- "$NGINX_LINK") == "$NGINX_SITE" ]] ||
      die "Unexpected existing enabled site: $NGINX_LINK."
  fi
  nginx_backup=$(mktemp -d "$CONFIG_DIR/backups/nginx.XXXXXXXX")
  [[ ! -f $NGINX_SITE ]] || cp -p -- "$NGINX_SITE" "$nginx_backup/site"
  [[ ! -f $NGINX_PROXY ]] || cp -p -- "$NGINX_PROXY" "$nginx_backup/proxy"
  [[ ! -L $NGINX_LINK ]] || cp -P -- "$NGINX_LINK" "$nginx_backup/enabled"
  info "Nginx configuration backup: $nginx_backup"
}

restore_nginx() {
  if [[ -f $nginx_backup/site ]]; then cp -p -- "$nginx_backup/site" "$NGINX_SITE" || return 1
  else rm -f -- "$NGINX_SITE" || return 1; fi
  if [[ -f $nginx_backup/proxy ]]; then cp -p -- "$nginx_backup/proxy" "$NGINX_PROXY" || return 1
  else rm -f -- "$NGINX_PROXY" || return 1; fi
  if [[ -L $nginx_backup/enabled ]]; then
    [[ -L $NGINX_LINK ]] || cp -P -- "$nginx_backup/enabled" "$NGINX_LINK" || return 1
  else
    rm -f -- "$NGINX_LINK" || return 1
  fi
  nginx -t && systemctl reload nginx
}

activate_nginx() {
  local mode=$1 host=$2 alias=${3-}
  valid_host "$host" || die "Invalid Nginx server name."
  [[ -z $alias ]] || valid_host "$alias" || die "Invalid Nginx alias."
  sed -e "s/@HOST@/$host/g" -e "s/@ALIAS@/${alias:+ $alias}/g" \
    "$TEMPLATES/nginx-$mode.conf" > "$nginx_backup/new-site" || return 1
  install -m 0644 "$nginx_backup/new-site" "$NGINX_SITE" || return 1
  install -m 0644 "$TEMPLATES/nginx-proxy.conf" "$NGINX_PROXY" || return 1
  [[ -L $NGINX_LINK ]] || ln -s -- "$NGINX_SITE" "$NGINX_LINK" || return 1
  nginx -t && systemctl reload nginx
}
