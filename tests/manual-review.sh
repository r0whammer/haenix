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
diff -qr tests/fixtures/library "$root/library"
echo '# user-owned file' >"$root/library/extra.nix"
bash scripts/review.sh browser
cmp tests/fixtures/library/haenix.nix "$root/library/haenix.nix"
grep -Fxq '# user-owned file' "$root/library/extra.nix"
for host in desktop browser; do
  bash scripts/review.sh "$host" empty
  test -z "$(ls -A "$root/empty")"
done
echo "Review sample, reopen and empty folder passed."
