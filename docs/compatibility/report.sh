#!/usr/bin/env bash
# Run in the locked development shell. No project or machine input.
set -euo pipefail
cd "$(dirname "$0")/../.."
dir=docs/compatibility
out=$(mktemp -d)
trap 'rm -rf -- "$out"' EXIT
bash scripts/catalog.sh "$out"
jq -nc --slurpfile paths "$dir/paths.json" -f "$dir/inventory.jq" "$out/options.jsonl" >"$out/rows"
case "${1:-summary}" in
  paths) cat "$out/rows" ;;
  summary|check)
    jq -s --slurpfile lock flake.lock --arg sha256 "$(sha256sum <"$out/rows" | cut -d' ' -f1)" '
      {nixpkgs: $lock[0].nodes.nixpkgs.locked.rev,
       homeManager: $lock[0].nodes["home-manager"].locked.rev,
       sha256: $sha256,
       systems: (group_by(.system) | map({
         system: .[0].system,
         total: length,
         byStatus: (group_by(.status) | map({key: .[0].status, value: length}) | from_entries)
       }))}' "$out/rows" >"$out/summary"
    if [[ ${1:-summary} == check ]]; then
      diff -u "$dir/baseline.json" "$out/summary"
    else
      cat "$out/summary"
    fi ;;
  *) echo 'Expected summary, paths or check.' >&2; exit 2 ;;
esac
