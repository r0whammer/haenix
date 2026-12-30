# From Linux inventory to an encrypted NixOS guest

M6 research only. The [disk lab](../vm-disk.md) exercises a single synthetic
disk and boot repair. The [activation lab](../vm-activation.md) starts with
NixOS already installed. Neither establishes a trusted handoff between a
rescue system, installer and new host. Keep the homelab fixture evaluation-only.

## Upstream findings

- The [nixos-anywhere quickstart](https://nix-community.github.io/nixos-anywhere/quickstart.html)
  covers x86-64 Linux with kexec, a VM test and hardware generation.
  [NixOS Facter](https://github.com/nix-community/nixos-facter) defers
  interpretation of a JSON report to modules. A generated Nix module is
  easier to review directly. Facter allows reinterpreting observations with
  different module pins, at the cost of carrying a hardware report.
  [nixos-hardware](https://github.com/NixOS/nixos-hardware) provides
  model-specific profiles. Suggest a matching profile for review separately
  from observed devices and the user's storage policy.
- The [installer revision reviewed in the disk lab](https://github.com/nix-community/nixos-anywhere/blob/26a98f434e2b418f5177cab3fbe366a703645e0f/src/nixos-anywhere.sh)
  defaults to kexec, disko, install and reboot. Its initial SSH arguments
  disable strict host checking and point the user host database at
  `/dev/null`. It appends caller SSH options. [OpenSSH](https://man.openbsd.org/ssh_config)
  generally uses the first supplied value. Treat this revision as unsuitable
  for trusted handoff until effective options and key rejection are proven
  for every connection, including closure transfer.
- [disko](https://github.com/nix-community/disko/blob/2e99380b326b8007a24c3ab27551a9de8c652e1c/disko)
  can combine destruction, formatting and mounting.
  The [installer encryption guide](https://nix-community.github.io/nixos-anywhere/howtos/secrets.html)
  distinguishes disk keys from files copied into the installed system.
  Neither interface alone establishes private staging or cleanup.

## Proposed sequence and stop conditions

Assume two disposable x86-64 guests, an authenticated independent console,
an isolated network and exclusive control of the target's virtual disks.
Use one guest as a decoy. Keep the first experiment to one blank disk on the
target and one known firmware mode. Bare metal needs a separately trusted
boot path such as rescue media or PXE.

1. **Read** over SSH with an independently verified host key. Record CPU
   architecture, firmware mode, memory, storage and network drivers, NICs,
   network reachability, boot prerequisites and available privileges. Record
   unknowns explicitly. Never load a kernel or install tools under a read grant.
   For disks, wait for device discovery to settle and request explicit
   [lsblk columns](https://man7.org/linux/man-pages/man8/lsblk.8.html).
   Map WWN or serial, bus path, byte capacity, sector size, partitions,
   signatures, holders, swap and all mounts. Reject missing or duplicate
   identities, multipath ambiguity, active consumers and unexpected data.
2. **Draft** hardware support and desired layout separately. Prefer a reviewed
   hardware module for the first lab. Keep raw reports private and outside
   the checkout. Strip identifiers unrelated to boot. Check for duplicate
   filesystem or boot definitions from disko and existing imports. Offer a
   patch for user-owned files. Never infer permission to erase from discovery.
3. **Simulate** the pinned configuration against synthetic identities in a
   disposable VM. Review the real-to-synthetic disk mapping, bootloader,
   encrypted root, persistence mounts and rescue path. Record differences
   in firmware, network and drivers. The simulation grants no target authority.
4. **Enter the installer** under a separate interruption grant. Verify its
   expected key through the console before reconnecting. Re-probe from the
   installer and explain device renaming. Refuse changed identity or topology.
   Require a fresh destructive grant bound to host, disk identities and
   observed state, layout, pinned inputs, installer and closure, key reference,
   backup or verified blank status, recovery plan and expiry.
5. **Install** only after a final on-target comparison under exclusive access.
   A path or serial alone cannot exclude replacement. Block if the adapter
   cannot keep the checked device stable through use. Journal intent before
   mutation and observed results afterward. On interruption, inspect the
   partition table, encryption metadata, filesystems and boot state through
   rescue. Require a new reviewed recovery action for partial or uncertain
   state. Never replay an erase on reconnect.
6. **Reboot** under explicit authority. Verify the installed host key recorded
   through the trusted installer, expected closure, mounts, service health
   and removal of temporary access. Test a second cold boot with the
   installer detached. Preserve console access until recovery succeeds.

## Unlock and recovery are separate decisions

Use [protected delivery](secret-delivery.md) inside the trusted installer for
the initial LUKS2 credential. Never put it in extra files, the initrd or a
Nix expression. Enroll a separate recovery key and verify independent custody
and unlock before handoff. [systemd-cryptenroll](https://www.freedesktop.org/software/systemd/man/latest/systemd-cryptenroll.html)
documents recovery keys and TPM2 enrollment. Keep recovery material out of
captured console output. For rotation, add a slot, prove the replacement and
recovery paths, then authorize old-slot retirement separately. Changing a
provider entry alone leaves the on-disk slots unchanged.

Start with console unlock and the provider offline. For remote unlock require
early drivers, addressing, an independently pinned initrd identity and a
restricted unlock principal. The [NixOS initrd SSH module](https://github.com/NixOS/nixpkgs/blob/master/nixos/modules/system/boot/initrd-ssh.nix)
warns about exposing regular host keys. Reject dependencies on credentials
inside the locked root. Qualify TPM2 policy changes after kernel and firmware
updates, [Secure Boot enrollment](https://nix-community.github.io/lanzaboote/explanation/automatic-provisioning.html)
and drive-native encryption separately on supported hardware.

For acceptance, substitute the decoy at each reconnect, swap disks at the
same device path and expire approval before mutation. Require zero secret
deliveries and unchanged disk checksums for pre-install refusals. Interrupt
after formatting and verify no second format. Lose the provider and normal
unlock path, recover offline, then verify [retained data](declarative-operations.md).
Record a failed boot separately from a failed data restore.
