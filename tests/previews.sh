#!/usr/bin/env bash
# Exercise two actual, independent Try Atlas sessions, then reopen from scratch.
set -euo pipefail
cd "$(dirname "$0")/.."
umask 077
tmp=$(mktemp -d)
export XDG_CONFIG_HOME="$tmp/config" XDG_STATE_HOME="$tmp/state" HAENIX_BROWSER_SMOKE=preview
export HAENIX_TEST_PRIVATE=caller-only
mkdir -p "$XDG_CONFIG_HOME/haenix" "$tmp/expected"
echo light > "$XDG_CONFIG_HOME/haenix/theme"
pids=()
dirs=()
children=()
cleanup() {
    for pid in "${pids[@]}"; do
        kill -TERM "$pid" 2>/dev/null || true
        wait "$pid" || true
    done
    rm -rf -- "$tmp"
}
trap cleanup EXIT
revision=$(git rev-parse HEAD)
git archive "$revision:tests/fixtures/combined" | tar xf - -C "$tmp/expected"
mkdir "$tmp/expected/.haenix"
printf '{}\n' >"$tmp/expected/machines/atlas/local.nix"
sed -i 's|mkDefault "UTC"|mkDefault "Europe/Berlin"|' "$tmp/expected/machines/atlas/generated.nix"

launch() {
    bash scripts/preview.sh >"$tmp/$1.log" 2>&1 &
    pids[$1]=$!
}
check_session() {
    local i=$1 root log=$tmp/$1.log start=$SECONDS
    until grep -Fqx 'Preview interaction passed.' "$log"; do
        if ! kill -0 "${pids[i]}" 2>/dev/null || (( SECONDS-start > 300 )); then
            echo "Preview $i did not complete the guided exercise." >&2
            exit 1
        fi
        sleep 0.25
    done
    grep -Fqx "Disposable Atlas at $revision. Guided edits only. Changes disappear on exit." "$log"
    if grep -Eq 'https?://|[a-f0-9]{64}' "$log"; then exit 1; fi
    root=$(sed -n 's|^Preparing Haenix in Ubuntu. Saved review project: \(/tmp/haenix-preview\.[a-zA-Z0-9]*\)/data/atlas$|\1|p' "$log")
    [[ -n $root && -O $root && ! -L $root && -d $root/signal ]]
    dirs[i]=$root
    diff -qr --no-dereference "$tmp/expected" "$root/data/atlas"
    [[ $(cat "$root/data/config/haenix/theme") == dark ]]
    children[i]=$(pgrep -P "${pids[i]}" -x bwrap)
    [[ ${children[i]} =~ ^[0-9]+$ ]]
}
close_session() {
    touch "${dirs[$1]}/signal/release"
    wait "${pids[$1]}"
    unset "pids[$1]"
    [[ ! -e ${dirs[$1]} ]] && ! kill -0 "${children[$1]}" 2>/dev/null || exit 1
}

launch 0
launch 1
check_session 0
check_session 1
[[ ${dirs[0]} != "${dirs[1]}" ]]
close_session 0
[[ -d ${dirs[1]} ]]
kill -TERM "${pids[1]}"
status=0
wait "${pids[1]}" || status=$?
unset 'pids[1]'
[[ $status == 130 && ! -e ${dirs[1]} ]]
if kill -0 "${children[1]}" 2>/dev/null; then exit 1; fi
echo "Both previews reviewed, discarded and saved. Close and interruption cleanup passed."
launch 2
check_session 2
close_session 2
[[ $(cat "$XDG_CONFIG_HOME/haenix/theme") == light && ! -e $XDG_STATE_HOME ]]
echo "Fresh UTC sample, independent preferences and restricted grants passed."
