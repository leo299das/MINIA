#!/usr/bin/env bash
set -euo pipefail

REPO_SLUG="${1:-}"
RELEASE_TAG="${2:-v1.0.0}"
INSTALL_DIR="/var/www/minemc.sbs"
PUBLIC_DATA_DIR="/var/lib/minia/public-data"

if [[ -z "$REPO_SLUG" ]]; then
  echo "Usage: sudo bash deploy/vps-setup.sh <github-user>/<repo-name> [release-tag]"
  exit 1
fi

echo "==> Installing Nginx, Git, curl, openssl & Node.js..."
apt-get update -y
apt-get install -y nginx git curl openssl
if ! command -v node >/dev/null 2>&1; then
  curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
  apt-get install -y nodejs
fi

echo "==> Cloning or updating $REPO_SLUG into $INSTALL_DIR..."
if [[ -d "$INSTALL_DIR/.git" ]]; then
  git -C "$INSTALL_DIR" pull --ff-only
else
  rm -rf "$INSTALL_DIR"
  git clone "https://github.com/${REPO_SLUG}.git" "$INSTALL_DIR"
fi

echo "==> Preparing isolated public data directory ($PUBLIC_DATA_DIR)..."
mkdir -p "$PUBLIC_DATA_DIR"
chmod 750 "$PUBLIC_DATA_DIR"

echo "==> Preparing latest download binaries..."
mkdir -p "$INSTALL_DIR/website/downloads"
BASE_URL="https://github.com/${REPO_SLUG}/releases/download/${RELEASE_TAG}"
for FILE in MINIA-Launcher-Setup-1.0.0.exe; do
  echo "Downloading latest $FILE from $BASE_URL..."
  curl -fL "$BASE_URL/$FILE" -o "$INSTALL_DIR/website/downloads/${FILE}.tmp" \
    && mv -f "$INSTALL_DIR/website/downloads/${FILE}.tmp" "$INSTALL_DIR/website/downloads/$FILE" \
    || { rm -f "$INSTALL_DIR/website/downloads/${FILE}.tmp"; echo "Note: failed to fetch $FILE from $BASE_URL"; }
done

echo "==> Installing systemd service for MINIA Public API (127.0.0.1:4080)..."
cat >/etc/systemd/system/minia-public.service <<EOF
[Unit]
Description=MINIA Public API Server
After=network.target

[Service]
Type=simple
WorkingDirectory=$INSTALL_DIR
Environment=PUBLIC_HOST=127.0.0.1
Environment=PUBLIC_PORT=4080
Environment=PUBLIC_DATA_DIR=$PUBLIC_DATA_DIR
ExecStart=/usr/bin/node $INSTALL_DIR/server/public-api.js
Restart=always
RestartSec=3
NoNewPrivileges=true
PrivateTmp=true

[Install]
WantedBy=multi-user.target
EOF

systemctl daemon-reload
systemctl enable minia-public
systemctl restart minia-public

mkdir -p /etc/nginx/snippets
ADMIN_URL_MSG=""
if [[ -f "$INSTALL_DIR/admin-panel/server.js" ]]; then
  echo "==> Configuring hidden Private Owner Admin Console..."
  chmod 700 "$INSTALL_DIR/admin-panel"
  SECRET_FILE="$INSTALL_DIR/admin-panel/.secret-path"
  if [[ ! -s "$SECRET_FILE" ]]; then
    echo "/minia-ops-$(openssl rand -hex 12)" > "$SECRET_FILE"
  fi
  chmod 600 "$SECRET_FILE"
  SECRET_PATH="$(tr -d '\r\n' < "$SECRET_FILE")"

  cat >/etc/systemd/system/minia-admin.service <<EOF
[Unit]
Description=MINIA Private Owner Admin Console
After=network.target

[Service]
Type=simple
WorkingDirectory=$INSTALL_DIR
Environment=ADMIN_HOST=127.0.0.1
Environment=ADMIN_PORT=4090
Environment=PUBLIC_DATA_DIR=$PUBLIC_DATA_DIR
Environment=ADMIN_SECRET_PATH=$SECRET_PATH
ExecStart=/usr/bin/node $INSTALL_DIR/admin-panel/server.js
Restart=always
RestartSec=3
NoNewPrivileges=true
PrivateTmp=true

[Install]
WantedBy=multi-user.target
EOF

  cat >/etc/nginx/snippets/minia-admin-route.conf <<EOF
location ^~ ${SECRET_PATH}/ {
    client_max_body_size 64k;
    proxy_pass http://127.0.0.1:4090;
    proxy_http_version 1.1;
    proxy_set_header Host \$host;
    proxy_set_header X-Real-IP \$remote_addr;
    proxy_set_header CF-Connecting-IP \$http_cf_connecting_ip;
    proxy_hide_header X-Powered-By;
}
EOF
  chmod 644 /etc/nginx/snippets/minia-admin-route.conf

  systemctl daemon-reload
  systemctl enable minia-admin
  systemctl restart minia-admin
  ADMIN_URL_MSG="Private Owner Admin URL: https://www.minemc.sbs${SECRET_PATH}/"
fi

echo "==> Configuring hardened Nginx on port 8080 for Cloudflare Tunnel (www.minemc.sbs)..."
cp "$INSTALL_DIR/deploy/nginx-minemc.sbs.conf" /etc/nginx/sites-available/minemc.sbs
ln -sf /etc/nginx/sites-available/minemc.sbs /etc/nginx/sites-enabled/minemc.sbs

nginx -t
systemctl enable nginx
systemctl restart nginx

echo "DONE! Public website + API running behind Nginx on 127.0.0.1:8080."
if [[ -n "$ADMIN_URL_MSG" ]]; then
  echo "$ADMIN_URL_MSG"
else
  echo "Note: Upload your private admin-panel/ folder via SCP to $INSTALL_DIR/admin-panel and re-run this script to generate your hidden Admin HTTPS URL."
fi
