#!/usr/bin/env bash
# Exercise the failure path in a disposable index. Never write a credential.
set -euo pipefail
cd "$(dirname "$0")/.."
bash tests/workflow/ci-contract.sh
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
mkdir -p "$tmp/scripts" "$tmp/.github/workflows"
cp scripts/quality.sh "$tmp/scripts/"
cp .github/workflows/quality.yml "$tmp/.github/workflows/"
cd "$tmp"
git init -q
git add scripts .github
git -c user.name=Test -c user.email=test@example.invalid commit -qm baseline
bash scripts/quality.sh >/dev/null 2>&1
printf '%s\n' '#!/usr/bin/env bash' 'export user=$(id -un)' > warning.sh
git add warning.sh
if bash scripts/quality.sh >log 2>&1; then exit 1; fi
grep -q 'SC2155' log
git rm -qf warning.sh
echo 'function broken() { let n = 0; if (n = 1) return n; }' > error.js
git add error.js
if bash scripts/quality.sh >log 2>&1; then exit 1; fi
grep -q 'noAssignInExpressions' log
git rm -qf error.js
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
