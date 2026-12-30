# Haenix configuration library v1
let
  library = {
    defaults = {
      zone = "UTC";
      git = "On";
      dataDir = "/var/lib/jellyfin";
      firewall = "Off";
      site = "media.home.arpa";
      target = "Jellyfin";
      port = "22";
      runtime = "Podman";
      optimise = "On";
      syncPorts = "Off";
    };
    configurations = {
      "Media server" = {
        modules = [ "essentials" "jellyfin" "caddy" ];
      };
    };
    machines = {
      "atlas" = "Media server";
    };
  };

  modules = {
    essentials = s: { lib, ... }: {
      time.timeZone = lib.mkDefault s.zone;
      programs.git.enable = s.git == "On";
    };
    jellyfin = s: {
      services.jellyfin = {
        enable = true;
        dataDir = s.dataDir;
        openFirewall = s.firewall == "On";
      };
    };
    caddy = s: {
      services.caddy = {
        enable = true;
        openFirewall = false;
        globalConfig = "auto_https disable_redirects";
        virtualHosts.${s.site}.extraConfig = "tls internal\n" +
          (if s.target == "Jellyfin"
           then "reverse_proxy 127.0.0.1:8096"
           else ''respond "Hello"'');
      };
    };
    ssh = s: {
      services.openssh = {
        enable = true;
        openFirewall = false;
        ports = [ (builtins.fromJSON s.port) ];
        settings.PasswordAuthentication = false;
      };
    };
    containers = s: {
      virtualisation.${if s.runtime == "Docker" then "docker" else "podman"}.enable = true;
    };
    maintenance = s: { nix.settings.auto-optimise-store = s.optimise == "On"; };
    sync = s: {
      services.syncthing = { enable = true; openDefaultPorts = s.syncPorts == "On"; };
    };
  };
  configurations = builtins.mapAttrs (_: profile: {
    imports = map (id: modules.${id} (library.defaults // profile)) profile.modules;
  }) library.configurations;
in {
  inherit configurations;
  machines = builtins.mapAttrs (_: name: configurations.${name})
    (builtins.removeAttrs library.machines
      (builtins.filter (id: library.machines.${id} == "") (builtins.attrNames library.machines)));
}
