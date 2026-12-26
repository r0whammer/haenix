# Fleet service lab

The [service catalog assessment](research/catalog.md) covers Immich, Nextcloud and Tailscale separately. None participates in this rollout.

From the project root on x86-64 Ubuntu, run `nix develop -c bash tests/fleet/vm.sh` for the two-host drill. The ordinary `nix develop -c bash tests/check.sh` includes the Blood tests. Both live drills are opt-in and run without administrator privileges.

## Placement decision

The [inventory](../tests/fleet/inventory.json) is a separate lab input. It does not change managed v2. Host, tag, group and revision identifiers use the machine name grammar. Each group takes the union of explicit hosts, hosts with any selected tag, and referenced groups. Overlap is idempotent. The [resolver](../src/fleet.blood) rejects duplicate identities, dangling references, unmatched tags, empty groups and cycles, including in helper groups. The reserved group names are `forgejo`, `vaultwarden` and `postgresql`. Other groups provide reusable selectors. The plan lists only participating hosts in lexical order. An application requires PostgreSQL on that same host.

The [NixOS module](../modules/fleet/default.nix) takes one resolved member. Each application uses its own local database with socket authentication. Application data lives in `/var/lib/forgejo` and `/var/lib/vaultwarden`, with database files in `/var/lib/postgresql/17`. Replicas are independent. There is no shared database, failover or data replication. Application ports bind to loopback. Caddy exposes HTTPS on port 443 with internal issuance for `git.<host>.test` and `vault.<host>.test`. No external CA or automatic trust installation is needed.

## Interrupted first rollout

The [controller](../tests/fleet/main.blood) reads the initial plan and recomputes placement on every observation. The [recovery rule](../src/fleet_rollout.blood) accepts a healthy prefix at the approved revision followed by confirmed unstarted hosts. Empty revision and false health together mean confirmed absence in this adapter. Unknown or partial observations must stop the driver. A changed plan, a different revision, an unhealthy started host, missing or reordered samples, or a gap blocks progress. Only one host is returned per step. The plan binds the caller-supplied revision and effective membership. It is neither a build digest nor a deployment permit.

### Separate NixOS guests

The [launcher](../tests/fleet/vm.sh) builds the Blood controller in a temporary directory and passes its plan to the [guest definitions](../tests/fleet/vm.nix). Each QEMU guest has two CPUs, 3 GiB of memory, a disposable root and no network adapter. Allow extra time for software emulation when KVM is unavailable. The driver runs outside the Nix build and communicates through the test consoles. All private keys are generated inside the guests at runtime.

The [NixOS test driver](../tests/fleet/driver.py) starts with two unbooted guests. A start command boots the selected system, including its native systemd units. For each running guest the driver checks the hostname, reads the baked-in revision, checks the application unit, verifies HTTPS on port 443 against that guest's Caddy root and queries the application's PostgreSQL database for migrated tables. The probes use loopback with the configured DNS names. A failed guest or probe stops the drill.

After Forgejo passes, the driver kills the waiting controller before sending an acknowledgement. It deletes the observations, probes again and requires a new controller to select only `safe`. Completion requires both applications to pass, distinct guest boot IDs and an unchanged boot ID and Forgejo invocation ID on `code`. This tests first boot under one surviving driver. It does not cover network reachability between machines, remote switching, upgrades, concurrent writers, generation rollback or data restoration.

On Ubuntu x86-64 under WSL, QEMU fell back to software emulation because the account lacked KVM access. The first attempt exceeded PostgreSQL's 120-second startup limit during cluster initialization. The VM configuration allows 1200 seconds for PostgreSQL and disables DHCP. With those settings the test script passed in about 20 minutes, reporting `start code`, `start safe` and `complete` in order.

### Faster namespace drill

Run `nix develop -c bash tests/fleet/check.sh` with unprivileged user and network namespaces, util-linux and iproute2. The driver refuses to run in its parent network namespace. It evaluates both NixOS configurations against the root lock and runs the selected packages in one loopback-only network namespace. Two process groups model hosts with separate PostgreSQL clusters, runtime state and Caddy roots. The driver adapts paths and ports for unprivileged execution, uses the evaluated proxy directives on 8443 and 9443, and disables the Vaultwarden web UI. It checks the application endpoints with hostname and CA verification and queries each database for migrated tables. All private material is generated in the temporary lab after evaluation and discarded on exit.

The driver kills the controller after Forgejo passes health and before acknowledging completion. It discards the observations and starts a new controller with fresh probes. Recovery must select only Vaultwarden, leave the original Forgejo process alive and report completion after both hosts pass. This covers an interrupted initial rollout under a single trusted driver. It does not exercise systemd activation, separate kernels, upgrades, concurrent writers, generation rollback or data restoration.
