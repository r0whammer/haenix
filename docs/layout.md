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

Opening a machine or returning to Overview puts keyboard focus on the machine
name. The outline follows the heading as it wraps. The overview uses tighter
spacing in short windows. Its three configuration shortcuts share a row when
the panel has at least 660 CSS pixels of content width. The editor moves
controls below their labels when its own content width drops to 720 pixels or
less, including when View Nix takes up part of the window. Smaller windows
and long reviews scroll vertically.

Choosing System, Services or People & homes brings that group to the top
of the settings form. Focus moves to the selected control, scrolling only
as far as needed to show it. Other settings and draft values stay available.

## Automated checks

The Playwright driver uses the locked Chromium headless shell. Each layout
pass covers 15 widths from 320 to 1920 CSS pixels in both color schemes,
including both sides of the rail and inspector transitions. It checks document,
machine heading and control bounds, route text rectangles
and navigation collapse. Visible labels and ARIA name and description
references must each resolve to a unique target. At 320, 390, 1280 and
1920 it checks control names in Chromium's
accessibility tree. The hub also runs at 200% pinch zoom through Chromium's
page scale control. Pinch zoom preserves the layout viewport.
The keyboard checks switch from the system theme to light and dark, change
the operating system preference, then return to the system theme.

The driver checks visible keyboard focus in Chromium's forced-colors mode
and Tab and Shift+Tab on the machine field. It enters an invalid name and then a 63-character
name, selects local HTTPS, checks the trust gate and saves. It opens the
inspector, checks Tab and Escape, edits the time zone and opens a replacement
diff. It stops before accepting the edit. Intercepted responses hold a read
open and report a stale review. The browser goes offline for the last read.
The deployment navigation check uses the untrusted session, substitutes a
failed validation response and visits switch and recovery with no target.

The browser CI job runs the layout driver before the clean-clone journey.
It checks that Chromium exposes the rejection, loading, stale review,
validation failure and offline messages as text under a polite status region.
This checks accessibility tree semantics. Confirm spoken output separately
with a screen reader. CI suppresses session diagnostics, so run the layout
driver locally to isolate a failing stage.
It checks the current navigation marker, scrolls to recovery, checks rail
visibility and uses Escape to return to Recovery and then Deployment.
The checks use keyboard input for actions. Only the private session key is
assigned directly to avoid logging it.

Run `nix develop -c bash tests/web.sh` to resize an open Atlas workspace
through desktop, landscape and narrow portrait sizes. The test checks the
whole focus outline, the overview at desktop sizes and the scroll position
when opening View Nix and switching between Overview and People & homes.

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
selection, deployment navigation, Escape and the 14-width matrix on
Ubuntu x86-64. The browser and transport checks also passed. On a private
X11 display, the Atlas heading and outline stayed visible as the same
GTK/WebKit window resized from 1280×850 down to 320×320 and back to 1280×720.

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
