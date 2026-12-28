# Managed input v3 for Nix expressions

The [v2 fields](0025-managed-v2.md) cover guided settings. A machine in a
version 3 project can also carry an ordered `options` array. The array is
optional and omitted when empty. Each entry has three required strings.

| Field | Meaning |
| --- | --- |
| `user` | Empty for NixOS. A managed login on this machine selects that Home Manager profile. |
| `path` | A Nix attribute path, with quotes around names that contain dots. Empty for a complete module. |
| `value` | One complete Nix expression, including any comments. |

For example, these entries enable SSH, add a named host and configure a
session variable for Mira using her machine's host name.

```json
[
  { "user": "", "path": "services.openssh.enable", "value": "true" },
  { "user": "", "path": "networking.hosts.\"127.0.0.1\"", "value": "[ \"test.local\" ]" },
  { "user": "mira", "path": "home.sessionVariables.HOST", "value": "osConfig.networking.hostName" }
]
```

The first option change proposes a version 3 document. For version 1 this
includes adding the empty service and user arrays. Opening a project and
discarding a draft leave its version and bytes alone. Removing the last
entry leaves the project at version 3. Existing guided settings preserve
option entries and cannot write new expressions. The [proposal API](../../src/options.blood)
only replaces the selected machine's array. It retains the source text and
order of entries, including multiple modules for the same profile.

## Rendering

Each assignment becomes an imported module in the existing owned
`machines/<machine>/generated.nix`. Option values can use `config`, `lib`,
`pkgs`, `options`, `specialArgs` and `args` (the module arguments), plus
`modulesPath` for NixOS or `osConfig` for a Home Manager profile. A complete
module can request its own arguments and declare new options. Relative paths
resolve from the generated module's directory. The [renderer](../../src/render.blood)
keeps embedded string whitespace intact and ends trailing line comments
before closing generated delimiters.

The catalog helps find options. Paths from other modules are also accepted.
Definitions merge according to Nix module rules, including normal priority
and conflict checks. For example, setting a different value for an existing
normal-priority scalar can produce a conflict. Review priorities explicitly
in that case. The [reader](../../src/syntax.blood) checks syntax with bounds
of 2,048 bytes per path, 65,536 bytes per expression and a nesting limit.
The project input must fit in 1 MiB. Only trusted Nix evaluation can check
types, module arguments, availability and the merged result.

## Permissions and ownership

The graphical workspace requires `--allow-plan --allow-write --allow-options`
and [reviewed acceptance](0003-project-writes.md) to save option edits.
Arbitrary Nix can request administrative changes, even if the guided account
controls are disabled. Grant option editing only to people trusted to write
Nix for this project. Saving does not evaluate, build or activate it. Existing
flake files, locks and handwritten modules stay user-owned.

Treat every expression, comment and path as public source. Keep secrets on
the target and use the service's runtime credential file option. The reader
rejects literal strings assigned to common credential names. It cannot
identify every secret or determine what arbitrary Nix code will do.

Run `nix develop -c blood test -k haenix.options` for legacy migration, scope,
credential handling, guided edits and a disposable reviewed NixOS and Home
Manager evaluation.
