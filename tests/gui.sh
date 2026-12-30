#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
export XDG_CONFIG_HOME="$tmp/config"
mkdir -p "$XDG_CONFIG_HOME/haenix"
printf invalid >"$XDG_CONFIG_HOME/haenix/theme"
cp -R tests/fixtures/v2 "$tmp/project"
for host in desktop browser; do
  HAENIX_BROWSER_SMOKE=parity bash "scripts/$host.sh" "$tmp/project" --allow-plan
  expected=dark
  if [[ $host == browser ]]; then expected=system; fi
  test "$(cat "$XDG_CONFIG_HOME/haenix/theme")" = "$expected"
  diff -qr tests/fixtures/v2 "$tmp/project"
done
