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
        virtualHosts."media.home.arpa".extraConfig = ''
          tls internal
          reverse_proxy 127.0.0.1:8096
        '';
      };
      systemd.services.caddy = {
        after = [ "jellyfin.service" ];
        wants = [ "jellyfin.service" ];
      };
      networking.firewall.enable = true;
      networking.firewall.allowedTCPPorts = [ 443 ];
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

      users.users."mira" = {
        isNormalUser = true;
        extraGroups = [ "wheel" ];
        shell = pkgs.bash;
      };
      home-manager.users."mira" = {
        programs.bash.enable = true;
        programs.direnv.enable = true;
        programs.git.enable = true;
      };

      users.users."owen" = {
        isNormalUser = true;
        extraGroups = [ ];
        shell = pkgs.bash;
      };
      home-manager.users."owen" = {
        programs.bash.enable = true;
        programs.git.enable = true;
        home.packages = [ pkgs.htop ];
      };
    })
  ];

  networking.hostName = "atlas";
  time.timeZone = lib.mkDefault "UTC";
  system.stateVersion = "26.05";

  # Synthetic hardware for evaluation only.
  boot.loader.grub.enable = false;
  fileSystems."/" = {
    device = "none";
    fsType = "tmpfs";
  };
}
