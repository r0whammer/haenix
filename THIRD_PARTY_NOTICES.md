# Third-party provenance

No Clan source, assets or templates are vendored. Design references and extraction candidates are listed in [the Clan review](docs/research/clan.md).

- [Blood v0.0.23](https://github.com/anomalyco/blood/releases/tag/v0.0.23), MIT, copyright 2026 Anomaly. The development shell fetches the official Linux x86-64 archive. Its LICENSE, THIRD-PARTY-NOTICES.md and UNICODE-LICENSE.txt stay alongside the executable in lib/blood. Review those notices before distributing binaries containing Blood runtime code.
- Clan, MIT, copyright 2023–2025 Clan contributors. Checked [current license](https://github.com/clan-lol/clan-core/blob/7f370d1e986525a9d9e6ebf3c02a5e26a85fe65b/LICENSE.md) and [historical license](https://github.com/clan-lol/clan-core/blob/ba4a3e968bc39c22b2560d5f1ce078d345def328/LICENSE.md). No separate license was found under the historical app in the reviewed tree. Assets and dependencies require separate review.
- Evaluated as future integrations only. The upstream repositories each identify MIT terms in [disko](https://github.com/nix-community/disko/blob/master/LICENSE), [nixos-anywhere](https://github.com/nix-community/nixos-anywhere/blob/main/LICENSE) and [sops-nix](https://github.com/Mic92/sops-nix/blob/master/LICENSE).
- Nixpkgs supplies development tools under their individual licenses. The flake lock records the collection revision.

Before importing any source, record its exact revision, paths, local changes and applicable license here. Preserve copyright headers and include all required license texts. Recheck transitive dependencies and asset licenses separately.

## Graphical option catalog

[The catalog expression](nix/options.nix) evaluates the unmodified inputs pinned in [flake.lock](flake.lock). [The packaging script](scripts/catalog.sh) extracts option descriptions, types, defaults and examples, plus names and available package descriptions. Keep the generated `CATALOG-NOTICES.txt` with `options.jsonl` and `names.tsv` when copying the catalog. Both the private cache and the application bundle include the upstream MIT texts and additional credits.

- [Nixpkgs and NixOS at c6886d43ba48ee635b6fdd0959ce725b4d72efd2](https://github.com/NixOS/nixpkgs/blob/c6886d43ba48ee635b6fdd0959ce725b4d72efd2/COPYING) supply `nixos/lib/eval-config.nix`, `nixos/modules/`, `lib/` and package metadata, including `pkgs/by-name/*/*/package.nix`. The COSMIC desktop, greeter and package definitions credit Lily Foster. The luarenamer definition credits Hana Kretzer. The library's `lib/gvariant.nix` credits Home Manager contributors. The listed packages retain their individual licenses.
- [Home Manager at b6cc56a63aff4bbf35f9b147820d3ff55a4acdce](https://github.com/nix-community/home-manager/blob/b6cc56a63aff4bbf35f9b147820d3ff55a4acdce/LICENSE) supplies `nixos/default.nix`, `modules/lib/stdlib-extended.nix` and the modules listed by `modules/modules.nix`. The [launchd option definitions](https://github.com/nix-community/home-manager/blob/b6cc56a63aff4bbf35f9b147820d3ff55a4acdce/modules/launchd/launchd.nix) include an MIT notice for Daiderd Jordan's work in nix-darwin.
