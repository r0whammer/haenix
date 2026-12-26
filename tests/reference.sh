#!/usr/bin/env bash
set -euo pipefail
case $# in
  0)
    cd "$(dirname "$0")/fixtures/homelab"
    machine=homelab
    zone=America/New_York
    default=UTC
    ;;
  1)
    # Disposable project produced by the Blood integration test.
    cd "$1"
    machine=edge-7
    zone=Europe/London
    default=Europe/Paris
    ;;
  *) exit 2 ;;
esac
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

git init -q "$tmp/source"
# The standalone project must work with only native Nix sources and the pin.
mkdir -p "$tmp/source/machines/$machine"
cp flake.nix flake.lock "$tmp/source/"
cp "machines/$machine/"{generated,local}.nix "$tmp/source/machines/$machine/"
git -C "$tmp/source" add .
git -C "$tmp/source" -c user.name=Test -c user.email=test@example.invalid \
  -c commit.gpgSign=false commit -qm fixture
# Prime only the fixture and its pinned input, outside the developer's tree.
nix flake archive --no-update-lock-file --json "$tmp/source" >/dev/null
git clone -q --no-local "$tmp/source" "$tmp/clone"
cd "$tmp/clone"

evaluate() {
  nix eval --offline --no-update-lock-file --raw ".#nixosConfigurations.$machine.config.$1"
}

test "$(evaluate networking.hostName)" = "$machine"
test "$(evaluate time.timeZone)" = "$zone"
drv=$(evaluate system.build.toplevel.drvPath)
[[ $drv == /nix/store/*-nixos-system-"$machine"-*.drv ]]
test -z "$(git status --porcelain)"

# Remove only the override in this disposable clone.
printf '{}\n' > "machines/$machine/local.nix"
test "$(evaluate time.timeZone)" = "$default"
test "$(git diff --name-only)" = "machines/$machine/local.nix"
echo "Portable flake passed ($drv)."
