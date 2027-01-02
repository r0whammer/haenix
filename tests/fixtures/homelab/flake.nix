{
  description = "Haenix reference machine for evaluation only";
  inputs.nixpkgs.url = "https://releases.nixos.org/nixpkgs/nixpkgs-27.05pre1156100.2996381a2e5e/nixexprs.tar.zst";

  outputs = { nixpkgs, ... }: {
    nixosConfigurations.homelab = nixpkgs.lib.nixosSystem {
      system = "x86_64-linux";
      modules = [
        ./machines/homelab/generated.nix
        ./machines/homelab/local.nix
      ];
    };
  };
}
