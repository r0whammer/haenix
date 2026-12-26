# Reviewing Jellyfin and Caddy

The [v2 service model](services.md) supports one Jellyfin instance. Caddy
becomes configured when the instance has a route. The editor reads saved
values from the project and builds a proposed configuration in memory.
It cannot observe the running machine. A saved service can be stopped,
and an unconfigured service can still be enabled by handwritten Nix.

| Field under `services.<id>` | Available value | Effect |
| --- | --- | --- |
| `enable` | `false` | Set to `true` to add Jellyfin. |
| `storage` | `/var/lib/jellyfin` | Choose a dedicated directory under `/var/lib/` or `/srv/`. Files are never moved. |
| `exposure` | `local` | Adds no port. `lan` opens a TCP port on **all interfaces**. |
| `route` | empty | Enter a hostname for HTTPS or clear to remove the proxy. |

New instances use ID `jellyfin`. Existing IDs and credential references
survive edits. Submit changes together in any order. With no instance,
include enable when changing other fields. To disable, discard pending
service edits and submit enable alone as false. The generated service,
its route and firewall addition disappear together. No data is deleted.
Discarding the draft restores the saved configuration. Once a removal
is saved, re-enabling starts from defaults.

**Check the exposure before review.** With `lan`, clearing a route changes
the opening from HTTPS 443 to direct HTTP 8096. Local mode relies on
the firewall. Jellyfin may bind external interfaces. Caddy targets
`127.0.0.1:8096`. For `media.home.arpa`, configure private DNS pointing at
the host and trust the Caddy internal CA on clients. DNS and certificates
do not restrict which networks can connect.

The exposure inspector reports the proposed network changes. The editor
rejects unsupported ports, invalid paths and names, duplicate providers
and competing managed instances. Review handwritten virtual hosts, merged
firewall rules and active sockets separately. These checks, DNS resolution
and CA trust remain unverified by a preview.

## Verification

Run `nix develop -c bash tests/check.sh` for the Blood tests, project plan
comparison and pinned Nix evaluation. For an isolated connectivity test,
run `nix develop -c bash tests/vm-services/check.sh`. The test imports only
the generated service module into a disposable NixOS guest. An isolated
network namespace acts as a client. It uses a temporary address mapping
and the guest CA to check HTTPS and attempts direct access to TCP 8096.
This checks the routed case without relying on a live DNS or target host.

The NixOS guest passed under QEMU software emulation in about 14 minutes.
Both TCP listeners were present. Local HTTP and CA-verified client HTTPS
returned `Healthy`. The client could not reach TCP 8096 through the NixOS
firewall. Allow time for first-run database migrations. A 3 GiB guest
left only 1.4 GiB free on tmpfs, below Jellyfin's 2 GiB startup check.

In a separate Ubuntu network namespace check, Jellyfin 12.4 listened on
`0.0.0.0:8096` and Caddy 2.11.9 on `*:443`. The guest Caddyfile was used
with automatic trust installation skipped and logs redirected to scratch
storage. The isolated client reached HTTP before filtering. With a test
nftables rule allowing only TCP 443 on the client link, HTTPS returned
`Healthy` with the internal CA and direct HTTP timed out. These addresses
describe the lab defaults. Existing Jellyfin settings can change them.
