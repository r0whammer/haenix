#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
out=$(mktemp -d)
trap 'rm -rf "$out"' EXIT
mkdir "$out/src" "$out/run"
cp tests/vm-health/package.blood "$out/"
cp tests/vm-health/main.blood src/health.blood "$out/src/"
export HEALTH_CHECKER="$out/checker"
(cd "$out" && blood build -o "$HEALTH_CHECKER")

# Use the locked root input and run the driver directly to allow TCG without KVM.
driver=$(nix build --impure --no-link --print-out-paths --expr '
  import ./tests/vm-health {
    pkgs = (builtins.getFlake (toString ./.)).inputs.nixpkgs.legacyPackages.x86_64-linux;
  }')
# Keep machine state private and avoid the emulated IO-APIC timer panic on WSL.
export XDG_RUNTIME_DIR="$out" QEMU_KERNEL_PARAMS=no_timer_check QEMU_OPTS="-display none -vnc none"
(cd "$out/run" && "$driver/bin/nixos-test-driver")
