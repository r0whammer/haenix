#!/usr/bin/env bash
set -euo pipefail
if (( $# < 1 || $# > 4 )); then
  echo "Usage: nix develop -c bash scripts/web.sh PROJECT [PORT [--allow-plan] [--allow-write]]" >&2
  exit 2
fi
umask 077
tmp=$(mktemp -d /tmp/haenix-web.XXXXXXXX)
trap 'rm -rf -- "$tmp"' EXIT
bash "$(dirname "$0")/web-build.sh" "$tmp" --no-catalog
# Keep one foreground shell responsible for the listener and temporary files.
source "$tmp/run" "$1" "${2:-0}" --composer --allow-plan "${@:3}"
