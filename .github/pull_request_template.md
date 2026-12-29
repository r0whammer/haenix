## Outcome

Link the GitHub issue. Use `Refs #123` for partial work or `Closes #123`
when merging into main completes all criteria. Replace the example number.

What changed for the user? Give a short way to try it with synthetic data.

## Risk and review

The implementing agent gets both reviews before opening the PR and before
each push. After a CI failure, review the local fix again before pushing.
For routine changes, the maintainer can optionally test and merge after both
reviews and CI pass.
See `docs/engineering/README.md` for higher-risk decisions.

- Risk level and affected interfaces, permissions, dependencies or data
- Base and head SHAs reviewed, correctness and acceptance verdict
- Test coverage and security verdict, fixes, rechecks and outstanding decisions
- Recovery or revert plan for stateful changes

## Evidence

- Tested commit and environment
- Commands run, results and skipped checks with reasons
- Observable acceptance result and relevant performance changes

Keep credentials, private paths, session URLs and raw machine reports out of this description.
