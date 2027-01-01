# Composition editor layout

Run `nix develop -c bash tests/layout.sh` from a Linux checkout on Ubuntu x86-64.
The locked Chromium driver opens a disposable empty folder, renames the first
configuration by keyboard, adds Caddy and Jellyfin and checks **Editor**,
**Map** and **Assignments** at widths from 360 to 1280 CSS pixels. It tabs
through the review controls and leaves without saving. The test checks
document overflow and that the canvas cards stay inside the viewport.

## Historical machine interface checks

The following results describe the retired machine editor at earlier revisions.
Its screen names and reproduction steps no longer apply to the app.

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
