#!/usr/bin/env bash
# Stage just the application sources on Linux. Keep review data outside the flake.
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."
case ${1:-} in desktop|browser) ;; *) echo "Usage: bash scripts/review.sh desktop|browser [setup]" >&2; exit 2 ;; esac
[[ $# == 1 || ( $# == 2 && $2 == setup ) ]] || exit 2
state=${XDG_STATE_HOME:-$HOME/.local/state}/haenix/manual-review
mkdir -p "$state"
[[ -d $state && ! -L $state && -O $state ]] || exit 1
state=$(realpath -e "$state")
project="$state/${2:-atlas}"
work=$(mktemp -d /tmp/haenix-review.XXXXXXXX)
trap 'rm -rf -- "$work"' EXIT
echo "Preparing Haenix in Ubuntu. Saved review project: $project"
cp -R flake.nix flake.lock package.blood nix src scripts web "$work/"
cp tests/fixtures/combined.json "$work/"
cp scripts/sample.blood "$work/src/"
cd "$work"
# Do not initialize over an existing project, even after a failed start.
if [[ ! -e $project && ! -L $project ]]; then
  if [[ $# == 1 ]]; then
    nix develop -c blood build haenix.sample.main -o "$work/seed"
    mkdir "$project"
    "$work/seed" "$project"
  else
    mkdir "$project"
  fi
fi
[[ -d $project && ! -L $project && -O $project ]] || exit 1
echo "Starting $1. You can review and save settings and custom Nix. No activation access."
nix develop -c bash "scripts/$1.sh" "$project" --allow-plan --allow-write --allow-options
