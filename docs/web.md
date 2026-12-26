# Local machine workspace

On Ubuntu x86-64 with flake-enabled Nix, start from the Haenix checkout root.
Use a Linux checkout under WSL. Select a trusted project directory containing
a [v1](decisions/0002-managed-input.md) or [v2](decisions/0025-managed-v2.md) `haenix.json` file.

```bash
nix develop -c bash scripts/web.sh /absolute/path/to/project
```

Use `nix develop -c bash scripts/web.sh /absolute/path/to/project 0 --allow-plan`
to include pending project files and enable project review. The default
session can inspect machines and [preview in-memory edits](editor.md)
without obtaining a project plan. Neither session can write or switch.

The locked development shell builds the native transport and a freestanding
Blood/Wasm module. The first run downloads tools. The launcher packages just
the server, runner and five local web assets in a private temporary directory.
It does not need a CDN, the wireframes or a browser extension.

1. Wait for the loopback address. Open that exact `http://127.0.0.1:PORT/`
   address in a current browser on the same computer. Keep the terminal open.
2. Open the printed session file in a trusted local viewer without autosave
   or history. Copy its 64 characters into **Session key** and press Enter.
   Clear the clipboard. Keep this file private and out of the checkout,
   shell commands, logs and URLs. The server authorizes anyone with the key
   who can send requests locally.
3. Check the project name and use the machine selector. The snapshot lists
   managed names or an input-only preview at startup. **Refresh** requests that snapshot
   again. Restart to see disk changes. This view cannot evaluate Nix, edit
   files or activate a system.
4. **Disconnect** clears the page and its in-memory key. Reload also requires
   reauthentication. Closing a tab leaves the process available to other
   tabs. Press Ctrl+C in the launching terminal to shut down, invalidate the
   session and remove temporary files. A forced kill may leave files in
   `/tmp`. Check the process is stopped before removing its private directory.

## Machine hub

The launcher selects one project. The rail and configuration rows open the
selected machine’s editor when installed. Route nodes open Caddy or Jellyfin.
The proposed map reflects the input, including Caddy’s loopback upstream.
Active endpoints and generations require target data unavailable here.
**View Nix** identifies managed or proposed files and user-owned override
paths. It does not read out source or claim an override took effect. Escape
closes the inspector and returns focus to its toggle.

**Review changes** lists project-wide file paths from the native preview.
A manual flake suggestion is separate from the file count. Returning to
Overview or refreshing the same snapshot preserves an open review.
Validation, switch and verification remain unavailable. Reconnecting starts
again at review. Interrupted writes still require recovery outside the hub.

The editor integration listens on `window` for `haenix-edit` with
`detail.machine` and `detail.section` (system, services, people, caddy or
jellyfin). It reveals `#editor` when handling the event and clears its
in-memory state on `haenix-disconnect`. No session key travels in events.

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
selection, route visibility and review eligibility. The host handles fetch, event binding, JSON conversion and DOM text.
The key stays outside Wasm and persistent browser storage.
