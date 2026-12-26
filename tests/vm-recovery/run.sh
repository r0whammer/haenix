#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
case "${1:-}" in
  "") export QEMU_KERNEL_PARAMS=no_timer_check ;;
  # Under TCG the serial test device can appear after systemd's default deadline.
  --slow-tcg) export QEMU_KERNEL_PARAMS="no_timer_check systemd.default_device_timeout_sec=600s" ;;
  *) echo "Usage: bash tests/vm-recovery/run.sh [--slow-tcg]" >&2; exit 2 ;;
esac
out=$(mktemp -d)
trap 'rm -rf "$out"' EXIT
mkdir "$out/run"
cp -r src package.blood "$out/"
cp tests/vm-recovery/main.blood "$out/src/main.blood"
export HEALTH_CHECKER="$out/checker"
(cd "$out" && blood build haenix.recovery.main -o "$HEALTH_CHECKER")
driver=$(nix build --impure --no-link --print-out-paths --expr '
  import ./tests/vm-health {
    pkgs = (builtins.getFlake (toString ./.)).inputs.nixpkgs.legacyPackages.x86_64-linux;
  }')
export XDG_RUNTIME_DIR="$out" QEMU_OPTS="-display none -vnc none"
(cd "$out/run" && "$driver/bin/nixos-test-driver")
