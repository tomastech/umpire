# Install Umpire

## Guided installation

In a project chat, ask the coding host to install Umpire from this repository and guide you through setup. If you already installed the plugin, run `$umpire setup`.

The installing agent should follow these steps.

1. Identify the current host and check its enabled plugins. Reuse an existing installation and its packaged guide.
2. Ask before installing software. For a new installation, [add the Git marketplace](#install-from-the-distribution-branch) and install Umpire. If the host cannot find Bun, follow [the runtime setup](#runtime-options). Verify that the plugin is enabled.
3. Run the installed [`$umpire setup` command](skills/umpire/references/setup.md) in the selected project. If installation needs a fresh chat, give the user the single instruction **Open this project in a new chat and run `$umpire setup`**. If the current chat has no local folder access, continue in a coding host that does.
4. Verify the selected workflow and resume the original request. Keep sign-in in the provider or terminal. Never paste credentials into chat.

### Open setup in a browser

When inline apps are unavailable, run `bun <plugin-root>/runtime/cli.js setup-ui --root /absolute/project/path` with the resolved runtime. Open the private loopback URL it prints on this machine. Keep the terminal running until finished, then press Ctrl+C. The link gives access to setup for that folder. Keep it private. Return to the coding host to verify host-specific permissions and startup.

## Runtime options

The prebuilt plugin bundles its JavaScript libraries. You can reuse compatible Bun or let the [first-run helper](skills/umpire/references/first-run.md#before-bun-can-run) install a checksum-verified copy for Umpire alone. The private marketplace option works without changing your shell profile. Refresh that local copy when upgrading. If you prefer a shared runtime, follow the [Bun installation guide](https://bun.com/docs/installation).

If you need the prebuilt plugin before setting up Bun, run `git clone --depth 1 --branch marketplace https://github.com/tomastech/umpire.git` in an empty directory. Use `umpire/dist/plugin` as the plugin root for the first-run helper.

## Install from the distribution branch

The `marketplace` branch contains both host catalogs and the prebuilt plugin. Run the two commands for your host in order.

| Host        | Add the Git marketplace                                           | Install the plugin                    |
| ----------- | ----------------------------------------------------------------- | ------------------------------------- |
| Codex       | `codex plugin marketplace add tomastech/umpire --ref marketplace` | `codex plugin add umpire@umpire`      |
| Claude Code | `claude plugin marketplace add 'tomastech/umpire#marketplace'`    | `claude plugin install umpire@umpire` |

Open a new project chat and run `$umpire setup`.

## Build from source

Use Git, Bun 1.4.4, Node.js 24 or later and Python 3. Choose a permanent location outside your project's checkout. If you already cloned [Umpire](https://github.com/tomastech/umpire), run the last two commands from its root.

```sh
git clone https://github.com/tomastech/umpire.git
cd umpire
bun install --frozen-lockfile
bun run build
```

The build creates the plugin at `dist/plugin`. Stay in the checkout root and [register the local marketplace](#install-locally).

## Install from a release

When a [release](https://github.com/tomastech/umpire/releases) includes prebuilt archives, you can skip the source build. Replace `VERSION` with the release number and verify the download against the release checksum before installation.

- For **Codex or Claude Code**, extract `umpire-marketplace-VERSION.tgz` into an empty directory. Run the [local installation commands](#install-locally) there. Keep the directory for as long as the host uses it.
- For the **command line**, run `bun add --global /absolute/path/to/umpire-VERSION.tgz`. This installs `umpire`, `umpire-mcp` and `umpire-scoped-mcp` with their setup assets, browser views and workflow.

## Switch marketplace sources

Pause active delivery sessions. Back up private runs, any bound journal and local edits outside host-managed directories. Removing a registration can delete cached files. Confirm the current plugin ID and installation scope before replacing a registration.

Install from the selected source. If the host uses a new data directory, [reuse the previous journal](skills/umpire/references/plugin.md#reuse-a-journal) before creating runs. Open a new session, confirm only one Umpire plugin is enabled and check an existing run.

## Optional integrations

For GitHub delivery, install Git and GitHub CLI, then sign in to GitHub CLI. Install `gh-stack` for stacked pull requests.

Automatic worktree closeout requires a POSIX host. Windows users can generate ticket-first names and manage the resulting worktrees with Git.

For Jira sync, install Atlassian CLI and sign in with `acli jira auth login`. [Atlassian CLI installation](https://developer.atlassian.com/cloud/acli/guides/install-acli/)

## Standalone browser dashboard

Run `bun run dashboard` to open the current project’s board. Open **Dashboard settings** and use **Project** to switch between connected projects. Pass `--project /absolute/path/to/project` to start on another board, or `--projects` to choose a connected project or enter a folder.

Run `bun run dashboard --root /absolute/path/to/project` from this checkout and open the loopback address printed in the terminal. From an installed plugin, run `bun /path/to/plugin/runtime/cli.js dashboard --root /absolute/path/to/project`. The port defaults to 4173. Use `--port 0` to select a free port.

Use **New task** to add work, then open a task to edit its description, assignee, due date or status. The description editor saves Markdown. Select **Markdown** to edit the source. The calendar shows scheduled work, **Needs Review** shows tasks awaiting review, and **Archive** contains closed work. Changes are saved in the selected project’s local Umpire tracker. Press Ctrl+C in the terminal to stop the server.

## Install locally

From the Umpire source checkout or the extracted marketplace archive directory, run the two commands for your host in order.

| Host                                 | Add the local marketplace              | Install Umpire                        |
| ------------------------------------ | -------------------------------------- | ------------------------------------- |
| ChatGPT Work with Codex or Codex CLI | `codex plugin marketplace add "$PWD"`  | `codex plugin add umpire@umpire`      |
| Claude Code                          | `claude plugin marketplace add "$PWD"` | `claude plugin install umpire@umpire` |

If you received a built plugin folder, you can load it for one Claude Code session. From the target project, run `claude --plugin-dir /absolute/path/to/plugin`.

Both marketplaces use the standard build. For experiments with plugin lifecycle hooks, `bun run build:hooks` creates `dist/plugin-with-hooks`. Codex CLI 0.171.0 skips lifecycle hooks declared by portable plugin manifests. [Codex 0.171.0 plugin loader](https://github.com/openai/codex/blob/rust-v0.171.0/codex-rs/core-plugins/src/loader.rs#L889-L899)

## Update the local plugin

If Codex lists both Git and local copies of `umpire`, the apply task selects this checkout by catalog path. It checks the resulting installed bytes. Conflicting local registrations stop the update. To change registrations, follow [Switch marketplace sources](#switch-marketplace-sources). Check the installed version and folder in Claude Code after an update.

From the checkout registered as `umpire`, run `bun run plugin:apply` to rebuild once and update Codex and Claude Code. The task checks both marketplace registrations before building and verifies the installed bundle in each host. To update one host, pass `--args=codex` or `--args=claude`. Open a new Codex chat after applying. In Claude Code, run `/reload-plugins` or open a new session.

From the change's worktree, run `bun run plugin:candidate codex` or `bun run plugin:candidate claude`. The command builds that checkout, installs it in a disposable host profile and checks the installed bytes and skill discovery. A committed candidate also prints `expectedRuntime` with its version, head and tree. You can keep using the current chat while you test the candidate.

After accepting the change, run the same command with `--activate` from the clean checkout registered as `umpire`. It repeats the candidate check, updates that host's installed plugin and verifies the installed bundle digest. In the reloaded host, call `umpire_runtime_identity` with `expected` set to the receipt's `expectedRuntime`. A matching result identifies the runtime serving that chat. If the running server predates the `expected` argument, call the tool without arguments and compare its version, head and tree with the receipt.

For a manual update of a source installation, repeat the [build steps](#build-from-source).

- **Codex.** Run `codex plugin add umpire@umpire` again, then open a new Codex chat.
- **Claude Code.** Open a new session to load the rebuilt plugin from the same local folder. In an existing session, you can use `/reload-plugins`. [Claude Code plugin loading](https://code.claude.com/docs/en/plugins/loading#in-place-and-copied-plugins)

## First use

For a new machine or user profile, ask “Guide me through my first Umpire task.” The [first-run guide](skills/umpire/references/first-run.md) covers missing Bun, installation with approval and resuming after a sign-in or interrupted setup.

To share personal defaults across projects or work only in selected projects, use [private defaults and project activation](skills/umpire/references/preferences.md). Inspect the effective values and their sources with a setup preview.

Open a chat in the project where you want to use Umpire. Ask "Check Umpire readiness for this checkout." Umpire checks the machine, runs setup if needed, and resumes the readiness request.

- New projects default to Local. Choose GitHub or Jira if the project needs a default sync provider. Set the review policy and whether Umpire should start automatically in new chats. With Local or Jira tracking, enable **Pull request delivery** to open and monitor GitHub pull requests without a GitHub Project. With the GitHub tracker, select intake, delivery, both, or neither.
- To [work locally with Jira](skills/umpire/references/setup.md#local-tasks-manual-jira-sync-and-github-pull-requests), choose **Local**, select **Jira** under **Optional task sync** and choose **Manual**. You can sync an individual task or bind an existing ticket by key. Each machine starts with sync Off.
- Rerun setup to compare **Saved** and **Proposed** settings. Choose **Keep saved settings** to discard edits or **Override and apply** to confirm the changes. Changing the team tracker resets the proposed workflows and sync to Off until you select them again.
- Open [**Verification tools**](skills/umpire/references/setup.md#review-verification-tools) to check Lean, Elan, Java, TLC, Playwright and project runners. Expand a tool for setup help. Choose **Set up verification in chat** for guidance, then **Check again** after installing tools. Setup lists recipes and proposed checks without running project code.
- Check in `.umpire/config.json` and `.umpire/project.md` to share team settings and verification procedures. Each clone needs its own local approval for GitHub writes. Linked worktrees share the clone's approval. On filesystems that provide a Git directory creation time and inode, the approval survives a change in the volume’s device number. Umpire carries a matching approval from earlier versions forward when it first reads it.
- If you choose automatic startup, setup adds a `SessionStart` hook to `.codex/hooks.json` and `.claude/settings.json`. Review the hook in Codex under `/hooks` or **Settings > Hooks**. In Claude Code, accept workspace trust. Then open a new chat.

Claude Code loads agent profiles from the plugin. In Codex, setup can install the profiles into the project. Each host has a private journal directory. The [`$umpire setup` procedure](skills/umpire/references/setup.md) covers prerequisites, approval, startup, and journal reuse.

To inspect setup from the target project's terminal, run the installed CLI. Use `--tracker github` for the GitHub checks.

```sh
bun /absolute/path/to/plugin/runtime/cli.js setup --root "$PWD"
bun /absolute/path/to/plugin/runtime/cli.js doctor --root "$PWD" --tracker github
```

Setup previews changes by default. Doctor reports the prerequisites for each workflow and any checks still due. Use the [setup procedure's machine check](skills/umpire/references/setup.md#check-this-machine) to verify GitHub write access from the current chat.

## Connect the project dashboard

Run `$umpire setup` for the selected project. After local setup, choose **ChatGPT**, **Claude**, **Both**, or **Skip for now**. You can add a connection on a later setup run. Each hosted dashboard is read-only by default.

From a terminal, print the launch commands for the selected project. Use `chatgpt`, `claude`, or `both` as the value of `--dashboard`.

```sh
bun /absolute/path/to/plugin/runtime/cli.js setup --root "$PWD" --dashboard both
```

Hosted connections are read-only because their credentials identify the connection. Use the local dashboard or tracking CLI to change work under your operator identity. Existing server commands that include `--allow-status-changes` still start in read-only mode.

### ChatGPT

Configure an OpenAI Secure MCP Tunnel to start this stdio server. In ChatGPT Plugins, add a custom MCP server, choose **Tunnel**, and enter the paired tunnel ID. Choose **No authentication** in the connector form for this server. The private tunnel controls access. Select the connection in a chat. [Secure MCP Tunnel](https://developers.openai.com/api/docs/guides/secure-mcp-tunnels#connect-from-chatgpt)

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

Route external HTTPS port 443 to the proxy's listen port over TLS, or use 443 as the listen port if your deployment permits it. Preserve the public hostname in the request. In Claude, add `https://planner.example.com/mcp` as a custom Web connector. If the account offers **Request headers**, select **No sign-in** and add the required `Authorization` header with `Bearer ` followed by the proxy token. Accounts without request-header support need an OAuth-capable MCP endpoint. Keep both tokens outside the project and enter the proxy token in the signed-in Claude setup form. [Claude custom connectors](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp) · [Claude request headers](https://claude.com/docs/connectors/custom/add-unlisted#authenticate-with-request-headers)

### Verify the connection

In each connected host, enable Umpire and enter `$umpire dashboard`. Verify that the planner appears in the conversation, then search, open a task, or use **Refresh**. Use a project with sample tasks when testing the connection before sharing a real project.

## Hosted ChatGPT

Configure an OpenAI Secure MCP Tunnel on the machine that holds the checkout or saved report. Select one of these commands for the tunnel client and replace the paths with absolute paths on that machine.

```sh
/absolute/path/to/bun /absolute/path/to/plugin/runtime/scoped-server.js --checkout /absolute/repository --journal /absolute/private/umpire
/absolute/path/to/bun /absolute/path/to/plugin/runtime/scoped-server.js --report /absolute/private/report.umpire-run
```

The first command exposes readiness checks for one checkout. The second shares one saved report. In the ChatGPT workspace, add a custom MCP server, choose **Tunnel**, and select the paired tunnel. Review the tools it exposes. [OpenAI connection guide](https://developers.openai.com/plugins/deploy/connect-chatgpt) · [Umpire readiness guide](skills/umpire/references/readiness.md)
