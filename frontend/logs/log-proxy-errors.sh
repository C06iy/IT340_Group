#!/usr/bin/env bash
# log-proxy-errors.sh
# Records plain-text Apache proxy & backend connection errors to ~/dossier-proxy-errors.log

OUT_LOG="$HOME/dossier-proxy-errors.log"
LOGS=(
  "/var/log/apache2/dossier-ssl-error.log"
  "/var/log/apache2/dossier-ssl-access.log"
  "/var/log/apache2/error.log"
)

touch "$OUT_LOG"
echo "Watching Apache logs for backend/proxy errors -> $OUT_LOG (Ctrl+C to stop)"

sudo tail -n 20 -F "${LOGS[@]}" 2>/dev/null | grep --line-buffered -E "AH00957|AH01114|proxy:error|proxy_http:error|Connection timed out|Connection refused|100\.87\.144\.102|\" 502 |\" 504 " | while IFS= read -r line; do
  echo "[$(date '+%Y-%m-%d %H:%M:%S')] [PROXY-ERROR] $line" | tee -a "$OUT_LOG"
done
