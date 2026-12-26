{ lib, pkgs, ... }:
{
  home-manager.useGlobalPkgs = true;
  home-manager.sharedModules = [
    {
      home.stateVersion = "26.05";
      home.sessionVariables.PAGER = lib.mkDefault "less";
    }
  ];

  users.users."alice" = {
    isNormalUser = true;
    extraGroups = [ "wheel" ];
    shell = pkgs.zsh;
  };
  home-manager.users."alice" = {
    programs.zsh.enable = true;
    programs.direnv.enable = true;
    programs.git.enable = true;
    programs.neovim.enable = true;
  };

  users.users."bob" = {
    isNormalUser = true;
    extraGroups = [ ];
    shell = pkgs.bash;
  };
  home-manager.users."bob" = {
    programs.bash.enable = true;
    home.packages = [ pkgs.htop ];
  };

  programs.zsh.enable = true;
}
