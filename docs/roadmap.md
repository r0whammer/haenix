# Roadmap

[GitHub milestones](https://github.com/r0whammer/haenix/milestones?state=all) track progress. This document defines the exit criteria. Within each milestone, P0 issues unblock dependent work, P1 issues deliver core functionality and P2 issues cover follow-up work.

[M2](https://github.com/r0whammer/haenix/milestone/3) is in progress. The [native reader and editor](decisions/native-projects.md) now use machine modules directly in the supported layout. Arbitrary project layout discovery remains open. The [project API](decisions/0003-project-writes.md) separates preview, approved writes and recovery. The [inspector](../src/inspect.blood) reports effective settings and the test suite verifies generated projects from a clean clone.

The editor now supports [configuration includes](layers.md), a
[local setup marketplace](setups.md), [service and network views](composition.md#overview-and-network-map),
the [settings explorer](explorer.md), [impact review](impact.md) and
[guest previews](previews.md). [Observed generations](generations.md) and
[worker recovery](recovery.md) remain separate from activation authority.
The [compatibility tracker](compatibility/README.md) records the verified scope.

| Phase | Deliverable | Exit check |
| --- | --- | --- |
| M0 · research | [Blood experiments](research/blood.md), [Clan review](research/clan.md) and [provenance](../THIRD_PARTY_NOTICES.md) | Every proposed import has a disposition, reason and test. No runtime dependency on Clan. |
| M1 · foundation | Locked development shell, native CLI, Nix process test, Wasm probe | Run the check script on x86-64 Ubuntu. Verify stdout, stderr, exit codes, Nix result, module imports and boundary cases. |
| M2 · configuration | One pinned flake and machine, source preservation, plan, staged write and inspect | Two renders are byte-identical. A clean Git clone evaluates with Nix alone. Hand edits, hostile strings, symlink escapes and stale plans have regression tests. |
| M3 · services and homes | Homelab fixture with Caddy, Jellyfin, two users and distinct Home Manager profiles | Evaluate permissions, packages, firewall and proxy routes. Exercise an override and prove no secret marker leaks. Expose read and plan operations via stdio MCP with parity tests. |
| M4 · deployment | Build, diff, explicit switch, health check and recovery | In disposable VMs exercise local and SSH activation, reject a changed plan, simulate failed health and verify generation rollback. Document data recovery separately. |
| [M5 · visual editing](wireframes/README.md) | Blood/Wasm controls, local HTTP adapter and Blood TUI | Edit a boolean, enum and nested option in a browser. Show source and Nix diagnostics. Preserve unsupported expressions. Verify keyboard use, authorization and identical CLI, MCP and UI plan digests. |
| M6 · infrastructure | Provisioning, multi-host services and recovery | In an isolated lab add Forgejo, Vaultwarden, PostgreSQL, certificates, nightly backups and restore drills. Test interrupted rollouts and refused disk changes. Evaluate Immich, Nextcloud and Tailscale separately. |

## Tracking requirements

Use [GitHub issues](https://github.com/r0whammer/haenix/issues) for scope,
ownership, dependencies and acceptance evidence. See the [tracking workflow](engineering/github.md)
for triage, T3 handoff and milestone completion. Keep the exit checks here
and use GitHub for live progress.

## Engineering track

E0 and E1 run alongside M2. These are engineering goals independent of the
product milestone numbers. See [quality gates](engineering/README.md) and
[T3 Code workflows](engineering/t3.md). E0 and E1 are underway. The E2/E3
[unattended pilot](engineering/unattended.md) begins with read-only reporting.
Implementation remains supervised and merges require a human decision.
The [single-host rehearsal](engineering/unattended.md#single-host-rehearsal)
exercises batch admission and isolated probes before any coding worker trial.
[GitHub admission](engineering/unattended.md#github-admission-for-the-fixed-probe)
checks owner approval and blockers for the probe. Live coding stays supervised.
See the [browser and lint checks](engineering/README.md#run-locally),
[four-task trial preparation](engineering/unattended.md#trial-preparation)
and [first performance measurements](engineering/README.md#first-performance-measurements).

| Track | Exit check |
| --- | --- |
| E0 · Foundation | Exercise task briefs, scoped ownership, independent review and acceptance evidence on a real change. |
| E1 · Automated quality | Verify the quality, core and parity jobs on GitHub, prove failures block integration and require checks on the protected branch. Extend lint, security and browser coverage against measured baselines. |
| [E2 · Parallel development](https://github.com/r0whammer/haenix/milestone/10) | Verify [claims, budgets and isolation](https://github.com/r0whammer/haenix/issues/48) and hosted CI before the [supervised four-writer trial](https://github.com/r0whammer/haenix/issues/49). Review one bounded overnight run before scaling to 8 or 16 writers. |
| [E3 · Acceptance](https://github.com/r0whammer/haenix/milestone/11) | Verify [twice-daily briefings and previews](https://github.com/r0whammer/haenix/issues/50) against the exact commit. Demonstrate synthetic acceptance, cleanup and time to first usable preview. |
| E4 · AI verification | Calibrate independent reviewers and behavioral evaluators against known regressions and human judgments. Track missed defects and false alarms. |
| E5 · Integration | Enforce risk policy outside the candidate branch. Test merge groups against current main, invalidate stale reviews and pilot automatic merging on low-risk work. |
| [E6 · Performance](https://github.com/r0whammer/haenix/milestone/14) | Repeat the [CLI and build baseline](https://github.com/r0whammer/haenix/issues/55) across a laptop, homelab and synthetic fleets. Gate reproducible regressions. |
| E7 · Delivery | Verify signed artifacts, SBOM and provenance, isolated release credentials, staged distribution and recovery drills. |

The proposed [Android review pilot](engineering/android-review.md) extends
E3 under [#76](https://github.com/r0whammer/haenix/issues/76). On both a
phone and a tablet, prompt the T3 host, test the real desktop remotely and
install the same PR's UI locally. Record the three outcomes separately.

## Expanded delivery plan

Keep the numbered milestones above as the original tracking baseline. The
following work extends them and defines follow-on acceptance criteria. These
are proposed deliverables, not claims of completion or new GitHub milestones.
See the [target architecture](architecture.md#target-design).

**From M2 onward**, deliver GUI, TUI and CLI together for each user workflow.
M5 deepens visual editing. It does not defer interface work until M5. Expose
corresponding authorized MCP tools and test matching plans, diagnostics and
refusals. Maintain equally weighted fixtures for NixOS, Home Manager (standalone
and integrated), nix-darwin and general flakes. Run platform-specific checks
on suitable builders and report missing coverage explicitly.

| Start | Work | Proof required |
| --- | --- | --- |
| M2 | Independent Blood parser and entry-point discovery | Round-trip comments and expressions unchanged. Open existing flake and non-flake projects without migration. Distinguish possible imports from observed dependencies and explain missing arguments. |
| M2 | Layout and source control | Preview host-local and shared module placement, override paths and preserve custom layouts. Test Git, jj and colocated workspaces with dirty files and conflicts. |
| M3 | Universal editing | Discover options from pinned inputs, including custom modules and Home Assistant. Edit through controls or source, explain overrides and preserve unsupported syntax. Test live Home Assistant permissions separately. |
| M3 | Runtime selection | Probe Nix and Lix, compare the same targets, report unsupported features and invalidate stale plans on backend changes. |
| M4 | Isolated previews | Compare unsaved snapshots, build without activation, boot a disposable guest and test services. Verify unchanged checkout and host profile, denied credential access and cancellation cleanup. |
| M4 | Secrets | Exercise Bitwarden Secrets Manager and Vault adapters with controlled test providers. Test rotation, expiry, revocation, missing credentials and redaction across plans, store inputs, logs and AI responses. |
| M5 | Agent and collaboration workflows | Run external MCP and integrated agents against independent drafts. Test provider onboarding, revocation, conflicting edits, denied self-approval and explicit GitHub, GitLab and Gitea review creation in test projects. |
| M6 | Remote bootstrap | Inventory a disposable non-NixOS guest over SSH, generate hardware and disk proposals, simulate, then install in the lab. Reject identity changes, ambiguous disks and unapproved erasure. Verify reconnect after installer and first boot. |
| M6 | Encrypted and ephemeral systems | Install with a provider-supplied key, reboot, unlock and recover with a separate key. Verify persistence across two boots. Qualify TPM2, drive encryption and Secure Boot on suitable hardware separately. |
| M6 | Network operations | Exercise agent-directed canaries, health gates, interrupted rollout and restore drills. Test scheduled and pull deployments with the optional daemon and retain daemonless local use. |

### Long-term Blood runtime

1. Extract reusable source tooling, then compare a small evaluator against
   pinned Nix fixtures. Keep existing runtimes available throughout.
2. Expand through language semantics, builtins, imports, flakes and derivation
   generation. Publish differences and test unchanged third-party projects.
3. Implement store, build, sandbox and cache protocols. Verify output paths,
   signature checks and reuse of existing binary substitutes across engines.
4. Target full backwards compatibility. Require an end-to-end build with Blood
   alone for each supported target family and track regressions by Nix version.

## Integration status

See the [compatibility tracker](compatibility/README.md) for individual
workflows, pinned option coverage and the procedure for recording changes.

The [Android development build](android.md) renders a Blood UI with native
Android controls on ARM64. The editor follows the desktop layout with
Editor, Map and Assignments, searchable setup cards and a configuration
diagram. Both catalogs work offline. Each installation
has a private library, with manual import and export. Export from the old
WebView app before upgrading. Wi-Fi builds can request a signed update from
the same PC. Browser checks replay the Blood events and evaluate the saved
Nix on the desktop. The Android 13 phone check covered native controls,
review, save and relaunch.
See [device checks](android.md#local-device-checks) for the remaining tests.
The separate [PR review pilot](engineering/android-review.md) remains open.

The [native desktop](graphical.md#start-with-a-workspace) reopens local folders
on Windows x64 and Ubuntu x86-64. New folders start in the
[configuration editor](composition.md). The Blood core handles module composition,
shared defaults, configuration and machine overrides, normal user accounts,
optional integrated Home Manager profiles, assignments and reviewed saves.
The map connects declared settings, routes and firewall openings to assigned
machines. Users can [compose home profiles](composition.md#reuse-a-home-profile),
resolve variable conflicts and reuse account templates across the folder.
The [package picker](composition.md#choose-packages) searches the pinned
package index offline for system, personal and profile additions.
The editor can register a DNS name or IP address and assign a configuration
offline. Assignments export NixOS modules. [Native machine inspection](machine-inspection.md)
reads Linux hardware facts, resource usage and processes via SSH. A separate
[Mosh terminal](machine-inspection.md#open-a-mosh-terminal) offers interactive access.
Importing hardware modules, evaluation of this draft
and deployment from the editor remain open. The graphical launchers accept empty folders and saved configuration libraries. The Windows build does not include a Nix runtime.

Start with the [writable review sample](graphical.md#manual-review). The [workflow lab](workflow.md) records browser and disposable guest acceptance. The [catalog assessment](research/catalog.md) covers Immich, Nextcloud and Tailscale.

The [GTK desktop and browser launchers](graphical.md) use the same composition editor. The graphical parity test exercises both WebKit and Chromium. The machine wizard and machine editor have been retired.

[Opening and scaffolding](project-opening.md), [service rendering](services.md) and [Home Manager profiles](homes.md) are implemented in the native core. The [Atlas fixture](combined.md) builds with ordinary Nix. [Schema measurements](research/schema.md) cover SSH options in both module systems.

[Staged validation](validation.md), [target checks](targets.md) and [diagnostics](diagnostics.md) are native APIs. The [NixOS health drill](health.md) exercised test activation in a disposable QEMU guest. It detected an inactive service, handled a failed rollback and restored the exact prior generation. A file written under `/var/lib` survived the switch. The drill does not cover reboot persistence, SSH or data restoration.

The CLI, [stdio MCP](mcp.md), [terminal](tui.md) and [browser API](transport.md) share plan authorization. The graphical editor uses its own library review and does not expose the machine APIs. Those APIs still provide typed edits, option definitions and staged checks to explicitly authorized callers.

The [switch](switch.md) and [recovery](recovery.md) APIs use a native operation journal. The ordinary web launcher has no deployment worker. A passing browser test without a guest does not verify activation, service health or rollback.

The [activation lab](vm-activation.md) verified local and SSH switches inside disposable NixOS guests. Both routes rejected a target mismatch and a failed transfer. After interruption between selecting the profile and switching, the driver checked the observed state before retrying and verified generation 2. Mid-switch crashes, boot persistence and production deployment remain unverified.

The [fleet lab](fleet.md) verified interrupted rollout in a private network namespace and on two isolated NixOS guests. After fresh probes, the restarted controller selected only Vaultwarden. Forgejo retained its boot and service identities. Each guest verified HTTPS and PostgreSQL locally. Inter-host networking and remote rollout remain unverified.

The [backup drill](backup.md) uses a simulated nightly schedule and restores Forgejo and Vaultwarden records and files into isolated storage. Production scheduling and live-service recovery remain unverified.

Run the [layout checks](layout.md) for responsive and keyboard coverage. The [workflow lab](workflow.md) separates browser and clean-clone tests from its optional guest switch and recovery drill. Record which phase ran when reporting results.

The [operation journal](history.md) handles reconnects while its process survives. The [disk lab](vm-disk.md) tests a disposable Linux image. Keep guest activation, generation rollback and persistent data restoration as separate acceptance checks.
