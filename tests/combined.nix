# A narrow projection that forces the service, firewall and home options together.
machine:
let
  inherit (machine) config;
  homes = config.home-manager.users;
  users = config.users.users;
  inherit (config.services) jellyfin caddy;
  inherit (config.networking) firewall;
  hasHtop = profile: builtins.any (p: machine.pkgs.lib.getName p == "htop") profile.home.packages;
in
assert config.networking.hostName == "atlas";
assert jellyfin.enable && !jellyfin.openFirewall && jellyfin.dataDir == "/var/lib/jellyfin";
assert caddy.enable && !caddy.openFirewall;
assert builtins.elem "auto_https disable_redirects" (machine.pkgs.lib.splitString "\n" caddy.globalConfig);
assert builtins.attrNames caddy.virtualHosts == [ "media.home.arpa" ];
assert caddy.virtualHosts."media.home.arpa".extraConfig == ''
  tls internal
  reverse_proxy 127.0.0.1:8096
'';
assert builtins.elem "jellyfin.service" config.systemd.services.caddy.after;
assert builtins.elem "jellyfin.service" config.systemd.services.caddy.wants;
assert firewall.enable && firewall.allowedTCPPorts == [ 443 ] && firewall.allowedUDPPorts == [];
assert users.mira.isNormalUser && users.owen.isNormalUser;
assert users.mira.shell == machine.pkgs.bash && users.owen.shell == machine.pkgs.bash;
assert config.security.sudo.enable && config.security.sudo.wheelNeedsPassword;
assert builtins.elem "wheel" users.mira.extraGroups;
assert !(builtins.elem "wheel" users.owen.extraGroups);
assert homes.mira.programs.git.enable && homes.owen.programs.git.enable;
assert homes.mira.programs.direnv.enable && !homes.owen.programs.direnv.enable;
assert hasHtop homes.owen && !(hasHtop homes.mira);
assert config.time.timeZone == "Europe/London";
config.system.build.toplevel.drvPath
