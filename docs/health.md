# Service health and generation recovery

[Issue 15](https://github.com/r0whammer/haenix/issues/15) adds a [Blood decision API](../src/health.blood) and an isolated NixOS test. The API has no process or filesystem capabilities. It cannot switch a machine, authorize deployment or perform data operations. A caller integrating activation must hold independent approval for system rollback and serialize changes to the guest.

## Adapter contract

1. Before activation, capture the verified guest identity, service, exact system profile generation link, resolved system store path and running system. Require a healthy baseline. Keep that generation rooted. Bind the candidate to the reviewed output and newly selected generation link.
2. After activation, read the same fields again. Use a bounded service probe. Only report inactive for a confirmed failure. On missing evidence, timeout, lost contact or an ambiguous service state, stop for manual recovery. The lab uses the systemd active state of a oneshot unit. Production probes should check application readiness.
3. Call `assess(change, live, scope)`. A healthy candidate needs no action. A confirmed unhealthy candidate with matching identities returns `Rollback`. Recheck immediately before acting and select the exact recorded generation under the same approval. Never assume the previous number is current minus one. Reject any change to the recorded link's destination.
4. After one attempt, collect fresh evidence and call `verify` with the original candidate observation and combined command success. Only `Restored` confirms the exact old profile, running system and healthy service. Any command failure, mismatch or unhealthy result requires manual recovery. Never retry automatically.

## If recovery fails

Stop the rollout and prevent concurrent switches or garbage collection. Use the guest console if connectivity is lost. Compare the recorded identities with the system profile link, its resolved path and /run/current-system. Check the available generations, service status and journal locally, keeping sensitive output private. Profile selection can succeed while activation fails.

Verify that the recorded system still exists and can safely read the current data. With fresh operator authorization, select that exact generation and activate it, or boot a verified known-good entry from the console if available. If the closure is missing, recover it from trusted artifacts or rebuild from reviewed pinned sources first. Recheck both paths, service readiness and application data before resuming. Escalate to the service owner if compatibility is uncertain.

A generation switch changes system software and configuration. Files in /var/lib, databases, uploads, schema changes and service writes persist. Activation scripts and service startup may themselves modify data. Block these workflows before activation if migration or restore is needed. Both scopes return `SeparateDataApproval` and remain unsupported here. Obtain a distinct approval for each migration or restore, identifying the target, affected data, backup or migration version, expected loss of newer writes, compatibility and verification plan. Preserve a recoverable copy first. System approval never covers those operations.

## Disposable drill

Run `nix develop -c bash tests/vm-health/run.sh` from a Linux checkout. The optional [VM test](../tests/vm-health/default.nix) uses the root Nixpkgs pin, a fresh RAM-backed guest with no test VLANs and a temporary writable store overlay. The driver can use software emulation. The guest uses no disk image and loses all state on shutdown. All profile and activation commands run through the guest backdoor. The host runs the Blood checker and builds the test driver.

The guest starts with an active probe, selects an unhealthy specialisation and writes a marker after switching. A deliberately nonexistent generation simulates failed selection. A separate operator step selects the saved generation, reactivates it and checks that the marker survived. The drill uses test activation and exercises neither bootloader updates, reboot persistence, SSH nor production application data recovery.
