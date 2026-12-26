#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
lab=$(mktemp -d)
trap 'rm -rf "$lab"' EXIT
cp -r package.blood src tests/fleet/inventory.json "$lab"
cp tests/fleet/main.blood "$lab/src/main.blood"
(
  cd "$lab"
  blood build -o controller
  ./controller plan >plan.json
)
driver=$(nix build --no-link --print-out-paths --impure --file tests/fleet/vm.nix \
  --argstr root "$PWD" --argstr plan "$lab/plan.json")
export FLEET_LAB="$lab" XDG_RUNTIME_DIR="$lab" QEMU_KERNEL_PARAMS=no_timer_check
export QEMU_OPTS="-display none -vnc none"
cd "$lab"
"$driver/bin/nixos-test-driver"
