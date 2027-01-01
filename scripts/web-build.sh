#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
out=$(realpath -m -- "${1:?Supply a fresh package directory}")
mkdir -p "$out/assets"
# The composer has both pinned catalogs, even in --no-catalog builds.
cp scripts/packages/{packages.tsv.gz,options.jsonl.gz,PACKAGES-NOTICES.txt} flake.lock nix/rehearse.nix "$out/assets/"
for asset in index.html mark.svg composer.css; do
  test -s "web/$asset" || { echo "Missing web/$asset. Restore the web assets from this revision." >&2; exit 1; }
  cp "web/$asset" "$out/assets/"
done
cat web/{accounts,people,packages,explorer,machines,layers,impact,deployment,inventory,setups}.css >> "$out/assets/composer.css"
: > "$out/assets/host.js"
: > "$out/assets/app.css"
while read -r asset; do
  case $asset in
    *.js) cat "web/$asset" >> "$out/assets/host.js" ;;
    *.css) cat "web/$asset" >> "$out/assets/app.css" ;;
    *) exit 1 ;;
  esac
done < web/assets.list
(
  cd web
  BLOOD_CC="$HAENIX_WASM_CC" blood build --emit cdylib --target wasm32-unknown-unknown -o "$out/assets/app.wasm"
)
blood build haenix.transport.main -o "$out/server"
cp scripts/web-run.sh "$out/run"
if [[ ${2:-} != --no-catalog ]]; then bash scripts/catalog.sh "$out/assets"; fi
