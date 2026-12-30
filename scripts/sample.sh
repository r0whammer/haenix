#!/usr/bin/env bash
# Only seed a new private directory. The reference fixture has a London override.
set -euo pipefail
umask 077
project=${1:?Supply a new Atlas directory}
fixture=$(dirname "$0")/../tests/fixtures/combined
mkdir -- "$project"
mkdir -p -- "$project/machines/atlas"
cp "$fixture"/{flake.nix,flake.lock} "$project/"
cp "$fixture/machines/atlas/generated.nix" "$project/machines/atlas/"
printf '{}\n' >"$project/machines/atlas/local.nix"
