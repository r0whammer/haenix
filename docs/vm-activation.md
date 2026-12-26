# Disposable activation lab

[Issue 14](https://github.com/r0whammer/haenix/issues/14) is an opt-in NixOS integration test. Each invocation authorizes one route for the fixed lab candidate, including a deliberate interruption and a separate retry. There is no deploy command, destination argument or bootloader installation. The test configuration includes the NixOS test console. Never install it.

From a trusted Linux checkout, review [the candidate](../tests/vm-activation/flake.nix), [hardware](../tests/vm-activation/hardware.nix) and [driver](../tests/vm-activation/default.nix). Run each route separately in the locked shell.

```bash
nix develop -c bash tests/vm-activation/run.sh --approve-local
nix develop -c bash tests/vm-activation/run.sh --approve-ssh
```

The launcher stages only the candidate, hardware and repository lock for Nix evaluation. It builds the guest system without a result link. The Blood preparation program runs [target validation](targets.md), realizes the reviewed derivation and queries its recursive NAR hashes. The [approval](../src/activation.blood) covers the target review digest, derivation, output, closure, route and a two-hour deadline. Preparation repeats target validation and realization. The test expression checks that it received the same output. The guest checks the approval before transfer and again before setting its profile. The manifest is public test data, trusted through the test derivation. Its digest is neither authentication nor a single-use token.

The driver makes a new empty image in its temporary VM directory with the reviewed ext4 UUID. The local guest starts with the closure registered. The SSH test starts a controller and a separate target on the private test VLAN. Only the controller starts with the candidate. The guests generate keys at runtime, exchanging only public keys through the driver share. The controller pins the target host key. No credentials are required on the host.

The Blood guest checks the live hostname, platform, root type and UUID through a fixed adapter and reports the profile generation. The driver changes the hostname and injects a missing transfer source, checking that neither failure advances the profile. It then terminates the remote or local shell between setting the profile and running the switch. An unknown switch outcome requires inspection. The driver confirms the profile changed while the activation marker is absent before invoking the approved retry. A successful run checks both the running system link and the marker. Child output is captured and discarded. The test does not exercise a mid-switch crash, rollback, health policy or data recovery.

## Running under WSL

Ubuntu x86-64 reported `failed to initialize kvm: Permission denied` inside the Nix sandbox. QEMU fell back to software emulation. The original driver then failed with `Shell did not start in time` after five minutes. Another boot timed out waiting for `dev-ttyS0.device` before the test console could start. The lab allows 15 minutes for devices and waits up to 25 minutes for the console signal before connecting. A cold run can take several minutes per guest.

Direct kernel boot does not need a bootloader. The initial candidate still selected the GRUB installer and the local switch returned 1. Selecting an explicit no-op external bootloader hook let the switch complete. The guests do not evaluate flakes, so the candidate also disables the flake registry and Nix path entries that pulled the full Nixpkgs source into the SSH transfer.

Both commands passed on Ubuntu x86-64 under WSL with the locked tools. Each run recorded generation 1 before transfer, generation 2 with `switch-unknown` after the interruption, then generation 2 with `switch-ok` after retry. The SSH target rejected a recursive store query for the proposed output before copying. Both drivers verified the same approved output under `/run/current-system` and the new marker.
