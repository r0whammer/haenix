#!/usr/bin/env bash
set -euo pipefail
umask 077
frontend=$1
shift
project=$(realpath -e -- "${1:?Supply a project directory}")
shift
cd "$(dirname "$0")/.."
base=/tmp
if [[ ${HAENIX_DISPOSABLE_PREVIEW:-} == 1 && $frontend == desktop ]]; then
  base=${XDG_STATE_HOME:?Missing disposable preview state}
fi
tmp=$(mktemp -d "$base/haenix-browser.XXXXXXXX")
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
system_browser=false
case $frontend in
  desktop)
    host=$(nix build --no-update-lock-file --no-link --print-out-paths .#desktop)
    launch=("$host/bin/haenix-window" scripts/desktop.mjs)
    ;;
  browser)
    # A WSLg Chromium window has its own browser profile and cursor theme.
    # Keep it for automation and as an explicit alternative on WSL.
    if [[ ${1:-} == --guided-sample ]]; then
      launch=(node scripts/browser.mjs "${HAENIX_DRIVER:?}" "${HAENIX_CHROMIUM:?}")
    elif [[ -z ${HAENIX_BROWSER_SMOKE:-} && ${HAENIX_BROWSER:-} != isolated ]] &&
        grep -qi microsoft /proc/sys/kernel/osrelease; then
      system_browser=true
      set -- "$@" --browser-host
      launch=(node scripts/windows-browser.mjs)
    else
      browser=$(nix build --no-link --print-out-paths .#browser)
      driver=$(nix build --no-link --print-out-paths .#playwright)
      cursors=$(nix build --no-link --print-out-paths .#cursors)
      launch=(env -u DEBUG -u PWDEBUG XCURSOR_THEME="${XCURSOR_THEME:-Adwaita}"
        XCURSOR_PATH="${XCURSOR_PATH:-$HOME/.icons:/usr/share/icons}:${cursors}/share/icons"
        node scripts/browser.mjs "$driver/index.mjs" "$browser/bin/chromium")
    fi
    ;;
  *) exit 2 ;;
esac
build=("$tmp")
if [[ ${1:-} == --guided-preview || ${1:-} == --guided-sample ]]; then build+=(--no-catalog); fi
bash scripts/web-build.sh "${build[@]}"
# The private launcher supplies access. Only the manual web server asks
# someone to find their session file.
mode=$frontend
if $system_browser; then mode=windows; fi
sed -i "s/<body>/<body data-launch=\"$mode\">/; s/<section id=\"login\"/<section hidden id=\"login\"/" "$tmp/assets/index.html"
if [[ ${1:-} == --guided-preview || ${1:-} == --guided-sample ]]; then
  sed -i 's/<button id="\(all-options\|browse-options\)"/<button hidden id="\1"/g' "$tmp/assets/index.html"
fi
# Restore the preference before first paint, outside the project and browser profile.
themeDir=${XDG_CONFIG_HOME:-$HOME/.config}/haenix
if [[ ${HAENIX_DISPOSABLE_PREVIEW:-} == 1 ]]; then
  themeDir=${XDG_STATE_HOME:?Missing disposable preview state}/config/haenix
fi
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
touch "$tmp/session"
# The first line is the address. An authenticated Windows tab can then
# signal that it connected, changed its theme or closed over the same pipe.
coproc native { exec "$tmp/server" "$project" "$tmp/assets" "$tmp/session" 0 "$@"; }
pid=${native_PID:?Missing server process}
read -r -t 30 url <&"${native[0]}" || { echo "Unable to start Haenix." >&2; exit 1; }
[[ ${url:-} =~ ^http://127\.0\.0\.1:[0-9]+/$ ]] || { echo "No local address." >&2; exit 1; }
if [[ ${1:-} == --guided-preview || ${1:-} == --guided-sample ]]; then echo "Guided preview server started."; fi
if $system_browser; then
  "${launch[@]}" "$url" "$themeFile" "$tmp/session" <&"${native[0]}"
else
  "${launch[@]}" "$url" "$themeFile" <"$tmp/session"
fi
