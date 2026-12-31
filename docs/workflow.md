# Configuration editor and machine API lab

Use a clean checkout. This lab tests the composition editor, followed by independent machine API clients. Use x86-64 Ubuntu with Git, Bash and flake-enabled Nix. Under WSL keep the checkout and temporary files on Linux. Run each command from the root and finish one before starting another.

```bash
git status --short
nix develop -c bash tests/check.sh
nix develop -c bash tests/workflow/check.sh
```

The workflow builds the CLI, native server and Blood/Wasm bundle. It launches locked Chromium against the loopback server with a fresh private session file for each launch. The initial dependency fetch needs access to pinned inputs and binary caches. Browser requests are confined to the session origin.

## Browser acceptance

The [compatibility exercise](compatibility/README.md#feature-checks) uses a
separate empty library. Chromium configures every built-in card and saves
two configurations. It creates a plain account and a managed home, edits
one machine's Jellyfin setting on the map and detaches the profile there.
It reopens the folder with writes disabled. The pinned evaluator checks the
assigned exports and generated paths, importing Home Manager for Atlas
and using plain NixOS for `server.home.arpa`.
The following unassigned example and machine API exercises run separately.

1. In the composition editor, name a configuration **Media server** and add Caddy. Resolve its missing destination by adding Jellyfin. Review and save without assigning a machine. Evaluate the exported module with the locked NixOS inputs and verify the route. Use the authenticated API in a separate disposable two-user Atlas project to compare allowed and denied CLI, MCP and browser plans.
2. Evaluate the saved project. Its handwritten module requires a proxy, so the initial evaluation must fail. Change the default time zone to Berlin, set the Jellyfin route to `media.home.arpa` and add htop to Owen's profile. Review without writing. An external whitespace edit must invalidate the accepted plan and leave every other file unchanged.
3. Reopen, repeat the edits, compare the browser's actual draft digest with the CLI and MCP and approve the replacement bytes. The saved evaluation should now succeed. Blood compares the entire changed Nix module and checks that inspection attributes London to the handwritten module.
4. Verify the lock and local module byte for byte. The [combined test](../tests/combined.sh) clones only the native files, forces the Caddy route, firewall, both home profiles and effective zone with Nix alone, and checks for leaks. The synthetic marker is untracked and excluded from the archived project. No browser session key is put in arguments or saved reports.

Expect `Browser review and clean clone passed.` See [visual and keyboard acceptance #40](https://github.com/r0whammer/haenix/issues/40) for the separate interaction checks.

## Historical run with the retired machine editor

The automated Chromium and guest workflow passed without intervention on Ubuntu under WSL using the source at `b182e0e` with the reconnect and Git checks integrated in `0be0336` and `4cdfaed`. The QEMU driver took about 27 minutes 29 seconds under software emulation. The browser rejected a stale save without offering resume, then completed a corrected review. The guest switched from generation 1 to 2. After the service failed, the browser reconnected, cancelled one recovery preview and requested a fresh rollback. The driver confirmed generation 1 and an active service. The data marker, source hashes, Git HEAD and clean working tree survived.

## Optional guest acceptance

```bash
nix develop -c bash tests/workflow/check.sh --approve-vm
```

This repeats the browser phase and explicitly authorizes the fixed local switch and recovery drill. It accepts no target, URL, device or project argument. Allow several GiB for two system closures, a disposable disk image and the store image. KVM is preferable. Emulated boots under WSL can take many minutes.

The [lab flake](../tests/workflow/flake.nix) imports QEMU hardware with a private ext4 root UUID. It never imports a generated tmpfs module. The managed metadata provides a machine selector only. The four-file API snapshot reads the hardware through `machines/lab/local.nix`. The independent native review reads the same bytes through `hardware.nix` and verifies the actual root definition. The worker requires matching derivations, outputs and closure hashes. The driver preloads both closures, so Build explicitly realizes a cached system.

Only the disposable copy of the HTTP server contains the [Blood worker](../tests/workflow/worker.blood). The worker exchanges fixed requests and fresh observations with the NixOS driver in a private directory. The driver has one guest with networking disabled. It checks the guest identity, profile and running system. The browser cannot supply shell commands, paths, permits or probes.

After Build, reconnect and approve generation 2. Verify the active probe, stop it in the guest, reconnect to the surviving server and cancel one recovery preview. Request rollback again. The lab authorizes only the recorded prior build after a fresh check of the pending ticket. Each handoff closes its browser page to avoid polling a busy worker. Reconnecting after the final five-second sample expires shows a historical confirmation. The guest has already supplied its final observation and can shut down.

Expect `Guest switch, failed service, generation rollback and data marker passed.` Generation 1 must be running again, the probe active, the candidate's data marker intact and the source manifest unchanged. The VM project must still have the same Git HEAD and a clean working tree.

If the driver or browser fails, treat the result as incomplete. Inspect the failing phase and rerun with a fresh disposable project. The test has no route to retry against an existing installation. It does not establish production deployment, SSH, reboot persistence, recovery after server loss, database restoration, or deployment of Atlas. The probe tests systemd service health. Jellyfin and Caddy are verified by evaluation separately.
