#!/usr/bin/env bash
# Refresh the offline composer snapshot after reviewing changed pins and notices.
set -euo pipefail
cd "$(dirname "$0")/../.."
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
bash scripts/catalog.sh "$work"
# Ship only package attributes and descriptions. Keep the upstream order for
# stable pagination and omit the gzip timestamp and original file name.
LC_ALL=C grep '^pkgs\.' "$work/names.tsv" | gzip -n -9 > "$work/packages.tsv.gz"
cp "$work/packages.tsv.gz" scripts/packages/
sed '${/^$/d;}' "$work/CATALOG-NOTICES.txt" > scripts/packages/PACKAGES-NOTICES.txt
