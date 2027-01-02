# All options

> The machine editor described here has been retired. For the current app,
> see [Compose a configuration](composition.md). The [machine API](transport.md)
> remains available to separate clients. UI examples below refer to the previous interface.

Open **All options** from the sidebar or the machine overview. To try it with
the writable Atlas sample, run `bash scripts/review.sh browser` or
`bash scripts/review.sh desktop`. Both open the same local project.

## Add a definition

1. Choose **NixOS** for machine settings or **Home Manager** for a person's
   profile. Select the account for a home setting. The project needs a
   managed login and the corresponding Home Manager import.
2. Search by path or description. Try `networking.firewall.allowedTCPPorts`.
   Expand **Default, example and source** to see the upstream documentation.
   The default can differ from the effective value on this machine.
3. Choose **+ Add item**, enter a port and select **Preview Nix**. For
   `environment.systemPackages`, search for a package such as `ripgrep`
   instead. For a named option, type the name as plain text. Haenix quotes
   dots and other punctuation. A `*` in a catalog path creates one list item.
4. Choose **Add to draft**. **My definitions** shows this machine's
   definitions in order, including the ones already saved. Use **Edit**
   to replace a definition or **Remove** to take it out. Adding the same
   option twice supplies two definitions to the Nix module system.
5. Choose **Review files** and read the proposed machine module.
   **Accept and save** writes the Nix definitions to that file.
   Handwritten local modules stay intact.

The option draft and guided settings draft are separate. Finish a guided
draft before saving definitions on the same machine. Changing panels keeps
your work in this window. Closing it discards unsaved changes.

## Beyond the catalog

- **Guided** provides fields for common types, including switches, choices,
  numbers, text, lists, named properties and optional values.
- **Blocks** exposes the expression as editable parts. You can build a list,
  change a branch of a condition, add an attribute or apply a function.
  Switching through blocks can normalize formatting. Saved definitions open
  in a guided form only when it can reproduce the source exactly.
- **Nix expression** accepts a complete value, for example
  `with pkgs; [ git ripgrep ]`. Use **Insert a package or function** to look
  up names. Leave off the assignment and its trailing semicolon.
- **Custom path** accepts a path from another module, such as
  `myLab.backups.enable`. **Whole module** accepts an entire module expression
  including imports and option declarations. Relative paths resolve from
  `machines/<machine>/`. These two controls work independently of search.

For example, a whole module can declare a setting consumed by another module.

```nix
{ lib, ... }: {
  options.myLab.backups.enable = lib.mkEnableOption "local backups";
}
```

**Merge rule** offers default, force and list ordering helpers. Review any
conflicts with guided settings and local modules. Syntax checks cannot prove
that a module exists, the option has the right type or its definitions merge.
Use [saved validation](compute.md) only on projects you trust.

## Scope and access

The [catalog](../nix/options.nix) comes from Haenix's locked x86-64 Linux
inputs. It currently indexes 26,923 system and 6,567 home entries, including
internal and read-only declarations. Recursively nested configurations,
freeform names and third-party modules cannot all be enumerated. A project's
pins and packages may differ. Search does not evaluate your project.
The first launch generates and caches this public metadata under
`$XDG_CACHE_HOME/haenix` or `~/.cache/haenix`.

For a separate trusted project, pass `--allow-plan --allow-write --allow-options`
to a [graphical launcher](graphical.md) to permit reviewed option writes.
Guided changes preserve existing custom expressions. An external edit
invalidates the session. Reopen the project before continuing.
When trusted evaluation is enabled, a guided save returns to the overview. Reopen settings to evaluate the saved
values.

Arbitrary Nix can grant administrator privileges. Treat this grant as full
trust to author configuration. Keep credentials out of expressions, examples,
comments and paths. Use runtime credential files. The input limits are
2 KiB per path, 64 KiB per expression and 1 MiB per project, with nesting
limits for syntax and blocks. Saving alone never activates a configuration.
