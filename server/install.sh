#!/usr/bin/env bash
# AI Teacher speech helper: installer.
#
# What it does, and nothing more:
#   1. checks that Docker is there and that the server has room
#   2. puts the helper's files in ~/ai-teacher-speech
#   3. makes a secret key (kept in ~/ai-teacher-speech/config/secret.key)
#   4. builds one small Docker container and starts it, with processor and memory limits
#   5. prints the two things left for you to do
# It does not touch any other container, app, or setting on this server.
# To remove everything again:  bash ~/ai-teacher-speech/uninstall.sh
set -euo pipefail

REPO_TARBALL="https://codeload.github.com/reddyamith/ai-teacher/tar.gz/refs/heads/main"
DIR="${AI_TEACHER_DIR:-$HOME/ai-teacher-speech}"
PORT="${SPEECH_PORT:-8765}"
HOST_NAME="${SPEECH_HOSTNAME:-speech.getdelegra.com}"
PAGE="${TEACHER_PAGE:-https://reddyamith.github.io/ai-teacher/}"

say()  { printf '\n\033[1m%s\033[0m\n' "$*"; }
note() { printf '  %s\n' "$*"; }
stop() { printf '\n\033[1;31mStopped: %s\033[0m\n' "$*" >&2; exit 1; }
ask_yes() { # question; answers no when nobody can type
  local a=""
  if [ -r /dev/tty ] && [ -w /dev/tty ]; then printf '%s [yes/no] ' "$1" > /dev/tty; read -r a < /dev/tty || a=""; fi
  [ "$a" = "yes" ] || [ "$a" = "y" ]
}

say "1 of 5  Checking this server"
[ "$(uname -s)" = "Linux" ] || stop "this installer is for a Linux server."
command -v docker >/dev/null 2>&1 || stop "Docker is not installed. Install it first (https://docs.docker.com/engine/install/), then run this again."
DOCKER="docker"
if ! docker info >/dev/null 2>&1; then
  if command -v sudo >/dev/null 2>&1 && sudo docker info >/dev/null 2>&1; then DOCKER="sudo docker"
  else stop "Docker is installed but this user cannot use it. Run this as a user who can run 'docker ps'."; fi
fi
$DOCKER compose version >/dev/null 2>&1 || stop "the Docker 'compose' plugin is missing. Install the docker-compose-plugin package, then run this again."
command -v curl >/dev/null 2>&1 || stop "the 'curl' program is missing."
note "Docker: ok"

free_mb=$(awk '/MemAvailable/ {print int($2/1024)}' /proc/meminfo 2>/dev/null || echo 0)
disk_mb=$(df -Pm "$HOME" | awk 'NR==2 {print $4}')
note "Free memory: ${free_mb} MB (the helper uses about 300 MB while working, about 120 MB while resting, hard limit 1024 MB)"
note "Free disk:   ${disk_mb} MB (the helper needs about 1500 MB)"
[ "${free_mb:-0}" -ge 1500 ] || stop "less than 1500 MB of memory is free. Not installing, to keep the trading app safe."
[ "${disk_mb:-0}" -ge 3000 ] || stop "less than 3000 MB of disk is free."

# Building uses the processor for a few minutes. Do not do that while the market is open.
dow=$(TZ=Asia/Kolkata date +%u); hm=$(TZ=Asia/Kolkata date +%H%M)
if [ "$dow" -le 5 ] && [ "$((10#$hm))" -ge 845 ] && [ "$((10#$hm))" -lt 1545 ] && [ "${FORCE_MARKET_HOURS:-}" != "yes" ]; then
  note "It is $(TZ=Asia/Kolkata date '+%A %H:%M') in India: the market may be open."
  note "Building the helper keeps the processor busy for about 5 minutes."
  ask_yes "  Build now anyway?" || stop "nothing was installed. Run this again after 4 pm."
fi

if [ -e "$DIR/docker-compose.yml" ] && $DOCKER ps --format '{{.Names}}' | grep -qx ai-teacher-speech; then
  note "The helper is already installed here. It will be updated and restarted."
else
  if (command -v ss >/dev/null 2>&1 && ss -ltn 2>/dev/null | grep -q ":${PORT} "); then
    stop "port ${PORT} is already used by something else. Run again like this:  SPEECH_PORT=8766 bash install.sh"
  fi
fi

say "2 of 5  Getting the files into $DIR"
mkdir -p "$DIR/config"
SRC="$(cd "$(dirname "${BASH_SOURCE[0]:-$0}")" 2>/dev/null && pwd || true)"
if [ -n "$SRC" ] && [ -f "$SRC/app.py" ] && [ -f "$SRC/Dockerfile" ]; then
  note "Using the files next to this installer."
else
  TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
  curl -fsSL "$REPO_TARBALL" | tar -xz -C "$TMP" || stop "could not download the files from GitHub."
  SRC="$(find "$TMP" -maxdepth 2 -type d -name server | head -1)"
  [ -n "$SRC" ] && [ -f "$SRC/app.py" ] || stop "the downloaded files look wrong."
fi
if [ "$SRC" != "$DIR" ]; then
  for f in app.py schedule.py requirements.txt Dockerfile docker-compose.yml install.sh uninstall.sh README.md; do
    [ -f "$SRC/$f" ] && cp "$SRC/$f" "$DIR/$f"
  done
  # your own settings and holiday list are never overwritten
  for f in settings.txt holidays.txt; do [ -f "$DIR/config/$f" ] || cp "$SRC/config/$f" "$DIR/config/$f"; done
fi

say "3 of 5  Secret key"
if [ ! -s "$DIR/config/secret.key" ]; then
  (umask 077; head -c 32 /dev/urandom | od -An -tx1 | tr -d ' \n' > "$DIR/config/secret.key")
  note "A new key was made."
else
  note "Keeping the key that is already there."
fi
KEY="$(cat "$DIR/config/secret.key")"
# The container runs as an ordinary user, never as root.
if [ "$(id -u)" -eq 0 ]; then SVC_UID=10001; SVC_GID=10001; chown -R 10001:10001 "$DIR/config"
else SVC_UID="$(id -u)"; SVC_GID="$(id -g)"; fi
chmod 700 "$DIR/config"; chmod 600 "$DIR/config/secret.key"
printf 'SVC_UID=%s\nSVC_GID=%s\nSPEECH_PORT=%s\nWHISPER_MODEL=%s\n' "$SVC_UID" "$SVC_GID" "$PORT" "${WHISPER_MODEL:-base.en}" > "$DIR/.env"

# If the Cloudflare tunnel itself runs in a Docker container, let it reach the helper by name.
CF_CONTAINER="$($DOCKER ps --format '{{.Names}} {{.Image}}' | awk 'tolower($0) ~ /cloudflared/ {print $1; exit}')"
SERVICE_URL="http://localhost:${PORT}"
rm -f "$DIR/docker-compose.override.yml"
if [ -n "$CF_CONTAINER" ]; then
  CF_NET="$($DOCKER inspect -f '{{range $k, $v := .NetworkSettings.Networks}}{{$k}} {{end}}' "$CF_CONTAINER" | awk '{print $1}')"
  if [ "$CF_NET" = "host" ]; then :
  elif [ -n "$CF_NET" ] && [ "$CF_NET" != "bridge" ] && [ "$CF_NET" != "none" ]; then
    cat > "$DIR/docker-compose.override.yml" <<YML
services:
  speech:
    networks: [default, tunnel]
networks:
  tunnel:
    external: true
    name: ${CF_NET}
YML
    SERVICE_URL="http://ai-teacher-speech:8765"
  else
    SERVICE_URL="ASK"
  fi
fi

say "4 of 5  Building and starting the helper (about 5 minutes the first time)"
cd "$DIR"
nice -n 19 $DOCKER compose build --quiet || stop "the build failed. Nothing is running. Send the lines above to Claude."
$DOCKER compose up -d || stop "the helper could not start. Send the lines above to Claude."
ok=""
for _ in $(seq 1 30); do
  if out="$(curl -fsS -m 4 "http://127.0.0.1:${PORT}/status" 2>/dev/null)"; then ok="$out"; break; fi
  sleep 2
done
[ -n "$ok" ] || { $DOCKER compose logs --tail 30 || true; stop "the helper started but does not answer. Send the lines above to Claude."; }
note "The helper answers: $ok"
code="$(curl -s -o /dev/null -w '%{http_code}' -m 6 -X POST -H "x-teacher-key: wrong" --data-binary "x" "http://127.0.0.1:${PORT}/transcribe" || true)"
case "$ok" in
  *'"open":true'*)  [ "$code" = "401" ] && note "Key check: ok (a wrong key is refused)" || note "Key check gave an unexpected answer ($code)";;
  *)                note "It is resting right now, which is correct for this time of day.";;
esac

say "5 of 5  Done. Two things are left for you"
cat <<TXT

  A. Give the helper its web address (once, in Cloudflare)
     Cloudflare dashboard > Zero Trust > Networks > Tunnels > your tunnel > Edit
     > Public Hostname > Add a public hostname
        Subdomain: ${HOST_NAME%%.*}
        Domain:    ${HOST_NAME#*.}
        Type:      HTTP
TXT
if [ "$SERVICE_URL" = "ASK" ]; then
  cat <<TXT
        URL:       your tunnel runs in a Docker container ($CF_CONTAINER) on Docker's
                   basic network, so it cannot see 'localhost'. Send this line to Claude
                   and it will tell you the right URL.
TXT
else
  note "      URL:       ${SERVICE_URL#http://}"
fi
[ -n "$CF_CONTAINER" ] || note "   (If your tunnel is set up with a config.yml file instead of the dashboard, tell Claude.)"
cat <<TXT

  B. Open this link ONCE on each iPhone or iPad the child uses (in Safari).
     It tells the teacher page where the helper is. Keep it private: it holds the key.

     ${PAGE}#speech=https://${HOST_NAME}&key=${KEY}

  To check from anywhere:   https://${HOST_NAME}/status
  Hours:     $DIR/config/settings.txt
  Holidays:  $DIR/config/holidays.txt
  Remove:    bash $DIR/uninstall.sh
TXT
