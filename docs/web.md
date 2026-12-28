# Local machine workspace

For automatic sign-in, use the [graphical launchers](graphical.md#browser). The manual launcher below is for choosing your own tab or port. A session is a temporary connection to one local project. The session key grants this tab the permissions selected in the terminal. No account is required.

On Ubuntu x86-64 with flake-enabled Nix, start from the Haenix checkout root.
Use a Linux checkout under WSL. Select an empty directory, a standalone flake for [adoption](setup.md), or a trusted project containing
a [v1](decisions/0002-managed-input.md), [v2](decisions/0025-managed-v2.md) or [v3](decisions/managed-v3.md) `haenix.json` file.

```bash
nix develop -c bash scripts/web.sh /absolute/path/to/project
```

Use `nix develop -c bash scripts/web.sh /absolute/path/to/project 0 --allow-plan`
to include pending project files and enable project review. The default
session can inspect machines and [preview in-memory edits](editor.md)
without obtaining a project plan. The hub shows the scope granted by the
launcher. A planning grant alone does not authorize saving or switching.

For a disposable writable project, run the following in Bash.

```bash
project=$(mktemp -d)
nix develop -c bash scripts/web.sh "$project" 0 --allow-plan --allow-write
```

On an empty directory, open **New project**. Select the evaluation machine and review the initial files before accepting. Subsequent edits use **Review files** and **Accept and save**. Saving changes only the approved project files. Changes to account roles or new accounts also require `--allow-admin`. A handwritten flake may need explicit imports. Review these manually.

The [All options editor](options.md) supports search, guided fields, blocks and complete Nix modules. Saving these definitions requires `--allow-options` in addition to planning and writing. Only give this grant to someone trusted to author arbitrary Nix, including privileged settings.

Use `--trust-evaluation` separately to [inspect saved Nix values](editor-evaluation.md) on a trusted, store-safe project. Nix can copy source files into its store. Keep secrets outside the project. This switch does not grant permission to write.

For [saved validation](compute.md), `--trust-evaluation` enables **Evaluate**.
Add `--allow-build` to enable **Build** for eligible targets. This can consume
substantial time and store space. The launcher rejects a build grant without
evaluation trust. Neither flag grants project writes or activation. The
[switch panel](switch.md) needs an independently authorized guest worker.
The ordinary launcher starts without one.

The locked development shell builds the native transport and a freestanding
Blood/Wasm module. The first run downloads tools. The launcher packages just
the server, runner, five local web assets and server-side catalog in a private temporary directory.
It does not need a CDN, the wireframes or a browser extension.

1. Wait for the loopback address. Open that exact `http://127.0.0.1:PORT/`
   address in a current browser on the same computer. Keep the terminal open.
2. Open the printed session file in a trusted local viewer without autosave
   or history. Copy its 64 characters into **Session key** and press Enter.
   Clear the clipboard. Keep this file private and out of the checkout,
   shell commands, logs and URLs. The server authorizes anyone with the key
   who can send requests locally.
3. Check the project name and use the machine selector. The snapshot lists
   managed names or an input-only preview. **Refresh** requests the current
   server snapshot again. A save also refreshes the snapshot. Restart to
   pick up external changes.
4. **Disconnect** clears the page and its in-memory key. Reload also requires
   reauthentication. Closing a tab leaves the process available to other
   tabs. Press Ctrl+C in the launching terminal to shut down, invalidate the
   session and remove temporary files. A forced kill may leave files in
   `/tmp`. Check the process is stopped before removing its private directory.

## Machine hub

The launcher selects one project. The rail and configuration rows open the
selected machine’s editor when installed. Route nodes open Caddy or Jellyfin.
The proposed map includes unsaved changes to service selection, exposure and
the Caddy domain. Without a domain it shows the direct Jellyfin port. With a
domain it shows Caddy and its loopback upstream. Active endpoints stay
unknown. Only a confirmed observation for this machine can supply an active
generation. Switching machines or refreshing clears the prior observation.
**View Nix** identifies managed or proposed files and user-owned override
paths. It does not read out source or claim an override took effect. Escape
closes the inspector and returns focus to its toggle.

**Review changes** lists project-wide file paths from the native preview.
A manual flake suggestion is separate from the file count. Returning to
Overview or refreshing the same snapshot preserves an open review.
The unsaved count describes settings for this machine, separate from those
project files. **Review draft** opens the editor at the first changed section.
A draft always starts at Review, even when an earlier operation is in progress.
With no pending draft, **View operation** focuses the reported validation,
switch or verification stage. It never retries an interrupted command or
grants approval. Without an observation the hub offers only available review
actions. The editor offers [review and recovery](review.md) for an
interrupted save in the same session.

The editor integration listens on `window` for `haenix-edit` with
`detail.machine` and `detail.section` (system, services, people, caddy or
jellyfin). It reveals `#editor` when handling the event and clears its
in-memory state on `haenix-disconnect`. Each selection and successful refresh
emits `haenix-select` with the machine name (empty for an empty project).
The editor reports `haenix-draft` with machine, count, sparse string changes
and digest, and `haenix-saved` with machine and digest. No session key
travels in events.

## Troubleshooting

- The default port is assigned by the OS. An optional final argument selects
  a port from 1024 through 65535. On conflict, omit it and use the new address.
- If startup fails, check the directory, permissions and project input. The server
  accepts up to 256 machine names. Restore missing source assets from the
  same revision and rerun the command.
- If controls remain disabled, check JavaScript and WebAssembly support.
  For a version mismatch restart from one checkout and reload the printed
  address. If the key expires or is rejected, use the current session file.
- Under WSL the Windows browser must be able to reach the Linux loopback
  listener. Use a browser in Ubuntu if forwarding is unavailable. Keep the
  listener local.

## Verification

Run `nix develop -c bash tests/layout.sh` for the [responsive layout and
keyboard checks](layout.md), including both themes and the intermediate
route widths.

Run `nix develop -c bash tests/web.sh` separately from other Blood builds.
It runs the Blood tests, builds a fresh bundle and uses the locked Playwright
driver and Chromium headless shell against a disposable project. It checks
login, rejected credentials, UTF-8 labels, repeated reads, keyboard submission,
narrow layout, selection across refreshes, focus restoration, local requests,
shutdown and restart. The transport checks also reject unauthorized origins
and unsupported operations and exercise repeated Wasm events.

The browser passes label bytes to Blood one at a time. A state belongs to one
label and is discarded after at most 255 accepted bytes. No pointer, allocator
or imported host function is exposed. Blood decides the response view and
selection, route visibility, workflow step and navigation eligibility. The host handles fetch, event binding, JSON conversion and DOM text.
The key stays outside Wasm and persistent browser storage.
