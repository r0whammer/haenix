# Contributing

Follow the [two-reviewer loop before each push](docs/engineering/README.md#issue-review-loop), [external verification guide](docs/engineering/review-gate.md) and the
[T3 Code workflow](docs/engineering/t3.md). Use the pull request template
to record verification and ownership of any remaining risks.

Start with the [setup](README.md) and [current milestone](docs/roadmap.md). The first supported development host is Ubuntu x86-64 under WSL. Use a Linux filesystem checkout for faster compiler and Git operations.

1. Reproduce the behavior with the locked shell. Run `nix develop -c bash tests/check.sh` before and after a change.
2. Put native Blood sources in src and host-effect tests in files ending in _tests.blood. Keep the isolated Wasm example in examples/wasm. Use tests for process-level assertions. Exercise failure paths and keep fixtures synthetic.
3. Follow adjacent formatting, LF line endings and explicit package capabilities. Update the package version, CLI output and expected version together. When upgrading Blood, check the published archive checksum, update both manifests and the flake, then rerun the full suite.
4. Explain significant choices in docs/decisions with evidence, tradeoffs and a revisit condition. Follow [third-party provenance](THIRD_PARTY_NOTICES.md) for external material.
5. Review `git diff --check`, commit related changes together and describe the exact commands, host and results in the pull request. Flag any skipped tests or changes to permissions.

Keep tests local and non-destructive. Use temporary projects for writes and disposable VMs for future activation tests. Never submit credentials or unredacted machine reports. The repository owner still needs to select a license for original Haenix code.
