#!/usr/bin/env bash
# Aggregate only. This report measures existing debt separately from CI gates.
set -euo pipefail
cd "$(dirname "$0")/.."
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
mapfile -d '' -t shell < <(git ls-files -z '*.sh')
mapfile -d '' -t nix < <(git ls-files -z '*.nix')
mapfile -d '' -t js < <(git ls-files -z '*.mjs' '*.js')
report() {
    local status=0
    "$@" > "$tmp/report" 2>"$tmp/error" || status=$?
    (( status <= 1 )) || { echo "$1 failed ($status)" >&2; exit 1; }
}
report shellcheck --shell=bash --severity=warning -f json "${shell[@]}"
jq -er '"ShellCheck warnings or errors: \(length)"' "$tmp/report"
report statix check -o json .
jq -sr '"Statix findings: \([.[].report[]] | length)"' "$tmp/report"
report deadnix -o json "${nix[@]}"
jq -sr '"Deadnix findings: \([.[].results[]] | length)"' "$tmp/report"
report nixfmt --check "${nix[@]}"
awk '/: not formatted$/ {n++} END {print "Nix files needing formatting:",n+0}' "$tmp/error" "$tmp/report"
report biome lint --reporter=json --max-diagnostics=none "${js[@]}"
jq -er '.summary | "Biome errors: \(.errors), warnings: \(.warnings), info: \(.infos)"' "$tmp/report"
zizmor --offline --no-exit-codes --format json .github/workflows > "$tmp/report"
jq -er '"Offline workflow findings: \(length)"' "$tmp/report"
