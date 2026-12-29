# Private defaults and project activation

For portable skills, select Umpire in the host's skill picker or invoke it by name. Project activation still applies. These marketplace installation and startup choices apply to Codex and Claude Code.

| Choice                   | Codex                                                                                                               | Claude Code                                                                                                                                                           |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Install for a user       | Add the plugin to the user's marketplace and profile. The installed CLI's `plugin add` has no project scope option. | Install using `claude plugin install --scope user umpire@umpire`.                                                                                                     |
| Use in selected projects | Select project-only activation. Explicitly set up each project. The host still lists its installed tools.           | For an installed plugin, select project-only activation. For a new scoped install, use `--scope project` for shared access or `--scope local` for this checkout only. |
| Start automatically      | Project setup can install the Codex SessionStart hook. Review the hook in the host.                                 | Project setup can install the Claude SessionStart hook. Accept workspace trust.                                                                                       |

Umpire separates enabling a workflow in a project from starting the agent automatically. A user can invoke an enabled skill manually. Project-only mode uses each project's existing shared Umpire configuration as its default opt-in. A private project choice can select a new project or exclude an already configured one.

| Setting                   | Storage and precedence                                                                                                                                                                                                  |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Personal defaults         | `~/.umpire/preferences.json` in the private tracking home. Each field is optional. Set, inspect or clear it with the preferences command.                                                                               |
| Tracker and review policy | A new project starts Local with sync Off. Explicit setup can connect a provider. Existing projects reuse their saved tracker. Review uses the explicit choice, saved project, private preference or risk-based default. |
| Startup                   | Project hook files record the actual startup behavior. Private settings recommend a choice for fresh setup. Applying an explicit setup selection installs or removes that project's hooks.                              |
| Write approval            | A clone-specific private record covers linked worktrees. Selecting a personal preference cannot authorize a write, enroll a GitHub workflow or add credentials.                                                         |
| Credentials               | The selected host or provider manages tokens and sign-in.                                                                                                                                                               |

New projects default to Local tracking. Choose a tracker per project with `setup --tracker local|github|jira`. Older personal files can still display a `tracker` field. Setup ignores it and `preferences set` no longer accepts it.

An existing project retains its checked-in configuration, profile and hooks. Inspect its effective settings with a setup preview before applying an override. In a linked worktree read the current tree's checked-in project settings. A separate clone needs its own workflow approval.

To override activation privately for one project, run `preferences project --root ABS`. Preview a change with `--state on`, `--state off` or `--state inherit`. Add `--apply` to save it. The private choice takes precedence over global mode and shared configuration. Linked worktrees share the primary checkout's identity. Separate clones have their own choice. A standalone directory uses its own identity. Clearing global defaults preserves these private project choices. Use `inherit` to clear one project's choice.

On filesystems with a stable directory birth time and inode, Umpire records the original device number in the private tracking home. The same primary checkout can then reuse tasks, activation and sync settings after a device renumbering. Existing data must match the checkout before Umpire can record that number. If private data conflicts, compare the primary checkout identity with both inventories. Preserve both until the owner resolves the mismatch.

An inactive project's automatic first-use check stops before setup writes. An explicit `setup --for-this-run` permits that request and preserves the private choice. In project-only mode, a shared Umpire configuration selects a project whose private state is `inherit`. A private `off` still excludes that project. The setup and clone approval checks still apply.

Run `umpire preferences show` to inspect personal defaults. Preview a complete replacement with `preferences set --activation project-only --review independent --session-start off`. Include every field to retain. Repeat with `--apply` to save the choices atomically. Preview or apply `preferences clear` to remove the file. None of these commands installs hooks.

Run `setup --root ABS` to inspect `effective`, the `sessionStart.installed` host files and any recommended choices. A null installed list means the host files could not be inspected. To enroll an additional project in project-only mode, save its private `on` choice before running project setup. In global mode, invoke Umpire in any active project to use the defaults. Use project startup only where automatic loading is requested.
