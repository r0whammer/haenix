#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
lab=$(mktemp -d)
trap 'rm -rf "$lab"' EXIT
cp -r package.blood src tests/fleet/{inventory.json,lab.sh} "$lab"
cp tests/fleet/main.blood "$lab/src/main.blood"
(
  cd "$lab"
  blood build -o controller
  ./controller plan >plan.json
)
tools=$(nix build --no-link --print-out-paths --impure --file tests/fleet/eval.nix \
  --argstr root "$PWD" --argstr plan "$lab/plan.json")
cd "$lab"
FLEET_PARENT_NET=$(readlink /proc/self/ns/net)
export FLEET_PARENT_NET
unshare -Un --map-current-user --keep-caps bash -ec '
  ip link set lo up
  exec bash lab.sh "$1"
' bash "$tools"
