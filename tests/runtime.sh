#!/usr/bin/env bash
# Optional offline evaluator and parser comparisons for a trusted checkout.
set -euo pipefail
cd "$(dirname "$0")/.."
umask 077
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
lix=$(nix build --no-update-lock-file --no-link --print-out-paths '.#lix^out')
blood build -o "$tmp/haenix"
probe() {
    "$tmp/haenix" runtime "$1" |
        jq -e --arg name "$1" '.backend == $name and .offline_json_eval and (.version | length > 0)' >/dev/null
}
probe nix
PATH="$lix/bin:$PATH" probe lix
if PATH="$lix/bin:$PATH" "$tmp/haenix" runtime nix >"$tmp/mismatch" 2>/dev/null; then exit 1; fi
test ! -s "$tmp/mismatch"
git ls-files -z -- '*.nix' >"$tmp/files"
count=0
while IFS= read -r -d '' file; do
    nix-instantiate --parse "./$file" >/dev/null
    "$lix/bin/nix-instantiate" --parse "./$file" >/dev/null
    if ! "$tmp/haenix" sources "$PWD/$file" | jq -e '.files[0].status == "parsed"' >/dev/null; then
        echo "Blood reader did not accept $file" >&2
        exit 1
    fi
    count=$((count + 1))
done <"$tmp/files"
(( count > 0 ))
for invalid in '{ x = ; }' '[ 1 2' 'let x = 1; in' '"unterminated'; do
    printf '%s\n' "$invalid" >"$tmp/invalid.nix"
    for parser in nix-instantiate "$lix/bin/nix-instantiate"; do
        if "$parser" --parse "$tmp/invalid.nix" >/dev/null 2>&1; then exit 1; fi
    done
    "$tmp/haenix" sources "$tmp/invalid.nix" | jq -e '.files[0].status == "unparsed"' >/dev/null
done
echo "Blood, Nix and Lix accepted $count tracked files and rejected four malformed inputs."
