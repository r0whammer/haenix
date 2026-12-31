# Working on Haenix

Use [GitHub tracking](docs/engineering/github.md) for requirements and progress.
Look for existing issues before proposing new ones. Link relevant issues to
T3 threads and PRs. Distinguish local verification from merged work.

Read README.md and docs/roadmap.md first. Check git status and preserve unrelated changes. M2 is underway. The hand-authored homelab fixture is for evaluation only.

Use [engineering checks](docs/engineering/README.md) and the [T3 Code guide](docs/engineering/t3.md) for parallel work. Keep one writer per checkout. Never approve your own privileged changes.

## Before handing off any issue

The implementing agent automatically runs the [review loop](docs/engineering/README.md#issue-review-loop)
in the issue session. Do not wait for a webhook or create new T3 threads.
On authorized PRs, maintain one [PR status label](docs/engineering/README.md#pr-status-labels)
throughout the loop. Clear stale handoff labels before pushing a revision.
Never change GitHub for local-only work.

1. Run local checks and commit locally. Spawn two independent native read-only subagents
   with fresh context for the same base and head. One reviews correctness
   and acceptance, the other tests, security and authorization.
2. Wait for both. Fix findings yourself, add regression coverage and rerun
   checks. Send each revised candidate to two fresh reviewers with the
   outstanding findings to verify. Invalidate both verdicts if either SHA
   changes. Verify reviewer identities and roles independently of PR text.
3. Only after both pass, push the reviewed commit and open a draft PR or
   update the existing PR within the issue's authorization. Wait for CI
   on that exact revision. For a CI failure, fix it locally and return to
   step 1. Recheck both refs and get fresh passes before every push attempt.
4. Require all applicable CI (including browser), no outstanding findings,
   and a separate evaluator reproducing the task and a negative case on
   this pair. Critical changes need independent human security review and
   explicit approval. Report the exact commits, evidence, risks, skipped
   checks and [external verification](docs/engineering/review-gate.md)
   gaps. Withhold handoff on a blocker. Keep auto-merge off. Only the
   maintainer may merge.

## Implementation rules

- Work in Ubuntu x86-64 with the locked flake. Run `nix develop -c bash tests/check.sh` from the root. Serialize Blood builds within a workspace. Keep artifacts and scratch checkouts outside Git.
- Write application logic and tests in Blood. Use native Nix for modules and the existing Nix runtime for evaluation. Keep JS confined to host interop. Investigate toolchain problems and record reproduction, version and workaround in docs/research/blood.md before considering another language.
- Keep adapters thin, use explicit capabilities and distinguish reads, mutations, validation and activation. Never deploy, format disks or modify a live configuration without explicit authorization.
- Treat user modules as user-owned. No silent replacements, automatic Git resets or plaintext secrets in outputs, fixtures, logs or store inputs.
- Check upstream paths, revisions and individual licenses before reuse. Preserve required notices. Keep docs, decisions and tests synchronized with behavior. Make focused commits and report what was actually verified.
