#!/usr/bin/env bash
# Called on the disposable atlas project created by the Blood integration test.
set -euo pipefail
projection=$(cat "$(dirname "$0")/combined.nix")
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
git init -q "$tmp/source"
mkdir -p "$tmp/source/machines/atlas"
cp "$1"/{flake.nix,flake.lock} "$tmp/source/"
cp "$1"/machines/atlas/{generated,local}.nix "$tmp/source/machines/atlas/"
git -C "$tmp/source" add .
git -C "$tmp/source" -c user.name=Test -c user.email=test@example.invalid \
  -c commit.gpgSign=false commit -qm atlas
nix flake archive --no-update-lock-file --json "$tmp/source" >/dev/null
git clone -q --no-local "$tmp/source" "$tmp/clone"
cd "$tmp/clone"
drv=$(nix eval --offline --no-update-lock-file --raw .#nixosConfigurations.atlas --apply "$projection")
[[ $drv == /nix/store/*-nixos-system-atlas-*.drv ]]
test -z "$(git status --porcelain)"
echo "Combined homelab passed ($drv)."
