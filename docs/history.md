# Following a deployment across reconnects

[Issue 27](https://github.com/r0whammer/haenix/issues/27) adds a native [Blood journal](../src/history.blood), [read adapter](../src/operation.blood) and [worker adapter](../src/operation_worker.blood). History survives client disconnects while the service retains its state.

## Browser reads

The [deployment console](recovery.md) reads this journal on connection,
machine selection and refresh. A library's [generation history](generations.md)
comes from a separate read-only SSH observation.

Call `haenix.operation.open(names)` once for the authenticated launcher's frozen project, machine list and snapshot. Keep that Runtime across connections. The single principal, project and snapshot each use process-local handle 1. Targets use one-based machine positions. The resulting dotted IDs are meaningful only within that launch. Multi-session hosts must allocate distinct scope handles and share the same serialized journal for a physical target.

After the same authentication and origin checks as machine discovery, route a bodyless `POST /api/operations` with exactly one `X-Haenix-Machine` header to `haenix.operation.response(runtime, machine)`. Deny unknown selections. The v1 response includes the machine, oldest-first operations, target state, active generation or null, available generations, observed health, hub step and status. Operator actions describe the workflow. The browser has no execution controls. An empty launcher has no worker evidence and returns empty history with stale target state.

Use the [machine API](transport.md) to retrieve retained operations by scope. The configuration editor does not run a deployment worker or present a deployment history.

## Worker handoff

Only a trusted owner can call `start` with a reviewed pair of builds, route, generation mapping and healthy baseline. This represents repeat validation of reviewed inputs. Retain the returned Worker privately only for a new request. Use the journal's report and cancel functions below. For each dispatch, supply a separately issued Authorization binding the operation and stage to an activation permit. The adapter verifies the route and both reviewed and fresh outputs before reserving the handoff. Only a successful dispatch decision lets the caller invoke its execution driver once.

Serialize probes with worker updates. Call `observe` with the originating stage and the verified running system, profile, service observation and generation inventory. An observation can advance the journal only when settled. Restoration also requires the driver's explicit rollback success and the verified health decision. The return value reports a journal transition. A read can still update the ephemeral observation without advancing the journal. Refresh after a stage change. Evidence expires after five seconds. Pending commands, incomplete inventories, more than 256 generations and unmapped systems cannot confirm activity. The browser launcher alone does not collect target observations, issue permits or run deployment workers.

## Service contract

Keep one journal per physical target, shared across principals and projects. Serialize calls against it. Resolve the authenticated principal, authorized project, verified destination and immutable reviewed snapshot to nonzero public handles independently on each request. Never accept a client-built scope, journal, grant, build, observation or clock. Read permission is sufficient for `list` and `read`. Check change or compute permissions separately before starting work or accepting cancellation. Only trusted workers report progress and reconcile.

1. Allocate a strictly increasing request serial per target. Reuse it on retransmission. Call `begin` with the observed previous generation, proposed generation identifier and `summarize(haenix.validation.changes(before, after))`. The runtime must bind those generation identifiers to the reviewed outputs. The summary counts changed source paths and added and removed closure entries. The journal keeps the latest 32 operations, including any pending one. A duplicate returns its original ID without starting work again. An evicted serial cannot be reused. Only the service that inserted a new record should start a worker.
2. Report evaluation, build and transfer in order, including any repeated [validation](validation.md) before activation. Progress is per stage, from 0 through 99. Completion advances to the next stage. Failure stops preparation. Cancellation through the switch approval prompt prevents dispatch and ignores late completions. Stop any running preparation worker separately.
3. Reconnect with `list` for the authorized scope and `read` for an ID. Supply a new runtime observation for that ID and stage. Display the record as historical information. Only a confirmed target observation identifies the current generation. Return `Unreachable` on contact failure and `Stale` for cached, unverified, incomplete or superseded evidence. A confirmed inventory must include its active generation. Never infer activity from the proposed generation or last successful check.
4. For a switch or rollback, obtain independent approval for that ID, stage and destination generation outside the requesting client. Bind the corresponding validation approval to that grant in trusted memory. Revalidate the destination and build, then call `claim` with a fresh pre-dispatch observation and trusted Unix seconds. A switch requires a healthy baseline. A rollback requires the candidate to remain unhealthy and the previous generation to remain available. Only a true result permits a single handoff to the execution adapter. The journal marks the result uncertain before I/O. Never repeat the command on disconnect.
5. After dispatch, use `reconcile` with a new observation marked `settled` only when the runtime has ruled out an outstanding command and checked the running generation on the verified target. An unreachable, stale or pending result keeps the journal blocked. A confirmed switch advances to checks. Supply a separate health observation for that stage. A failing check enables a separately approved rollback. Restoration requires both the prior generation and passing health. A settled mismatch ends the attempt as failed. A retry requires fresh review and a new serial. Generation rollback does not restore application data.

Stored records contain only public numeric identifiers, counts, progress and typed outcomes. Inventory, credentials, raw diagnostics, approval details and build contents stay out of the journal. After service state loss, block new work until an independent target and outstanding-command check and fresh authorization. This in-memory API cannot ensure replay protection across service restarts.

## Verification

Run `nix develop -c blood test -k history` and `nix develop -c blood test -k operation` or the full `nix develop -c bash tests/check.sh`. The [journal fixtures](../src/history_tests.blood) and [runtime tests](../src/operation_tests.blood) simulate observations and use real approval checks. They launch no guest and exercise no local or SSH activation.
