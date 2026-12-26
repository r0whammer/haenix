#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
case "${1:-}" in
  --approve-local|--approve-ssh) mode=$1 ;;
  *) echo "Choose --approve-local or --approve-ssh for the disposable VM test." >&2; exit 2 ;;
esac
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
lab=tests/vm-activation
mkdir "$tmp/candidate"
cp "$lab"/{flake,hardware}.nix flake.lock "$tmp/candidate/"
cp -r src package.blood "$tmp/"
# Build only the guest output. No profile or host activation.
nix build --no-link --no-update-lock-file "$tmp/candidate#nixosConfigurations.lab.config.system.build.toplevel"
(
  cd "$tmp"
  cp "$OLDPWD/$lab/prepare.blood" src/main.blood
  blood build -o prepare
  cp "$OLDPWD/$lab/guest.blood" src/main.blood
  blood build -o guest
  ./prepare "$PWD/candidate" "$(date +%s)" "$mode" >permit.json
)
nix build --no-link -L --impure --expr '
  { root, tmp }:
  let
    guest = builtins.getFlake (tmp + "/candidate");
  in import (root + "/tests/vm-activation/default.nix") {
    pkgs = guest.inputs.nixpkgs.legacyPackages.x86_64-linux;
    candidate = guest.nixosConfigurations.lab.config.system.build.toplevel;
    permitFile = tmp + "/permit.json";
    executable = tmp + "/guest";
  }' --argstr root "$PWD" --argstr tmp "$tmp"
