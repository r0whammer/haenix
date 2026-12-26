module: system:
let
  cfg = (system.extendModules { modules = [ module ]; }).config;
  inherit (cfg.services) caddy jellyfin;
in
{
  enabled = jellyfin.enable;
  storage = jellyfin.dataDir;
  firewall = cfg.networking.firewall.enable;
  tcp = cfg.networking.firewall.allowedTCPPorts;
  udp = cfg.networking.firewall.allowedUDPPorts;
  proxy = caddy.enable;
  hosts = builtins.attrNames caddy.virtualHosts;
  config = caddy.virtualHosts."media.home.arpa".extraConfig or "";
  ordered = builtins.elem "jellyfin.service" (cfg.systemd.services.caddy.after or []);
}
