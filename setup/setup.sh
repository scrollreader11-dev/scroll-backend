#!/usr/bin/env bash
# ScrollHub on a Raspberry Pi (Pi 3 or newer, 64-bit Raspberry Pi OS Lite) or a cloud server (Ubuntu or Debian, e.g. AWS).
# Run once:  curl -fsSL https://raw.githubusercontent.com/scrollreader11-dev/scroll-backend/main/setup/setup.sh | sudo bash
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "Run this with sudo."; exit 1; }
APP=/opt/scrollhub; ENVF=/etc/scrollhub.env; REPO=https://github.com/scrollreader11-dev/scroll-backend.git

echo "==> Updating the system and installing git"
apt-get update -y && apt-get install -y git curl ca-certificates

echo "==> More swap space (small machines only have 1 GB of memory)"
if [ -f /etc/dphys-swapfile ]; then sed -i 's/^#\?CONF_SWAPSIZE=.*/CONF_SWAPSIZE=1024/' /etc/dphys-swapfile; systemctl restart dphys-swapfile || true
elif [ "$(swapon --show --noheadings | wc -l)" = 0 ]; then   # cloud servers (AWS, Oracle) come with no swap
  fallocate -l 1G /swapfile 2>/dev/null || dd if=/dev/zero of=/swapfile bs=1M count=1024; chmod 600 /swapfile; mkswap /swapfile && swapon /swapfile
  grep -q '^/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

echo "==> Installing Node.js 22"
if ! command -v node >/dev/null || [ "$(node -v | cut -c2- | cut -d. -f1)" -lt 22 ]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash - && apt-get install -y nodejs
fi
node -v

echo "==> Downloading ScrollHub"
id scrollhub >/dev/null 2>&1 || useradd --system --home "$APP" --shell /usr/sbin/nologin scrollhub
if [ -d "$APP/.git" ]; then chown -R scrollhub:scrollhub "$APP"; runuser -u scrollhub -- env HOME="$APP" git -C "$APP" fetch -q --depth 1 origin main; runuser -u scrollhub -- env HOME="$APP" git -C "$APP" reset -q --hard FETCH_HEAD;
else git clone -q --depth 1 "$REPO" "$APP"; chown -R scrollhub:scrollhub "$APP"; fi
cd "$APP" && runuser -u scrollhub -- env HOME="$APP" npm install --omit=dev --no-audit --no-fund && runuser -u scrollhub -- env HOME="$APP" cp package.json node_modules/.scrollhub-pkg

echo "==> Settings file"
if [ ! -f "$ENVF" ]; then
  cat > "$ENVF" <<'ENV'
# ScrollHub settings. Fill these in with:  sudo nano /etc/scrollhub.env   then:  sudo systemctl restart scrollhub
PORT=8000
CF_TUNNEL=1
UPSTASH_REDIS_REST_URL=
UPSTASH_REDIS_REST_TOKEN=
OWNER_NAMES=
# Copy any other settings you had on Render below (GITHUB_BACKUP_REPO, GITHUB_BACKUP_TOKEN, VAPID_PUBLIC_KEY, ...)
ENV
  chmod 600 "$ENVF"
fi

echo "==> Start on boot, restart if it crashes"
cp "$APP/setup/scrollhub.service" /etc/systemd/system/scrollhub.service
cp "$APP/setup/scrollhub-update.service" "$APP/setup/scrollhub-update.timer" /etc/systemd/system/
install -m 755 "$APP/setup/update.sh" /usr/local/bin/scrollhub-update
systemctl daemon-reload
systemctl enable --now scrollhub-update.timer
systemctl enable scrollhub

echo "==> Installing cloudflared (puts the site on your domain without opening your router)"
if ! command -v cloudflared >/dev/null; then
  mkdir -p --mode=0755 /usr/share/keyrings
  curl -fsSL https://pkg.cloudflare.com/cloudflare-main.gpg -o /usr/share/keyrings/cloudflare-main.gpg
  echo "deb [signed-by=/usr/share/keyrings/cloudflare-main.gpg] https://pkg.cloudflare.com/cloudflared any main" > /etc/apt/sources.list.d/cloudflared.list
  apt-get update -y && apt-get install -y cloudflared
fi

echo
echo "Done. Next:"
echo "  1. sudo nano $ENVF      (fill in the Upstash URL and token and your owner name)"
echo "  2. sudo systemctl restart scrollhub && curl -s localhost:8000/api/version"
echo "  3. Make the Cloudflare Tunnel (see setup/PI_SETUP.txt or setup/AWS_SETUP.txt) and run the 'cloudflared service install ...' line it gives you."
