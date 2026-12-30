# Generation recovery

> The machine editor described here has been retired. For the current app,
> see [Compose a configuration](composition.md). The [machine API](transport.md)
> remains available to separate clients. UI examples below refer to the previous interface.

Use the selected machine's operation history to inspect its recorded changes and current inventory. The recovery panel offers only the healthy baseline of the latest failed deployment. An older journal entry, an available generation number or an unreachable target cannot establish eligibility. The journal does not supply generation creation timestamps.

When the current candidate is failing, select **Preview rollback**. Verify the machine, running and destination generations and change counts. **Request rollback approval** asks an independent operator to review the exact prior system. **Cancel recovery** withdraws the request before dispatch. Neither action grants permission to run a command.

A system rollback leaves saved files, Git history and persistent data in place. Activation scripts and services can still write data. Stop if compatibility is uncertain. Application data restoration requires separate planning and authorization. The reviewed difference compares the prior system with the original candidate. The saved difference compares the same prior system with a fresh saved project build and can differ from that review.

## Service integration

Keep one `haenix.recovery.Runtime {}` with the authenticated launcher's serialized [operation runtime](history.md). Load the stylesheet and script with a section named `recovery-panel`. Call `window.haenixRecovery(machine, session)` on selection. The `haenix-recovery` event with detail `{ machine }` focuses the selected panel. The existing operation reader refreshes the hub.

After authentication and origin checks, pass the single JSON header `X-Haenix-Recovery` on bodyless `POST /api/recovery` to `haenix.recovery.request(mut recovery, operations, raw)`. Deny `.None`. All five fields are strings. Send `machine`, `action` and empty `operation`, `generation`, `ticket` for `read`. For `preview`, `request` and `cancel`, echo those three fields from the most recent response. Reject a stale response by refreshing, never replaying an action. A ticket expires two minutes after preview and grants no activation capability.

1. Retain the private worker and its target. After failed checks, observe again at the rollback stage. Keep the verified target, profile, running system, service and inventory current. Evidence expires after five seconds. Supply `saved(mut recovery, worker, current)` only with an independently validated build of the current saved project. Refresh it after edits and restoration. Without fresh evidence the saved difference is unknown.
2. Read `pending(recovery, target)` before seeking approval. Bind this ticket, worker ID, route, previous generation link and destination build to a separate expiring rollback authorization in trusted memory. Never take a permit, clock or probe from the browser. Recheck that the exact prior link still resolves to the reviewed output and serialize profile changes and garbage collection.
3. Call `dispatch(mut recovery, mut target, worker, auth, fresh, probe, now, ticket)` with the revalidated prior build, current probe and trusted time in the permit's units. Only true permits one handoff. The [journal](history.md) marks the attempt uncertain before I/O. Never repeat a command on timeout or disconnect.
4. Call `haenix.operation.observe` at rollback with fresh probes. Use `.Pending` until the command is known to have completed. Use `.RollbackSucceeded` only on command success. A restored result requires the original candidate failure, exact prior profile and running system, and a passing service check. On failure or uncertainty follow [manual recovery](health.md). No automatic retries.

The launcher alone cannot issue permits, probe a guest or execute rollback. Session loss discards pending tickets. Reconcile outstanding work independently before restarting.

## Verification

Run `nix develop -c blood test -k recovery` for request parsing, selection binding, expiry, cancellation, replay and existing worker coverage. These checks do not operate a machine. The [health drill](health.md) covers the service decision in a disposable VM. End-to-end browser verification additionally requires a guest driver and independent approvals. Check the saved module bytes, Git HEAD and guest data marker before and after the attempt.

Run `nix develop -c bash tests/vm-recovery/run.sh` to reuse the isolated health guest with a passive [recovery checker](../tests/vm-recovery/main.blood). The driver tries a missing generation, then selects the recorded prior generation in a separate step. The checker verifies the failed and recovered observations and the guest data marker. It imports each terminal outcome into an empty journal to check failure reporting and stale preview rejection. The drill has no complete inventory or project build comparison. It deliberately withholds current status and does not exercise browser dispatch.

For slow software emulation, append `--slow-tcg` to allow 600 seconds for guest systemd devices, including the serial test channel. The driver still allows 840 seconds for the guest shell within a 1,200-second total budget. The option affects only the disposable guest.
