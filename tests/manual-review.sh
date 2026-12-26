#!/usr/bin/env bash
# Run in a graphical Ubuntu session. Use private state, never a person's review project.
set -euo pipefail
cd "$(dirname "$0")/.."
umask 077
state=$(mktemp -d /tmp/haenix-review-test.XXXXXXXX)
trap 'rm -rf -- "$state"' EXIT
export XDG_STATE_HOME="$state" HAENIX_BROWSER_SMOKE=1
root="$state/haenix/manual-review"
bash scripts/review.sh desktop
test -s "$root/atlas/.haenix/ownership.json"
cmp tests/fixtures/combined.json "$root/atlas/haenix.json"
cp tests/fixtures/combined/machines/atlas/local.nix "$root/atlas/machines/atlas/local.nix"
bash scripts/review.sh browser
cmp tests/fixtures/combined/machines/atlas/local.nix "$root/atlas/machines/atlas/local.nix"
for host in desktop browser; do
  bash scripts/review.sh "$host" setup
  test -z "$(ls -A "$root/setup")"
done
echo "Review sample, reopen and setup passed."
