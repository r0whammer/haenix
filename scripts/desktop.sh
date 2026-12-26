#!/usr/bin/env bash
set -euo pipefail
root=$(realpath -e -- "${1:?Supply a project directory}")
shift
cd "$(dirname "$0")/.."
out=$(mktemp -d)
trap 'rm -rf -- "$out"' EXIT
dialogs=$(nix build --no-link --print-out-paths .#desktopDialogs)
blood build haenix.desktop.main -o "$out/haenix-desktop"
PATH="$dialogs/bin:$PATH" "$out/haenix-desktop" "$root" "$@"
