# 0003 — A machine hub with guided changes and optional Nix inspection

The host and authorization boundaries below still apply. The
[configuration editor](../composition.md) supersedes the machine-first
navigation proposal. M2 is still underway.

## Current editor

A folder holds configurations that can be edited before assignment. Machines
have one assignment at a time. The map shows fleet, composition and service
detail using the same draft as the editor. It describes proposed settings.
Only external evaluation and observation can establish runtime behavior.

Keep settings at the narrowest scope the user selected. A machine can
override an individual service field. Its replacement for a named account
is a complete snapshot including the role, groups and optional profile.
This allows disabling Home Manager for a single machine without mixing
settings from two homes. Later configuration edits to that account,
including privilege changes, do not propagate until inheritance is restored.
Surface overrides during review. Use a plain NixOS login by default.

## Original decision

Use [one workspace in two hosts](../graphical.md). GTK embeds WebKit on the desktop. WSL opens the registered Windows browser to use the familiar window and pointer. Isolated Chromium remains available for automation, separate profiles and Ubuntu desktops. Both hosts use the same HTML, CSS, host bindings, Blood/Wasm controls and authenticated native Blood server. This replaces the separate Zenity menu so new editor features reach both hosts together. The tradeoff is a web engine and loopback listener for desktop sessions. Keep authorization in the native core.

The ordinary Windows browser cannot receive a key through a Playwright binding. Use a temporary file in the current user's local application data to send it once via `postMessage` to the exact tab and server origin. Delete the file on authenticated connection, on timeout or at normal shutdown. The host accepts a fixed set of authenticated lifecycle and theme notifications. Never embed the credential in a URL, cookie or persistent browser storage. As with manual sign-in, use a trusted local profile.

Use the [hybrid wireframes](../wireframes/README.md) as the starting point for the desktop web interface. Keep the machine, project and draft in view. Guide setup and deployment in steps. Let users open a read-only Nix inspector beside the current setting and close it without losing their place.

## Why

The design review compared [three layouts](../wireframes/alternatives.html) for people learning Nix and for experienced users maintaining handwritten modules. The machine hub makes routine edits easy to reach. The guided layout explains when a change affects files or a running system. The split workspace shows which definition wins but takes space away from forms.

The selected design combines these strengths in one workspace. The tradeoff is that users must discover **View Nix**, and the form and source must stay synchronized. Revisit the layout during M5 if keyboard users lose their place, people miss a handwritten override, or people mistake a file write for activation.

This choice leaves the [native and Wasm boundary](0001-foundation.md), [input and ownership rules](0002-managed-input.md) and [operation policy](../architecture.md#proposed-operation-policy) in force.
