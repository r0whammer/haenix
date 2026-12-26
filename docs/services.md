# Machine services

`haenix.services.render(services: Vec<haenix.managed.Service>) -> Result<str, Failure>`
returns a complete NixOS module for one machine. Empty input yields an empty
attribute set. The function has no filesystem or process capabilities. Call it
before planning writes and propagate any failure.

Each service has a machine-scoped `id`, `kind` set to `jellyfin`, TCP `port`
8096, `exposure` of `local` or `lan`, a `storage` directory, a `route` and a
`credentialRef`. The project decoder owns identity and credential-reference
validation. This renderer never resolves or emits the reference. Jellyfin
account setup is outside the module.

| Exposure | Route | TCP ports added | Access |
| --- | --- | --- | --- |
| local | empty | none | Direct HTTP on the host |
| local | DNS name | none | HTTPS on the host through Caddy |
| lan | empty | 8096 | Direct HTTP |
| lan | DNS name | 443 | HTTPS through Caddy |

The target assumes a trusted LAN. NixOS `allowedTCPPorts` applies on **all
interfaces**. A machine connected to other networks needs an interface or
source policy before deployment. Local exposure relies on the host firewall.
Other modules can open ports, and the Jellyfin process can listen on external
addresses. Review the merged firewall before activation.

A route is a lowercase ASCII hostname. Caddy uses its internal CA, disables
automatic HTTP redirects and proxies to `127.0.0.1:8096`. Clients need DNS
and trust in that CA. The pinned Jellyfin module leaves listener settings to
Jellyfin, so the renderer requires its default HTTP port. Changing the port
in Jellyfin would break the route. Both services' automatic firewall rules
are disabled to avoid additional ports, including discovery.

Storage sets Jellyfin's `dataDir` below `/var/lib/` or `/srv/`. Use a dedicated
directory. NixOS creates and assigns ownership of service directories. The managed input uses machine-name components. The lower-level module renderer also accepts ASCII letters, digits, underscores, dots and hyphens, with
empty and traversal components rejected. Rendering cannot inspect symlinks.

## Dependencies and verification

`validate(Vec<Endpoint>)` checks named providers and TCP ports within one
machine. Dependencies must resolve uniquely. Each pass resolves endpoints
whose dependencies are ready. An incomplete pass without progress reports
a cycle. The current input supports one native Jellyfin instance and derives
one `caddy` provider when routed. Caddy wants and starts after Jellyfin.
Arbitrary edges are available only in the typed graph API.

Run `nix develop -c bash tests/check.sh`. Blood tests exercise malformed
inputs and graph failures, then extend the pinned homelab in memory with
each module and inspect the effective settings through [Nix](../tests/services.nix).
These are evaluation checks. They do not start services or test connectivity.
