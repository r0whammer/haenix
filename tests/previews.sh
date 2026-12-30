#!/usr/bin/env bash
# Two real launchers, two scratch source trees and independent synthetic users.
set -euo pipefail
cd "$(dirname "$0")/.."
umask 077
tmp=$(mktemp -d)
export XDG_CONFIG_HOME="$tmp/config" XDG_STATE_HOME="$tmp/state" HAENIX_BROWSER_SMOKE=preview
mkdir -p "$XDG_CONFIG_HOME/haenix"
echo light > "$XDG_CONFIG_HOME/haenix/theme"
pids=()
dirs=()
cleanup() {
    for dir in "${dirs[@]}"; do
        [[ ! -d $dir/config/haenix ]] || touch "$dir/config/haenix/theme.release"
    done
    for pid in "${pids[@]}"; do
        kill -TERM "$pid" 2>/dev/null || true
        wait "$pid" || true
    done
    rm -rf -- "$tmp"
}
trap cleanup EXIT
cp -R tests/fixtures/combined "$tmp/expected"
printf '{}\n' >"$tmp/expected/machines/atlas/local.nix"
start=$SECONDS
for i in 0 1; do
    # review.sh creates a fresh build tree for each session.
    timeout --kill-after=5s 300s bash scripts/preview.sh >"$tmp/$i.log" 2>&1 &
    pids+=("$!")
done
for i in 0 1; do
    until grep -Fqx 'Preview interaction passed.' "$tmp/$i.log"; do
        if ! kill -0 "${pids[i]}" 2>/dev/null || (( SECONDS-start > 300 )); then
            echo "Preview $i did not reach its first interaction." >&2
            exit 1
        fi
        sleep 0.25
    done
    root=$(sed -n 's|^Preparing Haenix in Ubuntu. Saved review project: \(/tmp/haenix-preview\.[a-zA-Z0-9]*\)/haenix/manual-review/atlas$|\1|p' "$tmp/$i.log")
    [[ -n $root && -O $root && ! -L $root ]]
    dirs+=("$root")
    diff -qr "$tmp/expected" "$root/haenix/manual-review/atlas"
    [[ $(cat "$root/config/haenix/theme") == dark ]]
done
[[ ${dirs[0]} != "${dirs[1]}" ]]
echo "Both previews interactive after $((SECONDS-start))s."
for dir in "${dirs[@]}"; do touch "$dir/config/haenix/theme.release"; done
for pid in "${pids[@]}"; do wait "$pid"; done
pids=()
[[ ! -e ${dirs[0]} && ! -e ${dirs[1]} ]]
[[ $(cat "$XDG_CONFIG_HOME/haenix/theme") == light && ! -e $XDG_STATE_HOME ]]
echo "Independent preview state, preferences and cleanup passed."
