#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
out=$(mktemp -d)
trap 'rm -rf "$out"' EXIT

bash tests/reference.sh
blood check
# Exercise the actual host tools, even if Blood has cached a passing verdict.
status=0
BLOOD_NO_VERDICT_CACHE=1 blood test --show-output >"$out/blood.log" 2>&1 || status=$?
if grep -Fq HAENIX_TEST_MARKER "$out/blood.log"; then
  echo "Child output escaped into the Blood test log." >&2
  exit 1
fi
cat "$out/blood.log"
if (( status != 0 )); then exit "$status"; fi
source tests/compatibility-status.sh
compatibility_status unit
blood build -o "$out/haenix"
bash tests/mcp.sh "$out/haenix"
bash tests/sources.sh "$out/haenix"
"$out/haenix" runtime nix | jq -e '.backend == "nix" and .offline_json_eval' >/dev/null
status=0
"$out/haenix" runtime lix >"$out/probe-result" 2>/dev/null || status=$?
test "$status" = 1
test ! -s "$out/probe-result"

cli() {
  "$out/haenix" "$@" >"$out/stdout" 2>"$out/stderr"
  test ! -s "$out/stderr"
}
cli --help
grep -Fq 'Usage: haenix' "$out/stdout"
grep -Fq -- '--version' "$out/stdout"
cp "$out/stdout" "$out/help"
cli
cmp "$out/help" "$out/stdout"
cli -h
cmp "$out/help" "$out/stdout"
for flag in --version -V; do
  cli "$flag"
  printf 'haenix 0.1.0\n' | cmp - "$out/stdout"
done

invalid() {
  local status=0
  "$out/haenix" "$@" >"$out/stdout" 2>"$out/stderr" || status=$?
  test "$status" = 2
  test ! -s "$out/stdout"
  printf 'Invalid arguments. Run haenix --help.\n' | cmp - "$out/stderr"
}
invalid --unknown
invalid ""
invalid --version extra
invalid --help --version
invalid open
invalid open a b
invalid runtime other
cp -R tests/fixtures/combined "$out/project"
cli open "$out/project"
grep -Fq '"kind":"haenix"' "$out/stdout"
grep -Fq '"name":"atlas"' "$out/stdout"
grep -Fq '"managed":true' "$out/stdout"
cli plan "$out/project"
grep -Fq '"paths":[]' "$out/stdout"
draft='{"machine":"atlas","changes":[{"path":"time.timeZone","value":"Europe/Berlin"}]}'
cli plan "$out/project" --draft "$draft"
grep -Fq '"paths":["machines/atlas/generated.nix"]' "$out/stdout"
diff -qr tests/fixtures/combined "$out/project"
# A supported edit made directly in Nix becomes the next CLI baseline.
module=machines/atlas/generated.nix
sed 's|mkDefault "UTC"|mkDefault "Europe/Berlin"|' "tests/fixtures/combined/$module" >"$out/edited"
cp "$out/edited" "$out/project/$module"
cli plan "$out/project" --draft "$draft"
grep -Fq '"paths":[]' "$out/stdout"
cmp "$out/edited" "$out/project/$module"
invalid inspect
invalid inspect ../outside
invalid inspect homelab extra

(
  cd tests/fixtures/homelab
  cli inspect homelab
  grep -Fq '"timeZone":{"value":"America/New_York","sources":["machines/homelab/local.nix"],"localOverride":true}' "$out/stdout"
)

(
  cd examples/wasm
  blood test
  BLOOD_CC="$HAENIX_WASM_CC" blood build --emit cdylib --target wasm32-unknown-unknown -o "$out/probe.wasm"
)
node tests/wasm.mjs "$out/probe.wasm"
(cd web && blood test)
echo "Haenix checks passed."
