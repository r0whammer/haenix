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
- **Hardware** shows the kernel, architecture, logical CPUs, memory, uptime,
  firmware evidence and root filesystem. These facts are insufficient to
  generate bootable disk and hardware settings. Hardware module import,
  filesystem simulation, VM previews and deployment remain future work.

The remote account needs a POSIX-compatible shell, Linux procfs, awk, uname,
fractional sleep, GNU df and head. The [fixed probe](../src/telemetry.blood)
runs without sudo, installation or writes. The [worker](../src/inspection.blood)
accepts bounded data and exposes only parsed fields and fixed diagnostics.
The browser workflow uses a private SSH stand-in, so tests need no remote
credentials. [D12](compatibility/matrix.md) tracks this read-only workflow.
