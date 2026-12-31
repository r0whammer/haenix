#!/usr/bin/env bash
# Same entry point as the Windows build, using the host's GTK window.
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."
if [[ $(uname -sm) != "Linux x86_64" ]]; then
  echo "The native GUI currently supports Windows x64 and Ubuntu x86-64." >&2
  exit 1
fi
if [[ ${1:-} != --inside ]]; then
  exec nix develop --no-update-lock-file -c bash scripts/native-linux.sh --inside "$@"
fi
shift
if [[ -z ${SSH_ASKPASS:-} ]]; then
  for helper in /usr/bin/ssh-askpass /usr/lib/openssh/gnome-ssh-askpass /run/current-system/sw/bin/ksshaskpass; do
    if [[ -x $helper ]]; then export SSH_ASKPASS=$helper; break; fi
  done
fi
case ${1:-} in ""|-SmokeTest) ;; *) exit 2 ;; esac
out=$(mktemp -d)
trap 'rm -rf -- "$out"' EXIT
host=$(nix build --no-update-lock-file --no-link --print-out-paths .#desktop)
bash scripts/web-build.sh "$out" --no-catalog
sed -i 's/<body>/<body data-launch="native">/; s/<section id="login"/<section hidden id="login"/' "$out/assets/index.html"
if [[ ${1:-} == -SmokeTest ]]; then
  export XDG_STATE_HOME="$out/state" XDG_CONFIG_HOME="$out/config"
  mkdir "$out/Library"
  timeout 90 "$host/bin/haenix-window" scripts/native.mjs "$out" "$out/Library"
else
  "$host/bin/haenix-window" scripts/native.mjs "$out"
fi
