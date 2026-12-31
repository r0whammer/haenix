## Outcome

Link the GitHub issue. Use `Refs #123` for partial work or `Closes #123`
when merging into main completes all criteria. Replace the example number.

What changed for the user? Give a short way to try it with synthetic data.

## Risk and review

The implementing agent gets both reviews before opening the PR and before
each push. Restart both if either SHA changes, including after a CI repair.
Keep auto-merge off. Only the maintainer merges. See the engineering guide.
This description is a report. The verifier obtains evidence independently.

- Risk level and affected interfaces, permissions, dependencies or data
- Base and head SHAs reviewed, correctness and acceptance verdict
- Test coverage and security verdict, fixes, rechecks and outstanding decisions
- Reviewer identities and role verification, outstanding threads or objections
- Independent human security approval on this pair for critical changes
- Recovery or revert plan for stateful changes

## Evidence

- Separate evaluator, synthetic task, observed result and negative case
- Tested commit and environment, all four CI jobs and any other applicable checks
- External verification result, PR status label and remaining manual decisions
- Commands run, results and skipped checks with reasons
- Observable acceptance result and relevant performance changes

Keep credentials, private paths, session URLs and raw machine reports out of this description.
