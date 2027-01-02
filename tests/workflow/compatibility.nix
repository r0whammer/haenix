# Evaluate only the private libraries that Chromium just reviewed. Collect
# declared paths separately from merged values (defaults can mask omissions).
root:
let
  library = import (root + "/haenix.nix");
  layered = import (root + "/../layers/haenix.nix");
  inherit (builtins.getFlake (toString ../..)) inputs;
  inherit (inputs.nixpkgs) lib;
  pkgs = inputs.nixpkgs.legacyPackages.x86_64-linux;
  integration = "${inputs.home-manager}/nixos";
  evaluate = module: extra:
    (lib.nixosSystem {
      system = "x86_64-linux";
      modules = [ module extra ];
    }).config;
  a = evaluate library.machines.atlas integration;
  mobile = evaluate (import (root + "/../mobile.nix")).configurations.Mobile {};
  # This machine explicitly detached its only home. It must work without HM.
  o = evaluate library.machines."server.home.arpa" {};
  home = a.home-manager.users.alice;
  b = evaluate library.configurations.Backup integration;
  linked = b.home-manager.users.dev;
  independent = b.home-manager.users.copy;
  has = user: package: builtins.elem package (map lib.getName user.home.packages);
  override = evaluate library.machines.atlas { imports = [ integration ]; time.timeZone = "Asia/Tokyo"; };

  # Record the integration point once, then inventory each managed home
  # against the separate Home Manager catalog. Session variables are one option.
  paths = system: prefix: attrs:
    lib.concatMap (key:
      let
        value = attrs.${key};
        named = prefix == [ "services" "caddy" "virtualHosts" ] || prefix == [ "users" "users" ];
        path = prefix ++ [ (if named then "<name>" else key) ];
      in
      if path == [ "home-manager" "users" ] then
        [ [ system path ] ] ++ lib.concatMap (paths "home" []) (builtins.attrValues value)
      else if path != [ "home" "sessionVariables" ] && builtins.isAttrs value && !(lib.isDerivation value) && !(value ? _type)
      then paths system path value
      else [ [ system path ] ]
    ) (builtins.attrNames attrs);
  emitted = lib.concatMap (module:
    lib.concatMap (part: paths "nixos" [] (if builtins.isFunction part then part { inherit lib pkgs; } else part))
      module.imports
  ) (builtins.attrValues library.configurations ++ builtins.attrValues library.machines ++ [ layered.machines.studio ]);
  ledger = builtins.fromJSON (builtins.readFile ../../docs/compatibility/paths.json);
  current = builtins.filter (row: builtins.elem (builtins.elemAt row 2)
    [ "choice" "module" "fixed" "editable" ]) ledger;
  expected = map (row: lib.take 2 row) current;
  keys = entries: lib.sort builtins.lessThan (map builtins.toJSON entries);
in
{
  covered = keys (lib.unique emitted) == keys expected;
  mobileZone = mobile.time.timeZone;
  mobileUser = mobile.users.users.alice.isNormalUser;
  mobilePrinting = mobile.services.printing.enable;
  exports = builtins.attrNames library.machines;
  plain = a.users.users.bob.isNormalUser && !(a.home-manager.users ? bob);
  name = a.users.users.alice.description;
  groups = a.users.users.alice.extraGroups;
  shell = lib.getName a.users.users.alice.shell;
  localShell = lib.getName o.users.users.alice.shell;
  localAdmin = builtins.elem "wheel" o.users.users.alice.extraGroups;
  localFirewall = o.services.jellyfin.openFirewall;
  localPlain = o.users.users.alice.isNormalUser && !(o.users.users ? guest);
  state = home.home.stateVersion;
  programs = builtins.filter (p: home.programs.${p}.enable) [ "git" "neovim" "direnv" "bash" "zsh" ];
  editor = home.home.sessionVariables.EDITOR;
  hasHtop = has home "htop";
  sharedHomes = has home "jq" && has linked "jq" && linked.programs.neovim.enable
    && linked.home.sessionVariables.EDITOR == "nano"
    && has independent "htop" && !(has independent "jq") && independent.home.sessionVariables.EDITOR == "vim"
    && b.users.users.dev.shell.outPath == pkgs.bashInteractive.outPath
    && !(builtins.elem "wheel" b.users.users.dev.extraGroups)
    && !(builtins.elem "audio" b.users.users.copy.extraGroups);
  reusablePerson = b.users.users.alice.description == "Alice Müller"
    && !(builtins.elem "wheel" b.users.users.alice.extraGroups)
    && !(builtins.elem "audio" b.users.users.alice.extraGroups)
    && b.home-manager.users.alice.home.sessionVariables.EDITOR == "nvim";
  composed = has linked "ripgrep" && has linked "tree" && has home "tree"
    && !(has independent "tree") && !(has home "ripgrep")
    && builtins.length (builtins.filter (p: lib.getName p == "htop") linked.home.packages) == 1;
  scopedPackages = builtins.elem "hello" (map lib.getName b.environment.systemPackages)
    && !(builtins.elem "hello" (map lib.getName a.environment.systemPackages))
    && builtins.elem "btop" (map lib.getName o.environment.systemPackages)
    && !(builtins.elem "btop" (map lib.getName a.environment.systemPackages))
    && builtins.elem pkgs.python3Packages.pip.outPath (map (p: p.outPath) linked.home.packages);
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
