{ lib, ... }:
{
  imports = [
    ({
      services.jellyfin = {
        enable = true;
        openFirewall = false;
        dataDir = "/var/lib/jellyfin";
      };
      services.caddy = {
        enable = true;
        openFirewall = false;
        globalConfig = "auto_https disable_redirects";
        virtualHosts."media.example.test".extraConfig = ''
          tls internal
          reverse_proxy 127.0.0.1:8096
        '';
      };
      systemd.services.caddy = {
        after = [ "jellyfin.service" ];
        wants = [ "jellyfin.service" ];
      };
      networking.firewall.enable = true;
    })
    ({ lib, pkgs, ... }:
    {
      home-manager.useGlobalPkgs = true;
      home-manager.sharedModules = [
        {
          home.stateVersion = "26.05";
          home.sessionVariables.PAGER = lib.mkDefault "less";
        }
      ];

      users.users."alice" = {
        isNormalUser = true;
        extraGroups = [ "wheel" ];
        shell = pkgs.zsh;
      };
      home-manager.users."alice" = {
        programs.zsh.enable = true;
        programs.git.enable = true;
        programs.neovim.enable = true;
      };

      users.users."bob" = {
        isNormalUser = true;
        extraGroups = [ ];
        shell = pkgs.bash;
      };
      home-manager.users."bob" = {
        programs.bash.enable = true;
        home.packages = [ pkgs.htop ];
      };

      programs.zsh.enable = true;
    })
  ];

  networking.hostName = "homelab";
  time.timeZone = lib.mkDefault "UTC";
  system.stateVersion = "26.05";

  # Synthetic hardware for evaluation only.
  boot.loader.grub.enable = false;
  fileSystems."/" = {
    device = "none";
    fsType = "tmpfs";
  };
}
