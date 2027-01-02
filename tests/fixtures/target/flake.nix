{
  description = "Existing isolated virtio lab guest";
  inputs.nixpkgs.url = "https://releases.nixos.org/nixpkgs/nixpkgs-27.05pre1156100.2996381a2e5e/nixexprs.tar.zst";

  outputs = { nixpkgs, ... }: {
    nixosConfigurations.lab = nixpkgs.lib.nixosSystem {
      system = "x86_64-linux";
      modules = [
        ./hardware.nix
        {
          networking.hostName = "lab";
          networking.useDHCP = false;
          boot.loader.grub.device = "/dev/vda";
          system.stateVersion = "25.11";
        }
      ];
    };
  };
}
