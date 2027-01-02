#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
umask 077
[[ $# == 0 || ( $# == 1 && $1 == --approve-vm ) ]] || exit 2
out=$(mktemp -d /tmp/haenix-workflow.XXXXXXXX)
trap 'rm -rf -- "$out"' EXIT
mkdir "$out"/{new,candidate,assigned,layers}
mkdir "$out/inspection-bin"
install -m 700 tests/workflow/ssh-fixture.sh "$out/inspection-bin/ssh"
cp -R tests/fixtures/combined "$out/project"
cp -r src package.blood "$out/"
cp tests/workflow/seed.blood "$out/src/"
blood build -o "$out/haenix"
bash scripts/web-build.sh "$out/bundle" --no-catalog
(cd "$out" && blood build haenix.workflow.main -o seed && ./seed)
cp tests/workflow/local.nix "$out/project/machines/atlas/local.nix"
git init -q "$out/project"
git -C "$out/project" add flake.nix flake.lock machines
nix flake archive --no-update-lock-file --json ./tests/fixtures/combined >/dev/null
driver=$(nix build --no-link --print-out-paths .#playwright)
browser=$(nix build --no-link --print-out-paths .#chromium)
node tests/workflow/browser.mjs "$out" "$driver/index.mjs" "$browser/bin/chromium"
bash scripts/android-assets.sh "$out/mobile" --browser-test
node tests/workflow/android.mjs "$out" "$driver/index.mjs" "$browser/bin/chromium"
nix eval --offline --impure --json --expr '
  let
    library = import '"$out"'/layers/haenix.nix;
    inputs = (builtins.getFlake (toString ./.)).inputs;
    host = inputs.nixpkgs.lib.nixosSystem {
      system = "x86_64-linux";
      modules = [ library.machines.studio "${inputs.home-manager}/nixos" ];
    };
  in {
    inherit (host.config.services.printing) enable;
    ssh = host.config.services.openssh.enable;
    shells = host.config.programs.fish.enable && host.config.programs.zsh.enable;
    bat = host.config.home-manager.users.alice.programs.bat.enable;
  }
' > "$out/layered.json"
nix eval --offline --impure --no-write-lock-file --json --file tests/workflow/compatibility.nix \
  --apply "f: f $out/assigned" >"$out/evaluated.json"
cp docs/compatibility/matrix.md "$out/"
cp tests/workflow/{compatibility,observations,explorer_ui}.blood "$out/src/"
(cd "$out" && BLOOD_NO_VERDICT_CACHE=1 blood test -k "composer compatibility e2e")
source tests/compatibility-status.sh
compatibility_status e2e
nix eval --offline --impure --no-write-lock-file --json --expr '
  let
    lib = import '"$out"'/new/haenix.nix;
    host = (builtins.getFlake (toString ./.)).inputs.nixpkgs.lib.nixosSystem {
      system = "x86_64-linux";
      modules = [ lib.configurations."Media server" ];
    };
  in lib.machines == {} && host.config.services.jellyfin.enable &&
    host.config.services.caddy.virtualHosts."media.home.arpa".extraConfig == "tls internal\nreverse_proxy 127.0.0.1:8096"
' | grep -qx true
cmp tests/workflow/local.nix "$out/project/machines/atlas/local.nix"
cmp tests/fixtures/combined/flake.nix "$out/project/flake.nix"
cmp tests/fixtures/combined/flake.lock "$out/project/flake.lock"
test "$(git -C "$out/project" diff --name-only)" = machines/atlas/generated.nix
test "$(git -C "$out/project" ls-files --others)" = media-admin
(cd "$out/project" && ../haenix inspect atlas >../inspection)
cp tests/workflow/verify.blood "$out/"
(cd "$out" && blood run verify.blood)
bash tests/combined.sh "$out/project"
echo 'Browser review and clean clone passed.'
if (( $# )); then
  source tests/workflow/vm.sh
fi
