#!/usr/bin/env bash
# Writes /etc/scrollhub.env for you and restarts ScrollHub.  Run:  sudo bash /opt/scrollhub/setup/settings.sh
# Asks for the Upstash URL, token (hidden) and owner name, checks the token works, then starts the site.
set -uo pipefail
[ "$(id -u)" = 0 ] || { echo "Run it with sudo:  sudo bash /opt/scrollhub/setup/settings.sh"; exit 1; }
ENVF=/etc/scrollhub.env
clean() { printf '%s' "$1" | tr -d '"'"'"'\r\n' | sed 's/^[[:space:]]*//; s/[[:space:]]*$//'; }
old() { [ -f "$ENVF" ] && clean "$(grep -m1 "^$1=" "$ENVF" | cut -d= -f2-)" || true; }

URL0=$(old UPSTASH_REDIS_REST_URL); OWN0=$(old OWNER_NAMES)
echo
read -r -p "Upstash REST URL [${URL0:-none}]: " URL </dev/tty; URL=$(clean "${URL:-$URL0}"); URL=${URL%/}
case "$URL" in https://*) ;; *) echo "That URL should start with https:// . Run this again."; exit 1;; esac

while :; do
  read -r -s -p "Upstash REST token (paste it, then Enter; it stays hidden): " TOKEN </dev/tty; echo
  TOKEN=$(clean "$TOKEN")
  [ -n "$TOKEN" ] || { echo "Nothing pasted. Try again."; continue; }
  if curl -fsS -m 10 "$URL/ping" -H "Authorization: Bearer $TOKEN" 2>/dev/null | grep -qi pong; then echo "Token works with Upstash."; break; fi
  echo "Upstash didn't accept that token (or the URL is wrong). Paste it again, or press Ctrl+C to stop."
done

read -r -p "Owner name(s), comma-separated [${OWN0:-none}]: " OWN </dev/tty; OWN=$(clean "${OWN:-$OWN0}")

# keep any other settings that were already there (backups, notifications, ...), drop broken leftovers
EXTRA=""; [ -f "$ENVF" ] && EXTRA=$(grep -E '^[A-Z][A-Z0-9_]*=[^"]*$' "$ENVF" | grep -vE '^(UPSTASH_REDIS_REST_URL|UPSTASH_REDIS_REST_TOKEN|OWNER_NAMES|PORT|CF_TUNNEL)=' || true)
umask 077
{ echo "# ScrollHub settings (written by setup/settings.sh)"
  echo "PORT=8000"; echo "CF_TUNNEL=1"
  echo "UPSTASH_REDIS_REST_URL=$URL"; echo "UPSTASH_REDIS_REST_TOKEN=$TOKEN"; echo "OWNER_NAMES=$OWN"
  [ -n "$EXTRA" ] && echo "$EXTRA"; } > "$ENVF"
chmod 600 "$ENVF"; rm -f /etc/scrollhub.envsudo
rm -f /opt/scrollhub/.data/db.env   # a database picked with switch-database.bat would win over this file
echo "Settings saved. Starting ScrollHub (loading everyone's data can take a minute)..."
systemctl restart scrollhub
for i in $(seq 1 45); do
  if curl -fs -m 3 localhost:8000/api/version >/dev/null 2>&1; then echo; echo "ScrollHub is running."; echo "Test link:  cloudflared tunnel --url http://localhost:8000"; exit 0; fi
  printf '.'; sleep 2
done
echo; echo "It hasn't started yet. Last log lines:"; journalctl -u scrollhub -n 15 --no-pager | sed -E 's/(Bearer )[A-Za-z0-9_=-]+/\1[hidden]/g'
