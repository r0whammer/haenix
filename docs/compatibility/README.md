# Haenix compatibility tracker

[Workflow matrix](matrix.md) · [Original interactive chart](composer-74f5078.html) · [Option assessments](paths.json) · [Pinned counts](baseline.json) · [Roadmap](../roadmap.md)

Use the matrix to answer **Can I do this in the graphical editor?** Use the
inventory to answer **Which settings does it expose, and how?** These measure
different things. A working Caddy preset can emit several options while a
complete flake workflow can exist without adding a single option.

Open the original chart locally in a browser and expand any row for examples.
It preserves the starting design discussion. Update the matrix and ledger
as the product changes, leaving the dated snapshot intact.

The starting point is the composer on branch revision `74f507849ad41fc4fc1576dfcbf40e26f70a2ab9`.
This is a local source assessment. The [design mockup](../wireframes/scoped-composer.html)
itself earns no coverage. Use Git history to compare revisions and
[GitHub](../engineering/github.md) for issue state, ownership and merged evidence.

## Reproduce the inventory

From the repository root on x86-64 Ubuntu, use the locked development shell.
The first catalog build needs access to the pinned inputs. No machine,
configuration folder or credentials are required.

```bash
nix develop
bash docs/compatibility/report.sh check
bash docs/compatibility/report.sh summary
report=$(mktemp)
bash docs/compatibility/report.sh paths > "$report"
jq -c 'select(.system == "nixos" and .path[0:2] == ["users","users"])' "$report"
jq -c 'select(.system == "home" and .status == "unassessed")' "$report" | head
```

The report joins the [catalog](../../nix/options.nix) from the
[locked inputs](../../flake.lock) with [assessments](paths.json). The full
JSON Lines output stays outside Git. Its digest, input revisions and counts
are in the baseline. Run `check` to compare them. A catalog pin change, kind
change, added or removed path, status change or edited note can change the
baseline. Rerun `summary` and inspect the difference before replacing it.
To compare two inventories, save `paths` from each revision and run `diff -u`
on the two outputs. The report rejects missing and duplicate assessment keys.

When refreshing Nixpkgs, resolve the channel first with
`nix flake metadata --refresh --json https://channels.nixos.org/nixpkgs-unstable/nixexprs.tar.zst`.
Use its immutable release URL in the flakes and keep the matching `rev`,
`lastModified` and `narHash` from `locked` in each lock. Resolving only the
release URL can omit the revision needed by the catalog notices. After
checking the upstream licenses, run `nix develop -c bash scripts/packages/update.sh`
and verify both decompressed catalog digests against the Blood readers.

At the starting revision, the catalog contains **24,478 NixOS** and **5,785
Home Manager** visible writable path templates. Seven composer cards with ten
choice fields can generate **18 distinct NixOS paths** across all alternatives.
Ten depend on a field, four come from including a card, and four are constants.
Caddy combines two choices into one path. The runtime choice selects either
the Docker or Podman path. The starting revision generated no Home Manager settings.

The current composer also includes [users and optional profiles](../composition.md#add-users-and-optional-homes)
and the [settings explorer](../explorer.md). The browser fixtures exercise
**27 NixOS paths** (15 choices, five module-driven paths, five constants,
a display name and printing) and **nine Home Manager paths** (seven choices,
one constant and Bat). The integration point
counts once in NixOS. The profile's options count separately in Home Manager.
Machine overrides reuse the same paths.

The explorer test decodes 33,490 bundled records and finds typed controls
for 7,457 NixOS and 1,501 Home Manager paths before scope conflicts. These
counts measure control availability. The ledger requires separate evidence
for every assessed path, including a saved, reopened and evaluated example
for each path counted as editable. Its inventory excludes hidden, internal
and read-only records and groups duplicate declarations.

### How to read a path

Each ledger entry contains `[system, pathSegments, status, controlOrReason]`.
Names are literal, including `<name>` and `*`. The same path in NixOS and
Home Manager is two entries. The report removes hidden/internal and read-only
records before grouping by system and exact segment array. It retains distinct
outer type kinds from alternative declarations. Parent and nested options can
both appear. The NixOS system includes the Home Manager integration module.
`home` is the Home Manager module set, counted once regardless of user count.

| Status | Meaning |
| --- | --- |
| `choice` | A current field selects a supported value or generated variant. Check its allowed subset. |
| `module` | Adding the module emits this option. Removing it drops the declaration, which can differ from setting false. |
| `fixed` | Generated constant with no independent control. |
| `editable` | Reserved for general editing of the declared value in its proper scope with tested validation and round-trip behavior. |
| `preset` | Proposed fixed choices fit today's inspector. Requires implementation. |
| `ui` | The intended task requires new interactions, scope or workflow. |
| `unassessed` | Automatically assigned to every unmatched catalog path. No support claim. |

The initial ledger intentionally classifies the generated options and a
selection of next steps. **All remaining catalog paths are individually
enumerable**, including paths added by a pin update. A kind such as `bool`
cannot prove that a feature fits a checkbox. It might belong to a named user
or require another service. The catalog bounds recursion and represents
whole-system submodules by reference. It cannot enumerate arbitrary freeform
keys, custom modules, all package variants or every user input. Read-only
inspection, Nix language semantics, runtime compatibility, standalone vs
integrated homes and operational workflows need their own evidence in the
matrix. No overall percentage follows from these counts.

## Updating progress

1. Pick the matrix row and link the requirement or test. Keep the row ID
   stable. Split rows if two tasks need different acceptance criteria. Record
   preset limits and other surfaces separately. A lab, API or old screen alone
   cannot move a task to **Today**.
2. Add or edit exact paths in `paths.json`. For a new GUI mapping, review the
   [controls](../../src/composition.blood), [generated Nix](../../src/composition_source.blood)
   and [tests](../../src/composition_tests.blood). Verify a create, edit,
   save and reopen cycle, including removal, inheritance and invalid input.
   Check effective values against the pinned evaluator where applicable.
3. Run the report and inspect changed paths. For an intentional change run
   `bash docs/compatibility/report.sh summary > docs/compatibility/baseline.next`,
   review it, replace `baseline.json` with the reviewed result and rerun
   `check`. The command checks catalog and ledger drift. It cannot detect new
   renderer code until someone updates the ledger.
4. Record commit, platform, pin, test and remaining limits with the issue or
   PR. Distinguish preview, evaluation, build, activation and recovery. Track
   upstream changes separately from product progress. A closed historical
   issue does not certify the current GUI.

## Feature checks

The [matrix](matrix.md) doubles as the test plan for the graphical composer.
Each row has a stable ID and a **Today** cell. An em dash (`—`) skips the
workflow in both reports. Any other value requires a passing observation
under that ID in **each** lane. The verifier rejects missing checks,
duplicate IDs, failed observations and evidence left behind after a row
was deleted or marked unimplemented. Keep each row on a single line with
five columns. Split unrelated claims before marking a feature implemented.

Run these sequentially from the root on Ubuntu x86-64. They are also part
of the existing core, browser and quality jobs.

```bash
nix develop -c bash tests/check.sh
nix develop -c bash tests/workflow/check.sh
nix develop --no-update-lock-file .#quality -c bash tests/quality.sh
```

- **Unit** exercises the [Blood model](../../src/compatibility_tests.blood),
  every preset, invalid choices, inheritance, ownership, assignments and a
  reviewed save. For just this test run
  `nix develop -c env BLOOD_NO_VERDICT_CACHE=1 blood test -k 'composer compatibility unit'`.
- **End to end** drives [Chromium](../../tests/workflow/browser.mjs) through
  two configurations, seven cards, two assigned hosts including a dotted
  hostname, and unassigned IPv4 and IPv6 addresses. It creates plain and managed
  users, reuses a saved person, combines home profiles, resolves a variable
  conflict and checks system, personal and shared package selections. It
  verifies that an independent copy keeps its settings after a shared edit, overrides an account
  and a firewall setting, restores inheritance and detaches a home on only
  one host. It compares the service and network views with a simulated SSH
  snapshot. A [second folder](../../tests/workflow/setups.mjs) exercises
  setup downloads, a simulated shared directory, Community import, local
  inputs, reviewed save and reopen.
  It restarts read-only, compares the inspected fields, proposed
  and saved bytes, and [evaluates the exports](../../tests/workflow/compatibility.nix)
  with the pinned modules, both with and without Home Manager. The [Blood verifier](../../tests/workflow/compatibility.blood)
  compares the observations. The union of generated option paths across
  the sample must exactly match the implemented entries in `paths.json`.
- **Quality** compares the pinned catalog with the reviewed baseline.
  This catches catalog drift independently of the UI examples.

The two workflow reports list IDs after verification succeeds. They count
workflows, not individual Blood test functions or catalog entries. A pass
covers a representative example of the shipped behavior. It does not certify
every value combination, platform or future task in that row. For example,
S09 checks a Caddy proxy and static response. D03 evaluates a guest draft.
D04 checks cancellation by default. Set `HAENIX_CHECK_REHEARSAL=1` for
the complete [guest check](../previews.md). D08 compares SSH fixture
generations. The separate [recovery lab](../recovery.md) needs explicit
authorization for its guest activation workflow. A01 and H01 exercise account
creation and optional integration. H02 stays skipped because there is no
standalone Home Manager editor.

When implementing a feature, update **Today**, add both observations, and
extend the browser scenario and pinned projection for new controls. Update
the path assessments and baseline in the same change. If a feature regresses,
keep its checks active while fixing it.
