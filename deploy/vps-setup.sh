#!/usr/bin/env bash
set -euo pipefail

REPO_SLUG="${1:-}"
RELEASE_TAG="${2:-v1.0.0}"
INSTALL_DIR="/var/www/minemc.sbs"

if [[ -z "$REPO_SLUG" ]]; then
  echo "Usage: sudo bash deploy/vps-setup.sh <github-user>/<repo-name> [release-tag]"
  exit 1
fi

echo "==> Installing Nginx, Git & curl..."
apt-get update -y
apt-get install -y nginx git curl

echo "==> Cloning or updating $REPO_SLUG into $INSTALL_DIR..."
if [[ -d "$INSTALL_DIR/.git" ]]; then
  git -C "$INSTALL_DIR" pull --ff-only
else
  rm -rf "$INSTALL_DIR"
  git clone "https://github.com/${REPO_SLUG}.git" "$INSTALL_DIR"
fi

echo "==> Preparing latest download binaries..."
mkdir -p "$INSTALL_DIR/website/downloads"
BASE_URL="https://github.com/${REPO_SLUG}/releases/download/${RELEASE_TAG}"
for FILE in MINIA-Launcher-Portable-1.0.0.exe MINIA-Launcher-Setup-1.0.0.exe MINIA-Launcher-Mobile-1.0.0.apk; do
  echo "Downloading latest $FILE from $BASE_URL..."
  curl -fL "$BASE_URL/$FILE" -o "$INSTALL_DIR/website/downloads/${FILE}.tmp" \
    && mv -f "$INSTALL_DIR/website/downloads/${FILE}.tmp" "$INSTALL_DIR/website/downloads/$FILE" \
    || { rm -f "$INSTALL_DIR/website/downloads/${FILE}.tmp"; echo "Note: failed to fetch $FILE from $BASE_URL"; }
done

echo "==> Configuring Nginx on port 8080 for Cloudflare Tunnel (www.minemc.sbs)..."
cp "$INSTALL_DIR/deploy/nginx-minemc.sbs.conf" /etc/nginx/sites-available/minemc.sbs
ln -sf /etc/nginx/sites-available/minemc.sbs /etc/nginx/sites-enabled/minemc.sbs

nginx -t
systemctl enable nginx
systemctl restart nginx

echo "DONE! Nginx listening on 127.0.0.1:8080 for https://www.minemc.sbs (Cloudflare Tunnel)."
