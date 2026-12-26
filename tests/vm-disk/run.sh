#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
mkdir "$work/src"
cp tests/vm-disk/package.blood "$work/"
cp src/{hardware,disk_approval}.blood tests/vm-disk/main.blood "$work/src/"
(cd "$work" && blood build -o gate)
nix build --impure -f tests/vm-disk/lab.nix --argstr gate "$work/gate" -o "$work/vm"

cd "$work"
serial=hx-$(od -An -N8 -tx1 /dev/urandom | tr -d ' ')
truncate -s 256M fresh.raw
boot() {
  local expected=$1 identity=$2
  shift 2
  local args=()
  if (( $# )); then
    args=(-kernel vm/kernel -initrd vm/initrd -append "console=ttyS0 noapic quiet panic=1 mode=$1 approval=$2")
  fi
  timeout 360 vm/qemu -nodefaults -no-user-config -no-reboot -accel tcg -cpu max -m 1G \
    -display none -serial stdio -nic none -monitor none \
    -drive file=fresh.raw,format=raw,if=none,id=lab \
    -device "virtio-blk-pci,drive=lab,serial=$identity" "${args[@]}" >boot.log 2>&1 ||
    { cat boot.log; exit 1; }
  tr -d '\r' <boot.log >result
  grep -Ex "$expected" result || { cat result; exit 1; }
}

boot 'REVIEW=[a-f0-9]{64}' "$serial" review none
approval="ERASE-VM-$(sed -n 's/^REVIEW=//p' result)"
before=$(sha256sum fresh.raw)
boot DISK-CHANGED hx-0000000000000000 install "$approval"
test "$(sha256sum fresh.raw)" = "$before"
boot INSTALLED-OK "$serial" install "$approval"
boot BOOT-OK "$serial"
boot REPAIRED-OK "$serial" rescue "REPAIR-$serial"
boot RECOVERED-BOOT-OK "$serial"
