# Review a draft before saving

> The machine editor described here has been retired. For the current app,
> see [Compose a configuration](composition.md). The [machine API](transport.md)
> remains available to separate clients. UI examples below refer to the previous interface.

Open an existing managed project with [planning permission](web.md).
Change a setting and choose **Review changes**, then **Review files**.
The first preview shows a generated diff for a standard module. For customized
source or custom options it summarizes the edited settings so a preview cannot
reveal surrounding handwritten text. The digest still covers the actual
candidate bytes. File review requires planning access and shows the exact
changes on disk. Follow a setting to edit it,
or use a diff button to expand a file. Each replacement shows every old
line with `-`, every new line with `+` and missing final newlines explicitly.
Cancel keeps the draft and writes nothing.

The summary describes the generated configuration. With trusted saved
evaluation, a winning local time-zone definition can make a new default
ineffective. Review that definition and inspect the saved result again.
The warning requires a native override diagnostic and a supported effective
value. An unsaved proposal has no evaluated result.

The plan identity covers the canonical root and guarded before and after
hashes. Compare the same [CLI or MCP draft](mcp.md) on the same snapshot.
A plain plan for a saved project has no pending regeneration. The **Generated
module digest** identifies the proposed source. Open **Review files** for
the plan ID used to accept a save.

**Accept and save** requires write permission. A guided edit changes the
selected machine module. Review the exact source before accepting. Existing
local modules, flake, lock and unrelated Git changes remain untouched. Check
imports yourself if the flake differs. Saving runs no build, commit or activation.

If the project changes before a save starts, reopen it and review again.
There is no accepted save to resume.

For an interrupted save in guided settings or **All options**, keep the
session open, correct the filesystem problem and choose **Resume accepted
save**. If a guarded file changed, Haenix refuses to continue. While the
journal matches the accepted plan, the session keeps the original draft
and approval. If the journal temporarily cannot be read, the session keeps
those details until it can check the journal again. Restore access without
replacing the journal, then retry. Preserve any hand edits and reconcile the files with the
reviewed versions. Choose **Resume accepted save** again to retry. Each
attempt checks write permission, the original input and proposal, the
approval and every guarded file before completing the remaining changes.

A timeout can also mean that the write succeeded.
Check disk before retrying. After losing the session, the native
`resume_edit` API requires the original input, proposal and approval.
The journal contains hashes only. Preserve it and the project for recovery.
