# Open a project and review first writes

Run `haenix open /absolute/canonical/directory` on Ubuntu. This reads metadata and returns JSON. It has no process capability in the core, never evaluates the flake, never runs Git and does not refresh the index. It works on a dirty checkout. A missing, noncanonical or unsafe path, a special file at an inspected path or an I/O failure stops inspection. Treat results as untrusted data and render names as text.

## Native interface

All functions below are in `haenix.project`. Bind the root to the user's selection on the native side. Keep write approval and trust outside checkout metadata.

- `open(root) -> Workspace` and `list_machines(root) -> Vec<MachineInfo>` need only Fs. The list includes validated ownership entries, ordered by machine name. Each has a name, relative generated and local paths, and a managed flag for the generated module. Local modules, hardware, input, flake and lock are user-owned. New machines proposed in edited input appear in a plan before they are listed as managed.
- `branch` and `detached` describe the local Git HEAD. A missing Git directory, unrecognized HEAD or linked worktree with an external gitdir gives null and false. No external pointers are followed. Dirty state is preserved and is not computed.
- `readOnlyReason` describes a structural barrier to editing. Null grants no permissions. Opening does not verify Nix syntax, imports, lock compatibility, OS write permissions or repository authenticity.
- `evaluate(root, name, trust)` requires Process. Pass `.Untrusted` until the user explicitly trusts evaluation in that root. It returns InvalidRequest without running Nix. The existing `haenix inspect MACHINE` command explicitly requests trusted evaluation in the current directory. Never run it automatically on open. Offline Nix is not a sandbox.

| kind | Meaning |
| --- | --- |
| empty | Empty directory, optionally containing only Git metadata |
| input | Valid input without a flake or manifest. Proposed paths are read-only and marked unmanaged. |
| standalone | Flake without Haenix input or ownership metadata. Machine discovery would require evaluation. |
| haenix | Input, flake and managed machine ownership pass static review. A missing lock is reported. |
| unsupported | Other directory, incomplete or conflicting metadata, drift or pending recovery |

## Create or adopt

1. Prepare [version 1 input](decisions/0002-managed-input.md) in memory. Only synthetic evaluation hardware is supported. Never install or activate these examples.
2. Call `plan_initial(root, input, .Create)` for an empty root or explicitly select `.Adopt` for a standalone flake. Review the returned [Plan](decisions/0003-project-writes.md). Creation includes haenix.json, the compatible Nixpkgs pin, generated modules, missing local modules, the flake and ownership metadata. Adoption preserves the existing flake and any lock, leaving pin selection to its owner. An existing generated path blocks adoption even if its contents match.
3. For adoption compare `manual_flake` with the user's outputs. In the desired nixosSystem modules list add `./machines/NAME/generated.nix` and `./machines/NAME/local.nix` with the selected name. Keep existing hardware and other imports. Check for conflicting definitions and review the pin separately. A null suggestion means the flake already matches the renderer byte for byte. No Nix source is parsed or patched.
4. To cancel, discard the plan. To proceed in a trusted, stable local directory call `create_project(root, input, mode, approval)` with the unchanged proposal and explicitly approved digest. Preserve both outside the project for `resume_initial(root, input, approval)` after interruption. The [writer's concurrency and recovery limits](decisions/0003-project-writes.md) apply. Do not inspect a tree being concurrently replaced by an attacker.
5. Reopen and review the result. Include the input, ownership manifest, flake, lock and machine modules in version control when appropriate. Haenix never stages them. Keep pending.json local.

The CLI exposes opening and trusted inspection. Setup and recovery are native APIs. Run `nix develop -c blood test -k workspace` for focused tests.
