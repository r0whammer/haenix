# Third-party provenance

No Clan source, assets or templates are vendored. Design references and extraction candidates are listed in [the Clan review](docs/research/clan.md).

- [Blood v0.0.30](https://github.com/anomalyco/blood/releases/tag/v0.0.30), MIT, copyright 2026 Anomaly. The development shell fetches the official Linux x86-64 archive. Its LICENSE, THIRD-PARTY-NOTICES.md and UNICODE-LICENSE.txt stay alongside the executable in lib/blood. Review those notices before distributing binaries containing Blood runtime code.
- Clan, MIT, copyright 2023–2025 Clan contributors. Checked [current license](https://github.com/clan-lol/clan-core/blob/7f370d1e986525a9d9e6ebf3c02a5e26a85fe65b/LICENSE.md) and [historical license](https://github.com/clan-lol/clan-core/blob/ba4a3e968bc39c22b2560d5f1ce078d345def328/LICENSE.md). No separate license was found under the historical app in the reviewed tree. Assets and dependencies require separate review.
- Evaluated as future integrations only. The upstream repositories each identify MIT terms in [disko](https://github.com/nix-community/disko/blob/master/LICENSE), [nixos-anywhere](https://github.com/nix-community/nixos-anywhere/blob/main/LICENSE) and [sops-nix](https://github.com/Mic92/sops-nix/blob/master/LICENSE).
- Nixpkgs supplies development tools under their individual licenses. The flake lock records the collection revision.
- The Linux desktop invokes separate programs from [locked Nixpkgs](https://github.com/NixOS/nixpkgs/tree/2996381a2e5e795cb45c4fa0d24255d4684a71f1). The package metadata lists Mosh 1.4.0 (GPL-3.0-or-later), Foot 1.29.0 (MIT), xterm 414 (MIT) and OpenSSH 10.6p2 (BSD-2-Clause). The Windows launcher uses an existing MSYS2 or Cygwin installation. The tested MSYS2 packages were [Mosh 1.4.0-6](https://packages.msys2.org/packages/mosh) and [Mintty 3.8.3-1](https://packages.msys2.org/packages/mintty) (GPL-3.0-or-later) and [OpenSSH 10.6p1-1](https://packages.msys2.org/packages/openssh) (LicenseRef-OpenSSH). Haenix does not vendor these programs.

Before importing any source, record its exact revision, paths, local changes and applicable license here. Preserve copyright headers and include all required license texts. Recheck transitive dependencies and asset licenses separately.

## Windows development build

- The [Blood v0.0.30 Windows x86-64 archive](https://github.com/anomalyco/blood/releases/tag/v0.0.30)
  uses the [MIT license](https://github.com/anomalyco/blood/blob/c28f09053cb2fdabfd3bd6ee6aa8222ad3614309/LICENSE),
  copyright 2026 Anomaly. The build copies `LICENSE`, `THIRD-PARTY-NOTICES.md`
  and `UNICODE-LICENSE.txt` alongside the executable.
- [Microsoft.Web.WebView2 1.0.4443.33](https://www.nuget.org/packages/Microsoft.Web.WebView2/1.0.4443.33)
  provides the unmodified Core and WinForms assemblies under `lib/net462` and
  `runtimes/win-x64/native/WebView2Loader.dll`. The package’s BSD three-clause
  `LICENSE.txt` credits Microsoft Corporation. The build copies it as
  `WebView2-LICENSE.txt`. The Evergreen Runtime is installed separately.
- The [LLVM 23.1.7 Windows x64 archive](https://github.com/llvm/llvm-project/releases/tag/llvmorg-23.1.7)
  supplies `bin/clang.exe`, `bin/lld-link.exe` and `bin/wasm-ld.exe` under
  [Apache 2.0 with LLVM exceptions](https://github.com/llvm/llvm-project/blob/6532c21545b74e8dbc62183785d397da73e2442e/llvm/LICENSE.TXT).
  No LLVM tools ship in the app folder.

The [Windows build](scripts/native.ps1) verifies these downloads before extraction.

| Archive | SHA-256 |
| --- | --- |
| `blood-0.0.30-windows-x86_64.zip` | `cd2afe5aeeb4a63d72cf7800b27bb349a99b069ddbae7592852778dbf9fddbec` |
| `microsoft.web.webview2.1.0.4443.33.nupkg` | `a570cb0767db31c525040c4f889aa32cedbd71ff92d5fc2e0e98b85f9530d44b` |
| `clang+llvm-23.1.7-x86_64-pc-windows-msvc.tar.xz` | `3e54d03209f260e806a303304766ce1c8451b931f846fbfb94938416c632eac0` |

## Android development build

The APK includes the [Blood runtime](https://github.com/anomalyco/blood/tree/c28f09053cb2fdabfd3bd6ee6aa8222ad3614309)
and the two graphical catalogs below. [Asset packaging](scripts/android-assets.sh)
includes the Blood release's three notice files and both catalogs' MIT
credits in `assets/notices.txt`. The launcher adapts Haenix's [own mark](web/mark.svg).

The build uses [SDK Platform 37.2](https://developer.android.com/tools/releases/platforms)
revision 2 and [Build Tools 37.0.0](https://developer.android.com/tools/releases/build-tools)
under the [Android SDK terms](https://developer.android.com/studio#terms), including
the components listed in `build-tools/37.0.0/NOTICE.txt`. The tested
[Temurin JDK](https://adoptium.net/temurin/releases/?version=17) was
17.0.21.1+2 (GPL v2 with Classpath exception, see `legal/java.base/LICENSE`).
The [Android NDK r30](https://developer.android.com/ndk/downloads)
(30.0.16248370 for Linux x86-64) supplies Clang and the ARM64 linker.
See the NDK's NOTICE and NOTICE.toolchain. These tools are installed separately.
The app uses Android framework widgets. Its own adapter draws on the design of
[Blood Native standalone](https://github.com/erkamyaman/blood-native/tree/a646914a31dc358779a226ef25539e18e63555cb/standalone)
(MIT, Erkam Yaman, 2026). Haenix ships no code or assets from that project.

## Graphical option catalog

The composer bundles the `pkgs.` rows of the pinned catalog and additional
package family names from the same [Nixpkgs input](nix/options.nix) in
[packages.tsv.gz](scripts/packages/packages.tsv.gz). The [settings explorer](docs/explorer.md)
bundles the option rows in [options.jsonl.gz](scripts/packages/options.jsonl.gz).
Distribute [PACKAGES-NOTICES.txt](scripts/packages/PACKAGES-NOTICES.txt) with
both indexes. Regenerate them with `nix develop -c bash scripts/packages/update.sh`.

[The catalog expression](nix/options.nix) evaluates the unmodified inputs pinned in [flake.lock](flake.lock). [The packaging script](scripts/catalog.sh) extracts option descriptions, types, defaults and examples, plus names and available package descriptions. Keep the generated `CATALOG-NOTICES.txt` with `options.jsonl` and `names.tsv` when copying the catalog. Both the private cache and the application bundle include the upstream MIT texts and additional credits.

- [Nixpkgs and NixOS at 2996381a2e5e795cb45c4fa0d24255d4684a71f1](https://github.com/NixOS/nixpkgs/blob/2996381a2e5e795cb45c4fa0d24255d4684a71f1/COPYING) supply `nixos/lib/eval-config.nix`, `nixos/modules/`, `lib/` and package metadata, including `pkgs/by-name/*/*/package.nix`. The COSMIC desktop, greeter and package definitions credit Lily Foster. The luarenamer definition credits Hana Kretzer. The library's `lib/gvariant.nix` credits Home Manager contributors. The listed packages retain their individual licenses.
- [Home Manager at ac63180fc2341417bb311f18ef021fe1ec2dcb9c](https://github.com/nix-community/home-manager/blob/ac63180fc2341417bb311f18ef021fe1ec2dcb9c/LICENSE) supplies `nixos/default.nix`, `modules/lib/stdlib-extended.nix` and the modules listed by `modules/modules.nix`. The [launchd option definitions](https://github.com/nix-community/home-manager/blob/ac63180fc2341417bb311f18ef021fe1ec2dcb9c/modules/launchd/launchd.nix) include an MIT notice for Daiderd Jordan's work in nix-darwin.
