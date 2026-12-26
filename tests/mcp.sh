#!/usr/bin/env bash
set -euo pipefail
bin=${1:?pass the built haenix executable}
root=$(mktemp -d)
trap 'rm -rf "$root"' EXIT
cp tests/fixtures/combined.json "$root/haenix.json"

compare() {
  local status=0
  local expected=$1 failed=$2
  shift 2
  local plan output
  plan=$("$bin" plan "$root" "$@") || status=$?
  test "$status" = "$expected"
  output=$("$bin" mcp "$root" "$@" <<'EOF'
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"test","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":"two","method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"plan","arguments":{}}}
{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"read"}}
EOF
)
  test "$(wc -l <<<"$output")" = 4
  grep -Fq '"protocolVersion":"2025-06-18"' <<<"$output"
  grep -Fq '"id":"two","result":{"tools":[' <<<"$output"
  grep -Fq "\"structuredContent\":$plan,\"isError\":$failed" <<<"$output"
  grep -Fq "\"workspace\":$("$bin" open "$root")" <<<"$output"
  if (( expected )); then
    grep -Fq '"code":"denied"' <<<"$plan"
  else
    grep -Eq '"digest":"[a-f0-9]{64}"' <<<"$plan"
    grep -Fq 'machines/atlas/generated.nix' <<<"$plan"
  fi
}

compare 0 false
compare 1 true --read-only

# A long frame may cross many stdin reads. Drain it before processing ping.
frames=$({
  printf '%65537s\n' ''
  printf '\377\n'
  printf '%s\n' '{"jsonrpc":"2.0","method":"ping","id":7}'
} | "$bin" mcp "$root")
test "$(wc -l <<<"$frames")" = 3
grep -Fq '"code":-32600' <<<"$frames"
grep -Fq '"code":-32700' <<<"$frames"
grep -Fq '"id":7,"result":{}' <<<"$frames"

test "$(ls -A "$root")" = haenix.json
cmp tests/fixtures/combined.json "$root/haenix.json"
