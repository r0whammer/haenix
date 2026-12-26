# Graphical workspaces

Use the locked shell on x86-64 Ubuntu with a graphical session or WSLg. Run from the Haenix checkout root. Replace the fixture with a trusted project directory to inspect your own machines.

## Native desktop

```bash
nix develop -c bash scripts/desktop.sh tests/fixtures/v2 --allow-plan
```

The launcher opens a standalone GTK 4 window with an ephemeral WebKit view. The window is restricted to the local workspace address and has no browser tabs or address bar. The first launch downloads GTK, WebKit and their GJS bindings from the locked flake.

## Browser

```bash
nix develop -c bash scripts/browser.sh tests/fixtures/v2 --allow-plan
```

The first launch downloads Chromium and the Playwright driver from the locked flake. Each session opens an isolated Chromium context.

## Shared workspace

Both commands build the same native Blood server and the same Blood/Wasm module. Wasm runs the control logic. HTML and CSS define the layout, and JavaScript connects controls to the DOM. Font metrics and built-in controls can differ between engines.

The launcher starts the server on an available loopback port. Each host reads the private key through standard input and signs in once at the original address. Keep the terminal open. Close the desktop window or browser tab to stop the server and remove temporary files. After disconnect or reload, relaunch for a fresh session.

Pass [server permissions](web.md) after the directory. The default is read-only. For another browser or a manually chosen port, use [the manual launcher](web.md).

With a display available, run `nix develop -c bash tests/gui.sh`. Both hosts open a disposable v2 project, inspect module paths, review the file list, select Bob and preview enabling Git. The test checks the resulting diff and verifies that the project stays unchanged.
