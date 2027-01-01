# Native Nix project storage

This replaces the on-disk input and ownership rules in [0002](0002-managed-input.md)
and [0025](0025-managed-v2.md). It implements part of [source preservation](https://github.com/r0whammer/haenix/issues/57),
[discovery](https://github.com/r0whammer/haenix/issues/58) and [option editing](https://github.com/r0whammer/haenix/issues/62).

## Files and authority

A single-machine project consists of `flake.nix`, `flake.lock`,
`machines/<name>/generated.nix` and `machines/<name>/local.nix`. Keep all
four in version control. Each additional machine has its own pair of modules.
The first module holds the declarations edited by guided controls. The second
is a handwritten override that Haenix never replaces. Both are ordinary Nix.
You can hand-edit either one and reopen the project.

The [loader](../../src/project.blood) discovers these machine directories
and parses the first module with the [Blood reader](../../src/source.blood).
It constructs a typed model for each session. JSON still carries requests,
drafts and test cases in memory. No project configuration or ownership
manifest is written in that format. The only Haenix journal is temporary
[write recovery](0003-project-writes.md) state.

For older projects, reopen the directory containing the native files. Any
existing `haenix.json` and `.haenix/ownership.json` stay untouched and are
ignored. Check for changes made only in the old input before archiving it.
A directory with only the old input must be rendered with the earlier
version first. Finish an interrupted write with the version that started it.
Keep credentials outside the project. Before opening a machine, the
reader checks both `generated.nix` and `local.nix` for literal strings
assigned to common credential names, including unrecognized inline imports.
Validation repeats this check on the exact module bytes before staging.
A match or an unparseable override blocks opening and publication. Empty
overrides and overrides containing only line comments remain readable. This check cannot detect every secret,
including arbitrary comments or computed values. Use runtime file references.

The previous renderer omitted credential
references, so the reader cannot recover them. A single Jellyfin instance
uses the editor ID `media`. Historical service IDs are absent from Nix.

## Supported edits

Opening and planning require no Nix evaluation. The reader recognizes a
literal hostname that matches the directory and a literal state version,
a plain or `lib.mkDefault` time zone, a direct Jellyfin enable boolean,
the scaffold's inline service and Home Manager modules, and the editor's
[option definitions](managed-v3.md). It bounds the machine source and
the editor projection to 1 MiB each and the inventory to 256 machines.

The [editor](../../src/source_edit.blood) uses source byte ranges for
hand-edited modules. It only regenerates a whole module when its previous
render matches the file byte for byte. Removing an option keeps other
imports in place. Edits that would reorder options across handwritten
imports require a manual change.

Inside a customized block, explicit Home Manager enable flags and the
Jellyfin data directory can still be changed individually. The reader
rejects additional settings alongside a simple Jellyfin toggle and
unsupported settings in the inline service block. For example, a
handwritten firewall port range cannot be summarized as local exposure.
The editor refuses compound replacements that would lose comments or
other settings. It parses the result and checks it against the requested
settings before review. Opening, cancelling and planning leave files
unchanged.

The current editor targets the x86-64 evaluation layout. These labels
describe the supported scaffold. Static discovery does not prove the
flake imports a module or identify real hardware. Other flake layouts
still require manual integration. Dynamic expressions, arbitrary import
graphs and all possible equivalent ways of spelling an option cannot be
edited through these controls. Use the source directly in those cases.
Trusted Nix evaluation remains the authority for merged values. The
example uses a synthetic root and must never be installed or activated.
