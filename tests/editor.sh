#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
(
  cd web
  blood test
  BLOOD_CC="$HAENIX_WASM_CC" blood build --emit cdylib --target wasm32-unknown-unknown -o "$tmp/app.wasm"
)
driver=$(nix build --no-link --print-out-paths .#playwright)
browser=$(nix build --no-link --print-out-paths .#chromium)
node tests/editor.mjs "$driver/index.mjs" "$browser/bin/chromium" "$tmp/app.wasm"
