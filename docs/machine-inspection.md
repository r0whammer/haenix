# Inspect a machine

In the native app, choose **Add machine**, enter a hostname or IP address,
and optionally assign a configuration. Choose **Set up SSH** to open the
connection form. You can also select a machine in the sidebar or in
**Assignments** at any time. Registration, assignment, editing, review and
save work offline.

**Connect** makes one read-only SSH request to the selected Linux machine.
**Refresh** repeats it. Each check closes its connection. There is no polling
or reconnect on launch. **Disconnect** marks the last reading stale while
keeping the sign-in options. **Forget SSH settings** clears the options and
readings. Removing the machine or closing the folder also clears them.
Nothing from a check goes into the library, Git, undo history or Nix.

## Open a Mosh terminal

Select a machine and choose **Mosh**, or choose **Set up Mosh** when
adding a machine. Enter the SSH user, check the SSH port and choose a
sign-in method. **Automatic** lets the terminal's OpenSSH client choose.
You can open a terminal without taking a snapshot or assigning a configuration.

**Open Mosh terminal** launches a separate interactive shell. Enter
credentials in the terminal and check it for the sign-in result. Commands
there run with your remote account's permissions, even if the Haenix
folder is read-only. Exit the remote shell when finished. Closing the
folder or disconnecting the SSH snapshot does not close the terminal.

- **Windows** uses Mintty with MSYS2 or Cygwin. In an existing MSYS2
  terminal, install the [Mosh package](https://packages.msys2.org/packages/mosh)
  with `pacman -S --needed mosh`. In Cygwin, choose Mosh in the installer.
  Haenix checks `C:\msys64\usr\bin` and `C:\cygwin64\bin` on the Windows
  system drive. For another installation, set `HAENIX_MOSH_BIN` to its
  absolute bin directory before starting Haenix. Use a trusted installation
  containing Mintty, Perl, OpenSSH, the Mosh script and mosh-client.
  The terminal uses that installation's home directory, identities and
  known_hosts. These can differ from Windows OpenSSH. No WSL is required.
- **Linux** uses the pinned Mosh and OpenSSH clients with Foot on Wayland
  or xterm on X11.
- **Show command** prepares a POSIX shell command without making a
  connection. Use it in a terminal where Mosh is installed. Browser
  launchers offer only this option.

[Mosh](https://mosh.org/) signs in over SSH and starts `mosh-server` on the
machine. Verify its SSH host key independently and add it to the terminal
environment's known_hosts first. The host needs a UTF-8 locale and
`mosh-server` on the remote login path. Allow direct UDP traffic to the
host. Leave the UDP field blank for the default range of 60000–61000 or
choose a port such as `60005` or a range such as `60001:60010`. The SSH port
is separate. The [Mosh client](https://manpages.debian.org/stable/mosh/mosh.1.en.html)
needs a direct route for UDP. Haenix omits SSH jump hosts and warns when
your inspection uses one. It never changes the remote firewall or installs
server software.

Mosh starts with the last inspection's sign-in choices when available.
Edits in the two tabs are independent. Mosh never changes the SSH status,
resource history, assignment or saved Nix. Haenix can confirm that the
terminal program started. Only the terminal knows whether login succeeded.

## Before connecting

Use a trusted desktop and a machine you have permission to inspect. Confirm
the server's host key independently and configure it in OpenSSH known_hosts
for the exact address and port. Unknown or changed target keys block the
check. Haenix never accepts a new key for you. The SSH access module in a
configuration describes the desired NixOS service. Adding it does not give
Haenix access to the machine.

On Windows the worker uses Windows OpenSSH Client. The locked Linux launcher
provides OpenSSH. Haenix uses explicit options and skips client config files,
so use a resolvable address. An optional jump address uses OpenSSH ProxyJump
with its own default user, port, host verification and identities. Establish
trust for the jump host separately. No agent forwarding is requested.

| Method | What you supply |
| --- | --- |
| SSH agent | A running agent with a suitable identity loaded |
| Private key | A filename in your local `~/.ssh` directory |
| Password | The login name, then the password in a separate SSH prompt |
| OpenSSH certificate | The user certificate filename and matching key filename |
| YubiKey / FIDO2 | An OpenSSH security key handle file and a compatible local client and device |
| Keyboard-interactive / MFA | Answers to the server's keyboard-interactive challenges in separate prompts |

Use only filenames in the key fields. For interactive methods, configure
`SSH_ASKPASS` with an absolute path to a trusted graphical helper before
launch. Windows also looks for Git for Windows' askpass helper in Program
Files. Linux checks common system helper paths. Without a helper the app
disables password and keyboard-interactive and runs SSH in batch mode.
Encrypted keys and devices requiring a PIN may need a helper or an unlocked
agent. Support depends on the installed client, helper, device and SSH
server. Never paste a password, PIN or key into Haenix.

The default port is 22, the connect timeout is 10 seconds and the keepalive
interval is 30 seconds. A zero interval disables keepalives. SSH gets one
password prompt attempt. The whole inspection has a separate time limit
that allows for prompts. See the [OpenSSH client](https://man.openbsd.org/ssh.1)
and [client settings](https://man.openbsd.org/ssh_config.5).

## Reading a snapshot

- **Overview** separates reachability, authentication and check duration.
  Red labels distinguish missing access, rejected authentication and host
  key failures. Offline means SSH could not reach the address. Pending is
  blue. Successful checks are green, or amber at 2.5 seconds or more. The
  time includes sign-in and sampling, so a slow prompt affects the result.
- CPU, memory and root filesystem usage show the last 12 successful checks.
  A warning appears at 85% CPU, 90% memory or 90% root filesystem usage.
  A failed refresh keeps the previous timestamp and marks the readings stale.
- **Processes** shows up to 64 readable processes from a bounded scan of
  768 candidates, ordered initially by CPU then resident memory. Search or
  sort them and expand a row for details. CPU is a fraction of total machine
  capacity over roughly 250 ms. User IDs are numeric. The sampler reads
  short kernel names and omits command lines and environments. Visibility
  depends on the remote account and the system's process isolation.
- **Services** shows up to 128 loaded systemd service units. Filter by name
  or state. Running means systemd reported an active, running service.
  Stopped means inactive and dead. Failed comes from systemd's failed state.
  Other states, including a completed one-shot unit, appear as unknown.
  A missing row leaves the state unknown too. A running service can still
  fail a health check.
- **Network** shows up to 64 distinct local TCP listeners and unconnected
  UDP sockets. Filter by local address, protocol or port. A wildcard such
  as `*`, `0.0.0.0` or `::` describes the local binding. Reachability also
  depends on routing, firewall rules and the client's network. Inspection
  makes no connection to these ports and cannot identify which service
  owns a socket.
- **Hardware** shows the kernel, architecture, logical CPUs, memory, uptime,
  firmware evidence and root filesystem. These facts are insufficient to
  generate bootable disk and hardware settings. Hardware module import,
  filesystem simulation, VM previews and deployment remain future work.

**Services** and **Network** use the same SSH check and timestamp as **Processes**. The
[optional readers](../src/telemetry_observations.blood) use `systemctl` and
`ss` independently. Each examines at most 512 candidate lines and reports
a partial sample when it reaches a limit or skips unsupported names or
bindings. A missing or failed utility leaves that reading unknown. An empty
successful result means the account saw no matching entries. The reader
omits unit descriptions, peer addresses and socket owner details.

The remote account needs a POSIX-compatible shell, Linux procfs, awk, uname,
fractional sleep, GNU df and head. The [fixed probe](../src/telemetry.blood)
runs without sudo, installation or writes. The [worker](../src/inspection.blood)
accepts bounded data and exposes only parsed fields and fixed diagnostics.
The parser accepts older snapshots without service or listener records.
New snapshots require both sections and reject malformed or duplicate
entries. [Unit checks](../src/telemetry_observations_tests.blood) use
synthetic command output. The [browser workflow](../tests/workflow/observations.mjs)
uses a private SSH stand-in, so tests need no remote credentials.
[D12](compatibility/matrix.md) tracks this read-only workflow.
