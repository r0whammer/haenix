# 0025 — Managed input for services and accounts

**Historical decision.** [Native project storage](native-projects.md) supersedes the on-disk schema. The examples below now exercise the in-memory model.

[Issue #25](https://github.com/r0whammer/haenix/issues/25) extends [decision 0002](0002-managed-input.md). The [example](../../tests/fixtures/v2.json) is evaluation data. Native expressions, unsupported settings and overrides stay in user-owned modules.

[Version 3](managed-v3.md) adds an optional list of NixOS and Home Manager definitions. The first reviewed option edit proposes the migration.

## Wire contract

The root still requires an integer version and a nonempty machines array. Version 1 keeps exactly its original five machine strings and validation rules. Version 2 adds required services and users arrays to each machine. Every field below is required. Empty arrays select no managed entries. Unknown fields, repeated keys, unknown versions and duplicate identities are errors.

| Field | Contract |
| --- | --- |
| Service id | Machine-local stable identifier using the machine name grammar in decision 0002. |
| kind, port | `jellyfin` and integer `8096`. The service renderer checks provider and endpoint conflicts across entries. |
| exposure | `local` leaves the direct service port closed in the firewall. `lan` opens TCP 8096 without a route or only TCP 443 with a route. This applies to all interfaces. See [service exposure](../services.md). |
| route | Empty disables proxying. Otherwise use a lowercase DNS name with at least two machine-name labels and at most 253 bytes. The Caddy route targets the containing service on the same machine. Review proxy exposure separately from direct access. |
| storage | Explicit absolute directory beneath `/var/lib/` or `/srv/`. Each component follows the machine name grammar. No traversal, empty components or trailing slash. |
| User name | Stable machine-local login following the machine name grammar, at most 32 bytes. Reserve root, nobody, caddy and jellyfin. |
| role, shell | `admin` or `member`, and `bash` or `zsh`. |
| programs | Unique selections from git, neovim, direnv and htop for that user's Home Manager profile. |
| credentialRef | Required on each service and account. Empty means absent. Otherwise supply only an opaque target-side identifier following the machine name grammar. No file paths, inline credentials or interpolation. The decoder never resolves it. |

Containment binds each profile, service and proxy to its parent. There are no cross-machine links or implicit account grants. Use `haenix.managed.resolve(project, machine, service, user)` for a selection linking a service and account. It fails on stale names and references spanning machines. IDs are independent of list position. Renames invalidate old references. Decode sorts machines and users by name, services by id and programs by name in ascending ASCII order. Compare the encoded canonical v2 records for stable diffs.

## Migration and ownership

`decode` preserves the source version. It represents v1 with empty services and users in memory. Continue rendering v1 from the original bytes. Directly encoding that expanded record would violate the v1 schema.

For a v1 document, `plan_upgrade` proposes a single change to user-owned `haenix.json`. Display its exact before and after bytes for review. The proposal changes the version to 2, adds the two empty arrays per machine and canonicalizes ordering and formatting to compact JSON with a final LF. All existing settings including state versions survive. Opening, inspection and cancellation require no write. Discard the plan to cancel.

Only after approval, pass freshly read input and the reviewed plan to `accept_upgrade`. It recomputes the proposal and rejects changed input or a modified plan. It returns bytes in memory. Saving requires a separate explicit user-authorized write with its own stale-file protection. This API has no filesystem capability and never edits generated Nix, local modules, pins or ownership metadata.
