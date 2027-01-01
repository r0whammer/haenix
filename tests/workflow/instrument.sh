#!/usr/bin/env bash
# Run only on the copy under the test's private workspace.
set -euo pipefail
[[ ${BASH_SOURCE[0]} != "$0" && $out == /tmp/haenix-workflow.???????? ]] || exit 2
cp tests/workflow/worker.blood "$out/src/"
test "$(grep -c 'serve(client, host, token, pages, mut state, mut trial)' "$out/src/transport.blood")" = 1
sed -i '/let state = Browser {/i\    let lab = Lab {}
/serve(client, host, token, pages, mut state, mut trial)/a\        try { tick(mut state, mut lab)? } catch { _ => fail .Input }
' "$out/src/transport.blood"
grep -Fq 'let lab = Lab {}' "$out/src/transport.blood"
