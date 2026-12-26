{ pkgs, candidate, permitFile, executable }:
let
  inherit (pkgs) lib;
  permit = builtins.fromJSON (builtins.readFile permitFile);
  inherit (permit) remote;
  output = permit.build.output;
  route = if remote then "ssh" else "local";
  runner = {
    virtualisation.additionalPaths = [ candidate ];
    environment.etc."haenix-permit".source = builtins.path { path = permitFile; name = "permit"; };
    environment.etc."haenix-guest".source = builtins.path { path = executable; name = "guest"; };
    environment.etc."haenix-lab-step".source = pkgs.writeShellScript "lab-step" ''
      output=${lib.escapeShellArg output}
      route=${route}
      ${builtins.readFile ./step.sh}
    '';
  };
in
assert output == builtins.unsafeDiscardStringContext (toString candidate);
pkgs.testers.runNixOSTest {
  name = "haenix-activation-${route}";
  requiredFeatures.kvm = false;
  includeTestScriptReferences = false;
  nodeDefaults = {
    system.stateVersion = "25.11";
    boot.kernelParams = [ "rd.udev.children_max=4" "udev.children_max=4" ];
    systemd.settings.Manager.DefaultDeviceTimeoutSec = lib.mkForce 900;
    virtualisation = {
      memorySize = 2048;
      useNixStoreImage = true;
      writableStore = true;
      diskSize = 4096;
    };
    nix.settings.experimental-features = [ "nix-command" ];
  };
  nodes = {
    lab = {
      imports = lib.optional (!remote) runner;
      services.openssh.enable = true;
      virtualisation.diskImage = "./lab.qcow2";
    };
  } // lib.optionalAttrs remote { controller = runner; };
  testScript = ''
    import datetime
    import subprocess

    image = lab.state_dir / "empty.raw"
    with image.open("xb") as disk:
        disk.truncate(4096 * 1024 * 1024)
    subprocess.run(["${pkgs.e2fsprogs}/bin/mkfs.ext4", "-U", "8e201a23-47d6-4a7b-a0b0-761c9bf4c496", "-L", "nixos", str(image)], check=True)
    subprocess.run(["${pkgs.qemu_kvm}/bin/qemu-img", "convert", "-f", "raw", "-O", "qcow2", str(image), str(lab.state_dir / "lab.qcow2")], check=True)
    start_all()
    # connect() has a five-minute deadline. Wait for the test console first
    # so emulated boots can take longer without hiding a failed unit.
    boot_timeout = datetime.timedelta(minutes=25)
    lab.wait_for_console_text("connecting to host", timeout=boot_timeout)
    lab.wait_for_unit("multi-user.target")
    profile = "/nix/var/nix/profiles/system"
    lab.succeed(f"nix-env -p {profile} --set $(readlink -f /run/current-system)")
    actor = ${if remote then "controller" else "lab"}
    ${lib.optionalString remote ''
      controller.wait_for_console_text("connecting to host", timeout=boot_timeout)
      controller.wait_for_unit("multi-user.target")
      lab.wait_for_unit("sshd.service")
      controller.succeed("mkdir -m700 -p /root/.ssh; ssh-keygen -q -t ed25519 -N \"\" -f /root/.ssh/id_ed25519; cp /root/.ssh/id_ed25519.pub /tmp/shared/client.pub")
      lab.succeed("mkdir -m700 -p /root/.ssh; cp /tmp/shared/client.pub /root/.ssh/authorized_keys; cp /etc/ssh/ssh_host_ed25519_key.pub /tmp/shared/server.pub")
      controller.succeed("echo 192.168.1.2 $(cat /tmp/shared/server.pub) > /root/.ssh/known_hosts")
      lab.fail("nix-store -qR ${output}")
    ''}
    before = lab.succeed(f"readlink {profile}")
    lab.succeed("hostname wrong")
    mismatch = actor.fail("/etc/haenix-guest")
    assert "identity-failed" in mismatch, mismatch
    print(mismatch)
    lab.succeed("hostname lab")
    failed = actor.fail("/etc/haenix-guest transfer")
    assert "transfer-failed" in failed, failed
    print(failed)
    assert before == lab.succeed(f"readlink {profile}")
    interrupted = actor.fail("/etc/haenix-guest interrupt")
    assert "profile-ok generation=" in interrupted and "switch-unknown" in interrupted, interrupted
    print(interrupted)
    assert before != lab.succeed(f"readlink {profile}")
    lab.fail("test -e /etc/haenix-generation")
    status, switched = actor.execute("/etc/haenix-guest")
    print(switched)
    if status != 0:
        print("switch exit", lab.execute("grep -Ex '[0-9]{1,3}' /run/haenix-switch-status")[1])
        print("failed units", lab.execute("systemctl --failed --no-legend --plain | cut -d' ' -f1 | grep -Ex '[a-zA-Z0-9@_.-]+[.](service|mount|socket)'")[1])
    assert status == 0 and "switch-ok" in switched, switched
    lab.succeed("test $(readlink -f /run/current-system) = ${output} && grep -qx approved /etc/haenix-generation")
  '';
}
