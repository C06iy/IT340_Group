#!/usr/bin/env bash
# log-email-verify.sh
# Records plain-text email verification traffic & errors between frontend and backend

OUT_LOG="$HOME/dossier-email-verify.log"
LOGS=(
  "/var/log/apache2/dossier-ssl-access.log"
  "/var/log/apache2/dossier-ssl-error.log"
  "/var/log/apache2/dossier-access.log"
)

touch "$OUT_LOG"
echo "Watching email verification endpoints -> $OUT_LOG (Ctrl+C to stop)"

sudo tail -n 20 -F "${LOGS[@]}" 2>/dev/null | grep --line-buffered -E "/api/auth/(register|login|verify|resend)" | while IFS= read -r line; do
  TS=$(date '+%Y-%m-%d %H:%M:%S')
  TAG="AUTH-EVENT"

  case "$line" in
    *"/api/auth/register"*) TAG="REGISTER-SEND-CODE" ;;
    *"/api/auth/login"*)    TAG="LOGIN-CHALLENGE" ;;
    *"/api/auth/verify"*)   TAG="VERIFY-OTP" ;;
    *"/api/auth/resend"*)   TAG="RESEND-OTP" ;;
  esac

  if [[ "$line" == *" 200 "* || "$line" == *" 201 "* ]]; then
    STATUS="OK"
  else
    STATUS="FAIL"
  fi

  echo "[$TS] [$TAG] [$STATUS] $line" | tee -a "$OUT_LOG"
done
