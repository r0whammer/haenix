# Local workspace transport

Use a trusted build of the workspace and a trusted local project. Start the
launcher as your ordinary user. Open the exact printed loopback URL and paste
the contents of the session file into the password field. Keep the file private.
Stop the launcher to revoke access. Restart to load changed project data.

## Startup and scope

Build with `blood build haenix.transport.main -o "$out/server"` in the locked
shell. The launcher supplies `server PROJECT ASSETS SESSION_FILE [PORT [--allow-plan]]`.
Use the canonical absolute project directory, a separate trusted asset
directory and a new empty mode 0600 file in a private temporary directory
outside the project and Nix store. The launcher owns cleanup. Omit the port
or pass zero to let the kernel choose one. Explicit ports start at 1024.

Startup reads up to 1 MiB of regular, non-symlink `haenix.json`, uses
`haenix.project.open` and `haenix.project.preview` for managed projects and
input previews, and freezes the project basename and up to 256 machine
names with their display metadata. The asset allowlist is `index.html` at `/`, `app.css`, `host.js`,
`app.wasm` and `mark.svg`, each at most 8 MiB. The request handler has only
network and clock capabilities. It cannot reopen a project, evaluate Nix,
write files, start processes or activate a configuration.

## Request boundary

The listener binds IPv4 loopback only. It prints the origin with a trailing
slash to stdout. The file receives 32 OS-random bytes encoded as 64 hex
characters. No cookie, URL parameter or command-line argument carries the key.
The key authorizes reads for this server's lifetime. Closing a tab or clearing
the field does not revoke a copied key.

All requests require exactly one Host matching `127.0.0.1:PORT`. Static GETs
are public on loopback. Machine discovery uses a bodyless
`POST /api/machines` with the corresponding exact HTTP Origin and
`Authorization: Bearer <session-key>`. POST makes the browser supply Origin
even for this read. The server compares the credential with Blood's
constant-time equality function. The original v1 fields remain available.

```json
{"version":1,"project":"lab","machines":["homelab"]}
```

The hub also receives the branch label (empty when unavailable), read-only
reason, proposed file paths in `changes`, a `manualFlake` flag and a `details`
array aligned by machine name. Each entry contains architecture, service
summary, proposed route and exposure, user count, managed status and relative
module paths. The response excludes file contents, plan approvals, storage,
user identities, credential references and arbitrary option text. Treat the
project, branch and route names as private session data. When the launcher
omits `--allow-plan` or planning fails, `changes` is null and `manualFlake`
is false. No target state or approved workflow is inferred.

The adapter accepts one HTTP/1.1 request per connection with at most 8192
header bytes. It rejects duplicate authority, origin, authorization or length
fields, transfer encoding, nonzero lengths and unknown routes. Denials return
403 or close the connection. Responses disable caching, cross-origin resource
sharing, framing and referrers. CSP restricts scripts, Wasm and connections to
the serving origin. No CORS permissions are granted.

The same authorization checks apply to two more bodyless POSTs.

- `/api/preview` accepts one `X-Haenix-Preview` header containing a machine name and an array of path and value changes encoded as JSON. The limit is 4096 ASCII bytes and 32 unique changes. The pure [editor](editor.md) compares generated modules in memory. It cannot evaluate Nix or inspect local overrides. Its source digest cannot authorize project writes.
- `/api/plan` returns the [shared plan response](mcp.md) computed at startup. It returns a denial by default. Launch with `scripts/web.sh PROJECT 0 --allow-plan` to grant the session access to the file list and review digest. Restart to refresh the snapshot. No endpoint accepts a root, command or approval.

## Limits and verification

Loopback HTTP assumes a trusted host, launcher, browser profile and asset
bundle. Other local clients can forge headers and still need the key. A
compromised user account, browser extension, prior service worker on a reused
origin or modified host script could steal it. Prefer the random port and a
clean profile. Never forward this listener. The server handles one connection
at a time with bounded nonblocking reads. Slow clients can delay service and
large writes may be dropped under backpressure. It provides no availability
guarantee against local peers.

Run `nix develop -c bash tests/check.sh` for Blood policy tests. With the web
bundle and browser packages present, `nix develop -c bash tests/web.sh` also
runs the transport harness. It serves a disposable test page with the actual
workspace Wasm. Chromium checks zero module imports, malformed and truncated
UTF-8, the 255-byte limit, source buffer reuse and 1,000 DOM events. Only
scalar byte and state values cross the ABI. No pointer or borrowed view
survives an event. Stable exported memory size checks growth, not the
absence of all browser heap leaks. The Node test driver stays outside the page.
