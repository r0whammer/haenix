let
  flake = builtins.getFlake (toString ../..);
  sys = flake.inputs.nixpkgs.lib.nixosSystem {
    system = "x86_64-linux";
    modules = [ ({ pkgs, ... }: {
      system.stateVersion = "26.05";
      services.immich.enable = true;
      services.nextcloud = {
        enable = true;
        package = pkgs.nextcloud35;
        hostName = "files.lab.test";
        config.dbtype = "pgsql";
        database.createLocally = true;
        config.adminpassFile = "/run/credentials/bootstrap";
      };
      services.tailscale.enable = true;
    }) ];
  };
  inherit (sys.config.services) immich nextcloud tailscale;
in {
  photos = {
    inherit (immich) host mediaLocation port openFirewall user;
    inherit (immich.package) version;
    ml = immich.machine-learning.port;
  };
  files = {
    inherit (nextcloud) home datadir https configureRedis;
    inherit (nextcloud.package) version;
  };
  network = {
    inherit (tailscale) port openFirewall authKeyFile useRoutingFeatures;
    inherit (tailscale.package) version;
  };
}
