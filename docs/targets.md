# Reviewing an existing local VM

[Issue 26](https://github.com/r0whammer/haenix/issues/26) adds a read-only Blood API for trusted projects. The [version 1 input](decisions/0002-managed-input.md) stays unchanged. Its only hardware choice, `evaluation-tmpfs`, is ineligible. The existing-machine contract is a separate typed argument. There is no automatic migration, generated hardware module or change to project ownership.

## Caller contract

Supply a `haenix.target.Target` from independently reviewed local installation details. The [lab fixture](../tests/fixtures/target/flake.nix) uses these values.

| Field | Example | Meaning |
| --- | --- | --- |
| name | lab | Configuration attribute and effective hostname, using the renderer's name rules |
| system | x86_64-linux | Only supported host architecture |
| stateVersion | 25.11 | Explicit installed NixOS state version, preserved across Nixpkgs upgrades |
| rootUuid | 8e201a23-47d6-4a7b-a0b0-761c9bf4c496 | Stable ext4 filesystem identity, canonical lowercase UUID |
| hardware | hardware.nix | Required user-owned file at the flake root |

1. Call `select(target)` to check the description without filesystem or process access. Treat any refusal as a block.
2. Call `validate(root, target)` with the canonical absolute project directory. This repeats selection, requires regular files, and evaluates the pinned configuration offline. It checks the effective hostname, host platform, state version, filesystem type and exact UUID device. The sole root definition must come from a hardware module matching the reviewed bytes. Evaluating the system derivation path also forces NixOS assertions.
3. Show the target and `Review.drvPath` alongside the reviewed source files. Keep `Review.digest` with that review. Call `revalidate(root, target, digest)` before relying on it. This repeats validation and compares the digest over the directory, target, flake, lock, hardware and derivation path. Any failure invalidates review. Even a hardware comment edit requires fresh review.

Validation needs only Blood's filesystem and process capabilities. The only subprocess is bounded offline Nix evaluation with lock updates and import from derivation disabled. Nix can populate its store and caches. No operation writes project files, contacts a guest, installs software, partitions disks or switches generations.

## Portable example

The fixture describes an existing disposable BIOS guest with a virtio disk and DHCP disabled. The UUID is example data. Copy just the three files from [the fixture directory](../tests/fixtures/target) into an empty directory. Run the following there with flake-enabled Nix. The first command primes the pinned input.

```bash
nix flake archive --no-update-lock-file --json . >/dev/null
nix eval --offline --no-update-lock-file --raw .#nixosConfigurations.lab.config.system.build.toplevel.drvPath
```

This checks evaluation only. No guest boot or hardware discovery is part of the test. A UUID may be duplicated by cloning a disk. The caller must verify the intended guest independently. Use trusted flakes and a stable checkout with no concurrent writers. The digest covers the three files above and the evaluated derivation, so edits to additional imports that leave the derivation unchanged can go unnoticed. A review does not grant deployment authority. Future activation code must independently verify the live identity and repeat validation.
