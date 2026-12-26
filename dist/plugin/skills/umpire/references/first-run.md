# First-run setup

Both coding hosts can read the packaged `$umpire setup` procedure before its MCP server starts. Start in a chat in the selected project. Ask Umpire to set up the workflow you need. On a machine with compatible tools, the flow proceeds straight to project setup.

## What each workflow needs

| Selected action                   | Required tools and access                                                                                                                 | User actions                                                                               |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Local task, list or dashboard     | Bun. The source build pins 1.4.4. Use that version or a compatible newer release.                                                         | Enable the plugin. Choose project settings on first use.                                   |
| Revision checks                   | Bun, Git and a checkout with a commit                                                                                                     | Select the checkout.                                                                       |
| Standalone GitHub pull request    | Bun, Git, Python 3, GitHub CLI and repository write access                                                                                | Configure a commit identity and approve delivery for this clone. Verify host write access. |
| Tracked GitHub intake or delivery | Standalone delivery tools and access to the repository's GitHub Project                                                                   | Choose the Project and approve the tracked workflows for this clone.                       |
| Stacked GitHub delivery           | Direct delivery tools, Git 2.36+ and the GitHub CLI stack extension                                                                       | Confirm the extension installation when missing.                                           |
| Jira sync                         | Bun and Atlassian CLI                                                                                                                     | Sign in to the selected Jira site.                                                         |
| Model workflow                    | Bun and Node.js 24+                                                                                                                       | Select a supported provider.                                                               |
| Source contribution               | The repository's pinned package manager and dependencies, Python 3 and Node.js 24+. Formal checks use the tools in the development guide. | Work in a source checkout. Prebuilt plugins include their JavaScript dependencies.         |

## Before Bun can run

Run `sh <plugin-root>/skills/umpire/scripts/bootstrap-bun.sh` on macOS or Linux. On Windows run `powershell -NoProfile -File <plugin-root>/skills/umpire/scripts/bootstrap-bun.ps1`. The preview reuses compatible Bun in a private plugin, on PATH, in Umpire’s private directory or in the usual user installation. Otherwise it shows the download, pinned SHA-256 and private destination. Show this plan before installing. After approval, repeat with `--apply` or `-ApplyInstall`. No startup hook downloads software.

The installer fetches the matching Bun 1.4.4 archive from its official GitHub release, checks it against the packaged hashes and installs under `~/.umpire/runtime/bun-1.4.4`. On Unix it needs curl, unzip and sha256sum or shasum. Windows uses PowerShell. If downloads are blocked, reuse an approved compatible executable or follow the [runtime installation options](../../../INSTALL.md#runtime-options). Retry after an interruption. Do not bypass a checksum failure.

Use the returned executable wherever these guides say `bun`. For commands that call Bun indirectly, including Python helpers, prepend its directory to PATH for that command. Keep the existing host installation if it can launch the server.

### Connect a host without Bun on PATH

The universal marketplace starts its MCP server by executable name. For a private installation, either launch the host with the runtime directory on its process PATH or prepare a local marketplace as follows. No global installation or shell profile change is necessary.

1. Run `<resolved-bun> <prebuilt-plugin-root>/skills/umpire/scripts/private-marketplace.mjs`. Use the installed plugin or `dist/plugin` from the distribution. This verifies its inventory and prints a private marketplace directory under `~/.umpire/marketplaces`. It copies the resolved runtime into that local plugin so both hosts can launch it without PATH changes. Each installed copy takes additional disk space. Keep this machine-specific copy private. For a CLI-only archive, use the resolved executable directly.
2. For an existing installation, follow the [precautions for switching marketplace sources](../../../INSTALL.md#switch-marketplace-sources). Keep the previous marketplace path and executable for rollback.
3. Review the host changes. Register the printed directory with `codex plugin marketplace add PATH` or `claude plugin marketplace add PATH`. Install with `codex plugin add umpire@umpire-private` or `claude plugin install umpire@umpire-private`. Keep only one Umpire enabled. Confirm before disabling or replacing an existing registration.
4. If the host selected a new runs directory, [reuse the previous journal](plugin.md#reuse-a-journal) before creating runs. Reopen the project in a fresh chat. Verify the connected MCP server and read a known run if one existed. Resume the original request.

A local copy does not follow Git marketplace updates automatically. To upgrade, repeat against the updated universal distribution and replace the old local registration with the new directory. To roll back, reinstall from the retained previous directory and repeat the journal and host checks. Stop if a populated journal conflicts or the old runtime cannot read it. Keep the newer records intact.

## Finish the selected action

1. Run the packaged setup preview for the selected project. Present the tracker, review and startup choices and apply the confirmed settings.
2. Run `doctor --root ABS --tracker TRACKER --workflow WORKFLOW`. Choose `local`, `jira-sync`, `revision-checks`, `model-workflow`, `standalone-delivery`, `intake` or `delivery` for the selected action. The result gives only the pending steps for that workflow. When the user selects stacked delivery, include `--delivery-mode stacked`. For GitHub writes, verify the connected host and pass its observed `--host-writes` value.
3. For each missing tool, offer the project's supported package-manager command or the official installer in the check's remedy. Run an installation only after approval. For a missing GitHub stack extension, use `gh extension install github/gh-stack`. Rerun doctor after changes. Let the user complete sign-in, workspace trust, hook approval and any administrator prompt. Keep credentials in their provider or host.
4. If an optional integration is declined, continue with the selected available workflow. Record outstanding steps from doctor. After interruption, repeat from the first check. Existing tools, shared project files and clone approvals are detected again.
5. Run the requested first action. For a local smoke check use `track list --root ABS > /dev/null`. Open a new trusted host chat to verify any requested startup hook.

With Homebrew, install a missing Git, GitHub CLI, Python 3 or Node.js with the matching formula (`git`, `gh`, `python` or `node@24`). With Windows Package Manager, use the official package identified by `winget show --id Git.Git -e` or `winget show --id GitHub.cli -e` before offering the matching `winget install` command. On Linux use the distribution's package manager when it provides a compatible version. Doctor gives the upstream installer when a tool is unavailable. Check the actual executable and version in the host after installation.

## Qualification

With a disposable host profile and project, simulate a missing Bun executable, exercise discovery of the user-local Bun installation, and run setup and the first local action. Repeat after stopping before a missing integration sign-in. Compare the resulting project files and the remaining doctor steps. Run packaged candidate smoke checks in Codex and Claude Code. The bootstrap fixture checks the preview and reuse. The native onboarding check downloads the pinned archive in an isolated home and exercises the private marketplace. Testing an installer or host trust dialog on another operating system requires that operating system.
