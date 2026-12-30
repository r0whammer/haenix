# Sourced by check.sh only for --approve-vm. All inputs are harness-owned.
[[ ${BASH_SOURCE[0]} != "$0" && $# == 1 && $1 == --approve-vm ]] || exit 2
source tests/workflow/instrument.sh
(cd "$out" && blood test -k 'same complete native build' && blood build haenix.transport.main -o bundle/server)
mkdir "$out"/{previous,io}
for tree in previous candidate; do
  cp tests/vm-activation/hardware.nix flake.lock "$out/$tree/"
  cp tests/workflow/flake.nix "$out/$tree/"
done
cp tests/vm-activation/hardware.nix "$out/candidate/machines/lab/local.nix"
sed -i 's/text = "candidate"/text = "previous"/' "$out/previous/flake.nix"
(cd "$out/candidate" && sha256sum haenix.json flake.* hardware.nix .haenix/ownership.json machines/lab/*.nix >../manifest)
git init -q "$out/candidate"
git -C "$out/candidate" add --force haenix.json flake.nix flake.lock hardware.nix .haenix/ownership.json machines/lab
git -C "$out/candidate" -c user.name=Lab -c user.email=lab@example.invalid \
  -c commit.gpgSign=false -c core.hooksPath=/dev/null commit -qm "Guest baseline"
head=$(git -C "$out/candidate" rev-parse HEAD)
driverPath=$(nix build --impure --no-link --print-out-paths --expr '
  { dir }:
  let
    system = name: (builtins.getFlake (dir + "/" + name)).nixosConfigurations.lab.config.system.build.toplevel;
  in import ./tests/workflow {
    pkgs = (builtins.getFlake (toString ./.)).inputs.nixpkgs.legacyPackages.x86_64-linux;
    previous = system "previous";
    candidate = system "candidate";
  }' --argstr dir "$out")
# The store image can exceed /tmp under WSL.
run=$(mktemp -d "$HOME/haenix-gui.XXXXXXXX")
cleanup() {
  if [[ -n ${pid:-} ]]; then
    kill "$pid" 2>/dev/null || true
    wait "$pid" || true
  fi
  rm -rf -- "$run" "$out"
}
trap cleanup EXIT
export GUI_LAB="$out" XDG_RUNTIME_DIR="$run" QEMU_KERNEL_PARAMS=no_timer_check QEMU_OPTS="-display none -vnc none"
(cd "$run" && exec "$driverPath/bin/nixos-test-driver") &
pid=$!
for _ in {1..1800}; do
  if [[ -f $out/io/ready ]]; then break; fi
  kill -0 "$pid"
  sleep 1
done
test -f "$out/io/ready"
: "${driver:?missing test driver}" "${browser:?missing test browser}"
node tests/workflow/browser.mjs "$out" "$driver/index.mjs" "$browser/bin/chromium" vm
wait "$pid"
unset pid
(cd "$out/candidate" && sha256sum --check --quiet ../manifest)
test "$head" = "$(git -C "$out/candidate" rev-parse HEAD)"
test -z "$(git -C "$out/candidate" status --porcelain)"
echo 'Guest switch, failed service, generation rollback and data marker passed.'
