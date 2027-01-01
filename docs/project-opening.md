# Open a project and review first writes

Run `haenix open /absolute/canonical/directory` on Ubuntu. This reads Nix source and Git metadata and returns JSON. It has no process capability in the core, never evaluates the flake, never runs Git and does not refresh the index. It works on a dirty checkout. Reopen after external edits. A missing, noncanonical or unsafe path, a special file at an inspected path or an I/O failure stops inspection. Treat results as untrusted data and render names as text.

## Native interface

All functions below are in `haenix.project`. Bind the root to the user's selection on the native side. Keep write approval and trust outside checkout metadata.

- `open(root) -> Workspace` and `list_machines(root) -> Vec<MachineInfo>` need only Fs. The list includes the [supported native machine modules](decisions/native-projects.md) in name order. The `managed` flag means the layout is recognized. It grants no write permission.
- `branch` and `detached` describe the local Git HEAD. A missing Git directory, unrecognized HEAD or linked worktree with an external gitdir gives null and false. No external pointers are followed. Dirty state is preserved and is not computed.
- `readOnlyReason` describes a structural barrier to editing. Null grants no permissions. Opening parses machine modules but does not verify flake imports, lock compatibility, OS write permissions or repository authenticity.
- `evaluate(root, name, trust)` requires Process. Pass `.Untrusted` until the user explicitly trusts evaluation in that root. It returns InvalidRequest without running Nix. The existing `haenix inspect MACHINE` command explicitly requests trusted evaluation in the current directory. Never run it automatically on open. Offline Nix is not a sandbox.

| kind | Meaning |
| --- | --- |
| empty | Empty directory, optionally containing only Git metadata |
| library | A recognized [configuration library](composition.md) in `haenix.nix`, with precedence over a coexisting flake or machine layout. Its assignments are module exports and are separate from the machine inventory. |
| standalone | Flake without a recognized machine directory. Review adoption or inspect a trusted output. |
| haenix | Supported machine modules with an existing flake. A missing lock is reported. |
| unsupported | Incomplete or unsupported declarations, other directory or pending recovery |

## Create or adopt a machine layout through the native API

1. Prepare a typed machine proposal in memory. Only synthetic evaluation hardware is supported. Never install or activate these examples.
2. Call `plan_initial(root, input, .Create)` for an empty root or explicitly select `.Adopt` for a standalone flake. Review the returned [Plan](decisions/0003-project-writes.md). Creation includes the compatible pin, machine modules, missing local modules and flake. Adoption preserves the existing flake and any lock, leaving pin selection to its owner. An existing generated path blocks adoption even if its contents match.
3. For adoption compare `manual_flake` with the user's outputs. In the desired nixosSystem modules list add `./machines/NAME/generated.nix` and `./machines/NAME/local.nix` with the selected name. Keep existing hardware and other imports. Check for conflicting definitions and review the pin separately. A null suggestion means the flake already matches the renderer byte for byte. Haenix leaves the existing flake source untouched.
4. To cancel, discard the plan. To proceed in a trusted, stable local directory call `create_project(root, input, mode, approval)` with the unchanged proposal and explicitly approved digest. Preserve both outside the project for `resume_initial(root, input, approval)` after interruption. The [writer's concurrency and recovery limits](decisions/0003-project-writes.md) apply. Do not inspect a tree being concurrently replaced by an attacker.
5. Reopen and review the result. Include the flake, lock and machine modules in version control when appropriate. Haenix never stages them. Keep pending.json local.

The CLI exposes opening and trusted inspection. Setup and recovery are native APIs. Run `nix develop -c blood test -k workspace` for focused tests.
