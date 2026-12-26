# Nightly backup and isolated restore drill

Run `nix develop -c bash tests/backup/check.sh` from a Linux checkout on Ubuntu x86-64 with unprivileged user and network namespaces, util-linux and iproute2. The ordinary suite runs the Blood policy tests. This separate drill builds the controller and obtains PostgreSQL 17, Forgejo and Vaultwarden from the root lock. It runs in a private temporary directory and a loopback-only network namespace with a clean environment. No administrator access, live service, remote repository or host timer is needed.

## Recovery units

The [lab policy](../modules/backup/default.nix) models the [fleet](fleet.md) paths. Each application is an independent recovery unit. The driver maps its state directory to a disposable service directory and uses peer authentication over a local socket. Both databases share one temporary cluster in this drill.

| Service | State required together | Database | Completed nights retained |
| --- | --- | --- | --- |
| Forgejo | `/var/lib/forgejo` including repositories, attachments and local application data | `forgejo` | 2 |
| Vaultwarden | `/var/lib/vaultwarden` including attachments, sends and runtime keys | `vaultwarden` | 3 |

Stop all application writers and prevent other writes through the entire logical dump and state copy. A PostgreSQL snapshot alone cannot coordinate the filesystem. The adapter waits for both applications to finish migration and exit, then controls all subsequent writes. It pairs each custom-format `pg_dump` with the corresponding directory in one tar archive. It excludes the PostgreSQL data directory. Cluster roles, external storage, system configuration and point-in-time recovery are outside this drill.

## Schedule and approval

The [Blood controller](../src/backup.blood) takes UTC day and hour observations. The driver advances a simulated clock through four nights. The 02:00 UTC hour is eligible once per day, with no catch-up outside that hour. Only a completed archive renamed into the service catalog counts. Retention runs after publication. Listing returns just the service and five-digit day since the Unix epoch, rejecting noncanonical or unordered identifiers.

The test harness acts as reviewer and supplies a separate `RESTORE-` confirmation for each reviewed digest. The digest binds the operation, fresh lab directory, fixed isolated destination, policy, selected day and archive SHA-256. The adapter recomputes the checksum before restore. Missing approval, the review digest alone and changed bytes must fail. This models explicit consent under one trusted driver. It does not authenticate a human, protect against concurrent archive replacement or establish provenance for untrusted backups.

The drill deletes the source records and shuts down the source cluster. It restores day 21002 into a newly initialized cluster with fresh databases and separate state directories. It verifies a Forgejo topic and a Vaultwarden invitation in the actual migrated tables, plus each restored state marker. It does not exercise application login, application restart after restore, systemd scheduling or production disaster recovery.

All archives remain private to the disposable lab. They can contain runtime-generated key material and are unencrypted. The driver discards application output, keeps runtime data outside Nix inputs and removes the lab on exit. Never point this adapter at user data.
