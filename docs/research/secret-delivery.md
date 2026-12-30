# Secret delivery for services and installers

Proposed M4 experiment for the [target architecture](../architecture.md#remote-installation-and-secrets).
Start with one service that accepts a credential file. Keep [disk unlock](remote-install.md)
separate because a service can wait for networking and an encrypted root may
contain everything needed to reach the provider.

## What the providers support

| Upstream evidence | Consequence for a proposed adapter |
| --- | --- |
| Bitwarden Secrets Manager [machine accounts](https://bitwarden.com/help/machine-accounts/) can read assigned projects. [Access tokens](https://bitwarden.com/help/access-tokens/) default to no expiry. Revocation blocks new authentication, but an existing session may retain access for up to an hour. | Give each workload a read-only account and narrow project. Require an explicit expiry. Disable delivery locally on revocation and rotate exposed downstream credentials. Never promise immediate invalidation of existing sessions. |
| The [Bitwarden CLI](https://bitwarden.com/help/secrets-manager-cli/) documents lookup by secret ID and authentication through an environment variable or argument. Bitwarden also publishes an [SDK](https://bitwarden.com/help/secrets-manager-sdk/). | Reject those CLI authentication paths and captured output. Investigate a protected SDK boundary on the target. Treat lookup as current value only until a pinned implementation demonstrates historical reads. Reject a pinned request if unsupported. |
| Vault [AppRole](https://developer.hashicorp.com/vault/docs/auth/approle) normally needs a RoleID and SecretID. The SecretID can have a TTL and use limit. [Response wrapping](https://developer.hashicorp.com/vault/docs/concepts/response-wrapping) allows one unwrap. | Prefer an existing workload identity. For a lab bootstrap, deliver a short-lived wrapped SecretID through a separate authenticated channel. Check expected issuing path and expiry before unwrap. Stop on replay and request fresh issuance. |
| Vault [KV v2](https://developer.hashicorp.com/vault/api-docs/secret/kv/kv-v2) reads an optional version at a mount and path. [Vault leases](https://developer.hashicorp.com/vault/docs/concepts/lease) cover dynamic secrets and service tokens. KV values have no lease. | Scope read policy to one data path. Separate unrelated fields into different paths because reading the object returns its contents. Fail on a missing pinned version. Renewing a login token does nothing to rotate a stored password. |

## Proposed boundary

Assume a trusted target worker, authenticated provider endpoint and independent
way to supply the first credential. Without those, allow reference editing only.
Vault here means HashiCorp Vault. Running the project's Vaultwarden fixture
provides no evidence for either provider.

1. **Review** an opaque provider alias, item, field, version policy, destination,
   service identity, target and delivery phase. Resolve aliases under local
   administrative policy. Bind its revision to approval so a project cannot
   redirect credentials. A preview makes zero provider calls. Show when the
   current value may change between review and use.
2. **Deliver** only after checking a separate grant for that binding. Give the
   worker a protected descriptor for bootstrap material. Keep plaintext and
   provider responses out of Blood planning, Nix inputs, argv, environment,
   UI, MCP and logs. Allow only a specific consumer and private runtime path.
   Reject links and unexpected owners. Evaluate [systemd credentials](https://www.freedesktop.org/software/systemd/man/latest/systemd.exec.html)
   for per-unit access via `LoadCredential=`. Verify memory and swap protections
   on the target. Do not assume an arbitrary temporary directory is private.
3. **Rotate** by staging the replacement, restarting the consuming unit under
   its own grant and checking application authentication. Retire the previous
   credential only after success where the service allows overlap. On failure
   report degraded service and reconcile actual validity before any retry.
   A generation rollback cannot restore a provider value.
4. **Expire** dynamic credentials against the returned lease deadline. Renew
   only when renewable and authorized, otherwise reacquire before expiry.
   Stop dependent use at the deadline if replacement fails. Keep lease IDs
   private. Journal only operation ID, phase, approved alias, safe version
   metadata and a bounded outcome code. Never log value hashes or raw errors.

## Acceptance before enabling a provider

Use controlled provider doubles and a disposable service. Generate a unique
synthetic marker in the double at runtime. Check successful delivery as the
intended UID, denial as another UID and cleanup on cancellation. Scan snapshots,
derivations, store outputs, process arguments and environment, both output
streams, history, browser and agent responses without printing matches.

Exercise absent credentials, wrong endpoint, stale alias mapping, timeout,
expired bootstrap, a still-valid Bitwarden session after local denial, a
missing KV version and failed lease renewal. Require identical refusals across
CLI, TUI, GUI and authorized MCP. Count calls to prove denied requests never
reach the provider. A double cannot establish SDK logging, cache behavior or
revocation timing. Verify those separately against isolated test accounts
before enabling an adapter.
