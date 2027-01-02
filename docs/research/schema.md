# Schema coverage on two pinned module systems

Use the [narrow projection](../../tests/schema/project.nix) for discovery experiments. Keep Nix authoritative for edits. Neither approach captured the port bound, and Clan's input annotations did not distinguish the read-only option. The extra freeform coverage alone does not justify importing the converter.

## Sample and results

The [fixture](../../tests/schema/default.nix) evaluates NixOS and standalone Home Manager with the same [locked inputs](../../tests/fixtures/homes/flake.lock). It selects NixOS `services.openssh.{enable,ports}` and Home Manager `programs.ssh.{enable,includes}`. Four controlled declarations under `probe` exercise identical edge cases in both evaluators. These six declarations per evaluator measure specific behaviors, not a percentage of either option tree.

| Case | Narrow result | Clan input schema |
| --- | --- | --- |
| SSH enable | Boolean | Boolean with description and default |
| SSH lists | Integer items for ports, strings for includes | Same item types via references |
| Nullable mode | Null or string enum with auto and manual | Null or reference to the same enum |
| Nested object | Boolean enabled, unsupported freeform keys | Boolean enabled, additional string properties |
| Function returning string | Explicit unsupported functionTo | Conversion throws, tested separately |
| Read-only boolean | readOnly true | Ordinary boolean with default false |

Per evaluator the narrow result describes four declarations fully at the shape and mutability level, partially describes one and rejects one. Clan describes four, loses mutability on one and rejects one. Its `readOnly.input` switch annotates all properties together. The comparison disables it so writable fields remain writable.

The narrow output is discovery metadata. Treat any unsupported marker as a reason to preserve that part of the source. Generic attribute sets, arbitrary namespaces, non-string enums, paths, packages, unions, coercions and unrecognized types have no editor here. Recursion stops after six type levels. No option values, defaults or descriptions are emitted by the narrow projection. Type names cannot convey custom checks, merge behavior or assertions.

The [regression](../../tests/schema/check.nix) checks the exact integer item shape and applies its sole constraint to 65536. Both schemas have that shape. Forcing the actual NixOS OpenSSH port list succeeds at 65535 and fails at 65536 with the unsigned 16-bit type error. This checks the selected option without building or activating a system.

## Reproduce from the repository root

```bash
nix develop
nix flake archive --no-update-lock-file --json "path:$PWD/tests/fixtures/homes" >/dev/null
nix eval --offline --json --file tests/schema projection
nix eval --offline --json --file tests/schema/check.nix
nix eval --json --file tests/schema/clan.nix
```

The [Blood test](../../src/schema_tests.blood) primes the inputs and runs the offline regression in the normal suite. Only the last command fetches Clan. Expect two unsupported function traces, both callbackSupported flags false and an empty failures list from Clan's own tests. Run this comparison only on these controlled declarations because upstream traces option metadata and inspects defaults.

## Provenance

The [comparison](../../tests/schema/clan.nix) uses a hash-checked archive of [Clan 7f370d1](https://github.com/clan-lol/clan-core/tree/7f370d1e986525a9d9e6ebf3c02a5e26a85fe65b/lib/jsonschema). Reviewed `lib/default.nix` and `lib/jsonschema/{default,flattenOneOf,test}.nix` under [MIT, Clan contributors 2023-2025](https://github.com/clan-lol/clan-core/blob/7f370d1e986525a9d9e6ebf3c02a5e26a85fe65b/LICENSE.md). No separate license or overriding file notice was found for those files. No upstream code was copied or modified.

The pinned [NixOS SSH module](https://github.com/NixOS/nixpkgs/blob/2996381a2e5e795cb45c4fa0d24255d4684a71f1/nixos/modules/services/networking/ssh/sshd.nix) and `lib/types.nix` fall under [Nixpkgs COPYING](https://github.com/NixOS/nixpkgs/blob/2996381a2e5e795cb45c4fa0d24255d4684a71f1/COPYING) (MIT). The [Home Manager SSH module](https://github.com/nix-community/home-manager/blob/ac63180fc2341417bb311f18ef021fe1ec2dcb9c/modules/programs/ssh.nix) uses the [Home Manager MIT license](https://github.com/nix-community/home-manager/blob/ac63180fc2341417bb311f18ef021fe1ec2dcb9c/LICENSE). These findings concern module sources only. Packages retain their individual licenses.
