#!/usr/bin/env bash
# Every few minutes: if GitHub has a newer version, download it and restart (like Render's auto-deploy).
set -euo pipefail
cd /opt/scrollhub
as() { runuser -u scrollhub -- env HOME=/opt/scrollhub "$@"; }
before=$(as git rev-parse HEAD)
as git fetch -q --depth 1 origin main
after=$(as git rev-parse FETCH_HEAD)
[ "$before" = "$after" ] && exit 0
as git reset -q --hard FETCH_HEAD
# package.json changed: install the new packages (a shallow copy can't diff, so compare the files instead)
if ! cmp -s package.json node_modules/.scrollhub-pkg 2>/dev/null; then as npm install --omit=dev --no-audit --no-fund && as cp package.json node_modules/.scrollhub-pkg; fi
systemctl restart scrollhub
echo "updated $before -> $after"
