# Workspace setup

Choose **Create workspace** or **Import existing flake** from the [welcome screen](graphical.md#start-with-a-workspace). For the manual web launcher, use a disposable directory on Ubuntu. Start with a preview from the repository root.

```bash
project=$(mktemp -d)
nix develop -c bash scripts/web.sh "$project" 0 --allow-plan
```

Connect with the [private session key](web.md). An empty machine list opens
the guide. For an existing project select **Workspace setup** in the hub.
The terminal selects one canonical directory for this session. Restart with
another directory to change the selection. Only start a writable session
in a trusted, stable directory you control. To enable saving, stop the preview
and start a new session with the same project.

```bash
nix develop -c bash scripts/web.sh "$project" 0 --allow-plan --allow-write
```

## Read the project

The guide uses [static metadata](project-opening.md). It never evaluates Nix,
executes Git, changes an index or activates a system.

- **New workspace** is available for an empty directory, optionally with Git
  metadata. Creation includes a pinned Nixpkgs flake.
- **Adopt existing flake** adds one evaluation machine
  beside a standalone flake. Haenix cannot infer arbitrary inputs, outputs,
  hardware or compatibility settings from Nix expressions. Review them yourself.
  Keep the existing lock, flake, local modules and manual imports. Check the
  suggested generated and local module imports against the intended
  `nixosSystem` and its pins. Never import synthetic hardware into a live target.
- **Open machine** selects an existing machine in the hub. Existing machines retain their settings. This guide does not
  add machines to existing Haenix projects.
- A conflicting directory or pending recovery blocks initial setup. A collision
  at a generated path blocks adoption, even with identical contents.

## Review an evaluation machine

Choose a lowercase machine name, up to 63 characters, starting with a letter.
Digits and internal hyphens are allowed. The only supported target is
`x86_64-linux` with `evaluation-tmpfs`. The UTC default can be overridden locally.
The new-machine state version defaults to 26.05. This controls compatibility
defaults, independently of the Nixpkgs pin. For adoption select the existing
version. The guide also supports 25.11, 25.05, 24.11 and 24.05. Stop if the
original version is unknown or unavailable.

Choose no services or [Jellyfin with optional Caddy](services.md). Local
choices add no firewall rules. LAN choices open TCP 8096 for HTTP or 443
for proxied HTTPS on all interfaces. Caddy requires DNS for `media.home.arpa`
and client trust in its internal CA. Configure accounts separately.

**Back** retains fields. **Pause** returns to the hub and **Resume setup**
restores the form in this tab. Cancel, disconnect or reload discards the
draft. None of these actions writes a project. Once you submit **Save workspace**,
disconnecting cannot undo it. If the connection fails, inspect the directory
and check for [interrupted writes](decisions/0003-project-writes.md) before retrying.

## Approval and verification

The authenticated `POST /api/setup` takes one `X-Haenix-Setup` header.
`{"inspect":true}` reads the project kind, ownership reason and machine names.
A strict draft with an empty approval requests a file list and digest.
The browser resends the draft with trust and the reviewed digest on save.
The server checks write scope and recomputes the native initial plan, including
guards for existing user files. Trust here authorizes initial file creation
only. No evaluation authority is granted. A writable session key can submit
these requests directly, so protect it like write access to the selected root.

Run `nix develop -c blood test -k setup` for disposable tests of creation,
cancellation, authorization, stale review, adoption, conflicts and reopening.
