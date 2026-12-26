# Reviewing settings in the web workspace

Open a machine’s settings. Use Space on a Git checkbox or the arrow keys
on an exposure menu. Each control edits just its own path, such as
`users.alice.programs.git` or `services.media.exposure`. Time zone and
unsupported values are read-only. The saved value, default and effective
value describe the loaded snapshot. Unknown defaults and unevaluated
settings are labelled explicitly. **View Nix** shows supplied source as
plain text. Press Escape in the inspector to return to its button.

**Review changes** asks the host for a preview of the changed paths.
A diff and plan digest must both be present for a review. Inspect the
diagnostics separately. A preview alone says nothing about validation,
a running system or approval to write. **Cancel review** aborts the
browser request and keeps the draft. It makes no claim about server task
termination. Editing invalidates the preview. **Discard draft** restores
the machine’s saved controls. Navigation retains drafts by machine in
memory until disconnect or reload. This editor has no write operation.

## Integration

Bundle [editor.js](../web/editor.js) after the host script and
[editor.css](../web/editor.css) after the application stylesheet. The
host supplies the `hub` Wasm exports, a hidden section with id `editor`
and an authenticated `editorRequest(machine, changes, signal)` adapter.
Dispatch `haenix-edit` on window with `detail.machine` and `detail.section`.
Dispatch `haenix-disconnect` when leaving the session to forget all panels.

The adapter receives an empty object on load and a sparse map of path to
string on review. It returns fields, a string diff, a nullable digest and
a list of diagnostic strings. Each field supplies a path, label, saved
string, ordered string choices and nullable defaultValue, effective and
source strings. The pair `["false", "true"]` denotes a checkbox. Empty
choices and unrecognized saved values are inspect-only. The native service
owns path authorization, input validation, preservation of untouched source,
redaction and generation of the exact diff and digest.

Run `nix develop -c bash tests/editor.sh` from the root. It runs the
[Blood tests](../web/editor_tests.blood), builds Wasm and checks keyboard
use, source inspection, cancellation, diagnostics, draft isolation and a
360 px viewport in Chromium. The browser harness controls response order
with a test adapter. It does not exercise the native transport or run Nix
evaluation on the edited draft.
