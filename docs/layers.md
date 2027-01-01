# Combine named configurations

1. In **Compose**, name a configuration **Base Linux** and add **Essentials**
   and **SSH access**. Choose an SSH port.
2. Create **Development**, include **Base Linux**, then add **Containers**
   and a system package such as `ripgrep`. Create **Media Server** and add
   **Jellyfin**. Neither source needs a machine.
3. Create **Studio**. Use **Include configurations** to include **Development**
   and **Media Server**. Add **Caddy** in Studio and check its route to
   Jellyfin. **Map → Composition** connects each source to Studio. Open a
   source by name to edit it, or use the adjacent × to stop including it.
4. Assign Studio to a machine. Compare its SSH port in configuration and
   machine scope. Change the port for just that machine and choose **Inherit**
   to restore Studio's value. Check the sources in **Preview** and the changes
   in **Review** before saving.

## How values combine

- Includes are live references within one folder. Renaming a source updates
  references and assignments. Direct duplicates, missing names and cycles
  are rejected. A shared ancestor can be reached through several sources.
- Modules and system packages are combined once per name. Edit inherited
  packages at the source. A machine's own system package list replaces the
  combined list. **Keep module here** gives the receiver its own membership
  before detaching a source. Haenix refuses to orphan dependent overrides,
  including inactive machine edits.
- A folder default applies until a configuration explicitly sets a value.
  Matching explicit values agree. If two sources disagree, Haenix rejects
  the change and names the sources. On the receiving configuration, choose
  a value or **Pin here** to keep the current value, then retry. The
  machine's override applies last. It cannot settle a configuration conflict.
- Accounts follow the same rule as a whole, including login, privileges,
  groups, home and profile links. For different declarations of the same
  login, edit the account in the receiver and choose **Update user** before
  retrying. Review admin and device access carefully. A local replacement
  stops following source account edits. Linked home profiles still update.
  Align conflicting sources before returning to inheritance.

The graph lives in `haenix.nix` as names such as
`includes = [ "Development" "Media Server" ];`. The exported
`configurations.Studio` and each assigned machine resolve those names in
ordinary Nix. Only the receiver's own machine edits apply. Each included
configuration must also be valid on its own. The [library limits and file
ownership rules](composition.md#file-ownership) still apply. Saving does
not evaluate external modules, install packages or activate a machine.
