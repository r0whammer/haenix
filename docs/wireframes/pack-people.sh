#!/usr/bin/env bash
# Make one standalone, offline wireframe using Haenix's existing locked catalog.
set -euo pipefail
umask 077
cd "$(dirname "$0")/../.."
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
bash scripts/catalog.sh "$tmp"
awk -F '\t' '/^pkgs[.]/{print substr($0,6)}' "$tmp/names.tsv" |
  gzip -9n | base64 -w0 > "$tmp/index"
out=$(mktemp --suffix=.html /tmp/haenix-people-XXXXXXXX)
awk -v dir="$tmp" '
  /id="index"><\/script>/ {
    getline idx < (dir "/index")
    sub(/<\/script>/,idx "</script>")
  }
  /id="notices"><\/script>/ {
    sub(/<\/script>/,"")
    print
    while ((getline line < (dir "/CATALOG-NOTICES.txt"))>0) print line
    print "</script>"
    next
  }
  {print}
' docs/wireframes/people-and-packages.html > "$out"
printf '%s\n' "$out"
