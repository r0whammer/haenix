{ root, plan }:
let
  nixpkgs = (builtins.getFlake root).inputs.nixpkgs;
  pkgs = nixpkgs.legacyPackages.x86_64-linux;
  members = (builtins.fromJSON (builtins.readFile plan)).members;
  evaluate = member:
    (nixpkgs.lib.nixosSystem {
      system = "x86_64-linux";
      modules = [
        (import ../../modules/fleet member)
        { system.stateVersion = "25.11"; boot.isContainer = true; }
      ];
    }).config;
  code = evaluate (builtins.elemAt members 0);
  safe = evaluate (builtins.elemAt members 1);
  db = cfg: user:
    let p = cfg.services.postgresql; in
    assert p.enable && !p.enableTCPIP && p.dataDir == "/var/lib/postgresql/17";
    assert builtins.elem user p.ensureDatabases;
    assert builtins.any (u: u.name == user && u.ensureDBOwnership) p.ensureUsers;
    assert cfg.networking.firewall.allowedTCPPorts == [ 443 ];
    assert cfg.services.caddy.enable && pkgs.lib.hasInfix "skip_install_trust" cfg.services.caddy.globalConfig;
    assert builtins.all (a: a.assertion) cfg.assertions;
    true;
  git = code.services.forgejo;
  vault = safe.services.vaultwarden;
  route = cfg: domain: cfg.services.caddy.virtualHosts.${domain}.extraConfig;
in
assert builtins.length members == 2;
assert db code "forgejo" && db safe "vaultwarden";
assert git.enable && !code.services.vaultwarden.enable;
assert vault.enable && !safe.services.forgejo.enable;
assert git.stateDir == "/var/lib/forgejo" && git.database.type == "postgres";
assert git.settings.server.ROOT_URL == "https://git.code.test/";
assert git.settings.server.HTTP_ADDR == "127.0.0.1" && git.settings.server.HTTP_PORT == 3000;
assert safe.systemd.services.vaultwarden.serviceConfig.StateDirectory == "vaultwarden";
assert vault.dbBackend == "postgresql" && vault.config.DATABASE_URL == "postgresql:///vaultwarden?host=/run/postgresql";
assert vault.config.DOMAIN == "https://vault.safe.test";
assert vault.config.ROCKET_ADDRESS == "127.0.0.1" && vault.config.ROCKET_PORT == 8222;
pkgs.runCommand "fleet-lab-tools" { } ''
  mkdir -p "$out"
  echo ${pkgs.lib.makeBinPath [
    git.package pkgs.vaultwarden-postgresql code.services.postgresql.package
    code.services.caddy.package pkgs.curl pkgs.git
  ]} >"$out/path"
  cp ${pkgs.writeText "code-route" (route code "git.code.test")} "$out/code"
  cp ${pkgs.writeText "safe-route" (route safe "vault.safe.test")} "$out/safe"
''
