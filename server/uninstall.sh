#!/usr/bin/env bash
# Removes the AI Teacher speech helper: stops its container and deletes its image.
# Nothing else on the server is touched. The folder with your settings stays; delete it yourself if you like.
set -euo pipefail
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$DIR"
DOCKER="docker"; docker info >/dev/null 2>&1 || DOCKER="sudo docker"
$DOCKER compose down --rmi local --remove-orphans
echo "The speech helper is removed. Your settings are still in $DIR (delete the folder to remove them too)."
echo "Remember to delete its Public Hostname in the Cloudflare tunnel."
