{ pkgs, module }:
(pkgs.testers.runNixOSTest {
  name = "haenix-editor-services";
  globalTimeout = 2400;
  nodes.lab = {
    imports = [ module ];
    boot.kernelParams = [ "rd.udev.children_max=4" "udev.children_max=4" ];
    systemd.settings.Manager.DefaultDeviceTimeoutSec = pkgs.lib.mkForce 900;
    # Jellyfin checks for 2 GiB free on the guest's tmpfs at startup.
    virtualisation = { vlans = [ ]; diskImage = null; memorySize = 6144; cores = 2; };
  };
  testScript = ''
    import select

    lab.start()
    if lab.shell is None or not select.select([lab.shell], [], [], 1500)[0]:
        raise RuntimeError("guest shell unavailable")
    lab.wait_for_unit("caddy.service")
    lab.wait_for_unit("jellyfin.service")
    lab.wait_until_succeeds("curl -fsS http://127.0.0.1:8096/health | grep Healthy", timeout=1500)
    lab.succeed("ss -lnt | grep ':443 ' && ss -lnt | grep ':8096 '")
    lab.succeed("ip netns add client; ip link add srv type veth peer name peer netns client; "
                "ip addr add 192.0.2.1/30 dev srv; ip link set srv up; "
                "ip -n client addr add 192.0.2.2/30 dev peer; ip -n client link set peer up")
    client = "ip netns exec client curl --connect-timeout 20 -fsS "
    lab.wait_until_succeeds(client + "--cacert $(find /var/lib/caddy -name root.crt | head -1) "
                            "--resolve media.home.arpa:443:192.0.2.1 https://media.home.arpa/health | grep Healthy")
    lab.fail(client + "http://192.0.2.1:8096/health")
  '';
}).driver
