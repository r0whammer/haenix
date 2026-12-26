#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
out=$(mktemp -d)
trap 'rm -rf "$out"' EXIT
cp -r package.blood src "$out/"
cp tests/vm-services/main.blood "$out/src/guest.blood"
(cd "$out" && blood build haenix.editor.main -o "$out/generate")
"$out/generate" > "$out/service.nix"
export SERVICE_MODULE="$out/service.nix"
driver=$(nix build --impure --no-link --print-out-paths --expr '
  import ./tests/vm-services {
    pkgs = (builtins.getFlake (toString ./.)).inputs.nixpkgs.legacyPackages.x86_64-linux;
    module = import (builtins.getEnv "SERVICE_MODULE");
  }')
export XDG_RUNTIME_DIR="$out" QEMU_KERNEL_PARAMS=no_timer_check QEMU_OPTS="-display none -vnc none"
(cd "$out" && "$driver/bin/nixos-test-driver")
