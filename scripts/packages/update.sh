#!/usr/bin/env bash
# Refresh the offline composer snapshot after reviewing changed pins and notices.
set -euo pipefail
cd "$(dirname "$0")/../.."
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
bash scripts/catalog.sh "$work"
# Keep the upstream order for stable pagination and omit the gzip timestamp
# and original file name. Both snapshots use the same upstream notices.
LC_ALL=C grep '^pkgs\.' "$work/names.tsv" > "$work/selection"
nix eval --no-update-lock-file --raw .#catalog.packageFamilies >> "$work/selection"
gzip -n -9 < "$work/selection" > "$work/packages.tsv.gz"
gzip -n -9 < "$work/options.jsonl" > "$work/options.jsonl.gz"
cp "$work/packages.tsv.gz" "$work/options.jsonl.gz" scripts/packages/
sha256sum "$work/options.jsonl"
sed '${/^$/d;}' "$work/CATALOG-NOTICES.txt" > scripts/packages/PACKAGES-NOTICES.txt
