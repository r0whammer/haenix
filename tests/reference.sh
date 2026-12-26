#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/fixtures/homelab"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

git init -q "$tmp/source"
cp -R flake.nix flake.lock machines "$tmp/source/"
git -C "$tmp/source" add .
git -C "$tmp/source" -c user.name=Test -c user.email=test@example.invalid \
  -c commit.gpgSign=false commit -qm fixture
# Prime only the fixture and its pinned input, outside the developer's tree.
nix flake archive --no-update-lock-file --json "$tmp/source" >/dev/null
git clone -q --no-local "$tmp/source" "$tmp/clone"
cd "$tmp/clone"

evaluate() {
  nix eval --offline --no-update-lock-file --raw ".#nixosConfigurations.homelab.config.$1"
}

test "$(evaluate networking.hostName)" = homelab
test "$(evaluate time.timeZone)" = America/New_York
drv=$(evaluate system.build.toplevel.drvPath)
[[ $drv == /nix/store/*-nixos-system-homelab-*.drv ]]
test -z "$(git status --porcelain)"

# Remove only the override in this disposable clone.
printf '{}\n' > machines/homelab/local.nix
test "$(evaluate time.timeZone)" = UTC
test "$(git diff --name-only)" = machines/homelab/local.nix
echo "Reference flake passed ($drv)."
