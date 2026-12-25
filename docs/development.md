# Developing and verifying Umpire

Use [semantic commit subjects](../skills/umpire/references/pull-requests.md#write-commit-subjects) for Umpire commits, pull request titles and squash commits.

## Plugin version

Set the release version in [package.json](../package.json). Run `bun run plugin:candidate codex` or `bun run plugin:candidate claude` to exercise the worktree in a disposable profile. The candidate receipt identifies the tested artifact and provides the expected runtime identity for the next chat. Follow [Update the local plugin](../INSTALL.md#update-the-local-plugin) to activate and verify an accepted build.

## Workspace projects

Run `bun x nx show projects` to list the workspace and `bun x nx graph` to inspect its dependencies. The CLI, browser entry and MCP servers live in [apps](../apps). The [runtime](../runtime) owns delivery, tracking and setup. [Shared contracts](../libs/shared/contracts) supply schemas to the runtime and [widgets](../runtime/ui). The [plugin](../plugin) assembles those projects and the [model workflow](../workflow) for both hosts.

The root `umpire` project owns repository-wide boundary checks, tests, and [benchmarks](../benchmarks/README.md#run-and-compare).

Two demo apps provide editable walkthroughs. The [voting-board film](../apps/voting-board-demo/README.md) shows the delivery loop in 30 seconds. The five-minute [Umpire in Codex walkthrough](../apps/umpire-codex-demo/README.md) follows intake, delivery and review across three chats. Each app has its own Nx contact-sheet and video targets.

Use `bun x nx run cli:build`, `mcp:build`, `dashboard:build` or `widgets:build` to build individual components in `dist/apps/PROJECT`. Use `bun run build` to assemble the complete plugin with its shared assets. Run `bun run check` for Biome and the scope and layer rules. Shared contracts can depend only on shared utilities. Widgets can use UI and utility libraries. Apps compose public exports. TypeScript 7 checks application sources. TypeScript 6 supplies the compiler API that Nx lint uses.

Run the full suite for changes to a starter's own `project.json`. Nx excludes those embedded project definitions from its graph so that generated Angular and React projects can use the same names.

The dashboard and inline work-item widget share the same board and card presentation. The widgets target emits `work-item.html`, `workload-summary.html` and `inspector.html`. The browser target emits `dashboard.html` and its standalone host bridge. The MCP server serves each packaged view at its resource URI.

## Package and distribute a release

Choose a patch by default. For a requested minor or major release, use tracked delivery and pass `--minor` or `--major` to preparation. The helper increments the selected component and resets lower components to zero. Keep the [patch fast path](../.umpire/project.md#patch-release-fast-path) limited to patch-only work.

- **Umpire delivery** uses the clean reserved worktree at fetched main. Run `bun scripts/release.mjs --worktree` with GitHub CLI signed in. Review the suggested commit message, check the staged version change and message for publication, then commit on that branch. The helper leaves the primary checkout on main.
- **Maintainers working directly** can run `bun run plugin:release` from clean, up-to-date main with GitHub CLI signed in. It creates a `release/vVERSION` branch and commits the bump with the merged pull requests in the body.

Before opening the pull request, run `bun scripts/verify-release.mjs BASE_SHA` from the clean release checkout. Append `minor` or `major` for the corresponding release. Use the original main SHA as the base. The verifier rejects unrelated changes and checks both packaged hosts.

If Umpire holds the notes, inspect the included pull request titles privately. Correct unsafe titles and retry. After approving the exact text for its destination, repeat preparation with the same options and `--reviewed DIGEST` for the commit or `bun scripts/release.mjs notes BASE_SHA --reviewed DIGEST` for the release. For a held Actions run, dispatch the same revision again with its release digest in `reviewed`. Changed notes need a fresh review. Credentials always block publication.

After merging the bump, run **Draft GitHub release** in Actions on `main` with the full SHA of the merged version commit. You can also run `gh workflow run release.yml --ref main -f revision=MERGED_SHA`. Select the same increment or pass `-f bump=minor` or `-f bump=major`. The default is **patch**. The workflow verifies the bump, rebuilds both download archives from that revision, and attaches them to a `vVERSION` draft. Review and publish the draft in GitHub Releases. The draft's notes are collected from GitHub, so they also work after a squash merge.

Wait for the draft workflow to finish. Review the [benchmark assets](../benchmarks/README.md#what-runs-and-when) alongside both archives. Confirm their revision and bundle digest and include each report in the distribution attachment review. If the agent job skipped, check its summary before interpreting the missing report.

From a clean release checkout, run `bun run pack`. It emits a Git marketplace directory at `dist/marketplace/`, an archive of both catalogs and the plugin at `dist/umpire-marketplace-VERSION.tgz`, and a Bun-installable CLI and MCP package at `dist/umpire-VERSION.tgz`.

Stage new skills, agent templates and plugin assets before building. In a Git checkout the recursive copies include only tracked paths. Builds from source archives have no Git index and rely on filename exclusions, so use a clean checkout for distribution. Inspect the built files and both archives for private content, including screenshots and metadata. Rebuild if the plugin inventory changes before packaging.

### Release verification

Use [scoped publication](../skills/umpire/references/publication.md#coordinate-a-release) for a combined release. For the approved version-only scope use the first line of the suggested message. Keep the generated notes for release review. Use the [PR verification runner](../skills/umpire/references/choose-check.md#resume-an-expensive-check) once on the committed source for each required check.

The Verify job defaults to the full suite. For a byte-exact version increment over a verified main commit, it runs the package verifier instead. For a matching squash merge it checks the delivered build and revision against the full PR result. Missing or ambiguous evidence selects full verification. Onboarding still tests all platforms. The release workflow checks both host handshakes and packages the selected merge. Pass `bump=minor` for a minor release.

### Publish the marketplace branch

The `marketplace` branch contains both host catalogs, the license and the prebuilt plugin. Keep it in a dedicated checkout. For an existing release, use `git worktree add --track -b marketplace ../umpire-marketplace origin/marketplace` if you have no local distribution branch. Keep the worktree clean and update it with `git -C ../umpire-marketplace pull --ff-only origin marketplace`.

For an existing distribution, run `bun run plugin:marketplace` from clean main. This uncached Nx target builds and checks the catalogs, plugin hashes and source revision. Inspect the reported tree and packaged files. An unchanged build needs no new commit. If the version conflicts, prepare a new release before publishing.

Run `bun run plugin:marketplace:local` to fast-forward the clean distribution worktree by one packaging commit. Run `bun run plugin:marketplace:publish` to publish that commit to origin. Publish also works directly after preview. It checks remote main and the marketplace parent. If the push is interrupted, inspect the remote tip and repeat the same command. Resolve any divergence before retrying.

### Verify the installation

Test the [Git marketplace commands](../INSTALL.md#install-from-the-distribution-branch) in disposable Codex and Claude Code profiles. Check the installed plugin against the release build. For source changes, also verify the [local installation](../INSTALL.md#install-locally) in a clean checkout.

Before publishing archives, extract `umpire-marketplace-VERSION.tgz` into an empty directory. Verify the version, source commit and tree in `dist/plugin/build.json`. Repeat the host checks with this directory as the local marketplace. Test the [CLI archive](../INSTALL.md#install-from-a-release) in an isolated profile.

## Verification

### Guided project setup

Build the plugin and run `bun x playwright test --grep @umpire-setup --project chromium` for the inline and loopback journeys. The embedded host exercises the packaged MCP server on the Local path and supplies synthetic provider events for Jira. The host must enforce app-only tool visibility and keep confirmation metadata private. The one-use token binds the project and revision. A raw protocol client can issue both calls, so expose the coding server only to trusted local hosts. Check native rendering separately in a fresh project chat. Run `bun test --timeout 30000 runtime/tests/guided-setup.test.ts runtime/tests/setup-transport.test.ts runtime/tests/onboarding.test.ts` for the shared preview, confirmation and legacy CLI paths.

For a manual check, run `bun dist/plugin/runtime/cli.js setup-ui --root /absolute/disposable/folder`. Confirm that preview creates no project files, select Local and apply once. Reopen setup and check that it preserves the profile. For a conflict test, open a second preview before applying the first. The older preview must request a refresh. Stop the server after testing.

The [`$umpire setup` procedure](../skills/umpire/references/setup.md) owns host guidance. Both views use [guided setup](../runtime/guided-setup.ts) and the [project setup command](../runtime/project-setup.ts). Keep provider login in the provider. Treat tool discovery, authentication, destination access and write approval as separate observations. Exercise private runtime installation in a disposable home with no Bun on PATH before changing the pinned release or host manifests.

For a frozen change limited to packaged README or INSTALL prose, the capability map PNG, or existing marketplace description fields, run `bun scripts/verify-packaged-content.mjs BASE_SHA`. It checks the entire diff, formatting, packaged links, both host manifests, and the packaged asset bytes. Use `--hooks` separately when the hooks bundle is in scope. Run the relevant host smoke or rendering check when acceptance requires that host. If the diff changes runtime, build logic, package wiring or dependencies, use the affected component checks.

Run `bun run check` from the source directory for Biome lint, formatting and code actions. Run `bun run lint` to check lint and code actions without checking formatting. Both commands respect Git ignore rules for generated output. Lint warnings are advisory.

Each build checks local Markdown links and heading references in the source tree and again in the assembled bundle. Run `bun run typecheck` to check TypeScript and `bun run test` for the full Biome check, build and test suite. The tests use temporary Git repositories and start localhost HTTP fixtures. The dashboard proxy tests use `openssl` to generate a temporary TLS certificate.

After you build a clean revision, run `bun run test:codex` and `bun run test:claude`. They install in disposable profiles and report the host version, discovered skills, bundle digest and build revision. Codex also tests validation and readiness. Claude checks the MCP connection. These checks use zero model turns.

After an authorized reinstall, run `bun run verify:plugin /absolute/path/to/installed/plugin` to compare the installed files with the standard bundle. This check reads the artifact without starting a host. For discovery in the active Codex profile, run `bun run test:codex --existing-profile`. It starts an app server for discovery without installing a plugin or starting a chat. Use a fresh real session for trusted startup or model behavior.

Before native widget replay, call `umpire_runtime_identity` in the chat that will open the widget. Compare its version, head and tree with the intended bundle inventory. Refresh the connection if that identity is missing or different. Readback of a running server and observation of the native interaction are separate checks.

Both builds record source and package link results in `build.json`. Attach that inventory or the smoke result to the reviewed revision. Repeat a link check if its input changes.

Follow the [formal verification prerequisites](formal-verification.md#prerequisites) to prepare the optional toolchains. Run these checks from the source checkout.

- `bun run verify:operations` explores the bounded operation model.
- `bun run verify:tla` runs the normal TLC model and checks the replay counterexample.
- `bun run verify:lean` checks the acceptance proof and compares the results with the runtime.

Use the [PR verification recorder](../skills/umpire/references/pull-requests.md#record-and-publish-verification) for checks run at the submitted commit. For Lean, report the theorem, 40 runtime vectors and negative control. For TLC, report the normal model and expected replay counterexample. Record the browser or release scenario and a shareable artifact link when available.

When GitHub's Verify workflow runs, open its run summary to see the individual steps, including Lean and TLC, and download the Playwright JSON report. The Actions revision and the submitted PR head are listed separately because a pull request build can test a synthetic merge commit.

## Benchmark intake and delivery

Get the latest results, saved baseline and commands for comparing releases. [Umpire benchmarks](../benchmarks/README.md)

## Preview and test the dashboard

For development or annotation in Codex Desktop, run `bun run dashboard --port 0` and open the printed URL in the integrated browser of the testing chat. The board opens for the current checkout. Pass `--project /absolute/path/to/project` to open another project or `--projects` to start in the project picker. Use `--root /absolute/path/to/project` for a session confined to one project. Set `UMPIRE_TRACKING_HOME` and `XDG_STATE_HOME` to disposable directories when testing writes or selection.

From the Umpire source checkout, run `bun install --frozen-lockfile` and `bun run preview`. Open the printed localhost URL in a browser. The preview reads the current project's tracker through the packaged dashboard. Use `bun run preview --project /absolute/path/to/project --port 0` to select another project and a free port. Press Ctrl-C to stop it.

Install the pinned browsers once with `bun x playwright install chromium webkit`. Run `bun run test:e2e` to build and exercise the packaged UI. Playwright starts its own preview on a free port and seeds a disposable tracker. Chromium covers the board, pinned project picker and PR links through a fixture host bridge. It captures the board at 320, 768, 1440 and 1920 CSS pixels and compares the empty review lane with its baseline. WebKit checks the packaged appearance switch in a blank document.

Inspect `dist/e2e/report.json` and the screenshots in `dist/e2e/results`. A standalone dashboard recipe uses `dist/e2e/runs/` by default. A frozen delivery reports a private `artifactsDirectory` next to its receipt ID, with separate files for each trial. A failed browser test retains a trace. Open it with `bun x playwright show-trace <path-to-trace.zip>`. For a deliberate visual change, inspect the expected, actual and diff images before accepting a baseline update. Ordinary verification preserves the baseline.

The initial lane baseline was captured on macOS arm64 with Playwright 1.65.1's bundled Chromium, a device scale of 1 and the light theme. Linux runners can install Chromium and its system dependencies with `bun x playwright install --with-deps chromium`. Check rendering differences against the project’s reference environment before approving new pixels.

Use [Umpire Verify](../skills/verify/SKILL.md) to apply this workflow to another web project. The project supplies the preview, journeys and fixtures. For a frozen dashboard delivery, bind the [registered dashboard recipe](../.umpire/project.md#verification-recipes) and run it once to produce both browser evidence and the criterion receipt.

## Compare delivery routes

Use the [automated agent comparison](../benchmarks/README.md#paired-agent-comparison) for fixed tasks with and without Umpire. For a broader project evaluation, use the following matched protocol.

Use representative feature, bug-fix and maintenance tasks from the target project. Run the previous Umpire version and the new version in separate disposable checkouts. Start each pair at the same commit. Keep the model, tools, instructions, target environment and acceptance checks fixed. Alternate the run order. Withhold the original fix and the evaluator's checks from both runs.

Record the time to verified handoff. For an unsuccessful run, record the time to stop. Use the same time limit for both routes. Have a reviewer score anonymized results against known defects and incorrect blocking findings. Record measured model cost in US dollars. Use null if the provider cannot report cost.

Run `node scripts/compare-routes.mjs /absolute/path/to/pairs.json` from the source checkout. The file contains an array of pairs. Each pair has an `id`, `work`, full Git `base` SHA, `model`, `tools` and `checks`. Give each pair a `baseline` and a `routed` observation with these fields:

```json
{
	"verified": true,
	"elapsedSeconds": 240,
	"costUSD": null,
	"missedDefects": [],
	"incorrectBlocks": []
}
```

The example shows the input format. The report groups results by work type. It compares time only for pairs where both routes reached verified handoff. It includes failed attempts in defect counts and total cost.

## Validation when changing coordination

From the standalone Umpire source directory, run `PYTHONDONTWRITEBYTECODE=1 python3 -m unittest discover -s tests -v`. The tests use isolated local bare Git remotes. They check competing claims, incorrect tokens, renewal, release and transfer to a successor. They also check independent resources, remote failures, retention of main and expiry without takeover. They do not exercise a live GitHub ruleset or native session delivery.

Test two sessions under the same login claiming one task. Test separate tasks that share an area and two intake runs that discover the same missing issue. Test a lost push response and a lease that expires during a check. Test an owner that stops while it waits for a HITL merge. Simulate an owner crash and a transfer message that arrives before release. Include a worktree that belongs to another stack and a host without peer messaging.

In each case, make sure that only the current owner can write to the resource. Independent work can continue.

## Host selection and delivery checks

Test a verified saved project, a one-run explicit override, and a missing, closed, or unlinked default. Verify that a resumed run keeps its recorded project. For cases that require a choice, test an asynchronous question tool and a host without a question tool. Test one project and several projects. Supply the project, issue and mode explicitly in one case.

Leave the required choice unanswered in another. Examine the default for an unanswered optional preference. Test an issue that becomes blocked while the user is choosing. Verify intake-only mode and a run limited to one issue. Use fixtures or read-only discovery for these checks. Each case must select a valid scope or stop before a write.

Make sure that delivery continues after you publish the first child or create a draft parent while eligible work remains. Verify a two-pull-request GitHub Stack with an accepted lower dependency and a single child with `stack: null`. Test a missing remote stack for multiple children, a changed head or base, an expired claim and missing HITL evidence. Check pending and failed asynchronous integration.

Examine the aggregate parent and the default HITL handoff. Test [autonomous authority cases](../skills/umpire/references/autonomous.md) for workers without merge permission, revoked permission and a main branch that requires a queue. Apply a one-issue limit only when the user requests it. Use fixtures or read-only records for merge checks.

## Runtime and package checks

Test with disposable repositories, fixed helper transports and real child processes. Test incorrect identities, stale source, ambiguous evidence and loss of ownership. Check output limits, time limits and cancellation. Test crash recovery, duplicate or conflicting operations and uncertain outcomes. Protocol/package tests must launch copied artifacts outside the checkout. Fixtures and SDK smoke tests do not prove live GitHub protections, named-role dispatch, trusted hooks or real MCP Apps-host rendering.
