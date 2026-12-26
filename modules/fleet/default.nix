member:
{ lib, pkgs, ... }:
let
  inherit (member) name forgejo vaultwarden postgresql;
  proxy = port: {
    extraConfig = ''
      tls internal
      reverse_proxy 127.0.0.1:${toString port}
    '';
  };
in {
  networking.hostName = name;
  assertions = [{
    assertion = (forgejo || vaultwarden) -> postgresql;
    message = "Fleet applications require local PostgreSQL.";
  }];
  services.postgresql = {
    enable = postgresql;
    package = pkgs.postgresql_17;
    enableTCPIP = false;
    dataDir = "/var/lib/postgresql/17";
  };
  services.forgejo = lib.mkIf forgejo {
    enable = true;
    stateDir = "/var/lib/forgejo";
    database = { type = "postgres"; createDatabase = true; };
    settings = {
      server = {
        HTTP_ADDR = "127.0.0.1";
        HTTP_PORT = 3000;
        DOMAIN = "git.${name}.test";
        ROOT_URL = "https://git.${name}.test/";
        DISABLE_SSH = true;
      };
      service.DISABLE_REGISTRATION = true;
    };
  };
  services.vaultwarden = lib.mkIf vaultwarden {
    enable = true;
    dbBackend = "postgresql";
    configurePostgres = true;
    config = {
      DOMAIN = "https://vault.${name}.test";
      ROCKET_ADDRESS = "127.0.0.1";
      ROCKET_PORT = 8222;
      SIGNUPS_ALLOWED = false;
    };
  };
  services.caddy = lib.mkIf (forgejo || vaultwarden) {
    enable = true;
    globalConfig = "skip_install_trust";
    virtualHosts = lib.optionalAttrs forgejo {
      "git.${name}.test" = proxy 3000;
    } // lib.optionalAttrs vaultwarden {
      "vault.${name}.test" = proxy 8222;
    };
  };
  networking.firewall.allowedTCPPorts = lib.optionals (forgejo || vaultwarden) [ 443 ];
}
