# Preview a deployment

Select a configuration, or choose an assigned machine under **Edit scope**
to include its exceptions. Open **Preview**. The declarations are available
offline, even on a machine with no credentials. Use [Review](impact.md) for
the cross-machine comparison and the exact file diff.

## Check an unsaved draft

Each step needs a separate click. Resolve any blocked configuration first.

1. **Evaluate** asks Nix for the system derivation of an isolated x86-64
   Linux guest. Check the package count, mount points, global firewall,
   individual TCP and UDP ports, and units included in the boot check.
   The port list omits ranges, per-interface rules and external firewalls.
   It cannot prove reachability.
2. **Build system** asks Nix to realize the guest system without creating a
   result link. The store path identifies the output. A build can use several
   GiB of disk space.
3. **Boot VM** uses the pinned NixOS test driver. It waits for the multi-user
   target and checks enabled SSH, Caddy, Jellyfin, Syncthing and Docker units.
   No network adapter is attached. A service that needs external connectivity
   may fail. Nix can reuse an existing successful test result for identical
   inputs. KVM is optional. Emulation can take several minutes.

The guest uses two cores, 2 GiB of RAM and disposable storage. A connected
machine's last hardware sample is shown for comparison only. The guest
imports the selected generated module and the packaged Home Manager
integration. It excludes the host's physical disks, hardware module, external
flake and local overrides outside the library. The guest compatibility
version is fixed at 26.05. Do not install the guest as a host configuration.

When the saved scope is available, the report compares the names declared
under `environment.etc` with the draft. It shows counts and up to eight
examples per side. It cannot detect content-only edits, files created at
runtime, user data or changes on the running host. **No saved comparison**
means there was no corresponding saved module or the baseline could not be
evaluated.

## Runtime and limits

The native editor starts without Nix. Preview actions run on the local Linux
Nix installation or, on Windows, explicitly through WSL Ubuntu and
`/nix/var/nix/profiles/default/bin/nix`. Windows editing and saving
remain native. A manual browser launcher must pass `--composer --allow-plan
--allow-rehearsal`. Read-only folder access still permits disposable checks.
Opening the panel only requests status.

Use a trusted runtime and a sandboxed local Nix daemon. The app freezes the
packaged template, lock and declarations together and supplies those same
bytes on stdin for each stage. It requests local builds, disables import
from derivation and defaults to `--offline`. Select **Use online Nix caches**
to enable configured substitutes. Offline mode prefers cached inputs. A
fixed-output build may still fetch sources. Network isolation of the guest
applies once it boots. Nix settings remain subject to daemon policy.
Only put public, store-safe values in a configuration. The app never forwards
SSH credentials, raw process logs or arbitrary Nix from the folder.

One preview runs per window. Return to its scope to check it or cancel it.
Editing the draft invalidates the result and cancels pending work. Steps
time out after 20 minutes. The guest itself has a ten-minute test limit.
Normal folder and window close wait for cancellation of active work. Forced
termination can leave a client running. Nix can retain outputs and shared builds.
If the runtime is unavailable, check the installation. For a failed step,
review the declarations, cached inputs, disk space and VM support.

For an end-to-end guest check on a development host with the dependencies
available, run `HAENIX_CHECK_REHEARSAL=1 nix develop -c bash tests/workflow/check.sh`.
The default run evaluates a draft and cancels its build. Neither path uses the
separately authorized activation lab. [Generation history](generations.md)
and [managed recovery](recovery.md) are separate workflows.
