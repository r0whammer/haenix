# Independent review and the external check

The [issue loop](README.md#issue-review-loop) applies before every push.
The external check is a **pilot**. The code here lets an operator verify
one attempt from an independent installation. No GitHub App, push broker,
webhook, branch rule or standing service is installed by this change.

## Audit of main

At [d75e72e](https://github.com/r0whammer/haenix/commit/d75e72e40e2ce51afea1c0b690f5d59cfb995c0b)
on 2026-12-31 UTC, [rule 30754523](https://github.com/r0whammer/haenix/rules/30754523)
was active on `refs/heads/main` with no bypass actors. Classic protection
returned 404. The rule prevents deletion and non-fast-forward updates,
requires a PR and resolved review threads, and requires strict, up-to-date
`Haenix / quality`, `Haenix / core` and `Haenix / parity` from GitHub
Actions (integration 15368). Browser runs too. Auto-merge was off.

Approvals required were zero. Stale dismissal, latest-push approval and
code-owner approval were off. GitHub can [accept skipped or neutral
checks](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches).
An Actions source pin identifies the app, not the workflow or reviewers.
These rules cannot authenticate two pre-push sessions, detect all findings,
require a separate evaluator or decide which changes need security approval.

- [#84](https://github.com/r0whammer/haenix/pull/84) targeted
  `engineering/unattended-pilot` after [#51](https://github.com/r0whammer/haenix/pull/51)
  had integrated `7dd6491`. [#85](https://github.com/r0whammer/haenix/pull/85)
  targeted #84's branch. The later integration on the pilot branch did not
  reach main. Carry over only the review loop, template, T3, pilot and label
  guidance. All five PR labels already existed.
- [#75](https://github.com/r0whammer/haenix/pull/75) reported earlier pairs
  `0ee0919 → fa183c9` and `9847884 → 98235c1`, then
  `6edb2c4bc9593b8e7399c23079c0bafc4fc5a975` →
  `42820579e9250a09e7a9468ae8c44c025f3f9f33`. The final
  [run](https://github.com/r0whammer/haenix/actions/runs/52878974740)
  passed four jobs and its head tree matches main. GitHub recorded three
  `COMMENTED` reviews by the author (one stable account ID), zero independent
  approvals. The last report still requested human security approval. This
  neither disproves private reviews nor supplies independent sign-off.

## Trust boundary

Run the installed check on a clean, operator-controlled Ubuntu host with a
fixed PATH, Git configuration and no candidate access to files, credentials,
network configuration or processes. Pin an independently reviewed release
of the Blood binary, both adapters, GraphQL query and signer roster outside
the candidate. Never load a PR checkout, its flake, its workflow, a supplied
JSON verdict or executable artifacts into the verifier. The repository
copies are proposed source. Running tests from a PR gives test evidence only.

Only a trusted operator can enroll identities. Confirm exclusive control,
role and delegation with each principal separately and pin the actual public
key fingerprint and immutable account ID. Revoke compromised access and
invalidate affected attempts immediately. A signer for a native agent must
authenticate a fresh assigned session and its direct result, including the
reviewed diff, open findings and role. Never give a writer a shared key or
accept the writer's transcript as authority. Different IDs alone cannot
establish independent control. The operator must also confirm the designated
security approver is a human using a separately controlled account.

1. Build `blood build haenix.review_gate.main -o "$out/review-gate"` in the
   locked development shell of the approved release. Install
   [review-receipts.sh](../../scripts/review-receipts.sh),
   [review-gate.sh](../../scripts/review-gate.sh) and
   [review-gate.graphql](../../scripts/review-gate.graphql) alongside it.
   Use Bash, Git, jq, OpenSSH, curl and util-linux. Keep private keys with
   the respective reviewers. The owner-only `roster.json` (0600) has
   `correctness`, `security` and `evaluator` objects, each with `id` (GitHub
   user node ID starting with `U_`) and `key` (bare `ssh-ed25519 BASE64`).
   `human` is the allowlisted security approver's node ID or an empty string
   when none is enrolled. Missing authority must block critical handoff.
2. The operator owns a fresh private 0700 directory per attempt. Write one
   line to `request` (0600) with space-separated fields
   `branch base head previous author risk nonce`. Use the target branch's
   full current main SHA, full local head and expected remote topic SHA
   (40 zeroes for creation), author node ID and 64 fresh random lowercase
   hex digits for the nonce. Independently classify the **whole diff**
   including renames, workflows, test weakening and permissions. Use
   `critical` for critical or uncertain work. Use `routine` only when both
   reviewers agree no security sign-off is needed. Elevated work still
   requires the separate human decision. Neither labels nor PR text set risk.
3. Only a reviewer who passed the exact pair with no open findings signs
   the following UTF-8 line with one trailing LF using OpenSSH namespace
   `haenix-review-v1`. Replace angle brackets with the specified values.
   Store each detached signature as `<role>.sig` in the operator directory.

   ```text
   haenix-v1 r0whammer/haenix main <branch> <base> <head> <previous> <author> <risk> <nonce> <role> <id> PASS findings=0
   ```

4. Immediately before a push the trusted publisher runs
   `bash "$out/review-receipts.sh" pre-push "$case_dir" "$base" "$head"`.
   It verifies both role signatures, distinct keys and IDs, main and topic
   tip, and consumes the attempt even on refusal. Only on exit zero may the publisher
   fast-forward that owned ref to that exact commit. It must independently
   verify the actual writer, ownership, ancestry and refs and retain the
   protected `admitted` record. The script never pushes. On failure, drift,
   new findings or revocation create `STOP`, retire the directory and
   restart with a new nonce and **two new reviews**. Never reuse a case, even
   after a failed publication or a ref moving back. Ref observation and push
   are separate operations.
5. Have the separate task evaluator sign its own result. For critical work
   require the authorized human's GitHub `APPROVED` review of this head,
   with the following exact unedited body. Keep detailed findings in review
   threads. Replace the placeholders with the PR number, full SHAs and
   the public attempt nonce.

   ```text
   Haenix security APPROVE r0whammer/haenix#<number> <base> <head> <nonce>
   ```

6. Feed a short-lived read token on stdin to
   `bash "$out/review-gate.sh" "$pr" "$base" "$head" "$case_dir"`.
   Use a credential broker, never put credentials in arguments, logs or
   the store. The service needs read access to PRs, repository metadata,
   collaborator permissions, contents and Actions. Require exit zero and
   `pass`. Every other outcome blocks, including outages or partial reads.
   The adapter writes a local `STOP` marker on observed ref drift, including
   a mismatch during the second read. A service must also track changes
   between observations. Restoring an old SHA never restores consent.

The [Blood decision](../../src/review_gate.blood) checks independent
identities against the author, commit contributors and Actions actor.
The human must still have write, maintain or admin permission and a current
approval on this pair and attempt. Resolve all threads and clear current
objections. The check only supports open, same-repository main PRs, the pinned
workflow directory, a single unambiguous PR run and its current attempt
with all four jobs successful. Extra workflows, missing jobs, duplicate
runs, truncated pages, unknown identities and changed policy require
investigation. Review new CI requirements and update the independent pin
before accepting them. Reviewers still assess whether the tests are adequate.

## Rehearse before enforcement

Run `nix develop -c bash tests/check.sh`. The Blood cases and
[process drill](../../tests/review-gate.sh) exercise synthetic signatures,
one-use admission, a valid critical approval, forgery, stale commits,
revocation, incomplete evidence, failed CI and unresolved findings. The
drill substitutes Git and HTTP and destroys temporary test keys on exit.

On a disposable draft leave an unrelated label, add an unsupported PASS
claim and exercise [status transitions](README.md#pr-status-labels).
[Draft #88](https://github.com/r0whammer/haenix/pull/88) tested the negative
case against live metadata. Green CI with no authenticated receipts was
refused. This was an external command, not a GitHub check run. A successful
signed live path and an enforced merge refusal remain unproven.

Before requiring anything, provision independent signers and a human
approver. Use an isolated publisher for pre-push enforcement. GitHub PR
checks happen after publication. Use a separate least-privilege
[GitHub App](https://docs.github.com/en/rest/checks/runs) for check runs,
with no deployment or merge grant. A personal repository cannot use
organization-required workflows. Never accept a same-named commit status
or a check from arbitrary Actions jobs as the trusted result.

A service must recheck on changes to either ref, approval, thread, CI run,
authority or findings and invalidate old results. A head-only green check
can outlive its base, PR or reviewer. Recheck at the manual decision.
Demonstrate a real authorized positive, failed and spoofed reviews, a
changed base alone, a changed head, repair, revocation, blocked integration
and recovery on a disposable PR first. Only then add the check pinned to
[its expected App](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets)
and browser alongside the existing protections. Read back all rules,
sources and bypasses. Keep auto-merge off and merges manual. Roll back only
the new requirement if necessary, preserve all existing protection and
withhold handoff until evidence is restored. Do not enable webhooks or
change deployment permissions.
