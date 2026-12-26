#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
cp -r package.blood src "$tmp/"
cp tests/inspector.blood "$tmp/src/"
(cd "$tmp" && blood build haenix.editor.fixture -o "$tmp/render")
nix flake archive --no-update-lock-file --json ./tests/fixtures/homelab >/dev/null
"$tmp/render" > "$tmp/snapshots"
driver=$(nix build --no-link --print-out-paths .#playwright)
browser=$(nix build --no-link --print-out-paths .#chromium)
node tests/inspector.mjs "$driver/index.mjs" "$browser/bin/chromium" "$tmp/snapshots"
