# Project profile

Use the current worktree root or the explicitly selected project directory outside Git. Read the project's `.umpire/project.md` for component ownership, tooling, project guides, review rules, publication controls and verification drivers. In a monorepo use repository-relative component paths.

## First-use check

Check `effective.active` in the setup preview. A private opt-out or an unselected project in project-only mode is inactive. If inactive and the user has not explicitly requested Umpire, return to the user's task without applying Umpire. When the user explicitly requests Umpire for this run, include `--for-this-run` in the preview and any confirmed apply. To change future runs, use the [private project activation command](preferences.md).

Resolve commands once for this installation. The guides use `umpire` for the CLI and sometimes omit that prefix. Pass each argument separately, including paths with spaces.

- **Portable skills** use the absolute command and resource root recorded by the installer. Check `umpire --version` against the snapshot’s `build.json`. For `umpire-scoped-mcp`, keep the same executable and flags and use `runtime/scoped-server.js` under that root in place of `runtime/cli.js`. If the snapshot is missing or differs, report the mismatch and offer to repair the installation. Never substitute a project executable.
- **Marketplace plugins** use the enabled plugin root in Codex or `CLAUDE_PLUGIN_ROOT` in Claude Code. For `umpire` and `umpire-scoped-mcp`, run `bun "<plugin-root>/runtime/cli.js"` and `bun "<plugin-root>/runtime/scoped-server.js"` respectively. Use the plugin's `runtime/bin/bun` (Windows `bun.exe`) when present. Otherwise use the executable accepted by [first-run setup](first-run.md#before-bun-can-run).
- **Hosts without a shell** can use MCP tools the operator enabled for the selected scope. [Check the server](#check-the-connected-server) when it offers identity, then use `umpire_setup` for a project preview when available. Honor private activation and workflow settings. Keep any action pending that requires missing setup evidence, shell access, a verified session or an unavailable tool. A tool listing grants no permissions.

For bundled helpers, set `UMPIRE_SKILL_ROOT` to the absolute resource root of the standalone CLI snapshot or the enabled plugin root. Check that it contains `scripts/claim.py`. If helpers need Bun on `PATH`, prepend its directory and preserve the inherited `PATH`. Run helpers from the selected checkout. Pass the selected component directory to setup. Setup resolves the Git worktree root for shared settings.

1. With CLI access, run `umpire setup --root <absolute-selected-directory>` on first use. In an active empty project, [choose a starter or setup in place](first-project.md#generate-the-selected-project) before writing setup files. Repeat the preview after generation. Read the applicable `componentWorkflow.sources` alongside the project profile. Follow the host's instruction precedence and invocation permissions. The inventory lists source files. Check actual skill execution and CI results separately. Repeat the preview after a change to the selected component, settings, profile or any listed workflow source. Review `profileRefresh.additions` for sources that the existing profile could reference. Check `componentWorkflow.incomplete` for discovery and `profileRefresh.incomplete` for profile additions. Consult the component's maintained guides for each incomplete inventory. If the marketplace runtime cannot start, follow [first-run setup](first-run.md#before-bun-can-run).
   When active and MCP is connected, [check the connected server](#check-the-connected-server) once per connection before using its tools or widgets.
2. For `needs-setup`, start [`$umpire setup`](setup.md). A legacy profile may contain project-specific instructions. Keep those instructions and collect the missing settings.
3. For `needs-profile`, use setup to restore the profile with the saved settings. If the configuration is invalid, report the problem and preserve the file.
4. For `configured`, reuse the returned settings and profile. For a GitHub Project or delivery write request, follow the [setup machine check](setup.md#check-this-machine) to verify write access and run doctor. For local planning, history and offline task or PR tracking, run `doctor --root <absolute-project-root> --tracker local` on first use. For other requests, run `doctor --root <absolute-project-root>` on first use. Recheck after a tool, account or remote changes.
5. For `needs-workflow-access`, use setup to approve the saved choices for this clone when the request needs GitHub writes. For a legacy GitHub configuration without `workflows`, collect the choices on first GitHub intake or delivery. Continue local planning and review directly.
6. Create and revise [task, pull request and milestone records](tracking.md) locally. Use this machine’s saved task sync mode and destination. Local tracking supports optional Jira or GitHub sync. Tracked GitHub intake and delivery require the GitHub tracker and corresponding workflow settings. With Local or Jira tracking, enable delivery for [standalone pull requests](standalone-pr.md). Jira sync uses Atlassian CLI for issues and milestones.

The inventory covers common source paths in the component and its ancestors. Follow additional rule files, skill routers and aliases named by the repository. Treat standalone Markdown skill entries as candidates and confirm that the host or team guide supports their invocation.

## Check the connected server

Read only `version` and `sourceRevision` from `build.json` in the active CLI snapshot or plugin root. Call `umpire_runtime_identity` in this chat with those two fields under `expected`. If the inventory is inaccessible, the revision is absent or an older server rejects the argument, call without arguments. Compare the returned version and, when both revisions are known, their head and tree. Older servers may omit the warning.

If versions differ or recorded revisions differ, warn once. Show the connected and installed versions and any differing short revisions. Reconnect the affected server, open a fresh Codex chat or reload the Claude Code plugin, then repeat the check. If the mismatch persists, check for a separate project server registration such as `[mcp_servers.umpire]`. Preserve settings and run history.

Stay quiet on a match. Missing evidence alone, including `matchesCandidate: false` with an unknown revision, cannot establish a mismatch. Keep local work available. Require a verified connection for [native widget evidence](fast-paths.md#browser-navigation-and-evidence).

## Shared settings

Include `.umpire/config.json` and `.umpire/project.md` in the project's authorized commit workflow. Include `.umpire/github-project` when setup saves a default GitHub Project. Setup alone never authorizes a commit. The configuration contains `schemaVersion`, `tracker`, `review` and the selected GitHub `workflows`. Project startup is recorded in the host settings files. Use explicit project setup to change the tracker or project mapping or to install or remove the SessionStart hook. Review configuration changes, including team review policy edits. Repeat the setup preview and doctor.

Use the profile for component owners, documentation paths, verification drivers and evidence locations. Record facts from maintained project guides. Exclude credentials, workstation paths and tool results from all shared setup files, including the configuration, profile, mapping and hooks.

For [security review](security-review.md), use the profile or its maintained guides to identify protected surfaces, approved security checks, safe fixture commands and stricter project controls.

Inspect the setup preview’s `verification` field for registered recipes, proposed commands and workflow files. [Review and validate a proposal](executable-verification.md#discover-and-validate-a-local-command) before registration. If a criterion needs an executable check, register the project driver. Run its fixture as described in [executable feature verification](executable-verification.md). The resulting receipt is evidence for that criterion.

## Reuse a project fast path

For a maintenance request naming a feature or control, run the [product control resolver](improve.md#resolve-a-known-product-control) in the selected checkout first. Use the fixture and native scenario for that revision. Collect fresh evidence. If no valid entry matches, use the project's full discovery procedure.

Look in `.umpire/fast-paths/` in the selected project. Match an entry's component and trigger to the task. Use the [fast-path resolver](improve.md) to evaluate configured conditions before you run a focused check. Inspect the current command, fixture, route, selected environment and prose fallback. Run the steps and collect fresh evidence.

If an entry is missing or stale, use the project's full procedure. Ordinary setup, verification, review and delivery leave learned shortcuts in session.

Use [improve](improve.md) when the user explicitly asks to learn fast paths from this session. The developer can review and commit the selected files to share them across worktrees and hosts. Keep credentials, private captures and session history outside shared project files.
