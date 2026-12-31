# Developing and verifying Umpire

Use the Node.js LTS version in [`.node-version`](../.node-version) for development. CI reads the same file before switching to any historical revision. The published CLI still supports Node.js 24 and later.

Use [semantic commit subjects](../skills/umpire/references/pull-requests.md#write-commit-subjects) for Umpire commits, pull request titles and squash commits.

The prebuilt CLI, MCP servers, dashboard, one-shot assistance and delivery helpers run on Bun. npm installation and the durable workflow worker use Node.js 24 or later. GitHub delivery adds Git and authenticated GitHub CLI. Formal checks use the selected project's [proof tools](formal-verification.md#prerequisites).

Python 3 runs contributor fixtures, host checks, benchmarks and release checks. The nine Python helper implementations in the source checkout remain compatibility references. The plugin ships Bun implementations and small forwarders for existing Python callers. Use `umpire --help` for direct helper commands. After changing one, run its port tests and the matching Python reference cases. Check mixed-version clients with disposable remotes.

## Plugin version

Set the release version in [package.json](../package.json). Run `bun run plugin:candidate codex` or `bun run plugin:candidate claude` to exercise the worktree in a disposable profile. The receipt identifies the tested artifact. For a committed candidate, compare its `expectedRuntime` version, source head and tree with the serving runtime in the next chat. Follow [Update the local plugin](../INSTALL.md#update-the-local-plugin) to activate and verify an accepted build.

## Workspace projects

Run `bun x nx show projects` to list the workspace and `bun x nx graph` to inspect its dependencies. The CLI, browser entry and MCP servers live in [apps](../apps). The [runtime](../runtime) owns delivery, tracking and setup. [Shared contracts](../libs/shared/contracts) supply schemas to the runtime and [widgets](../runtime/ui). The [plugin](../plugin) assembles those projects and the [model workflow](../workflow) for both hosts.

The root `umpire` project owns repository-wide boundary checks, tests, and [benchmarks](../benchmarks/README.md#run-and-compare).

Use `bun x nx run PROJECT:build` to build one component in `dist/apps/PROJECT`. Replace `PROJECT` with `cli`, `mcp`, `dashboard` or `widgets`. Use `bun run build` to assemble the complete plugin with its shared assets. Run `bun run check` for Biome and the scope and layer rules. Shared contracts can depend only on shared utilities. Widgets can use UI and utility libraries. Apps compose public exports. TypeScript 7 checks application sources. TypeScript 6 supplies the compiler API that Nx lint uses.

Run `bun run test` from the repository root for changes to a starter's own `project.json`. Nx excludes those embedded project definitions from its graph so that generated Angular and React projects can use the same names.

The dashboard and inline work-item widget share the same board and card presentation. The widgets target emits `inspector.html`, `setup.html`, `work-item.html` and `workload-summary.html`. The browser target emits `dashboard.html` and its standalone host bridge. The MCP server serves each packaged view at its resource URI.

## Audit npm dependencies

The [dependency audit workflow](../.github/workflows/audit.yml) runs on pull requests to `main`, pushes to `main` and every Monday. Run it manually to check new advisories. Each job reports separately and fails on any advisory or registry error.

- **CLI** packs the current checkout and generates a temporary consumer lockfile from the npm archive with install scripts disabled. The audit includes the optional Bun packages. It covers the npm dependency graph, so review bundled code separately.
- **Starter jobs** check the lockfiles in `workspace`, `workspace-angular` and `workspace-react` under `skills/umpire/assets`, including development tools. Run `npm audit --package-lock-only --include=dev --include=optional` in the affected starter to reproduce a finding. After updating its lockfile, generate the project and run its [verification steps](../skills/umpire/references/first-project.md).

## Package and distribute a release

Use the [PR helper](pr-flow.md) to deliver the source and version PRs. After the version commit reaches main, use the [release helper](release-flow.md) to prepare the draft and publish the approved artifacts. Add `--verify-downloads` for [optional installation checks](release-flow.md#optional-download-checks). Both templates support an offline preview and a bounded wait for GitHub Actions.

For a requested version increment with no specified level, choose patch. For a requested minor or major release, use tracked delivery and pass `--minor` or `--major` to preparation. The helper increments the selected component and resets lower components to zero. Keep the [patch fast path](../.umpire/project.md#patch-release-fast-path) limited to patch-only work.

- **Umpire delivery** uses the clean reserved worktree at fetched main. Run `bun scripts/release.mjs --worktree` with GitHub CLI signed in. Review the suggested message. For an approved version-only pair, use its first line as the commit subject and review the notes separately. Stage only the version change. Check the index and exact message for publication, then commit on that branch. The helper leaves the primary checkout on main.
- **Maintainers working directly** can run `bun run plugin:release` from clean, up-to-date main with GitHub CLI signed in. It creates a `release/vVERSION` branch and commits the bump with the merged pull requests in the body.

Before opening the pull request, run `bun scripts/verify-release.mjs BASE_SHA` from the clean release checkout. Append `minor` or `major` for the corresponding release. Use the original main SHA as the base. The verifier rejects unrelated changes and checks both packaged hosts.

If Umpire holds the notes, inspect the included PR titles privately. Obtain authority for any provider edits, then regenerate and recheck the notes after corrections. Once the designated operator approves the exact digest for its destination, repeat preparation with the same options and `--reviewed DIGEST` for the commit or `bun scripts/release.mjs notes BASE_SHA --reviewed DIGEST` for the release. For a held Actions run, dispatch the same revision again with its release digest in `reviewed`. Changed notes need a fresh review. Credentials always block publication.

After merging the bump, use the [release helper](release-flow.md) to reuse the verified build. The operator can [authorize the generated distribution in advance](release-flow.md#authorize-the-generated-distribution-in-advance) for the selected revision, notes, workflow outputs and marketplace destination. The helper checks the successful workflow attempt, archive digests and Git tree. With that approval and matching evidence, skip the separate manual review below. Keep npm authorization separate.

For manual publication, run **Draft GitHub release** in Actions on `main` with the full SHA of the merged version commit. You can also run `gh workflow run release.yml --ref main -f revision=MERGED_SHA`. Select the same increment or pass `-f bump=minor` or `-f bump=major`. The default is **patch**. The workflow verifies the bump, builds the download archives from that revision and attaches them to a `vVERSION` draft. Keep the release in draft until the workflow finishes and the asset review below passes. Publish in GitHub Releases only after the operator authorizes the exact notes and files.

Wait for the draft workflow to finish. Review all three archives and their SHA-256 digests, the exact source revision and release notes. Complete the [marketplace update](#publish-the-marketplace-branch) before publishing the GitHub release. Publishing runs the delivery timer. [npm publication](#publish-the-npm-package) requires a separate decision. If the user also requests benchmarks, follow the [manual release benchmark procedure](../benchmarks/README.md#what-runs-and-when) for the published tag. Verify the attached report before dispatching the [README refresh](../benchmarks/README.md#readme-release-summary).

From a clean release checkout, run `bun run pack`. It emits a Git marketplace directory at `dist/marketplace/`, an archive of both catalogs and the plugin at `dist/umpire-marketplace-VERSION.tgz`, the Bun CLI archive at `dist/umpire-VERSION.tgz` and the npm package at `dist/umpire-npm-VERSION.tgz`. Run `node tests/qualify-npm.mjs` to check project and global installation, npm exec and both MCP launchers in an isolated profile. This downloads the platform dependency.

Review each new skill, agent template and plugin asset before staging. Include only authorized distributable paths. Build the distribution from the clean committed revision. In a Git checkout the recursive copies include only tracked paths. Builds from source archives have no Git index and rely on filename exclusions, so use a clean checkout for distribution. Inspect the built files and all three archives for private content. Before publication, review every image, all frames, the full audio and file metadata. Hold any attachment with incomplete review. Rebuild if the plugin inventory changes before packaging.

### Publish the npm package

The private workspace and marketplace plugin keep their existing names. Only `umpire-npm-VERSION.tgz` contains the public `@tomastech/umpire` manifest. The draft workflow tests and attaches it. Neither a merge nor a GitHub release publishes it to npm.

After the stable GitHub release is public, verify the release tag, source commit, tree, package name, version and SHA-256 of that exact asset. Review its contents and obtain authorization for npm publication. Stop on any mismatch. Never rebuild a reviewed asset for publication.

1. **First publication.** From an empty folder, download the verified asset, check its digest again and confirm `npm whoami` returns `tomastech`. Use `npm publish ./umpire-npm-VERSION.tgz --access public --ignore-scripts` with the account’s interactive authentication.
2. **Configure automation.** Protect the GitHub environment `npm` with required reviewers and restrict it to `main`. In the npm package settings, configure trusted publishing for GitHub Actions, owner `tomastech`, repository `umpire`, workflow `npm.yml` and environment `npm`. Use short-lived OIDC authentication. Keep npm tokens out of the repository.
3. **Subsequent versions.** Dispatch [Publish Umpire to npm](../.github/workflows/npm.yml) from `main` while it still points to the published `vVERSION` tag. Enter the tag and reviewed 64-character lowercase SHA-256. The workflow checks the GitHub asset digest, downloaded bytes and embedded revision. It stops if the dispatch commit differs from the tag so npm provenance identifies the correct source.
4. **Confirm publication.** Check the workflow result. If a dispatch stops unexpectedly, inspect the run and registry before retrying. After success, [download verification](release-flow.md#optional-download-checks) is optional. A delay on npm is no reason to republish.

### Release verification

Follow the [public directory checklist](plugin-directories.md) for the Claude candidate, OpenAI desktop ZIP and isolated reviewer project. The release verifier checks both formats before drafting. Portal validation, approval and publication remain separate.

Use [scoped publication](../skills/umpire/references/publication.md#coordinate-a-release) only when the operator opts in for the selected source pair, exact version-only increment and named distribution. Check other publication scopes separately. For the approved version-only scope use the first line of the suggested message. Keep the generated notes for release review. Use the [PR verification runner](../skills/umpire/references/choose-check.md#resume-an-expensive-check) once on the committed source for each required check.

Verify checks a byte-exact version increment over verified main with the package verifier. For a version PR the helper derives onboarding checks from the same package diff. Only an exact patch can use a skipped first-action result from the same run as the scope job. Otherwise all three platforms must pass. For a squash merge, Verify requires matching repository, PR, parent, submitted head, tree, scope and successful jobs. A match checks delivered package provenance on main. Missing or conflicting evidence requires fresh checks. The draft verifies the actual packaged servers before publication.

For a stable patch, the delivery target is **300 seconds** from the successful Verify job on the source main commit to the GitHub release publication timestamp. Include the bump, reviews, packaging and operator wait. The [budget workflow](../.github/workflows/hotfix-budget.yml) reports met, missed or unknown after publication. Inspect a historical tag with `bun scripts/hotfix-budget.mjs v1.2.4` from an authenticated checkout with main and tags fetched. Missing evidence cannot count as a pass. Never skip a gate to meet the target.

### Affected checks

Run `bun scripts/affected-checks.mjs BASE_SHA --run` on a clean committed revision. For a local receipt, run that command through [PR verification](../skills/umpire/references/choose-check.md#resume-an-expensive-check). Reuse only a completed pass for the same base, head, tree, command, environment and verified input digest. Do not separately repeat the same checks already covered by that receipt. Hosted checks remain independent.

- **docs** checks formatting, boundaries, local links and the diff for edits to `AGENTS.md`, additions or edits to Markdown guides in `docs/` outside lifecycle output, and additions or edits to `.umpire/github-project`. The saved Project URL must pass the same validation as setup. Changes to the root README, its supported images, `INSTALL.md`, `PRIVACY.md` or `SECURITY.md` also build the plugin and check packaged copies, links, manifests and revision. For changes confined to recognized files in `apps/docs`, Verify runs formatting, boundary and link checks, builds the site and runs its [local file checks](../apps/docs/README.md#check-the-site) in Chromium and WebKit. A single-parent push to main with only these changes repeats the focused checks if Verify cannot reuse PR evidence.
- **verification** checks the diff, formatting, boundaries, type safety and build, then runs the six verification and decision test files listed in [the selector](../scripts/affected-checks.mjs).
- **release-helper** covers edits to `scripts/release-flow.mjs`, `scripts/release-flow/distribution.mjs`, `tests/release-flow.test.mjs` or `tests/release-progress.test.mjs`, optionally alongside this guide and [the release guide](release-flow.md). It checks formatting, boundaries, types, links and packaging, then runs offline release and publication tests. Changing the selector, a workflow, a shared runtime file or a packaging input still selects full verification.
- **domains** runs formatting, boundary, type and build checks, then tests the union of affected areas in the [test map](../scripts/test-domains.mjs). An edit to one test file selects that file. For example, a claim helper change includes Git and delivery tests. A Fieldnotes change runs the sandbox in Chromium and WebKit. Changes to shared dashboard or guide assets can also require WebKit. The plan lists files per runner and reports elapsed time through the last passing check. GitHub records queue and setup time separately.
- **full** covers unknown files, shared contracts and test infrastructure, mixed check groups, additions outside the docs rules, deletions, renames, file mode changes and incomplete history. A dirty local tree always selects full. In CI, the repository suite, runtime tests, browser journeys and formal checks run in independent jobs. The final Verify job requires every selected result.

When adding a test or changing an indirect dependency, update the map and [selection tests](../tests/affected-checks.test.mjs). Include generated bundles and subprocess callers. Compare elapsed times on the same machine and revision with the same cache state. Check which tests ran before treating a faster result as an improvement. Use `bun run test` and `bun run test:e2e` to run the complete suites explicitly.

To add a screenshot, commit a regular PNG such as `docs/umpire-order-filters.png` and embed it in the root README in the same change. Use lowercase letters, digits and single hyphens after `umpire-`. The docs checks also cover replacements of these screenshots, `docs/umpire.png` and `plugin/assets/umpire-dashboard.png`.

Under `docs/releases/<major>.<minor>.<patch>/`, regular Markdown files and PNG screenshots qualify for focused checks across versions. Use letters, digits, underscores or hyphens in the filename before the extension. Each changed PNG must decode within 32 megapixels. The build copies only documentation images rendered by the root README. The packaged content check compares their bytes with the originals. Release notes can include screenshots that stay out of the plugin.

### Publish the marketplace branch

The `marketplace` branch contains both host catalogs, the license and the prebuilt plugin. Keep it in a dedicated checkout. For an existing release, use `git worktree add --track -b marketplace ../umpire-marketplace origin/marketplace` if you have no local distribution branch. Keep the worktree clean and update it with `git -C ../umpire-marketplace pull --ff-only origin marketplace`.

Claude Desktop reads the default branch's catalog and fetches `dist/plugin` from `marketplace`. Keep that path available on each release. The generated Claude catalogs use relative paths for the source build, the distribution branch and extracted archives. Test [Desktop sync](../INSTALL.md#install-in-claude-desktop) separately from the CLI checks.

For an existing distribution, run `bun run plugin:marketplace` from clean main. This uncached Nx target builds and checks the catalogs, plugin hashes and source revision. Inspect the reported tree and packaged files. An unchanged build needs no new commit. If the version conflicts, prepare a new release before publishing.

Run `bun run plugin:marketplace:local` to fast-forward the clean distribution worktree by one packaging commit. Run `bun run plugin:marketplace:publish` to publish that commit to origin. Publish also works directly after preview. It checks remote main and the marketplace parent. After an interrupted push, read the remote tip. If it equals the reviewed packaging commit, record success. Retry only after confirming the expected parent and unchanged inputs. Stop on divergence.

### Verify the installation

Test the [Git marketplace commands](../INSTALL.md#install-from-the-distribution-branch) in disposable Codex and Claude Code profiles. For each host, compare the installed bundle digest, version, source revision and discovered skills with the release inventory. Record differences. For source changes, also verify the [local installation](../INSTALL.md#install-locally) in a clean checkout.

Before publishing archives, extract `umpire-marketplace-VERSION.tgz` into an empty directory. Verify the version, source commit and tree in `dist/plugin/build.json`. Repeat the host checks with this directory as the local marketplace. Test the [CLI archive](../INSTALL.md#install-from-a-release) in an isolated profile.

## Verification

Nx runs up to two typecheck or test targets concurrently. Both test targets share one local plugin build. Full CI runs the repository and runtime targets on separate runners, each with its own build. Bun distributes runtime test files across three workers. Two Playwright shards each run two workers and upload separate reports named `playwright-report-1` and `playwright-report-2`. The final Verify job requires both shards, both test targets and the formal checks for a full run.

### Guided project setup

Build the plugin and run `bun x playwright test --grep @umpire-setup --project chromium` for the inline and loopback journeys. The embedded host exercises the packaged MCP server on the Local path and supplies synthetic provider events for Jira. The host must enforce app-only tool visibility and keep confirmation metadata private. The one-use token binds the project and revision. A raw protocol client can issue both calls, so expose the coding server only to trusted local hosts. In a fresh project chat, verify the serving runtime and open **Set up Umpire**. Record the displayed project, **Team tracker** choices and enabled or blocked footer action. Run `bun test --timeout 30000 runtime/tests/guided-setup.test.ts runtime/tests/setup-transport.test.ts runtime/tests/onboarding.test.ts` for the shared preview, confirmation and legacy CLI paths.

For a manual check, run `bun dist/plugin/runtime/cli.js setup-ui --root /absolute/disposable/folder`. Verify that preview creates no project files. Under **Team tracker**, select **Local**. Wait for the preview and activate **Apply and verify** once. Reopen setup and compare the saved profile. For a conflict test, open two previews of the same starting revision. Apply a change in one. In the other, verify the settings-changed message and **Reload current settings** button. The apply action must be hidden. Stop the server after testing.

The [`$umpire setup` procedure](../skills/umpire/references/setup.md) owns host guidance. Both views use [guided setup](../runtime/guided-setup.ts) and the [project setup command](../runtime/project-setup.ts). Keep provider login in the provider. Treat tool discovery, authentication, destination access and write approval as separate observations. Exercise private runtime installation in a disposable home with no Bun on PATH before changing the pinned release or host manifests.

The [affected checks](#affected-checks) run `bun scripts/verify-packaged-content.mjs BASE_SHA` for packaged documentation and supported screenshot changes. You can also run it directly for a clean, committed diff limited to edits of those root Markdown files, `plugin/assets/umpire-capability-map.png` or description keys in the verifier’s `catalogs` map. The verifier checks the entire diff, formatting, packaged links, both host manifests and packaged asset bytes. Use `--hooks` separately when the hooks bundle is in scope. Run the relevant host smoke or rendering check when acceptance requires that host. If the diff changes runtime, build logic, package wiring or dependencies, use the affected component checks.

Run `bun run check` or `bun run lint` from the repository root. Both check Biome lint, code actions and Nx boundaries. Only `check` checks formatting. Both commands respect Git ignore rules for generated output. Lint warnings are advisory.

The assembled plugin build checks local Markdown links and heading references in the source and bundle. Run `bun run test` for `check`, `verify:operations` and the Nx test targets, including the build. Run `bun run typecheck` separately. Record applicable browser, host and formal toolchain checks separately. The tests use temporary Git repositories and start localhost HTTP fixtures. The dashboard proxy tests use `openssl` to generate a temporary TLS certificate.

After you build a clean revision, run `bun run test:codex` and `bun run test:claude`. They install in disposable profiles and report the host version, discovered skills, bundle digest and build revision. Codex also tests validation and readiness. Claude checks the MCP connection. These checks use zero model turns.

After an authorized reinstall, run `bun run verify:plugin /absolute/path/to/installed/plugin` to compare the installed files with the standard bundle. This check reads the artifact without starting a host. For discovery in the active Codex profile, run `bun run test:codex --existing-profile`. It starts an app server for discovery without installing a plugin or starting a chat. To verify trusted startup or model behavior, open a fresh project chat in the selected installed host. Record the serving revision and observed behavior.

Before native widget replay, call `umpire_runtime_identity` in the chat that will open the widget. Compare its version, head and tree with the intended bundle inventory. Refresh the connection if that identity is missing or different. Readback of a running server and observation of the native interaction are separate checks.

For each selected build variant, read the source and package link results in its `build.json`. Attach that inventory or the smoke result to the reviewed revision. Repeat a link check if its input changes.

Follow the [formal verification prerequisites](formal-verification.md#prerequisites) to prepare the optional toolchains. Run these checks from the source checkout.

- `bun run verify:operations` explores the bounded operation model.
- `bun run verify:tla` runs the normal TLC model and checks the replay counterexample.
- `bun run verify:lean` checks the acceptance proof and compares the results with the runtime.

Use the [PR verification recorder](../skills/umpire/references/pull-requests.md#record-and-publish-verification) for checks run at the submitted commit. For Lean, report the theorem, 40 runtime vectors and negative control. For TLC, report the normal model and expected replay counterexample. Record the browser or release scenario and a shareable artifact link when available.

When GitHub's Verify workflow runs, open its run summary to see the individual steps, including Lean and TLC, and download the Playwright JSON report. The Actions revision and the submitted PR head are listed separately because a pull request build can test a synthetic merge commit.

## Benchmark intake and delivery

Start with the [delivery benchmark operations guide](../benchmarks/operations.md). To repeat the local three-worker browser trial after a build, run `bun x --no-install playwright test --workers=3`. Compare elapsed times, individual test outcomes and runner use before changing the CI limits. See [Umpire benchmarks](../benchmarks/README.md) for the saved baseline and comparison commands.

The local Nx boundary check can reuse a successful lint run after edits to `README.md` or Markdown under `docs/`. The lint inputs cover the remaining workspace, tool versions, platform and relevant environment. Keep dependencies installed from the frozen lock. Run `NX_SKIP_NX_CACHE=true bun run boundaries` after repairing a local installation. The contributor PR helper bypasses the Nx cache for an explicit local repeat. Every PR still needs evidence for the current base and head. Installed projects keep their configured checks.

## Preview and test the dashboard

For development or annotation in Codex Desktop, run `bun run dashboard --port 0` and open the printed URL in the current testing chat’s integrated browser. Verify the project heading before annotation. The board opens for the current checkout. Pass `--project /absolute/path/to/project` to open another project or `--projects` to start in the project picker. Use `--root /absolute/path/to/project` for a session confined to one project. Set `UMPIRE_TRACKING_HOME` and `XDG_STATE_HOME` to disposable directories when testing writes or selection.

From the Umpire source checkout, run `bun install --frozen-lockfile` and `bun run preview`. Open the printed localhost URL in a browser. The preview reads the current project's tracker through the packaged dashboard. Use `bun run preview --project /absolute/path/to/project --port 0` to select another project and a free port. Press Ctrl-C to stop it.

Install the pinned browsers once with `bun x playwright install chromium webkit`. Run `bun run test:e2e` to build and exercise the packaged UI. Playwright starts its own preview on a free port and seeds a disposable tracker. Chromium covers the board, pinned project picker and PR links through a fixture host bridge. With the sizes in `skills/umpire/assets/screenshot-viewports.json`, it captures the board at 320×800, 768×1024, 1440×960 and 1920×1080 CSS px. Only at 1440×960 does the board test compare the empty **Needs Review** lane with `empty-review-lane.png`, using `maxDiffPixelRatio: 0.005`. The other board images are captures. WebKit checks the packaged appearance switch in a blank document.

Inspect `dist/e2e/report.json` and the screenshots in `dist/e2e/results`. A standalone dashboard recipe uses `dist/e2e/runs/` by default. A frozen delivery reports a private `artifactsDirectory` next to its receipt ID, with separate files for each trial. A failed browser test retains a trace. Open it with `bun x playwright show-trace <path-to-trace.zip>`. For a deliberate visual change, inspect the expected, actual and diff images before accepting a baseline update. Ordinary verification preserves the baseline.

The initial lane baseline was captured on macOS arm64 with Playwright 1.65.1's bundled Chromium, a device scale of 1 and the light theme. Linux runners can install Chromium and its system dependencies with `bun x playwright install --with-deps chromium`. Reproduce differences under those original conditions before approving a baseline change. Record any environment mismatch.

Use [Umpire Verify](../skills/verify/SKILL.md) to apply this workflow to another web project. The project supplies the preview, journeys and fixtures. For a frozen dashboard delivery, bind the [registered dashboard recipe](../.umpire/project.md#verification-recipes) and run it once to produce both browser evidence and the criterion receipt.

### Test guided web verification

Use the [Fieldnotes web sandbox](../apps/sandbox/README.md) for public pages, gated comments, login profiles, a signed-in Reader guide and simulated production approvals. Build once, run `bun run sandbox guide` and open its private link in the integrated browser. Run `bun x --no-install playwright test tests/e2e/sandbox.spec.ts` to exercise the same website in Chromium and WebKit.

For an [Inspect regression task](../skills/verify/references/guided-web.md#reproduce-an-inspect-task), start the ordinary Print Studio fixture below and open the printed review link. Search for `colour`, open the proof and press Escape, advancing each prompt. At the empty search field pin the searchbox with **Inspect**. Create a regression task and open it. Expect **Value equals “colour”**. Reproduce the failure, replay the last frame, download the test and verify the configured fix. Reload and compare the two saved replays. A finding on the fixed build should pass twice and say **Not reproduced**. Run `bun x playwright test tests/e2e/verification-library.spec.ts -g Inspect` for these cases. Also exercise the dashboard link in WebKit to check the same-origin request.

Follow [the guided review example](../skills/verify/references/guided-web.md) to prepare a guide for a real preview. To test a source checkout, run `bun run build` and use `bun dist/plugin/runtime/cli.js` in place of `umpire` from the Umpire root. Use a private output directory and disposable fixtures.

To try task-based verification locally, run `bun tests/e2e/preview-verification.mjs` after the build. Open the private `dashboard` link it prints. The launcher creates a synthetic tracker and two local builds under an isolated `artifacts/print-studio-*` directory. Stop the launcher with Ctrl+C. Each run starts a new project and keeps its local data in its own directory.

To exercise an ordinary project without recording, run `UMPIRE_STUDIO_PROJECT=1 bun tests/e2e/preview-verification.mjs`. In **Verification library**, choose **Pre-release** and **Run 1 guide**. Open **Verify fix in Live preview** on the failed search. The example requires trusted browser input. Expect check 4 with the search intact and no earlier decisions. Click the search field, change it to `midnight` and pause. The guide should wait while you explore. Restore `colour` and check that the guide returns automatically, with Confirm enabled and all decisions pending. Check the dotted line between the panel and search field in a narrow window and with reduced motion. For a longer investigation, choose **More → Take control** and verify that **Hand back** is required even if the result matches. Open the same private review URL in another local browser, transfer control there and check that only one view accepts input. This example uses disposable local data and does not need a recording or synthetic mode.

To try a suite directly from the board with the default example, open the origin of the dashboard link without the task fragment. Choose **Verification library** beside **Archive**. **Run 3 guides** should report two passes and the deliberate search failure on **Current preview**. Choose **Replay failure** on **Retain the board search**. Check that the fourth frame highlights the empty search field. Choose **Verify fix in Live preview**. The guide searches for `colour`, opens the task and closes it with Escape. Check 4 should highlight the search field with `colour` still present. No checks should be marked as reviewed until you make a decision. Choose **Back to library** and expand **Run history** to reopen the failed run. Choose **Fixed build** and repeat the suite for three passes. Close and reopen the library to see the saved results. Expand a guide to compare runs.

During a live check, choose **Inspect**. Cancel once and immediately perform the prompted action. Then pin a control with Tab and Enter, move the pin, edit the draft steps and choose **Save & continue**. Check that the guide returns to the same decision. After the last decision, choose **Keep exploring**, edit the filter, inspect it and check that the draft includes the control name without the typed value. Check **Back to review** and reload. Open **Findings**, choose **Create regression task** and open the task. Compare the saved PNG, pin, steps, check and build with the review. Exercise zoom, Escape and reopening. Removing the finding must preserve the task. Run `bun x playwright test tests/e2e/verification-library.spec.ts -g Inspect` for the packaged browser checks.

In **Prepare the colour proof**, start verification and choose **Record** before typing `colour`. Confirm the match and description, close the task with Escape and confirm keyboard focus. The fourth check deliberately fails because the field emptied. **Flag** the empty field, describe the issue and choose **Replay finding**. Generate the regression and verify the fixed build. Use **Back to task** to return to the board. The ink recipe tests filtering and detail text. The poster tests the trim instructions and focus after Escape. The [verification library](../skills/verify/references/guided-web.md#start-from-a-task) includes a passing baseline and runs the latest three guides or just the pre-release journey. The test in `tests/e2e/verification-library.spec.ts` exercises the same flow in a separate project.

Run the packaged [pilot](../tests/e2e/web-guide.spec.ts) and [replay checks](../tests/e2e/web-guide-replay.spec.ts) from the Umpire checkout after building.

```sh
bun x --no-install playwright test tests/e2e/web-guide.spec.ts tests/e2e/web-guide-replay.spec.ts --project chromium
```

In Print Studio, the pilot first asserts that the query survives Escape. It then deliberately clears the field. The focused task must pass while the search observation fails, with the highlight on the field. Inspect both results at 1440px and 320px. The second fixture navigates to another document and moves the browser pointer through **Day**, **Night** and **Reset**. Replay must preserve the recorded positions without repeating the app interactions.

Use the [live guidance tests](../runtime/tests/web-guide-live.test.ts) to check preview identity and target handling. Before accepting a visual change, have the designated reviewer try the same path on the reviewed build, with and without guidance. Compare layout, keyboard focus, pointer behavior and motion. Record the devices and browsers actually used.

## Compare delivery routes

Use the [automated agent comparison](../benchmarks/README.md#paired-agent-comparison) for fixed tasks with and without Umpire. For a broader project evaluation, use the following matched protocol.

Before either route runs, list the selected project task IDs by work type (feature, bug-fix or maintenance). Give both routes the same cases. Run the previous Umpire version and the new version in separate disposable checkouts. Start each pair at the same commit. Keep the model, tools, instructions, target environment and acceptance checks fixed. Alternate the run order. Withhold the original fix and the evaluator's checks from both runs.

Measure from request submission to the first independently reviewable revision with all required evidence. Exclude reviewer waiting time. For an unsuccessful run, measure from submission until the run stops. Use the same time limit for both routes. Have a reviewer score anonymized results against known defects and incorrect blocking findings. Record measured model cost in US dollars. Use null if the provider cannot report cost.

Run `node scripts/compare-routes.mjs /absolute/path/to/pairs.json` from the source checkout. The file contains an array of pairs. Each pair has an `id`, `work`, full 40-character lowercase hexadecimal Git `base` SHA, `model`, `tools` and `checks`. The parser does not accept other ID lengths. Never truncate a revision. Give each pair a `baseline` and a `routed` observation using the following fields.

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

Run `python3 -B scripts/verify-concurrent-delivery.py short-locks` to compare ten alternating pairs of short lock cycles on a disposable Git remote. The clock includes delivery receipt verification, paired acquisition, release and their readbacks. The pilot counts remote lookups before acquisition. Network latency and GitHub ruleset checks require a separate live measurement.

The [Delivery timings workflow](../.github/workflows/delivery-timings.yml) runs this pilot on Ubuntu. It also compares a complete JavaScript and TypeScript CodeQL CLI scan with two parallel groups of default queries. Each runner extracts the full source tree. The comparison requires the same revision, tool bundle, query set and matching alert fingerprints. Compare the longer shard with the single run, then check runner startup and total usage separately.

Run this workflow manually or on a pull request changing the timing workflow or either measurement script. It has read-only access. The experiment keeps SARIF on each ephemeral runner. GitHub's managed scans still handle all languages, incremental analysis, uploads and security checks. A benchmark result alone cannot authorize changing those settings.

From the standalone Umpire source directory, run `PYTHONDONTWRITEBYTECODE=1 python3 -m unittest discover -s tests -v`. The tests use isolated local bare Git remotes. They check competing claims, incorrect tokens, renewal, release and transfer to a successor. They also check independent resources, remote failures, retention of main and expiry without takeover. They do not exercise a live GitHub ruleset or native session delivery.

Test two sessions under the same login claiming one task. Test separate tasks that share an area and two intake runs that discover the same missing issue. Test a lost push response and a lease that expires during a check. Test an owner that stops while it waits for a HITL merge. Simulate an owner crash and a transfer message that arrives before release. Include a worktree that belongs to another stack and a host without peer messaging.

For each contested claim, verify the winning run UUID and token. Check that a losing attempt leaves the contested resource unchanged and a disjoint operation can still proceed.

## Host selection and delivery checks

Test a verified saved project, a one-run explicit override, and a missing, closed, or unlinked default. Verify that a resumed run keeps its recorded project. For cases that require a choice, test an asynchronous question tool and a host without a question tool. Test one project and several projects. Supply the project, issue and mode explicitly in one case.

Leave the required choice unanswered in another. For an optional starting preference, check the saved choice first. If unanswered with no saved choice, verify that auto-pick is announced after the host timeout or 30 seconds if none is set. Keep required decisions pending and verify that no dependent write occurred. Test an issue that becomes blocked while the user is choosing. Verify intake-only mode and a run limited to one issue. Use fixtures or read-only discovery for these checks. Each case must select a valid scope or stop before a write.

When eligible work remains, verify that delivery continues after the first child is published or a draft parent is created. Verify a two-pull-request GitHub Stack with an accepted lower dependency and a single child with `stack: null`. Test a missing remote stack for multiple children, a changed head or base, an expired claim and missing HITL evidence. For a pending request, verify the saved UUID and absence of duplicate submissions. For a failed request, verify that integration stays blocked. Require merged readback before advancement.

Examine the aggregate parent and the default HITL handoff. Test [autonomous authority cases](../skills/umpire/references/autonomous.md) for workers without merge permission, revoked permission and a main branch that requires a queue. Apply a one-issue limit only when the user requests it. Use fixtures or read-only records for merge checks.

## Runtime and package checks

Test with disposable repositories, fixed helper transports and real child processes. Test incorrect identities, stale source, ambiguous evidence and loss of ownership. Exercise each configured output and time limit at and above the boundary. After timeout or cancellation, verify child termination, recorded status and absence of duplicate writes. Test crash recovery, duplicate or conflicting operations and uncertain outcomes. Protocol/package tests must launch copied artifacts outside the checkout. Fixtures and SDK smoke tests do not prove live GitHub protections, named-role dispatch, trusted hooks or real MCP Apps-host rendering.
