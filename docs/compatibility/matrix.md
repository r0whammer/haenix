# Compatibility by workflow

[Inventory and update procedure](README.md) · [Editor guide](../composition.md) · [Product targets](../roadmap.md)

**Today** means reachable in the graphical composer at the assessed revision.
**Add a module** means a proposed preset can reuse its existing single-instance
cards and fixed choices. It still needs code, validation, Nix generation and tests.
**Needs new UI** names the missing interaction and an observable outcome.
A dash under **Today** skips that workflow in both [test lanes](README.md#feature-checks). Related capabilities in the evidence column do not count.
The last column links implementation evidence, separate experiments or open
design work. The columns can describe different parts of the same feature.

## Accounts and personal settings

| ID and task | Today | Add a module | Needs new UI | Evidence or requirement |
| --- | --- | --- | --- | --- |
| A01 NixOS users | Add, edit and remove normal accounts with a login name, display name and Bash, Zsh or Fish. | Additional shells | Rename, set UID, type and home directory. | [Accounts](../composition.md), [#35](https://github.com/r0whammer/haenix/issues/35) |
| A02 Groups and roles | Member or admin (wheel), plus audio, video and input groups. Review membership changes. | Additional existing groups | Create groups, choose primary groups and set fine-grained policies. | [Accounts](../composition.md) |
| A03 Login and credentials | — | Fixed SSH server policies | Manage public keys and reference runtime credentials. Verify access separately from creating an account. | [Secrets scope](https://github.com/r0whammer/haenix/issues/64) |
| A04 Machine scope | Inherit accounts, replace a whole account on one machine, add local accounts and restore inheritance. | — | Exclude an inherited account or override an individual account field. | [Machine scope](../composition.md) |
| A05 Reusable people | Suggest users from this folder, save and reuse a person, copy user settings as a member without extra groups. | More identity presets | Synchronize identities between folders. | [Accounts](../composition.md#add-users-and-optional-homes) |
| H01 Integrated Home Manager | Opt in per user, mix plain and managed accounts, detach a profile. State version 26.05. | — | Wire the integration into the consuming flake and migrate state versions. | [Integration](../composition.md) |
| H02 Standalone Home Manager | — | — | Choose a user and home directory, select a standalone output and review state version and activation. | [Schema experiment only](../research/schema.md) |
| H03 Programs and shells | Per-profile Git, Neovim, direnv, Bash and Zsh toggles. | More program toggles | Configure program settings such as Git identity. | [Profile](../composition.md) |
| H04 Packages and environment | Search the pinned package index, choose EDITOR, VISUAL and PAGER values. | Additional presets | Edit session paths and custom variables. | [Profile](../composition.md) |
| H05 Files and XDG | — | — | Map sources or text to destinations. Preview ownership, collisions, symlinks, executable bits and backups. | [Custom option work](https://github.com/r0whammer/haenix/issues/62) |
| H06 Personal services and desktop | — | — | Configure user units, agents, themes, fonts, terminals, window managers, bindings and application settings per profile. | [Home catalog](../../nix/options.nix) |
| H07 Home lifecycle | — | — | Build, activate, compare and roll back homes independently. Show failed activation hooks and file conflicts. | [Roadmap](../roadmap.md) |
| H08 Reusable home profiles | Save programs, packages and variables in a folder, link users across configurations and machines, copy or detach, review shared edits. | More starters | Share across folders. | [Home profiles](../composition.md#reuse-a-home-profile) |
| H09 Profile composition | Map links, combine several profiles and personal settings, deduplicate, show sources and resolve conflicting session variables. | More program toggles | Nested profile imports and arbitrary option merging. | [Composition](../composition.md#reuse-a-home-profile) |

## NixOS systems and services

| ID and task | Today | Add a module | Needs new UI | Evidence or requirement |
| --- | --- | --- | --- | --- |
| S01 System defaults | Essentials offers six time zones | Locale, keyboard and more time zones | Enter a real hostname, custom locale and state version. Review version changes. | [Controls](../../src/composition.blood) |
| S02 Packages | System-wide Git toggle and searchable system, profile and personal packages. Machine overrides, saved and frequent picks. | Curated bundles, app toggles, unfree policy presets | Evaluate package availability and show license and platform restrictions. | [Packages](../composition.md#choose-packages) |
| S03 Desktop | Enable printing through Settings | Desktop, display manager, fonts and audio presets | Pick sessions per user, configure displays and manage device-specific settings. | [Explorer](../explorer.md) |
| S04 SSH | Enable OpenSSH on 22, 2222 or 2200. Password login and automatic firewall opening are fixed off. | More port choices | Enter multiple ports, bind addresses and configure matches. Check access before activation. | [Generated policy](../../src/composition_source.blood) |
| S05 Firewall | Service toggles for Jellyfin and Syncthing | Fixed rule sets | Edit interface-specific TCP and UDP lists, ranges, forwarding and exposure. | [Service evaluation](../../tests/combined.nix) |
| S06 Networking | — | DHCP, network manager and DNS presets | Address interfaces, VLANs, bridges, routes, DNS and Wi-Fi. Bind a VPN peer to a runtime credential. | [Enrollment boundary](../research/catalog.md) |
| S07 Media | Jellyfin with two data paths and a firewall toggle | More paths, fixed acceleration choices | Select storage, devices and permissions, then verify reachability. | [Services](../services.md) |
| S08 File sync | Syncthing and its default firewall ports | Fixed service defaults | Manage named devices, folder paths, peers and shares. | [Renderer](../../src/composition_source.blood) |
| S09 Web routing | One Caddy site, three names, internal TLS, Jellyfin or a static greeting. Missing target blocks save. | Fixed names, responses and destinations | Add sites, custom hosts, certificates and upstreams. Show each route on the map. | [Current route](../composition.md), [#34](https://github.com/r0whammer/haenix/issues/34) |
| S10 Service lifecycle | — | Single-service toggles | Manage systemd units, timers, sockets, dependencies, users, paths, logs and failure handling. | [Service lab](../../tests/vm-services/check.sh) |
| S11 Stateful services | — | Database engine presets | Name databases, attach storage, set roles, review schema upgrades and restore data. | [Fleet lab](../fleet.md), [catalog decisions](../research/catalog.md) |
| S12 Containers | Select Docker or Podman | Runtime settings | Define containers, images, mounts, networks, environment, restart and port mappings. | [Runtime options](../../src/composition_source.blood) |
| S13 Virtual machines | — | Virtualisation daemon toggle | Edit guests, devices, bridges, images, NixOS containers and nested systems. | [Preview requirement](https://github.com/r0whammer/haenix/issues/63) |
| S14 Hardware | — | Bluetooth, firmware and driver presets | Discover and select host platform, CPU, GPUs and devices. Keep machine-specific modules local. | [Target model](../targets.md) |
| S15 Boot and kernel | — | Bootloader and kernel presets | Review boot devices, kernel parameters, initrd, generations, specialisations and Secure Boot. | [Boot and encryption scope](https://github.com/r0whammer/haenix/issues/68) |
| S16 Disks and mounts | — | Filesystem policy presets | Discover disks, review partition plans, encryption, mounts, swap, persistence and destructive consent. | [Disposable disk lab](../vm-disk.md) |
| S17 Security | Fixed SSH policy | Selected hardening presets | Review PAM, sudo rules, capabilities, sandboxing, certificate trust and service boundaries per host. | [Permission fixture](../../tests/homes.sh) |

## Nix, language and project structure

| ID and task | Today | Add a module | Needs new UI | Evidence or requirement |
| --- | --- | --- | --- | --- |
| N01 Composition | Named includes, transitive reuse, cycle and conflict checks, shared defaults and local overrides | More cards | Repeat module instances and import arbitrary user modules. | [Layers](../layers.md) |
| N02 Module semantics | Generated imports, default time zone and one known dependency | More known relationships | Explain merged values, definitions, priorities, list order, conditions, assertions and conflicts across imports. | [Diagnostic subset](../diagnostics.md) |
| N03 Option discovery | Browse all pinned NixOS groups and service families. Search setups and both pinned catalogs with types, docs, defaults, sources and examples where available | Additional curated cards | Index user modules, project pins and custom declarations. | [Explorer](../explorer.md), [#62](https://github.com/r0whammer/haenix/issues/62) |
| N04 Value editing | Guided cards and accounts, typed literal controls for supported NixOS and Home Manager options, inheritance and scoped exceptions | More bounded controls | General paths, sets, tagged unions, submodules and freeform data. Preserve unsupported expressions. | [Type limits](../explorer.md) |
| N05 Source ownership | View and save a canonical `haenix.nix`. Unknown hand edits block reopening. | More generated options | Open arbitrary files, preserve comments, formatting, expressions and unrelated changes. Preview file placement. | [Bounded parser](../../src/syntax.blood), [#57](https://github.com/r0whammer/haenix/issues/57) |
| N06 Language | — | — | Edit and diagnose functions, applications, bindings, recursion, paths, strings, interpolation, imports, builtins and laziness. Compare evaluation with reference fixtures. | View generated expressions. [Runtime plan](../roadmap.md#long-term-blood-runtime) |
| N07 Discovery and layouts | Empty folders or known libraries, recent folders, read-only drafts | — | Open multiple flake and non-flake entry points, nested imports and custom project trees without migration. | [Separate machine reader](../project-opening.md), [#58](https://github.com/r0whammer/haenix/issues/58) |
| N08 Flake inputs | — | — | Add inputs, follows and overrides, resolve registries, pin and update individual locks with diffs. | Preserves a neighbouring flake. [Machine project limits](../decisions/native-projects.md) |
| N09 Outputs | Importable NixOS modules for configurations and assigned names | More module exports | Select systems, modules, homes, packages, apps, checks, templates, dev shells and overlays. | [Output contract](../composition.md#use-the-saved-modules) |
| N10 Packages and builds | — | Known package bundles | Edit derivations, sources, fetchers, hashes, builders, phases, dependencies, overlays and cross-system targets. | [Roadmap](../roadmap.md) |
| N11 Development | — | — | Enter shells, run apps and checks, inspect environments, build logs, artifacts and reproducibility. | [Runtime discovery](https://github.com/r0whammer/haenix/issues/59) |
| N12 Store and settings | Automatic store optimisation | Automatic garbage collection, schedules and feature flags | Edit Nix settings, caches, trust and builders. Inspect references, closures, profiles, generations and GC roots. | [Closure API](../validation.md) |
| N13 Runtime parity | — | — | Choose Nix or Lix and a local or remote builder. Compare versions, architectures, sandbox support and cache behavior. | [#59](https://github.com/r0whammer/haenix/issues/59) |
| N14 Source control | — | — | Show Git or jj state, stage selected files, resolve conflicts and test from a clean checkout. | Stale-file checks on save. [#61](https://github.com/r0whammer/haenix/issues/61) |
| N15 Setup marketplace | Browse official setups, save Personal versions, share files or a folder on supported hosts, review Community imports and include pinned copies with local inputs | More curated recipes | Hosted registry, publisher identities, moderation and reviewed upgrades. | [Setups](../setups.md) |

## Machines, review and deployment

| ID and task | Today | Add a module | Needs new UI | Evidence or requirement |
| --- | --- | --- | --- | --- |
| D01 Assignments | Register a short name, dotted hostname, IPv4 or IPv6 address offline. Assign now or later. Up to 32 configurations and 64 machines per folder. | — | Discover deployment capabilities and compare live settings with the draft. | [Assignments](../composition.md), [target checks](../targets.md), [machine inspection](../machine-inspection.md) |
| D02 Review | Undo, redo, shared change map, per-machine effects and exceptions, Nix diff and reviewed local save | More choice checks | Recover interrupted multi-file writes. | [Review](../impact.md) |
| D03 Evaluation | Evaluate a draft as a pinned guest, inspect units, packages, declared ports, mounts and changes to /etc path names | More checks | Evaluate with target hardware and arbitrary user modules, locate conflicts and explain warnings. | [Previews](../previews.md) |
| D04 Build and simulate | Build a draft guest, cancel work and run isolated VM service checks on supported hosts | Additional service checks | Simulate physical storage and external connectivity. | [Previews](../previews.md), [#63](https://github.com/r0whammer/haenix/issues/63) |
| D05 Installation | — | — | Inventory a new host, simulate installation and verify reconnect and reboot on disposable hardware. | [#67](https://github.com/r0whammer/haenix/issues/67) |
| D06 Deployment | — | — | Review an exact target and build, explicitly authorize switch, verify local or SSH activation. | Saves files only. [VM lab](../vm-activation.md) |
| D07 Fleet | — | — | Stage canaries, health gates, batches, retries, scheduled or pull updates and interrupted rollout. | Map and assignments only. [Fleet lab](../fleet.md) |
| D08 Health and recovery | Inspect verified running, selected and retained generations and health. The console shows recorded recovery status. | More health checks | Provide a production rollback worker, inspect service logs and verify persistence across reboot. | [History](../generations.md), [recovery lab](../recovery.md) |
| D09 Backups | — | Schedule presets | Select data, destinations and retention. Restore a known record and check it independently of rollback. | [Restore lab](../backup.md) |
| D10 Client parity | — | — | Compare the same approved operation across GUI, CLI, TUI and MCP with explicit permissions. | Windows, GTK and browser share the composer. [Separate parity checks](../../tests/parity/check.sh), [GUI status](../roadmap.md#integration-status) |
| D11 Map | Zoom between fleet, composition and service settings. Inspect declared firewall openings alongside observed listeners and edit per-machine values. | More service cards | Compare declared intent with the evaluated firewall policy. | [Map](../composition.md) |
| D12 Machine inspection | On-demand Linux snapshots via OpenSSH. Distinguish access, reachability, check time and stale results. Inspect hardware facts, resource pressure, processes, systemd service states and local listeners. | — | Persist access profiles, verify new host keys in the app and import reviewed NixOS hardware modules. | [Inspection and limits](../machine-inspection.md) |
| D13 Mosh terminal | Open an interactive Mosh terminal from the native app or preview a command. Choose the SSH sign-in method, SSH port and optional UDP port or range. | — | Configure the remote Mosh server and firewall from the editor. | [Mosh access](../machine-inspection.md#open-a-mosh-terminal) |
| D14 Machine overview | Inspect configuration sources, expected services, observed units, running generation and a per-machine network map. Jump to focused system sections. | More service mappings | Attribute deployments to exact source revisions and verify external reachability. | [Overview](../composition.md#overview-and-network-map) |
| D15 Offline mobile editor | Select configurations and machines in the phone drawer or tablet sidebar, search setup cards, edit the selected setup in the diagram, inspect Map and Assignments, preview, review and reopen one device-local library using native Blood screens. Review and import a saved library into an empty editor. Check unavailable setup versions before saving a copy. Request signed updates over Wi-Fi or a configured private VPN subnet. | Browser replay covers the sidebar, unassigning the selected machine, shared profiles, package scope and firewall ports at 360, 1024 and 1280 pixels. Android 14 simulation covered failed imports, draft retention and changed-file warnings across repeated window recreation, and update cancellation. Pixel 4a ARM64 test copy verified setup cards, filtering and the inspector. Earlier native checks covered both catalogs, review, save and relaunch. File pickers, physical tablet layout and the Android 17 permission flow need checks. Earlier Pixel 7 update verified with GrapheneOS Network permission and Teleport. | Sync devices or edit external files in place. | [Device checks](../android.md#local-device-checks), [Blood state tests](../../src/offline_tests.blood), [APK transfer, VPN subnet, network refusals and offline browser event replay](../../tests/workflow/android.mjs), [desktop evaluation of the saved Nix](../../tests/workflow/compatibility.nix). |
