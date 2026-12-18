# Project profile

Use the current worktree root or the explicitly selected project directory outside Git. Both coding hosts read the project's `.umpire/project.md` for component ownership, tooling, project guides, review rules, publication controls and verification drivers. In a monorepo use repository-relative component paths.

## First-use check

In the setup preview, check `effective.active`. A private project opt-out or an unselected project in project-only mode is inactive. For automatic startup or unrelated work, return to the user's task without applying Umpire. When the user explicitly requests Umpire for this run, include `--for-this-run` in the setup preview and any confirmed apply. To change future runs, use the [private project activation command](preferences.md).

Pass the selected component directory to setup. Setup resolves the Git worktree root for shared settings. Outside Git, use the selected project directory. On Codex, use the installed plugin root. On Claude Code, use `CLAUDE_PLUGIN_ROOT`. If the plugin includes a private runtime, use its `runtime/bin/bun` (Windows `bun.exe`) for every Umpire command. Otherwise use compatible Bun on PATH or resolve it through [first-run setup](first-run.md#before-bun-can-run).

Preserve the inherited `PATH` when using an absolute Bun executable. If helpers need Bun on `PATH`, prepend its directory (for example `PATH="$plugin_root/runtime/bin:$PATH"`). Replacing `PATH` can hide installed verification tools.

1. On first use, run `bun <plugin-root>/runtime/cli.js setup --root <absolute-selected-directory>`. In an active empty project, [choose a starter or setup in place](first-project.md#generate-the-selected-project) before writing setup files. Repeat the preview after generation. Read the applicable `componentWorkflow.sources` alongside the project profile. Follow the host's instruction precedence and invocation permissions. The inventory lists source files. Check actual skill execution and CI results separately. Repeat the preview when the target component or relevant configuration changes. Review `profileRefresh.additions` for sources that the existing profile could reference. If `incomplete` is true, consult the component's maintained guides directly. If Bun cannot start, follow [first-run setup](first-run.md#before-bun-can-run).
2. For `needs-setup`, start [`$umpire setup`](setup.md). A legacy profile may contain project-specific instructions. Keep those instructions and collect the missing settings.
3. For `needs-profile`, use setup to restore the profile with the saved settings. If the configuration is invalid, report the problem and preserve the file.
4. For `configured`, reuse the returned settings and profile. For a GitHub Project or delivery write request, follow the [setup machine check](setup.md#check-this-machine) to verify write access and run doctor. For local planning, history and offline task or PR tracking, run `doctor --root <absolute-project-root> --tracker local` on first use. For other requests, run `doctor --root <absolute-project-root>` on first use. Recheck after a tool, account or remote changes.
5. For `needs-workflow-access`, use setup to approve the saved choices for this clone when the request needs GitHub writes. For a legacy GitHub configuration without `workflows`, collect the choices on first GitHub intake or delivery. Continue local planning and review directly.
6. Create and revise [task, pull request and milestone records](tracking.md) locally. Use this machine’s saved task sync mode and destination. Local tracking supports optional Jira or GitHub sync. Tracked GitHub intake and delivery require the GitHub tracker and corresponding workflow settings. With Local or Jira tracking, enable delivery for [standalone pull requests](standalone-pr.md). Jira sync uses Atlassian CLI for issues and milestones.

The inventory covers common source paths in the component and its ancestors. Follow additional rule files, skill routers and aliases named by the repository. Treat standalone Markdown skill entries as candidates and confirm that the host or team guide supports their invocation.

## Shared settings

Check in `.umpire/config.json` and `.umpire/project.md`. The configuration contains `schemaVersion`, `tracker`, `review` and the selected GitHub `workflows`. Check in `.umpire/github-project` when setup saves a default GitHub Project. Project startup is recorded in the host settings files. Use explicit project setup to change the project mapping or to install or remove its SessionStart hook. Use setup to change the shared tracker. Review changes to the configuration, including any team review policy edits. Run the setup preview and doctor again.

Use the profile for component owners, documentation paths, verification drivers and evidence locations. Record facts from maintained project guides. Keep credentials, workstation paths and tool results out of both files.

For [security review](security-review.md), use the profile or its maintained guides to identify protected surfaces, approved security checks, safe fixture commands and stricter project controls.

Inspect the setup preview’s `verification` field for registered recipes, proposed commands and workflow files. [Review and validate a proposal](executable-verification.md#discover-and-validate-a-local-command) before registration. If a criterion needs an executable check, register the project driver. Run its fixture as described in [executable feature verification](executable-verification.md). The resulting receipt is evidence for that criterion.

## Reuse a project fast path

For a maintenance request that names a feature or control, try the [product control resolver](improve.md#resolve-a-known-product-control) in the selected checkout. Use its revision's fixture and native scenario, and collect fresh evidence.

Look in `.umpire/fast-paths/` in the selected project. Match an entry's component and trigger to the task. Use the [fast-path resolver](improve.md) to evaluate configured conditions before you run a focused check. Inspect the current command, fixture, route, selected environment and prose fallback. Run the steps and collect fresh evidence.

If an entry is missing or stale, use the project's full procedure. Ordinary setup, verification, review and delivery leave learned shortcuts in session.

Use [improve](improve.md) when the user explicitly asks to learn fast paths from this session. The developer can review and commit the selected files to share them across worktrees and hosts. Keep credentials, private captures and session history outside shared project files.
