# Trusted editor evaluation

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
| Home programs | Unselected by default | Merged Git, Neovim and direnv enable flags and htop package membership |

Exposure describes only the [managed firewall setting](services.md).
Port ranges, interface rules, custom packet filters and actual network
reachability are outside this check. Evaluation neither validates draft
changes nor grants write or activation authority.

The [Blood regression test](../src/editor_evaluation_tests.blood) uses a
disposable project and runs with the root check suite.
