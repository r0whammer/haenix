#!/usr/bin/env bash
set -euo pipefail
umask 077
frontend=$1
shift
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
case $frontend in
  desktop)
    host=$(nix build --no-link --print-out-paths .#desktop)
    launch=("$host/bin/haenix-window" scripts/desktop.mjs)
    ;;
  browser)
    browser=$(nix build --no-link --print-out-paths .#browser)
    driver=$(nix build --no-link --print-out-paths .#playwright)
    launch=(env -u DEBUG -u PWDEBUG node scripts/browser.mjs "$driver/index.mjs" "$browser/bin/chromium")
    ;;
  *) exit 2 ;;
esac
bash scripts/web-build.sh "$tmp"
# Restore the preference before first paint, outside the project and browser profile.
themeDir=${XDG_CONFIG_HOME:-$HOME/.config}/haenix
themeFile=
if mkdir -p -- "$themeDir"; then
  themeFile=$themeDir/theme
  if [[ -f $themeFile && ! -L $themeFile ]]; then
    theme=$(head -c 8 -- "$themeFile" 2>/dev/null || true)
    case $theme in
      dark|light) sed -i "s/<option value=\"$theme\">/<option value=\"$theme\" selected>/" "$tmp/assets/index.html" ;;
    esac
  fi
fi
touch "$tmp/session" "$tmp/address"
"$tmp/server" "$project" "$tmp/assets" "$tmp/session" 0 "$@" >"$tmp/address" &
pid=$!
for ((i=0; i<600; i++)); do
  kill -0 "$pid" 2>/dev/null || { echo "Unable to start Haenix." >&2; exit 1; }
  if read -r url <"$tmp/address"; then break; fi
  sleep .05
done
[[ ${url:-} =~ ^http://127\.0\.0\.1:[0-9]+/$ ]] || { echo "No local address." >&2; exit 1; }
"${launch[@]}" "$url" "$themeFile" <"$tmp/session"
