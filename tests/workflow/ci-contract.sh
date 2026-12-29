#!/usr/bin/env bash
# Exercise the wrapper with disposable stubs. Never start a browser or VM.
set -euo pipefail
cd "$(dirname "$0")/../.."
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
mkdir -p "$tmp/tests"/{workflow,fixtures}
cp tests/workflow/ci.sh "$tmp/tests/workflow/"
cd "$tmp"
git init -q
cat > tests/layout.sh <<'EOF'
echo layout >>calls
echo PRIVATE_LAYOUT_DIAGNOSTIC >&2
echo PRIVATE_LAYOUT_OUTPUT
[[ $mode != layout ]]
EOF
cat > tests/workflow/check.sh <<'EOF'
echo workflow >>calls
echo PRIVATE_WORKFLOW_OUTPUT
echo PRIVATE_WORKFLOW_DIAGNOSTIC >&2
if [[ $mode == dirty ]]; then touch tests/fixtures/change; fi
[[ $# == 0 && $mode != workflow ]]
EOF
for mode in arguments layout workflow dirty success; do
    export mode
    : >calls
    args=()
    if [[ $mode == arguments ]]; then args=(--approve-vm); fi
    status=0
    bash tests/workflow/ci.sh "${args[@]}" >log 2>&1 || status=$?
    if grep -q PRIVATE_ log; then exit 1; fi
    case $mode in
        arguments) [[ $status == 2 && ! -s calls ]] ;;
        layout)
            [[ $status == 1 && $(cat calls) == layout ]]
            grep -Fq tests/layout.sh log ;;
        workflow)
            [[ $status == 1 && $(cat calls) == $'layout\nworkflow' ]]
            grep -Fq tests/workflow/check.sh log ;;
        dirty)
            [[ $status == 1 ]]
            grep -Fq 'Fixture changes detected' log
            rm tests/fixtures/change ;;
        success)
            [[ $status == 0 && $(cat calls) == $'layout\nworkflow' ]]
            grep -Fq 'Browser and clean-clone acceptance passed' log ;;
    esac
done
echo "Browser CI refusal, diagnostics and fixture guards passed."
