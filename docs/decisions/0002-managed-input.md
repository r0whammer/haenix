# 0002 — Versioned JSON input and native Nix output

**Historical decision.** [Native project storage](native-projects.md) supersedes the JSON file and ownership contract below. The typed model remains available in memory.

Accepted for M2 issue [#5](https://github.com/r0whammer/haenix/issues/5).

## Decision

Use a user-owned `haenix.json` as the source for managed settings. The [reference input](../../tests/fixtures/homelab.json) lives beside the portable Nix fixture so the latter can be tested on its own. The Blood API accepts the JSON string directly. Loading, planning and writing files are separate responsibilities.

JSON has a typed decoder in the pinned Blood standard library. It supports a small, explicit schema and requires no package dependency or evaluation of user code. Its lack of comments is a tradeoff. A handwritten Nix module remains the place for explanations and expressions. Parsing or rewriting arbitrary Nix would have to preserve comments, imports, evaluation and merge behavior. A second configuration language such as YAML would add another parser and coercion rules.

## Version 1

The root requires integer `version` equal to 1 and a nonempty `machines` array. Each entry requires exactly these string fields.

| Field | Contract |
| --- | --- |
| name | Unique, 1–63 ASCII bytes. Start with a lowercase letter, use lowercase letters, digits or hyphens, end with a letter or digit. Used as the configuration attribute, directory and hostname. |
| system | Only `x86_64-linux` for this fixture. |
| hardware | Only `evaluation-tmpfs`. Explicit opt-in to synthetic hardware. No installation support. |
| timeZone | A Nix string assigned with `lib.mkDefault`. A normal definition in the local module takes precedence. |
| stateVersion | Explicit NixOS state version string. Never derive this from the Nixpkgs release or advance it automatically. |

Reject unknown fields, duplicate machine names, unsupported versions and unsupported targets. Refuse ASCII control bytes below 32 except tab, LF and CR. Escape strings as data, including backslashes, quotes, dollar signs and line breaks. Keep paths literal and quote keyword attributes. Nix remains responsible for option semantics such as whether a time zone exists. Do not put credentials in any field.

Return modules in ascending ASCII machine-name order, then the flake. Each machine imports `./machines/<name>/generated.nix` followed by `./machines/<name>/local.nix`. Both are ordinary NixOS modules. Module priorities determine overrides. The flake uses the reference Nixpkgs URL. Its existing lock is external to rendering. Golden files use UTF-8, LF and one trailing newline. Changes to input semantics require an explicit version decision and migration tests.

## Ownership contract for #6

The renderer knows nothing about existing paths. Candidate bytes do not confer write permission.

| Path | Write policy |
| --- | --- |
| haenix.json | User input. Never rewritten as a side effect of rendering. |
| flake.nix | Offer a scaffolding candidate on creation. User-owned afterwards. Show any required import changes for manual review. |
| flake.lock | Managed by Nix in an explicit pinning operation. No implicit updates. |
| machines/<name>/local.nix | User-owned. A scaffold may offer an empty module at a missing path. Never replace or delete it. |
| machines/<name>/generated.nix | Eligible for regeneration only with matching ownership metadata and explicit approval. |

Reserve `.haenix/ownership.json` for versioned, Git-tracked metadata. Version 1 records a sorted list of project-relative managed paths and the lowercase SHA-256 hex digest of each last accepted file's exact bytes. For example, an empty manifest is `{"version":1,"files":[]}`. Each entry has `path` and `sha256`. No absolute paths, source contents, timestamps or credentials. This file detects drift and does not authorize writes.

The planner must reject missing or conflicting ownership for existing targets, invalid paths, symlinks, unexpected deletions and changed hashes. Recheck after review and update the manifest only as part of a recoverable accepted write. Treat renames and removals separately. See [decision 0003](0003-project-writes.md) for the implementation and its limits.
