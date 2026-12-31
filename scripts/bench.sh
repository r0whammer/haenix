#!/usr/bin/env bash
# Fixed, synthetic workload. No activation, real configuration or remote builder.
set -euo pipefail
cd "$(dirname "$0")/.."
umask 077
tmp=$(mktemp -d /tmp/haenix-bench.XXXXXXXX)
trap 'rm -rf "$tmp"' EXIT
git rev-parse HEAD
git diff --quiet HEAD -- src package.blood flake.nix flake.lock scripts/bench.sh tests/fixtures/combined.json ||
    { echo "Commit benchmark inputs first." >&2; exit 1; }
git archive HEAD src package.blood tests/fixtures/combined.json | tar xf - -C "$tmp"
cd "$tmp"
mkdir project
cp tests/fixtures/combined.json project/haenix.json
mkdir graph
{
    echo '{ imports = ['
    for i in {1..31}; do
        echo "./module$i.nix"
        {
            echo '{'
            for j in {1..100}; do echo "  option$j = $j;"; done
            echo '}'
        } >"graph/module$i.nix"
    done
    echo ']; }'
} >graph/flake.nix
echo "Linux $(uname -m), $(nproc) available CPUs"
for run in first repeat; do
    "$HAENIX_TIME" -f "$run build: %e seconds, %M KiB peak RSS" blood build -o haenix
done
for op in open plan; do
    "$HAENIX_TIME" -f "$op: %M KiB peak RSS" ./haenix "$op" "$tmp/project" >/dev/null
done
"$HAENIX_TIME" -f "sources: %M KiB peak RSS" ./haenix sources "$tmp/graph" |
    jq -e '(.limited | not) and (.files | length == 32) and all(.files[]; .status == "parsed")' >/dev/null
hyperfine --shell=none --warmup 3 --runs 25 --style none --export-json samples.json \
    -n startup './haenix --version' -n open "./haenix open $tmp/project" -n plan "./haenix plan $tmp/project" \
    -n sources "./haenix sources $tmp/graph"
jq -er '.results[] | .summary.time_wall_clock as $t |
    [.name, $t.count, ($t.median * 1000), ($t.stddev * 1000)] | @tsv' samples.json |
    awk '{ printf "%s (%d runs): median %.3f ms, stddev %.3f ms\n",$1,$2,$3,$4 }'
