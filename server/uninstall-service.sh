#!/usr/bin/env bash
# Removes the AI Teacher speech helper that was installed without Docker. Run as root.
set -euo pipefail
SVC="ai-teacher-speech"; DIR="/opt/ai-teacher-speech"
systemctl disable --now "$SVC" 2>/dev/null || true
rm -f "/etc/systemd/system/$SVC.service"; systemctl daemon-reload
rm -rf "$DIR/venv" "$DIR/model"
id aiteacher >/dev/null 2>&1 && userdel aiteacher || true
echo "The speech helper is removed. Your settings are still in $DIR/config (delete $DIR to remove them too)."
echo "Remember to take its route out of the Cloudflare tunnel."
