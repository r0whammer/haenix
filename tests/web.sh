#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
umask 077
tmp=$(mktemp -d /tmp/haenix-browser.XXXXXXXX)
trap 'rm -rf -- "$tmp"' EXIT
mkdir -p "$tmp/Café/.git"
printf 'ref: refs/heads/hub-test\n' > "$tmp/Café/.git/HEAD"
cat > "$tmp/Café/haenix.json" <<'JSON'
{"version":1,"machines":[
  {"name":"edge-7","system":"x86_64-linux","hardware":"evaluation-tmpfs","timeZone":"UTC","stateVersion":"26.05"},
  {"name":"edge-8","system":"x86_64-linux","hardware":"evaluation-tmpfs","timeZone":"UTC","stateVersion":"26.05"}
]}
JSON
(cd web && blood test)
bash scripts/web-build.sh "$tmp/bundle"
blood build -o "$tmp/haenix"
driver=$(nix build --no-link --print-out-paths .#playwright)
browser=$(nix build --no-link --print-out-paths .#chromium)
node tests/web.mjs "$driver/index.mjs" "$browser/bin/chromium" "$tmp"
bash tests/transport/check.sh "$tmp/bundle" "$browser/bin/chromium" "$driver/index.mjs"
