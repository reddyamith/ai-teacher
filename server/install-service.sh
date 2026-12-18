#!/usr/bin/env bash
# AI Teacher speech helper: installer WITHOUT Docker.
# For a server where apps run straight on the machine. Run as root.
#
# What it adds, and nothing more:
#   /opt/ai-teacher-speech            the helper, its own private Python folder and the Whisper model
#   a system user "aiteacher"         with no login and no rights anywhere else
#   ai-teacher-speech.service         one systemd service, capped at 1.5 processor cores and 1 GB memory
# It installs no system packages and does not touch any other service.
# To remove everything again:  bash /opt/ai-teacher-speech/uninstall-service.sh
set -euo pipefail

REPO_TARBALL="https://codeload.github.com/reddyamith/ai-teacher/tar.gz/refs/heads/main"
DIR="/opt/ai-teacher-speech"
PORT="${SPEECH_PORT:-8765}"
HOST_NAME="${SPEECH_HOSTNAME:-speech.getdelegra.com}"
PAGE="${TEACHER_PAGE:-https://reddyamith.github.io/ai-teacher/}"
SVC="ai-teacher-speech"
RUN_USER="aiteacher"

say()  { printf '\n\033[1m%s\033[0m\n' "$*"; }
note() { printf '  %s\n' "$*"; }
stop() { printf '\n\033[1;31mStopped: %s\033[0m\n' "$*" >&2; exit 1; }

say "1 of 5  Checking this server"
[ "$(uname -s)" = "Linux" ] || stop "this installer is for a Linux server."
[ "$(id -u)" -eq 0 ] || stop "run this as root."
command -v systemctl >/dev/null 2>&1 || stop "this server does not use systemd."
command -v curl >/dev/null 2>&1 || stop "the 'curl' program is missing."
PY="$(command -v python3 || true)"; [ -n "$PY" ] || stop "python3 is missing."
"$PY" -c 'import sys; sys.exit(0 if (3,9) <= sys.version_info[:2] <= (3,13) else 1)' || stop "python3 here is $("$PY" -V 2>&1); the helper needs Python 3.9 to 3.13."
note "Python: $("$PY" -V 2>&1)"
free_mb=$(awk '/MemAvailable/ {print int($2/1024)}' /proc/meminfo); disk_mb=$(df -Pm /opt | awk 'NR==2 {print $4}')
note "Free memory: ${free_mb} MB (the helper uses about 300 MB while working, about 120 MB while resting, hard limit 1024 MB)"
note "Free disk:   ${disk_mb} MB (the helper needs about 1000 MB)"
[ "$free_mb" -ge 1500 ] || stop "less than 1500 MB of memory is free. Not installing, to keep the trading app safe."
[ "$disk_mb" -ge 3000 ] || stop "less than 3000 MB of disk is free."
dow=$(TZ=Asia/Kolkata date +%u); hm=$(TZ=Asia/Kolkata date +%H%M)
if [ "$dow" -le 5 ] && [ "$((10#$hm))" -ge 845 ] && [ "$((10#$hm))" -lt 1545 ] && [ "${FORCE_MARKET_HOURS:-}" != "yes" ]; then
  stop "it is $(TZ=Asia/Kolkata date '+%A %H:%M') in India and the market may be open. Run this after 4 pm."
fi
if ! systemctl is-active --quiet "$SVC" 2>/dev/null; then
  if command -v ss >/dev/null 2>&1 && ss -ltn 2>/dev/null | grep -q "[:.]${PORT} "; then stop "port ${PORT} is already used by something else."; fi
fi

say "2 of 5  Getting the files into $DIR"
mkdir -p "$DIR/config"
SRC="$(cd "$(dirname "${BASH_SOURCE[0]:-$0}")" 2>/dev/null && pwd || true)"
if [ -n "$SRC" ] && [ -f "$SRC/app.py" ] && [ -f "$SRC/requirements.txt" ]; then note "Using the files next to this installer."
else
  TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
  curl -fsSL "$REPO_TARBALL" | tar -xz -C "$TMP" || stop "could not download the files from GitHub."
  SRC="$(find "$TMP" -maxdepth 2 -type d -name server | head -1)"
  [ -n "$SRC" ] && [ -f "$SRC/app.py" ] || stop "the downloaded files look wrong."
fi
if [ "$SRC" != "$DIR" ]; then
  for f in app.py schedule.py requirements.txt install-service.sh uninstall-service.sh README.md; do [ -f "$SRC/$f" ] && cp "$SRC/$f" "$DIR/$f"; done
  for f in settings.txt holidays.txt; do [ -f "$DIR/config/$f" ] || cp "$SRC/config/$f" "$DIR/config/$f"; done
fi

say "3 of 5  Private Python folder and the Whisper model (a few minutes, at lowest priority)"
if [ ! -x "$DIR/venv/bin/python" ]; then
  if [ "${USE_UV:-}" != "yes" ] && "$PY" -m venv "$DIR/venv" >/dev/null 2>&1; then :
  else
    # This server's Python cannot make a private folder by itself (python3-venv is not installed).
    # Rather than install a system package, use "uv": one self-contained program kept inside our own folder.
    rm -rf "$DIR/venv"; mkdir -p "$DIR/bin"
    case "$(uname -m)" in x86_64) UV_ARCH=x86_64;; aarch64|arm64) UV_ARCH=aarch64;; *) stop "unknown processor type $(uname -m).";; esac
    curl -fsSL "https://github.com/astral-sh/uv/releases/latest/download/uv-${UV_ARCH}-unknown-linux-gnu.tar.gz" | tar -xz -C "$DIR/bin" --strip-components=1 \
      || stop "could not download the uv program. Nothing was started."
    "$DIR/bin/uv" venv --quiet --seed --python "$PY" "$DIR/venv" || stop "could not make the private Python folder. Nothing was started."
    note "Private Python folder made with uv (no system package installed)."
  fi
fi
nice -n 19 "$DIR/venv/bin/python" -m pip install --quiet --disable-pip-version-check --no-cache-dir -r "$DIR/requirements.txt" || stop "could not install the Python parts. Nothing was started."
if [ ! -s "$DIR/model/model.bin" ]; then
  nice -n 19 env HF_HUB_DISABLE_XET=1 HF_HUB_DISABLE_TELEMETRY=1 "$DIR/venv/bin/python" -c "from faster_whisper import download_model; download_model('${WHISPER_MODEL:-base.en}', output_dir='$DIR/model')" >/dev/null 2>&1 \
    || stop "could not download the Whisper model. Nothing was started."
  rm -rf "$DIR/model/.cache"
fi
note "Ready."

say "4 of 5  Secret key, user and service"
id "$RUN_USER" >/dev/null 2>&1 || useradd --system --no-create-home --home-dir /nonexistent --shell /usr/sbin/nologin "$RUN_USER"
if [ ! -s "$DIR/config/secret.key" ]; then (umask 077; head -c 32 /dev/urandom | od -An -tx1 | tr -d ' \n' > "$DIR/config/secret.key"); note "A new key was made."
else note "Keeping the key that is already there."; fi
KEY="$(cat "$DIR/config/secret.key")"
chown -R root:root "$DIR"; chown -R "$RUN_USER":"$RUN_USER" "$DIR/config"; chmod 700 "$DIR/config"; chmod 600 "$DIR/config/secret.key"; chmod -R a+rX "$DIR/venv" "$DIR/model" "$DIR"/*.py

cat > "/etc/systemd/system/$SVC.service" <<UNIT
[Unit]
Description=AI Teacher speech helper (small, capped, rests in market hours)
After=network-online.target

[Service]
User=$RUN_USER
Group=$RUN_USER
WorkingDirectory=$DIR
Environment=CONFIG_DIR=$DIR/config MODEL_DIR=$DIR/model HF_HUB_OFFLINE=1 OMP_NUM_THREADS=2 PYTHONDONTWRITEBYTECODE=1
ExecStart=$DIR/venv/bin/python -m uvicorn app:app --host 127.0.0.1 --port $PORT --workers 1 --no-access-log
Restart=on-failure
RestartSec=10

# ---- limits: the trading app always comes first ----
CPUQuota=150%
CPUWeight=10
Nice=15
IOSchedulingClass=idle
MemoryMax=1G
MemorySwapMax=0
TasksMax=64
OOMScoreAdjust=500

# ---- locked down ----
NoNewPrivileges=yes
ProtectSystem=strict
ProtectHome=yes
PrivateTmp=yes
PrivateDevices=yes
ProtectKernelTunables=yes
ProtectKernelModules=yes
ProtectControlGroups=yes
RestrictSUIDSGID=yes
LockPersonality=yes
CapabilityBoundingSet=
RestrictAddressFamilies=AF_INET AF_INET6 AF_UNIX

[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload
systemctl enable --quiet "$SVC"
systemctl restart "$SVC"
ok=""
for _ in $(seq 1 30); do
  if out="$(curl -fsS -m 4 "http://127.0.0.1:${PORT}/status" 2>/dev/null)"; then ok="$out"; break; fi
  sleep 2
done
[ -n "$ok" ] || { journalctl -u "$SVC" -n 30 --no-pager || true; systemctl stop "$SVC" || true; stop "the helper started but does not answer, so it was switched off again. Send the lines above to Claude."; }
note "The helper answers: $ok"
code="$(curl -s -o /dev/null -w '%{http_code}' -m 6 -X POST -H "x-teacher-key: wrong" --data-binary "x" "http://127.0.0.1:${PORT}/transcribe" || true)"
case "$ok" in
  *'"open":true'*) [ "$code" = "401" ] && note "Key check: ok (a wrong key is refused)" || note "Key check gave an unexpected answer ($code)";;
  *)               note "It is resting right now, which is correct for this time of day.";;
esac

say "5 of 5  Done. Two things are left"
cat <<TXT

  A. Web address: the Cloudflare tunnel needs a route
        hostname: ${HOST_NAME}
        service:  http://localhost:${PORT}

  B. Open this link ONCE on each iPhone or iPad the child uses (in Safari).
     It tells the teacher page where the helper is. Keep it private: it holds the key.

     ${PAGE}#speech=https://${HOST_NAME}&key=${KEY}

  To check from anywhere:   https://${HOST_NAME}/status
  Hours:     $DIR/config/settings.txt
  Holidays:  $DIR/config/holidays.txt
  Stop it:   systemctl stop $SVC        Start it: systemctl start $SVC
  Remove:    bash $DIR/uninstall-service.sh
TXT
