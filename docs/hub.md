# Machine hub

> The machine editor described here has been retired. For the current app,
> see [Compose a configuration](composition.md). The [machine API](transport.md)
> remains available to separate clients. UI examples below refer to the previous interface.

Connect to the [local workspace](web.md) and select a machine. Use **System**
to load its saved settings. With [trusted evaluation](editor-evaluation.md)
enabled, return to **Overview** to see whether the saved time zone matches
the generated default. **View Nix** shows the effective value. Only a verified
winning local definition earns the `local.nix` override label, even when the
two values are equal. The hub never infers provenance from a file path.

The summary covers the saved time zone only. A draft, a proposed route and
the running machine can all differ. The hub reuses the editor's initial
`haenix-settings` projection per machine without starting another evaluation.
It drops saved summaries on save, invalidation, loss of trust or disconnect.
Refresh reads the server snapshot. Restart to pick up external changes.

## Appearance

Choose **Light**, **Dark** or **System** from **Theme** in the header.
System is the default and follows the color scheme reported by the host.
The dark palette follows [r0whammer.dev](https://r0whammer.dev/) with
pale green text on black, fine rules and corner marks around the preview.
Light uses dark green on white. Both use the first available local
monospace font and the host's own pointer. No font or artwork is fetched
from the site. Keyboard focus has a visible outline, and the active
navigation button has a vertical bar.

The desktop and browser launchers share the preference in
`$XDG_CONFIG_HOME/haenix/theme` (normally `~/.config/haenix/theme`).
The current window changes immediately. Other windows pick up the saved
choice on their next launch. A browser opened manually with `scripts/web.sh`
uses a window-only preference. Theme changes leave project files untouched.

## Deployment navigation

On desktop the rail stays within reach as you scroll through long file reviews.

Use **Deployment** in the rail, then Tab to reach project file review,
validation, switch review, history or recovery when available. Enter moves
focus to a panel. While on Overview, Escape returns from a deployment panel
to its link, then to the rail. Escape also closes the file review and
restores focus to the button that opened it.

The main button follows the selected machine. An unsaved draft always goes
back to review. An observed switch or verification leads to operation history.
Pending project files or manual flake work need review before the hub can
suggest a new switch. With a clean plan, a validation result leads back to
validation, and a successful build can lead to switch review. A recovery
request for the selected machine moves focus to its recovery panel.

These links only move focus. They never start a build, retry a command,
approve a switch or roll back a system. Each panel checks its own authority
and snapshot. Only operation observations supply the active generation.

Run `nix develop -c bash tests/web.sh` to exercise the Blood navigation and
override rules and the Chromium workspace checks.
