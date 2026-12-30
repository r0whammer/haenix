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
| 07:00 | Previous 17:30 through 07:00 | Resolve blockers or refine the day's scope. |
| 17:30 | 07:00 through 17:30 | Try the highest-value candidate and decide what can proceed. |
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
   underlying failure. Pause new
   dispatch at eight outstanding agent PRs or when the agreed daily usage cap
   is exhausted or unknown. These are proposed limits until enforced and tested.
4. Let one task block while the others finish. Exercise cancellation. Stop
   dispatch first, interrupt workers, revoke temporary grants and reconcile
   claims before resuming. Preserve unmerged work and diagnostic evidence.
5. Have each writer run the [issue review loop](README.md#issue-review-loop)
   within the batch limits. Have a separate evaluator follow the acceptance
   case. Hand off issue, PR, head SHA, checks, known risks, a two-minute synthetic
   exercise and the decision needed. Run **Try Atlas** only from a trusted
   checkout matching that revision. Confirm two previews have independent state
   and normal exit removes it under [#50](https://github.com/r0whammer/haenix/issues/50).
6. Review elapsed time, usage, duplicated work, failed checks and acceptance
   backlog. Require explicit window, spend cap and approval before one unattended
   batch. Keep production credentials, direct main pushes, policy changes,
   self-approval, deployment and physical disk operations unavailable to workers.
