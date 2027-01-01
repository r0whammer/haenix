# Reviewing settings in the web workspace

> The machine editor described here has been retired. For the current app,
> see [Compose a configuration](composition.md). The [machine API](transport.md)
> remains available to separate clients. UI examples below refer to the previous interface.

Open a machine’s settings. Use Space on a Git checkbox or the arrow keys
on an exposure menu. Each control edits just its own path, such as
`users.alice.programs.git` or `services.media.exposure`. Disabling a service
restores its subordinate controls and drops those edits. Unsupported
values are read-only. The saved value, default and effective
value describe the loaded snapshot. Unknown defaults and unevaluated
settings are labelled explicitly. **View Nix** shows supplied source as
plain text. Press Escape in the inspector to return to its button.

**Review changes** asks the host for a preview of the changed paths.
A diff and plan digest must both be present for a review. Inspect the
diagnostics separately. A preview alone says nothing about validation,
a running system or approval to write. **Cancel review** aborts the
browser request and keeps the draft. It makes no claim about server task
termination. Editing invalidates the preview. **Discard draft** restores
the machine’s saved controls after confirmation. Navigation retains drafts
by machine in memory. **Close workspace** asks before discarding pending work across
machines. The browser may show its own warning on reload or close. Forced
session termination clears all panels.

With plan access, **Review files** requests a second review bound to the
project files. This digest covers the whole project write. The source digest
above covers only one generated module. Compare the before and after Nix source. With write access,
**Accept and save** rechecks the plan and publishes it without activation.
For an interrupted write, keep the same session and use **Resume accepted
save** only for that proposal. After external changes, restart the server
and review again.

## Integration

Bundle editor.js after the host script and
editor.css after the application stylesheet. The
host supplies the `hub` Wasm exports, a hidden section with id `editor`
and an authenticated `editorRequest(machine, changes, signal)` adapter.
Dispatch `haenix-edit` on window with `detail.machine` and `detail.section`.
Dispatch `haenix-disconnect` when leaving the session to forget all panels.
Each session serves one project. Use **Close workspace** before changing folders.

* Dispatch `haenix-select` with `{machine}` when the hub selects a machine.
  The editor emits `haenix-draft` on window for the selection and subsequent
  transitions with `detail` of `{machine, count, changes, digest}`. Changes is
  a plain object of string values. The digest is null until explicit review.
* Dispatch `haenix-invalidate` with `{machine}` on file, pin or target drift.
  Omit the machine for project-wide drift. This aborts previews and freezes
  dirty controls until a confirmed reload. Clean panels reload immediately.
* Dispatch `haenix-saved` with `{machine, digest}` on confirmed save using
  the original preview digest. A matching review reloads the saved baseline.
  A different current draft stays visible and requires a guarded reload.

The adapter receives an empty object on load and a sparse map of path to
string on review. It returns fields, a string diff, a nullable digest and
a list of diagnostic strings. Each field supplies a path, label, saved
string, ordered string choices and nullable defaultValue, effective and
source strings. The pair `["false", "true"]` denotes a checkbox. Empty
choices and unrecognized saved values are inspect-only unless the service
explicitly supplies `kind: "text"` for a single-line input. A supplied
`systemInspector` can render the time zone inspector from `data.inspector`.
Its live preview cannot set the reviewed digest. The native service
owns path authorization, input validation, preservation of untouched source,
redaction and generation of the digest. When `settingsOnly` is true, `diff`
contains typed setting changes. Full file review requires planning permission.

Run `nix develop -c bash tests/editor.sh` from the root. It runs the
Blood tests, builds Wasm and checks keyboard
use, source inspection, cancellation, diagnostics, draft isolation and a
360 px viewport in Chromium. The browser harness controls response order
with a test adapter. It does not exercise the native transport or run Nix
evaluation on the edited draft.
