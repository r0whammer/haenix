# What Haenix can take from Clan

Reviewed [Clan 7f370d1](https://github.com/clan-lol/clan-core/tree/7f370d1e986525a9d9e6ebf3c02a5e26a85fe65b) and [the last tree before removal](https://github.com/clan-lol/clan-core/tree/ba4a3e968bc39c22b2560d5f1ce078d345def328/pkgs/clan-app). This is a source review. No Clan code, configuration or runtime is included. Paths below are relative to the first tree unless marked historical. Python paths start at [clan_lib](https://github.com/clan-lol/clan-core/tree/7f370d1e986525a9d9e6ebf3c02a5e26a85fe65b/pkgs/clan-cli/clan_lib).

## Extraction decisions

| Area and source | Decision and reason | First verification |
| --- | --- | --- |
| [Inventory](https://github.com/clan-lol/clan-core/blob/7f370d1e986525a9d9e6ebf3c02a5e26a85fe65b/lib/inventory/default.nix), modules/inventoryClass/{inventory,role}.nix | Reimplement name and tag resolution in Blood. Clan appends explicit names and tag matches and warns for empty matches. Deduplicate, sort and reject unmatched selectors before changes. Keep machine identity separate from network address. | Overlapping tags select a machine once. A typo cannot silently shrink the rollout. |
| lib/inventory/distributed-service, lib/exports, clanServices/{hello-world,wireguard} | Adapt instance → role → member mapping. Keep an explicit graph for dependencies and exported endpoints. Discard Clan-specific module arguments and inventory evaluation. Prefer upstream NixOS services. | A client resolves exactly one provider or reports ambiguity. Cycles report their path. |
| [lib/jsonschema](https://github.com/clan-lol/clan-core/tree/7f370d1e986525a9d9e6ebf3c02a5e26a85fe65b/lib/jsonschema) | Candidate for selective Nix reuse in M2. Evaluate default.nix, flattenOneOf.nix and test.nix together in isolation before importing anything. Keep the converter in Nix where option types exist. Avoid copying Clan's flake wiring or generated options.json. | Compare a pinned option fixture with Nix evaluation and count unsupported types separately. |
| templates/{clan,machine,disk}, machines/hardware.py | Adapt small template families and separate facter.json from handwritten hardware-configuration.nix. Reimplement template writes with ownership checks. Hardware results need review for device identifiers and sensitive metadata. | Import a fixture twice without overwriting local edits. |
| machines/{install,nixos_anywhere}.py, templates/disk | Reuse upstream [disko](https://github.com/nix-community/disko) and [nixos-anywhere](https://github.com/nix-community/nixos-anywhere) as optional future tools. Discard implicit disk selection. Provisioning can destroy data and needs independent authorization. | Disposable VM only. A changed disk identity invalidates approval. |
| machines/{build,update,generations}.py, ssh | Reimplement orchestration around Nix and OpenSSH. Source upload to a builder and closure copy to a target can involve different hosts and credentials. Start with a local builder. Avoid agent forwarding by default. | Fail each transfer independently. Never activate a partial copy. |
| vars/{graph,generator,generate,upload}.py, vars/{public_modules,secret_modules} | Adapt dependency ordering, explicit rotation and separate public and private outputs. Reject generators that return plaintext to the planner. Evaluate [sops-nix](https://github.com/Mic92/sops-nix) for target-side materialization. Keep even encrypted payloads outside generated projects under the proposed policy. | A fixture marker never reaches diffs, logs, evaluation inputs or store outputs. |
| backups/{create,list,restore}.py, clanServices/{borgbackup,localbackup} | Adapt provider operations and per-service data declarations. Use native backup modules. A successful generation switch says nothing about database recoverability. | Restore a snapshot and check application data in a VM. |
| network/{direct,tor,zerotier}, clanServices/{wireguard,sshd,users,admin} | Start with explicit SSH endpoints and native users, groups and authorized keys. Defer overlay routing and automatic discovery. Keep machine administration separate from per-user Home Manager profiles. | Two accounts have distinct groups and packages. Flag loss of the last admin path. |
| api/{__init__,serde,type_to_jsonschema,tasks}.py, jsonrpc/__init__.py | Adapt the typed method registry, structured failures and task IDs in Blood. Python signatures drive API schemas. The jsonrpc module inspected here provides a JSON encoder for objects and dataclasses. It does not establish a complete JSON-RPC transport. Do not expose a reflective dispatcher to agents. | CLI and MCP fixtures reach the same handler and authorization decision. |
| lib/clanTest, checks, pkgs/clan-cli/clan_lib/{fixtures,tests}, vars/graph_test.py | Adapt layered tests, with Blood units, golden output, Nix evaluation and isolated NixOS VMs. Discard dependence on Clan's Python fixtures and full CI matrix. | Run the smallest relevant layer locally and reserve destructive tests for ephemeral disks. |

## Option discovery experiment for M2

### Measured in M0

I evaluated the upstream converter in a separate checkout with the Nixpkgs revision in Haenix's flake.lock. The following expression reproduces the probe with `lib` from that input and `clanLib` from importing the reviewed Clan lib directory with that same lib.

```nix
{ lib, clanLib }:
clanLib.jsonschema.fromModule {
  typePrefix = "Demo";
  output = false;
  readOnly = { input = false; output = false; };
} {
  options = {
    enable = lib.mkEnableOption "demo";
    port = lib.mkOption { type = lib.types.port; default = 443; };
    mode = lib.mkOption {
      type = lib.types.nullOr (lib.types.enum [ "a" "b" ]);
      default = null;
    };
  };
}
```

The draft 2020-12 result had a boolean with default false and a nullable enum using oneOf and a reference. The port schema contained only integer type and default 443. It had no bounds. Evaluating `map lib.types.port.check [ 443 65535 65536 ]` returned `[ true true false ]`. Keep 65536 as a regression case. A schema-only validator could accept a value that Nix rejects.

The converter directly uses clanLib.toUpperFirst and clanLib.concatMapListToAttrs. Its flattenOneOf helper uses clanLib.replaceElemAt. Isolate those three helpers with tests for naming, duplicate keys and replacement order before considering an extraction. No full-tree conversion was attempted.

### Next experiments

The converter distinguishes input and output requiredness, suppresses non-JSON defaults and defaultText as literal values, deals with freeform submodules through additionalProperties and flattens alternatives including null. Read-only handling depends on context. A schema cannot represent arbitrary Nix functions, lazy computation, assertions or every merge rule.

1. Evaluate only a selected option subtree from each locked NixOS and Home Manager module set. Start with boolean, enum, list, nullable, attribute set, nested submodule, function and read-only examples. Keep API request schemas separate.
2. Record path, type, description, declarations, safe literal default, default explanation, writable status and unsupported reason. Resolve effective values separately on an allowlist. Never serialize the entire evaluated configuration.
3. Compare the candidate converter against these fixtures. If extraction pulls in Clan-specific types or forces unrelated evaluation, implement a narrower projection. Preserve unknown expressions as source. Test edits through Nix, including an assertion failure and a handwritten override.

## Historical app

[Removal 30d8ef9](https://github.com/clan-lol/clan-core/commit/30d8ef93986522f65e35bf6d0918d6ca4781059c) removed the app in a reduction effort. [PR 7702](https://git.clan.lol/clan/clan-core/pulls/7702) explicitly retained API layers for external consumers and left relocation open. The [discussion API](https://git.clan.lol/api/v1/repos/clan/clan-core/issues/7702/comments) returned no comments during review. There is no basis here for attributing removal to a particular UI defect.

The parent used a webview with a browser development mode, SolidJS, modular forms and Storybook. Under [ui/src](https://github.com/clan-lol/clan-core/tree/ba4a3e968bc39c22b2560d5f1ce078d345def328/pkgs/clan-app/ui/src) the following details matter.

- [models/api/clan/clan.ts](https://github.com/clan-lol/clan-core/blob/ba4a3e968bc39c22b2560d5f1ce078d345def328/pkgs/clan-app/ui/src/models/api/clan/clan.ts#L125-L160) assembles machines, status, layout and services. SidebarMachine/SectionGeneral uses schema tooltips and SectionTags respects readonly_members. Yet rolesSchema and settingsSchema are initialized empty in that mapping. This demonstrates partial metadata-driven controls. It does not demonstrate a general NixOS editor.
- MachineGraph, MachineStatus and the AddMachine and InstallMachine steps suggest useful views. Adapt the staged review and progress states. Keep layout preferences outside system configuration. Provide a keyboard-accessible list and explicit source diff before any write.
- [client/rpc.ts](https://github.com/clan-lol/clan-core/blob/ba4a3e968bc39c22b2560d5f1ce078d345def328/pkgs/clan-app/ui/src/models/api/clan/client/rpc.ts) invokes window methods by name, sends a UUID operation key and requests delete_task on abort. Its error path takes the first error. Retain correlation, preserve every diagnostic and distinguish cancellation requested from confirmed termination. Discard the dynamic bridge and frontend stack.

## Other upstream boundaries

Use [Home Manager's NixOS integration](https://github.com/nix-community/home-manager/tree/master/nixos) first so a machine and its users can share the reviewed input set. Test standalone homes separately. Pin the matching release line when the first generated flake lands. Disko describes disk layout while nixos-anywhere drives installation over SSH. Neither belongs in ordinary configuration validation. Review the license and dependency closure again at each selected revision before extraction.
