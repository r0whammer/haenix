# The caller supplies only an in-memory generated library and packaged pins.
# Both builds refer to the same isolated node, never a real hardware target.
{ pins, module, previous }:
let
  inherit (pins.nodes) nixpkgs home-manager;
  packages = builtins.fetchTree nixpkgs.locked;
  homes = builtins.fetchTree home-manager.locked;
  pkgs = import packages { system = "x86_64-linux"; config = {}; overlays = []; };
  inherit (pkgs) lib;
  checkUnits = c:
    lib.optional c.services.openssh.enable "sshd.service"
    ++ lib.optional c.services.caddy.enable "caddy.service"
    ++ lib.optional c.services.jellyfin.enable "jellyfin.service"
    ++ lib.optional c.services.syncthing.enable "syncthing.service"
    ++ lib.optional c.virtualisation.docker.enable "docker.socket";
  test = imported: pkgs.testers.runNixOSTest {
    name = "haenix-draft";
    requiredFeatures.kvm = false;
    globalTimeout = 600;
    nodes.preview = {
      imports = [ imported (homes + "/nixos") ];
      system.stateVersion = "26.05";
      virtualisation = {
        memorySize = 2048;
        cores = 2;
        useNixStoreImage = true;
        writableStore = true;
        vlans = [];
        qemu.networkingOptions = lib.mkForce [ "-nic none" ];
      };
    };
    testScript = { nodes, ... }: ''
      preview.start()
      preview.wait_for_unit("multi-user.target")
      ${lib.concatMapStringsSep "\n" (u: "preview.wait_for_unit(\"${u}\")") (checkUnits nodes.preview)}
    '';
  };
  rehearsal = test module;
  c = rehearsal.config.nodes.preview;
  paths = node: builtins.attrNames node.environment.etc;
  before = if previous == null then { success = false; }
    else builtins.tryEval (let names = paths (test previous).config.nodes.preview;
      in builtins.deepSeq names names);
  after = paths c;
  additions = if before.success then lib.subtractLists before.value after else [];
  removals = if before.success then lib.subtractLists after before.value else [];
  sample = items: map (item: builtins.substring 0 80 item) (lib.take 8 items);
in
{
  system = c.system.build.toplevel;
  boot = rehearsal;
  report = {
    drv = c.system.build.toplevel.drvPath;
    units = checkUnits c;
    packages = builtins.length c.environment.systemPackages;
    compared = before.success;
    etc = builtins.length after;
    added = builtins.length additions;
    removed = builtins.length removals;
    newFiles = sample additions;
    oldFiles = sample removals;
    mounts = sample (builtins.attrNames c.fileSystems);
    tcp = lib.take 32 c.networking.firewall.allowedTCPPorts;
    udp = lib.take 32 c.networking.firewall.allowedUDPPorts;
    firewall = c.networking.firewall.enable;
  };
}
