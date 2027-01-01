# Generation recovery

## Open the deployment console

Open the exact loopback address of an existing [machine service](transport.md)
in a trusted browser. Enter the private session key and choose **Open deployment
console**. Pressing Enter opens the [configuration library](composition.md)
instead. Library assignments and automatic desktop sessions have no deployment
controls. The console cannot register a worker, choose an SSH destination,
grant itself permissions or supply probe results. An ordinary machine server
has no activation worker. Only the separately authorized disposable VM lab
currently supplies switch candidates and rollback tickets. In a regular
installation you can inspect status and validate a saved project. Recovery
actions stay unavailable without that worker.

Select a **Machine**. The console reads the first machine on connection.
Use **Refresh** to read the service again. The last observation shows the
active generation, available generations and service health as reported at
that read. Evidence expires within five seconds of sampling. When the target
is unreachable or the evidence is stale, activity and health are unknown.
Expand an entry in **Operation history** for the operation ID, change counts,
recorded health and possible operator actions. The journal retains the last
32 operations per target while the service survives. It has no generation
creation timestamps.

## Validate and review a switch

**Saved configuration** shows the snapshot fingerprint and trust policy.
Only use trusted, store-safe Nix sources. Offline evaluation runs project code.
When permitted, choose **Evaluate** and then **Run evaluation**, or choose
**Build**, **Run evaluation** and **Run build**. Use **Cancel check** between
stages. A running check can hold the service until it finishes or times out.
A [build](compute.md) alone grants no switch permission.

The worker supplies the [switch review](switch.md). Verify the selected
machine, route, root UUID, prior and candidate generations, system paths,
closure counts, service, observation, permit lifetime and full digest.
Check the acknowledgment and choose **Confirm switch** only for that exact
review. This queues one intent. The worker needs independent authorization
and rechecks the build and target before dispatch. Refresh after the operator
has checked the outcome. A queued intent does not establish successful
activation or healthy service.

## Request recovery

The console can offer only the healthy baseline of the latest failed
deployment. A historical entry or an available generation number alone cannot
establish eligibility. A blocked recovery needs a fresh observation of the
failing candidate and an available prior system.

1. Choose **Preview rollback**. Verify the operation, machine, running generation,
   rollback destination and change counts. A preview expires after two minutes.
2. Choose **Cancel recovery** to withdraw a preview or pending request before
   dispatch. To proceed instead, check the acknowledgment and choose **Request
   rollback approval**. An independent operator must authorize that exact
   prior system. A cancel request cannot stop a command already dispatched.
3. **Refresh** to check progress. A restored observation verifies the prior
   generation and passing health at the last check. A historical restoration
   needs new evidence before relying on it.

Closing the console clears the local session and views. Work may continue.
Reconnect to the same service to read the recorded state. If a review is
stale, refresh and inspect the latest operation. If a reply is lost, an
outcome is uncertain or rollback fails, stop and follow
[manual recovery](health.md#if-recovery-fails). Never repeat a command to
discover whether it ran.

A system rollback leaves saved files, Git history and persistent data in place. Activation scripts and services can still write data. Stop if compatibility is uncertain. Application data restoration requires separate planning and authorization. The reviewed difference compares the prior system with the original candidate. The saved difference compares the same prior system with a fresh saved project build and can differ from that review.

## Service integration

Keep one `haenix.recovery.Runtime {}` with the authenticated launcher's
serialized [operation runtime](history.md). The [console](../web/operations.js)
reads that runtime through the existing same-origin service. It sends each
request once and never advances a check or submits a confirmation on reconnect.

After authentication and origin checks, pass the single JSON header `X-Haenix-Recovery` on bodyless `POST /api/recovery` to `haenix.recovery.request(mut recovery, operations, raw)`. Deny `.None`. All five fields are strings. Send `machine`, `action` and empty `operation`, `generation`, `ticket` for `read`. For `preview`, `request` and `cancel`, echo those three fields from the most recent response. Reject a stale response by refreshing, never replaying an action. A ticket expires two minutes after preview and grants no activation capability.

1. Retain the private worker and its target. After failed checks, observe again at the rollback stage. Keep the verified target, profile, running system, service and inventory current. Evidence expires after five seconds. Supply `saved(mut recovery, worker, current)` only with an independently validated build of the current saved project. Refresh it after edits and restoration. Without fresh evidence the saved difference is unknown.
2. Read `pending(recovery, target)` before seeking approval. Bind this ticket, worker ID, route, previous generation link and destination build to a separate expiring rollback authorization in trusted memory. Never take a permit, clock or probe from the browser. Recheck that the exact prior link still resolves to the reviewed output and serialize profile changes and garbage collection.
3. Call `dispatch(mut recovery, mut target, worker, auth, fresh, probe, now, ticket)` with the revalidated prior build, current probe and trusted time in the permit's units. Only true permits one handoff. The [journal](history.md) marks the attempt uncertain before I/O. Never repeat a command on timeout or disconnect.
4. Call `haenix.operation.observe` at rollback with fresh probes. Use `.Pending` until the command is known to have completed. Use `.RollbackSucceeded` only on command success. A restored result requires the original candidate failure, exact prior profile and running system, and a passing service check. On failure or uncertainty follow [manual recovery](health.md). No automatic retries.

The launcher alone cannot issue permits, probe a guest or execute rollback.
Losing the service process discards pending tickets. Reconcile outstanding
work independently before restarting.

## Verification

Run `nix develop -c blood test -k recovery` for request parsing, selection binding, expiry, cancellation, replay and existing worker coverage. These checks do not operate a machine. The [health drill](health.md) covers the service decision in a disposable VM. End-to-end browser verification additionally requires a guest driver and independent approvals. Check the saved module bytes, Git HEAD and guest data marker before and after the attempt.

Run `nix develop -c bash tests/vm-recovery/run.sh` to reuse the isolated health guest with a passive [recovery checker](../tests/vm-recovery/main.blood). The driver tries a missing generation, then selects the recorded prior generation in a separate step. The checker verifies the failed and recovered observations and the guest data marker. It imports each terminal outcome into an empty journal to check failure reporting and stale preview rejection. The drill has no complete inventory or project build comparison. It deliberately withholds current status and does not exercise browser dispatch.

For slow software emulation, append `--slow-tcg` to allow 600 seconds for guest systemd devices, including the serial test channel. The driver still allows 840 seconds for the guest shell within a 1,200-second total budget. The option affects only the disposable guest.
