#!/usr/bin/env bash
# Blood passes its disposable project. Standalone runs use the native fixture.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
projection=$(cat "$here/combined.nix")
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
project=$here/fixtures/combined
build=false
if [[ ${1:-} == --build ]]; then
  build=true
elif (( $# )); then
  project=$1
  grep -Fxq HAENIX_TEST_MARKER "$project/media-admin"
fi

# Only exit 1 means a clean scan. Never echo matching lines.
check_clean() {
  local status=0
  grep -raF -e HAENIX_TEST_MARKER -e media-admin -e mira-login -e owen-login -- "$@" >/dev/null || status=$?
  if (( status != 1 )); then
    echo "Combined credential boundary check failed." >&2
    exit 1
  fi
}

git init -q "$tmp/source"
mkdir -p "$tmp/source/machines/atlas"
cp "$project"/{flake.nix,flake.lock} "$tmp/source/"
cp "$project"/machines/atlas/{generated,local}.nix "$tmp/source/machines/atlas/"
check_clean "$tmp/source"/{flake.nix,flake.lock,machines}
git -C "$tmp/source" add .
git -C "$tmp/source" -c user.name=Test -c user.email=test@example.invalid \
  -c commit.gpgSign=false commit -qm atlas
git clone -q --no-local "$tmp/source" "$tmp/clone"
cd "$tmp/clone"
{
  nix flake archive --no-update-lock-file --json . >"$tmp/archive.json"
  source_path=$(nix eval --offline --impure --raw --expr \
    '(builtins.fromJSON (builtins.readFile ../archive.json)).path')
  [[ $source_path == /nix/store/*-source ]]
  drv=$(nix eval --offline --no-update-lock-file --raw .#nixosConfigurations.atlas --apply "$projection")
  [[ $drv == /nix/store/*-nixos-system-atlas-*.drv ]]
  if "$build"; then
    nix build --no-link --print-out-paths "$drv^out" >"$tmp/result"
    test -d "$(cat "$tmp/result")"
  fi
} >"$tmp/log" 2>&1
check_clean "$tmp/log" "$tmp/archive.json" "$source_path" "$drv"
test -z "$(git status --porcelain)"
echo "Combined homelab passed ($drv)."
if "$build"; then cat "$tmp/result"; fi
