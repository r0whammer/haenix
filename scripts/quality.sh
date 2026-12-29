#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

# Scan the current tracked tree only. Avoid .git, ignored local files and history.
snapshot=$(mktemp -d)
trap 'rm -rf "$snapshot"' EXIT
git ls-files -z | tar --null -T - -cf - | tar -xf - -C "$snapshot"
gitleaks dir --redact --no-banner "$snapshot"

# Run tools which quote source only after the redacted scan succeeds.
actionlint
git ls-files -z -- '*.sh' | xargs -0 -r shellcheck --shell=bash --severity=warning
git ls-files -z -- '*.js' '*.mjs' | xargs -0 -r biome lint --diagnostic-level=error
git ls-files -z -- '*.nix' | xargs -0 -r -n1 nix-instantiate --parse >/dev/null
zizmor --offline --min-severity high .github/workflows
