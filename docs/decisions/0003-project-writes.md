# 0003 — Reviewed writes and forward recovery

Accepted for [#6](https://github.com/r0whammer/haenix/issues/6) and extended for [#36](https://github.com/r0whammer/haenix/issues/36). Applies to the internal Blood API on Linux.

## Review

Call `haenix.project.preview(root)` with an existing canonical absolute project directory containing a user-owned `haenix.json`. The [planner](../../src/project.blood) reads the inputs and runs the renderer without creating directories, taking a write lock or executing Nix. It returns ordered changes with relative paths, prior hashes and complete before and after text. An empty prior hash means creation. A missing file and a zero-byte file are distinct.

Machine modules and missing local scaffolds come first, then a missing flake, then the ownership manifest. Existing local modules and flake.lock never enter the write set. If an existing flake differs, `manual_flake` contains the proposed source for manual comparison. No attempt is made to infer imports from handwritten Nix. The planner rejects unowned generated files, drift, loss of previously managed files, unexpected manifest entries and machine removals. Handle migrations separately.

The SHA-256 approval digest covers the root, input and lock hashes, ordered paths and old and new hashes, including unchanged files. It is a consistency check. The caller must present the changes, securely retain the reviewed digest and obtain explicit authorization before invoking the [writer](../../src/write.blood). Never derive approval from a journal found in a checkout. Do not log file contents.

## Edit an existing project

Call `review_edit(root, original, proposed)` with the exact input bytes the editor opened and the complete validated proposal. The planner rejects a stale baseline, missing lock or missing ownership. An unchanged input uses the same plan identity as CLI and MCP regeneration. A changed input creates a distinct approval covering both hashes. The first change then shows the entire user input replacement, including any formatting differences. Generated modules and ownership metadata follow when their bytes change. Local overrides may make a setting ineffective. Only trusted evaluation can establish the effective value.

Present the plan before collecting acceptance. Cancelling discards the review and makes no write request. Only a session with explicit write authority may call `save_edit(root, original, proposed, accepted, writable)`. Derive authority from the session and bind the request to the reviewed root, bytes and digest. The writer recomputes the plan under the directory lock. An input update uses an owner-only staging file (0600). Saving invokes no processes.

After interruption use `resume_edit` with the same arguments and renewed user confirmation. Keep the original and proposed bytes and accepted digest outside the project. The journal contains hashes only for file contents. Recovery checks both input hashes even when the input was already published. If the retained review is lost, stop for manual reconciliation. Never infer authorization from the pending journal.

## Apply and recover

1. Call `apply(root, approvedDigest)`. The writer locks the directory, recomputes the plan and refuses a mismatch. An empty plan requires no write.
2. Before publishing files, create `.haenix/pending.json` without overwriting any existing entry. It contains the version, canonical root and path/hash guards. Keep it local and out of commits. Only `.haenix/ownership.json` belongs in Git.
3. Check the complete set, then publish one file at a time. New files use exclusive publication. Updates stage a sibling file and check the prior hash again before atomic replacement. Publish the ownership manifest last. Verify the final state before removing the journal.
4. After interruption, retain the input and journal. Call `resume(root, approvedDigest)` with the original externally retained approval. The writer checks the journal digest and regenerates paths and payloads from the input. Already published outputs are skipped. Every other target must match the approved prior state. A mismatch stops recovery. Inspect the discrepancy and restore reviewed bytes only with the user's permission. Without the original approval, stop for manual reconciliation.

Forward recovery avoids keeping source backups or automatically rolling back a user's changes. A crash may leave a partially updated tree or a temporary sibling file. Avoid evaluating or committing the tree during recovery. This is per-file atomic publication with recovery from process interruption. Power-loss durability across the entire tree is unverified.

## Trust boundary

Use trusted local projects with cooperative writers. The directory lock serializes Haenix writers. Component checks reject symlinks and special files. Path checks and final filesystem operations remain separate, so a hostile concurrent process replacing directories or files can race the checks. Do not expose the API to untrusted projects or remote clients. A future hardened writer should anchor every operation to pinned directory handles. The current implementation does not change live systems, update pins, stage Git changes or authorize deployment.
