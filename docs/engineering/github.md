# GitHub tracking

Use [milestones](https://github.com/r0whammer/haenix/milestones?state=all)
for delivery goals, [issues](https://github.com/r0whammer/haenix/issues)
for requirements and pull requests for implementation evidence. The
[roadmap](../roadmap.md) defines exit criteria. Record design rationale in
the repository. Keep active status and ownership in GitHub.

## Start work

The [pilot queue](unattended.md#queue) uses issue labels. Assignment to a
milestone or a P0 priority alone does not authorize autonomous work.

1. Search open and closed issues for the same outcome. Reuse an existing
   issue when it covers the requirement. File a separate regression if a
   previously accepted behavior breaks.
2. Use the requirement or bug form. Describe observable acceptance criteria.
   Split independently reviewable outcomes into sub-issues. Use GitHub's
   blocked-by relationship for prerequisites. A checklist is enough for
   steps that always ship together.
3. Assign one product (M) or engineering (E) milestone and one priority.
   P0 unblocks other work, P1 delivers the goal and P2 is follow-up.
   Cross-link related tracks instead of duplicating the issue. Leave a
   proposal unmilestoned until its scope is agreed.
4. Assign the accountable maintainer when known. Link the issue to its
   [T3 thread](t3.md). Start with [open P0 work](https://github.com/r0whammer/haenix/issues?q=is%3Aissue%20is%3Aopen%20label%3AP0)
   or [untriaged work](https://github.com/r0whammer/haenix/issues?q=is%3Aissue%20is%3Aopen%20no%3Amilestone).

## Finish work

Link the PR and map each criterion to a test, synthetic preview or explicit
remaining gap. Include the tested commit and skipped checks. Use `Refs #123`
for partial work and integration branches. Use `Closes #123` in the PR into
main only when it completes the issue. Keep the milestone on the issue to
avoid counting both the requirement and its PR as separate deliverables.

Before closing a milestone, verify its roadmap checks against merged code
and record the evidence in a linked issue. A milestone can have zero open
issues while an exit check still needs verification. Track that gap explicitly.
Keep public updates free of credentials, session links and private host data.
