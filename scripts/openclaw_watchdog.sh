#!/bin/bash
# Path: /home/hakkocap/paperclip/scripts/openclaw_watchdog.sh
# Description: OpenClaw 24H Watchdog & Paperclip Sync (patched: add flock + retry, remove fuser -k)

LOCKFILE="/tmp/openclaw_watchdog.lock"
TARGET_PORT=18789
MAX_RETRIES=3
RETRY_DELAY=2

# 1. 파일 잠금을 통한 중복 실행 및 경합 방지
exec 9>"$LOCKFILE"
if ! flock -n 9; then
    echo "[$(date)] WARNING: Watchdog is already running. Exiting to prevent race condition."
    exit 0
fi

# 2. HTTP GET 상태 체크 (재시도 로직 포함)
IS_HEALTHY=false
for ((i=1; i<=MAX_RETRIES; i++)); do
    STATUS_CODE=$(curl -s -o /dev/null -w "%{http_code}" http://localhost:$TARGET_PORT --max-time 5)
    
    if [ "$STATUS_CODE" -eq 200 ]; then
        IS_HEALTHY=true
        break
    fi
    
    echo "[$(date)] WARNING: Check $i/$MAX_RETRIES failed with status $STATUS_CODE. Retrying..."
    sleep $RETRY_DELAY
done

# 3. 결과에 따른 조치
if [ "$IS_HEALTHY" = true ]; then
    echo "[$(date)] INFO: OpenClaw Gateway is healthy (200 OK)."
    exit 0
else
    echo "[$(date)] CRITICAL: OpenClaw Gateway is down after $MAX_RETRIES attempts."
    
    # fuser -k는 제거: systemd가 상태를 보고 판단하도록 유도
    echo "[$(date)] INFO: Requesting systemd user service restart..."
    systemctl --user restart openclaw-gateway
    
    # 재시작 후 안착할 시간 부여 및 최종 확인
    sleep 5
    FINAL_STATUS=$(curl -s -o /dev/null -w "%{http_code}" http://localhost:$TARGET_PORT --max-time 5)
    
    if [ "$FINAL_STATUS" -eq 200 ]; then
        echo "[$(date)] RECOVERY: OpenClaw Gateway successfully recovered by systemd."
    else
        echo "[$(date)] CRITICAL: Recovery failed. Gateway is still non-responsive."
    fi
fi
