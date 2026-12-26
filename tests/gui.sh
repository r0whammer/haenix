#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
export XDG_CONFIG_HOME="$tmp/config"
mkdir -p "$XDG_CONFIG_HOME/haenix"
printf invalid >"$XDG_CONFIG_HOME/haenix/theme"
mkdir "$tmp/project"
cp tests/fixtures/v2/haenix.json "$tmp/project/"
for host in desktop browser; do
  HAENIX_BROWSER_SMOKE=parity bash "scripts/$host.sh" "$tmp/project" --allow-plan
  expected=dark
  if [[ $host == browser ]]; then expected=system; fi
  test "$(cat "$XDG_CONFIG_HOME/haenix/theme")" = "$expected"
  cmp tests/fixtures/v2/haenix.json "$tmp/project/haenix.json"
  test "$(ls -A "$tmp/project")" = haenix.json
done
