#!/usr/bin/env bash
# Copy only the saved configuration library into a new private directory.
set -euo pipefail
umask 077
project=${1:?Supply a new Atlas directory}
mkdir -- "$project"
cp "$(dirname "$0")/../tests/fixtures/library/haenix.nix" "$project/"
