#!/usr/bin/env bash
# List every option, package and library function of the locked inputs in DIR.
# Evaluation takes about half a minute, so the result is kept until they change.
set -euo pipefail
umask 077
out=$(realpath -m -- "${1:?Supply a directory}")
cd "$(dirname "$0")/.."
key=$(cat flake.lock flake.nix nix/options.nix scripts/catalog.sh | sha256sum | cut -c1-16)
cache=${XDG_CACHE_HOME:-$HOME/.cache}/haenix/catalog-$key
if [[ ! -s $cache/names.tsv || ! -s $cache/options.jsonl || ! -s $cache/CATALOG-NOTICES.txt ]]; then
  mkdir -p "${cache%/*}"
  work=$(mktemp -d "$cache.XXXXXXXX")
  trap 'rm -rf -- "$work"' EXIT
  parts=(nixos home packages names source notices)
  pids=()
  for part in "${parts[@]}"; do
    nix eval --raw ".#catalog.$part" >"$work/$part" 2>"$work/$part.log" &
    pids+=($!)
  done
  for i in "${!pids[@]}"; do
    wait "${pids[$i]}" || { cat "$work/${parts[$i]}.log" >&2; exit 1; }
  done
  # Most packages describe themselves on one line, so evaluation is not needed.
  # Plain descriptions come first. awk joins them with the list of names.
  (cd "$(cat "$work/source")/pkgs/by-name" && grep -rEom1 --include=package.nix '^ +description = "[^"$\\]+"' .) |
    sed -E 's#^\./[^/]+/([^/]+)/package.nix: +description = "(.*)"$#pkgs.\1\t\2#' >"$work/described"
  awk -F '\t' 'NR == FNR { text[$1] = $2; next } $2 == "" && ($1 in text) { print $1 "\t" text[$1]; next } { print }' \
    "$work/described" "$work/packages" >"$work/names.tsv"
  cat "$work/names" >>"$work/names.tsv"
  cat "$work/nixos" "$work/home" >"$work/options.jsonl"
  mv -- "$work/notices" "$work/CATALOG-NOTICES.txt"
  rm -f -- "$work"/{nixos,home,packages,names,source}{,.log} "$work/notices.log" "$work/described"
  mv -T -- "$work" "$cache" 2>/dev/null || test -s "$cache/options.jsonl"
fi
mkdir -p "$out"
# The server reads a file only once it is complete.
for file in CATALOG-NOTICES.txt names.tsv options.jsonl; do
  cp -- "$cache/$file" "$out/.$file"
  mv -- "$out/.$file" "$out/$file"
done
