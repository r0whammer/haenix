{
  inputs.nixpkgs.url = "https://releases.nixos.org/nixpkgs/nixpkgs-27.05pre1151133.c6886d43ba48/nixexprs.tar.zst";
  outputs = { nixpkgs, ... }: {
    nixosConfigurations.lab = nixpkgs.lib.nixosSystem {
      system = "x86_64-linux";
      modules = [
        (nixpkgs + "/nixos/modules/virtualisation/qemu-vm.nix")
        (nixpkgs + "/nixos/lib/testing/nixos-test-base.nix")
        ./hardware.nix
        ({ pkgs, ... }: {
          # The test driver boots the kernel directly. Never install GRUB.
          boot.loader.external = {
            enable = true;
            installHook = "${pkgs.coreutils}/bin/true";
          };
          # No guest evaluation. Avoid copying the entire Nixpkgs source tree.
          nixpkgs.flake.setNixPath = false;
          nixpkgs.flake.setFlakeRegistry = false;
          system.stateVersion = "25.11";
          networking.hostName = "lab";
          networking.useDHCP = false;
          networking.interfaces.eth1.ipv4.addresses = [ { address = "192.168.1.2"; prefixLength = 24; } ];
          services.openssh.enable = true;
          virtualisation.useNixStoreImage = true;
          virtualisation.writableStore = true;
          system.switch.enable = true;
          environment.etc."haenix-generation".text = "approved";
        })
      ];
    };
  };
}
