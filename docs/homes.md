# Home Manager profiles

[The Blood renderer](../src/homes.blood) exposes
`haenix.homes.render(users: Vec<haenix.managed.User>) -> Result<str, haenix.homes.Failure>`.
It produces a complete NixOS module in memory. Pass the v2 fields
`name`, `role`, `shell`, `credentialRef` and `programs` for each user. The project renderer adds the pinned Home Manager input if any machine has users and imports its NixOS module on those machines. Existing flakes and locks remain user-owned. Review the proposed imports and update the lock separately when adding users.
An empty list produces an empty module.

Names follow the machine name grammar with a 32-byte limit. The renderer rejects
root, nobody, duplicate users, duplicate programs and unsupported choices.
It sorts users and programs by name. Check for conflicts with existing accounts
in the target configuration before adopting a profile.

| Setting | Effect |
| --- | --- |
| admin | Normal user with wheel membership |
| member | Normal user with no extra groups requested |
| bash or zsh | Login shell and Home Manager shell integration. Selecting zsh also enables NixOS zsh support. |
| git, neovim, direnv | Enable the corresponding Home Manager programs |
| htop | Add htop to the user's home packages |

The shared module sets Home Manager state version 26.05 and defaults PAGER to
less. The [handwritten override](../tests/fixtures/homes/local.nix) selects cat
for Bob. Other NixOS modules can grant additional permissions. The fixture
checks wheel membership and password-required sudo policy during evaluation.
It creates no passwords or keys. The renderer ignores credential references.
Keep all secret material outside the input and the Nix store.

## Reproduce

Run `nix develop -c bash tests/check.sh` from the repository root. Blood compares
the rendered module byte for byte with the [fixture](../tests/fixtures/homes/generated.nix).
For Nix evaluation alone run `nix develop -c bash tests/homes.sh`. It primes
the locked inputs and evaluates the system derivation path offline, without
building or activating the synthetic machine.

The [flake](../tests/fixtures/homes/flake.nix) pins
[Home Manager b6cc56a](https://github.com/nix-community/home-manager/blob/b6cc56a63aff4bbf35f9b147820d3ff55a4acdce/flake.nix)
as an external [MIT-licensed dependency](https://github.com/nix-community/home-manager/blob/b6cc56a63aff4bbf35f9b147820d3ff55a4acdce/LICENSE).
Its Nixpkgs input follows the homelab pin at c6886d43ba48 and
`useGlobalPkgs` shares the NixOS package set. No upstream code is vendored.
