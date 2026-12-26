#!/usr/bin/env bash
set -euo pipefail
# Keep Nix from archiving the enclosing Git checkout on a WSL mount.
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
cp "$(dirname "$0")/fixtures/homes/"{flake.nix,flake.lock,generated.nix,local.nix} "$tmp/"
cd "$tmp"
nix flake archive --no-update-lock-file --json . >/dev/null
nix eval --offline --no-update-lock-file --json .#nixosConfigurations.homes --apply '
  system:
  let
    c = system.config;
    inherit (c.users.users) alice bob;
    a = c.home-manager.users.alice;
    b = c.home-manager.users.bob;
    has = profile: name: builtins.any (pkg: system.pkgs.lib.getName pkg == name) profile.home.packages;
  in
  assert c.home-manager.useGlobalPkgs;
  assert alice.isNormalUser && bob.isNormalUser;
  assert builtins.elem "wheel" alice.extraGroups && !(builtins.elem "wheel" bob.extraGroups);
  assert c.security.sudo.enable && c.security.sudo.wheelNeedsPassword;
  assert alice.shell == system.pkgs.zsh && bob.shell == system.pkgs.bash;
  assert a.programs.zsh.enable && b.programs.bash.enable;
  assert a.programs.git.enable && a.programs.direnv.enable && a.programs.neovim.enable;
  assert !b.programs.git.enable && !b.programs.direnv.enable && !b.programs.neovim.enable;
  assert has b "htop" && !(has a "htop");
  assert a.home.sessionVariables.PAGER == "less" && b.home.sessionVariables.PAGER == "cat";
  assert alice.openssh.authorizedKeys.keys == [] && bob.openssh.authorizedKeys.keys == [];
  system.config.system.build.toplevel.drvPath'
