#!/usr/bin/env bash
set -euo pipefail
dir=$(dirname "$(realpath "${BASH_SOURCE[0]}")")
project=$(realpath -e -- "$1") || { echo "Select an existing project directory." >&2; exit 2; }
test -d "$project" || { echo "Select a project directory." >&2; exit 2; }
umask 077
if [[ ${BASH_SOURCE[0]} == "$0" ]]; then
  tmp=$(mktemp -d /tmp/haenix-session.XXXXXXXX)
  trap 'rm -rf -- "$tmp"' EXIT
fi
touch "$tmp/session"
echo "Session file: $tmp/session" >&2
env --default-signal=INT "$dir/server" "$project" "$dir/assets" "$tmp/session" "${2:-0}" "${@:3}" &
pid=$!
trap 'kill "$pid" 2>/dev/null || true; wait "$pid" || true; exit 0' INT TERM HUP
wait "$pid" || {
  echo "Cannot serve this project. Check the flake and machine modules, rebuild the assets and omit PORT to choose a free port." >&2
  exit 1
}
