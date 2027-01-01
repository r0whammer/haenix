#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
assets=$(realpath -m -- "${1:?Supply a new Android assets directory}")
mkdir -- "$assets"
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
cp -r src android/package.blood "$work/"
cp android/editor.blood "$work/src/offline_export.blood"
(
  cd "$work"
  BLOOD_CC="$HAENIX_WASM_CC" blood build --emit cdylib --target wasm32-unknown-unknown -o "$assets/editor.wasm"
)
cp android/{index.html,host.js,editor.js} web/app.css "$assets/"
while read -r asset; do
  case "$asset" in
    host.js|operations.js|deployment.js|*.css) continue ;;
    *.js) cat "web/$asset" >> "$assets/host.js" ;;
    *) exit 1 ;;
  esac
done < web/assets.list
cat web/{composer,accounts,people,packages,explorer,machines,layers,impact,inventory,setups}.css android/touch.css > "$assets/composer.css"
# Keep the original gzip streams intact through Android resource packaging.
cp scripts/packages/packages.tsv.gz "$assets/packages.bin"
cp scripts/packages/options.jsonl.gz "$assets/options.bin"
sdk=$(dirname "$(readlink -f "$(command -v blood)")")
cat scripts/packages/PACKAGES-NOTICES.txt "$sdk"/{LICENSE,THIRD-PARTY-NOTICES.md,UNICODE-LICENSE.txt} > "$assets/notices.txt"
