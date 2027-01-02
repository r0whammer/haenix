# Compose a configuration

A folder holds named **configurations**. Combine several Haenix **setups**
in one configuration, once each. A setup groups related choices for a task
such as serving media. A **package** makes software available. A **service**
describes something the machine should run. A **setting** controls one NixOS
or Home Manager option. These are different ways into the same draft.
Use [Marketplace](setups.md) to reuse or share a versioned group of choices.

A **machine** can use one
configuration at a time. Several machines can use the same configuration.
Use [Include configurations](layers.md) to assemble a base and reuse it across
other configurations. Use [Explore all settings](explorer.md) to find options
outside the guided cards.

## Try a media server

1. In the [native app](graphical.md#start-with-a-workspace), choose **Folders**
   if a folder is already open. Choose **Create configuration** and select
   an empty directory. Click **Untitled configuration** and name it **Media server**.
2. Add **Caddy** from **Find & add**. The default destination needs Jellyfin.
   Add **Jellyfin** to see the **Proxies to** connection in **Compose** and
   **Map**, or choose **Static page** in Caddy to serve a simple greeting.
   Removing a required destination blocks saving until the route is resolved.
3. Add **Essentials**. Create a second configuration and add Essentials there
   too. Select **Shared** to change the default time zone for both. Select
   **Only here** to override it in one configuration. **Inherit** removes
   that override. These defaults belong to this folder.
4. Choose **Add machine**, enter `atlas` and select **Media server**.
   You can also leave the machine unassigned and choose a cell later in
   **Assignments**. Choosing a different configuration moves the assignment.
   Selecting the same cell again clears it.
5. [Preview](previews.md) shows declared settings and optional isolated guest
   checks. **View Nix** shows the entire proposed file. Choose [Review](impact.md),
   inspect the changes by machine and approve **Accept and save**
   to write `haenix.nix`. Drafts, undo history and card positions stay in memory.

The editor includes Essentials, Jellyfin, Caddy, SSH access, Containers,
Maintenance and Syncthing. Each has a limited set of options. **All settings**
and **Compose** edit the same draft. The folder can contain up to 32
configurations and 64 machine names. Read-only mode allows trying changes in
memory. Saving requires write access and a fresh review. The generated file
is limited to 64 KiB.

## Overview and network map

**Overview** shows the selected configuration, users, packages and assigned
machines. Open **Services** to see which declarations come from a setup,
included configuration or individual option. **Browse services** opens
the pinned service directory with search and a link to each group's settings.
**Storage & filesystems**, **Hardware**, **Containers & VMs**, **Security**,
**Desktop** and **System** group related options and show their sources.
They share the [explorer's editing limits](explorer.md).

Open **Network** in the editor or **Network map** from Map or an assigned
machine. Follow a Caddy site to Jellyfin or a static page. An unresolved
destination is flagged. Each machine has its own view of the routes and
firewall declarations. Selecting a service or setting in a machine's block
edits that machine. Use **Edit scope** to return to the shared configuration.
With no machines assigned, you can still inspect the draft.

[Check a machine over SSH](machine-inspection.md) to compare declared
services with sampled systemd states and listening sockets. A service can be
enabled in the draft and stopped at the last check. Missing observations
remain unknown. A local listener or firewall rule alone cannot establish
external reachability. [Generation history](generations.md) identifies the
running system at the time of inspection. It cannot tell whether that system
was built from this draft.

## Add a machine offline

Enter a short name like `atlas`, a dotted hostname like `server.home.arpa`,
a decimal IPv4 address or a bare IPv6 address. Use ASCII letters, digits
and internal hyphens in DNS labels, up to 63 characters per label and 253
in total. Omit any trailing dot, username, protocol, port or IPv6 zone.
Haenix stores names in lowercase. The address is the library key. For example,
`(import ./haenix.nix).machines."server.home.arpa"` selects one assignment.
It does not set the NixOS `networking.hostName` option.

Registration and assignment work without credentials or network access.
Select a machine in the sidebar or **Assignments** to change the assignment,
open its scoped preview or map, [inspect it over SSH](machine-inspection.md)
or [open a Mosh terminal](machine-inspection.md#open-a-mosh-terminal)
in the native app. Access is optional. Checking a machine leaves its Nix
configuration unchanged. Deployment remains unavailable.

## Explore the map and edit one machine

Open **Map**. Use the level buttons, plus and minus buttons or keys, pinch,
or hold Ctrl or Command while scrolling over the map.

- **Fleet** shows configurations and their assigned machines. Compare services,
  Caddy routes and the ports that Jellyfin and Syncthing request through the
  pinned NixOS firewall options. Other modules may change the result. This
  view cannot tell whether a service is listening or reachable.
- **Composition** connects modules and users to the selected configuration,
  including any Home Manager profiles. Select a machine to edit its copy.
- **Details** opens the selected service's controls. With **atlas only**
  selected, change Jellyfin's firewall setting. Zoom out to see the difference
  on Atlas. Choose **Inherit** to follow the configuration again.

**Edit scope** works in the editor and map. A machine inherits its configuration,
which inherits the shared defaults. The machine can override individual fields.
Module membership belongs to the configuration. Removing a module also drops
its field overrides. A machine's overrides stay with the configuration and
machine pair when reassigned and take effect again if you restore the assignment.

## Add users and optional homes

Choose **Users** in the editor or **Add user** on the map. Enter a unique
lowercase login name. Optionally add a display name, change the login shell
or choose supplementary groups. **Admin** adds the wheel group, which can
grant sudo access. Review device group permissions as well. Haenix creates
normal account declarations only. Provide authorized keys or credentials
through a separate mechanism. Keep secrets out of this library.

**Add user** offers **Blank**, **Saved people** and **Copy user**. Copy a
user to reuse their shell, home links and personal additions. Choose whether
to reuse their login and display name. A saved person pre-fills both. All
reused accounts start as members with no extra groups. Review any new grants
separately. Check the save-person option to keep a reusable starting point
in this folder. A saved person does not create a login on its own. Editing
the saved person leaves accounts already created from it unchanged.

Leave **Enable Home Manager** off for a plain account. Turn it on for one user
and choose **Edit profile** to enable programs, select packages and set
`EDITOR`, `VISUAL` or `PAGER` from presets. Select a program or package
separately if the command needs installing. Disabling Home Manager asks for
confirmation and clears this account's home settings and links from the draft.
The account and any shared profile remain. Undo is available until the folder closes.

Editing an inherited account in machine scope replaces that whole account,
including its profile links. **Inherit account** removes this override. A machine
can add and remove its own users. Removing a configuration account also
removes it from machines that inherit it. A machine's explicit replacement
remains in place as a machine-only user.

## Reuse a home profile

1. Open an existing user's **Home Manager** tab. Check **Save as a shared
   profile and link this user**, give it a name such as `Developer tools`,
   then update the user. You can also start with **Users → New profile**.
2. In any configuration or assigned machine in this folder, add or edit a
   user and enable Home Manager. Under **Link home profiles**, check one
   or more profiles to follow shared edits.
3. For independent settings, select a profile under **Start from a profile,
   user or starter** and choose **Use a copy**. Copies can also start from a user's
   individual settings or the **Command line** and **Development** starters.
   Save the user, then **Review → Accept and save** to write the draft.

The profile includes programs, packages and the supported session variables.
Login name, full name, login shell, role and groups stay with each account.
For example, an administrator and a regular user can share an editor and
shell tools while retaining different privileges.

In **Users**, select an account on the map. Use the buttons on the right to
link or unlink profiles. **List** offers a compact alternative. Choose **Show
sources** to trace a setting back to a profile or a personal addition. Open
**Home profiles** to see everyone affected by a shared edit. An inactive
machine override or saved person can still hold a link. Remove all references
before deleting a profile.

The home combines the programs and packages of every linked profile and
personal additions, keeping each name once. Identical variables are shared.
If profiles disagree, choose one value for that account or edit the shared
values. A personal choice wins and survives later edits. Remove the personal
variable to follow the profiles again. **Review** blocks saving until conflicts
in configurations and active machine overrides are resolved. Updating a draft
and reopening the user makes the combined settings available to **Make
independent**, which snapshots them and removes the links.

Profiles live in `haenix.nix` under `library.homeProfiles`. The generated Nix
accepts both the original `homeProfile` and multiple `homeProfiles` alongside
personal `home` values. It resolves links after applying machine overrides.
Saving a profile alone adds no users or Home Manager requirement.

## Choose packages

Open **Packages**. **Install for** starts at everyone in the current
configuration or machine. This writes `environment.systemPackages` and works
without Home Manager. Choose a managed account or shared home profile to
target `home.packages` instead. **Programs** in Home Manager and
**Essentials → Install Git** are separate module controls. Turning them on
can also supply software.

Suggestions are opt-in. Use **+** to add a package to the draft, or the
checkmark to remove an explicit selection. A star saves a shortcut. Saved
people and stars are stored in the folder's `library.preferences` and visible
to everyone who can read the file. **Frequent** ranks packages by the number
of declarations in this folder, without collecting activity history.

Type to search the [pinned offline index](../scripts/packages/update.sh).
The current snapshot includes 107,634 searchable attribute paths. Search
matches full paths, shortcuts like `rg` and names inside package sets like
`magit` in `emacsPackages.magit` before prefixes, substrings and description
terms. Some entries only have a name. Results are paged in groups of 24.
Use **All** for the full catalog or filter names within **Saved**, **Frequent**
or **Selected**. Use the arrow keys and Enter to change a selection.

Machine-level system edits replace the inherited package list. Restore it
with **Users → Inherit packages**. A personal edit on an inherited account
requires confirming a full account override, including its role and groups.
Check the scope before saving. A catalog hit can be a package set or have
license or platform restrictions. Saving does not evaluate, install or deploy
the selection. Evaluate it against your own flake before activation.

## Use the saved modules

The library is a native Nix expression. For a NixOS module in the same folder,
one way to use the assignment above is

```nix
{
  imports = [ (import ./haenix.nix).machines.atlas ];
}
```

A machine with only plain accounts needs no Home Manager dependency.
For a managed account, include the Home Manager NixOS module in the consuming
system. For example, with a `home-manager` flake input in scope, pass both
modules to `nixosSystem` as follows.

```nix
modules = [
  home-manager.nixosModules.home-manager
  (import ./haenix.nix).machines.atlas
];
```

The composer emits `home.stateVersion = "26.05"` for managed profiles.
Check that this is appropriate before using it with an existing home.

You can also import `(import ./haenix.nix).configurations."Media server"`
directly. Unassigned machine names have no module export. Check imports after
renaming a configuration or clearing an assignment. Supply your own host
configuration, hardware, networking and access settings. A machine name is
only a label here. The app does not contact a host, run Nix, open ports or
activate a system when you save. Preview cannot detect conflicts with other
NixOS modules.

## File ownership

Haenix creates one file in an empty folder. Its versioned Nix data contains
shared defaults, included modules, users, profiles, overrides and assignments. That same
data drives the module exports. The editor parses the literal data without
evaluating the folder and verifies that the complete file can be reproduced
byte for byte. Keep custom Nix in separate modules. Unsupported hand edits
prevent reopening the library for editing. An external change after opening
invalidates the save. Reopen to inspect the current file.

Adding your own `flake.nix` alongside the library is supported. Haenix leaves
it untouched. When a valid library and machine modules share a directory,
the graphical editor opens only the library. A standalone flake or an old
machine project without a library cannot be opened here. Haenix never
migrates or deletes those files. Start in a separate empty directory.
