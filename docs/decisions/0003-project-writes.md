# 0003 — Reviewed writes and forward recovery

[Issue #6](https://github.com/r0whammer/haenix/issues/6) and [issue #36](https://github.com/r0whammer/haenix/issues/36)
cover the internal Blood API on Linux. The [native storage decision](native-projects.md)
defines the editable source and replaces earlier ownership manifests.

## Review

Call `haenix.project.preview(root)` on an existing canonical project directory.
A saved project has no pending regeneration. The [planner](../../src/project.blood)
reads the guarded files without executing Nix or writing to disk. A scaffold
can create a lock, machine modules, missing local modules and the flake.
Adoption preserves the existing flake and lock. Inspect `manual_flake` for
a suggested comparison whenever the existing flake differs.

For edits, keep the result of `load(root)` and call `review_edit(root, original, proposed)`.
The planner verifies the saved model and checks the proposed change against
the actual source. It rejects an inventory change, missing lock or unsupported
rewrite. Present the full before and after bytes for each changed module.
The SHA-256 approval digest covers the root, original and proposed model
hashes, ordered file paths and prior and proposed hashes. A missing file
has an empty hash. Even a comment change or an edited local override after
review invalidates approval. The digest alone grants no authority.

## Publish and recover

1. Keep the original review outside the project. Use `create_project` for
   first writes and `save_edit(root, original, proposed, accepted, writable)`
   for edits after explicit acceptance. Cancelling discards the review.
2. The [writer](../../src/write.blood) locks the directory on Linux and recomputes
   the plan. It creates `.haenix/pending.json` exclusively for a nonempty
   write. This version 2 journal contains paths and hashes, never source.
   On Windows, exclusive creation reserves the write and both publication
   and recovery lock the journal file before verifying its digest. Keep it
   local and out of commits.
3. Preflight the whole set. Create new files exclusively. Publish updates
   through a sibling temporary file after rechecking the original hash.
   Verify every published file and the reviewed set of machines before
   removing the journal. An unexpected machine also stops recovery of
   a partially created project.
4. After interruption, retain the journal and obtain renewed confirmation.
   Use `resume_initial` or `resume_edit` with the original proposal, approval
   and, for edits, the original model. The writer reconstructs allowed paths
   independently, checks the journal and skips already published bytes.
   A mismatch stops recovery. Without the original review, reconcile manually.

## Trust boundary

Use trusted local directories with cooperative writers. The lock serializes
Haenix writers on the same platform. Do not edit the same folder concurrently
from Windows and WSL. Component checks reject symlinks and special files. A hostile
concurrent writer can still race path checks. Publication is atomic per
updated file. Power-loss durability across the tree is unverified. Saving
never stages files, runs Nix, updates existing pins or activates a system.
