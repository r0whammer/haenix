# Browse and share setups

Select a configuration, then open **Marketplace** in the sidebar. Choose
a source and search the local catalog for a task, service or package.
From an assigned machine, confirm the switch to its shared configuration.
A setup can affect every machine that uses that configuration.

- **Official** contains Haenix’s built-in setups. Try **Media room** for
  Jellyfin and Caddy, **Developer tools** for Git, a container runtime and
  command-line tools, or **Desktop basics** for Firefox and printing.
- **Personal** contains versions you created in this folder. They are part
  of the configuration library. Anyone with the file can read them.
- **Community** contains versions you imported from other people. The
  sender is unverified. Importing a copy of an official setup also puts it
  here. Only the application supplies Official entries.

Each entry is a separate version. **Inspect setup JSON** shows the complete
portable definition. No setup can run an installer, request credentials or
fetch a URL. There is no online registry, publisher verification, public
rating system or automatic update service.

## Try a setup

1. Choose **Official → Media room**. Pick a data directory and a local
   site address. Leave **Open Jellyfin firewall ports** off unless you
   intend to expose them.
2. Choose **Preview changes**. Check the proposed additions, matching
   elements and differences that will keep their current values. Check
   which configurations inherit the change and which machines use them.
3. Choose **Apply to draft**. This creates or reuses a configuration named
   `Official Media room v1.0.0` and [includes it](layers.md) in the current
   configuration. The site routes to Jellyfin on port 8096. Use **Undo**
   to reverse the entire draft action.
4. Inspect the resulting configuration and its [impact](impact.md). Use
   **Review** and **Accept and save** to write `haenix.nix`. This step
   saves files only. The preview checks declarations against the editor’s
   rules. Package builds, external modules and actual network exposure
   need separate evaluation or testing.

The copy pins the selected version and local input values. Saving a newer
version never changes existing copies. A copy is an ordinary editable
configuration. Its consumers follow edits to that copy. The catalog
definition stays unchanged. If the same name already has different contents,
rename the existing configuration before installing another copy.

## Share a version

1. Open **Share a setup** in the source configuration. Give it a public
   name of up to 24 letters, digits, spaces, dashes or underscores and a
   version such as `1.0.0`. Use a new version for each revision. Keep
   identifying information and secrets out of the name.
2. Select components, system packages and supported system settings.
   Inherited values are available too. Check an input such as **SSH port**
   to let the recipient choose it. Unchecked controls capture the current
   configuration value. A Caddy site address always stays local. Include
   Jellyfin when publishing a fixed proxy to it.
3. Choose **Preview public contents**. Check the list and the exact JSON.
   Choose **Copy JSON** or **Export setup file** to share that document.
   On hosts with a directory picker, **Publish to shared folder** lets you
   choose a folder and confirm publication. Anyone with access can read
   the new `.haenix-setup.json` file. This writes the shared file immediately.
   Undo and Review apply to your draft and cannot retract a published file.
4. Choose **Save to Personal** to add the version to this folder’s draft.
   Review and save the library to keep it across sessions. You can copy
   the same document again from **Inspect setup JSON**.

## Review someone else’s setup

Choose **Import** and select a setup file, or paste the unchanged JSON and
choose **Review import**. On supported hosts, **Browse shared folder** lists
up to 64 setup files from the first 512 directory entries. Only the file
you select is read. You can also choose individual files directly.
The app asks you to select a folder each time.

Read the individual settings and package names. **Add to Community** adds
only the version to the draft catalog. To use it, select that version,
choose its local inputs, preview the changes and apply them separately.

The `haenix.setup.v1` document contains the public name and version,
component IDs, fixed choices, local input keys, pinned catalog package names
and selected boolean settings. Import requires the exact compact JSON the
editor produced. Unknown fields, repeated selections, unlisted packages and
unsupported values are refused. A version has three numbers from 0 through
999. Names and versions must be unique together within each source.

The editor builds exports from selected public values. It excludes users,
home profiles, credentials, hardware, machine overrides, configuration names,
hostnames and arbitrary Nix. Up to 32 system packages can be shared per
setup. Only the [listed system switches](../src/composition_setups.blood)
are available from Settings. The document limit is 8 KiB. A folder holds
up to 32 saved versions across Personal and Community and remains subject
to the [library limits](composition.md#file-ownership).

## Overlap and updates

Existing components are kept as a whole, including their settings. Matching
packages and options are reused. Conflicting option values stay in place.
The preview shows what would be skipped. A Caddy proxy that uses an existing
Jellyfin service keeps the dependency in its copy without overriding the
service’s directory or firewall. Machine overrides still apply.

The editor blocks an empty change, incompatible option ownership, conflicting
includes or a change that would silently replace a downstream component
value. To replace an older version intentionally, inspect its consumers and
remove its include first. Resolve any dependent overrides, preview the
new version and check the combined diff before saving. Removing an include
leaves the original configuration available to other consumers.
