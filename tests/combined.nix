# A narrow projection that forces the service, firewall and home options together.
machine:
let
  inherit (machine) config;
  homes = config.home-manager.users;
  users = config.users.users;
  ports = config.networking.firewall.allowedTCPPorts;
in
assert config.networking.hostName == "atlas";
assert config.services.jellyfin.enable;
assert config.services.caddy.enable;
assert builtins.elem 443 ports;
assert !(builtins.elem 8096 ports);
assert builtins.elem "wheel" users.mira.extraGroups;
assert !(builtins.elem "wheel" users.owen.extraGroups);
assert homes.mira.programs.git.enable && homes.owen.programs.git.enable;
assert homes.mira.programs.direnv.enable && !homes.owen.programs.direnv.enable;
assert config.time.timeZone == "Europe/London";
config.system.build.toplevel.drvPath
