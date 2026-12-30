# Nix project layouts and advanced workflows

These are design observations from public examples. The sample does not
establish a majority convention. No upstream code or templates were imported.
Check exact revisions, licenses and notices before adopting any implementation.

## Where should a new file go?

- [Ryan Yin's multi-platform configuration](https://github.com/ryan4yin/nix-config)
  separates hosts, reusable system modules, home profiles and output wiring.
  [Misterio77's Foundry](https://github.com/Misterio77/Foundry) also groups
  machines under hosts and shares configuration across systems. These inform
  the [starter layout](../architecture.md#projects-discovery-and-editing).
- [Nix starter configs](https://github.com/Misterio77/nix-starter-configs)
  offers minimal and standard examples. Keep single-file projects simple.
  [The dendritic pattern](https://github.com/mightyiam/dendritic) organizes
  modules by feature across multiple targets. Inspect how the project composes
  modules before suggesting imports or inferring scope from directory names.
- In a host-based project, adding Caddy to Atlas could suggest
  `hosts/atlas/services/caddy.nix`. Switching scope to shared should preview
  `modules/services/caddy.nix` and the exact importing hosts. Allow a different
  destination for this edit or save a reusable rule. In a project using automatic
  imports, creating the file alone may change multiple outputs.
- [Jujutsu's Git compatibility guide](https://docs.jj-vcs.dev/latest/git-compatibility/)
  describes colocated working copies. Detect both tools before offering Git
  actions and show which working copy and revision a build will use.

## Power-user scenarios

For proposed lab gates and upstream tradeoffs, see [secret delivery](secret-delivery.md),
[remote installation](remote-install.md) and [persistent state and fleet updates](declarative-operations.md).
These notes extend the [target design](../architecture.md#remote-installation-and-secrets).
They describe research only. No code, templates or dependencies were imported.

| Evidence | Design implication |
| --- | --- |
| Graham Christensen's [Erase your darlings](https://grahamc.com/blog/erase-your-darlings/) restores a blank ZFS root snapshot at boot. The [impermanence guide](https://wiki.nixos.org/wiki/Impermanence) also describes tmpfs roots and selective persistence. | Model reset timing, persistent paths and mount ordering. Test that a disposable marker vanishes while selected documents, machine identity and database state survive. Keep backup and compromise recovery separate. |
| [Foundry](https://github.com/Misterio77/Foundry) describes CI builds and pull deployment via a private cache. | Support hosts that initiate updates, enforce trusted cache identities and record the actual generation reached. |
| [Lanzaboote provisioning](https://nix-community.github.io/lanzaboote/explanation/automatic-provisioning.html) introduces boot trust and key enrollment. | Track signing material, firmware enrollment and recovery independently of disk unlock. A successful build cannot prove a physical machine will boot. |
| [nixos-anywhere quickstart](https://nix-community.github.io/nixos-anywhere/quickstart.html) describes Linux, SSH, kexec and hardware generation. Its [encryption guide](https://nix-community.github.io/nixos-anywhere/howtos/secrets.html) distinguishes installation keys from files copied to the installed system. | Probe prerequisites and keep transient disk keys separate from runtime credentials. Confirm access after reboot without depending on the installer. |
| [Bitwarden machine accounts](https://bitwarden.com/help/machine-accounts/) scope automation access. [Vault leases](https://developer.hashicorp.com/vault/docs/concepts/lease) distinguish leased credentials from static key-value data. | Model provider capabilities explicitly. Do not assume every credential is renewable or use an expiring credential as the only disk recovery mechanism. |
| [Nix build](https://nix.dev/manual/nix/latest/command-ref/new-cli/nix3-build) supports builds without result links. [Import from derivation](https://nix.dev/manual/nix/latest/language/import-from-derivation) can trigger builds during evaluation. | Separate source inspection from evaluation. Use isolated workers for untrusted inputs even when the request is only a preview. |
