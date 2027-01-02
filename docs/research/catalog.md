# Service catalog decisions for M6

The initial editor supports the [existing managed services](../services.md). Keep all three candidates below in user-owned Nix modules. No new catalog entry, listener, account or network membership is enabled by this assessment.

## Scope and evidence

The [root lock](../../flake.lock) selects Nixpkgs `2996381a2e5e795cb45c4fa0d24255d4684a71f1`. The module and package expressions below use the repository's [MIT license](https://github.com/NixOS/nixpkgs/blob/2996381a2e5e795cb45c4fa0d24255d4684a71f1/COPYING). Package metadata describes the applications separately. This review copies no upstream implementation and makes no claim about every transitive dependency or hosted service agreement.

Run the [read-only probe](catalog.nix) from the checkout root in the locked Ubuntu shell.

```bash
nix eval --offline --impure --json --file docs/research/catalog.nix
```

Prime the flake first if needed. The probe reads selected options from an x86-64 NixOS evaluation at state version 26.05. It explicitly selects Nextcloud 35 and local PostgreSQL. The runtime credential path is a string and need not exist for evaluation. No machine is built or activated. Recheck these values and license declarations on every pin change.

## Immich

**Decision — defer until a coordinated media and database restore works.** The [module](https://github.com/NixOS/nixpkgs/blob/2996381a2e5e795cb45c4fa0d24255d4684a71f1/nixos/modules/services/web-apps/immich.nix) selects [Immich 4.0.1](https://github.com/NixOS/nixpkgs/blob/2996381a2e5e795cb45c4fa0d24255d4684a71f1/pkgs/by-name/im/immich/package.nix), marked AGPL-3.0-only with CC-BY-4.0 GeoNames data. Preserve the data attribution if distributing it.

- The server uses the `immich` service account and Redis socket group. Default listeners are localhost TCP 2283 and a separate machine learning service on localhost TCP 3003. Firewall opening defaults off. Only the application should have a reviewed proxy route. Leave inference private.
- Use local PostgreSQL and Redis sockets. The module sets up pgvector and VectorChord and can reindex after extension changes. Check extension, database and application versions together before upgrading. Provision any required password through a runtime `secretsFile`. Keep custom media storage writable by the service account and grant external libraries only the access they need.
- Follow the [Immich backup guidance](https://docs.immich.app/administration/backup-and-restore/). Stop writers, pair the database dump with the media tree (default `/var/lib/immich`) and separately inventory external libraries. Preserve settings and credential references. Exclude rebuildable model caches.
- **Fixture required.** Use synthetic media, an album and a read-only external library. Prove an isolated restore can serve an original with the same checksum and album membership after an upgrade. Check that inference and database ports remain private.

## Nextcloud

**Decision — defer until a single component owns ingress and major upgrades are tested.** The [module](https://github.com/NixOS/nixpkgs/blob/2996381a2e5e795cb45c4fa0d24255d4684a71f1/nixos/modules/services/web-apps/nextcloud.nix) configures nginx, a dedicated PHP-FPM pool, background jobs and optional Redis. The [package set](https://github.com/NixOS/nixpkgs/blob/2996381a2e5e795cb45c4fa0d24255d4684a71f1/pkgs/servers/nextcloud/default.nix) marks Nextcloud AGPL-3.0-or-later. The probe selects 35.0.4. Review add-on licenses separately.

- The pool runs as `nextcloud`, with nginx in its group. Redis is enabled in the probe. The default `https` value is false. Review nginx listeners and firewall rules explicitly. With Caddy, restrict nginx to loopback, avoid duplicate port ownership and set the trusted host, proxy and forwarded scheme deliberately.
- Provision `config.adminpassFile` at runtime. Use local PostgreSQL socket authentication without `dbpassFile` for the proposed fixture. Keep runtime-generated configuration private. Back up the database, configuration, data, custom apps and themes together in [maintenance mode](https://docs.nextcloud.com/server/latest/admin_manual/maintenance/backup.html). The default home and data root are `/var/lib/nextcloud`. Include overrides and external storage explicitly.
- **Fixture required.** Use two accounts and a shared file. Verify one public test endpoint, access boundaries, background jobs and a restore with shares intact. Exercise [one major upgrade at a time](https://docs.nextcloud.com/server/latest/admin_manual/maintenance/upgrade.html) after the latest maintenance release and app compatibility checks. Test recovery from a failed migration with the matching database and files.

## Tailscale

**Decision — treat enrollment as a separate network permission.** The [module](https://github.com/NixOS/nixpkgs/blob/2996381a2e5e795cb45c4fa0d24255d4684a71f1/nixos/modules/services/networking/tailscale.nix) installs the [BSD-3-Clause client and daemon 1.106.7](https://github.com/NixOS/nixpkgs/blob/2996381a2e5e795cb45c4fa0d24255d4684a71f1/pkgs/by-name/ta/tailscale/package.nix). The client license does not grant access to a coordination service.

- The packaged systemd unit runs a privileged daemon with a local control socket. The default interface is `tailscale0`. Review TUN access, DNS changes, forwarding and netfilter independently of service exposure. The UDP port defaults to 41641 with no automatic firewall opening and routing features set to `none`. Account for [outbound coordination, relays and peer connectivity](https://tailscale.com/docs/reference/faq/firewall-ports). Do not implicitly trust the interface, advertise routes or enable SSH.
- Leave `authKeyFile` unset. Require separate consent for interactive enrollment or a scoped [one-time auth key](https://tailscale.com/docs/features/access-control/auth-keys) provided only at runtime. The pinned autoconnect unit expands the file into process arguments, so defer unattended enrollment pending a credential handling review.
- The packaged unit uses `/var/lib/tailscale/tailscaled.state` in a mode 0700 directory. Treat [daemon state](https://tailscale.com/docs/reference/tailscaled) as device identity. Exclude it from generic application restores. Preserve it on same-host upgrades, keep an independent access path, and re-enroll replacements after revoking the old device.
- **Fixture required.** Use disposable guests and a private test coordinator with no production account. Test denied enrollment, reboots, expired credentials, revocation and identity separation. Verify default routes, DNS policy and firewall exposure before and after an upgrade without relying on the tunnel under test.
