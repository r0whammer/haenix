{
  inputs.nixpkgs.url = "https://releases.nixos.org/nixpkgs/nixpkgs-27.05pre1151133.c6886d43ba48/nixexprs.tar.zst";
  outputs = { nixpkgs, ... }:
    let
      system = "x86_64-linux";
      pkgs = nixpkgs.legacyPackages.${system};
    in {
      nixosConfigurations.probe.config.system.build.toplevel = derivation {
        inherit system;
        name = "haenix-validation-probe";
        builder = "${pkgs.bash}/bin/bash";
        args = [ "-c" (import ./machines/probe/local.nix) ];
        value = import ./machines/probe/generated.nix;
      };
    };
}
