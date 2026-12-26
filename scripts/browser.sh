#!/usr/bin/env bash
set -euo pipefail
umask 077
project=$(realpath -e -- "${1:?Supply a project directory}")
shift
cd "$(dirname "$0")/.."
tmp=$(mktemp -d /tmp/haenix-browser.XXXXXXXX)
pid=
cleanup() {
  if [[ -n ${pid:-} ]]; then
    kill "$pid" 2>/dev/null || true
    wait "$pid" || true
  fi
  rm -rf -- "$tmp"
}
trap cleanup EXIT
trap 'exit 130' INT TERM HUP
browser=$(nix build --no-link --print-out-paths .#browser)
driver=$(nix build --no-link --print-out-paths .#playwright)
bash scripts/web-build.sh "$tmp"
touch "$tmp/session" "$tmp/address"
"$tmp/server" "$project" "$tmp/assets" "$tmp/session" 0 "$@" >"$tmp/address" &
pid=$!
for ((i=0; i<600; i++)); do
  kill -0 "$pid" 2>/dev/null || { echo "Unable to start Haenix." >&2; exit 1; }
  if read -r url <"$tmp/address"; then break; fi
  sleep .05
done
[[ ${url:-} =~ ^http://127\.0\.0\.1:[0-9]+/$ ]] || { echo "No local address." >&2; exit 1; }
env -u DEBUG -u PWDEBUG node scripts/browser.mjs "$driver/index.mjs" "$browser/bin/chromium" "$url" <"$tmp/session"
