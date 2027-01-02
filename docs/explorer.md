# Explore all settings

Open **All settings → Explore all settings** in the [configuration editor](composition.md).
The search covers option paths and descriptions from the bundled NixOS and
Home Manager modules. It works offline in the Windows and Linux apps, including
builds made with `--no-catalog`. A workspace does not need a flake or Nix.

## Browse NixOS

**Groups** lists all 55 top-level NixOS groups, largest first. The counts
cover 26,923 option paths, including read-only options, hidden entries and
settings that need an instance name. Choose **Networking** and search for
`hostName` to edit the host name. Search inside a group stays within that
exact path. For example, **Power devices** (`power`) and **Power management**
(`powerManagement`) have separate results.

**Services** lists all 1,569 groups under `services`, plus Docker and Podman
under `virtualisation`. Common tasks appear first. Search for a name, task or
option path, such as `remote access`, `CUPS printer` or `virtualisation.docker`.
Open a service to see its settings. Where a direct `enable` option exists,
it appears first. Some groups only have per-instance or nested settings.
These groups describe what NixOS can configure. They give no indication
of what is installed, deployed or running.

**All groups** and **All services** return to the previous results.
**Search** looks across the selected catalog, including option descriptions.
Choose **Home Manager** for personal settings. Groups and Services always
return to NixOS.

## Try a configuration and an exception

1. Pick a configuration and open **Services**. Search for `CUPS`, choose
   **Printing** and select `services.printing.enable`. No setup is required.
   Read the type, description, catalog default, example and declaration path.
   Choose **On** and **Add to draft**.
2. Close the explorer. Choose one assigned machine in **Edit scope**, then
   select the setting in **All settings**. It shows the value inherited from the
   configuration. Choose **Off** to override just this setting on that machine.
   **Inherit** removes the override. An explicit value equal to the inherited
   value stays local until removed.
3. For a personal option, enable Home Manager for a user under **Users**.
   In the explorer, choose **Home Manager**, select the user, then search
   for `programs.bat.enable`. Enable it and inspect **View Nix**.
4. **Undo** and **Redo** work on the same draft as the rest of the editor.
   Open **Review** to check each path and value. **Accept and save** requires
   write access and a current review. Reopen the folder and select a setting
   to edit it again. **Remove setting** drops a configuration declaration.

In a directory, press Enter in the search field to open the first result,
or press Down and then Tab to move among groups. In option search, use the
up and down arrow keys to browse results and Enter to focus the selected
control. Escape closes the dialog. Services and option results are paged in
groups of 20. Exact option paths rank ahead of prefix and documentation matches.

## What gets saved

The library holds flat keys and native literal values. A configuration can
contain this block in `haenix.nix`.

```nix
options = {
  "services.printing.enable" = true;
  "home-manager.users.alice.programs.bat.enable" = true;
  "networking.firewall.allowedTCPPorts" = [ 22 443 ];
};
```

Machine declarations override corresponding keys before the generated module
expands each path with `lib.setAttrByPath`. This keeps unrelated sibling
settings intact. Home Manager options follow the selected login independently
of account copies and shared home profiles. Each affected scope must have
Home Manager enabled for that login. Remove the relevant explorer declarations
before disabling the home or removing the user. The consuming flake must import
the Home Manager NixOS integration when using managed homes.

The explorer shows declarations and their inheritance within this library.
The pinned default can be an expression or depend on other modules. External
definitions, module priorities, assertions, hardware, release differences and
service requirements can change the result or prevent evaluation. Adding a
setting does not automatically add prerequisites. Review network and security
effects separately. Search, editing and saving never evaluate workspace code,
build, activate or contact a machine.

## Editing limits

Blood checks the exact path, type and value against the bundled catalog before
accepting an edit and again when loading a saved draft. Folder recognition
first checks the literal grammar and the complete generated file. Files with
unsupported expressions or unrecognized edits stay untouched. Missing or
damaged metadata prevents editing or reopening libraries that use it.
Libraries without explorer settings retain their existing format.

- Boolean and simple enumeration choices use the exact catalog literals.
  Integer fields respect catalog bounds and the editor's range of −2,147,483,648
  to 4,294,967,295. Integer lists accept up to 32 nonnegative values separated
  by spaces or commas. Supported nullable types can explicitly set `null`.
  Null is a declaration. Removing a declaration allows inheritance.
- Text entry is limited to short identifiers for the hostname, default locale,
  XKB layout, model and variant, and Home Manager language categories. A
  syntactically valid identifier can still be unavailable on a given system.
- Keep secrets out of all fields. The file and its review are public source.
  Sensitive paths, arbitrary text, commands, expressions, paths requiring
  instance names or quoted segments, internal and read-only declarations,
  and complex types are available for reference. Keep other definitions in
  a separate native module. Options already supplied by guided controls remain
  with their owners. Overlapping paths and account conflicts block an edit.
- The limit is 128 effective explorer settings per scope and 64 KiB for the
  entire library. The catalog covers the pinned standard modules. Custom
  module discovery, standalone homes and other platforms remain outside
  this workflow.

## Reopening older libraries

Compared with the December 2026 catalog, this snapshot drops 15 controls.
Both NixOS and Home Manager lose the `services.redshift` controls. NixOS
also loses `boot.loader.systemd-boot.consoleMode`, `hardware.xpad-noone.enable`,
`services.forgejo.dump.{enable,type}` and
`services.pocket-id.settings.{ANALYTICS_DISABLED,TRUST_PROXY}`.

If a configuration or machine override contains one of these settings, the
editor refuses to load the library and leaves the file unchanged. Use the
previous editor to review and remove affected settings on a copy before
upgrading. Keep any needed definitions in separate modules compatible with
your own pins. Haenix does not automatically migrate settings.

## Snapshot and verification

[The catalog expression](../nix/options.nix) evaluates the trusted x86-64
Linux [locked inputs](../flake.lock) at Nixpkgs
`2996381a2e5e795cb45c4fa0d24255d4684a71f1` and Home Manager
`ac63180fc2341417bb311f18ef021fe1ec2dcb9c`. [The refresh script](../scripts/packages/update.sh)
uses the existing catalog generator and gzip without timestamps or filenames.
Ship [options.jsonl.gz](../scripts/packages/options.jsonl.gz) with the
[MIT notices and additional credits](../scripts/packages/PACKAGES-NOTICES.txt).
See [third-party provenance](../THIRD_PARTY_NOTICES.md#graphical-option-catalog).

The snapshot includes 26,923 NixOS and 6,567 Home Manager rows, including
hidden and read-only entries. In a fresh configuration with one managed home
and no guided modules, 7,457 NixOS and 1,501 Home Manager paths have controls.
These are counts of accepted shapes. The [compatibility ledger](compatibility/README.md)
records individual workflow evidence separately.

Run `nix develop -c blood test -k explorer` for the [Blood checks](../src/composition_options_tests.blood)
and [group and service coverage](../src/explorer_browse_tests.blood).
The [browser workflow](../tests/workflow/explorer.mjs) edits a host name
and enables printing in an empty library. [Blood verifies the reviewed
file](../tests/workflow/explorer_ui.blood) and the discovered paths.
To refresh after a pin review, run `nix develop -c bash scripts/packages/update.sh`.
Review changes to both archives and the notices. Compare the printed SHA-256
of the uncompressed JSON Lines with [the loader](../src/explorer.blood).
Update the digest, counts and tests together after reviewing new types,
sensitive names and ownership collisions. The launcher reads only bounded
local assets. No online search or evaluation fallback runs at startup.
