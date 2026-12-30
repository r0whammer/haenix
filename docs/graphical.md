# Graphical workspaces

## Start with a workspace

From a trusted checkout, choose **Run native GUI** or run `./scripts/native.cmd`.
The same command launches the build for the host. The first build downloads tools.

- **Windows x64** uses Windows PowerShell, the .NET Framework compiler, 7-Zip
  in its standard location, Visual Studio 2022 C++ Build Tools, the Windows SDK
  and the WebView2 Runtime. The script verifies pinned Blood, LLVM and WebView2
  SDK archives and caches them under `%LOCALAPPDATA%\Haenix\tools`.
  The app and its companion files live together under `%LOCALAPPDATA%\Haenix\builds`.
  Both the window and the Blood backend run on Windows. WSL and Nix are unnecessary.
  Use local drive folders. The picker excludes UNC shares, mapped drives and
  drive roots. Use the exact case of machine folders and module names.
- **Graphical Ubuntu x86-64** uses Nix with flakes enabled and the locked
  GTK 4 and WebKit packages. The launcher removes the temporary build on exit.
  Other operating systems and architectures are unsupported.

On first launch, choose **Create configuration** and select an empty folder.
The [composition editor](composition.md) opens immediately. A folder can hold
several configurations. Add modules and review the Nix before saving. Machines
are optional. **Open folder** reads a library or an existing
[supported machine project](project-opening.md).

For the machine editor, choose **Create a machine flake instead** in a fresh
folder, or **Import existing flake** to add machine modules alongside a
standalone flake after review. Check the suggested imports yourself. The
machine setup guide uses evaluation-only hardware.

Select **Open read-only** before choosing a folder to withhold writes. Otherwise
you can review and accept guided file changes. Opening a folder never authorizes
administrator changes, custom Nix edits, evaluation, builds or activation.
The native picker omits the options catalog. For explicit extra capabilities
use the Ubuntu launchers below with a trusted folder.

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
check its service connections, and verify a machine time zone edit after reopening read-only.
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

Open **Atlas → System**, change **UTC** to **Europe/Berlin** and choose
**Review changes** then **Review files**. Expect one changed file. Open
`machines/atlas/generated.nix` and compare the old and new defaults. Choose
**Cancel review** and **Discard draft**, then confirm UTC returns.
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

These Ubuntu review commands open the same persistent Atlas sample in either host. The setup command opens a separate empty folder.

```bash
bash scripts/review.sh browser
bash scripts/review.sh desktop
bash scripts/review.sh desktop setup
```

The first launch creates a sample in `$XDG_STATE_HOME/haenix/manual-review/atlas`, defaulting to `~/.local/state/haenix/manual-review/atlas`. The terminal prints the actual path. The setup guide uses the sibling `setup` directory. Both directories survive closing the app. New sessions reopen existing files without resetting them. Close one host before changing the same project in the other. Reopen to pick up external edits.

1. Check the Caddy to Jellyfin route, then open **View Nix**. The machine uses evaluation-only hardware. No running generation is expected.
2. Open **People & homes**, select Owen and turn off htop. Switch to Mira and check that her programs are unchanged.
3. Choose **Review changes**, then **Review files**. Check the machine module. Cancel to keep editing or choose **Accept and save** to update the sample.
4. Reopen in the other host and check the saved setting. Try the setup shortcut to create your own evaluation machine.

The shortcuts grant planning, reviewed file writes and custom Nix edits (`--allow-plan --allow-write --allow-options`). Review unfamiliar expressions carefully before saving. The shortcuts withhold administrator grants, Nix evaluation, builds and activation. To test with a fresh state directory without losing existing work, run `XDG_STATE_HOME=$(mktemp -d) bash scripts/review.sh desktop`. For the automated validation and disposable guest path, see the [workflow lab](workflow.md).

Run `bash tests/manual-review.sh` in a graphical Ubuntu session to check both hosts with isolated state. It seeds Atlas once, adds a handwritten override in that disposable copy, verifies the override survives reopening, then opens the empty setup guide in each host.

## Native desktop

```bash
nix develop -c bash scripts/desktop.sh tests/fixtures/v2 --allow-plan
```

The launcher opens a standalone GTK 4 window with an ephemeral WebKit view. The window is restricted to the local workspace address and has no browser tabs or address bar. The first launch downloads GTK, WebKit and their GJS bindings from the locked flake.

WebKitGTK scales a page by the physical size of its monitor when GTK has no font DPI. WSLg reports a size of 0 mm for some monitors, which made the page disappear when the window moved. The host sets 96 DPI in that case and keeps any value that the desktop provides.

## Browser

```bash
nix develop -c bash scripts/browser.sh tests/fixtures/v2 --allow-plan
```

On WSL this opens your default Windows browser with your usual profile and pointer. A temporary launch page opens the project in a new tab. If your browser blocks the tab, select **Open workspace** within 90 seconds. You can close the launch page once your project opens.

Windows PowerShell interop, a registered HTTP browser and Windows access to WSL localhost are required. Use a trusted browser profile. To keep the project separate from your regular extensions, or if Windows cannot reach Ubuntu, run `HAENIX_BROWSER=isolated bash scripts/review.sh browser`. This is also the default outside WSL. The isolated launcher uses Chromium, Playwright and a cursor theme from the locked flake.

## Single-folder launchers

One launch gives a window or tab temporary access to one local project. It needs no online account. The header shows whether you can save. The launcher supplies a new private key automatically. The saved project remains on disk after the key expires. Unsaved edits live only in the current tab.

Keep the launching terminal open. Use **Refresh** inside the workspace to read the current snapshot. After a browser reload or **Close workspace**, relaunch Haenix to reconnect. Closing the desktop window or isolated browser tab stops the server. The Windows tab asks the launcher to stop when you close it or disconnect. If the browser crashes or the terminal stays open, press Ctrl+C there to revoke access.

## Shared workspace

Use **Theme** in the header to select **Light**, **Dark** or **System**.
Both launchers [remember the same preference](hub.md#appearance) across projects.

Both commands build the same native Blood server and the same Blood/Wasm module. Wasm runs the control logic. HTML and CSS define the layout, and JavaScript connects controls to the DOM. Font metrics and built-in controls can differ between engines.

The server listens on an available loopback port. The desktop and isolated browser launchers pass the key through standard input. The Windows launcher creates a private temporary page under your Windows account’s local application data. It passes the key directly to the new tab at the exact loopback origin, then removes the file on connection, timeout or normal exit. Never share a launch page. The key stays out of URLs and command arguments.

Pass [server permissions](web.md) after the directory. The default is read-only. For another browser or a manually chosen port, use [the manual launcher](web.md).

With a display available, run `nix develop -c bash tests/gui.sh`. Both hosts open a disposable v2 project, inspect module paths, review the file list, select Bob and preview enabling Git. The test checks the resulting diff and verifies that the project stays unchanged.

Run `nix develop -c bash tests/web.sh` to check the temporary page in headless Chromium. It exercises automatic and blocked launches, permissions, theme changes, refresh, disconnect and tab closure. It substitutes a disposable browser for the Windows shell association.
