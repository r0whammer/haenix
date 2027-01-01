# Working on Haenix

Use [GitHub tracking](docs/engineering/github.md) for requirements and progress.
Look for existing issues before proposing new ones. Link relevant issues to
T3 threads and PRs. Distinguish local verification from merged work.

Read README.md and docs/roadmap.md first. Check git status and preserve unrelated changes. M2 is underway. The hand-authored homelab fixture is for evaluation only.

Keep the [compatibility tracker](docs/compatibility/README.md#feature-checks) current with feature changes. Add unit and browser evidence for each shipped workflow and leave unimplemented workflows marked as skipped.

Use [engineering checks](docs/engineering/README.md) and the [T3 Code guide](docs/engineering/t3.md) for parallel work. Keep one writer per checkout. Report the reviewed commit, acceptance evidence, risks and skipped checks. Never approve your own privileged changes.

- Work in Ubuntu x86-64 with the locked flake. Run `nix develop -c bash tests/check.sh` from the root. Serialize Blood builds within a workspace. Keep artifacts and scratch checkouts outside Git.
- Write application logic and tests in Blood. Use native Nix for modules and the existing Nix runtime for evaluation. Keep JS confined to host interop. Investigate toolchain problems and record reproduction, version and workaround in docs/research/blood.md before considering another language.
- Keep adapters thin, use explicit capabilities and distinguish reads, mutations, validation and activation. Never deploy, format disks or modify a live configuration without explicit authorization.
- Treat user modules as user-owned. No silent replacements, automatic Git resets or plaintext secrets in outputs, fixtures, logs or store inputs.
- Check upstream paths, revisions and individual licenses before reuse. Preserve required notices. Keep docs, decisions and tests synchronized with behavior. Make focused commits and report what was actually verified.
