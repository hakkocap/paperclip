#!/bin/bash
# A2A Health Check & System Monitor
# Installed by CEO for Hakko Pirates operations
# Runs every 15 minutes via systemd timer
# Reports to log file for hakko-wiki integration

export LC_ALL=C
LOG_FILE="/home/hakkocap/.openclaw/workspace/hakko-wiki/wiki/logs/A2A_Health_Log.md"
TIMESTAMP=$(date '+%Y-%m-%d %H:%M:%S')
UPTIME=$(uptime -p)
LOAD=$(uptime | awk -F'load average:' '{print $2}' | xargs)
DISK=$(df -h / | tail -1 | awk '{print $3 "/" $2 " (" $5 " used)"}')
MEM=$(free -h | awk '/^Mem:/ {print $3 "/" $2 " used, " $7 " available"}')
A2A_STATUS=$(curl -s -o /dev/null -w "%{http_code}" --max-time 5 http://127.0.0.1:9001/health 2>&1)
GW_STATUS=$(curl -s -o /dev/null -w "%{http_code}" --max-time 5 http://127.0.0.1:18789/ 2>&1)
MC_STATUS=$(curl -s -o /dev/null -w "%{http_code}" --max-time 5 http://127.0.0.1:3100/api/companies/b7c1553f-06a3-4bf0-8027-8064b27a1796 2>&1)

# Write log entry
cat >> "$LOG_FILE" << EOF

## $TIMESTAMP

| Check | Status | Detail |
|-------|--------|--------|
| A2A Server (9001) | $([ "$A2A_STATUS" = "200" ] && echo "✅" || echo "❌") | HTTP $A2A_STATUS |
| OpenClaw GW (18789) | $([ "$GW_STATUS" = "200" ] && echo "✅" || echo "❌") | HTTP $GW_STATUS |
| Paperclip API (3100) | $([ "$MC_STATUS" = "200" ] && echo "✅" || echo "❌") | HTTP $MC_STATUS |
| Uptime | — | $UPTIME |
| Load Avg | — | $LOAD |
| Disk | — | $DISK |
| Memory | — | $MEM |

EOF

echo "[$TIMESTAMP] Health check logged: A2A=$A2A_STATUS GW=$GW_STATUS MC=$MC_STATUS"
