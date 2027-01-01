# From source to a build

## Read a project today

Run `haenix sources "$PWD"` for a directory or pass a canonical absolute
`.nix` filename. A directory selects `flake.nix`, falling back to
`default.nix` only when the flake is absent. The command reads the on-disk tree, including untracked
files. Use a stable, trusted snapshot. A concurrent writer could change a
path between metadata checks and the read. This is not a filesystem sandbox.

The JSON is an **over-approximation of some syntactic forms**. A call to
a shadowed `import` can be a false positive. A computed path can hide a
dependency. A repeated target produces another edge but is read only once,
so a cycle terminates. No store access, network, build or evaluation is needed.

| Report | Interpretation |
| --- | --- |
| `local` | Relative literal in an `import` or `builtins.import` call or a literal imports/modules list. Leading parent steps must stay under the entry directory. A path without a `.nix` suffix is tried as a directory with `default.nix`. |
| `cycle` | The edge belongs to a cycle in the discovered graph. A shared dependency alone does not form a cycle. |
| `dynamic`, `search`, `outside-or-unsupported` | Unresolved expression, search path or unsupported literal. No attempt to follow it. |
| `unavailable` | Missing, unsafe, unreadable or oversized child. |
| `unparsed` | The Blood reader rejected this file at zero-based `error_byte`. No edges were inferred from it. |
| `limited` | Traversal hit a limit. Even a report without this flag is incomplete by design. |

The limits are 64 KiB per file, 32 files and 256 edges. The report contains
relative filenames and parameter names. Treat those as potentially sensitive. An invalid root
or unreadable entry fails the command. There is no fallback to evaluation.
For a top-level function, `argument` names a positional parameter. Attribute
patterns expose `required`, `optional` and `accepts_extra`. The names describe
the function signature. Module systems may supply these arguments automatically.
Default expressions are never printed or evaluated. Computed imports, flake
inputs and observed dependencies are follow-up work.

## Preserve edits

The Blood reader already produces a normalized tree for block editing.
The new document pairs that tree with the unmodified input for exact
no-op reads. Reprinting the tree can change comments or formatting.
Do not use the printer for whole-file rewrites of user modules.

[Rowan](https://docs.rs/rowan/latest/rowan/) models immutable nodes and
tokens. [rnix](https://docs.rs/rnix/latest/rnix/) exposes Nix syntax, text
ranges and parse errors. For Blood, retain trivia and UTF-8 byte ranges in
a separate token layer so the public editor JSON stays stable. Require a
matching snapshot digest and non-overlapping ranges, splice edits from
the end, reparse and compare untouched byte spans. Preserve unsupported
input as read-only text. Test malformed input, nested interpolation,
indented strings, CRLF and multi-byte text before enabling writes.

An `import ./.` points to the sibling `default.nix`. Inside that file
the edge is a possible self-cycle. An `import ../.` resolves to the parent
directory's `default.nix` only when the parent stays inside the entry root.

## Probe a runtime

Run `nix develop -c bash tests/runtime.sh` on a trusted checkout to compare
all tracked Nix files plus four malformed inputs across Blood, Nix and Lix.
This optional check may fetch the pinned Lix package. It compares parser
acceptance only and checks both runtime probes with a fixed expression.

Both implementations install a command called `nix`. Select one with a
trusted PATH and require the matching identity. After building the CLI,
run these commands in the locked development shell.

```sh
./haenix runtime nix
lix=$(nix build --no-link --print-out-paths '.#lix^out')
PATH="$lix/bin:$PATH" ./haenix runtime lix
```

The probe checks the first line of the [version banner](https://lix.systems/install/)
and evaluates a fixed arithmetic expression with the existing offline JSON
adapter. Unknown runtime names exit with status 2. An unavailable or
mismatched Nix or Lix backend exits with status 1. An identified backend with a failed probe
reports both flags false. The flake flag only indicates the presence of
`builtins.getFlake`. It does not establish build support or authenticate a
binary. The command neither persists a selection nor changes other commands.

## Separate evaluation and store access

1. Run the same fixed parser corpus through Blood and the selected reference
   CLI. Classify differences by language version, experimental features and
   static checks. Parsing alone cannot certify that a module builds.
2. Introduce pure Blood evaluation behind a separate capability. Nix uses
   [call by need](https://nix.dev/manual/nix/development/language/evaluation).
   Test unused failures, recursive bindings and argument defaults before
   adding imports. Compare values, errors and string contexts, then record
   observed file reads against the immutable snapshot and target.
3. Keep builds on the selected CLI while comparing derivations and store
   paths. The [local daemon store](https://nix.dev/manual/nix/development/store/types/local-daemon-store.html)
   uses a Unix socket. Grant access only to the authorized build worker.
   Keep parsing and untrusted previews outside that boundary. Test daemon
   compatibility and substitution separately before replacing the CLI.
4. Reuse the same locked inputs, target system and sandbox policy in each
   comparison. Invalidate plans when any of these or the backend changes.
   Report missing capabilities explicitly. Never substitute another backend
   after approval.

These are design references. No upstream parser or store implementation
is incorporated.
