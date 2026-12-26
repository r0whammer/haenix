# Roadmap

[GitHub milestones](https://github.com/r0whammer/haenix/milestones?state=all) track progress. This document defines the exit criteria. Within each milestone, P0 issues unblock dependent work, P1 issues deliver core functionality and P2 issues cover follow-up work.

[M2](https://github.com/r0whammer/haenix/milestone/3) is in progress. The [project API](decisions/0003-project-writes.md) separates preview, approved writes and recovery. The [inspector](../src/inspect.blood) reports effective settings and the test suite verifies generated projects from a clean clone.

| Phase | Deliverable | Exit check |
| --- | --- | --- |
| M0 · research | [Blood experiments](research/blood.md), [Clan review](research/clan.md) and [provenance](../THIRD_PARTY_NOTICES.md) | Every proposed import has a disposition, reason and test. No runtime dependency on Clan. |
| M1 · foundation | Locked development shell, native CLI, Nix process test, Wasm probe | Run the check script on x86-64 Ubuntu. Verify stdout, stderr, exit codes, Nix result, module imports and boundary cases. |
| M2 · configuration | One pinned flake and machine, ownership tracking, plan, staged write and inspect | Two renders are byte-identical. A clean Git clone evaluates with Nix alone. Hand edits, hostile strings, symlink escapes and stale plans have regression tests. |
| M3 · services and homes | Homelab fixture with Caddy, Jellyfin, two users and distinct Home Manager profiles | Evaluate permissions, packages, firewall and proxy routes. Exercise an override and prove no secret marker leaks. Expose read and plan operations via stdio MCP with parity tests. |
| M4 · deployment | Build, diff, explicit switch, health check and recovery | In disposable VMs exercise local and SSH activation, reject a changed plan, simulate failed health and verify generation rollback. Document data recovery separately. |
| [M5 · visual editing](wireframes/README.md) | Blood/Wasm controls, local HTTP adapter and Blood TUI | Edit a boolean, enum and nested option in a browser. Show source and Nix diagnostics. Preserve unsupported expressions. Verify keyboard use, authorization and identical CLI, MCP and UI plan digests. |
| M6 · infrastructure | Provisioning, multi-host services and recovery | In an isolated lab add Forgejo, Vaultwarden, PostgreSQL, certificates, nightly backups and restore drills. Test interrupted rollouts and refused disk changes. Evaluate Immich, Nextcloud and Tailscale separately. |

## Integration status

[Opening and scaffolding](project-opening.md), [service rendering](services.md) and [Home Manager profiles](homes.md) are implemented in the native core. Opening is also available from the CLI. The [web workspace](web.md) lists machines through the [loopback API](transport.md). Its [draft state model](draft.md) still needs browser bindings and authorized writes.

[Staged validation](validation.md), [target checks](targets.md) and [diagnostics](diagnostics.md) are native APIs. No switch, health check or rollback has been demonstrated on a running guest.

Next, prototype [schema discovery](research/clan.md) on both module systems and publish unsupported types before building editing controls. Cover the remaining CLI and MCP operations with parity tests.
