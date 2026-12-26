{ pkgs, previous, candidate }:
let
  inherit (pkgs) lib;
  old = toString previous;
  next = toString candidate;
in
assert old != next;
(pkgs.testers.runNixOSTest {
  name = "haenix-gui-recovery";
  globalTimeout = 3600;
  nodes.lab = {
    system.stateVersion = "25.11";
    boot.kernelParams = [ "rd.udev.children_max=4" "udev.children_max=4" ];
    systemd.settings.Manager.DefaultDeviceTimeoutSec = lib.mkForce 900;
    virtualisation = {
      memorySize = 2048;
      diskImage = "./lab.qcow2";
      useNixStoreImage = true;
      writableStore = true;
      additionalPaths = [ previous candidate ];
      vlans = [ ];
      qemu.networkingOptions = lib.mkForce [ "-nic none" ];
    };
  };
  testScript = ''
    import datetime
    import json
    import os
    import pathlib
    import subprocess
    import time

    # Only a newly created regular file in the private driver state directory.
    image = lab.state_dir / "empty.raw"
    with image.open("xb") as disk:
        disk.truncate(4096 * 1024 * 1024)
    subprocess.run(["${pkgs.e2fsprogs}/bin/mkfs.ext4", "-U", "8e201a23-47d6-4a7b-a0b0-761c9bf4c496", "-L", "nixos", str(image)], check=True)
    subprocess.run(["${pkgs.qemu_kvm}/bin/qemu-img", "convert", "-f", "raw", "-O", "qcow2", str(image), str(lab.state_dir / "lab.qcow2")], check=True)
    lab.start()
    lab.wait_for_console_text("connecting to host", timeout=datetime.timedelta(minutes=25))
    lab.wait_for_unit("multi-user.target")

    def run(command):
        return lab.succeed(command).strip()

    def identify():
        run('test "$(hostname)" = lab && test "$(uname -m)" = x86_64 && test "$(findmnt -no FSTYPE /)" = ext4 && test "$(findmnt -no UUID /)" = 8e201a23-47d6-4a7b-a0b0-761c9bf4c496')

    profile = "/nix/var/nix/profiles/system"
    identify()
    run(f"nix-env -p {profile} --set ${old} && ${old}/bin/switch-to-configuration test")
    lab.wait_for_unit("probe.service")
    run("grep -qx previous /etc/haenix-generation")
    io = pathlib.Path(os.environ["GUI_LAB"]) / "io"
    (io / "ready").touch()
    phase = 0
    for n in range(1, 512):
        request = io / f"{n}.request"
        deadline = time.monotonic() + 900
        while not request.exists() or not request.read_text().endswith("\n"):
            if time.monotonic() > deadline:
                raise RuntimeError("no browser worker request")
            time.sleep(0.05)
        action = request.read_text().strip()
        identify()
        if action == "transfer" and phase == 0:
            run("nix-store -qR ${next} >/dev/null")
            phase = 1
        elif action == "switch" and phase == 1:
            run(f"test $(readlink {profile}) = system-1-link && test $(readlink -f /run/current-system) = ${old}")
            run(f"nix-env -p {profile} --set ${next} && ${next}/bin/switch-to-configuration switch")
            run("grep -qx candidate /etc/haenix-generation && echo preserved > /var/lib/gui-marker")
            lab.wait_for_unit("probe.service")
            phase = 2
        elif action == "fault" and phase == 2:
            run("systemctl stop probe.service")
            phase = 3
        elif action == "rollback" and phase == 3:
            run(f"test $(readlink {profile}) = system-2-link && test $(readlink -f /run/current-system) = ${next} && test $(readlink -f {profile}-1-link) = ${old}")
            run(f"nix-env -p {profile} --switch-generation 1 && ${old}/bin/switch-to-configuration switch")
            lab.wait_for_unit("probe.service")
            run("grep -qx previous /etc/haenix-generation && grep -qx preserved /var/lib/gui-marker")
            phase = 4
        elif action != "probe":
            raise RuntimeError("refused guest operation")
        identify()
        active = run("systemctl show -p ActiveState --value probe.service")
        assert active in ("active", "inactive")
        live = dict(target=run("hostname"), service="probe.service", active=active == "active",
                    profile=dict(link=run(f"readlink {profile}"), system=run(f"readlink -f {profile}")),
                    running=run("readlink -f /run/current-system"))
        available = [i for i in (1, 2) if lab.execute(f"test -d {profile}-{i}-link")[0] == 0]
        tmp = io / "response"
        tmp.write_text(json.dumps(dict(live=live, available=available, output="${next}")))
        tmp.rename(io / f"{n}.reply")
        if phase == 4:
            break
    assert phase == 4
  '';
}).driver
