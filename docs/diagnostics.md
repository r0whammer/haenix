# Bounded Nix diagnostics

Call `haenix.diagnostic.evaluate(root, name)` with a trusted, authorized flake directory and a machine name. It requires only the Blood process capability. The caller owns project authorization and staging of the draft. The operation takes no expression, flags, executable, environment or source mapping from a client.

The returned JSON-encodable `Report` contains an optional `draft` and a list of diagnostics. Use the same report for display and operation records. A diagnostic carries a stable `code`, `stage`, `severity`, fixed message and suggested `action`, plus optional `optionPath`, project-relative `file` and `span`. A span is a one-based point at the assignment reported by Nix. Discard stale results when the draft changes. Never append child streams, parser errors, native paths, settings or command lines to the report or logs.

## Source identity

Nix flake metadata identifies the source. A local flake archive materializes lazy Git trees. If the two store paths disagree, the operation fails before evaluation. The evaluator selects the machine from that immutable store tree, including a validated flake subdirectory for Git projects. The draft is the SHA-256 digest of that store reference and machine selector. It identifies the evaluated source, including the lock file and any other files Nix included. It is absent on input or snapshot failure. Changes excluded by Git are invisible to flake evaluation. This identifier grants no write or activation authority.

All three subprocesses run offline with lock updates disabled, a 30 second deadline each and 1 MiB per stream each. Prime the locked inputs separately. This assumes trusted Nix code and the standard Linux Nix store. Reopening the snapshot as a path flake omits Git-specific metadata such as `self.rev`. Projects relying on that metadata can evaluate differently. The inspector retains its existing settings API and uses the same snapshot for exact source matching. Its successful settings contain values and should stay separate from diagnostic records.

## Supported checks

The fixed projection checks `networking.hostName`, `time.timeZone` and `system.stateVersion` against the module option types. An empty list means those checks passed. It says nothing about other assertions, the existence of a named time zone in tzdata, or build success.

- `InvalidType` and `InvalidValue` distinguish incompatible scalar types from rejected scalar values.
- `Conflict` requires disagreeing winning scalar definitions and a failed merge. No one file takes the blame.
- `LocalOverride` is informational. The local time zone must win alone. Disabling the local module in the same evaluation must leave the generated file as the sole winner with a weaker priority and a different value.
- Only exact generated or local module paths under the snapshot qualify for attribution. The diagnostic projection checks directory entries and regular files. Simple local attribute sets can supply a position. Function modules and ambiguous sources may have no position. Module metadata is advisory and cannot authorize file access.
- `EvaluationFailed` covers unclassified evaluation errors. Transport codes include `Unavailable`, `Io`, `Timeout`, `Truncated`, `Interrupted` and `InvalidResponse`. A nonzero status can appear in the fixed message. The adapter discards both streams on failure.

Use `haenix.diagnostic.input()` for rejected project input and `haenix.diagnostic.failure(.Build, reason)` for a bounded build operation's failure. A nonzero build exit maps to `BuildFailed`. This API performs no build or activation.

Run `nix develop -c bash tests/check.sh`. The Blood tests evaluate disposable locked projects, exercise subprocess failures and check serialized records. The test runner checks combined output for the synthetic marker.
