#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
out=$(realpath -m -- "${1:?Supply a fresh package directory}")
mkdir -p "$out/assets"
for asset in index.html app.css mark.svg host.js; do
  test -s "web/$asset" || { echo "Missing web/$asset. Restore the web assets from this revision." >&2; exit 1; }
  cp "web/$asset" "$out/assets/"
done
cat web/preview.js web/inspector.js web/editor.js web/operations.js web/setup.js web/review.js >> "$out/assets/host.js"
cat web/editor.css web/inspector.css web/setup.css web/review.css >> "$out/assets/app.css"
cat web/compute.js web/switch.js web/recovery.js >> "$out/assets/host.js"
cat web/compute.css web/switch.css web/recovery.css >> "$out/assets/app.css"
cat web/option-fields.js web/options.js >> "$out/assets/host.js"
cat web/options.css >> "$out/assets/app.css"
(
  cd web
  BLOOD_CC="$HAENIX_WASM_CC" blood build --emit cdylib --target wasm32-unknown-unknown -o "$out/assets/app.wasm"
)
blood build haenix.transport.main -o "$out/server"
cp scripts/web-run.sh "$out/run"
if [[ ${2:-} != --no-catalog ]]; then bash scripts/catalog.sh "$out/assets"; fi
