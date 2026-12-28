#!/usr/bin/env bash
set -euo pipefail
if (( $# < 1 || $# > 8 )); then
  echo "Usage: nix develop -c bash scripts/web.sh PROJECT [PORT [--allow-plan] [--allow-write] [--allow-admin] [--allow-options] [--trust-evaluation [--allow-build]]]" >&2
  exit 2
fi
umask 077
tmp=$(mktemp -d /tmp/haenix-web.XXXXXXXX)
trap 'rm -rf -- "$tmp"' EXIT
bash "$(dirname "$0")/web-build.sh" "$tmp"
# Keep one foreground shell responsible for the listener and temporary files.
source "$tmp/run"
