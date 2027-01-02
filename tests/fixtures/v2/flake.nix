{
  description = "Haenix reference machine for evaluation only";
  inputs.nixpkgs.url = "https://releases.nixos.org/nixpkgs/nixpkgs-27.05pre1156100.2996381a2e5e/nixexprs.tar.zst";

  inputs.home-manager.url = "github:nix-community/home-manager/ac63180fc2341417bb311f18ef021fe1ec2dcb9c";
  inputs.home-manager.inputs.nixpkgs.follows = "nixpkgs";

  outputs = { nixpkgs, home-manager, ... }: {
    nixosConfigurations.homelab = nixpkgs.lib.nixosSystem {
      system = "x86_64-linux";
      modules = [
        home-manager.nixosModules.home-manager
        ./machines/homelab/generated.nix
        ./machines/homelab/local.nix
      ];
    };
  };
}
