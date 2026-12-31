# Evaluate only the private library that Chromium just reviewed. Collect
# declared paths separately from merged values (defaults can mask omissions).
root:
let
  library = import (root + "/haenix.nix");
  pkgs = (builtins.getFlake (toString ../..)).inputs.nixpkgs;
  inherit (pkgs) lib;
  evaluate = module: extra:
    (lib.nixosSystem {
      system = "x86_64-linux";
      modules = [ module extra ];
    }).config;
  a = evaluate library.machines.atlas {};
  b = evaluate library.configurations.Backup {};
  override = evaluate library.machines.atlas { time.timeZone = "Asia/Tokyo"; };

  # Preserve actual path segments. Only the dynamic virtual host key is abstracted.
  paths = prefix: attrs:
    lib.concatMap (key:
      let
        value = attrs.${key};
        path = prefix ++ [ (if prefix == [ "services" "caddy" "virtualHosts" ] then "<name>" else key) ];
      in
      if builtins.isAttrs value && !(value ? _type)
      then paths path value
      else [ [ "nixos" path ] ]
    ) (builtins.attrNames attrs);
  emitted = lib.concatMap (module:
    lib.concatMap (part: paths [] (if builtins.isFunction part then part { inherit lib; } else part))
      module.imports
  ) (builtins.attrValues library.configurations);
  ledger = builtins.fromJSON (builtins.readFile ../../docs/compatibility/paths.json);
  current = builtins.filter (row: builtins.elem (builtins.elemAt row 2)
    [ "choice" "module" "fixed" "editable" ]) ledger;
  expected = map (row: lib.take 2 row) current;
  keys = entries: lib.sort builtins.lessThan (map builtins.toJSON entries);
in
{
  covered = keys (lib.unique emitted) == keys expected;
  exports = builtins.attrNames library.machines;
  zone = a.time.timeZone;
  inherited = b.time.timeZone;
  overridden = override.time.timeZone;
  git = a.programs.git.enable;
  backupGit = b.programs.git.enable;
  inherit (a.services.openssh) ports;
  password = a.services.openssh.settings.PasswordAuthentication;
  sshFirewall = a.services.openssh.openFirewall;
  media = a.services.jellyfin.enable;
  folder = a.services.jellyfin.dataDir;
  mediaFirewall = a.services.jellyfin.openFirewall;
  sync = a.services.syncthing.enable;
  syncFirewall = a.services.syncthing.openDefaultPorts;
  caddy = a.services.caddy.enable;
  webFirewall = a.services.caddy.openFirewall;
  global = a.services.caddy.globalConfig;
  proxy = a.services.caddy.virtualHosts."tv.home.arpa".extraConfig;
  staticReply = b.services.caddy.virtualHosts."media.home.arpa".extraConfig;
  docker = a.virtualisation.docker.enable;
  podman = b.virtualisation.podman.enable;
  optimise = a.nix.settings.auto-optimise-store;
  backupOptimise = b.nix.settings.auto-optimise-store;
}
