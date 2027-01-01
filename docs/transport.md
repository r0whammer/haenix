# Local workspace transport

Use a trusted build of the workspace and a trusted local project. Start the
launcher as your ordinary user. [Graphical launchers](graphical.md) sign in
automatically. For manual access open the exact printed loopback URL and paste
the contents of the session file into the password field. Keep the file private.
Stop the launcher to revoke access. Restart to load changed project data.

## Native folder picker

The GTK and Windows hosts try the most recent folder on startup. If no folder
is available, they show the bundled picker without a server.
Only the native host selects a folder, using an OS chooser or a local history index.
It starts one child with `server ROOT ASSETS --desktop ACTION ACCESS` and passes
32 random bytes via a private stdin pipe. The host checks the child’s initial
loopback URL and hands off its in-memory key once. Subsequent output lines
on the private pipe can request a Mosh terminal. The existing HTTP checks
still apply. Close stops the worker. A forced host termination can leave an
orphan worker. Launched terminals have an independent lifetime.

Blood checks the requested layout and accepts only `read` or `edit`. Both allow
planning. Only edit permits reviewed guided saves. The native mode rejects
additional flags. A native library window can request isolated draft checks.
It cannot select a machine evaluation or activation worker.

For an empty folder or a [configuration library](composition.md),
`/api/machines` returns `library: true`. A library requires a planning grant
and accepts composition, discovery and launcher requests, including
separately scoped SSH inspection and Mosh access. Authenticated `POST /api/compose`
uses a single `X-Haenix-Compose` JSON header or an authenticated UTF-8 JSON
body for large accounts and profiles. A read returns the current
configuration, module and assignment views plus proposed Nix. The worker
owns the draft. Edits, undo, redo, review and save carry the current revision.
Only an edit-enabled worker can issue or accept a save approval. The approval
binds the root, prior file, proposed bytes and revision. Each save consumes it
and checks the on-disk file. A library has no machine-operation targets.

`POST /api/packages` uses `X-Haenix-Packages` with a query and offset. A
library with planning access can search up to 32 terms in 512 bytes. The
worker reads the pinned, bundled catalog once and returns up to 24 candidate
names and descriptions, the match count and the catalog size. This read
does not modify the draft, evaluate Nix or contact a package registry.

## Startup and scope

Build with `blood build haenix.transport.main -o "$out/server"` in the locked
shell. The launcher supplies `server PROJECT ASSETS SESSION_FILE [PORT [FLAGS...]]`.
Use the canonical absolute project directory, a separate trusted asset
directory and a new empty mode 0600 file in a private temporary directory
outside the project and Nix store. The launcher owns cleanup. Omit the port
or pass zero to let the kernel choose one. Explicit ports start at 1024.

The single-folder graphical launchers use `--composer --allow-plan`.
Only native library windows offer [SSH inspection](machine-inspection.md)
by default. For a trusted manual worker, `--allow-inspect` requires both
`--composer` and `--allow-plan`. This grant allows authenticated clients
to contact addresses in the current draft using local SSH identities. Leave
it off for previews. It grants no library writes or activation privileges.
The composer rejects machine-only folders and extra privileges such as
`--allow-admin`, `--allow-options`, `--trust-evaluation` and `--allow-build`.
The disposable desktop launcher uses `--guided-preview` for typed plans
and file review. The [Try Atlas launcher](graphical.md#disposable-browser-preview)
uses `--guided-sample` to also allow confirmed guided saves in its private
sample. Each flag must appear alone. Both deny every `/api/options` request,
including expression editing, and withhold administrator
grants, evaluation, builds and activation. The launcher supplies the
disposable root. The flag by itself does not isolate a project.
Without `--composer` a manually authenticated machine service can be opened
using **Open deployment console**. The [console](recovery.md) requires managed
machine details and never appears on automatic library startup.

`POST /api/rehearse` uses a single `X-Haenix-Rehearse` JSON header with
`action`, `revision`, `config` and `machine`. Use `status` first. The opaque
snapshot and serial from that response bind evaluate, build, boot and cancel
to one scope. If the page closes during launch, `dismiss` consumes that pending
serial even if it arrives first. The optional `downloads` flag defaults to false. Browser launchers
must grant `--allow-rehearsal` alongside `--composer --allow-plan` for execution.
The [guest](previews.md) uses packaged pins and generated modules only.

Startup reads up to 1 MiB of regular, non-symlink machine sources with
`haenix.project.open` and `haenix.project.load`. The session freezes the
project basename and up to 256 machine
names with their display metadata. The asset allowlist is `index.html` at `/`, `app.css`, `composer.css`, `host.js`,
`app.wasm` and `mark.svg`, each at most 8 MiB. The native handler checks the session's launcher permissions before project operations. The browser cannot select a different root, supply commands or attach an executor.

## Request boundary

The listener binds IPv4 loopback only. It prints the origin with a trailing
slash to stdout. The file receives 32 OS-random bytes encoded as 64 hex
characters. No cookie, URL parameter or command-line argument carries the key.
The key carries all launcher grants for this server's lifetime. Closing a tab or clearing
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

For machine API clients the same endpoint also returns the branch label (empty when unavailable), read-only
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
fields, transfer encoding, bodies on routes other than `/api/options` and `/api/compose`, and unknown routes. Denials return
403 or close the connection. Responses disable caching, cross-origin resource
sharing, framing and referrers. CSP restricts scripts, Wasm and connections to
the serving origin. No CORS permissions are granted.

`POST /api/compose` accepts an optional body of 2 to 131,072 bytes when
`Content-Type: application/json` and a single decimal `Content-Length` are
present. A body and a payload header cannot be combined. The same origin,
authorization and capability checks apply to either representation.

`POST /api/options` accepts a UTF-8 JSON body with one `Content-Type: application/json`
and one decimal `Content-Length` between 2 and 2,097,152 bytes. It requires the
same exact host, origin and session and rejects payload headers. The server
loads the public catalog from the trusted bundle on first search. The files
are outside the static asset allowlist. The [options API](options.md) can
search, list a machine's definitions and logins, or check an expression.
Review requires `--allow-plan`. Saving or resuming also requires `--allow-write`,
`--allow-options`, the current definitions revision and the exact reviewed
approval. This grant permits arbitrary Nix, including privileged configuration.

The following machine API and launcher POSTs require the same origin and session checks. Each accepts only its own payload header, limited to 4096 ASCII bytes. A session grants access to anyone holding its key on the trusted local host.

- `/api/mosh` takes `X-Haenix-Mosh` with a registered address, current
  revision, numeric request ID, SSH choices and optional UDP port or range.
  Library clients can request `preview`. Only a native launcher advertising
  a terminal can request `open`. The worker sends validated arguments over
  its private output pipe. The host selects the program and reports process
  startup by request ID. The WebView cannot supply an executable, a shell
  fragment or a remote command. The external terminal owns authentication
  and the interactive session, including on read-only folders.
- `/api/inspect` takes `X-Haenix-Inspect` with the registered host, draft
  revision and one action. Only `connect` takes SSH settings. `refresh`
  repeats the fixed probe, while `disconnect` and `forget` are local.
  The worker serializes these requests with edits and bounds SSH run time
  and captured bytes. Neither raw SSH output nor credentials cross this API.

- `/api/preview` accepts `X-Haenix-Preview` with the selected machine and up to 32 unique edits. The [editor](editor.md) renders proposed changes in memory. Only `--trust-evaluation` allows native Nix evaluation of saved values. Offline Nix is not a sandbox.
- `/api/host` requires the internal `--browser-host` grant. The only accepted `X-Haenix-Host` values are `open`, `close`, `light`, `dark` and `system`. The server relays these fixed messages to the Windows launcher on its private stdout pipe. This grants no project operations.
- `/api/plan` takes no payload. Without `--allow-plan` it returns a denial. Otherwise it returns the [project plan](mcp.md) at snapshot time.
- `/api/review` accepts `X-Haenix-Review` containing an action, typed edit request and approval. Review requires plan scope and returns full before and after content of changed files. Saving or resuming requires `--allow-plan --allow-write` and a matching digest. Account creation and role changes also require `--allow-admin`. A source preview digest cannot authorize file changes.
- `/api/operations` accepts one authorized name in `X-Haenix-Machine`. Unobserved generations remain unavailable. The browser server starts without a deployment worker.
- `/api/compute` uses `X-Haenix-Compute` for [saved validation](compute.md). Evaluation requires `--trust-evaluation`. Building also requires `--allow-build`. A managed correction requires write scope and its own review.
- `/api/switch` accepts `X-Haenix-Switch` for [status or confirmation](switch.md). Confirmation alone cannot authorize or execute an activation.
- `/api/recovery` accepts `X-Haenix-Recovery` for [recovery review](recovery.md). A rollback request needs separate worker authorization.

Restart after external edits. Saving refreshes the snapshot. An interrupted edit can be resumed with the original draft and approval while the server retains them. Never treat a dropped response as proof that no files changed.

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
