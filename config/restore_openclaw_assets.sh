#!/bin/bash
# OpenClaw 정적 자산 및 Nginx 상태 점검 및 복구
set -e
echo "[+] OpenClaw 정적 자산 및 Nginx 상태 점검 시작..."

DIST_DIR="/home/hakkocap/openclaw/dist"
INDEX_PATH="${DIST_DIR}/index.html"
TMP_SOURCE="/tmp/chat_body_final2"

# 디렉터리 권한 강제 조정 (www-data가 접근 가능하도록)
sudo chown -R hakkocap:www-data ${DIST_DIR}
sudo find ${DIST_DIR} -type d -exec chmod 750 {} \;
sudo find ${DIST_DIR} -type f -exec chmod 640 {} \;

# index.html 소실 시 자동 복구 트리거
if [ ! -f "$INDEX_PATH" ]; then
    if [ -f "$TMP_SOURCE" ]; then
        echo "[!] index.html 미존재 발견. 임시 스트림에서 정석 복구 시도."
        sudo cp "$TMP_SOURCE" "$INDEX_PATH"
        sudo chown hakkocap:www-data "$INDEX_PATH"
        sudo chmod 640 "$INDEX_PATH"
    else
        echo "[-] 오류: 복구 소스 파일($TMP_SOURCE)이 존재하지 않습니다."
    fi
fi

# Nginx 문법 검사 후 재로드
sudo nginx -t && sudo systemctl reload nginx

echo "[+] 권한 및 인덱스 동기화 완료."
