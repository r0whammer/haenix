# People and homes in a settings preview

The [people fields](../src/editor_people.blood) describe the saved accounts
on one managed machine. Group fields by the login in the second path component.
Keep a draft per machine across account selections. Send only changed paths.

| Path | Choices and effect |
| --- | --- |
| `users.owen.role` | `member` or `admin`. Admin requests NixOS wheel membership. Member makes no wheel request. Other groups and modules may still grant privileges. |
| `users.owen.groups` | Read only. The saved summary shows only the role's wheel request. Trusted evaluation can show the primary and supplementary groups. |
| `users.owen.shell` | `bash` or `zsh`. Sets the NixOS login shell and enables its Home Manager integration. Zsh also enables system zsh support. |
| `users.owen.programs.git` | `true` or `false`. Git, direnv and neovim toggle Home Manager programs. The htop path controls a home package. Removing a selection only removes the managed declaration. |
| `users._new.name` | Text login for one new account. Use the same `_new` prefix for its role, shell and programs in any order. Defaults are member, bash and no programs. |

Only the trusted caller supplies the admin flag. Without it, role fields have
empty choices and the editor rejects role and creation paths. The editor
checks for reserved and duplicate logins and preserves existing login names.
The [native reader](decisions/native-projects.md) cannot recover historical
credential references from Nix. The form exposes no credential controls.

For a rejected new login, the native preview returns HTTP 400 with a fixed
diagnostic to an authorized administrator. The editor selects **New account**
and focuses the login field, keeping changes for other accounts. Use up to
32 lowercase letters, digits and internal hyphens, beginning with a letter.
Choose a unique login on this machine. The names `root`, `nobody`, `caddy`
and `jellyfin` are reserved.

For example, a handwritten `extraGroups = [ "docker" ];` appears as a member
role with no wheel request. The saved summary omits `docker`. Review the
module or [evaluate the saved project](editor-evaluation.md) before judging
account privileges. Guided edits preserve custom groups. A change that would
replace the customized account block requires a manual edit.

Adding the first home to a machine requires reviewing the Home Manager
module import and possibly the flake input and lock as described in
[Home Manager profiles](homes.md).

Run `nix develop -c blood test haenix.editor` with the locked inputs cached.
The [tests](../src/editor_people_tests.blood) start from Atlas with Owen's Git
selection removed in memory. They evaluate a disposable project before and
after adding Git back, compare the review with generated Nix, reopen the
saved module and check a conflicting handwritten definition. Only the test
harness applies an approved plan inside its temporary directory.
