#!/usr/bin/env bash
# Trusted Linux supervisor for Try Atlas. Never run a candidate build script
# against the caller's checkout, home, credentials, browser or Nix daemon.
set -euo pipefail
umask 077
[[ $# == 0 && $EUID != 0 && -x /usr/bin/bwrap ]] || {
    echo "Try Atlas requires an ordinary Ubuntu user and Bubblewrap." >&2
    exit 1
}
launcher=$(realpath -e -- "$0")
cd "$(dirname "$launcher")/.."
export GIT_NO_REPLACE_OBJECTS=1
revision=$(git rev-parse --verify 'HEAD^{commit}')
if ! git cat-file blob "$revision:scripts/preview.sh" | cmp -s - "$launcher"; then
    echo "The preview supervisor differs from the committed revision." >&2
    exit 1
fi
state=$(mktemp -d /tmp/haenix-preview.XXXXXXXX)
pid=
compositor=
cleanup() {
    trap '' HUP INT TERM
    if [[ -n $pid ]]; then
        kill -TERM "$pid" 2>/dev/null || true
        wait "$pid" 2>/dev/null || true
    fi
    if [[ -n $compositor ]]; then
        kill -TERM "$compositor" 2>/dev/null || true
        wait "$compositor" 2>/dev/null || true
    fi
    rm -rf -- "$state"
}
trap cleanup EXIT
trap 'exit 130' HUP INT TERM
mkdir "$state"/{tools,data,signal,display}
# Only these two reviewed blobs may be evaluated outside the namespaces.
# Recheck both when updating the locked toolchain.
git cat-file blob "$revision:flake.nix" >"$state/tools/flake.nix"
git cat-file blob "$revision:flake.lock" >"$state/tools/flake.lock"
(cd "$state/tools" && sha256sum --check --status <<'PINS'
9b5c9278840b04cccb562e7ab1e6c6054c4ccae9bef7f469999e333d13e9ef59  flake.nix
5040ce73fa5b6ed74ad91f7f1f8d5a4531c265871d22e8618f5122f79dcf5e51  flake.lock
PINS
) || { echo "Review the changed preview toolchain before running Atlas." >&2; exit 1; }
# Parallel sessions can contend for Nix's shared evaluation cache and
# print private host paths. Keep the launcher's output limited to status.
build_tool() {
    nix build --no-eval-cache --no-update-lock-file --no-link --print-out-paths \
        "path:$state/tools#$1" 2>/dev/null || {
        echo "Cannot build $1. Check Nix and the pinned inputs." >&2
        return 1
    }
}
tools=$(build_tool previewTools)
weston=$(build_tool previewDisplay)
nix-store --query --requisites "$tools" >"$state/closure"
git archive "$revision" package.blood src web scripts tests/preview-browser.mjs tests/fixtures/combined >"$state/source.tar"

sandbox=(/usr/bin/bwrap --unshare-all --die-with-parent --new-session --cap-drop ALL --clearenv
    --proc /proc --dev /dev --tmpfs /tmp --dir /home/atlas --dir /run/user --dir /work
    --setenv HOME /home/atlas --setenv USER atlas --setenv LANG C.UTF-8
    --setenv XDG_RUNTIME_DIR /run/user --setenv XDG_STATE_HOME /session
    --setenv HAENIX_DISPOSABLE_PREVIEW 1 --setenv HAENIX_BROWSER isolated
    --bind "$state/data" /session --ro-bind "$state/source.tar" /source.tar --chdir /work)
while IFS= read -r path; do
    [[ $path == /nix/store/* ]] || exit 1
    sandbox+=(--ro-bind "$path" "$path")
done <"$state/closure"
# Blood's official binary needs the Ubuntu loader and its runtime libraries.
for path in /lib64/ld-linux-x86-64.so.2 /lib/x86_64-linux-gnu/{libc,libm}.so.6 \
    /lib/x86_64-linux-gnu/libdl.so.2 /lib/x86_64-linux-gnu/libpthread.so.0; do
    sandbox+=(--ro-bind "$path" "$path")
done
shell=$(head -n1 "$tools")
sandbox+=(--symlink "${shell#\#!}" /bin/sh --symlink /bin/sh /bin/bash)
# Present a nested display. Never give candidate processes the user's
# desktop socket, X11 authority, browser profile or session bus.
if [[ ${HAENIX_BROWSER_SMOKE:-} == preview ]]; then
    backend=(--backend=headless --fake-seat)
    sandbox+=(--setenv HAENIX_BROWSER_SMOKE preview --ro-bind "$state/signal" /signal)
else
    display=${WAYLAND_DISPLAY:-wayland-0}
    [[ $display == /* ]] || display="${XDG_RUNTIME_DIR:-/run/user/$EUID}/$display"
    [[ -S $display ]] || { echo "Try Atlas requires a Wayland or WSLg session." >&2; exit 1; }
    backend=(--backend=wayland --display="$(realpath -e -- "$display")")
fi
env -i XDG_RUNTIME_DIR="$state/display" HOME="$state/display" LANG=C.UTF-8 \
    /usr/bin/setpriv --pdeathsig TERM "$weston/bin/weston" "${backend[@]}" \
    --no-config --shell=kiosk --socket=atlas --idle-time=0 --renderer=pixman \
    --width=1280 --height=800 </dev/null >/dev/null 2>&1 &
compositor=$!
for i in {1..100}; do
    [[ ! -S $state/display/atlas ]] || break
    kill -0 "$compositor" 2>/dev/null || break
    sleep 0.05
done
[[ -S $state/display/atlas ]] || { echo "Could not start the private display." >&2; exit 1; }
sandbox+=(--ro-bind "$state/display/atlas" /run/user/wayland-0
    --setenv WAYLAND_DISPLAY wayland-0 --setenv XDG_SESSION_TYPE wayland)
echo "Disposable Atlas at $revision. Guided edits only. Changes disappear on exit."
echo "Preparing Haenix in Ubuntu. Saved review project: $state/data/atlas"
# Only relay known status lines. Session credentials and child diagnostics
# must not enter terminal logs. Loss of the supervisor kills the private PID namespace.
"${sandbox[@]}" -- "$tools" -euc '
    umask 077
    chmod 700 /run/user
    tar xf /source.tar
    bash scripts/sample.sh /session/atlas
    exec bash scripts/browser.sh /session/atlas --guided-sample
' </dev/null > >(
    while IFS= read -r -n 128 line; do
        case "$line" in
            "Preview interaction passed."|"Haenix connected. Close the workspace tab to stop the server.") echo "$line" ;;
        esac
    done
) 2>/dev/null &
pid=$!
if ! wait "$pid"; then
    pid=
    echo "Isolated Atlas failed. Check the locked tools, user namespaces and graphical session." >&2
    exit 1
fi
pid=
