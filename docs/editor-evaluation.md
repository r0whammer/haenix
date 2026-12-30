# Trusted editor evaluation

> The machine editor described here has been retired. For the current app,
> see [Compose a configuration](composition.md). The [machine API](transport.md)
> remains available to separate clients. UI examples below refer to the previous interface.

The native host may call [enrich](../src/editor_evaluation.blood) after
the user opts into running Nix on the saved project. Pass a validated saved
machine and the JSON returned by the editor preview. The host checks project
drift against the loaded workspace. Keep plaintext secrets out of the project
tree because Nix archives the source. Offline evaluation requires cached
inputs and provides no sandbox for untrusted code.

The [diagnostic pass](diagnostics.md) and value projection must agree on
the store target digest. Each pass runs metadata, archive and evaluation
offline with lock updates disabled. Each process has a 30 second deadline
and a 1 MiB capture limit per stream. The projection supports up to 128
profiles and one Jellyfin instance. Failures leave effective values unknown
and append safe messages, without child output. Draft changes, source,
diff and digest remain independent of these saved values.

| Field | Default | Effective value |
| --- | --- | --- |
| Time zone | Generated managed `lib.mkDefault` | Merged time zone, including local overrides. Nix null displays as `null`. UTC, GMT and slash-separated zone names up to 128 bytes are supported. |
| Exposure | Membership in the declared default TCP port list | Membership in the merged global TCP port list, using 443 for a route or 8096 for direct access. A disabled firewall leaves exposure unknown. |
| Role and shell | No inferred default | Wheel membership, plus Bash, Zsh or another login shell. Other privilege grants remain outside this projection. |
| System groups | Only the managed wheel request is saved | Primary group first, then supplementary groups from both user and group declarations |
| Home Manager PAGER | Shared `lib.mkDefault "less"` | `less`, `cat` or “other or unset” to avoid exposing arbitrary session values |
| Home programs | Unselected by default | Merged Git, Neovim and direnv enable flags and htop package membership |

In **People & homes**, use the Account menu to switch between profiles
with the arrow keys. Tab to a program and press Space to toggle it.
The menu appears for multiple profiles or when account creation is available.
Each machine retains one draft across accounts. Review includes every pending
change and calls out wheel grants and removals. Removing a selection changes
the generated module and leaves personal files alone.

Compare saved selections with the effective values to spot settings supplied
or overridden by other modules. The editor identifies differences, without
attributing them to a particular file or detecting equal-value definitions.
Group names are limited to 32 conventional identifier characters and the
first 32 distinct memberships are displayed. Wheel detection uses the full
list. These are Nix declarations, independent of live group databases.

The Chromium keyboard check runs with
`nix develop -c bash tests/web.sh`. It starts with a disposable Atlas input
without Git for Owen, checks Mira after editing Owen and discards the draft.
The [native profile test](../src/editor_people_tests.blood) covers generated
Nix, reopening, a handwritten override and a conflicting definition.

Exposure describes only the [managed firewall setting](services.md).
Port ranges, interface rules, custom packet filters and actual network
reachability are outside this check. Evaluation neither validates draft
changes nor grants write or activation authority.

The [Blood regression test](../src/editor_evaluation_tests.blood) uses a
disposable project and runs with the root check suite.
