# Umpire project profile

Use the [contributor guides](../docs/README.md) when changing Umpire itself. They include the product lifecycle, inspector design and project verification commands.

For Umpire UI changes, start with the [interface design guide](../docs/DESIGN.md). Follow its links to the affected surface and reuse its shared controls and theme styles.

## Route the first request

Use the following defaults for this repository, including the first request after project startup. When the user asks for an ongoing bug hunt, a selected fix queue, product planning or guided teammate review, follow the [session routes](../skills/umpire/SKILL.md#choose-a-workflow) for that scope.

| Request                                                                                               | Umpire route                                                                                                   |
| ----------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Bump only the Umpire patch version and publish or merge the release                                   | Use the [patch release fast path](#patch-release-fast-path).                                                   |
| Create or change code, tests, configuration or documentation, such as “fix this bug” or “create docs” | Intake then delivery. During intake, look for an existing issue before creating one.                           |
| Publish an explicitly requested standalone or direct pull request                                     | [Standalone PR delivery](../skills/umpire/references/standalone-pr.md). Use the selected repository and scope. |
| Implement a named GitHub issue or resume its delivery                                                 | Delivery. Check project membership, ownership and eligibility before implementation.                           |
| Triage or refine the backlog                                                                          | Intake only. Stop after reporting the verified backlog changes.                                                |
| Explain, plan, review, check readiness or explicitly work locally                                     | Use the corresponding local procedure. Use the main skill’s setup and improve procedures for those requests.   |

Before editing for a tracked change, check the enabled workflows, call the connected `umpire_capabilities` tool for this checkout, and run doctor for the selected mode. Resolve the GitHub project through [scope selection](../skills/umpire/references/select-project.md). Use the verified primary checkout for tracker-only intake. Reserve the task and create or resume an isolated worktree from fetched main before source edits. If a required check fails, report the failed check and stop before editing. Resume at that gate when access is restored. Switching an already tracked task to local work requires an explicit user request.

Local task and PR tracking, history and the dashboard preview work offline in this project. Save progress under the existing local ID. Resume provider publication and claimed delivery after verifying connectivity, scope, ownership and the current remote state.

## Patch release fast path

Select [standalone delivery](../skills/umpire/references/standalone-pr.md) before GitHub Project discovery when the request is solely to increment Umpire's current patch version and publish or merge it. A request for a local rebuild and replacement can follow the release. Use tracked delivery when the request names an issue, milestone or Project, or includes other changes.

Reserve the release and affected area before editing. Freeze the comparison base at fetched main. If the release checkout needs dependencies, run `bun install --frozen-lockfile`. In the reserved worktree, run `bun scripts/release.mjs --worktree`. Review the notes and the version-only diff, run the publication check and commit the bump on the reserved branch. From the clean checkout, run `bun scripts/verify-release.mjs BASE_SHA`. The check requires exactly one patch increment in `package.json`, builds the bundle, checks both host manifests and the inventory, and exercises both packaged MCP version handshakes. Record the receipt and apply the project's review policy. If the diff widens, return to the configured route before publication. Run any additional checks the project requires.

Merge only with the user's authorization and after the required branch checks and approvals pass. For a requested Codex replacement, verify that the accepted tree reached main. Fast-forward the clean main of the configured marketplace checkout to the verified merge and rebuild there. Run `codex plugin add umpire@umpire` and `bun run test:codex --existing-profile` from that checkout. Confirm the reported version, source revision and enabled skills.

## Contributor setup

Use the [Nx workspace projects](../docs/development.md#workspace-projects) to select the owning app or library. Run `bun run check` for Biome and module boundaries, `bun run typecheck` for TypeScript, and `bun run test:e2e` for the packaged browser journeys. Use the [distribution procedure](../docs/development.md#package-and-distribute-a-release) for CLI or marketplace packaging.

During explicit Umpire setup for this source checkout, run `bun install --frozen-lockfile && bun run setup:formal` from the project root. This installs the repository dependencies, provisions missing Java and Elan through Homebrew, and prepares the pinned Lean and TLC tools. Use the [formal verification prerequisites](../docs/formal-verification.md#prerequisites) for host requirements and manual setup.

## Verification recipes

Use the saved [source Markdown](fast-paths/source-docs-check.json) and [Codex install discovery](fast-paths/codex-install-discovery.json) recipes for their stated criteria. Use the [packaged content check](../docs/development.md#verification) for bundled copy or lifecycle image changes. Confirm the running Codex revision before collecting native widget evidence.

Apply [security review](../skills/umpire/references/security-review.md) to dashboard UI and HTTP access, MCP tools, provider data, configuration, hooks and bundled skills. Use the runtime and Playwright fixtures with disposable tracking data and loopback servers. Run `bun run test` for the runtime suite and `bun run test:e2e` for browser boundary changes. Check the packaged Codex and Claude Code artifacts when changing skill or hook behavior.

| Component                   | Change                              | User action                                                                          | Expected observation                                                                                                                        |
| --------------------------- | ----------------------------------- | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Local setup CLI             | First use or repeated profile setup | Run profile setup against an empty project or one with a hand-edited profile         | A second setup keeps the existing content. A preview in an empty project creates no profile.                                                |
| Hosted dashboard connection | Setup choices or proxy transport    | Build the plugin and run the dashboard connection recipe against disposable projects | Setup keeps Local by default and emits launch commands. The HTTPS proxy serves the project planner only after it verifies the bearer token. |
| Embedded views              | Shared Umpire palette               | Build the plugin and run the MCP app palette recipe                                  | Both packaged MCP apps contain the shared light and dark palette.                                                                           |
| Worktree cleanup            | Enrollment, planning or removal     | Run the worktree cleanup recipe with disposable Git worktrees                        | A complete opted-in run can remove its own worktree. Ineligible candidates and branches are preserved.                                      |
| Concurrent delivery         | Claim batching and checkout starts  | Run the concurrency pilot against disposable Git remotes                             | One writer wins the shared issue. Unrelated tasks progress, losing attempts leave no partial claims, and readback recovers a lost response. |

```umpire-recipes
[{"id":"profile-preservation","driver":"scripts/verify-project-profile.mjs"},{"id":"dashboard-connection","driver":"scripts/verify-dashboard-connection.mjs"},{"id":"dashboard-e2e","driver":"scripts/verify-dashboard-e2e.mjs"},{"id":"mcp-app-palette","driver":"scripts/verify-mcp-app-palette.mjs"},{"id":"worktree-cleanup","driver":"tests/test_worktree_cleanup.py"},{"id":"dashboard-workload","driver":"scripts/verify-dashboard-workload.mjs"},{"id":"concurrent-delivery","driver":"scripts/verify-concurrent-delivery.py"},{"id":"adoption","driver":"scripts/verify-adoption.py"}]
```

The delivery scenario expects `custom profile preserved`. The negative scenario `preview` expects `no profile written`. Run both after you change setup or the CLI. The driver invokes the target checkout's CLI and reads the resulting file from a disposable directory.

For `dashboard-connection`, the delivery scenario expects `dashboard setup and HTTPS proxy verified`. The `proxy-boundaries` control expects `dashboard proxy boundaries verified`. Build the selected checkout before running this recipe. Use a separate hosted chat observation to verify inline rendering.

For `dashboard-workload`, build the selected checkout first. The recipe reads a disposable 101-item project through the packaged dashboard and expects `paged workload and scoped detail verified`. Check calendar, queues, archive and focus in the rendered app.

For browser-visible changes to the board, select the [dashboard E2E fast path](fast-paths/dashboard-e2e.json). Install the project's Playwright Chromium. The `dashboard-e2e` recipe builds the target checkout and exercises its read-only preview with an isolated tracker in the `chromium` environment. The delivery scenario expects `dashboard preview journeys and visual checks passed`. The negative scenario `outside-week` expects `next week excludes the dated task`. Use the [browser verification guide](../docs/development.md#preview-and-test-the-dashboard) for commands and artifacts.

For a focused Chromium review, select the matching journey. Each entry describes the fixture, the observed state to include in the review assignment, and when to run broader checks.

- [Recover from a failed project switch](fast-paths/dashboard-project-switch.json)
- [Filter a large team and restore keyboard focus](fast-paths/dashboard-team-picker.json)
- [Follow the inline PR link after native review is declined](fast-paths/inline-pr-link-fallback.json)

For `mcp-app-palette`, build the selected checkout first. The recipe expects `shared Umpire palette packaged in both MCP apps`. Check the rendered views separately in light and dark.

For `worktree-cleanup`, the delivery scenario expects `worktree cleanup verified`. The `legacy` control expects `legacy worktrees retained`.

For `concurrent-delivery`, the `delivery` and `pilot` scenarios expect `concurrent delivery verified` in the `disposable-git` environment. Run `python3 -B scripts/verify-concurrent-delivery.py` for the full report with cohort counts, claim latency and Git exchanges.

For changes to integration, rollout observation or pilot reporting, run the `adoption` recipe. The delivery scenario expects `queue rollout and pilot controls verified`. The `negative` scenario expects `incomplete group artifact and pilot evidence held`.
