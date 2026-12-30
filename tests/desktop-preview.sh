#!/usr/bin/env bash
# Graphical Ubuntu, with Git and the locked shell available. Exercise committed HEAD.
set -euo pipefail
cd "$(dirname "$0")/.."
umask 077
root=$(mktemp -d /tmp/haenix-gtk-test.XXXXXXXX)
export TMPDIR="$root/run" XDG_STATE_HOME="$root/state" XDG_CONFIG_HOME="$root/config"
export HAENIX_BROWSER_SMOKE=desktop-preview
sample=$XDG_STATE_HOME/haenix/manual-review/atlas
mkdir -p "$sample" "$TMPDIR" "$XDG_CONFIG_HOME/haenix"
echo persistent >"$sample/flake.nix"
echo light >"$XDG_CONFIG_HOME/haenix/theme"
pids=()
cleanup() {
    for pid in "${pids[@]}"; do
        kill -TERM "$pid" 2>/dev/null || true
        wait "$pid" 2>/dev/null || true
    done
    rm -rf -- "$root"
}
trap cleanup EXIT
trap 'exit 130' HUP INT TERM

revision=$(git rev-parse HEAD)
mkdir "$root/scripts"
cp scripts/preview-desktop.sh "$root/scripts/"
echo '# Uncommitted change' >>"$root/scripts/preview-desktop.sh"
if GIT_DIR=$(git rev-parse --absolute-git-dir) GIT_WORK_TREE="$root" \
    bash "$root/scripts/preview-desktop.sh" >"$root/dirty.log" 2>&1; then exit 1; fi
grep -q 'launcher differs from the committed revision' "$root/dirty.log"
start=$SECONDS
themes=(dark light)
for i in 0 1; do
    HAENIX_TEST_THEME=${themes[i]} bash scripts/preview-desktop.sh >"$root/$i.log" 2>&1 &
    pids+=("$!")
done
for i in 0 1; do
    pid=${pids[i]}
    until grep -q '^GTK 4 / WebKitGTK 6.0 ready after ' "$root/$i.log"; do
        if ! kill -0 "$pid" 2>/dev/null || (( SECONDS-start > 300 )); then
            echo "Desktop $i did not complete the Atlas exercise." >&2
            exit 1
        fi
        sleep 0.25
    done
    grep -Fqx "Disposable Atlas desktop at $revision. Guided plans only." "$root/$i.log"
    ! grep -Eq 'https?://|[a-f0-9]{64}' "$root/$i.log" || exit 1
    for dir in "$TMPDIR"/haenix-desktop.*; do
        if [[ $(cat "$dir/owner") == "$pid" ]]; then dirs[i]=$dir; fi
    done
    dir=${dirs[i]}
    if (( i == 0 )); then
        cp -R "$dir/source/tests/fixtures/combined" "$root/expected"
        printf '{}\n' >"$root/expected/machines/atlas/local.nix"
    fi
    diff -qr "$root/expected" "$dir/atlas"
    groups[i]=$(ps -o pid=,pgid= --ppid "$pid" | awk '$1 == $2 { print $1 }')
    [[ ${groups[i]} =~ ^[0-9]+$ ]]
    pgrep -g "${groups[i]}" -x server >/dev/null
done
[[ ${dirs[0]} != "${dirs[1]}" && ${groups[0]} != "${groups[1]}" ]]
for i in 0 1; do
    [[ $(cat "${dirs[i]}/config/haenix/theme") == "${themes[i]}" ]]
done
echo "Both GTK windows reviewed and discarded the Berlin draft after $((SECONDS-start))s."
touch "${dirs[0]}/config/haenix/theme.release"
wait "${pids[0]}"
unset 'pids[0]'
[[ ! -e ${dirs[0]} && -d ${dirs[1]} ]]
start=$SECONDS
kill -TERM "${pids[1]}"
status=0
wait "${pids[1]}" || status=$?
pids=()
[[ $status == 130 && $((SECONDS-start)) -le 6 && ! -e ${dirs[1]} ]]
for group in "${groups[@]}"; do
    if pgrep -g "$group" -x 'server|gjs' >/dev/null; then exit 1; fi
done

status=0
GDK_BACKEND=invalid timeout -k 8s 180s bash scripts/preview-desktop.sh >"$root/fail.log" 2>&1 || status=$?
[[ $status == 1 ]] && grep -q '^Atlas desktop launch failed' "$root/fail.log" || exit 1
grep -Fqx 'Atlas server started. Opening GTK.' "$root/fail.log"
# The listening socket belongs to the native process, even if its tree was removed.
if pgrep -f "^$TMPDIR/haenix-desktop\.[[:alnum:]]+/haenix-browser\.[[:alnum:]]+/server " >/dev/null; then exit 1; fi
if compgen -G "$TMPDIR/haenix-desktop.*" >/dev/null; then exit 1; fi
[[ $(cat "$sample/flake.nix") == persistent && $(cat "$XDG_CONFIG_HOME/haenix/theme") == light ]]
# Model the unlocked directory left after a supervisor is forcibly lost.
mkdir "$TMPDIR/haenix-desktop.abandoned"
touch "$TMPDIR/haenix-desktop.abandoned/owner"
if bash scripts/preview-desktop.sh >"$root/refused.log" 2>&1; then exit 1; fi
grep -q 'Discard the review guest' "$root/refused.log"
test -f "$TMPDIR/haenix-desktop.abandoned/owner"
mv "$TMPDIR/haenix-desktop.abandoned/owner" "$TMPDIR/haenix-desktop.abandoned/.remnant"
if bash scripts/preview-desktop.sh >"$root/partial.log" 2>&1; then exit 1; fi
grep -q 'Discard the review guest' "$root/partial.log"
test -f "$TMPDIR/haenix-desktop.abandoned/.remnant"
echo "Independent GTK sessions, normal exit, cancellation, failed launch and leftover detection passed."
