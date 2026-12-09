#!/usr/bin/env bash
# Quick health check: why is the site slow?   Run:  sudo bash /opt/scrollhub/setup/check.sh
ENVF=/etc/scrollhub.env
get() { grep -m1 "^$1=" "$ENVF" 2>/dev/null | cut -d= -f2-; }
echo "== Server load (1/5/15 min; above 2 = overloaded on this size):"; cut -d' ' -f1-3 /proc/loadavg
echo "== Memory:"; free -m | awk 'NR==1||/Mem|Swap/'
echo "== ScrollHub's memory and CPU:"; ps -o rss=,pcpu=,etime= -C node | awk '{printf "  %d MB, %s%% CPU, up %s\n",$1/1024,$2,$3}'
echo "== CPU stolen by AWS (high = out of CPU credits):"; top -bn2 -d1 | grep -m2 '%Cpu' | tail -1
echo "== Page speed on the server itself:"
for p in /api/version /hub/ /arcade; do curl -s -o /dev/null -m 20 -w "  $p  %{time_total}s\n" "localhost:8000$p"; done
U=$(get UPSTASH_REDIS_REST_URL); T=$(get UPSTASH_REDIS_REST_TOKEN)
[ -n "$U" ] && for i in 1 2 3; do curl -s -o /dev/null -m 10 -w "  database round trip  %{time_total}s\n" "$U/ping" -H "Authorization: Bearer $T"; done
echo "== Recent warnings:"; journalctl -u scrollhub --since "-10 min" --no-pager | grep -iE "error|fail|slow|memory|heap" | tail -5 | sed -E 's/(Bearer )[A-Za-z0-9_=-]+/\1[hidden]/g'
