# Graphical workspaces

Use the locked shell on x86-64 Ubuntu with a graphical session or WSLg. Run from the Haenix checkout root. Replace the fixture with a trusted project directory to inspect your own machines.

## Native desktop

```bash
nix develop -c bash scripts/desktop.sh tests/fixtures/v2 --allow-plan
```

Blood builds a Linux executable in a temporary directory. It runs GTK dialogs through the pinned Zenity package. Select a machine and choose **Open** to see its module paths. **Review changes** shows the project file list and plan digest. **Refresh** rereads the directory. Omit `--allow-plan` for metadata only. The desktop opens no server and has no session key, editor, write or activation command.

## Browser

```bash
nix develop -c bash scripts/browser.sh tests/fixtures/v2 --allow-plan
```

The first launch downloads Chromium and the Playwright driver from the locked flake. The launcher starts the local Blood server on an available loopback port, opens an isolated Chromium context and submits the private key once to the original address. The browser driver reads the key through standard input. Keep the terminal open. Closing the workspace tab stops the server and removes the temporary files. After disconnect or reload, close the tab and launch again for a fresh session.

Pass [server permissions](web.md) after the directory. The default is read-only. For another browser or a manually chosen port, use [the manual launcher](web.md).

To check automatic sign-in with a display available, prefix the browser command with `HAENIX_BROWSER_SMOKE=1`. It exits after the authenticated workspace becomes visible. The desktop selection and authorization tests run with `nix develop -c bash tests/check.sh`.
