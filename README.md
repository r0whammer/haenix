# Haenix

Haenix is an early-stage project for creating, understanding, and deploying NixOS and Home Manager configurations. The goal is to let people manage machines without having to learn Nix first, while keeping every configuration readable and usable with standard Nix tools.

## Try the CLI

The CLI currently supports help and version output. It does not read or change your system configuration. Deployment, MCP, the TUI and the web interface are planned.

Use Ubuntu x86-64 under WSL with Nix and the `nix-command` and `flakes` features enabled. Run these commands from the repository root in Bash. The first run downloads the locked tools. A checkout under your Linux home directory is faster than a Windows-mounted path.

```bash
nix develop
blood build -o haenix
./haenix --help
./haenix --version
bash tests/check.sh
```

The expected version is `haenix 0.1.0`. No arguments shows help. Invalid arguments return status 2. Run the complete suite directly with `nix develop -c bash tests/check.sh`. It requires Git and checks the reference flake, bounded Blood subprocess adapter, CLI and freestanding WebAssembly example in Node.

The shell preserves the official Blood 0.0.23 executable and requires the host glibc loader. Native Windows and NixOS development hosts remain unverified. See the [toolchain notes](docs/research/blood.md) for details.

## First configuration milestone

Generate a small homelab configuration, explain the changes, and verify it with Nix. Start with Caddy, a self-hosted service, and two users with different programs and permissions. Keep handwritten modules separate from generated files.

The [Blood renderer](src/render.blood) accepts [versioned JSON](tests/fixtures/homelab.json) and produces a flake and managed machine modules in memory. Tests compare the output byte for byte with the [reference flake](tests/fixtures/homelab/flake.nix) and its managed module. The renderer leaves handwritten modules and lock files alone. There is no CLI command to write configurations yet.

The internal Blood API can [preview, apply and resume project writes](docs/decisions/0003-project-writes.md) in trusted local directories. Tests exercise these operations in disposable projects. The current target uses a synthetic root filesystem for evaluation only. Do not install or activate it. See the [input and ownership decision](docs/decisions/0002-managed-input.md) for supported settings and file boundaries.

Run `bash tests/reference.sh` with Bash, Git and flake-enabled Nix. It primes the locked Nixpkgs input, clones the fixture into a temporary directory and evaluates the hostname, time zone and system derivation path offline. Removing the handwritten override in that clone changes the time zone from America/New_York to UTC. The test never builds or switches a system.

## Design

- Use [Anomaly's Blood](https://github.com/anomalyco/blood) for a shared core, starting with the CLI and MCP. Explore Blood compiled to WebAssembly for the web interface, with minimal browser glue.
- Learn from [Clan](https://github.com/clan-lol/clan-core) and selectively reuse suitable components with attribution. Keep Haenix independent of Clan at runtime.
- Produce portable, version-controlled Nix projects with pinned inputs. Keep secrets out of generated source and the Nix store.
- Let people inspect the generated Nix, review a deployment plan, and choose when to apply it.

## Project guide

- [Architecture](docs/architecture.md) and [foundation decision](docs/decisions/0001-foundation.md)
- [Roadmap and next tasks](docs/roadmap.md)
- [Interactive GUI prototype](docs/wireframes/hybrid-interactive.html) · [Wireframes and Blood implementation guide](docs/wireframes/README.md)
- [Clan research and extraction decisions](docs/research/clan.md)
- [Contributing](CONTRIBUTING.md) and [third-party provenance](THIRD_PARTY_NOTICES.md)

The license for Haenix's own code is still undecided.
