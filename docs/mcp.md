# Local read and plan tools

Start the native binary from a trusted launcher with one canonical absolute
project directory. For example, run these commands from the repository root
after building the CLI in the locked development shell.

```bash
./haenix plan "$PWD/tests/fixtures/v2"
./haenix mcp "$PWD/tests/fixtures/v2" --read-only
```

The second command waits for newline-delimited JSON on stdin. Remove
`--read-only` to allow plan previews. The same flag on `plan` exercises a
denial. A successful plan exits 0. An application failure exits 1 with a
JSON response on stdout. Invalid CLI syntax exits 2. The existing `open ROOT`
command prints only the workspace on success.

## Trust and scope

[The shared application layer](../src/access.blood) accepts a launcher-owned
principal and a typed request. It checks exact root equality and plan permission
before filesystem access. A principal can always read within its root. The
project API checks canonical paths, file kinds and source changes. Use a trusted,
stable local directory. Concurrent hostile changes, hard links and oversized
project files are outside this boundary. Treat project metadata, including Git
branch names, as public to the client. Keep secrets out of project inputs.

The party launching the process chooses its authority. Anyone with access to
the pipes can use that grant until EOF. Do not expose the process over a
network or let an untrusted client choose launcher arguments. The server has
filesystem and stdio capabilities. It calls only static project opening and
preview. No shell, Nix evaluation, write, validation or activation operation
is available. The trusted CLI `inspect` command remains separate.

## Wire format

The server implements the [2025-06-18 MCP lifecycle](https://modelcontextprotocol.io/specification/2025-06-18/basic/lifecycle)
and [tools](https://modelcontextprotocol.io/specification/2025-06-18/server/tools)
over stdio. Send one UTF-8 JSON-RPC object per line, up to 65,536 bytes before
LF. Wait for the initialize result and verify the selected protocol version
before sending the initialized notification. Example client messages follow.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"test","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":"two","method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"plan","arguments":{}}}
{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"read"}}
```

IDs are strings or signed 64-bit integers. The server handles one message
at a time, answers ping, ignores unknown notifications and discards an
unterminated final frame. Both tools accept omitted arguments or an empty
object. Paths, commands and permission flags are rejected. The static catalog
includes plan even when the principal lacks plan permission. Unknown tools
and invalid tool parameters return JSON-RPC error -32602.

For an existing managed project, supply an editor draft to compare a
[file review](review.md) with the CLI and MCP. Without arguments the plan
uses the saved Nix declarations. This example assumes the managed machine is atlas.

```bash
./haenix plan "$project" --draft '{"machine":"atlas","changes":[{"path":"time.timeZone","value":"Europe/Berlin"}]}'
```

```jsonl
{"jsonrpc":"2.0","id":5,"method":"tools/call","params":{"name":"plan","arguments":{"machine":"atlas","changes":[{"path":"time.timeZone","value":"Europe/Berlin"}]}}}
```

Use string values and at most 32 distinct editor paths in 4096 bytes.
Planning can model account changes. Publishing them from a browser still
requires the corresponding launcher grants. Neither interface accepts a
replacement input file or exposes the reviewed file bodies.

Tool results include identical JSON as text and as `structuredContent`.
Application failures set `isError` and return `ok: false` with a stable
`code` of `denied`, `unsafe_path`, `invalid_input`, `conflict` or `unreadable`.
Successful reads carry a [workspace](project-opening.md). Successful plans
carry the [preview approval digest](decisions/0003-project-writes.md),
ordered changed paths and a boolean `manual` indicating a proposed manual
flake edit. File bodies and the manual proposal stay local. The digest
binds the absolute project root, so compare interfaces on the same directory.

Run `nix develop -c bash tests/check.sh` for the Blood tests and
`nix develop -c bash tests/mcp.sh ./haenix` with a freshly built binary for
CLI and stdio parity on a disposable project.
