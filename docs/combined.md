# Build the Atlas homelab

The [native flake](../tests/fixtures/combined/flake.nix) is a portable copy of
the [v2 example](../tests/fixtures/combined.json) with a handwritten
[time zone override](../tests/fixtures/combined/machines/atlas/local.nix).
Its synthetic tmpfs root is for testing only. **Do not install or activate it.**

## Standard Nix

Run from the repository root on x86-64 Linux with Bash and flake-enabled Nix.
Copy only the four native files so the enclosing checkout stays out of the
flake source. The archive step fetches the locked inputs. Building can
download additional packages.

```bash
(
  set -eu
  tmp=$(mktemp -d)
  trap 'rm -rf "$tmp"' EXIT
  cp -R tests/fixtures/combined/{flake.nix,flake.lock,machines} "$tmp/"
  projection=$(cat tests/combined.nix)
  cd "$tmp"
  nix flake archive --no-update-lock-file --json . >/dev/null
  nix eval --offline --no-update-lock-file --raw .#nixosConfigurations.atlas \
    --apply "$projection"
  echo
  nix build --no-update-lock-file --no-link --print-out-paths \
    .#nixosConfigurations.atlas.config.system.build.toplevel
)
```

The [projection](../tests/combined.nix) returns the system derivation path
after these checks pass. The build prints the realized system path.

- Caddy uses internal TLS for `media.home.arpa` and proxies to Jellyfin at
  `127.0.0.1:8096`. The firewall allows TCP 443 on all interfaces and no
  UDP ports. Jellyfin stores data in `/var/lib/jellyfin`.
- Mira and Owen use Bash and Git. Only Mira gets wheel membership and
  direnv. Sudo requires a password. Only Owen gets htop.
- The local module selects Europe/London over the generated UTC default.

These checks cover merged options and buildability. They do not exercise
network access, login or running services.

## Credential boundary

The [input contract](decisions/0025-managed-v2.md) permits opaque target-side
identifiers. The initial plan includes those names in the proposed JSON.
Haenix never resolves them or provisions credentials. A password that looks
like a valid identifier cannot be distinguished by syntax. Keep actual
credentials outside the project and supply them separately on the target.

Run `nix develop -c bash tests/check.sh` to test invalid marker rejection in
each reference, inspect the initial plan, compare the generated files with
the native fixture (ignoring indentation on blank lines), and evaluate a
clean clone. A synthetic marker file beside the disposable project files
tests the export allowlist. The suite checks the Blood test log for the
marker. The combined harness checks generated Nix, captured Nix logs, the
archived project source and the top-level derivation for both the marker
and the three reference names. It does not scan the entire dependency closure.

Run `nix develop -c bash tests/combined.sh --build` for the additional
realization step using the native fixture and a fresh Git clone. This step
is opt-in so routine checks need only evaluate the system.
