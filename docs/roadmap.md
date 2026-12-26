# Roadmap

[GitHub milestones](https://github.com/r0whammer/haenix/milestones?state=all) track progress. This document defines the exit criteria. Within each milestone, P0 issues unblock dependent work, P1 issues deliver core functionality and P2 issues cover follow-up work.

Start [M2](https://github.com/r0whammer/haenix/milestone/3) with the [reference flake](https://github.com/r0whammer/haenix/issues/3) and [Blood process adapter](https://github.com/r0whammer/haenix/issues/4). They can proceed independently.

| Phase | Deliverable | Exit check |
| --- | --- | --- |
| M0 · research | [Blood experiments](research/blood.md), [Clan review](research/clan.md) and [provenance](../THIRD_PARTY_NOTICES.md) | Every proposed import has a disposition, reason and test. No runtime dependency on Clan. |
| M1 · foundation | Locked development shell, native CLI, Nix process test, Wasm probe | Run the check script on x86-64 Ubuntu. Verify stdout, stderr, exit codes, Nix result, module imports and boundary cases. |
| M2 · configuration | One pinned flake and machine, ownership tracking, plan, staged write and inspect | Two renders are byte-identical. A clean Git clone evaluates with Nix alone. Hand edits, hostile strings, symlink escapes and stale plans have regression tests. |
| M3 · services and homes | Homelab fixture with Caddy, Jellyfin, two users and distinct Home Manager profiles | Evaluate permissions, packages, firewall and proxy routes. Exercise an override and prove no secret marker leaks. Expose read and plan operations via stdio MCP with parity tests. |
| M4 · deployment | Build, diff, explicit switch, health check and recovery | In disposable VMs exercise local and SSH activation, reject a changed plan, simulate failed health and verify generation rollback. Document data recovery separately. |
| M5 · visual editing | Blood/Wasm controls, local HTTP adapter and Blood TUI | Edit a boolean, enum and nested option in a browser. Show source and Nix diagnostics. Preserve unsupported expressions. Verify keyboard use, authorization and identical CLI, MCP and UI plan digests. |
| M6 · infrastructure | Provisioning, multi-host services and recovery | In an isolated lab add Forgejo, Vaultwarden, PostgreSQL, certificates, nightly backups and restore drills. Test interrupted rollouts and refused disk changes. Evaluate Immich, Nextcloud and Tailscale separately. |

## Next pull requests

1. Build a minimal manually authored flake fixture with a locked Nixpkgs input, an explicit target system, one machine and a user override. Evaluate the hostname and toplevel derivation path offline after priming inputs.
2. Test a bounded Blood process adapter with nonzero exit, missing executable, timeout, truncated output and redacted diagnostics. Parse a small JSON result from Nix.
3. Decide the managed input format in an ADR. Render that fixture in memory, compare with golden files and test quoting, interpolation and deterministic ordering.
4. Introduce plan and write as separate operations. Test collisions and recovery in temporary directories. Add a clean-clone Nix check and a fixture containing only handwritten changes.
5. Prototype the [schema experiment](research/clan.md) on both module systems and publish its unsupported-type list before building forms.
