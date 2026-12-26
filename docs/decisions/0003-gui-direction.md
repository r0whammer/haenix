# 0003 — A machine hub with guided changes and optional Nix inspection

Preferred design direction for M5. M2 is still underway.

## Decision

Support [two graphical clients](../graphical.md). Native Blood calls the project API directly and uses GTK dialogs through Zenity. Browser controls use Blood/Wasm with an authenticated local Blood server. Keep authorization in the native core and use the same project plans across clients. The initial desktop client covers inspection and preview. Editing parity remains open.

Use the [hybrid wireframes](../wireframes/README.md) as the starting point for the desktop web interface. Keep the machine, project and draft in view. Guide setup and deployment in steps. Let users open a read-only Nix inspector beside the current setting and close it without losing their place.

## Why

The design review compared [three layouts](../wireframes/alternatives.html) for people learning Nix and for experienced users maintaining handwritten modules. The machine hub makes routine edits easy to reach. The guided layout explains when a change affects files or a running system. The split workspace shows which definition wins but takes space away from forms.

The selected design combines these strengths in one workspace. The tradeoff is that users must discover **View Nix**, and the form and source must stay synchronized. Revisit the layout during M5 if keyboard users lose their place, people miss a handwritten override, or people mistake a file write for activation.

This choice leaves the [native and Wasm boundary](0001-foundation.md), [input and ownership rules](0002-managed-input.md) and [operation policy](../architecture.md#proposed-operation-policy) in force.
