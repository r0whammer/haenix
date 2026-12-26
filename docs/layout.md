# Hybrid workspace acceptance

Run `nix develop -c bash tests/layout.sh` in an Ubuntu x86-64 checkout after
other Blood builds finish. It builds the browser bundle and starts the loopback
server with plan and write access to a fresh temporary directory. Only setup
writes there. The script removes the directory at exit. No trusted evaluation,
activation permission, target or external browser service is required.

The [fixed screens](wireframes/hybrid.html) and [interactive reference](wireframes/hybrid-interactive.html)
open offline. Compare the order and grouping of the route, workflow, editor and
inspector. The application shows only information supplied by its session.
At 1120 CSS pixels and below, or with the inspector open, navigation uses
icons with accessible names. At 680 and below navigation sits above the desk.
The inspector moves above the desk at 1040 and below. Route buttons use the
space available inside the feature panel. Icons move above labels at 660
pixels of route width, then the route stacks at 500. Subtitles stay on a
separate line in every arrangement. On screens wider than 680 and at least
320 pixels high, the rail buttons stay visible during long reviews.

## Automated checks

The Playwright driver uses the locked Chromium headless shell. Each layout
pass covers 320, 390, 900, 960, 1000, 1099, 1100 and 1280 CSS pixels in both
color schemes. It checks document and control bounds, route text rectangles
and navigation collapse. At 390 and 1280 it checks control names in Chromium's
accessibility tree. The hub also runs at 200% pinch zoom through Chromium's
page scale control. Pinch zoom preserves the layout viewport.
The keyboard checks switch from the system theme to light and dark, change
the operating system preference, then return to the system theme.

The driver tabs through setup, enters an invalid name and then a 63-character
name, selects local HTTPS, checks the trust gate and saves. It opens the
inspector, checks Tab and Escape, edits the time zone and opens a replacement
diff. It stops before accepting the edit. Intercepted responses hold a read
open and report a stale review. The browser goes offline for the last read.
The deployment navigation check uses the untrusted session, substitutes a
failed validation response and visits switch and recovery with no target.
It checks the current navigation marker, scrolls to recovery, checks rail
visibility and uses Escape to return to Recovery and then Deployment.
The checks use keyboard input for actions. Only the private session key is
assigned directly to avoid logging it.

## Manual reproduction

1. Open the offline references alongside the workspace. For an isolated session
   run `root=$(mktemp -d)` and
   `nix develop -c bash scripts/web.sh "$root" 0 --allow-plan --allow-write`.
   Follow the [session guide](web.md). Keep the session file private.
2. Repeat the keyboard sequence above with the browser's own zoom at 100% and
   200%. Check both themes and widths on either side of the rail and inspector
   transitions. Confirm that focus remains visible when the page scrolls.
   Compare the domain, HTTPS port and upstream port to the reference. Check that
   each subtitle is below its label and long paths stay inside their panel.
3. With a screen reader, check the input labels, current navigation item,
   inspector expansion, disabled save, status updates and failure messages.
   Verify that focus returns to View Nix on Escape and to Review files on
   cancellation. Check the rail marker and selected-source underline without
   relying on hue.
4. Tab from Deployment to Validation, Switch review and Recovery. Verify each
   panel heading and the reason for any unavailable action. No switch or
   rollback should be offered by this session. Stop the server with Ctrl+C.
   Keep any captures outside the checkout and exclude the session key.

## Results

The expanded Chromium 159.0.8154.6 checks passed with keyboard theme
selection, deployment navigation, Escape and the eight-width matrix on
Ubuntu x86-64. The browser and transport checks also passed.

Ubuntu x86-64, locked Chromium 159.0.8154.6. The standalone bundle passed
the layout, keyboard, accessibility tree, stale review and offline checks.
The same driver passed against the integrated bundle at `d0dad58` with these
styles, including the failed validation, denied switch and empty recovery
checks. Bundles without deployment navigation report that omission. This
revision presents file diffs as disclosures. Tabbed review remains untested.
Manual inspection of temporary hub captures in both themes showed three
stacked cards at 390 and one connected row at 960. The domain, Caddy and
Jellyfin each had a distinct subtitle below the name. The four workflow
steps occupied two rows at 390 and one at 960.
Manual browser zoom, spoken output, live switch and rollback remain unverified.
