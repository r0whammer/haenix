# Architecture

## Running today

The entry point in [src/main.blood](../src/main.blood) serves help, version, [static project opening](project-opening.md) and read-only inspection. It returns status 2 for malformed arguments and status 1 for failed evaluation. The separate [Wasm package](../examples/wasm) tests a numeric boundary with no host capabilities.

The [inspector](../src/inspect.blood) validates the machine name and uses a fixed Nix projection over the evaluated options for networking.hostName, time.timeZone and system.stateVersion. Each setting reports its effective value and recognized winning definition files. The localOverride flag means the machine's local.nix contributes a winning definition, even if its value equals the generated default. The inspector recognizes project file suffixes and omits unrelated store paths. This is file-level attribution, not proof of authorship or a line number. The inspector requires no Haenix metadata.

The pure [renderer](../src/render.blood) decodes a versioned JSON string, validates machine identities, sorts them by name and emits project-relative paths and Nix source. Its only supported hardware profile is for evaluation. Tests compare the managed output with the handwritten [reference flake](../tests/fixtures/homelab/flake.nix) and module. A disposable clone test checks portability without Haenix. See [decision 0002](decisions/0002-managed-input.md) for the v1 schema. [Version 2](decisions/0025-managed-v2.md) composes service and user modules inside the owned machine file.

The [Blood adapter](../src/nix.blood) exposes `haenix.nix.eval_json<T>` to trusted native code. It invokes Nix with offline evaluation, lock updates disabled and JSON output. The caller specifies a directory, evaluation arguments and limits. The defaults are 30 seconds and 1 MiB per stream. The adapter rejects zero limits and discards both streams on failure. Only a successful, complete response is decoded. Diagnostics contain fixed text and optionally an exit code.

This internal API inherits the host environment and resolves Nix through PATH. Offline mode is not a sandbox. Callers must select trusted projects, construct arguments themselves and request only public values. Do not forward arbitrary client flags or expressions. The separate native [validation API](validation.md) evaluates and builds staged sources and checks approval against the resulting closure. [Target checks](targets.md) and [draft diagnostics](diagnostics.md) are independent. There is no activation entry point.

The [planner](../src/project.blood) computes before and after text and a review digest. The [writer](../src/write.blood) checks that digest and publishes approved changes with a recovery journal. These are internal operations on trusted projects. See [decision 0003](decisions/0003-project-writes.md) for recovery steps and concurrency limits.

## First configuration workflow (proposed)

Keep one native executable. Add modules as the first workflow needs them. The names below describe responsibilities, not existing APIs.

1. **Interfaces** translate CLI arguments, MCP tools, TUI events or HTTP requests to typed operations. Native clients can call the application directly. Start MCP over stdio. The browser can call only an authenticated local API. Keep file, process and credential access native.
2. **Application** validates requests and authorizes the principal against the operation, project and targets. Return structured results with diagnostics including code, severity, option path, file and span when known, and a suggested correction. Keep display strings out of protocol decisions.
3. **Planning** takes immutable input, previous file hashes and pinned metadata. Produce ordered file changes, dependency edges, warnings and a digest covering the complete proposal. Pure Blood functions must be testable without a checkout. A plan grants no permissions.
4. **Project I/O** reads only the selected project. Refuse absolute paths, traversal, symlink escapes, unowned collisions and drift since review. Stage all changes, recheck before replacement, and retain recovery information for interrupted multi-file writes. Never commit or reset a user's Git work implicitly.
5. **Nix adapter** passes argument vectors to the installed Nix runtime, with bounded capture and deadlines. Separate evaluation, build and activation. Run evaluation only for trusted projects in a restricted environment. Treat build logs and evaluated values as sensitive. Reject unexpected lock changes.
6. **Deployment** accepts a validated closure, explicit target identities, approved digest, expiry and recovery plan. Recheck all inputs, transfer, activate, verify health and record the generation. A changed project or target needs fresh review. Treat data migrations, restoration and disk formatting as distinct approvals.

## Proposed operation policy

| Class | Examples | Boundary |
| --- | --- | --- |
| Read | List machines, inspect public metadata, preview a diff | Scope by project and permitted fields. No arbitrary file reads or shell. |
| Change | Accept a generated diff, update pins | Show exact writes and require write authority bound to the reviewed state. |
| Validate | Evaluate or build a staged snapshot | Explicit compute and fetch policy. A build can run code. No activation authority. |
| Privileged | Switch, roll back, install, restore | Deny by default. Require target-specific approval outside the requesting agent. |

A client cannot assign itself a principal or change an operation's class. List only authorized tools and check again on execution. Return task IDs for long operations. Log identifiers, stage and outcome only. Cancellation after activation requires reconciliation with the actual target.

## Portable output contract

Use versioned JSON for managed settings and native Nix as the execution format. The writer tracks generated paths and last accepted hashes in an ownership manifest.

- A standard flake and lock file expose nixosConfigurations. Create the flake once and respect subsequent user edits. Pin compatible Home Manager and Nixpkgs inputs.
- Each machine imports generated modules plus a user-owned module and hardware definition. Make all imports explicit. Keep reusable profiles in separate modules. Preserve native merge semantics, including mkDefault and mkForce. Report when an effective value differs from a requested value.
- Render typed values with stable ordering, correct quoting and interpolation escaping. Never splice untrusted strings as expressions. Advanced expressions live in handwritten modules. Show exact source alongside controls.
- Secret inputs are opaque references to files or credential providers resolved on the target. Never read secret contents into plans, Nix expressions, command arguments, environment variables, logs or store paths. Exclude private files before any project snapshot enters the store.
- Acceptance requires evaluation from a clean Git checkout with only Nix and the pinned inputs. No Haenix imports, custom evaluator, generated runtime or Clan dependency.

See [decisions](decisions/0001-foundation.md) and the [milestone gates](roadmap.md).
