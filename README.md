# Haenix

Haenix is an early-stage project for creating, understanding, and deploying NixOS and Home Manager configurations. The goal is to let people manage machines without having to learn Nix first, while keeping every configuration readable and usable with standard Nix tools.

## First milestone

Generate a small homelab configuration, explain the changes, and verify it with Nix. Start with Caddy, a self-hosted service, and two users with different programs and permissions. Keep handwritten modules separate from generated files.

## Design

- Use [Anomaly's Blood](https://github.com/anomalyco/blood) for a shared core, starting with the CLI and MCP. Explore Blood compiled to WebAssembly for the web interface, with minimal browser glue.
- Learn from [Clan](https://github.com/clan-lol/clan-core) and selectively reuse suitable components with attribution. Keep Haenix independent of Clan at runtime.
- Produce portable, version-controlled Nix projects with pinned inputs. Keep secrets out of generated source and the Nix store.
- Let people inspect the generated Nix, review a deployment plan, and choose when to apply it.

This repository currently contains the project brief. No executable is available yet.
