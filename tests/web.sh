#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
umask 077
tmp=$(mktemp -d /tmp/haenix-browser.XXXXXXXX)
trap 'rm -rf -- "$tmp"' EXIT
mkdir "$tmp/new"
bash scripts/sample.sh "$tmp/Café"
(cd web && blood test)
bash scripts/web-build.sh "$tmp/bundle"
driver=$(nix build --no-link --print-out-paths .#playwright)
browser=$(nix build --no-link --print-out-paths .#chromium)
node tests/web.mjs "$driver/index.mjs" "$browser/bin/chromium" "$tmp"
diff -qr tests/fixtures/library "$tmp/Café"
node tests/windows-browser.mjs "$driver/index.mjs" "$browser/bin/chromium" "$tmp"
cp -R tests/fixtures/combined "$tmp/atlas"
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
