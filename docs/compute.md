# Validate a saved machine

Select a machine and review **Validate**. Confirm the target, trust setting and snapshot fingerprint. Only use trusted projects whose source files are safe for the Nix store. Offline Nix does not sandbox arbitrary code. Save any draft that you want checked first.

- **Evaluate** queues a system derivation check. Choose **Run evaluation** to proceed.
- **Build** queues a separate operation. It evaluates the selected snapshot again. After evaluation, choose **Run build** to realize the output and inspect its closure.
- **Cancel** stops queued work before evaluation or between evaluation and realization. A running subprocess finishes or times out before the serialized server handles another request. Disconnecting does not cancel work. Reconnect with the same launcher and machine, then use **Refresh** to see the last stage. Retrying creates a new operation.
- Compare the system fingerprint and closure size with the last successful build retained for this target. Added and removed counts compare those two closures. The operation feed supplies the observed recovery generation when available. A prior build record alone cannot confirm that a recovery generation exists. This workflow never switches, installs a profile or creates a GC root.

**Refresh checks** rereads the saved snapshot. If a preview-only example has
no saved snapshot, check for pending regeneration and missing flake, lock or
machine files. Reconnecting cannot create these files. **Reconnect** retries
the connection after a transport failure.

## Correct an equal-priority conflict

In a disposable generated project with a managed UTC default, use this complete handwritten module in the selected machine's `local.nix`.

```nix
{ lib, ... }: { time.timeZone = lib.mkDefault "Europe/London"; }
```

Evaluate and open both source disclosures. Choose **Review managed correction** to inspect the exact JSON token replacement, generated assignment and ownership diff. **Accept and save correction** requires write permission and the fresh proposal digest. It leaves the handwritten file intact. Check the new snapshot and evaluate again.

The correction supports a single literal assignment in recognized module layouts, a generated flake, known zone names and an unambiguous JSON field. It declines unrelated generated changes. More complex definitions require manual review. Diagnostics omit child streams, arbitrary source text and store paths.

## Native session contract

Initialize [the runtime](../src/compute.blood) once per authorized root and machine list with `open(root, machines, trusted, evaluate, build, writable)`. Keep grants fixed for the launch. Build permission includes the prerequisite derivation evaluation for that operation. It does not grant the standalone evaluation action. The homelab example is evaluation-only.

Route authenticated same-origin bodyless `POST /api/compute` requests with one `X-Haenix-Compute` JSON value to `request(mut runtime, raw)`. The 1024-byte request accepts only `machine`, `action`, `snapshot`, `serial`, `phase` and `approval`. Start with `status` and the machine name. Subsequent actions echo the snapshot and serial. Use `evaluate` or `build` to start, `advance` with the returned phase (`queued` or `building`) to continue, or `cancel`. For a supported conflict use `propose` then `accept` with the returned approval. Refresh the workspace after a saved response.

Load [the browser adapter](../web/compute.js) and [styles](../web/compute.css), provide a section with ID `compute`, and call `window.haenixCompute(machine, session)` on selection. The `haenix-compute` event reports machine, code and snapshot. A native consumer must independently call `reviewed(runtime, machine, snapshot)` and check its own authorization. A build result grants no deployment rights.

The snapshot covers the project preview digest and exact staged input hashes. A nonempty preview, missing input, symlink or unsupported layout blocks computation. The four [validation files](validation.md) each have a 1 MiB read limit. Evaluation has a 150 second deadline. Realization and closure lookup each have 300 seconds and 16 MiB per stream. A failed evaluation can also run the bounded [diagnostic projection](diagnostics.md) on a separate copy of those same bytes. Missing files and missing executables are distinguished from a Nix failure. Nix can report an uncached dependency as an ordinary nonzero exit, so check pinned input availability before retrying. State is process-local.

Run `nix develop -c blood test -k compute` for the [native tests](../src/compute_tests.blood). They exercise a disposable generated configuration and a small derivation probe. No live system is changed.
