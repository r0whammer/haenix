# Compare system generations

Choose a registered machine and [connect over SSH](machine-inspection.md).
Open **History** and choose **Refresh history**. Opening the tab makes no
connection. Refresh opens one new SSH connection with the verified settings
for that machine and can prompt again. After a draft change, refresh the
ordinary SSH check first. Either a normal or a slow successful check works.

- **Running system** follows `/run/current-system`. An exact store path
  match to one numbered link identifies the matching generation. Several
  links can share a system. Haenix shows the ambiguity instead of choosing
  one. If the running system has no matching link, its path is still useful.
- **Selected profile** follows `/nix/var/nix/profiles/system`. Its selected
  generation can differ from the running system. Expand the summary to
  compare their full store paths.
- **System health** is the host's `systemctl is-system-running` result
  during this read. A degraded system can still have a successful SSH
  check. Individual services and historical health remain unverified.
- **System generations** lists numbered profile links in descending order.
  The time is the link modification time in your local time zone. Actual
  activation can happen at another time. Missing or unreadable targets
  are unavailable. Deleted links cannot be reconstructed.

Choose a generation under **Compare with the running system** to compare
labels and full store paths locally. Two builds can have the same label
and different paths. The comparison cannot identify package or option
changes, prove that a generation would boot, or authorize recovery.
The editor leaves profiles, saved files and application data untouched.

The [fixed probe](../src/inspection_generations.blood) uses a POSIX shell,
GNU `readlink` and `stat`. Missing systemd evidence appears as unknown.
The probe reads up to 128 numbered links. Haenix rejects larger histories,
output over 64 KiB, invalid store targets and incomplete or inconsistent
observations. A failed read clears the history. Check SSH access and the
remote tools before retrying. Disconnecting or refreshing the ordinary
snapshot also clears the history. Nothing is written to the library.
