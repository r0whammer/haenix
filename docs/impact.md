# Review the impact of a draft

Open **Users** or **Home profiles** and choose **Affects N machines** next
to a profile. For a module, choose **Shared** in its inspector and use the
same button beside a setting. The number counts distinct assigned machines
that currently follow the profile or shared field. A machine with several
linked accounts counts once. An account replacement without the link, a
field override or an unassigned machine does not count as a follower.

**Review** compares the last saved library and the draft. Filtering the
view never limits what gets saved.

- **Impact map** groups each edited profile variable, program or package
  by account and configuration. Select a machine to see the saved and draft
  values, why it changes or stays the same, and where to edit it. On narrow
  screens each account sits above its machines.
- **By machine** gathers results across the whole draft, including shared
  defaults, configuration and machine settings, system packages, accounts
  and assignments. Select a row to see its explanation. The total counts
  each changed machine once. A library edit can leave every machine
  unchanged.
- **Nix diff** shows the exact generated lines of `haenix.nix`. A new file
  has additions only. The complete proposed file and the existing review
  notes remain available below the map. Some library changes, such as
  starring a package or saving a reusable person, only appear there and in
  the diff.

For a configuration edit, the map follows [includes](layers.md) all the
way to the assigned machines. If Studio includes Base Linux through two
other configurations, changing the SSH port on Base Linux lists each
Studio machine once under Base Linux. A configuration that pins the port
or a machine with its own port stays visible as unchanged. Select the
machine to see which override applies. Adding or removing an include also
shows the resulting changes under the receiving configuration.

The same comparison covers Settings explorer options, whole accounts
and system packages. Configurations combine package lists. A machine
can replace the combined list with its own.

## Example

In a disposable folder, link **Development** to two accounts on different
machines. Set a personal `EDITOR` for one. Add `ripgrep` to another profile
linked to the second account. Save the library. Change the shared editor
and remove `ripgrep` from **Development**.

Inspect each change separately. The personal value wins for the first
account. The second account keeps `ripgrep` through its other profile.
A machine override replaces the entire inherited account and may change
which profiles it follows. A conflict between linked variables needs an
explicit choice before saving. Use **Edit profile** or the account button
to return to the existing editor, then review the revised draft again.

## Scope and safeguards

The comparison uses the composition editor’s resolved declarations. It
includes offline machines without connecting to them. It does not evaluate
Nix, inspect external modules, predict a build or report the running system.
A change to an assignment counts even when the configurations happen to
contain the same settings.

[Reviewed saves](composition.md) still require write access, a current
review, an unchanged baseline, a valid draft and explicit confirmation.
**Accept and save** writes the entire proposed `haenix.nix` only. It never
updates a flake, activates a system or connects to a host.
