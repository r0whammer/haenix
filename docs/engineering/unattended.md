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
  wall-clock seconds for the batch. Supply integer USD `remaining_cents`
  and a per-grant `max_cost_cents`. Missing caps and unknown fields are
  rejected. The sum of worst-case costs must fit. This offline probe only
  accepts zero-cost grants and has no provider access. This check does not
  impose limits on the supervising T3 account or coordinate daily spend.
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
   owner applies `agent:ready` as the last label change. Only that label and
   P0, P1 or P2 are allowed. Do not apply a label just to test the adapter.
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

Independent directories do not coordinate. Cross-host claims, narrowly scoped
worker credentials, provider budgets and isolation of a coding agent remain open in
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
   disposable VM. Allow 90 minutes per task and two repair attempts. Pause new
   dispatch at eight outstanding agent PRs or when the agreed daily usage cap
   is exhausted or unknown. These are proposed limits until enforced and tested.
4. Let one task block while the others finish. Exercise cancellation. Stop
   dispatch first, interrupt workers, revoke temporary grants and reconcile
   claims before resuming. Preserve unmerged work and diagnostic evidence.
5. Have a fresh reviewer inspect the diff and an evaluator follow the acceptance
   case. Hand off issue, PR, head SHA, checks, known risks, a two-minute synthetic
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
