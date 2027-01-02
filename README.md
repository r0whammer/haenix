# Haenix

Haenix is an early-stage project for creating, understanding, and deploying NixOS and Home Manager configurations. The goal is to let people manage machines without having to learn Nix first, while keeping every configuration readable and usable with standard Nix tools.

## Open Haenix

On an **ARM64 Android phone or tablet**, use the [native Blood editor](docs/android.md).
**Upgrading from the WebView app?** Use **Export saved** before installing
the native build. Then choose **Import saved library** in the empty editor.
Choose **Deliver Android APK over Wi-Fi** in T3 Code to build the current
checkout. Install from the browser link once. For later builds, tap
**Wi-Fi update** inside Haenix and confirm with Android. For a build
without network permissions, use **Build Android APK (WSL)**.
Each device keeps its own library.
Choose **Review** to save changes
and **Export saved** to take a copy of `haenix.nix` to your computer.

Choose **Run native GUI** in T3 Code or run `./scripts/native.cmd` from the checkout root.
On Windows x64 it builds and starts Haenix.exe with WebView2. On Ubuntu x86-64
it uses the locked GTK and WebKit build. See [desktop requirements](docs/graphical.md#start-with-a-workspace).

Choose **Create configuration** and pick an empty folder. In **Compose**, name
your configuration and use **Find & add** to combine setups like Caddy and
Jellyfin. [Marketplace](docs/setups.md) lets you share versioned setups.
Open [Overview](docs/composition.md#overview-and-network-map) to see what a
configuration contains. **Services** compares declared services with machine
checks. **Network** maps routes, firewall settings and observed sockets.
Open **Users**
to add a NixOS account, reuse a saved person or copy another user's settings.
Home Manager is optional. Combine [home profiles](docs/composition.md#reuse-a-home-profile)
to share programs and environment variables. Open [Packages](docs/composition.md#choose-packages)
to search offline and choose everyone, a managed user or a shared profile. **Map** lets
you zoom from the fleet to one service and choose whether a change applies
to the configuration or one assigned machine. [Include a configuration](docs/layers.md)
to share a base. Open [All settings](docs/explorer.md) to search NixOS and Home Manager
options. [Review](docs/impact.md) shows affected users, machines and the Nix diff.
**Accept and save** writes a [NixOS module library](docs/composition.md)
to `haenix.nix`. You can do this before you have a machine. Saving changes files
only. No account, session key or running NixOS machine is required.

[Preview](docs/previews.md) can evaluate an unsaved draft, build a guest and
check its services in a disposable VM. These optional steps use local Linux
Nix or WSL Ubuntu on Windows. A verified machine's [History](docs/generations.md)
shows generations and health. Operators with a managed service can open the
separate [deployment and recovery console](docs/recovery.md).

Add machines and assign configurations offline. Select a machine in the
native app to [inspect it over SSH](docs/machine-inspection.md). **Connect**
and **Refresh** read Linux hardware, resource usage and process information.
Choose [**Mosh**](docs/machine-inspection.md#open-a-mosh-terminal) on the
same machine for an interactive terminal that can survive network changes.

The app reopens your last configuration folder. Choose **Folders** to switch
between libraries. All graphical launchers use the same editor. A machine flake
on its own stays untouched and cannot be opened as a configuration library.

## Try the CLI

For read-only [Nix source discovery and runtime probes](docs/research/source-runtime.md),
try `haenix sources "$PWD"` in a flake or `haenix runtime nix` in the development shell.

Run `haenix open /absolute/path/to/project` to [read native project declarations](docs/project-opening.md) without evaluating Nix. `haenix inspect MACHINE` evaluates selected settings in a trusted flake. Use `haenix plan ROOT` to preview file changes and `haenix mcp ROOT --read-only` for [scoped stdio access](docs/mcp.md). These commands never activate a system.

Use Ubuntu x86-64 under WSL with Nix and the `nix-command` and `flakes` features enabled. Run these commands from the repository root in Bash. The first run downloads the locked tools. A checkout under your Linux home directory is faster than a Windows-mounted path.

```bash
nix develop
blood build -o haenix
./haenix --help
./haenix --version
bash tests/check.sh
```

The expected version is `haenix 0.1.0`. No arguments shows help. Invalid arguments return status 2. Run the complete suite directly with `nix develop -c bash tests/check.sh`. It requires Git and checks both handwritten and generated flakes, the bounded Blood subprocess adapter, the CLI and a freestanding WebAssembly example in Node.

The shell preserves the official Blood 0.0.30 executable and requires the host glibc loader. The CLI and Nix evaluation instructions target Ubuntu. The native Windows editor uses the same Blood version. See the [toolchain notes](docs/research/blood.md) for details.

## Inspect a machine

Run `haenix inspect MACHINE` from a trusted flake directory. To try the example from the repository root after building the CLI, run the following in the development shell.

```bash
(
  cd tests/fixtures/homelab
  nix flake archive --no-update-lock-file --json . >/dev/null
  ../../../haenix inspect homelab
)
```

The archive command primes the pinned inputs. Inspection evaluates offline and prints JSON for the hostname, time zone and NixOS state version. The example reports `America/New_York` from `machines/homelab/local.nix`, overriding the generated UTC default. An empty source list means no recognized project file was reported. Nix evaluation failures return status 1. Offline mode does not sandbox untrusted Nix code.

## Native Nix projects

The [Atlas example](tests/fixtures/combined/flake.nix) combines [Caddy and Jellyfin](docs/services.md) with [two Home Manager profiles](docs/homes.md). Its entire configuration lives in four ordinary files.

- `flake.nix` and `flake.lock` define the project and pin its inputs.
- [generated.nix](tests/fixtures/combined/machines/atlas/generated.nix) is the editable machine module. Hand edits become the next baseline when you reopen.
- [local.nix](tests/fixtures/combined/machines/atlas/local.nix) supplies a handwritten override. It selects London over the UTC default.

The [native reader](src/source.blood) opens the supported machine layout without evaluation. A reviewed time-zone change writes a single Nix module. Older JSON configuration and ownership files are ignored. See [supported edits and migration](docs/decisions/native-projects.md) and [review and recovery](docs/decisions/0003-project-writes.md). Existing flake files, pins and handwritten overrides stay untouched. The synthetic root is for evaluation only. Never install or activate it.

Run `bash tests/reference.sh` with Bash, Git and flake-enabled Nix. It primes the locked Nixpkgs input, clones the fixture into a temporary directory and evaluates the hostname, time zone and system derivation path offline. Removing the handwritten override in that clone changes the time zone from America/New_York to UTC. The test never builds or switches a system.

The full suite also generates `edge-7` in a temporary project. It checks that a second plan is empty and a handwritten edit survives a reviewed edit. It then clones only the flake, lock and native modules and evaluates them with Nix alone.

## Open a graphical workspace

For a [disposable browser preview](docs/graphical.md#disposable-browser-preview), run `bash scripts/preview.sh` in a trusted Ubuntu Wayland or WSLg session with Bubblewrap. Try Atlas opens the committed sample in private Chromium and allows reviewed guided saves until you close it.

For a [disposable desktop preview](docs/graphical.md#disposable-desktop-preview), run `bash scripts/preview-desktop.sh` in graphical Ubuntu. It opens Atlas from the current Git commit in GTK and lets you review guided changes without saving.

For a [writable manual review](docs/graphical.md#manual-review), run `bash scripts/review.sh desktop` or `bash scripts/review.sh browser` in Ubuntu. Both open the same private Atlas sample. Append `empty` to either command to start with an empty directory. The review shortcuts never switch a system.

On graphical Ubuntu or WSLg, run either command from the checkout root.

```bash
nix develop -c bash scripts/desktop.sh tests/fixtures/library
nix develop -c bash scripts/browser.sh tests/fixtures/library
```

The [desktop and browser launchers](docs/graphical.md) run the same local Blood server. On WSL, **Run web GUI** opens your default Windows browser. Choose **Open workspace** if it blocks the new tab. The desktop app uses GTK and WebKit. Both connect automatically without an account. Keep the terminal open while you work and press Ctrl+C there to stop Haenix. Both examples leave the fixture unchanged.

## Try the terminal workspace

In the development shell, run `out=$(mktemp -d)`, `blood build haenix.tui.main -o "$out/haenix-tui"` and `"$out/haenix-tui" "$PWD/tests/fixtures/v2"`. Press `i` and Enter to inspect the selection or `p` and Enter to request a project preview. The [terminal guide](docs/tui.md) covers navigation, cancellation and read-only sessions.

Run `nix develop -c bash tests/parity/check.sh` to compare plan digests and authorization decisions across the CLI, stdio MCP, terminal and authenticated browser API.

## Try the web workspace

To pick your own browser tab, run `nix develop -c bash scripts/web.sh "$PWD/tests/fixtures/library"` from a Linux checkout. Follow the [private access instructions](docs/web.md) to open the read-only sample. Run `nix develop -c bash tests/web.sh` for Chromium checks.

The [machine APIs](docs/transport.md) are separate from the graphical editor. The [workflow lab](docs/workflow.md) exercises both the editor and these APIs.

## Design

- Use [Anomaly's Blood](https://github.com/anomalyco/blood) for a shared core, starting with the CLI and MCP. Compile Blood to WebAssembly for the web interface, with minimal browser glue.
- Learn from [Clan](https://github.com/clan-lol/clan-core) and selectively reuse suitable components with attribution. Keep Haenix independent of Clan at runtime.
- Produce portable, version-controlled Nix projects with pinned inputs. Keep secrets out of generated source and the Nix store.
- Let people inspect the generated Nix, review a deployment plan, and choose when to apply it.

## Project guide

- [Engineering checks and review policy](docs/engineering/README.md) and [T3 Code actions and task briefs](docs/engineering/t3.md)

- [Architecture](docs/architecture.md) and [foundation decision](docs/decisions/0001-foundation.md)
- [Roadmap and next tasks](docs/roadmap.md)
- [Nix, NixOS and Home Manager compatibility tracker](docs/compatibility/README.md) · [Users, homes and machine overrides mockup](docs/wireframes/scoped-composer.html)
- [Integrated editor, map and assignments](docs/wireframes/integrated.html) · [Original editor](docs/wireframes/configuration-first.html) · [Interactive hybrid prototype](docs/wireframes/hybrid-interactive.html) · [Wireframes and Blood implementation guide](docs/wireframes/README.md)
- [Clan research and extraction decisions](docs/research/clan.md)
- [Contributing](CONTRIBUTING.md) and [third-party provenance](THIRD_PARTY_NOTICES.md)

The license for Haenix's own code is still undecided.
