#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
umask 077
tmp=$(mktemp -d /tmp/haenix-transport.XXXXXXXX)
cleanup() {
  if [[ -n ${pid:-} ]]; then
    kill "$pid" 2>/dev/null || true
    wait "$pid" || true
  fi
  rm -rf -- "$tmp"
}
trap cleanup EXIT
mkdir "$tmp/assets"
cp -R tests/fixtures/homelab "$tmp/expected"
sed -i '/time.timeZone =/s/$/ # PRIVATE_PREVIEW_NOTE/' "$tmp/expected/machines/homelab/generated.nix"
cp -R "$tmp/expected" "$tmp/project"
cp tests/transport/{index.html,host.js} "$tmp/assets/"
cp "$1/assets/app.wasm" "$tmp/assets/"
touch "$tmp/assets/"{app.css,composer.css,mark.svg} "$tmp/session"
"$1/server" "$tmp/project" "$tmp/assets" "$tmp/session" >"$tmp/url" &
pid=$!
for _ in {1..100}; do
  if [[ -s $tmp/url ]]; then break; fi
  kill -0 "$pid"
  sleep 0.05
done
node tests/transport/browser.mjs "$tmp" "$2" "$3"
diff -qr "$tmp/expected" "$tmp/project"
