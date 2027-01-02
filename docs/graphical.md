# Graphical workspaces

## Start with a workspace

From a trusted checkout, choose **Run native GUI** or run `./scripts/native.cmd`.
The same command launches the build for the host. The first build downloads tools.

- **Windows x64** uses Windows PowerShell, `curl.exe`, `tar.exe` with XZ support,
  the .NET Framework compiler, Visual Studio 2022 C++ Build Tools, the Windows
  SDK and the WebView2 Runtime. The first build downloads about 1 GiB.
  The script checks [Blood, LLVM and WebView2 SDK archive hashes](../THIRD_PARTY_NOTICES.md#windows-development-build)
  and caches each version under `%LOCALAPPDATA%\Haenix\tools`.
  The app and its companion files live together under `%LOCALAPPDATA%\Haenix\builds`.
  Both the window and the Blood backend run on Windows. Only the optional
  [guest preview steps](previews.md) use Nix in WSL Ubuntu.
  Use local drive folders. The picker excludes UNC shares, mapped drives and
  drive roots. Use the exact case of machine folders and module names.
- **Graphical Ubuntu x86-64** uses Nix with flakes enabled and the locked
  GTK 4 and WebKit packages. The launcher removes the temporary build on exit.
  Other operating systems and architectures are unsupported.

On first launch, choose **Create configuration** and select an empty folder.
The [composition editor](composition.md) opens immediately. A folder can hold
several configurations. Combine setups in **Compose**, inspect services and
routes in **Network**, then review the Nix before saving. Machines are
optional. **Open folder** reads a saved `haenix.nix` library. The picker
skips old machine projects and standalone flakes when resuming recent folders.
It removes their entries from recent history without modifying the directories.
To start over, use a separate empty directory.

Select **Open read-only** before choosing a folder to withhold writes. Otherwise
you can review and accept guided file changes. Opening a folder never authorizes
administrator changes, custom Nix edits, evaluation of the folder or activation.
Explicit guest checks can evaluate and build generated drafts in either mode.

While a save is in progress, wait for the result before closing.
**Folders** stops the current worker and returns to the folder picker.
Only saved edits survive. The last five successful folder paths are kept on this
computer in `%LOCALAPPDATA%\Haenix\recent.txt` or `$XDG_STATE_HOME/haenix/recent.json`
(default `~/.local/state/haenix/recent.json`). On launch the app rechecks the
most recent folder and opens it automatically. It restores edit access only
when the matching path was saved with edit access in the adjacent
`last-edit.txt` (Windows) or `last-edit` (Linux). Older entries open read-only.
If the folder is unavailable, choose another folder. **Clear recent list**
clears these preferences without modifying the folders.

Run `./scripts/native.cmd -SmokeTest` to compose, save and reopen a private library,
switch between Jellyfin and a static page, and verify the saved connection read-only.
It supplies a disposable path in place of
the OS picker. On Windows `./scripts/native.cmd -BuildOnly` prints the executable path.

The following sample and single-folder commands run from the checkout root
on graphical x86-64 Ubuntu or WSLg.

## Disposable browser preview

For **Try Atlas**, use a reviewed, committed checkout on disposable x86-64
Ubuntu with Nix, Bubblewrap, `setpriv`, unprivileged user namespaces and
Wayland or WSLg. Run `bash scripts/preview.sh` as an ordinary user. Compare
the printed commit with the authorized revision. The trusted supervisor
checks its own bytes against `HEAD` and checks the toolchain files against
pinned hashes. Review those files and renew the pins together when updating
the toolchain. Only the two pinned flake files go to the host Nix evaluator.

The compiler, application and a fresh sandboxed Chromium profile run in
private Linux namespaces. The supervisor supplies a Git archive, read-only
tool dependencies and Ubuntu runtime libraries, a private writable sample
and a nested Weston display. The browser and server share private loopback.
They have no host home, checkout, Nix daemon, Windows browser or external
network. The [guided sample grant](transport.md#startup-and-scope) permits
reviewed saves. Inspect the printed scratch project during the session.

Close the tab or press Ctrl+C to remove the sample and preferences. A
forced supervisor loss can leave a private temporary directory behind.
The host supervisor, kernel and compositor remain trusted. Use a clean,
credential-free guest for unfamiliar revisions and discard it after the
exercise. Never run an unreviewed supervisor or authorize a supervised
exercise based on an automated check alone.

## Disposable desktop preview

Run `bash scripts/preview-desktop.sh` from a trusted Git checkout on graphical
Ubuntu or WSLg. The launcher prints the full commit and time to a connected
GTK 4 window. It builds the committed sources at `HEAD` with the locked flake.
Uncommitted edits are excluded. The launcher refuses to run if its own
contents differ from that commit. Check the printed revision before reviewing.

Choose **Essentials**, change **UTC** to **Europe/Berlin** and select
**Review**. Compare the saved and proposed versions of `haenix.nix`.
Choose **Undo** and confirm UTC returns.
The [guided preview](transport.md#startup-and-scope) withholds saves,
administrator changes, custom Nix, project evaluation, builds and activation.

Close the window or press Ctrl+C in its terminal to stop the session. Each
launch has a private project, theme and build directory under `$TMPDIR`
(default `/tmp`). The persistent sample and the browser shortcut are separate.
After a forced supervisor loss, processes and session data can survive.
The next launch checks the same temporary directory for abandoned sessions
and refuses to reuse them. Discard the review guest on forced loss or
cleanup failure. The launcher provides no sandbox or remote access.

Run `bash tests/desktop-preview.sh` from the committed checkout to exercise
two WebKit windows, compare all files with fresh Atlas output and check
normal close, cancellation, launch failure and a simulated abandoned session.

## Manual review

These Ubuntu commands open the same persistent Atlas library in either host.
The last command starts in a separate empty folder.

```bash
bash scripts/review.sh browser
bash scripts/review.sh desktop
bash scripts/review.sh desktop empty
```

The first launch creates a library in `$XDG_STATE_HOME/haenix/manual-review/library`,
defaulting to `~/.local/state/haenix/manual-review/library`. The optional
`empty` directory is beside it. Both folders persist. Close one host before
editing in the other. An old Atlas machine sample is ignored.

Try **Map** to inspect the Caddy to Jellyfin route. Open **Editor**, change the
time zone under **Essentials** and choose **Review**. Approve **Accept and save**
to write the library, then reopen it in the other host. These shortcuts grant
reviewed library saves only. `bash tests/manual-review.sh` checks both hosts
with isolated state and verifies an extra user file stays untouched.

## Native desktop

```bash
nix develop -c bash scripts/desktop.sh tests/fixtures/library
```

The launcher opens a standalone GTK 4 window with an ephemeral WebKit view. The window is restricted to the local workspace address and has no browser tabs or address bar. The first launch downloads GTK, WebKit and their GJS bindings from the locked flake.

WebKitGTK scales a page by the physical size of its monitor when GTK has no font DPI. WSLg reports a size of 0 mm for some monitors, which made the page disappear when the window moved. The host sets 96 DPI in that case and keeps any value that the desktop provides.

## Browser

```bash
nix develop -c bash scripts/browser.sh tests/fixtures/library
```

On WSL this opens your default Windows browser with your usual profile and pointer. A temporary launch page opens the project in a new tab. If your browser blocks the tab, select **Open workspace** within 90 seconds. You can close the launch page once your project opens.

Windows PowerShell interop, a registered HTTP browser and Windows access to WSL localhost are required. Use a trusted browser profile. To keep the project separate from your regular extensions, or if Windows cannot reach Ubuntu, run `HAENIX_BROWSER=isolated bash scripts/review.sh browser`. This is also the default outside WSL. The isolated launcher uses Chromium, Playwright and a cursor theme from the locked flake.

## Single-folder launchers

One launch gives a window or tab temporary access to one local project. It needs no online account. The editor footer identifies read-only access. The launcher supplies a new private key automatically. The saved project remains on disk after the key expires. Unsaved edits live only in the current tab.

Keep the launching terminal open. Reopen after external edits. After a browser reload or **Close workspace**, relaunch Haenix to reconnect. Closing the desktop window or isolated browser tab stops the server. The Windows tab asks the launcher to stop when you close it or disconnect. If the browser crashes or the terminal stays open, press Ctrl+C there to revoke access.

## Shared workspace

Use **Theme** in the header to select **Light**, **Dark** or **System**.
Both launchers remember the same preference across folders.

Both commands build the same native Blood server and the same Blood/Wasm module. The native core owns drafts, review and saving. Wasm checks the response and folder label. HTML and CSS define the layout, and JavaScript connects controls to the DOM. Font metrics and built-in controls can differ between engines.

The server listens on an available loopback port. The desktop and isolated browser launchers pass the key through standard input. The Windows launcher creates a private temporary page under your Windows account’s local application data. It passes the key directly to the new tab at the exact loopback origin, then removes the file on connection, timeout or normal exit. Never share a launch page. The key stays out of URLs and command arguments.

Use `--allow-write` after the directory for reviewed library saves. The default is read-only. For another browser or a manually chosen port, use [the manual launcher](web.md).

With a display available, run `nix develop -c bash tests/gui.sh`. Both hosts open the sample library, inspect the service map, change the theme and review a time zone edit. The sample stays unchanged.

Run `nix develop -c bash tests/web.sh` to check the temporary page in headless Chromium. It exercises automatic and blocked launches, permissions, theme changes, map navigation, disconnect and tab closure. It substitutes a disposable browser for the Windows shell association.
