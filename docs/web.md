# Open a configuration in a browser

Use the [graphical launchers](graphical.md) for automatic access. The following
manual launcher lets you choose a browser tab or port. Run it from a Linux
checkout on Ubuntu x86-64 with flake-enabled Nix.

```bash
nix develop -c bash scripts/web.sh "$PWD/tests/fixtures/library"
```

That sample opens read-only. For a writable session, choose a private empty
folder or a saved configuration library. Port zero selects an available port.

```bash
project=$(mktemp -d)
nix develop -c bash scripts/web.sh "$project" 0 --allow-write
```

1. Wait for the loopback address. Open that exact `http://127.0.0.1:PORT/`
   address in a current browser on the same computer. Keep the terminal open.
2. Open the printed session file in a trusted local viewer without autosave
   or history. Copy its 64 characters into **Access key** and press Enter.
   Clear the clipboard. Keep this file private and out of the checkout,
   shell commands, logs and URLs. The server authorizes anyone with the key
   who can send requests locally.
3. Use the [composition editor](composition.md) to create configurations,
   assign machines and review changes. Saving writes only `haenix.nix`.
4. **Close workspace** clears the tab and its key. Stop the server with Ctrl+C
   to revoke access. Reopen after external changes.

The browser passes the folder label to the Blood/Wasm module as individual
bytes, bounded to 255 bytes. The native core owns drafts, review and writes.
The [transport guide](transport.md) covers authentication and the separate
machine API. Run `nix develop -c bash tests/web.sh` for browser acceptance.
