#!/usr/bin/env bash
# Keep simultaneous acceptance sessions out of the persistent manual review project.
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."
state=$(mktemp -d /tmp/haenix-preview.XXXXXXXX)
trap 'rm -rf "$state"' EXIT
echo "Disposable Atlas session. Changes disappear when the launcher exits."
HAENIX_DISPOSABLE_PREVIEW=1 XDG_STATE_HOME="$state" bash scripts/review.sh browser
