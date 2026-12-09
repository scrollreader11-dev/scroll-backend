#!/usr/bin/env bash
# Lets people open the site at plain http://<server address> (port 80) instead of :8000.
# Run once:  sudo bash /opt/scrollhub/setup/port80.sh     (it stays on after restarts)
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "Run it with sudo:  sudo bash /opt/scrollhub/setup/port80.sh"; exit 1; }
command -v iptables >/dev/null || { apt-get update -y && apt-get install -y iptables; }
cat > /etc/systemd/system/scrollhub-port80.service <<'UNIT'
[Unit]
Description=Send web traffic on port 80 to ScrollHub (port 8000)
After=network-online.target
Wants=network-online.target

[Service]
Type=oneshot
RemainAfterExit=yes
ExecStart=/bin/sh -c 'iptables -t nat -C PREROUTING -p tcp --dport 80 -j REDIRECT --to-ports 8000 2>/dev/null || iptables -t nat -A PREROUTING -p tcp --dport 80 -j REDIRECT --to-ports 8000'
ExecStop=/bin/sh -c 'iptables -t nat -D PREROUTING -p tcp --dport 80 -j REDIRECT --to-ports 8000 || true'

[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload
systemctl enable --now scrollhub-port80.service
TOKEN=$(curl -fsS -m 3 -X PUT http://169.254.169.254/latest/api/token -H 'X-aws-ec2-metadata-token-ttl-seconds: 60' 2>/dev/null || true)
NAME=$(curl -fsS -m 3 -H "X-aws-ec2-metadata-token: $TOKEN" http://169.254.169.254/latest/meta-data/public-hostname 2>/dev/null || true)
echo
echo "Port 80 now goes to ScrollHub."
echo "Last step: in AWS, add an inbound rule to the server's security group: HTTP, port 80, Anywhere-IPv4."
[ -n "$NAME" ] && echo "Then your site is at:  http://$NAME"
