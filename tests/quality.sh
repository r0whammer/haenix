#!/usr/bin/env bash
# Exercise the failure path in a disposable index. Never write a credential.
set -euo pipefail
cd "$(dirname "$0")/.."
bash docs/compatibility/report.sh check
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
mkdir -p "$tmp/scripts" "$tmp/.github/workflows"
cp scripts/quality.sh "$tmp/scripts/"
cp .github/actionlint.yaml "$tmp/.github/"
cp .github/workflows/quality.yml "$tmp/.github/workflows/"
cd "$tmp"
git init -q
git add scripts .github
git -c user.name=Test -c user.email=test@example.invalid commit -qm baseline
bash scripts/quality.sh >/dev/null 2>&1
cat >.gitleaks.toml <<'EOF'
[[rules]]
id = "order-check"
description = "Non-secret ordering probe"
regex = '''HAENIX_SCAN_ORDER_[0-9]{8}'''
EOF
echo 'invalid syntax HAENIX_SCAN_ORDER_01234567 ;' > bad.nix
git add bad.nix
export GITLEAKS_CONFIG="$tmp/.gitleaks.toml"
if bash scripts/quality.sh >log 2>&1; then exit 1; fi
grep -qi 'leaks found' log
if grep -Eq 'HAENIX_SCAN_ORDER_01234567|syntax error' log; then exit 1; fi
echo "Redacted scan stopped the synthetic violation before syntax diagnostics."
