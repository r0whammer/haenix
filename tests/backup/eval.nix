{ root }:
let
  pkgs = (builtins.getFlake root).inputs.nixpkgs.legacyPackages.x86_64-linux;
  policy = import ../../modules/backup;
in pkgs.runCommand "backup-lab-tools" {} ''
  mkdir "$out"
  echo ${pkgs.lib.makeBinPath [ pkgs.postgresql_17 pkgs.forgejo pkgs.vaultwarden-postgresql pkgs.git pkgs.curl ]} >"$out/path"
  cp ${pkgs.writeText "forgejo.json" (builtins.toJSON policy.forgejo)} "$out/forgejo.json"
  cp ${pkgs.writeText "vaultwarden.json" (builtins.toJSON policy.vaultwarden)} "$out/vaultwarden.json"
''
