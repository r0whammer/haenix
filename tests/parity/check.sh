#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
umask 077
tmp=$(mktemp -d /tmp/haenix-parity.XXXXXXXX)
stop_server() {
  if [[ -n ${pid:-} ]]; then
    kill "$pid" 2>/dev/null || true
    wait "$pid" || true
    unset pid
  fi
}
trap 'stop_server; rm -rf -- "$tmp"' EXIT

blood build -o "$tmp/haenix"
blood build haenix.tui.main -o "$tmp/tui"
bash scripts/web-build.sh "$tmp/bundle"
driver=$(nix build --no-link --print-out-paths .#playwright)
browser=$(nix build --no-link --print-out-paths .#chromium)

root="$tmp/project"
cp -R tests/fixtures/combined "$root"
for mode in allowed denied; do
  out="$tmp/$mode"
  mkdir "$out"
  args=()
  scope=(--allow-plan)
  expected=0
  if [[ $mode == denied ]]; then
    args=(--read-only)
    scope=()
    expected=1
  fi
  status=0
  "$tmp/haenix" plan "$root" "${args[@]}" >"$out/cli" || status=$?
  test "$status" = "$expected"
  "$tmp/haenix" mcp "$root" "${args[@]}" >"$out/mcp" <<'JSON'
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"parity","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"plan","arguments":{}}}
JSON
  printf 'i\np\ny\nq\n' | "$tmp/tui" "$root" "${args[@]}" >"$out/tui"
  printf 'p\nny\ny\np\n\np\ny' | "$tmp/tui" "$root" "${args[@]}" >"$out/cancel"

  touch "$out/session"
  "$tmp/bundle/server" "$root" "$tmp/bundle/assets" "$out/session" 0 "${scope[@]}" >"$out/url" &
  pid=$!
  for _ in {1..100}; do
    if [[ -s $out/url ]]; then break; fi
    kill -0 "$pid"
    sleep 0.05
  done
  node tests/parity/browser.mjs "$out" "$browser/bin/chromium" "$driver/index.mjs"
  stop_server
done
cp tests/parity/verify.blood "$tmp/"
(cd "$tmp" && blood run verify.blood)
diff -qr tests/fixtures/combined "$root"
echo "Plan parity passed."
