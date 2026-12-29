# Architecture

## Target design

Haenix should open an existing Nix project without converting it. Native source,
including its lock files and handwritten expressions, remains authoritative.
Haenix metadata is optional for existing projects. The managed renderer below
is one authoring workflow. The [roadmap](roadmap.md) separates these goals
from working features.

```mermaid
flowchart TD
  UI["GUI · TUI · CLI"] --> Core
  Agents["External MCP clients · Integrated agents"] --> Core
  Jobs["Optional management daemon"] --> Core
  Core["Native Blood core · scoped operations, drafts, approvals, history"]
  Core --> Source["Independent Blood parser and source editor"]
  Core --> Runtime["Nix · Lix · future Blood runtime"]
  Core --> VCS["Git · Jujutsu · forge adapters"]
  Core --> Ops["Provisioning and deployment workers"]
  Source --> Project["Project or isolated draft snapshot"]
  Runtime --> Project
  Runtime --> Builds["Local · remote · disposable VM"]
  Ops --> Hosts["Verified targets"]
  Secrets["Secret providers"] -->|protected delivery| Hosts
```

### Interfaces and automation

The graphical, terminal and command-line interfaces are first-class from the
first increment of each workflow. Desktop and browser share Blood/Wasm views.
Keep JS limited to host interop. Expose the same typed operations through MCP
where authorized. Compare plans, diagnostics and denials across clients.
Local use works without a persistent daemon. An optional daemon handles
scheduled jobs, monitoring and remote administration under its own grants.

Support external MCP clients and a built-in, provider-independent agent harness.
Let users add, test, scope and revoke providers and agents, select models and
credential references, and inspect effective tool, network, host and budget
limits. Give concurrent agents separate drafts, versioned tool schemas,
searchable option docs, paginated results, stable error codes and resumable
task IDs. Treat project text, logs and model output as untrusted data.
Agents can propose network-wide changes, test a canary and monitor rollout.
They cannot grant permissions or approve their own privileged actions.
Record actor, reviewed inputs, target and outcome. Reconcile interrupted work
with each host before resuming.

### Projects, discovery and editing

Give NixOS, standalone and integrated Home Manager, nix-darwin and general
Nix flakes equal design and test coverage. Offer platform-specific operations
only where meaningful. A package, check or development shell need not have a
machine or a module option tree.

1. Accept a directory, flake reference and output, or traditional Nix expression.
   Capture system, arguments, input pins and required evaluation context.
   Request missing context explicitly. Opening local source requires no evaluation.
2. Map literal imports, file references and potential dependencies statically.
   For a trusted target, enrich this with observed modules, effective values,
   definition locations and build dependencies where available. Keep these
   graphs distinct. Label dynamic or unresolved edges and show affected targets.
   Lazy evaluation of one output cannot reveal every possible file.
3. Combine guided tasks, searchable controls derived from option metadata and
   unrestricted native source editing. Preserve comments, formatting, custom
   expressions and unknown options. Offer a reviewed patch when a precise
   structured edit is unsafe. Explain overrides and link to source.
4. Support NixOS Home Assistant settings and integrations through modules.
   Access to live Home Assistant entities, dashboards and automations belongs
   to a separate opt-in API adapter with its own credentials and approvals.

For new multi-host projects suggest `hosts/<host>/default.nix`,
`hosts/<host>/hardware-configuration.nix`, `home/<user>/default.nix` and
`modules/services/<service>.nix` for shared services. Keep host-only services
under `hosts/<host>/services/`. Prefer, in order, a per-edit destination,
project settings, detected conventions, personal defaults and the starter layout.
Show the editable path, scope, import changes and affected hosts before writing.
Handle automatic imports without adding duplicates. Never reorganize existing
files implicitly. See [layout and workflow examples](research/workflows.md).

Support Git and Jujutsu (jj), including colocated workspaces. Respect the
selected tool's working-copy semantics. Preview new files, conflicts and
snapshot membership, including files a Git flake would omit. Keep local commits,
pushes and review requests explicit. Separate Git transport from GitHub, GitLab
and Gitea adapters for authentication, reviews and CI status.

### Language and execution

Start with an independent lossless Blood parser usable by native and Wasm
clients. Separate parsing from evaluation, store access and building. Select
Nix or Lix per project, probe versions and capabilities, and report unsupported
combinations. Keep the existing Nix runtime as the initial authority.

The eventual Blood implementation covers the full runtime, including language
semantics, flakes, evaluator, derivations, store, builders and binary caches.
Target backwards compatibility with unmodified Nix projects and existing cache
artifacts. Compare against pinned reference Nix versions on real projects,
including errors, derivation and output paths, hashes and signed substitutes.
Publish tested compatibility by capability. Never silently switch engines.

Preview a filtered immutable draft alongside its baseline. Bind review to the
snapshot, inputs, toolchain, evaluation policy and target. Progress from parse
to authorized evaluation, build plan, build without activation, optional VM boot
and service tests. Compare packages, options, services and storage estimates
where known. Evaluation can trigger builds and a local build can populate the
store. Use disposable isolated workers with restricted network, resources and
credentials for unfamiliar code. Never mount a writable checkout or host daemon
socket there. Revalidate the approved result before activation.

### Remote installation and secrets

```mermaid
flowchart LR
  A[Verify host] --> B[Inventory]
  B --> C[Draft hardware and disk modules]
  C --> D[Simulate in VM]
  D --> E[Approve exact disks]
  E --> F[Recheck and provision]
  F --> G[Reboot and verify]
```

Start with authenticated SSH to supported non-NixOS Linux or rescue systems.
Bare hardware needs a boot path such as installer media, PXE or a management
controller. Evaluate nixos-anywhere and disko behind replaceable adapters.
Allow other authenticated transports. Exclude plaintext Telnet for credentials
and privileged operations. Verify identity across installer and first-boot
transitions, with an independent recovery console available.

Read-only inventory captures CPU architecture, firmware, drivers, NICs, disks,
stable identifiers, mounts and encryption capabilities. Propose a reviewable
hardware module separately from the desired partition layout. Flag unknowns,
model disks in a VM and report hardware the simulation cannot verify. Re-probe
before erasure. Refuse ambiguous or changed disks. Require a distinct destructive
approval covering host, disk IDs, layout, backup status and recovery plan.
Never retry formatting blindly. Generation rollback cannot undo erasure.

Represent secrets by provider, item, field, version policy and destination.
Support Bitwarden Secrets Manager, Vault and extensible providers. Use scoped,
short-lived access where available. Resolve on the target or in a trusted
installer using protected ephemeral channels. Keep plaintext out of source,
snapshots, the store, logs, process arguments, environment, UI and agent context.
Record non-sensitive version metadata and rotation policy. Reproducibility
covers configuration and references. Rotating values can change independently.

For example, the installer can obtain a Bitwarden-backed LUKS passphrase,
initialize the approved partitions and enroll a separate recovery key. Plan
first boot and later unlock independently of installation. Support interactive
or authenticated remote initrd unlock, TPM2-assisted unlock and separately
qualified hardware-backed drive encryption. Verify recovery access before
handoff or key retirement. Avoid dependencies on credentials or networking
available only after unlocking. Test provider outages and key rotation.

Support ephemeral roots, selective persistence, encrypted storage, Secure Boot,
custom boot chains and pull-based deployments as composable choices. Preview
which identities, databases, documents and keys survive reboot. Resetting root
does not remove compromise in persistent data, firmware or other retained state.

## Current implementation and limits

The entry point in [src/main.blood](../src/main.blood) serves help, version, [static project opening](project-opening.md) and read-only inspection. It returns status 2 for malformed arguments and status 1 for failed evaluation. The separate [Wasm package](../examples/wasm) tests a numeric boundary with no host capabilities.

The [inspector](../src/inspect.blood) validates the machine name and uses a fixed Nix projection over the evaluated options for networking.hostName, time.timeZone and system.stateVersion. Each setting reports its effective value and recognized winning definition files. The localOverride flag means the machine's local.nix contributes a winning definition, even if its value equals the generated default. The inspector recognizes project file suffixes and omits unrelated store paths. This is file-level attribution, not proof of authorship or a line number. The inspector requires no Haenix metadata.

The pure [renderer](../src/render.blood) decodes a versioned JSON string, validates machine identities, sorts them by name and emits project-relative paths and Nix source. Its only supported hardware profile is for evaluation. Tests compare the managed output with the handwritten [reference flake](../tests/fixtures/homelab/flake.nix) and module. A disposable clone test checks portability without Haenix. See [decision 0002](decisions/0002-managed-input.md) for the v1 schema. [Version 2](decisions/0025-managed-v2.md) composes service and user modules inside the owned machine file. [Version 3](decisions/managed-v3.md) adds scoped Nix expressions.

The [Blood adapter](../src/nix.blood) exposes `haenix.nix.eval_json<T>` to trusted native code. It invokes Nix with offline evaluation, lock updates disabled and JSON output. The caller specifies a directory, evaluation arguments and limits. The defaults are 30 seconds and 1 MiB per stream. The adapter rejects zero limits and discards both streams on failure. Only a successful, complete response is decoded. Diagnostics contain fixed text and optionally an exit code.

This internal API inherits the host environment and resolves Nix through PATH. Offline mode is not a sandbox. Callers must select trusted projects, construct arguments themselves and request only public values. Do not forward arbitrary client flags or expressions. The separate native [validation API](validation.md) evaluates and builds staged sources and checks approval against the resulting closure. [Target checks](targets.md) and [draft diagnostics](diagnostics.md) are independent. The ordinary web launcher has no activation worker. See the [guest lab](vm-activation.md) for experimental deployment.

The [planner](../src/project.blood) computes before and after text and a review digest. The [writer](../src/write.blood) checks that digest and publishes approved changes with a recovery journal. These are internal operations on trusted projects. See [decision 0003](decisions/0003-project-writes.md) for recovery steps and concurrency limits.

## Operation boundaries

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
- Render typed values with stable ordering, correct quoting and interpolation escaping. Never splice untrusted strings as expressions. Keep explicit [v3 expressions](decisions/managed-v3.md) distinct from ordinary string values and preserve handwritten modules. Show exact source alongside controls.
- Secret inputs are opaque references to files or credential providers resolved on the target. Never read secret contents into plans, Nix expressions, command arguments, environment variables, logs or store paths. Exclude private files before any project snapshot enters the store.
- Acceptance requires evaluation from a clean Git checkout with only Nix and the pinned inputs. No Haenix imports, custom evaluator, generated runtime or Clan dependency.

See [decisions](decisions/0001-foundation.md) and the [milestone gates](roadmap.md).
