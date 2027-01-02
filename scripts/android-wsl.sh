#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

# Linked Windows worktrees have a Windows-only .git pointer. Load the
# locked tools separately and build the assets from the current checkout.
tools=$(mktemp -d)
trap 'rm -rf -- "$tools"' EXIT
cp flake.nix flake.lock "$tools"
nix develop --no-update-lock-file "path:$tools" -c bash scripts/android-assets.sh "$1"
