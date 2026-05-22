#!/usr/bin/env bash
# ============================================================
# Hermes Watchdog -- System Status Monitoring Report
# HAK-3: Rebuild system status monitoring framework
# ============================================================

# Note: set -euo pipefail intentionally NOT used.
# Process substitution (exec > >(tee ...)) creates race on exit
# that causes false-positive failures with pipefail.

export LC_ALL=C

REPORT_FILE="/tmp/hermes_watchdog_report_$(date +%Y%m%d_%H%M%S).txt"

# Tee output to both file and stdout (for cron logging)
exec > >(tee -a "$REPORT_FILE") 2>&1

echo "=============================================="
echo "  Hermes Watchdog System Report"
echo "  $(date '+%Y-%m-%d %H:%M:%S')"
echo "=============================================="

# ---- [1] System Load ----
echo ""
echo "--- [1/4] CPU & Load ---"
uptime
echo ""
echo "Top 5 CPU consumers:"
ps aux --sort=-%cpu | head -6

# ---- [2] Memory & Swap ----
echo ""
echo "--- [2/4] Memory & Swap ---"
free -h
echo ""
echo "Top 5 SWAP consumers:"
for p in /proc/[0-9]*/status; do
    pid=$(basename "$(dirname "$p")")
    swap=$(grep -s VmSwap "$p" 2>/dev/null | awk '{print $2}')
    if [ -n "$swap" ] && [ "${swap% kB}" != "0" ]; then
        name=$(grep -s Name "$p" 2>/dev/null | awk '{print $2}')
        echo "$swap $name PID=$pid"
    fi
done 2>/dev/null | sort -rn | head -5

# ---- [3] Disk ----
echo ""
echo "--- [3/4] Disk Usage ---"
df -h / 2>/dev/null | tail -3

# ---- [4] Docker ----
echo ""
echo "--- [4/4] Docker Container Status ---"
EXITED_COUNT=0
if command -v docker &>/dev/null; then
    docker ps -a --format "table {{.Names}}\t{{.State}}\t{{.Status}}"
    echo ""
    EXITED_COUNT=$(docker ps -a --filter status=exited --format '{{.Names}}' | wc -l)
    echo "Exited containers count: $EXITED_COUNT"
    if [ "$EXITED_COUNT" -gt 0 ]; then
        echo "--- Exited containers detail ---"
        docker ps -a --filter status=exited --format '{{.Names}} ({{.Status}})'
    fi
else
    echo "Docker not installed"
fi

# ---- [5] Gateway ----
echo ""
echo "--- [5] OpenClaw Gateway ---"
GW_CODE=$(curl -s -o /dev/null -w "%{http_code}" http://127.0.0.1:18789/ 2>/dev/null || echo "000")
GW_TIME=$(curl -s -o /dev/null -w "%{time_total}" http://127.0.0.1:18789/ 2>/dev/null || echo "?.??????")
echo "Gateway HTTP: $GW_CODE (${GW_TIME}s)"

# ---- [6] Paperclip API ----
echo ""
echo "--- [6] Paperclip API ---"
API_CODE=$(curl -s -o /dev/null -w "%{http_code}" http://127.0.0.1:3100/api/health 2>/dev/null || echo "000")
echo "Paperclip API: $API_CODE"

# ---- Anomaly Detection ----
echo ""
echo "=============================================="
echo "  Anomaly Detection Summary"
echo "=============================================="
LOAD=$(cat /proc/loadavg | awk '{print $1}')
ALERTS=0

LOAD_INT=$(printf '%.0f' "$LOAD" 2>/dev/null || echo "0")
if [ "$LOAD_INT" -ge 5 ] 2>/dev/null; then
    echo "  [WARN] High load average: $LOAD"
    ALERTS=$((ALERTS+1))
else
    echo "  [OK]  Load average: $LOAD"
fi

# Use LC_ALL=C free for reliable parsing
MEM_USED=$(free | awk '/^Mem:/ {printf "%.0f", ($3/$2)*100}' 2>/dev/null || echo "0")
if [ -z "$MEM_USED" ] || [ "$MEM_USED" = "0" ]; then
    # Fallback: parse by column position
    MEM_TOTAL=$(free | awk '/^Mem:/ {print $2}')
    MEM_USED_VAL=$(free | awk '/^Mem:/ {print $3}')
    if [ -n "$MEM_TOTAL" ] && [ "$MEM_TOTAL" -gt 0 ] 2>/dev/null; then
        MEM_USED=$((MEM_USED_VAL * 100 / MEM_TOTAL))
    else
        MEM_USED="0"
    fi
fi
if [ "$MEM_USED" -ge 85 ] 2>/dev/null; then
    echo "  [WARN] Memory usage: ${MEM_USED}%"
    ALERTS=$((ALERTS+1))
else
    echo "  [OK]  Memory usage: ${MEM_USED}%"
fi

SWAP_USED=$(free | awk '/^Swap:/ {printf "%.0f", ($3/$2)*100}' 2>/dev/null || echo "")
if [ -z "$SWAP_USED" ]; then
    SWAP_TOTAL=$(free | awk '/^Swap:/ {print $2}')
    SWAP_USED_VAL=$(free | awk '/^Swap:/ {print $3}')
    if [ -n "$SWAP_TOTAL" ] && [ "$SWAP_TOTAL" -gt 0 ] 2>/dev/null; then
        SWAP_USED=$((SWAP_USED_VAL * 100 / SWAP_TOTAL))
    fi
fi
if [ -n "$SWAP_USED" ] && [ "$SWAP_USED" -ge 50 ] 2>/dev/null; then
    echo "  [INFO] Swap usage: ${SWAP_USED}% (elevated)"
fi

DISK_USED=$(df / | awk 'NR==2 {print $5}' | tr -d '%')
if [ -z "$DISK_USED" ]; then
    DISK_USED=$(df / | awk 'NR==2 {print $4}' | tr -d '%' 2>/dev/null || echo "0")
fi
if [ "$DISK_USED" -ge 85 ] 2>/dev/null; then
    echo "  [WARN] Root disk usage: ${DISK_USED}%"
    ALERTS=$((ALERTS+1))
else
    echo "  [OK]  Root disk usage: ${DISK_USED}%"
fi

if [ "$EXITED_COUNT" -gt 0 ]; then
    echo "  [WARN] $EXITED_COUNT Docker container(s) exited"
    ALERTS=$((ALERTS+1))
fi

echo ""
echo "Total alerts: $ALERTS"
echo "Report saved to: $REPORT_FILE"
