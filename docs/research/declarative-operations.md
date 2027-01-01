# Persistent state and fleet updates

Proposed M6 experiments for the [expanded roadmap](../roadmap.md#expanded-delivery-plan).
Start with a disposable NixOS guest, an encrypted persistent volume and
integrated Home Manager. Assume an independent rescue path and a tested
backup. The [health drill](../health.md) retained a file across activation.
That result says nothing about what survives a cold boot.

## Choose a reset mechanism and a retention policy

The [impermanence modules](https://github.com/nix-community/impermanence)
link or bind selected files and directories from persistent storage. Root
reset is a separate prerequisite. The documented Home Manager module depends
on NixOS integration and the system persistence module. Report standalone
homes as unverified and preserve existing manual declarations.

| Documented approach | Proposed use and cost |
| --- | --- |
| [tmpfs root](https://github.com/nix-community/impermanence#tmpfs) starts empty. | First lab because reset needs no deletion script. Budget memory and review swap protection. Unlisted writes disappear on power loss. |
| [Btrfs subvolumes](https://github.com/nix-community/impermanence#btrfs-subvolumes) allow a fresh root and retained old roots. | Useful for investigating lost files. Preview retention limits, free space and disposal separately. Old roots may contain sensitive state. |
| [Blank ZFS snapshot](https://grahamc.com/blog/erase-your-darlings/) restores a dataset before mounting root. | Consider for existing ZFS layouts. Verify dataset boundaries and snapshot identity in rescue before enabling rollback. Exclude persistent datasets from reset. |

### Proposed review for one host

Show the effective path, backing mount, owner, mode, first consumer and
backup policy for every retained item. Compare the new declarations with
observed writes in a guest. Unknown paths require a decision before enabling
reset. An observed quiet path may matter during a later upgrade.

| State | First experiment | Failure to catch |
| --- | --- | --- |
| Boot and system | Preserve the boot partition and persistent `/nix`. Unlock and mount backing storage before dependent paths, using `neededForBoot` where required. | A missing volume silently becomes an empty writable directory. |
| Identity | Retain machine ID and installed SSH host keys under restricted ownership. Separate initrd identity and regenerate identities for clones. | Reboot changes the host fingerprint or two hosts share a key. |
| Applications | Declare actual database, uploads and certificate state per service. Include migration and restore requirements. | PostgreSQL starts an empty cluster or restored files disagree with database records. |
| Users | Retain selected documents under the correct UID and GID. Review browser profiles and keyrings separately. | A broad home mount restores unwanted startup scripts or exposes another user's files. |
| Runtime | Recreate caches and [service credentials](secret-delivery.md). Set an explicit log retention policy. | A retained parent captures temporary credentials or deletes the only recovery record. |

Reject overlapping declarations with conflicting owners, symlink escapes,
mount cycles and keys stored behind the volume they unlock. Preview removals
as loss of visibility on next boot. Moving existing data into persistence and
deleting abandoned data each need a separate reviewed operation.

For acceptance, write a disposable marker, a user document and an application
record. Cold boot twice, changing the retained record between boots. Verify
the marker disappears each time, identity and permissions stay stable, the
latest record is readable and the other user is denied. Remove the backing
volume and require rescue before services initialize. Test [data restore](../backup.md)
independently. A clean root cannot remove compromise in retained files or firmware.

## Which management patterns transfer?

The first column records upstream behavior. The second proposes a Haenix
decision. These are documentation comparisons, without interoperability or
performance measurements.

| Tool and evidence | Tradeoff and acceptance test |
| --- | --- |
| [Clan inventory](https://github.com/clan-lol/clan-core/blob/7f370d1e986525a9d9e6ebf3c02a5e26a85fe65b/lib/inventory/default.nix) resolves names and tags for service roles. | Follow the [Clan review](clan.md) and expand selectors into a sorted host list before approval. Reject a missing tag and invalidate review when membership changes. Keep native Nix projects usable without Clan. |
| [Colmena](https://colmena.cli.rs/unstable/features/parallelism.html) can overlap evaluation, build and deployment. | Limit each stage independently. A fast build cannot pass a failed canary. Demonstrate that queued activations remain blocked while unrelated builds finish. |
| [deploy-rs](https://github.com/serokell/deploy-rs) can revert an unconfirmed activation after losing connectivity. | Use a target-side confirmation deadline for SSH changes. Check application health too. Test reachable SSH with a broken service and a planned port change with a verified replacement endpoint. |
| [Comin](https://github.com/nlewo/comin) polls Git from the host and deploys its configuration. | Pull suits intermittently connected hosts but shifts trust to each worker. Bind approval to an immutable revision and closure. Refuse a moved branch or expired grant after reconnect. |
| [sops-nix](https://github.com/Mic92/sops-nix) decrypts files at activation with declarative access controls. | Useful for existing encrypted-file workflows with independent keys. Preserve user modules. Keep ciphertext outside generated projects and test missing decryption keys before starting consumers. Dynamic leases need separate handling. |

### Proposed rollout rehearsal

Keep local use daemonless. For optional scheduled pull, record the reviewed
revision, lock, host set, allowed cache keys, closure, maintenance window
and expiry. Persist the last accepted rollout sequence across root resets.
Reject replay, untrusted substitutes and conflicting push and pull jobs.
Require a separately authorized rollback for an older release.

Start one canary, verify the running generation and an application request,
then release a bounded batch. Disconnect a host mid-switch and restart the
controller. Extend the [fleet lab](../fleet.md) by comparing fresh host
observations with the journal before proceeding. An unreachable host stays
unknown. Stop expansion on failed health or unresolved state. Check recovery
against the database schema before selecting an older generation.
