# Graphical workspaces

Use the locked shell on x86-64 Ubuntu with a graphical session or WSLg. Run from the Haenix checkout root. Replace the fixture with a trusted project directory to inspect your own machines.

## Manual review

In T3 Code, **Run web GUI** and **Run native GUI** open the same persistent Atlas project. **Try project setup** opens a separate folder in the desktop app. The equivalent Ubuntu commands run the locked shell for you.

```bash
bash scripts/review.sh browser
bash scripts/review.sh desktop
bash scripts/review.sh desktop setup
```

The first launch creates a sample in `$XDG_STATE_HOME/haenix/manual-review/atlas`, defaulting to `~/.local/state/haenix/manual-review/atlas`. The terminal prints the actual path. The setup guide uses the sibling `setup` directory. Both directories survive closing the app. New sessions reopen existing files without resetting them. Close one host before changing the same project in the other. Reopen to pick up external edits.

1. Check the Caddy to Jellyfin route, then open **View Nix**. The machine uses evaluation-only hardware. No running generation is expected.
2. Open **People & homes**, select Owen and turn off htop. Switch to Mira and check that her programs are unchanged.
3. Choose **Review changes**, then **Review files**. Check the generated module and the managed input. Cancel to keep editing or choose **Accept and save** to update the sample.
4. Reopen in the other host and check the saved setting. Try the setup shortcut to create your own evaluation machine.

The shortcuts grant planning and reviewed file writes. They withhold administrator grants, Nix evaluation, builds and activation. To test with a fresh state directory without losing existing work, run `XDG_STATE_HOME=$(mktemp -d) bash scripts/review.sh desktop`. For the automated validation and disposable guest path, see the [workflow lab](workflow.md).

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

The first launch downloads Chromium and the Playwright driver from the locked flake. Each session opens an isolated Chromium context.

## Shared workspace

Use **Theme** in the header to select **Light**, **Dark** or **System**.
Both launchers [remember the same preference](hub.md#appearance) across projects.

Both commands build the same native Blood server and the same Blood/Wasm module. Wasm runs the control logic. HTML and CSS define the layout, and JavaScript connects controls to the DOM. Font metrics and built-in controls can differ between engines.

The launcher starts the server on an available loopback port. Each host reads the private key through standard input and signs in once at the original address. Keep the terminal open. Close the desktop window or browser tab to stop the server and remove temporary files. After disconnect or reload, relaunch for a fresh session.

Pass [server permissions](web.md) after the directory. The default is read-only. For another browser or a manually chosen port, use [the manual launcher](web.md).

With a display available, run `nix develop -c bash tests/gui.sh`. Both hosts open a disposable v2 project, inspect module paths, review the file list, select Bob and preview enabling Git. The test checks the resulting diff and verifies that the project stays unchanged.
