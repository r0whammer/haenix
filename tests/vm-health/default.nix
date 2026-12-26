{ pkgs }:
(pkgs.testers.runNixOSTest {
  name = "haenix-health";
  globalTimeout = 1200;
  nodes.lab = { lib, ... }: {
    nix.enable = true;
    virtualisation = {
      vlans = [ ];
      diskImage = null;
      writableStore = true;
      memorySize = 2048;
    };
    systemd.services.probe = {
      wantedBy = [ "multi-user.target" ];
      serviceConfig = {
        Type = "oneshot";
        RemainAfterExit = true;
        ExecStart = "${pkgs.coreutils}/bin/true";
      };
    };
    specialisation.unhealthy.configuration = {
      systemd.services.probe.serviceConfig.RemainAfterExit = lib.mkForce false;
    };
  };
  # The NixOS test driver only transports guest observations and commands.
  testScript = ''
    import json
    import os
    import select
    import subprocess

    profile = "/nix/var/nix/profiles/system"

    def read(command):
        return lab.succeed(command).strip()

    def observe():
        state = read("systemctl show -p ActiveState --value probe.service")
        if state not in ("active", "inactive"):
            raise RuntimeError("unexpected probe state")
        return dict(target=read("hostname"), service="probe.service",
                    profile=dict(link=read(f"readlink {profile}"),
                                 system=read(f"readlink -f {profile}")),
                    running=read("readlink -f /run/current-system"),
                    active=state == "active")

    def check(phase, succeeded=False):
        evidence = dict(change=change, attempted=attempted, succeeded=succeeded,
                        after=observe(), marker=read("cat /var/lib/health-marker"))
        subprocess.run([os.environ["HEALTH_CHECKER"], phase, json.dumps(evidence)],
                       check=True, timeout=15)
        print("Blood verified", phase)

    # Delay the driver's five-minute shell deadline on slow emulated boots.
    lab.start()
    if lab.shell is None or not select.select([lab.shell], [], [], 840)[0]:
        raise RuntimeError("guest shell unavailable")
    lab.wait_for_unit("multi-user.target")
    lab.wait_for_unit("probe.service")
    read(f"nix-env -p {profile} --set $(readlink -f /run/current-system)")
    before = observe()
    prior = int(before["profile"]["link"].split("-")[-2])
    candidate = read("readlink -f /run/current-system/specialisation/unhealthy")
    read(f"nix-env -p {profile} --set {candidate}")
    change = dict(before=before, candidate=dict(link=read(f"readlink {profile}"), system=candidate))
    read(f"{profile}/bin/switch-to-configuration test")
    read("echo candidate-write > /var/lib/health-marker")
    attempted = observe()
    check("assess")

    # Inject a missing generation. Stop and verify the failed attempt.
    status, _ = lab.execute(f"nix-env -p {profile} --switch-generation 999999")
    check("failure", status == 0)

    # Simulate an operator authorizing recovery to the recorded generation.
    check("assess")
    status, _ = lab.execute(f"test $(readlink -f {profile}-{prior}-link) = {before['running']} && "
                            f"nix-env -p {profile} --switch-generation {prior} && "
                            f"{profile}/bin/switch-to-configuration test")
    check("recovered", status == 0)
  '';
}).driver
