#!/usr/bin/env bash
# Never forward arguments to the optional VM entry point. Keep Playwright
# diagnostics (which can include session data) out of hosted job logs.
set -euo pipefail
cd "$(dirname "$0")/../.."
[[ $# == 0 ]] || exit 2
start=$SECONDS
if ! bash tests/layout.sh >/dev/null 2>&1; then
    echo "Layout or accessibility check failed after $((SECONDS-start))s. Reproduce locally with tests/layout.sh." >&2
    exit 1
fi
echo "Layout and accessibility checks passed in $((SECONDS-start))s."
start=$SECONDS
if ! bash tests/workflow/check.sh >/dev/null 2>&1; then
    echo "Browser or clean-clone check failed after $((SECONDS-start))s. Reproduce locally with tests/workflow/check.sh." >&2
    exit 1
fi
changes=$(git status --porcelain --untracked-files=all -- tests/fixtures)
if [[ -n $changes ]]; then
    echo "Fixture changes detected after browser acceptance." >&2
    exit 1
fi
echo "Browser and clean-clone acceptance passed in $((SECONDS-start))s."
