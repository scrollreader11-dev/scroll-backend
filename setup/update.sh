#!/usr/bin/env bash
# Every 5 minutes: if GitHub has a newer version, download it and restart (like Render's auto-deploy).
set -euo pipefail
cd /opt/scrollhub
as() { runuser -u scrollhub -- env HOME=/opt/scrollhub "$@"; }
before=$(as git rev-parse HEAD)
as timeout 120 git fetch -q --depth 1 origin main
after=$(as git rev-parse FETCH_HEAD)
if [ "$before" != "$after" ]; then
  as git reset -q --hard FETCH_HEAD
  # package.json changed: install the new packages (a shallow copy can't diff, so compare the files instead)
  if ! cmp -s package.json node_modules/.scrollhub-pkg 2>/dev/null; then as timeout 240 npm install --omit=dev --no-audit --no-fund && as cp package.json node_modules/.scrollhub-pkg; fi
fi
# keep this script and its schedule in step with the repo, so fixes to updating reach the server too
changed=0
for f in scrollhub.service scrollhub-update.service scrollhub-update.timer; do
  if ! cmp -s "setup/$f" "/etc/systemd/system/$f"; then cp "setup/$f" "/etc/systemd/system/$f"; changed=1; fi
done
cmp -s setup/update.sh /usr/local/bin/scrollhub-update || install -m 755 setup/update.sh /usr/local/bin/scrollhub-update
if [ "$changed" = 1 ]; then systemctl daemon-reload; systemctl restart scrollhub-update.timer; fi
if [ "$before" != "$after" ] || [ "$changed" = 1 ]; then systemctl restart scrollhub; echo "updated ${before:0:7} -> ${after:0:7}"; else echo "already up to date (${after:0:7})"; fi
