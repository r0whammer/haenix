# Switch and verify

> The machine editor described here has been retired. For the current app,
> see [Compose a configuration](composition.md). The [machine API](transport.md)
> remains available to separate clients. UI examples below refer to the previous interface.

The authenticated switch panel reads the same per-machine [operation journal](history.md) as the hub. An ordinary workspace starts with an empty `haenix.switching.Session`. No CLI, MCP or web request can register a worker, supply a build, select an SSH destination or mint an activation permit. Synthetic fixtures cannot be switched.

## Disposable guest driver

Use a single serialized owner for the session, operation runtime and guest executor. Never point the driver at the host. The following calls are in [the native switch module](../src/switch.blood).

1. Obtain a reviewed build from the trusted build service. Validate the [native target](targets.md) independently. The build evaluation must match `activation.evaluation(identity, native)`, including the hardware review digest and derivation. Observe the running system, current profile, available generations and service in the guest. Supply the reviewed generation mapping and route in `operation.Review`.
2. The independent lab operator grants a route-bound `activation.Permit` for that exact build with a deadline in the driver's `Clock.now()` nanoseconds. Call `prepare` with the target and a new increasing serial. Keep that permit private. A standalone VM manifest using Unix seconds needs its own time validation before issuing a session permit.
3. Under the lab's transfer permission, report the real copy result with `transfer`. Refresh the starting observation with `observe` at `.Switch` while awaiting confirmation. Samples expire after five seconds. A false return from `observe` means the journal did not advance. The sample can still refresh.
4. A human confirms the digest displayed for the machine. Only a current, healthy starting generation enables confirmation. The digest binds the scoped operation, native identity, route-bound build permit including expiry and closure, previous build, generations, links and service. A confirmation queues one intent. Before execution, revalidate the actual guest identity and re-realize the reviewed build. Pass both and a fresh probe to `claim`. Dispatch only on true. Drift consumes the intent and cancels the operation. If a review expires before confirmation the driver must cancel it through `history.cancel` before starting another.
5. Report interrupted work as pending or unreachable. Probe again after the command settles. A profile pointing at the candidate while the old system runs stays uncertain. Do not retry activation. After a settled `.Switch` observation advances the operation, take another probe at `.Checks`. The service must be active on the expected running generation. Continue refreshing the stage for live status. An inactive service records the attempt for a separately authorized recovery. System rollback does not restore application data.

## Browser contract

The switch panel distinguishes a settled generation mismatch from a pending handoff. During recovery it reports pending or failed rollback, and only reports current restoration when the prior generation and passing health are freshly observed. After the sample expires, the panel labels restoration as historical.

Send a bodyless authenticated POST to `/api/switch` with `X-Haenix-Switch` containing JSON such as `{"machine":"lab","action":"status","digest":""}`. For `approve`, echo only the selected review's digest in the same three fields. The [response adapter](../src/switch_response.blood) rejects extra fields. After a lost reply read status again. The panel never retries a confirmation automatically. The host calls `window.haenixSwitch(machine, session)` on selection. Failures link to `#recovery-panel`.

Run `nix develop -c blood test -k switch` to exercise both routes with controlled observations. These tests cover authorization, transfer failure, stale builds, changed identity, interruption, service failure and observation expiry. They do not exercise a live executor. The [activation lab](vm-activation.md) describes the separate VM transport tests.
