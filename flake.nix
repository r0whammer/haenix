{
  description = "Haenix Blood development environment";
  inputs.nixpkgs.url = "https://releases.nixos.org/nixpkgs/nixpkgs-27.05pre1151133.c6886d43ba48/nixexprs.tar.zst";
  # Read for its options only. Projects pin the same revision in src/workspace.blood.
  inputs.home-manager = {
    url = "github:nix-community/home-manager/b6cc56a63aff4bbf35f9b147820d3ff55a4acdce";
    flake = false;
  };

  outputs = { nixpkgs, home-manager, ... }:
    let
      system = "x86_64-linux";
      pkgs = nixpkgs.legacyPackages.${system};
      blood = pkgs.stdenvNoCC.mkDerivation rec {
        pname = "blood";
        version = "0.0.23";
        src = pkgs.fetchurl {
          url = "https://github.com/anomalyco/blood/releases/download/v${version}/blood-${version}-linux-x86_64.tar.gz";
          hash = "sha256-Irx7SJZgffwNadq5HbVEFrlDZ7gWRud9EgVPaChm7Jo=";
        };
        dontUnpack = true;
        # Blood fingerprints its own executable for std-store compatibility.
        # Keep the release bytes intact, including the Linux ELF interpreter.
        dontFixup = true;
        installPhase = ''
          mkdir -p "$out/bin" "$out/lib/blood"
          tar -xzf "$src" -C "$out/lib/blood"
          ln -s "$out/lib/blood/blood" "$out/bin/blood"
        '';
      };
    in {
      packages.${system} = {
        inherit (pkgs) lix;
        desktop = pkgs.stdenvNoCC.mkDerivation {
          name = "haenix-window";
          dontUnpack = true;
          nativeBuildInputs = [ pkgs.wrapGAppsHook4 pkgs.gobject-introspection ];
          buildInputs = [ pkgs.gtk4 pkgs.webkitgtk_6_0 pkgs.gsettings-desktop-schemas pkgs.adwaita-icon-theme ];
          installPhase = ''
            mkdir -p "$out/bin"
            makeWrapper ${pkgs.gjs}/bin/gjs "$out/bin/haenix-window" --add-flags -m
          '';
        };
        browser = pkgs.chromium;
        cursors = pkgs.adwaita-icon-theme;
        chromium = pkgs.writeShellScriptBin "chromium" ''
          exec ${pkgs.playwright-driver.components.chromium-headless-shell}/chrome-headless-shell-linux64/chrome-headless-shell "$@"
        '';
        playwright = pkgs.playwright-driver;
      };
      # Text that scripts/catalog.sh turns into the list behind "All options".
      catalog = import ./nix/options.nix { inherit pkgs nixpkgs home-manager; };
      devShells.${system} = {
        bench = pkgs.mkShellNoCC {
          packages = [ blood pkgs.clang pkgs.hyperfine pkgs.time pkgs.jq ];
          BLOOD_CC = "${pkgs.clang}/bin/clang";
          HAENIX_TIME = "${pkgs.time}/bin/time";
        };
        quality = pkgs.mkShellNoCC {
          packages = with pkgs; [
            actionlint shellcheck gitleaks statix deadnix nixfmt biome zizmor jq
          ];
        };
        default = pkgs.mkShellNoCC {
          packages = [ blood pkgs.clang pkgs.lld pkgs.nodejs pkgs.nix pkgs.jq ];
          BLOOD_CC = "${pkgs.clang}/bin/clang";
          HAENIX_WASM_CC = "${pkgs.clang.cc}/bin/clang";
          BLOOD_WASM_LD = "${pkgs.lld}/bin/wasm-ld";
        };
      };
    };
}
