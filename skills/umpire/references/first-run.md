# First-run setup

Start in the selected project and ask Umpire to set up the workflow you need. A host with file access can read the packaged `$umpire setup` procedure before its MCP server starts. Use the [command for this installation](project-profile.md#first-use-check).

## What each workflow needs

Direct Bun installations include the dashboard, MCP servers, verification discovery and one-shot local assistance. Use the project's own runners for its scripts and recipes. See [verification tools](setup.md#review-verification-tools) for optional proof and browser setup.

| Selected action                   | Required tools and access                                                                                                                 | User actions                                                                                          |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Local task, list or dashboard     | Umpire CLI with Bun. The npm package supplies Bun. Manual bootstrap checks for a successful, numeric `major.minor.patch` at least 1.4.4.  | Choose project settings on first use.                                                                 |
| Revision checks                   | Bun, Git and a checkout with a commit                                                                                                     | Select the checkout.                                                                                  |
| Standalone GitHub pull request    | Bun, Git, GitHub CLI and repository write access                                                                                          | Configure a commit identity and approve delivery for this clone. Verify host write access.            |
| Tracked GitHub intake or delivery | Standalone delivery tools and access to the repository's GitHub Project                                                                   | Reuse the verified Project or select one if unresolved. Approve the tracked workflows for this clone. |
| Stacked GitHub delivery           | Direct delivery tools, Git 2.36+ and the GitHub CLI stack extension                                                                       | Confirm the extension installation when missing.                                                      |
| Jira sync                         | Bun and Atlassian CLI                                                                                                                     | Sign in to the selected Jira site.                                                                    |
| Model workflow                    | Bun and Node.js 24+                                                                                                                       | Select a supported provider.                                                                          |
| Source contribution               | The repository's pinned package manager and dependencies, Python 3 and Node.js 24+. Formal checks use the tools in the development guide. | Work in a source checkout. Prebuilt plugins include their JavaScript dependencies.                    |

## Install the terminal command

For standalone use, check the installed `umpire --version` first. Use the [terminal installation guide](../../../INSTALL.md#install-the-terminal-command) for a requested install or update. Review the source and destination and obtain approval before changing installed commands. The following steps apply only to a marketplace plugin.

1. Resolve the enabled plugin directory from this skill’s installation. In Claude Code use `CLAUDE_PLUGIN_ROOT`. Use the [resolved Bun executable](#before-bun-can-run). Check that the plugin’s `package.json` names `umpire`, matches the plugin version and maps `umpire` to `runtime/cli.js`. If it is missing, offer the [release archive](../../../INSTALL.md#install-from-a-release). Never substitute a registry package by name.
2. Check `bun pm bin --global` and the user’s PATH for `umpire`, `umpire-mcp` and `umpire-scoped-mcp`. Identify existing commands before running or replacing them. Reuse a matching installation. Show the user the source, version and destination. Install only with permission for this user’s global Bun installation. Stop on a name conflict until the user chooses how to resolve it.
3. From outside the user’s project, run `bun "<plugin-root>/skills/umpire/scripts/private-marketplace.mjs" --cli` with the resolved plugin path. This verifies the bundled files and prints a stable package directory under `~/.umpire/cli`. Stop if verification fails. Bun needs that directory for later global installs even if the host clears its plugin cache.
4. Run `bun add --global --offline --ignore-scripts "<printed-directory>"`. Keep the plugin and shell profiles unchanged. If Bun or its global bin directory is missing from the terminal PATH, explain which directories to add. A private plugin runtime alone does not put Bun on the terminal PATH.
5. Verify that the terminal resolves the installed command and that `umpire --version` matches the plugin. Run `umpire --help` and report any remaining PATH or version mismatch. Repeat after a plugin update to refresh the CLI.

## Before Bun can run

Run `sh <plugin-root>/skills/umpire/scripts/bootstrap-bun.sh` on macOS or Linux. On Windows run `powershell -NoProfile -File <plugin-root>/skills/umpire/scripts/bootstrap-bun.ps1`. The preview checks the plugin runtime, PATH, Umpire’s private runtime and then the bin directory under `BUN_INSTALL` or the user's `.bun` directory. It returns the first compatible Bun. Otherwise it shows the download, pinned SHA-256 and private destination. Show this plan before installing. After approval, repeat with `--apply` or `-ApplyInstall`. No startup hook downloads software.

The installer fetches the matching Bun 1.4.4 archive from its official GitHub release, checks it against the packaged hashes and installs under `~/.umpire/runtime/bun-1.4.4`. On Unix it needs curl, unzip and sha256sum or shasum. Windows uses PowerShell. If downloads are blocked, reuse an approved compatible executable or follow the [runtime installation options](../../../INSTALL.md#runtime-options). After an interrupted transfer, rerun preview and the approved install for the same archive. Stop on any checksum mismatch.

Use the returned executable wherever these guides say `bun`. For commands that call Bun indirectly, prepend its directory to PATH for that command. Keep the compatible host installation once the selected host connects to Umpire and receives a server response.

### Connect a host without Bun on PATH

The universal marketplace starts its MCP server by executable name. For a private installation, either launch the host with the runtime directory on its process PATH or prepare a local marketplace as follows. No global installation or shell profile change is necessary.

1. Run `<resolved-bun> <prebuilt-plugin-root>/skills/umpire/scripts/private-marketplace.mjs`. Use the installed plugin or `dist/plugin` from the distribution. This verifies its inventory and prints a private marketplace directory under `~/.umpire/marketplaces`. It copies the resolved runtime into that local plugin so both hosts can launch it without PATH changes. Each installed copy takes additional disk space. Keep this machine-specific copy private. For a CLI-only archive, use the resolved executable directly.
2. For an existing installation, follow the [precautions for switching marketplace sources](../../../INSTALL.md#switch-marketplace-sources). Keep the previous marketplace path and executable for rollback.
3. Show the host, current and proposed marketplace paths, enabled plugin and rollback path. Confirm before disabling or replacing an existing registration. Register the printed directory with `codex plugin marketplace add PATH` or `claude plugin marketplace add PATH`. Install with `codex plugin add umpire@umpire-private` or `claude plugin install umpire@umpire-private`. Keep only one Umpire enabled.
4. If the host selected a new runs directory, [reuse the previous journal](plugin.md#reuse-a-journal) before creating runs. Reopen the project in a fresh chat. Verify the connected MCP server and read a known run if one existed. Resume the original request.

A local copy does not follow Git marketplace updates automatically. To upgrade, repeat against the updated universal distribution and replace the old local registration with the new directory. To roll back, reinstall from the retained previous directory and repeat the journal and host checks. Stop if a populated journal conflicts or the old runtime cannot read it. Keep the newer records intact.

## Finish the selected action

1. Run the packaged setup preview for the selected project. Present the tracker, review and startup choices and apply the confirmed settings.
2. Run `doctor --root ABS --tracker TRACKER --workflow WORKFLOW`. Choose `local`, `jira-sync`, `revision-checks`, `model-workflow`, `standalone-delivery`, `intake` or `delivery` for the selected action. The result gives only the pending steps for that workflow. When the user selects stacked delivery, include `--delivery-mode stacked`. For GitHub writes, verify the connected host and pass its observed `--host-writes` value.
3. For each missing tool, offer the project's supported package-manager command or the official installer in the check's remedy. Run an installation only after approval. For a missing GitHub stack extension, use `gh extension install github/gh-stack`. Rerun doctor after changes. Let the user complete sign-in, workspace trust, hook approval and any administrator prompt. Keep credentials in their provider or host.
4. If the user declines an optional integration, continue with the selected available workflow. Record outstanding steps from doctor. After an interruption, repeat discovery, setup preview and doctor for that workflow. Reuse detected tools, shared files and clone approvals. Resume at the first pending requirement.
5. Run the requested first action. For a local smoke check use `track list --root ABS > /dev/null`. Open a new trusted host chat to verify any requested startup hook.

With Homebrew, install a missing Git, GitHub CLI, Python 3 or Node.js with the matching formula (`git`, `gh`, `python` or `node@24`). With Windows Package Manager, use the official package identified by `winget show --id Git.Git -e` or `winget show --id GitHub.cli -e` before offering the matching `winget install` command. On Linux use the distribution's package manager when it provides a compatible version. Doctor gives the upstream installer when a tool is unavailable. Check the actual executable and version in the host after installation.

## Qualification

With a disposable host profile and project, simulate a missing Bun executable, exercise discovery of the user-local Bun installation, and run setup and the first local action. Repeat after stopping before a missing integration sign-in. Compare settings, profile and hooks across runs. Verify completed checks remain satisfied and unresolved sign-in remains pending. Run packaged candidate smoke checks in Codex and Claude Code. The bootstrap fixture checks the preview and reuse. The native onboarding check downloads the pinned archive in an isolated home and exercises the private marketplace. Testing an installer or host trust dialog on another operating system requires that operating system.
