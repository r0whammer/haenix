# Inspecting a system edit

Choose **Time zone** in a machine’s settings. The menu supports UTC,
Europe/Berlin and America/New_York. Host name and state version are
read-only. Unsupported zone strings and state versions outside the
two-digit year and month format stay in the managed input and are
hidden in the inspector. Editing a zone retains the original input
version, including the smaller v1 machine record.

Open **View Nix** to see the numbered renderer lines. The highlight
follows the time zone. For the homelab example, changing UTC to
Europe/Berlin changes the generated `lib.mkDefault`. A trusted
evaluation of the saved example reports America/New_York. The local
definition takes priority over the generated default. **Follow
definition** opens that saved definition without changing the draft.
Escape closes the inspector and returns focus to **View Nix**.

The generated module and flake excerpts come from the in-memory
renderer. The managed input view projects only the selected fields.
The local view shows a normalized definition only when the trusted
saved evaluation identifies that machine’s local module as the sole
winning source and the value is supported. It never reads handwritten
text for display. An expression can produce the displayed value.
Comments, syntax and other definitions stay private and untouched.

A pending source preview has no new evaluation result. Saved results
are stale for an edited draft. Without trusted evaluation the effective
value is unavailable. No running generation is queried by this view.

Run `nix develop -c bash tests/inspector.sh` from the repository root.
The isolated Chromium harness exercises the inspector at 360 and 1280
pixels with native renderer output and a trusted saved Nix evaluation.
It bypasses HTTP and supplies both snapshots directly to the DOM adapter.
