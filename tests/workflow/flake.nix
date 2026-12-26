{
  inputs.nixpkgs.url = "https://releases.nixos.org/nixpkgs/nixpkgs-27.05pre1151133.c6886d43ba48/nixexprs.tar.zst";
  outputs = { nixpkgs, ... }: {
    nixosConfigurations.lab = nixpkgs.lib.nixosSystem {
      system = "x86_64-linux";
      modules = [
        (nixpkgs + "/nixos/modules/virtualisation/qemu-vm.nix")
        (nixpkgs + "/nixos/lib/testing/nixos-test-base.nix")
        # The four-file browser snapshot contains only the local spelling.
        # Both copies must match. Never import the synthetic editor module.
        (if builtins.pathExists ./hardware.nix then ./hardware.nix else ./machines/lab/local.nix)
        ({ pkgs, ... }: {
          boot.loader.external = {
            enable = true;
            installHook = "${pkgs.coreutils}/bin/true";
          };
          nixpkgs.flake.setNixPath = false;
          nixpkgs.flake.setFlakeRegistry = false;
          system.stateVersion = "25.11";
          networking.hostName = "lab";
          networking.useDHCP = false;
          virtualisation.useNixStoreImage = true;
          virtualisation.writableStore = true;
          system.switch.enable = true;
          environment.etc."haenix-generation".text = "candidate";
          systemd.services.probe = {
            wantedBy = [ "multi-user.target" ];
            serviceConfig = {
              Type = "oneshot";
              RemainAfterExit = true;
              ExecStart = "${pkgs.coreutils}/bin/true";
            };
          };
        })
      ];
    };
  };
}
