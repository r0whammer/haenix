# Terminal workspace

From the repository root in the locked Ubuntu shell, build the native Blood
entry and open the v2 example.

```bash
nix develop
out=$(mktemp -d)
blood build haenix.tui.main -o "$out/haenix-tui"
"$out/haenix-tui" "$PWD/tests/fixtures/v2"
```

Use a canonical absolute project directory. Add `--read-only` after it to
keep inspection available and deny plan requests. The launcher sets that
scope for the session. No command can change the root or grant permission.

Type one lowercase key and press Enter. The terminal keeps its normal line
editing and scrollback.

| Key | Action |
| --- | --- |
| `j`, `k` | Move to the next or previous machine, stopping at either end. |
| `i` | Inspect the selected machine's ownership and generated and local module paths. |
| `r` | Reread metadata and select the first machine. A failed read clears the selection. |
| `p` | Ask for a preview of the entire project. Type `y` and Enter to run it. Enter alone or any other response cancels it. |
| `q` | Quit from either prompt. End of input also quits. |

Inspection reads project metadata without evaluating Nix. Paths can describe
files that have yet to be created. Planning reads the current project again
and shows its digest, changed paths and any manual flake review requirement.
Reload after external edits. A denial or project error leaves the menu
available. Cancellation works before submission. A running preview is
synchronous. Neither operation writes files or activates a configuration.

## Verification

Run `nix develop -c bash tests/check.sh` for the Blood keyboard and error
tests. Run `nix develop -c bash tests/parity/check.sh` for the native
executables and Chromium. It requires the locked browser packages.

The parity harness uses one disposable copy of the combined fixture at the
same absolute path for every interface because the plan digest includes the
root. It compares the CLI, MCP tool result, authenticated browser request to
`/api/plan` and terminal transcript under both scopes. It starts a fresh
server for each scope and checks missing credentials separately. Chromium
exercises the HTTP endpoint from the workspace origin. This test does not
drive browser editor controls.
