#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
umask 077
tmp=$(mktemp -d /tmp/haenix-browser.XXXXXXXX)
trap 'rm -rf -- "$tmp"' EXIT
mkdir -p "$tmp/Café/.git"
printf 'ref: refs/heads/hub-test\n' > "$tmp/Café/.git/HEAD"
cat > "$tmp/Café/haenix.json" <<'JSON'
{"version":1,"machines":[
  {"name":"edge-7","system":"x86_64-linux","hardware":"evaluation-tmpfs","timeZone":"UTC","stateVersion":"26.05"},
  {"name":"edge-8","system":"x86_64-linux","hardware":"evaluation-tmpfs","timeZone":"UTC","stateVersion":"26.05"}
]}
JSON
(cd web && blood test)
bash scripts/web-build.sh "$tmp/bundle"
blood build -o "$tmp/haenix"
driver=$(nix build --no-link --print-out-paths .#playwright)
browser=$(nix build --no-link --print-out-paths .#chromium)
node tests/web.mjs "$driver/index.mjs" "$browser/bin/chromium" "$tmp"
node tests/windows-browser.mjs "$driver/index.mjs" "$browser/bin/chromium" "$tmp"
mkdir "$tmp/atlas" "$tmp/seed"
cp -R package.blood src tests/fixtures/combined.json "$tmp/seed/"
cp scripts/sample.blood "$tmp/seed/src/"
(cd "$tmp/seed" && blood build haenix.sample.main -o ./sample && ./sample "$tmp/atlas")
node tests/options.mjs "$driver/index.mjs" "$browser/bin/chromium" "$tmp"
# Evaluate only the disposable fixture, including its new per-user and whole modules.
nix eval --offline --no-write-lock-file --json "$tmp/atlas#nixosConfigurations.atlas.config" --apply '
  c: c.services.openssh.enable && c.services.cron.enable
    && c.home-manager.users.mira.programs.starship.enable
    && c.environment.variables.HAENIX_TEST == "Café"
    && !c.services.nginx.virtualHosts."example.test".enableACME
    && builtins.elem 8080 c.networking.firewall.allowedTCPPorts
    && builtins.any (p: (p.pname or "") == "ripgrep") c.environment.systemPackages
' | grep -qx true
bash tests/transport/check.sh "$tmp/bundle" "$browser/bin/chromium" "$driver/index.mjs"
