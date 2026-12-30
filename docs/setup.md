# Start a configuration

Choose **Create configuration**, select an empty folder and start composing.
To reopen your work, choose **Open folder** and select the directory containing
`haenix.nix`. You can create several configurations and add machines later.

See [Compose a configuration](composition.md) for a walkthrough and
[Graphical workspaces](graphical.md) for launcher options.

The machine wizard and its HTTP endpoint have been removed. Existing flakes
and machine modules stay on disk. The [native project API](project-opening.md)
can still inspect them. There is no automatic migration.
