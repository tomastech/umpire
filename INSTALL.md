# Install Umpire

For standalone use, [install the terminal command](#install-the-terminal-command). For the skills and inline apps, use a coding host.

## Guided installation

For Unsloth Studio or another host without a native Umpire plugin, start with [portable skills and MCP](#portable-skills-and-mcp). In Codex or Claude, ask the coding host to install Umpire from this repository and guide you through setup. If you already installed the plugin, run `$umpire setup`.

The installing agent must follow steps 1–4. Skip a completed step only after verifying its result in this host.

1. Identify the current host. Verify Umpire’s enabled plugin ID, source, version and installation scope. Resolve conflicting registrations before replacing one. Reuse an existing installation and its packaged guide.
2. Confirm permission for the software, source, scope and destination. Reuse an existing approval covering those changes. For a new installation, [add the Git marketplace](#install-from-the-distribution-branch) and install Umpire. If the host cannot find Bun, follow [the runtime setup](#runtime-options). Verify that the plugin is enabled.
3. Run the installed [`$umpire setup` command](skills/umpire/references/setup.md) in the selected project. If this chat cannot discover the enabled plugin or invoke its installed skill, give the user the single instruction “Open this project in a new chat and run `$umpire setup`”. If the current chat has no local folder access, continue in a coding host that does.
4. Run doctor for the selected workflow. For GitHub writes first verify `umpire_capabilities` in the target chat and pass the observed host status to doctor. Resume the original request once required checks pass. Keep sign-in in the provider or terminal. Never paste credentials into chat.

### Open setup in a browser

When inline apps are unavailable, use the [terminal command](#install-the-terminal-command) to run `umpire setup-ui --root /absolute/project/path`. A coding host can also run the [packaged setup command](skills/umpire/references/setup.md#open-guided-setup) directly. Open the private loopback URL it prints on this machine. Keep the terminal running through preview and any authorized apply. Read the resulting status or cancel setup, then press Ctrl+C. The link gives access to setup for that folder. Keep it private. Return to the coding host to verify host-specific permissions and startup.

## Runtime options

The prebuilt plugin bundles its JavaScript libraries. Run the [first-run helper](skills/umpire/references/first-run.md#before-bun-can-run) in preview. Reuse the executable it accepts or approve installation of its checksum-verified private copy. The private marketplace option works without changing your shell profile. To upgrade, regenerate and verify the private marketplace from the updated distribution. Replace the registered path only with authorization. If you prefer a shared runtime, follow the [Bun installation guide](https://bun.com/docs/installation).

If you need the prebuilt plugin before setting up Bun, run `git clone --depth 1 --branch marketplace https://github.com/tomastech/umpire.git` in an empty directory. Use `umpire/dist/plugin` as the plugin root for the first-run helper.

## Install in Claude Desktop

1. Open **Plugins** and select **Add → Add marketplace → Add from a repository**.
2. Enter `tomastech/umpire` and select **Sync**. The GitHub catalog uses a [Git subdirectory source](https://code.claude.com/docs/en/plugins/marketplace-reference#git-subdir-plugin-source) to load the prebuilt plugin from the `marketplace` branch.
3. Find **Umpire** in the marketplace and install it. Start a new session to load its skills.

Claude Chat loads the skills. For Umpire's local MCP tools, use Claude Code or a Cowork session on your computer with Bun available. A Claude Code CLI installation stays on that machine and does not add Umpire to the account's Plugins page. See [Claude plugin support by app](https://claude.com/docs/plugins/platform-support).

## Install from the distribution branch

The `marketplace` branch contains both host catalogs and the prebuilt plugin. Run the two commands for your host in order.

| Host        | Add the Git marketplace                                           | Install the plugin                    |
| ----------- | ----------------------------------------------------------------- | ------------------------------------- |
| Codex       | `codex plugin marketplace add tomastech/umpire --ref marketplace` | `codex plugin add umpire@umpire`      |
| Claude Code | `claude plugin marketplace add 'tomastech/umpire#marketplace'`    | `claude plugin install umpire@umpire` |

Open a new project chat and run `$umpire setup`.

## Install the terminal command

### From npm

Use Node.js 24 or later. For versions published to npm, choose one of the following options. Always include the `@tomastech` scope when installing. The unscoped npm package belongs to another project.

| Scope       | Install                            | Run from your project             |
| ----------- | ---------------------------------- | --------------------------------- |
| User        | `npm install -g @tomastech/umpire` | `umpire dashboard`                |
| Project     | `npm install -D @tomastech/umpire` | `npx @tomastech/umpire dashboard` |
| One session | No separate step                   | `npx @tomastech/umpire dashboard` |

npm installs the matching Bun binary alongside the package on macOS, Linux and Windows for x64 and arm64. This works with install scripts disabled. If optional dependencies were omitted, repeat the install with `--include=optional`. The commands `umpire`, `umpire-mcp` and `umpire-scoped-mcp` use that runtime without changing your shell profile.

Run **`umpire setup`** in your project, or use **`npx @tomastech/umpire setup`** for one session. Choose one or more hosts by number, **All hosts** or **Project only**. Choose local tasks to start in the terminal, open guided setup for tracker, sync, review and startup options, or skip project setup. Review the changes before confirming. Press `q` to cancel. Use `NO_COLOR=1` for plain output.

For a specific host, preview first. Repeat `--host` to combine choices or use `--host all`. Host commands leave project settings unchanged.

```sh
umpire setup --host codex --host claude-code
umpire setup --host codex --host claude-code --apply
```

| Host                       | What happens after confirmation                                                                                                                               |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `codex` or `codex-desktop` | Install the plugin once through the Codex CLI. Restart ChatGPT Codex Desktop and check **Plugins** in the same profile.                                       |
| `claude-code`              | Install the plugin for your user through Claude Code. Run `/reload-plugins` or start a new session.                                                           |
| `claude-desktop`           | Follow the [Claude Desktop instructions](#install-in-claude-desktop) shown in the terminal. Account installation requires a separate confirmation in Desktop. |

Keep the selected host CLIs on your system path. Umpire verifies the package and prepares a private marketplace under `~/.umpire/marketplaces` with its skills, MCP server and Bun runtime. Keep that folder after installation, even when using `npx`. Setup checks each host separately. If a host is missing, install its CLI and repeat setup. For an existing disabled plugin or a different version or source, review the host’s plugin and marketplace lists before switching. Setup leaves those choices intact.

Run `umpire doctor` to check the current project. Use `--root` with an absolute path for another project. To remove the package, run `npm uninstall -g @tomastech/umpire` or `npm uninstall -D @tomastech/umpire` for the project installation. Choose one global installation method to avoid conflicting commands.

### Portable skills and MCP

Run `umpire onboard` to preview hosts detected from local commands and settings directories. Detection skips `codex-desktop`, `claude-desktop` and `generic`. **`umpire onboard --apply` repeats detection** and targets every host it finds then. For a fixed list, repeat `--host` with the same choices at preview and apply. For Unsloth Studio alone, run these commands in order.

```sh
umpire setup --host unsloth
umpire setup --host unsloth --apply
umpire doctor --host unsloth
```

Apply saves a private copy of Umpire and Bun in `~/.umpire/portable/` and installs `umpire`, `umpire-verify` and `umpire-review` under `~/.agents/skills/`. Other clients that scan this folder can also discover the skills. Keep the copy even after an `npx` session. Each server uses a private journal in `~/.umpire/runs/<host>/`. Host setup leaves project settings, startup hooks and write approvals unchanged. It never adds `--enable-writes`.

Umpire adds a local server entry to each selected file below. For `unsloth` and `generic`, it prepares an import file and leaves the client settings to you.

| `--host`   | Client                                                                                                | Default local MCP destination                                                                                                                                       |
| ---------- | ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `unsloth`  | [Unsloth Studio](https://github.com/unslothai/unsloth/blob/main/studio/MCP.md#apps-mcp--skills)       | Import `~/.umpire/portable/unsloth.json` manually                                                                                                                   |
| `copilot`  | [GitHub Copilot CLI](https://docs.github.com/en/copilot/how-tos/copilot-cli/use-copilot-cli/overview) | `~/.copilot/mcp-config.json`                                                                                                                                        |
| `cursor`   | [Cursor](https://cursor.com/docs/context/mcp)                                                         | `~/.cursor/mcp.json`                                                                                                                                                |
| `gemini`   | [Gemini CLI](https://geminicli.com/docs/tools/mcp-server/)                                            | `~/.gemini/settings.json`                                                                                                                                           |
| `kiro`     | [Kiro](https://kiro.dev/docs/cli/chat/configuration/)                                                 | `~/.kiro/settings/mcp.json`. [Shared skills](https://kiro.dev/docs/cli/skills/) require Kiro CLI 3.7.1 or later.                                                    |
| `opencode` | [OpenCode v2](https://opencode.ai/docs/mcp-servers/)                                                  | `~/.config/opencode/opencode.json` or the existing `.jsonc` file. Resolve duplicate files or [migrate v1](https://opencode.ai/docs/migrate-v1/) first.              |
| `qwen`     | [Qwen Code](https://qwenlm.github.io/qwen-code-docs/en/users/features/mcp/)                           | `~/.qwen/settings.json`                                                                                                                                             |
| `vscode`   | [VS Code](https://code.visualstudio.com/docs/agents/reference/mcp-configuration)                      | Local harness profile `Code/User/mcp.json` under `~/Library/Application Support` on macOS or the config folder below. For the Copilot harness use `--host copilot`. |
| `windsurf` | [Windsurf Cascade](https://docs.devin.ai/windsurf/plugins/cascade/mcp)                                | `devin/mcp_config.json` in the config folder                                                                                                                        |
| `zed`      | [Zed](https://zed.dev/docs/reference/all-settings#context-servers)                                    | `zed/settings.json` in the config folder                                                                                                                            |
| `generic`  | [Other local stdio clients](https://modelcontextprotocol.io/docs/develop/connect-local-servers)       | Import `~/.umpire/portable/generic.json` manually                                                                                                                   |

The config folder is `~/.config` on macOS and Linux or `~/AppData/Roaming` on Windows. Check the preview paths. For another profile, custom settings location or remote environment, use `--host generic` where the server runs. Copy the printed command, arguments and environment into that client’s stdio configuration. Keep machine paths private.

**Unsloth Studio** — Use a local installation whose owner allows local command servers. Open **Settings → Apps, MCP & Skills → Add MCP → Open a config file**. Choose the printed file, review the command and select **Connect**. Enable Umpire’s tools and skills in the chat. If Studio misses a skill, import a ZIP of its entire folder under `~/.agents/skills/` on the same machine. Keep `references/` alongside `SKILL.md` so Studio can read the guides. The generated files contain local paths. Keep them private.

**Verify in the client** — `umpire doctor --host NAME` checks the portable files only. Reload the selected profile, open a fresh chat, check skill discovery and call `umpire_runtime_identity`. Check `umpire_capabilities` for the selected project before delivery. Only use tools and access the host actually provides. For implementation, use a real [private session reference](skills/umpire/references/tracking.md#plan-issues-and-milestones). Without inline apps use [browser setup](#open-setup-in-a-browser), `umpire dashboard` or `umpire verify`. A successful file check leaves live connections, permissions and native UI unverified.

**Update or resolve a conflict** — Setup reuses matching files and stops on a different skill or server definition. Back up the settings and inspect the differences. For an update, remove only the reviewed previous Umpire server entries and generated skill folders. Preserve custom content and journals. Install the selected CLI version, repeat setup for every affected host and refresh manual imports. Keep the previous runtime until all clients reconnect and report the intended build. Before recording an `agent:` session, update every client that shares the tracker. Older builds can only read Codex and Claude session references.

#### Connect another client

Preview `umpire setup --host generic`, then repeat with `--apply`. The file `~/.umpire/portable/generic.json` contains one server under `mcpServers.umpire`. Merge that entry into your private user settings. Keep the executable, ordered arguments and environment separate. Give concurrent clients distinct absolute `UMPIRE_DATA_DIR` paths. These are manual setup routes. Check each connection in its client.

- **Import JSON** in [JetBrains AI Assistant](https://www.jetbrains.com/help/ai-assistant/mcp.html) under **Model Context Protocol → Add → STDIO** or [QoderWork](https://docs.qoder.com/qoderwork/mcp-walkthrough) under **Add → Paste JSON Config**. [CodeBuddy CLI](https://www.codebuddy.ai/docs/cli/cli-reference) accepts `--mcp-config` with the generated file path.
- **Merge under `mcpServers`** in [Cline](https://docs.cline.bot/mcp/mcp-overview), [Verdent](https://www.verdent.ai/docs/verdent/core-features/mcp-integration), [Pi](https://github.com/earendil-works/pi/blob/main/packages/coding-agent/docs/mcp.md), [Antigravity](https://antigravity.google/docs/mcp/), [Auggie](https://docs.augmentcode.com/cli/integrations), [Qoder CLI](https://docs.qoder.com/cli/mcp-servers) or [Neovim with MCPHub](https://github.com/ravitemer/mcphub.nvim). [Amp](https://ampcode.com/docs/customize/mcp) uses the literal key `"amp.mcpServers"`.
- **Map the fields** to a named server in [Continue](https://docs.continue.dev/customize/deep-dives/mcp) (`mcpServers` list), [Hermes](https://github.com/NousResearch/hermes-agent/blob/main/skills/autonomous-ai-agents/hermes-agent/references/native-mcp.md) (`mcp_servers.umpire`), [Grok](https://docs.grok.com/build/features/mcp-servers) (`[mcp_servers.umpire]`) or [Mistral Vibe](https://docs.mistral.ai/vibe/code/cli/mcp-servers) (`[[mcp_servers]]`, name `umpire`, transport `stdio`). [Crush](https://github.com/charmbracelet/crush/blob/main/docs/integrations/01-mcps.md) uses `mcp add`, [Amazon Q Developer IDE](https://docs.aws.amazon.com/amazonq/latest/qdeveloper-ug/mcp-ide.html) offers a stdio form and [Emacs with mcp.el](https://github.com/lizqwerscott/mcp.el) uses `mcp-hub-servers`.
- **Check the installed host or extension** in Trae, legacy [Roo Code](https://github.com/RooCodeInc/Roo-Code-Docs/blob/main/docs/features/mcp/using-mcp-in-roo.mdx) and Sublime Text. Use the local command fields only if it supports stdio clients. For a shell or file-only agent such as [Aider](https://aider.chat/docs/usage/commands.html), load the appropriate installed `SKILL.md` as read-only context and run authorized CLI commands locally.

MCP provides tools. Skill discovery depends on the client. If the client uses a different skills folder, copy each complete generated skill directory there on the same machine and refresh it when you upgrade. If the client supports neither local commands nor stdio, run Umpire on the project machine.

### From the marketplace plugin

In a Codex or Claude Code chat with the plugin enabled, ask `$umpire install CLI`. You can also accept the CLI offer during `$umpire setup`. The host finds the plugin and [prepares a verified copy](skills/umpire/references/first-run.md#install-the-terminal-command) under `~/.umpire/cli`. With your permission, Bun installs `umpire`, `umpire-mcp` and `umpire-scoped-mcp` for your user account. Keep the copy while the CLI is installed.

In your project’s terminal, run the following commands.

```sh
umpire --version
umpire --help
umpire dashboard
```

If the shell cannot find a command, check that [Bun](#runtime-options) and the directory printed by `bun pm bin --global` are on your terminal PATH. A private plugin runtime can run in the host even when the terminal cannot find Bun. Repeat `$umpire install CLI` after updating the plugin. To remove the terminal commands, run `bun remove --global umpire`.

### Standalone guided verification

For [guided verification](skills/verify/references/guided-web.md#open-the-review), run `umpire verify --help`. To review a guide and recording, run this from a private folder outside the checkout with the files supplied by the author.

```sh
umpire verify review --guide guide.json --attempt attempt.json --session ./review-session
```

If you only need the terminal commands, you can [install the CLI archive](#install-from-a-release) without a coding host.

## Build from source

Use Git, Bun 1.4.4 and Node.js 24 or later. Contributor and host tests also use Python 3. Choose a directory outside your project’s checkout and keep it while a local marketplace registration points there. If you already cloned [Umpire](https://github.com/tomastech/umpire), run the last two commands from its root.

```sh
git clone https://github.com/tomastech/umpire.git
cd umpire
bun install --frozen-lockfile
bun run build
```

The build creates the plugin at `dist/plugin`. Stay in the checkout root and [register the local marketplace](#install-locally).

## Install from a release

When a [release](https://github.com/tomastech/umpire/releases) includes prebuilt archives, you can skip the source build. Replace `VERSION` with the release number. Match the exact asset name and version and verify that archive’s published checksum. Stop if the checksum is unavailable or differs.

- For **Codex or Claude Code**, extract `umpire-marketplace-VERSION.tgz` into an empty directory. Run the [local installation commands](#install-locally) there. Keep the directory for as long as the host uses it.
- For the **npm CLI** with automatic Bun installation, run `npm install -g /absolute/path/to/umpire-npm-VERSION.tgz` when this asset is available.
- For the **CLI with an existing Bun installation**, run `bun add --global /absolute/path/to/umpire-VERSION.tgz`. This installs `umpire`, `umpire-mcp` and `umpire-scoped-mcp` with their setup assets, browser views and workflow.

## Switch marketplace sources

Checkpoint affected delivery runs, resolve pending operations and verify claim releases before replacing a registration. Back up private runs, any bound journal and local edits outside host-managed directories. Removing a registration can delete cached files. Confirm the current plugin ID and installation scope before replacing a registration.

Install from the selected source. If the host uses a new data directory, [reuse the previous journal](skills/umpire/references/plugin.md#reuse-a-journal) before creating runs. Open a new session, confirm only one Umpire plugin is enabled and read a known run from the reused journal. Compare its ID, project, revision and last checkpoint. If the journal has no prior run, record that limitation.

## Optional integrations

For GitHub delivery, install Git and GitHub CLI, then sign in to GitHub CLI. Install `gh-stack` for stacked pull requests.

Automatic worktree closeout requires a POSIX host. Windows users can generate ticket-first names and manage the resulting worktrees with Git.

For Jira sync, install Atlassian CLI and sign in with `acli jira auth login`. [Atlassian CLI installation](https://developer.atlassian.com/cloud/acli/guides/install-acli/)

## Standalone browser dashboard

After you [install the terminal command](#install-the-terminal-command), run `umpire dashboard` from your project folder. Open the loopback address printed in the terminal. The board opens for the current Git checkout or, outside Git, the current folder.

- Run `umpire dashboard --project /absolute/path/to/project` to start on a different board. To switch projects, select the **Dashboard settings** gear after **Quick search**, then choose **Project** in the popover.
- Run `umpire dashboard --projects` to open the **Projects** picker. Select **Connected projects** when available or enter the absolute path in **Project folder**, then select **Open project**.
- Run `umpire dashboard --root /absolute/path/to/project` to confine the session to one project.
- The default port is 4173. Use `umpire dashboard --port 0` to select a free port.

Contributors can also run `bun run dashboard` from the Umpire source root.

Before editing, check **Dashboard settings** → **Sync settings**. Changes save in the selected project’s local tracker. With automatic sync, treat each eligible edit as a publication attempt. Verify the destination after saving.

- On a writable browser board, select **New task**, enter a nonblank **Title** and select **Save task**. If the save is unconfirmed, check the board before retrying.
- Open a task’s details. Use **Edit task** for **Title** and **Description**, **Claim task** or **Unassign task** for ownership, **Due date** for scheduling and **Stage** for status. Use the controls enabled for that task.
- The description editor saves Markdown. When formatted text is visible, select **Markdown** beside **Description** to edit the source. If the source field is already visible, edit it directly.
- The calendar above the board shows due dates for the displayed week and active filters. Use **Previous week**, **This week** or **Next week**. The **Needs Review** lane shows tasks awaiting review. Select **Archive** after **Upcoming** to view closed records across weeks under the current scope, assignee and search filters.

Press Ctrl+C in the terminal to stop the server.

## Install locally

From the Umpire source checkout or the extracted marketplace archive directory, run the two commands for your host in order.

| Host                                 | Add the local marketplace                   | Install Umpire                        |
| ------------------------------------ | ------------------------------------------- | ------------------------------------- |
| ChatGPT Work with Codex or Codex CLI | `codex plugin marketplace add "$PWD"`       | `codex plugin add umpire@umpire`      |
| Claude Code, source build            | `claude plugin marketplace add "$PWD/dist"` | `claude plugin install umpire@umpire` |
| Claude Code, extracted archive       | `claude plugin marketplace add "$PWD"`      | `claude plugin install umpire@umpire` |

If Claude Code previously registered the source checkout root, [switch marketplace sources](#switch-marketplace-sources) to `$PWD/dist` before applying a local build. The checkout root now selects the published plugin.

If you received a built plugin folder, you can load it for one Claude Code session. From the target project, run `claude --plugin-dir /absolute/path/to/plugin`.

Both marketplaces use the standard build. For experiments with plugin lifecycle hooks, `bun run build:hooks` creates `dist/plugin-with-hooks`. Codex CLI 0.171.0 skips lifecycle hooks declared by portable plugin manifests. [Codex 0.171.0 plugin loader](https://github.com/openai/codex/blob/rust-v0.171.0/codex-rs/core-plugins/src/loader.rs#L889-L899)

## Update the local plugin

If Codex lists both Git and local copies of `umpire`, `bun run plugin:apply` selects this checkout by catalog path. It checks the resulting installed bytes. Conflicting local registrations stop the update. To change registrations, follow [Switch marketplace sources](#switch-marketplace-sources). Check the installed version and folder in Claude Code after an update.

From the checkout registered as `umpire`, run `bun run plugin:apply` with `--args=codex` or `--args=claude` to update one authorized host. Omit the argument only when both updates are authorized. The task checks the selected registrations before building once and verifies each installed bundle. Open a new Codex chat after applying. In Claude Code, run `/reload-plugins` or open a new session.

From the change's worktree, run `bun run plugin:candidate codex` or `bun run plugin:candidate claude`. The command builds that checkout, installs it in a disposable host profile and checks the installed bytes and skill discovery. A committed candidate also prints `expectedRuntime` with its version, head and tree. You can keep using the current chat while you test the candidate.

After approval to replace the selected host installation, run `bun run plugin:candidate HOST --activate` from the clean checkout registered as `umpire`. Replace `HOST` with `codex` or `claude`. The command repeats the candidate check, updates that host's installed plugin and verifies the installed bundle digest. In the reloaded host, call `umpire_runtime_identity` with `expected` set to the receipt's `expectedRuntime`. A matching result identifies the runtime serving that chat. If the running server predates the `expected` argument, call the tool without arguments and compare its version, head and tree with the receipt.

For a manual update of a source installation, repeat the [build steps](#build-from-source).

- **Codex.** Run `codex plugin add umpire@umpire` again, then open a new Codex chat.
- **Claude Code.** Open a new session to load the rebuilt plugin from the same local folder. In an existing session, you can use `/reload-plugins`. [Claude Code plugin loading](https://code.claude.com/docs/en/plugins/loading#in-place-and-copied-plugins)

## First use

For a new machine or user profile, ask “Guide me through my first Umpire task.” The [first-run guide](skills/umpire/references/first-run.md) covers missing Bun, installation with approval and resuming after a sign-in or interrupted setup.

To share personal defaults across projects or work only in selected projects, use [private defaults and project activation](skills/umpire/references/preferences.md). Inspect the effective values and their sources with a setup preview.

Open a chat in the project where you want to use Umpire. Ask "Check Umpire readiness for this checkout." Umpire checks the machine, runs setup if needed, and resumes the readiness request.

- New projects default to **Local**. Choose **GitHub** or **Jira** for a default sync provider. Expand the row above **This machine** that starts with **Risk-based review** or **Review every change**. Set **Independent review** and the **Start Umpire in new project chats** checkbox.
- In a Git checkout, choose **Pull request delivery** under **GitHub workflows** for Local or Jira tracking without a GitHub Project. With the GitHub tracker, select **Project intake**, **Pull request delivery**, **Intake and delivery** or **Off**. Outside Git, leave workflows off.
- To [work locally with Jira](skills/umpire/references/setup.md#local-tasks-manual-jira-sync-and-github-pull-requests), choose **Local**, select **Jira** under **Optional task sync** and verify the site and project. Under **Sync mode on this machine**, choose **Manual — sync a selected task** and confirm **Destination**. You can sync an individual task or bind an existing ticket by key. Each machine starts with sync Off.
- Rerun setup and change a saved selection. Under **Changes to review**, compare the changed rows in the **Setting**, **Saved** and **Proposed** columns. Choose **Keep saved settings** to discard edits or **Override and apply** to confirm the changes. Changing the team tracker resets the proposed workflows and sync to Off until you select them again.
- In [**Verification tools**](skills/umpire/references/setup.md#review-verification-tools) below **This machine**, expand a tool’s name and status for setup help. Check Lean, Elan, Java, TLC, Playwright and project runners. Select **Set up verification in chat** for guidance. After an approved installation, select **Check again** beside **This machine** and inspect the updated badges. Tool detection and recipe discovery do not run project checks.
- To share team settings and verification procedures, review `.umpire/config.json` and `.umpire/project.md`. Commit approved shared files through the repository’s delivery workflow. Keep machine approvals private. Each clone needs its own local approval for GitHub writes. Linked worktrees share the clone's approval. On filesystems that provide a Git directory creation time and inode, the approval survives a change in the volume’s device number. Umpire carries a matching approval from earlier versions forward when it first reads it.
- If you choose automatic startup, setup adds a `SessionStart` hook to `.codex/hooks.json` and `.claude/settings.json`. Inspect the project’s `SessionStart` entry in Codex under `/hooks` or **Settings > Hooks**. In Claude Code, let the user decide whether to trust the workspace. Verify the startup instruction in a new project chat.

Claude Code loads agent profiles from the plugin. For Codex in a Git checkout, include project agent profiles in the `--repo` preview only when requested. Install them only after the user confirms that plan. Each host has a private journal directory. The [`$umpire setup` procedure](skills/umpire/references/setup.md) covers prerequisites, approval, startup, and journal reuse.

To inspect setup from the target project's terminal, run the installed CLI. Use `--tracker github` for the GitHub checks.

```sh
umpire setup --root "$PWD"
umpire doctor --root "$PWD" --tracker github
```

Setup previews changes by default. Doctor reports the prerequisites for each workflow and any checks still due. Use the [setup procedure's machine check](skills/umpire/references/setup.md#check-this-machine) to verify GitHub write access from the current chat.

## Connect the project dashboard

Run `$umpire setup` for the selected project. After local setup, choose **ChatGPT**, **Claude**, **Both** or **Skip for now**. You can add a connection on a later setup run. Both hosted dashboards are read-only, including with the legacy status-change flag. Use the local dashboard or CLI for authorized changes.

From a terminal, print the launch commands for the selected project. Use `chatgpt`, `claude`, or `both` as the value of `--dashboard`.

```sh
umpire setup --root "$PWD" --dashboard both
```

Hosted connections are read-only because their credentials identify the connection. Use the local dashboard or tracking CLI to change work under your operator identity. Existing server commands that include `--allow-status-changes` still start in read-only mode.

### ChatGPT

Configure an OpenAI Secure MCP Tunnel to start this stdio server. In ChatGPT Plugins, add a custom MCP server, choose **Tunnel**, and enter the paired tunnel ID. Choose **No authentication** only for the named stdio dashboard server behind the paired private tunnel. The private tunnel controls access. Select the connection in a chat. [Secure MCP Tunnel](https://developers.openai.com/api/docs/guides/secure-mcp-tunnels#connect-from-chatgpt)

```sh
/absolute/path/to/bun /absolute/path/to/plugin/runtime/scoped-server.js --dashboard /absolute/project
```

### Claude

On the machine with the selected project, set `UMPIRE_DASHBOARD_TOKEN` to a private random token of 32 to 256 URL-safe characters. Start the loopback MCP server.

```sh
/absolute/path/to/bun /absolute/path/to/plugin/runtime/scoped-server.js --dashboard /absolute/project --http 8765
```

Start the packaged HTTPS proxy on the same machine. Set the following variables in its process environment.

| Variable                       | Value                                                                                         |
| ------------------------------ | --------------------------------------------------------------------------------------------- |
| `UMPIRE_DASHBOARD_TOKEN`       | The loopback server's token                                                                   |
| `UMPIRE_DASHBOARD_PROXY_TOKEN` | A different private random token of 32 to 256 URL-safe characters                             |
| `UMPIRE_DASHBOARD_TLS_CERT`    | Absolute path to the certificate chain for the HTTPS hostname                                 |
| `UMPIRE_DASHBOARD_TLS_KEY`     | Absolute path to the matching private key                                                     |
| `UMPIRE_DASHBOARD_PROXY_BIND`  | Omit to listen on `127.0.0.1`. Set to `0.0.0.0` to accept connections on all IPv4 interfaces. |

```sh
/absolute/path/to/bun /absolute/path/to/plugin/runtime/scoped-server.js --dashboard-proxy planner.example.com 8765 8443
```

Route external HTTPS port 443 to the proxy's listen port over TLS, or use 443 as the listen port if your deployment permits it. Preserve the public hostname in the request. In Claude, add `https://planner.example.com/mcp` as a custom Web connector. If the account offers **Request headers**, select **No sign-in** and add the required `Authorization` header with `Bearer ` followed by the proxy token. Accounts without request-header support need an OAuth-capable MCP endpoint. Keep the loopback token in the local server and proxy environments. Supply only the distinct proxy token to the signed-in Claude connector. Keep both tokens outside the project. [Claude custom connectors](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp) · [Claude request headers](https://claude.com/docs/connectors/custom/add-unlisted#authenticate-with-request-headers)

### Verify the connection

In each connected host, enable Umpire and enter `$umpire dashboard`. Use a sample project before sharing a real one. Verify the project heading, **Board** and workload counts in the rendered planner. Record a text-only response separately. Filter by a known sample title and open its matching task, or select **Dashboard settings** → **Refresh workload** and verify the sample board returns.

## Hosted ChatGPT

Configure an OpenAI Secure MCP Tunnel on the machine that holds the checkout or saved report. Select one of these commands for the tunnel client and replace the paths with absolute paths on that machine.

```sh
/absolute/path/to/bun /absolute/path/to/plugin/runtime/scoped-server.js --checkout /absolute/repository --journal /absolute/private/umpire
/absolute/path/to/bun /absolute/path/to/plugin/runtime/scoped-server.js --report /absolute/private/report.umpire-run
```

The first command exposes readiness checks for one checkout. The second shares one saved report. In the ChatGPT workspace, add a custom MCP server, choose **Tunnel**, and select the paired tunnel. For `--checkout`, verify `umpire_checkout_readiness` and `umpire_checkout_report`. For `--report`, verify that only `umpire_shared_readiness` is exposed. Stop on any unexpected scope. [OpenAI connection guide](https://developers.openai.com/plugins/deploy/connect-chatgpt) · [Umpire readiness guide](skills/umpire/references/readiness.md)
