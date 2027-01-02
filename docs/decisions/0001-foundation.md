# 0001 — Native Blood first, with an independent Wasm probe

Accepted for M1. Revisit before adding a network listener or distributing binaries.

The native CLI needs argument handling and a reliable way to call Nix. Blood provides both in its standard library. Keep one package until a second consumer needs shared code. Use explicit service requirements and capability limits. Widen them only alongside tests. Keep Nix responsible for evaluation and builds.

Use the checksum-pinned upstream Linux compiler in a locked Nix shell on x86-64 Ubuntu. Preserve its exact bytes because compiler changes invalidate the bundled standard library. This trades generic NixOS host support for a working WSL bootstrap. A future native NixOS development shell must prove a compatible loader or rebuild compiler and store together.

A freestanding Wasm function tests code generation and host interop separately. Sharing pure functions is a candidate for M5. DOM access, memory ownership across calls, accessibility and browser deployment still require experiments.

Clan supplies design evidence. Keep the runtime independent. Require a narrow compatibility test and a license review before importing any converter code. See the [extraction matrix](../research/clan.md).

No HTTP dependency or daemon yet. The upstream network stack has an explicit security warning. Prove structured local operations and authorization first, then evaluate transport choices with an independent security review.

## Android development build

The [Android editor](../android.md) compiles the shared composition code and
screen descriptions into a native ARM64 library. The Android activity draws
SDK controls and passes events, the pinned catalogs and the saved Nix module
through JNI. Blood supplies a fresh in-memory filesystem per request. Its
revision, review, ownership and save checks run before the host persists a
result. Only the canonical module is durable. Undo history and approvals
last for one editor session. The system file picker handles import and export.
The APK contains no WebView or JavaScript.

Offline builds request no permissions. The optional Wi-Fi build can contact
the development PC on demand. Only the PC runs a temporary delivery service,
with pinned HTTPS for in-app updates and an HTTP download link for trusted
networks. The offline test copy uses a separate local key and package.
All variants require a trusted checkout. Public distribution, untrusted PR
previews and release signing remain outside this decision.
