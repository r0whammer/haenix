# Haenix GUI wireframes

## Compose by task

Open [Find & add](compose-library.html) to explore a proposed replacement for
the module library in [Compose](../composition.md#try-a-media-server). A guided
setup is a group of related settings curated by Haenix. A configuration is
something you create and can include in another configuration.

- Compare the three **Caddy** results. **Edit** changes the service.
  **Add package** adds the command for all users. **Inspect** shows which
  setup controls the firewall setting.
- Select **Proxies to** and change the destination to **Static page**.
  Undo, then remove Jellyfin to see the missing target and both ways to fix it.
- Add **Syncthing** alongside the two services. Select **Base Linux** to
  see where SSH and the two inherited packages came from.
- Choose **Browse by topic** and **System & devices**. Printing goes straight
  to an individual setting, even without a guided setup.

This proposal uses sample data in memory and explores
[option discovery](https://github.com/r0whammer/haenix/issues/62).
It does not evaluate Nix, contact machines or change compatibility status.

## Review the impact of shared changes

Open [Review changes](review-impact.html) to try a proposed extension to
the [composer review](../composition.md#try-a-media-server). The sample
compares the saved library with an unsaved draft. All changes stay in memory.
No Nix evaluation, machine connection or file access is involved.

- Choose **Follow profile** for Theo. The editor change now reaches
  `orion`. Select `cedar` to see why an offline machine still counts.
- Select **− ripgrep**. Maya still gets the package from Terminal. Choose
  **Check Theo on orion** and **Keep for Theo** to add a personal exception.
- **By machine** compares both edits together. Pick a cell to see its source.
  **Nix diff** shows the corresponding example excerpts. **Edit profile**
  changes the draft from any view. **Undo** reverses a single edit.
- **Save changes…** reviews the entire draft, including edits outside the
  selected path. **Simulate save** ends the example. **Reset demo** restarts it.

This design explores [D02](../compatibility/matrix.md#machines-review-and-deployment)
and [#36](https://github.com/r0whammer/haenix/issues/36). It leaves the app
and its compatibility counts unchanged.

## Users, home profiles and packages

Open [People and packages](people-and-packages.html) for an interactive design
with a small sample of packages. All edits, stars, saved people and usage counts
live in memory. Reload or choose **Reset demo** to restore the sample.
The [current app](../composition.md#reuse-a-home-profile) implements profile
composition, reusable people and the [package picker](../composition.md#choose-packages).
The prototype retains its original demo data and simulated save.

- **Users** shows a map and a compact list. Select Maya and link **Design**
  to try resolving two definitions of `EDITOR`. Open **Home settings** to see
  how Terminal and Development both supply `ripgrep`. Unlink Terminal to
  preview what Maya would lose. Guest can stay a plain account.
- **Home profiles** shows the reverse links, including each configuration
  and the machines it targets. Change a package or variable to see the
  affected accounts in **Review**. This sample models configuration-level
  users and leaves machine-specific replacements out of the map.
- **Add user** can start with a saved person or reuse a user's settings.
  Try copying Theo from Studio. The new account starts as a member with no
  supplementary groups. Keep the links or take an independent copy.
- **Packages** starts at everyone on the current configuration. Change
  **Install for** to target one managed account or a shared profile.
  Stars save shortcuts. The plus button adds to the draft. Type to search,
  use the arrow keys and Enter to select, or press **/** to refocus.
  Suggestions are opt-in. Review never installs anything.

For a standalone copy with package names and available descriptions from the
locked catalog, run the following from the repository root on Ubuntu.

```bash
nix develop -c bash docs/wireframes/pack-people.sh
```

Open the printed temporary HTML file in a modern browser. It includes
the [catalog notices](../../THIRD_PARTY_NOTICES.md) and decompresses locally.
Search ranks exact attributes, aliases, prefixes, substrings and description
tokens, displaying up to 24 matches per page. These names are candidates.
The wireframe does not evaluate derivations, verify licenses or check target
compatibility. Generated copies stay outside Git.

## Machine details, access and hardware review

Open [Machine details](machine-access.html) locally. The prototype starts
on Atlas. All readings, processes, connections and previews are fictional.
It makes no network requests and accepts no passwords, PINs or private keys.
The [app](../composition.md#add-a-machine-offline) supports offline registration
and assignment. The native app also supports [read-only SSH snapshots](../machine-inspection.md).
The prototype's simulated deployment and hardware import remain design examples.

### Inspect a machine

- **Atlas** has a responsive SSH connection and high CPU usage. Choose its
  CPU or memory chart to open **Processes** sorted by usage. Filter by process,
  user, PID or service. Select a row for the service unit and resident memory.
  Refresh advances a sample. Commands and environment variables stay hidden.
- **Cedar** has a slow connection. **Forge** has a pending handshake. Open
  Forge's **SSH** tab to complete or cancel the demo. Switching machines
  keeps each machine's state separate.
- **Orion** has no credentials. Its reachability is unknown. **Nova** replied
  but rejected the sign-in. **Vault** did not reply. Each state has its own
  label, icon and action. The assignment remains editable in every state.
- Use **Demo state** to try a memory or storage warning, a rejected sign-in
  or a denied process read. Disconnect from a connected machine and verify
  that previous samples are dated and unavailable for refresh. Changing
  the assignment alone does not change the observed processes.

The demo flags CPU at 85% and memory or storage at 90%. These are illustrative
thresholds. The connection bars represent simulated SSH round-trip time.
The slow sample starts at 384 ms. A real implementation would need repeated
samples and a policy for stale or noisy readings.

### Connect and preview

1. Choose **Add machine**. Keep SSH off to assign a configuration without
   credentials. **Preview** allows a generic disposable VM without assuming
   anything about the actual disk layout.
2. Enable **Connect over SSH** during registration or choose **Set up SSH**
   later. Try an agent, a local key reference, password, an OpenSSH user
   certificate and matching signer, a YubiKey or another FIDO2 SSH key,
   or keyboard-interactive challenges. Expand **Advanced SSH options** to
   explore jump hosts, timeouts and keepalives. The design follows
   [OpenSSH client settings](https://man.openbsd.org/ssh_config.5) and
   [FIDO authenticator support](https://man.openbsd.org/ssh-keygen.1#FIDO_AUTHENTICATOR).
3. Continue the pending handshake and verify the simulated host fingerprint.
   Password, touch and MFA paths include a simulated local prompt. **Hardware**
   shows the platform and mounts. **Use in draft** attaches reviewed hardware
   to the machine across configuration changes.
4. Under **Preview**, compare the observed filesystems or simulate a VM boot
   using replacement disks. **Review plan** stops before any build or activation.
5. Set **Demo state** to **Root disk changed** to invalidate the hardware
   review. **Host key changed** blocks sign-in. Choose **Connected** to
   simulate a trusted host again. **Reset demo** restores all six examples.

### Design boundaries

Keep machine identity separate from the editable SSH destination and the
short system name. The current library uses the address as its key. Introduce
a stable local identity before supporting address changes. Keep access settings
on the client with a reference to an SSH agent or OS-managed identity.
The SSH service module describes the desired system and does not grant access.

Record source, timestamp, known host identity and any missing observations.
Propose a per-machine hardware module separately from shared software and
configuration-specific overrides. Compare against user-owned modules before
offering inclusion. Recheck hardware, host identity and the exact approved
build before activation. Disk provisioning is a separate workflow.

See [target validation](../targets.md), [preview and installation boundaries](../architecture.md#remote-installation-and-secrets),
[hardware discovery #19](https://github.com/r0whammer/haenix/issues/19) and
[disposable previews #63](https://github.com/r0whammer/haenix/issues/63).

## Zoomable map, users and machine overrides

Open the [scoped composer mockup](scoped-composer.html) locally in a browser.
The [current composer](../composition.md) implements the three map levels,
per-machine edits and optional homes. This mockup preserves the original
design. The app now includes search across the pinned package index,
session variable presets and a map of linked home profiles.
The accounts, package results and machines are fictional. Edits live only
in this page. The source view illustrates the selected scope. It does not
evaluate code, write files, read a project or contact a machine.

The map opens at **Composition**. Choose a level, use the plus and minus
buttons or keys, pinch, or hold Ctrl or Command while scrolling over the map.
The map changes how much information it shows. It keeps the current
configuration, machine scope and selected module as you change levels.

1. Zoom out to **Fleet** to compare configurations, machines, services,
   routes and declared firewall openings. Atlas and Orion share a configuration
   but expose different ports in this example. No reachability test runs.
2. Choose **Media server** to trace the modules feeding that configuration,
   or select **atlas** to edit just that machine. Open **Caddy**, change
   its destination to a static page and zoom out to see the proxy link
   disappear. **Inherit** restores a field from the configuration.
3. Alice has a managed home. Bob has a regular login. Choose **+ User**
   and enter `sam`. Leave **Add Home Manager** unchecked for a plain account.
   You can opt in later, edit programs, add packages and set a non-secret
   session variable such as `EDITOR` with value `nvim`.
4. Disable a profile under **Home Manager**. **View Nix** keeps the login
   and omits its home settings. The mockup keeps the inactive choices in
   memory so you can turn them back on. No machine needs a managed home.
5. **Editor** offers the earlier inspector and **Preview** for comparison.
   **Assignments** moves machines between configurations. Local changes
   stay paired with the original configuration and machine. Check the
   scope in **Review** and try undo, redo or reset.

The [compatibility matrix](../compatibility/matrix.md) distinguishes these
interactions from features that ship today.

## Configuration-first exploration

Start with the [integrated Haenix mockup](integrated.html). Open it in a browser
with JavaScript enabled. The editor, map, assignments and review share one
in-memory draft. **Try empty folder** switches to a separate example and
**Load examples** returns to the previous draft. **Reset** restores both.

1. In **Compose**, follow **Proxies to** from Caddy to Jellyfin. Select
   Caddy and change its destination to **Static page**. The connection to
   Jellyfin disappears. **Map** shows the new destination under **Service
   connections**, separately from the machine assignments.
2. Switch the destination back to Jellyfin. Turn off Jellyfin in **Settings**.
   Follow the warning in **Map** and add Jellyfin back. **View Nix** shows
   the example imports and selected module.
3. Drag SSH access onto the canvas, then move Orion to Backup server in
   **Assignments**. Compare the proposed assignment in **Map** with the
   machines on each configuration card. **Review** shows both kinds of edits.

The mockup uses fictional machines and service routes. It runs offline and
doesn't evaluate Nix, write files or apply changes to a machine.

### Original editor and map

Open the [Editor, Map and Assignments mockup](configuration-first.html) in a
browser. It runs offline with JavaScript enabled. Edits stay in memory and
reload resets the sample. Previews and assignments use fictional data only.

- Choose **Try empty folder** to start editing without registering a machine.
- In the example, change the time zone and **Preview** on Atlas to see its local override.
- In **Assignments**, move Orion to Backup server. Open **Map** to see the proposed change.
- Use **Try a name** to compare **Configuration** and **Blueprint** in context.

The proposed design lets a folder hold several configurations. Each machine
can use one overall configuration, and several machines can share it.

### Compose a configuration

Open the [visual composition editor](compose.html) locally with JavaScript
enabled. The lines show which modules a configuration includes. Drag cards
to rearrange them or choose **Auto arrange**. Moving a card leaves the Nix
example unchanged.

1. Click or drag **SSH access** from the library to add it. Select the card
   to change the port. **View Nix** shows the sample imports and selected module.
2. Select **Essentials**. Set a time zone under **Only here**, then change
   the **Shared** time zone. **Review** shows which configurations inherit
   the shared value. Choose **Inherit** under **Only here** to clear an override.
3. Remove **Jellyfin**. Follow the warning to add it back or set Caddy's
   destination to **Static page**.
4. Switch to **Empty draft** in the configuration menu to build from scratch.
   **Reset example** restores all sample configurations.

This is a separate design experiment. All changes stay in memory. The Nix
examples and Caddy dependency warning are illustrative. The mockup never
reads projects, evaluates Nix, or connects to machines.

## Hybrid prototype

Open the [interactive hybrid prototype](hybrid-interactive.html) locally in a browser with JavaScript enabled. Select **Jellyfin**, open **View Nix** and toggle **Use Caddy for HTTPS** to see the source change. **Review changes** starts the simulated deployment walkthrough. **Restart** or reload the page to discard the draft.

The prototype keeps its examples in memory. Its embedded JavaScript is confined to this design reference. It does not access your project, run Nix or contact a machine.

Use the [fixed hybrid screens](hybrid.html) to link a specific example in an issue. These snapshots work without JavaScript and do not carry edits between screens. Both versions work offline without a server.

[![Machine overview for atlas with a proposed Jellyfin route through Caddy](overview.png)](hybrid.html#overview)

The [original A/B/C comparison](alternatives.html) preserves the machine hub, guided steps and Nix workspace. [Decision 0003](../decisions/0003-gui-direction.md) explains why the hybrid combines them.

## What to implement

These are M5 design references. The controls, code excerpts, checks and generations are illustrative. The example machine `atlas` is fictional. The [homelab fixture](../../tests/fixtures/homelab.json) is for evaluation only.

| Screens | Expected behavior in the Blood application |
| --- | --- |
| [Hub](hybrid.html#overview) · [Setup](hybrid.html#setup) · [Existing flake](hybrid.html#import) | Keep the selected project and machine visible. Show pending edits separately from the active generation. Returning to the hub preserves work in progress. |
| [Services](hybrid.html#services) · [Jellyfin](hybrid.html#jellyfin) · [Caddy](hybrid.html#caddy) · [Homes](hybrid.html#people) | Unchecking Jellyfin removes its proposed route. Editing Owen’s programs leaves Mira’s home alone. These examples depend on future service and Home Manager support. |
| [Inspector](hybrid.html#inspector) · [Default](hybrid.html#time-zone) · [Override](hybrid.html#override) | **View Nix** opens the relevant definition beside the form. Mark file ownership. Distinguish the requested default from the effective value reported by Nix. Escape closes the panel and restores focus without losing edits. |
| [Review](hybrid.html#review) · [Files](hybrid.html#files) · [Diff](hybrid.html#diff) | Show the exact changes for the selected draft. Saving Nix requires an explicit action. Recheck source bytes before writing. Preserve handwritten modules. |
| [Evaluate](hybrid.html#validate) · [Build](hybrid.html#evaluated) · [Failed check](hybrid.html#failed) · [Correction](hybrid.html#correction) | Request evaluation and build separately. A conflict blocks the switch. Show the option, both definitions and a proposed fix. Return the corrected draft to review. |
| [Switch](hybrid.html#switch) · [Verify](hybrid.html#verify) · [History](hybrid.html#history) · [Restored](hybrid.html#restored) | Require fresh approval for the reviewed target and build. Check health after activation. Confirm rollback separately and explain that rolling back a system generation leaves application data in place. |

## First Blood implementation

Start with the time zone. It exercises the hub, a form and the inspector using the existing [v1 input](../decisions/0002-managed-input.md). No schema extension or deployment is needed.

1. Keep selection, the editable draft, the inspector location and the last reviewed plan distinct in Blood. A change to the draft invalidates the review. Navigating or hiding the inspector leaves the draft intact.
2. Use [`haenix.render.render`](../../src/render.blood) to preview candidate files in memory. A default of `UTC` and a handwritten value of `America/New_York` illustrate the difference between generated source and evaluated configuration. Label unevaluated and stale results explicitly.
3. Keep browser glue limited to host interop. The [Wasm probe](../../examples/wasm/probe.blood) only proves a numeric boundary. Follow the [Blood feasibility notes](../research/blood.md) for bounded text transfer and browser events. Keep authorization, file access and the [Nix adapter](../../src/nix.blood) native behind the [operation policy](../architecture.md#proposed-operation-policy).

Test the draft transitions in Blood. Check keyboard navigation, focus restoration, narrow layouts, preservation of unsupported expressions and CLI/MCP/UI plan parity against the [M5 exit criteria](../roadmap.md). Treat the screenshots and HTML as visual references. The Nix sources and native operation results define the data contracts.
