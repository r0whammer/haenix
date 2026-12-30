# One draft per workspace

> The machine editor described here has been retired. For the current app,
> see [Compose a configuration](composition.md). The [machine API](transport.md)
> remains available to separate clients. UI examples below refer to the previous interface.

haenix.draft implements the [GUI decision](decisions/0003-gui-direction.md)
without host capabilities. Keep one State for the lifetime of the workspace.
Treat its fields as read-only outside the transition functions. A page is a
location, never evidence that a check passed.

## Editing

Call `open` with a trusted Saved snapshot of one project, machine and deployment
target. Use stable nonzero handles for these identities, the file revision and
the pins. Settings hold the managed v1 time zone and state version. Preserve all
other input in the project model. The state version is a compatibility setting,
never inferred from a package upgrade. Use `edit` and `revert` for explicit
changes. Validate the full candidate with the renderer before accepting a plan.
An evaluated override belongs in the snapshot, never in the saved defaults.

Display `pending` as the number of fields different from saved values. Pass
`.Some(field)` or `.None` to `inspect` and change pages with `navigate`.
For discard use `discard`. For reload or any change of scope use `select`
with a newly loaded snapshot. First pass false. On Unsaved, warn with the
count and retry with true only for confirmation of that same draft and
destination. Blocked means wait for the mutation or verification, or reload
if discard is blocked by stale files. Guard browser unload separately using
the pending count and active operation.

Feed file and pin observations for the selected scope to `observe`. Drift
freezes the draft for inspection until a guarded reload. Even a concurrent
successful save cannot silently replace it. A real edit detaches obsolete
read or validation requests and clears review, evaluation and build results.
Zero means absent. Label stale data explicitly. The last observed running
generation is independent of edits.

## Operations

1. Call `start` for Review. Show the exact candidate diff and bind the
   returned plan handle to those bytes and preconditions. Save requires edits
   and explicit write confirmation. A successful save advances the baseline.
   Every terminal save requires another review. Failed or cancelled saves keep
   edits. Report any partial write as drift and use native recovery.
2. Evaluate and Build are separate requests. A reviewed clean project can
   also be evaluated and built. Staged edits can be validated before saving.
   This prototype requires a saved, reviewed and built project for activation.
3. Show the target and build and call `confirm_switch` with those exact
   handles. Every terminal switch outcome consumes the review and requires
   Verify, including failure or cancellation. Retry verification until an
   actual generation and health observation arrive. Succeeded means the
   observation completed, so check healthy separately.

Each accepted request gets a serial unique within the workspace, including
across selection changes. Capture the immutable inputs when dispatching.
Use `denied` only when the service confirms no task started. Otherwise
`attach` the authorized task ID once. Retain the workspace, request and task
across navigation or transport loss. After reauthentication, have the service
recheck access and task ownership. If `resume` matches, subscribe to that
task's status and call `complete` with its terminal outcome. Never replay
the operation. A cancellation click or a timeout is not a terminal response.
Before attachment, resolve uncertain dispatch by workspace session and request
serial with the service. Never route old session replies into a new workspace.

Handles are references to immutable records, never credentials. The native
service must enforce [operation policy](architecture.md#proposed-operation-policy),
including permissions, fresh target-specific approval, preconditions and exact
plan, snapshot and build identity. Blood tests use
synthetic records and run with `nix develop -c bash tests/editor.sh`.

## Browser boundary

The scalar Wasm exports share the unsaved-work
guard and review transitions with the typed model. The browser holds the
actual strings, sparse path map and abort handles per machine within one
authenticated project. The [editor events](editor.md) share the selected
draft with other views. They carry no authority. The full task, verification
and resume transitions remain Blood APIs for service adapters. A preview
response cannot advance those operations.
