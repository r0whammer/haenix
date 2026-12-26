#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
lab=$(mktemp -d /tmp/haenix-backup.XXXXXXXX)
trap 'rm -rf -- "$lab"' EXIT
cp -r package.blood src tests/backup/lab.sh "$lab"
cp tests/backup/main.blood "$lab/src/main.blood"
(cd "$lab" && blood build -o controller)
tools=$(nix build --no-link --print-out-paths --impure --file tests/backup/eval.nix --argstr root "$PWD")
cd "$lab"
env -i HOME="$lab" PATH="$(cat "$tools/path"):$PATH" LC_ALL=C \
  PARENT_NET="$(readlink /proc/self/ns/net)" unshare -Un --map-current-user --keep-caps \
  bash -ec 'ip link set lo up; exec bash lab.sh "$1"' bash "$tools"
