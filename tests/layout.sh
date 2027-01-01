#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
umask 077
tmp=$(mktemp -d /tmp/haenix-layout.XXXXXXXX)
cleanup() {
  if [[ -n ${server:-} ]]; then
    kill "$server" 2>/dev/null || true
    wait "$server" || true
  fi
  rm -rf -- "$tmp"
}
trap cleanup EXIT
mkdir "$tmp/project"
bash scripts/web-build.sh "$tmp/bundle" --no-catalog
driver=$(nix build --no-link --print-out-paths .#playwright)
browser=$(nix build --no-link --print-out-paths .#chromium)
bash "$tmp/bundle/run" "$tmp/project" 0 --allow-plan --allow-write >"$tmp/server.log" 2>&1 &
server=$!
for i in {1..100}; do
  if grep -q 'http://127.0.0.1:' "$tmp/server.log"; then break; fi
  sleep 0.1
done
node tests/layout.mjs "$driver/index.mjs" "$browser/bin/chromium" "$tmp"
