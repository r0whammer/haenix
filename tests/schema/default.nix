let
  fixture = builtins.getFlake ("path:" + toString ../fixtures/homes);
  inherit (fixture.inputs) nixpkgs home-manager;
  inherit (nixpkgs) lib;
  system = "x86_64-linux";

  # Identical edge cases in both evaluators alongside real SSH declarations.
  probe = { lib, ... }: {
    options.probe = with lib; {
      mode = mkOption { type = types.nullOr (types.enum [ "auto" "manual" ]); };
      nested = mkOption {
        type = types.submodule {
          options.enabled = mkEnableOption "probe";
          freeformType = types.attrsOf types.str;
        };
      };
      callback = mkOption { type = types.functionTo types.str; };
      derived = mkOption { type = types.bool; readOnly = true; default = false; };
    };
  };
  os = nixpkgs.lib.nixosSystem { inherit system; modules = [ probe ]; };
  home = home-manager.lib.homeManagerConfiguration {
    pkgs = nixpkgs.legacyPackages.${system};
    modules = [ probe {
      home = { username = "demo"; homeDirectory = "/home/demo"; stateVersion = "26.05"; };
    } ];
  };
  samples = {
    nixos = os.options.probe // { inherit (os.options.services.openssh) enable ports; };
    home = home.options.probe // { inherit (home.options.programs.ssh) enable includes; };
  };
  project = import ./project.nix { inherit lib; };
  port = number: (os.extendModules {
    modules = [ { services.openssh.ports = [ number ]; } ];
  }).config.services.openssh.ports;
in {
  inherit lib samples port;
  projection = builtins.mapAttrs (_: project) samples;
}
