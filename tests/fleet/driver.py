# NixOS test-driver adapter. Only the Blood controller chooses the next host.
import json
import os
import select
import subprocess
from datetime import timedelta
from pathlib import Path
from shlex import quote

lab = Path(os.environ["FLEET_LAB"])
observed = lab / "observed.json"


def probe(machine, name, app, domain, path):
    if machine.process is None and not machine.booted:
        return dict(name=name, revision="", healthy=False)
    assert machine.process is not None and machine.process.poll() is None
    machine.succeed(f"test $(cat /proc/sys/kernel/hostname) = {name}")
    revision = machine.succeed("cat /etc/fleet-revision").strip()
    assert revision
    machine.wait_until_succeeds(
        f"systemctl is-active --quiet {app}.service && "
        "curl --silent --fail --max-time 30 --noproxy '*' "
        "--cacert $(find /var/lib/caddy -name root.crt -print -quit) "
        f"--resolve {domain}:443:127.0.0.1 https://{domain}/{path} >/dev/null",
        timeout=timedelta(minutes=20),
    )
    sql = "select count(*) from pg_tables where schemaname='public'"
    query = f"psql -XAt -d {app} -c {quote(sql)}"
    assert int(machine.succeed(f"su -s /bin/sh postgres -c {quote(query)}")) > 0
    return dict(name=name, revision=revision, healthy=True)


def sample():
    samples = [
        probe(code, "code", "forgejo", "git.code.test", "api/v1/version"),
        probe(safe, "safe", "vaultwarden", "vault.safe.test", "alive"),
    ]
    observed.write_text(json.dumps(samples))


def controller():
    return subprocess.Popen(
        ["./controller", "rollout"], cwd=lab, text=True,
        stdin=subprocess.PIPE, stdout=subprocess.PIPE,
    )


def expect(worker, command):
    assert select.select([worker.stdout], [], [], 30)[0]
    assert worker.stdout.readline() == command + "\n"
    print(command, flush=True)


def boot(machine):
    machine.start()
    if machine.shell is None or not select.select([machine.shell], [], [], 1500)[0]:
        raise RuntimeError("guest shell unavailable")


boot_id = "cat /proc/sys/kernel/random/boot_id"
identity = boot_id + " && systemctl show -p InvocationID --value forgejo"
sample()
with controller() as first:
    expect(first, "start code")
    boot(code)
    sample()
    original = code.succeed(identity)
    assert len(original.split()) == 2
    first.kill()
    assert first.wait(timeout=10) == -9

observed.unlink()
sample()
with controller() as resumed:
    expect(resumed, "start safe")
    boot(safe)
    sample()
    assert code.succeed(identity) == original
    assert code.succeed(boot_id) != safe.succeed(boot_id)
    resumed.stdin.write("\n")
    resumed.stdin.flush()
    expect(resumed, "complete")
    assert resumed.wait(timeout=10) == 0
