#!/usr/bin/env bash
# Fixed, synthetic workload. No activation, real configuration or remote builder.
set -euo pipefail
cd "$(dirname "$0")/.."
umask 077
tmp=$(mktemp -d /tmp/haenix-bench.XXXXXXXX)
trap 'rm -rf "$tmp"' EXIT
git rev-parse HEAD
git diff --quiet HEAD -- src package.blood flake.nix flake.lock scripts/bench.sh tests/fixtures/combined ||
    { echo "Commit benchmark inputs first." >&2; exit 1; }
git archive HEAD src package.blood tests/fixtures/combined | tar xf - -C "$tmp"
cd "$tmp"
project="$tmp/tests/fixtures/combined"
echo "Linux $(uname -m), $(nproc) available CPUs"
for run in first repeat; do
    "$HAENIX_TIME" -f "$run build: %e seconds, %M KiB peak RSS" blood build -o haenix
done
for op in open plan; do
    "$HAENIX_TIME" -f "$op: %M KiB peak RSS" ./haenix "$op" "$project" >/dev/null
done
hyperfine --shell=none --warmup 3 --runs 25 --style none --export-json samples.json \
    -n startup './haenix --version' -n open "./haenix open $project" -n plan "./haenix plan $project"
jq -er '.results[] | .summary.time_wall_clock as $t |
    [.name, $t.count, ($t.median * 1000), ($t.stddev * 1000)] | @tsv' samples.json |
    awk '{ printf "%s (%d runs): median %.3f ms, stddev %.3f ms\n",$1,$2,$3,$4 }'
