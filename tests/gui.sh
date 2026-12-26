#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
cp tests/fixtures/v2/haenix.json "$tmp/"
for host in desktop browser; do
  HAENIX_BROWSER_SMOKE=parity bash "scripts/$host.sh" "$tmp" --allow-plan
  cmp tests/fixtures/v2/haenix.json "$tmp/haenix.json"
  test "$(ls -A "$tmp")" = haenix.json
done
