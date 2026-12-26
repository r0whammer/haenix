# Third-party provenance

No Clan source, assets or templates are vendored. Design references and extraction candidates are listed in [the Clan review](docs/research/clan.md).

- [Blood v0.0.23](https://github.com/anomalyco/blood/releases/tag/v0.0.23), MIT, copyright 2026 Anomaly. The development shell fetches the official Linux x86-64 archive. Its LICENSE, THIRD-PARTY-NOTICES.md and UNICODE-LICENSE.txt stay alongside the executable in lib/blood. Review those notices before distributing binaries containing Blood runtime code.
- Clan, MIT, copyright 2023–2025 Clan contributors. Checked [current license](https://github.com/clan-lol/clan-core/blob/7f370d1e986525a9d9e6ebf3c02a5e26a85fe65b/LICENSE.md) and [historical license](https://github.com/clan-lol/clan-core/blob/ba4a3e968bc39c22b2560d5f1ce078d345def328/LICENSE.md). No separate license was found under the historical app in the reviewed tree. Assets and dependencies require separate review.
- Evaluated as future integrations only. The upstream repositories each identify MIT terms in [Home Manager](https://github.com/nix-community/home-manager/blob/master/LICENSE), [disko](https://github.com/nix-community/disko/blob/master/LICENSE), [nixos-anywhere](https://github.com/nix-community/nixos-anywhere/blob/main/LICENSE) and [sops-nix](https://github.com/Mic92/sops-nix/blob/master/LICENSE).
- Nixpkgs supplies development tools under their individual licenses. The flake lock records the collection revision.

Before importing any source, record its exact revision, paths, local changes and applicable license here. Preserve copyright headers and include all required license texts. Recheck transitive dependencies and asset licenses separately.
