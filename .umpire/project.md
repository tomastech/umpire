# Umpire project profile

Use the [contributor guides](../docs/README.md) when changing Umpire itself. They include the product lifecycle, inspector design and project verification commands.

For Umpire UI changes, start with the [interface design guide](../docs/DESIGN.md). Follow its links to the affected surface and reuse its shared controls and theme styles.

For changes to Verify, the verification library, guided review, Inspect or regression evidence, [continue the guided verification work](guided-verification.md). Use that handoff for the local Print Studio fixture, ownership boundaries, recovery paths and checks.

For Fieldnotes, web sandbox prompts or authenticated browser journeys, use the [Fieldnotes sandbox](../apps/sandbox/README.md). Start the requested mode from this checkout and open its private link in the requesting chat’s integrated browser. Keep the session alive for the user.

## Route the first request

Use the following defaults for this repository, including the first request after project startup. When the user asks for an ongoing bug hunt, a selected fix queue, product planning or guided teammate review, follow the [session routes](../skills/umpire/SKILL.md#choose-a-workflow) for that scope.

| Request                                                                                               | Umpire route                                                                                                                                                            |
| ----------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Bump only the Umpire patch version and publish or merge the release                                   | Use the [patch release fast path](#patch-release-fast-path).                                                                                                            |
| Make repository edits to code, tests, configuration or documentation                                  | Intake then delivery. During intake, look for an existing issue before creating one.                                                                                    |
| Publish an explicitly requested standalone or direct PR without a GitHub tracking target              | [Standalone PR delivery](../skills/umpire/references/standalone-pr.md). Keep work tied to a GitHub issue, milestone or Project tracked.                                 |
| Implement a named GitHub issue or resume its delivery                                                 | Delivery. Check project membership, ownership and eligibility before implementation.                                                                                    |
| Triage or refine the backlog                                                                          | Intake only. Stop after reporting the verified backlog changes.                                                                                                         |
| Explain, plan, audit, propose edits without applying them, check readiness or work locally by request | Use local planning, review or readiness checks. For setup or improvement, use the main skill’s matching procedure. Write to a tracker only within the authorized scope. |

Before tracked work, check the enabled workflows and call the connected `umpire_capabilities` tool for this checkout. Run `doctor --root ABS --request MODE --host-writes STATUS` with the checkout’s absolute path, selected mode (`intake`, `delivery` or `intake-then-delivery`) and observed host status. Use `enabled` only for `writesEnabled: true` on this checkout, `disabled` for false and `unavailable` for a missing tool or mismatched checkout. Require `request.ready` to be true. Resolve the GitHub project through [scope selection](../skills/umpire/references/select-project.md). Use the verified primary checkout for tracker-only intake. Before source edits, reserve the task. Create an isolated worktree from fetched main or resume the recorded one. If a required check fails, report the failed check and stop before editing. Resume at that gate when access is restored. Switching an already tracked task to local work requires an explicit user request.

Local task and PR tracking, history and the dashboard preview work offline in this project. Save progress under the existing local ID. Resume provider publication and claimed delivery after verifying connectivity, scope, ownership and the current remote state.

## Pull request and release automation

For an authorized single PR from this repository, use the [PR template and helper](../docs/pr-flow.md) from the recorded delivery checkout. After the version PR merges, use the [release template and helper](../docs/release-flow.md) from the verified main commit. Preview first. Monitor one process through the selected stage, stop on a hold or failure and resume with the same private state. Keep authorization, claims, review and acceptance checks in force.

## Patch release fast path

A release request alone must leave benchmarks and the README unchanged. For an explicit **benchmark and release** request, publish first, then follow the [manual benchmark procedure](../benchmarks/README.md#what-runs-and-when) for that tag. A benchmark request alone never authorizes publication.

Select [standalone delivery](../skills/umpire/references/standalone-pr.md) before GitHub Project discovery when the request is solely to increment Umpire's current patch version and publish or merge it. Only rebuild and replace an installed plugin if the user requests that host update. Verify the accepted revision first. Use tracked delivery when the request names an issue, milestone or Project, or includes other changes.

Reserve the release and affected area before editing. Freeze the comparison base at fetched main. If the release checkout needs dependencies, run `bun install --frozen-lockfile`. In the reserved worktree, run `bun scripts/release.mjs --worktree`. If the diff contains anything beyond the single `package.json` patch increment, leave this fast path and route the actual change. Review the notes and the version-only diff, run the publication check and commit the bump on the reserved branch. From the clean checkout, run `bun scripts/verify-release.mjs BASE_SHA`. The check requires exactly one patch increment in `package.json`, builds the bundle, checks both host manifests and the inventory, and exercises both packaged MCP version handshakes. Record the receipt and apply the project's review policy. List target branch and repository requirements. Run uncovered checks and retain results with their revision.

Use the [version PR template](../scripts/templates/version-pr.json) with `bump` set to `patch` and both commit SHAs. The [PR helper](../docs/pr-flow.md#prepare-a-delivery) selects the Onboarding checks from the diff and the hosted results. Keep the generated gates.

Merge only with the user's authorization and after the required branch checks and approvals pass. For a requested Codex source installation replacement, verify that the accepted tree reached main and confirm the registered catalog path. Fast-forward that checkout’s clean main to the verified merge and rebuild there. Keep the distribution’s marketplace branch separate. Run `codex plugin add umpire@umpire` and `bun run test:codex --existing-profile` from that checkout. Confirm the reported version, source revision and enabled skills.

## Contributor setup

Use the [Nx workspace projects](../docs/development.md#workspace-projects) to select the owning app or library. Start with the matching verification recipe and cover each remaining requirement. Run `bun run check` for Biome and module boundaries, `bun run typecheck` for TypeScript, and `bun run test:e2e` for the packaged browser journeys. Use the [distribution procedure](../docs/development.md#package-and-distribute-a-release) for CLI or marketplace packaging.

During explicit Umpire setup for this source checkout, show `bun install --frozen-lockfile && bun run setup:formal` and identify any Homebrew installs needed for missing Java or Elan. With installation authority, run the command from the project root to install dependencies and prepare the pinned Lean and TLC tools. Record unavailable tools. Use the [formal verification prerequisites](../docs/formal-verification.md#prerequisites) for host requirements and manual setup.

## Verification recipes

For a committed change, run `bun scripts/affected-checks.mjs BASE_SHA` with the full comparison SHA. For `domains`, `docs`, `verification` or `release-helper`, add `--run` to run the [affected checks](../docs/development.md#affected-checks) or select `affected` in the PR helper. Review the selected files against the acceptance criteria and check uncovered scenarios separately. Keep the patch release fast path for a version-only patch. For `full`, use the owning recipes below and full CI. Reuse matching local receipts on resume. Never substitute local results for a required hosted check.

For a product report, start with the [feature map](../skills/umpire/references/improve.md#find-and-maintain-feature-checks). After building, run `bun dist/plugin/runtime/cli.js feature-map --root "$PWD" --check` and inspect the Markdown view with `--markdown`. Add `--base SHA` to see affected features and fallback inputs. Confirm changed scenarios with their native tests. Run [paired discovery benchmarks](../benchmarks/README.md#feature-discovery-and-verification) only on request.

Use the saved [source Markdown](fast-paths/source-docs-check.json) and [Codex install discovery](fast-paths/codex-install-discovery.json) recipes for their stated criteria. For README and supported screenshot changes, the affected docs checks include the [packaged content check](../docs/development.md#verification). Run it separately for eligible INSTALL, capability map or description edits. Route other assets to their owning checks. Confirm the running Codex revision before collecting native widget evidence.

Apply [security review](../skills/umpire/references/security-review.md) to dashboard UI and HTTP access, MCP tools, provider data, configuration, hooks and bundled skills. Use the runtime and Playwright fixtures with disposable tracking data and loopback servers. Run `bun run test` for the runtime suite and `bun run test:e2e` for browser boundary changes. For skill or hook changes, build the selected revision and run `bun run test:codex` and `bun run test:claude` in disposable profiles. Verify changed hooks and native interactions separately in each affected installed host.

| Component                   | Change                              | User action                                                                             | Expected observation                                                                                                                                                                                                                |
| --------------------------- | ----------------------------------- | --------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Local setup CLI             | First use or repeated profile setup | Save a hand-edited profile and reapply setup. Preview setup in a separate empty project | The returned and saved profile match the hand-edited text exactly. Preview creates no profile.                                                                                                                                      |
| Hosted dashboard connection | Setup choices or proxy transport    | Build the plugin and run the dashboard connection recipe against disposable projects    | New projects default to **Local**. Expect launch commands for the selected hosts only. **Skip for now** leaves hosted connections unconfigured. The HTTPS proxy serves the project planner only after it verifies the bearer token. |
| Embedded views              | Shared Umpire palette               | Build the plugin and run the MCP app palette recipe                                     | The dashboard, inspector and workload summary contain the shared light and dark palette, fonts and mascot. The dashboard also includes its wordmark and lane illustrations.                                                         |
| Worktree cleanup            | Enrollment, planning or removal     | Run the worktree cleanup recipe with disposable Git worktrees                           | A complete opted-in run can remove its own worktree. Ineligible candidates and branches are preserved.                                                                                                                              |
| Concurrent delivery         | Claim batching and checkout starts  | Run the concurrency pilot against disposable Git remotes                                | One writer wins the shared issue. Unrelated tasks progress, losing attempts leave no partial claims, and readback recovers a lost response.                                                                                         |

```umpire-recipes
[{"id":"profile-preservation","driver":"scripts/verify-project-profile.mjs"},{"id":"dashboard-connection","driver":"scripts/verify-dashboard-connection.mjs"},{"id":"dashboard-e2e","driver":"scripts/verify-dashboard-e2e.mjs"},{"id":"mcp-app-palette","driver":"scripts/verify-mcp-app-palette.mjs"},{"id":"worktree-cleanup","driver":"tests/test_worktree_cleanup.py"},{"id":"dashboard-workload","driver":"scripts/verify-dashboard-workload.mjs"},{"id":"concurrent-delivery","driver":"scripts/verify-concurrent-delivery.py"},{"id":"adoption","driver":"scripts/verify-adoption.py"}]
```

For `profile-preservation`, require `custom profile preserved` in `delivery` and `no profile written` in the negative scenario `preview`. Run both after you change setup or the CLI. The driver invokes the target checkout's CLI and reads the resulting file from a disposable directory.

For `dashboard-connection`, the delivery scenario expects `dashboard setup and HTTPS proxy verified`. The `proxy-boundaries` control expects `dashboard proxy boundaries verified`. Build the selected checkout before running this recipe. Use a separate hosted chat observation to verify inline rendering.

For `dashboard-workload`, build the selected checkout first. The recipe reads a disposable 101-item project through the packaged dashboard and expects `paged workload and scoped detail verified`. In the rendered app, check due dates for the displayed week, membership in **Overdue** and **Upcoming**, and closed records in **Archive**. Close task details with Escape and verify focus returns to the invoking card.

Use the [dashboard E2E fast path](fast-paths/dashboard-e2e.json) for existing read-only Chromium assertions when no `fallbackOn` path changed. Otherwise run the full dashboard suite, check changed integration contracts and add journeys for uncovered behavior. Install the project's Playwright Chromium. The `dashboard-e2e` recipe builds the target checkout and exercises its read-only preview with an isolated tracker in the `chromium` environment. The delivery scenario expects `dashboard preview journeys and visual checks passed`. The negative scenario `outside-week` expects `next week excludes the dated task`. Use the [browser verification guide](../docs/development.md#preview-and-test-the-dashboard) for commands and artifacts.

For a focused Chromium review, match the trigger, control, fixture, environment and expected outcome. Include the specified observations in the review assignment. If the mapping is stale or a `fallbackOn` path changed, use that entry’s fallback.

- [Recover from a failed project switch](fast-paths/dashboard-project-switch.json). Verify **Could not open** and Studio A’s task. Retry and confirm only Studio B’s task appears. Switch back to restore Studio A’s board.
- [Filter a large team and restore keyboard focus](fast-paths/dashboard-team-picker.json). At 320 CSS px wide, open **+110** and select **Engineer 110**. Verify only that task remains. Reopen, confirm the owner is pressed and press Escape to return focus to **+110**.
- [Follow the inline PR link after native review is declined](fast-paths/inline-pr-link-fallback.json). Reject the fixture host’s native Code Review request. Verify the next request opens the same PR’s GitHub URL. Check actual desktop behavior separately.

For `mcp-app-palette`, build the selected checkout first. Require one passing `packaged MCP apps include the shared Umpire palette, fonts and artwork` test from `runtime/tests/dashboard.test.ts`. A filter that selects no tests fails verification. Expect `shared Umpire palette packaged in dashboard, inspector and workload-summary`. Verify `setup` and `work-item` separately when in scope. Render each affected view in light and dark with the same data and viewport. Check text, focus indicators, logo and applicable illustrations against the shared theme styles.

For `worktree-cleanup`, the delivery scenario expects `worktree cleanup verified`. The `legacy` control expects `legacy worktrees retained`.

For `concurrent-delivery`, the `delivery` and `pilot` scenarios expect `concurrent delivery verified` in the `disposable-git` environment. Run `python3 -B scripts/verify-concurrent-delivery.py` for the full report with cohort counts, claim latency and Git exchanges.

Run the `adoption` recipe for changes to merge queue proof, rollout observations or team pilot reporting. The delivery scenario expects `queue rollout and pilot controls verified`. The `negative` scenario expects `incomplete group artifact and pilot evidence held`.
