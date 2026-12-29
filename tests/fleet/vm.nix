{ root, plan }:
let
  pkgs = (builtins.getFlake root).inputs.nixpkgs.legacyPackages.x86_64-linux;
  approved = builtins.fromJSON (builtins.readFile plan);
  guest = member: {
    imports = [ (import ../../modules/fleet member) ];
    environment.etc."fleet-revision".text = approved.revision;
    networking.useDHCP = false;
    # PostgreSQL overrides the manager timeout, including for first-run initdb.
    systemd.services.postgresql.serviceConfig.TimeoutSec = pkgs.lib.mkForce 1200;
    boot.kernelParams = [ "rd.udev.children_max=4" "udev.children_max=4" ];
    systemd.settings.Manager = {
      DefaultDeviceTimeoutSec = pkgs.lib.mkForce 900;
      DefaultTimeoutStartSec = pkgs.lib.mkForce 900;
    };
    virtualisation = {
      vlans = [ ];
      qemu.networkingOptions = pkgs.lib.mkForce [ "-nic none" ];
      diskImage = null;
      memorySize = 3072;
      cores = 2;
    };
  };
in
assert map (m: m.name) approved.members == [ "code" "safe" ];
(pkgs.testers.runNixOSTest {
  name = "haenix-fleet";
  globalTimeout = 5400;
  nodes = builtins.listToAttrs (map (m: { inherit (m) name; value = guest m; }) approved.members);
  testScript = builtins.readFile ./driver.py;
}).driver
