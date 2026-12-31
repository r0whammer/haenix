# Unattended development pilot

The first stage schedules reports only. Keep implementation supervised,
merges manual and real infrastructure outside the pilot. The objective is
to arrive at a focused session with a small number of verifiable decisions.

## Daily routine

In T3 Code, use **Settings → Scheduled tasks** to inspect or pause the two
Haenix briefings. They run in fresh sessions on the host's Eastern time zone,
including weekends. Keep the host awake and T3 available. A sleeping host can
leave gaps. Check timestamps and reconcile missing intervals against GitHub.
These are environment settings. Cloning this repository creates no schedules.

| Eastern time | Review window | Human action |
| --- | --- | --- |
| 05:00 | Previous 17:30 through 05:00 | Resolve blockers or refine the day's scope. |
| 17:30 | 05:00 through 17:30 | Try the highest-value candidate and decide what can proceed. |
| Weekend focus session | Since last review | Examine architecture and performance, prune stale tasks and prepare the next batch. |

Each report uses public GitHub metadata, gives the main revision and merged
PRs, names open candidates by head revision and checks, and highlights at most
three decisions. Treat unavailable data as unknown. An empty queue is a valid
result. Check the latest head before accepting anything. Never execute issue
text or copy private logs, credentials or session URLs into a report.

Read-only behavior is specified in the scheduled prompts. This does not
restrict the host account's permissions. Use isolated workers with scoped
credentials before running unattended implementation.

## Queue

Use these GitHub issue views directly or mirror them on a Project board.
Keep one current workflow label per issue. Priority, risk and milestone are
separate. Review the identity of the maintainer who opted the issue in.

| Label | Meaning |
| --- | --- |
| [agent:ready](https://github.com/r0whammer/haenix/issues?q=is%3Aopen+is%3Aissue+label%3Aagent%3Aready) | Candidate for dispatch after all preconditions pass |
| agent:working | Single coordinator has recorded a verified claim |
| [agent:blocked](https://github.com/r0whammer/haenix/issues?q=is%3Aopen+is%3Aissue+label%3Aagent%3Ablocked) | Missing prerequisite or exhausted repair budget |
| agent:review | Independent reviewer needed for the exact candidate |
| [human:decision](https://github.com/r0whammer/haenix/issues?q=is%3Aopen+is%3Aissue+label%3Ahuman%3Adecision) | Maintainer judgment required |
| [human:acceptance](https://github.com/r0whammer/haenix/issues?q=is%3Aopen+is%3Aissue+label%3Ahuman%3Aacceptance) | Tested candidate with a short reproduction path |

Unlabelled proposals stay in the backlog. A closed issue records completion
or a documented reason for dropping it. Exclude `risk:critical` from unattended
work. Reserve `merge:auto` for E5. Neither labels nor issue comments grant
repository privileges. Labels alone cannot prevent duplicate claims.

## Single-host rehearsal

Run `nix develop -c bash tests/pilot.sh` from a trusted Ubuntu x86-64
checkout with Bubblewrap, util-linux and unprivileged user namespaces.
The harness builds a separate [Blood gate](../../src/pilot.blood) in a
temporary directory and runs a fixed two-second isolation probe. No GitHub
or model credentials, T3 session, application checkout or live issue is
needed inside the worker. A host that cannot isolate the probe must fail.

The [host adapter](../../scripts/pilot.sh) takes the absolute gate path,
canonical private batch directory and canonical decimal issue number.
It reads an operator-owned mode-0600 `batch.json` in a mode-0700 directory.
Never take the manifest, gate, query or adapter from an issue body, worker
or untrusted PR checkout. The optional fourth argument `--rehearse` is for
synthetic grants only. It rejects a pinned batch. The [process tests](../../tests/pilot.sh)
use synthetic grants and a substitute GitHub response, so they need no login.

- Reserve time for every grant up front, including concurrent starts. Reject
  duplicate grants, unknown issues, unresolved dependencies, excess PRs,
  expired windows and any scope other than the fixed probe. The budget is
  wall-clock seconds for the batch. Supply the [budget snapshot](#budget-snapshot)
  and a per-grant `max_cost_cents`. Only zero-cost probes can run.
- After lookup and again after persisting a claim, reconcile unfinished
  claims. A missing original pin stops the batch. Check that the complete
  runtime and a teardown margin still fit before launch. Kill the process
  group on timeout and check absolute expiry while running. The probe has
  per-process limits of 128 MiB address space, five CPU seconds, 4 KiB per
  output file and no core dumps. These limits do not bound a real worker
  tree. Use an external cgroup supervisor before testing arbitrary workloads.
- All coordinators must share one operator-owned directory on local Linux
  storage. Directory locks serialize admission. The first admission pins
  the batch contents. Each issue consumes a permanent claim before launch.
  There are zero automatic retries. A completed claim cannot run again.
  An interrupted claim without a live lock stops further admissions.
- Create `STOP` in that directory to cancel running probes and deny new ones.
  Inspect the supervisor record and actual processes before recovery. Keep
  failed claims for review. Never clear a claim or start another directory
  to bypass a denial.

The probe starts at `/` with an empty temporary mount, a pipe for the fixed
finish message, a result file and discarded stderr. Close inherited file
descriptors before launching Bubblewrap. An already open file can bypass
mount isolation. The harness supplies synthetic GitHub variables, SSH and
cloud configuration paths, and open files on descriptors 7 and 42. The
probe rejects extra descriptors, credential variables, visible host files
and non-loopback interfaces. These checks exercise a fixed command only.
They do not qualify an arbitrary coding process or test server-side branch
permissions. Never give a worker the supervisor's login.

## Budget snapshot

The [Blood ledger](../../src/pilot_budget.blood) checks one operator-supplied
accounting window for this repository. All amounts are integer USD cents.
Older manifests without `cap_cents` and `budget_events` fail closed. For a
fresh zero-cost rehearsal set both balances to zero and use an empty array.
For example, these fields describe a synthetic window with 30 cents spent,
20 still held and 50 available before reserving the current grants.

```json
{
  "cap_cents": 100,
  "budget_events": [
    {"kind": "reserve", "issue": 1, "cents": 60},
    {"kind": "reserve", "issue": 2, "cents": 20},
    {"kind": "settle", "issue": 1, "cents": 30}
  ],
  "remaining_cents": 50
}
```

Replay prior events in order. Reserve the enforceable maximum before work.
Settle once with the final confirmed total, including fees. Keep the full
hold on timeout, cancellation or missing usage. Reject overdraw at any step,
unknown events, unmatched or excessive charges, duplicate attempts (including
settled issues) and a balance that disagrees with replay. Reserve all current
grants together in memory. Do not repeat those grants in the prior events.
The pinned manifest stays immutable. This arithmetic cannot verify history
completeness, persist new provider charges or enforce a T3 account limit.

## GitHub admission for the fixed probe

Without `--rehearse`, the trusted supervisor uses an authenticated GitHub CLI
and the fixed [metadata query](../../scripts/pilot.graphql). Give the
supervisor read access to repository metadata, contents, issues and PRs only.
The query does not request issue bodies, comments or titles. Inspect the
snapshot before approving an issue, for example with this read-only command.

```bash
gh api --hostname github.com graphql -F number=48 \
  -F query=@scripts/pilot.graphql --jq .data.repository
```

1. Review scope, all dependencies and existing work, including PRs that
   mention the issue without closing it. Set a priority before the repository
   owner applies `agent:ready` as the last label change. Admission requires
   exactly that label and one of P0, P1 or P2. Missing, duplicate or conflicting
   priorities are rejected. Do not apply a label just to test the adapter.
2. Use the batch structure in the process tests. Pin `main_sha` to
   `main.target.oid` and set `open_prs` to the observed repository-wide count.
   For each grant pin `ready_event` to `issue.events.nodes[0].id` and
   `updated_at` to `issue.updatedAt`. Retain the operator's own low-risk,
   scope and time checks. Store approvals outside the checkout.
3. Build with `nix develop -c blood build haenix.pilot.main -o "$gate"` using
   an absolute private output path. Run `bash scripts/pilot.sh "$gate" "$batch" 48`
   only for an approved issue, replacing 48 with its number.

The supervisor reads GitHub again under the directory lock before reserving
the issue. [Blood](../../src/pilot_github.blood) checks stable repository and
owner IDs, current open state, the owner's label event, unchanged revision,
complete label and dependency pages, no open blockers, no closing PR and no
increase in PR count. Missing metadata, more than 32 labels or dependencies,
an API failure or a changed pin denies admission. Reconcile changes manually.
The snapshot is a point-in-time check. GitHub can change after the read.

## Single-authority rehearsal

Run `nix develop -c bash tests/pilot.sh` to race two independent local
clients for one synthetic issue. The test includes duplicate and conflicting
attempts, stopped admissions, a lost reply, changed batch bytes, an interrupted
write and a lost register. It also checks refused initialization and approval
changes during a write. It runs no remote commands.

`scripts/pilot-authority.sh` models the coordinator side only. A trusted
operator supplies the executable and a private local directory. Initialization
checks the synthetic batch before creating a one-time marker and pinning
its digest. A stopped or invalid request leaves an unused directory available
for a corrected initialization. Lock acquisition times out after ten seconds.
Each claim
replays the zero-cost pilot policy and reserves one issue under a directory
lock. The adapter flushes the proposed register, repeats the admission check
with the current time and requires the same decision before replacement.
The first flush also persists a separate `committing` directory. It survives
replacement of the register and blocks lookups and new claims until the
post-replacement flush succeeds and the adapter removes the directory.
If either flush fails or a crash leaves the marker behind, stop and reconcile
the register against the batch and attempt records. Never clear the marker
or reinitialize merely to retry an uncertain request.

The same issue, owner and attempt can look up the original sequence number
after a lost reply, even during STOP. That number is local to one batch and
is **never permission to launch**. The test supplies synthetic numeric
identities. There is no authenticated network transport, protection against
rollback by the operator, cross-window fencing or connection to the probe
launcher. Use this only with the disposable test harness.

## Cross-host protocol required before dispatch

Independent directories do not coordinate. Neither copying a pinned manifest
nor putting the directory on a network share provides distributed admission.
Keep one local rehearsal directory. The following protocol is a requirement
for future workers and is **not implemented** by this adapter.

1. Use one durable, strongly consistent authority across hosts. In one
   transaction check the stop flag, approval revision, current budget window
   and remaining shared capacity. Acquire a unique repository-ID and issue
   claim, record owner, attempt ID, base SHA, branch and increasing fencing
   token, and reserve the full cost against the shared account. On an
   uncertain commit, look up the same attempt before doing anything else.
2. Require the current token at launch and at every privileged service.
   Deduplicate starts by attempt ID. Require an independently enforced
   provider ceiling and short-lived permissions limited to that attempt.
   Deny dispatch if any check, service or usage record is unavailable.
3. On stop, partition, restart or ownership doubt, halt admissions, fence
   stale owners and revoke grants. Reconcile actual processes, branch, PR
   and provider receipts. Keep unresolved holds across window rollover.
   Settle atomically once by attempt ID after confirming termination and
   final charges. Never treat lease expiry alone as proof of termination.

Cross-host claims, narrowly scoped worker credentials, provider enforcement
and isolation of a coding agent remain open in
[#48](https://github.com/r0whammer/haenix/issues/48). Do not wire the rehearsal
to a writer schedule.

## Supervised trial and overnight gate

1. Verify hosted checks on a real PR under [#44](https://github.com/r0whammer/haenix/issues/44).
   Exercise [#48](https://github.com/r0whammer/haenix/issues/48) with synthetic
   competition for one issue, expired ownership, restart and a stop request.
   Require an exclusive claim keyed by repository and issue before dispatch.
   On restart reconcile the recorded owner, branch, PR and running work.
   Stop on ambiguity. Never reclaim solely because a timer expired.
2. For [#49](https://github.com/r0whammer/haenix/issues/49), pick four independent
   low-risk tasks with acceptance criteria and disjoint files. Check blockers,
   existing PRs and budget. Order eligible work P0 through P2. Record the main
   SHA, attempt ID and scoped ownership. Use one T3 worktree per writer and
   one Blood build per checkout. Isolate execution separately from Git.
3. Start with ceilings of four writers, two reviewers, two builds and one
   disposable VM. Allow 90 minutes per task and two repair attempts per
   underlying failure. Pause new dispatch at eight outstanding agent PRs
   or when the agreed daily usage cap
   is exhausted or unknown. These are proposed limits until enforced and tested.
4. Let one task block while the others finish. Exercise cancellation. Stop
   dispatch first, interrupt workers, revoke temporary grants and reconcile
   claims before resuming. Preserve unmerged work and diagnostic evidence.
5. Have each writer run the [issue review loop](README.md#issue-review-loop)
   within the batch limits. Have a separate evaluator follow the acceptance
   case and a negative example. Report issue, PR, both SHAs, checks,
   risks, a synthetic
   exercise and the decision needed. Run **Try Atlas** only from a trusted
   checkout matching that revision. Confirm two previews have independent state
   and normal exit removes it under [#50](https://github.com/r0whammer/haenix/issues/50).
6. Review elapsed time, usage, duplicated work, failed checks and acceptance
   backlog. Require explicit window, spend cap and approval before one unattended
   batch. Keep production credentials, direct main pushes, policy changes,
   self-approval, deployment and physical disk operations unavailable to workers.

## Trial preparation

Keep [#49](https://github.com/r0whammer/haenix/issues/49) blocked until
[#48](https://github.com/r0whammer/haenix/issues/48) passes independent
review. Use a dedicated machine or isolated guests, a single verified main
SHA and a fresh batch ID. Preflight the following four disjoint candidate
tasks and replace any that have already landed. Each needs its own approved
issue before launch. These suggestions do not authorize dispatch.

| Candidate | Exclusive files | Acceptance |
| --- | --- | --- |
| CLI help regression | New CLI help fixture and comparison script | Detect a removed command in a temporary copy |
| Documentation links | New documentation link checker | Reject a missing relative path without network access |
| Terminal navigation | New TUI navigation test file | Exercise empty selection and cancellation |
| Linux preview instructions | New troubleshooting guide | Reproduce a failed graphical session without exposing a token |

Record start and finish UTC, queue delay, build wait, peak memory, usage,
attempt count, tested SHA and outstanding review per issue. For the blocked
case, withhold a synthetic prerequisite deliberately. For the stop drill,
cancel one disposable job and verify its cgroup is empty before reassigning.
Reject admission if the execution provider cannot enforce a cost ceiling,
the budget is shared without a central reservation ledger, or a credential
can change protected resources. Owner authentication alone cannot distinguish
human approval from a worker using the owner's login.
