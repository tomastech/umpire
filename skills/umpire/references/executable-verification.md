# Executable feature verification

For a change with an observable software outcome, freeze the criterion and its expected result before implementing. Name a failure that produces the same superficial success signal as the working path. Exercise the public entry point and assert a result that differs under that failure. Prefer the project's existing browser, API, CLI, simulator or consumer test program.

For example, select workspace B. Reload the page. Examine the selected workspace. Read a record that exists only in B. A header alone can hide a stale data view.

Start with [Choose the next check](choose-check.md).

## Verify locally first

Run the applicable local checks before publishing, including in projects with Actions. Inspect the selected component's commands, dependencies, hooks and CI setup. Use trusted definitions only. Keep tool versions, matrix cases, working directories and test inputs aligned with the workflow. Do not copy deployment steps or CI credentials. When you select a local task, read its [private check plan](choose-check.md#resume-a-task-across-sessions).

```sh
bun "$UMPIRE_PLUGIN_ROOT/runtime/cli.js" verify-local --root "$PWD"
bun "$UMPIRE_PLUGIN_ROOT/runtime/cli.js" verify-local --root "$PWD" --task "$ISSUE_ID" --run "$DIGEST"
```

Use the reviewed preview digest. To narrow both calls to affected checks, repeat `--id ID` with the same selection. Review incomplete discovery and missing tools. Match native scripts to workflow steps where possible. Without matching Actions steps, use the project's local commands. For registered recipes use the receipt procedure below. Exercise any uncovered behavior through the project's maintained checks. Never infer a pass from an empty selection.

A dirty checkout has no reusable pass. In a Git checkout with a commit, preview again after correcting an untracked file. Umpire checks up to 1,024 non-ignored regular files, 16 MiB total and 256 KiB of path data. For symlinks, unreadable files or larger sets, resolve the files or supply a reviewed input manifest digest. An unchanged failure stays blocked.

Supply `--inputs SHA256` to both calls only with the versioned project driver’s documented manifest and encoding. Include all external inputs, installed dependencies and ignored configuration. For a correction in an uncommitted or non-Git project, include the changed source files. Recompute the digest on every pickup. If the format or any input is unverified, omit `--inputs`, report unknown inputs and collect fresh evidence. Changes to the command, workflow, runtime, environment or tested commit invalidate cached results. Use the private planner for narrower checks with project-proven input boundaries.

The local command runs directly. It does not interpret shell programs, actions, service containers, secrets or matrix expressions. Check the original workflow for every outstanding step. Mark missing cases and unavailable platforms separately. A local command can cover only its actual environment. Record any version or environment difference. Capture formal inputs and outcomes in the task before handoff.

Observe GitHub Actions independently. Compare the tested tree, commands and results. Explain conflicts and retain both results, including when GitHub tests a synthetic merge. A required hosted result remains outstanding until verified.

## Discover and validate a local command

Inspect `verification` in the setup preview or run `verification-plan --root ABS_COMPONENT` with the installed CLI. Setup reads manifests and lists configured workflows without executing the checks. Each proposal includes a command, working directory and source. Inspect the script, lifecycle hooks and dependencies before selecting a proposal. Resolve incomplete discovery with the project owner.

1. Run `verification-plan --root ABS_COMPONENT --id ID`. Review the generated driver and registration.
2. To exercise that command locally, append `--validate DIGEST` using the proposed digest. Use the proposal’s checkout-specific `digest` for validation. Its `fingerprint` identifies matching check definitions across worktrees and cannot authorize execution. The digest covers the checkout, commit, discovery inputs, lockfiles and simple direct script references. Review indirect dependencies and environment changes separately. A changed proposal requires another review. The command runs with project permissions. Run the command only after verifying that its entry script, hooks, dependencies and environment fall within the authorized scope.
3. For an accepted proposal, save `driverSource` under the project root at the proposed driver path. Reuse an identical existing driver. If the proposed path contains different content, resolve the collision before changing the registration. Add `registration` to the profile array below and run `probe-recipe` with the proposed expectation. Commit both files for delivery receipts.

A passing command establishes successful execution only. Use a journey-specific driver to prove a product outcome. Without hosted CI, record the local results and why CI does not apply. Missing required provider checks still block delivery. GitHub Actions report reuse and automated merge-group proof need their respective hosted runs.

## Register a project recipe

Keep the component, fixture, entry point, setup, teardown, observations and escalation conditions in the existing project profile. Add one machine-readable block to the same file. Several recipes share the array.

```umpire-recipes
[{"id":"workspace-reload","driver":"scripts/check-workspace.mjs"}]
```

The selected checkout owns the driver. Review the command and fixture before you run it with the project's normal local permissions. A .mjs driver runs with Node, .ts with Bun, and .py with Python 3. The driver receives one scenario argument and runs with the **target checkout as its working directory**. Resolve the system under test from that directory.

Start isolated services and tear down what the recipe created. Exit successfully and print one JSON object with the observed value, for example `{"actual":"workspace B, record B-17"}`. An optional `artifact` is an HTTPS link to a trace or other shareable evidence. Keep stdout free of logs and secrets. A mismatch must report the actual value. Driver errors, timeouts and invalid output cannot demonstrate a regression.

Exercise the recipe before you record it as verified. For standalone work the local CLI also supports projects without Git or a board:

```sh
bun "$UMPIRE_PLUGIN_ROOT/runtime/cli.js" probe-recipe --root "$PWD" --recipe workspace-reload --expect 'workspace B, record B-17'
```

For a new project’s [first verified PR](first-project.md#verify-the-first-change), add `--base SHA` to bind the local observation to a committed change in a clean clone. The output records local verification and any observed CI evidence separately from publication and deployment.

Here `UMPIRE_PLUGIN_ROOT` denotes the installed plugin directory. A standalone probe reports local observations. A frozen delivery run uses the receipt workflow below.

## Reuse a GitHub Actions step

When a criterion asks whether a reviewed CI step passed, copy the [Actions step adapter](../assets/github-actions-step.mjs) alongside a project-owned recipe. Register the recipe in the project profile. Select a same-repository push workflow that checks out the event revision and propagates command failures. Review the workflow and any invoked scripts. Pin its reviewed Git blob with `git rev-parse HEAD:.github/workflows/verify.yml`. Refresh the pin after reviewing a workflow change.

```js
import { githubActionsStep } from "./github-actions-step.mjs";

if (process.argv[2] !== "delivery") throw new Error("Unsupported scenario");
const result = await githubActionsStep({
	repository: "example/shop",
	workflow: "verify.yml",
	workflowBlob: "0123456789abcdef0123456789abcdef01234567",
	branch: "main",
	job: "Checkout",
	step: "Run purchase tests",
});
console.log(JSON.stringify(result));
```

Set the expected observation to `Checkout / Run purchase tests passed` in the `github-actions` environment. The adapter uses the target checkout's HEAD and origin, then queries GitHub for the configured branch and workflow. It requires a single successful first-attempt push run, a complete listing of up to 100 jobs, and one matching successful job and step. It reads the run again after checking the job and returns the GitHub job link. A new run, changed attempt or unavailable observation requires a fresh check. Before handoff, refresh the provider result and record any later failure.

The observation describes the committed HEAD. Exercise uncommitted changes locally. Use the step result for command completion. Inspect native test reports for individual journeys, shards or baseline comparisons. For pull-request or merge-group builds, a different provider, or a missing result, use the existing project verification procedure for the affected criterion.

## Verify an approved release artifact

Use the [artifact adapter](../assets/github-actions-artifact.mjs) with the [step adapter](../assets/github-actions-step.mjs) only when the release workflow permits reuse. Pin the reviewed producer workflow and select its successful upload step on a `main` push. Require a unique artifact name for that producer.

The release workflow must authenticate the designated person and obtain manual approval for the exact build. Supply its trusted decision with `decision: "approved"`, `approver`, `repository`, full commit `head`, numeric `runId` and `artifactId`, and `digest` (`sha256:` plus 64 hex digits). Keep this record separate from the archive and repository inputs. The adapter checks the record against GitHub and the downloaded ZIP bytes. It cannot authenticate the person or grant deployment permission.

```js
import { githubActionsArtifact } from "./github-actions-artifact.mjs";

const result = await githubActionsArtifact(
	{
		...reviewedWorkflow,
		allowReuse: true,
		approver: "publisher",
		artifact: "pages",
	},
	approval,
	archiveBuffer,
);
console.log(JSON.stringify(result));
```

Apply the release workflow’s download limits. For missing limits, use a 256 MiB compressed archive cap and a 120-second deadline. Keep stricter adapter limits. Reject partial transfers. Pass the original archive as a Node Buffer. Expect `verified sha256:…` with the full approved digest in `github-actions`. If evidence is missing or differs, rebuild through the normal verification workflow. Keep manual approval and separate deployment permissions. After an authorized promotion of the verified bytes, record the target, deployed artifact identity and result of the release criterion’s live user action.

## Reuse native test and visual results

Copy the [report adapter](../assets/github-actions-report.mjs) alongside the [step adapter](../assets/github-actions-step.mjs). Register one project-owned entry per criterion using both adapters. Supply the same reviewed push workflow options shown above, plus the artifact name, Playwright project ID, all required shard report members and the exact test IDs for this criterion.

```js
const result = await githubActionsReport({
	...reviewedWorkflow,
	artifact: "browser-results",
	project: "mobile",
	reports: ["results/shard-1.json", "results/shard-2.json"],
	testIds: ["frozen-playwright-spec-id"],
});
console.log(JSON.stringify(result));
```

Import `githubActionsReport` from the copied module. The expected observation in this example is `passed frozen-playwright-spec-id`, in environment `mobile`. Inspect and freeze the original assertion when choosing that ID. Use native Playwright JSON with commit metadata enabled, a complete report per shard and a single unambiguous test project per selected spec. GitHub must identify the existing artifact by run, revision and SHA-256. The adapter uses read-only `gh api`, Git and `unzip`. It accepts archives up to 16 MiB and reads up to 32 MiB of selected members. Re-reading identical report evidence for a criterion reuses its frozen receipt. Separate criteria may use the same artifact. A later failure remains visible and a subsequent successful revalidation can recover.

For visual verification, add `visual` with `testId`, `width`, `height` and `actual: {attachment, member}`. Bind the project, viewport, device scale, crop and fixture in the reviewed test. Use a full viewport screenshot with CSS scale. Attach a JSON body named `umpire-viewport` to the test result with the observed CSS `width`, `height` and `deviceScaleFactor` from the browser. The PNG must also match the required width and height. A named capture yields `visual captured`. For exact-image comparison add `baseline: {path, blob, expected: {attachment, member}}` naming the tracked PNG at its reviewed Git blob. Identical PNG bytes yield `visual baseline-matched`. A difference requires the native comparison's matching `-expected`, `-actual` and `-diff` PNG attachments, including `diff: {attachment, member}`. The archived expected image must match the pinned baseline. Review the artifact for `visual changed`. If the project requires perceptual comparison, use its own recipe with its specified comparator, threshold and any configured mask. Reserve `visual baseline-matched` for identical PNG bytes.

To observe a design owner's decision for changed images, add `approval: {owner, pr}` to `visual` and fix the designated login in the reviewed recipe. Read the digests from the changed observation. The owner's latest decisive GitHub review on that commit must include this exact line, replacing the placeholders.

```text
Approve visual TEST_ID at HEAD WIDTHxHEIGHT baseline BLOB actual CAPTURE_SHA256 diff DIFF_SHA256
```

The result includes the owner, review URL, viewport, committed baseline, capture and diff. A failing test retains `failed native test, visual …` even when the named owner approved the image. Keep required human acceptance in its own criterion. A capture without a comparison, expired artifact, unsupported report or missing shard leaves the stronger claim due.

## Bind and execute a delivery check

1. Set the agent criterion's `verification` object to for example `{"recipe":"workspace-reload","expected":"workspace B, record B-17"}`. Include the object in the criteria fingerprint. Keep HITL sign-off as a separate criterion. Existing manual and external checks retain their normal authorities.
2. For a bug fix, add a `control` with `kind: "baseline"`. Set `head` to the exact pre-fix ancestor SHA. Set `expected` to the specific incorrect observation. Prepare a clean separate worktree at that SHA. The delivery driver exercises the same scenario against both worktrees. When the driver reads dependencies or built output, prepare those inputs independently at both revisions. Verify that each artifact comes from its own worktree.
3. For new behavior involving access changes, migrations, shared contracts, cross-component interactions or project-defined high risk, add a negative fixture. For example, use `{"kind":"negative","scenario":"revoked-access","expected":"access denied"}` as the control. It runs against the delivery head. A control must distinguish the alternate outcome. Keep documented external limitations visible in the handoff.
4. From the coding host, use the journal directory and UUID of the opened run. Execute the local CLI below, adding `--baseline /absolute/worktree` only for a baseline control. The driver and project profile must be tracked at the delivery head. Keep both worktrees clean and use disposable output outside them.
5. Call `umpire_record_verification` with `runId`, the current `generation` and the emitted `receiptId`, including failed runs (CLI exit 1). The tool checks the recipe and revision and appends the observation. Handoff checks for unimported attempts and reads back the latest passing artifact. A repeated import of an identical current receipt is safe. The lead reviews the actual behavior, source and artifacts before accepting. A phase transition still applies Umpire's existing ownership and HITL gates.

```sh
bun "$UMPIRE_PLUGIN_ROOT/runtime/cli.js" verify-recipe --journal "$UMPIRE_JOURNAL" --run "$RUN_ID" --criterion AC-1
```

The private artifact lives at `<journal>/verification/<runId>/<revision fingerprint>/<receiptId>.json`. The receipt identifies the driver fingerprint, run, criteria hash, head, base and times. It records each scenario's expected and actual observations and any supplied artifact URLs. The inspector links the delivery artifact when supplied, otherwise it links the source driver.

When running a frozen trial, write any report, trace or screenshot under the directory supplied in `UMPIRE_VERIFICATION_OUTPUT_DIR`. Each trial receives its own directory. If the driver retains files, the `verify-recipe` CLI returns `artifactsDirectory` for private inspection alongside its receipt ID. This also lets the reviewer inspect a failed trial. Share an approved HTTPS artifact link separately when a reviewer needs remote access.

A source link alone cannot satisfy a recipe-bound criterion. Receipts rely on the local host and project test runner. Review the driver when its assertions or fixtures change. Share only the intended public captures, and retain the private receipt for repeatable inspection.

## Selecting a formal check

Keep the model or proof with the project. Declare each formal command in `.umpire/formal.json` with its exact target, property, tool version, expected outcome and input files. Include negative controls and each TLC configuration. Use project-relative paths and check the declared versions against the actual tools.

```json
{
	"verify:tla": {
		"expected": "Dispatch ran once. Removing the guard exposed a duplicate.",
		"files": ["formal/Dispatch.tla", "formal/Normal.cfg", "formal/Replay.cfg"],
		"property": "Each accepted order dispatches at most once",
		"tool": "TLC 1.7.4"
	}
}
```

Keep the original local task UUID as `ISSUE_ID` through local verification, CI and PR refresh. The local runner records its formal checks on that task. For an existing result, inspect the exact tested commit, individual step and reason before reporting it. Use `--origin local` for a clean local run or `--origin actions` for an inspected Actions step. A workflow or job result alone cannot establish that the proof ran.

At CI handoff, repeat this command per step with the observed target, command, status (`pass|fail|skipped|blocked|pending`) and short result. Use the revision actually checked out, including a synthetic merge commit. Explain any skip or failure from the workflow scope and prerequisites. Record unresolved causes as blocked. This report cannot satisfy a provider gate.

```sh
bun "$UMPIRE_PLUGIN_ROOT/runtime/cli.js" formal-check --root "$PWD" --task "$ISSUE_ID" \
  --origin actions --head "$TESTED_SHA" --target "$TARGET" --command "$CHECK_COMMAND" \
  --status "$STEP_STATUS" --reason "$STEP_RESULT"
```

Open the task's **Formal verification** section in the dashboard. Expand **Review inputs** to inspect the command, source links and SHA-256 digests. To retrieve a retained input privately, use `formal-check` with the same root, task, origin and target and `--source formal/Dispatch.tla`. Do not publish private snapshots or use a branch tip to reconstruct missing evidence.

Model a coordination protocol in TLA+ when event order matters. Include ownership expiry, operator takeover, lost responses, delayed effects and readback if the real workflow has them. Record model bounds and show a trace for a deliberately removed guard. Use Lean for a precise rule over arbitrarily many inputs.

Record assumptions, make sure that a broken rule fails, and compare model outputs with the real public implementation. Keep the check beside the target code and record its invocation and coverage in the project profile. Run these checks on affected changes. An ordinary feature still needs observable product evidence.

For a project that needs a formal check, select one property and state what violation would mean for a user. Map every modeled step to the source function that does it. Next to the recipe, record the checked revision, excluded behavior and model bounds or theorem assumptions. Include the exact tool version and command to repeat the check.

For TLA+, run TLC on the intended model. Repeat the check with a broken guard. Make sure that the counterexample identifies the intended invariant. For Lean, compile the proof, compare the model with production code for each modeled branch and documented input boundary and exercise a mutation that invalidates the theorem. A compilation error from a missing dependency is an execution failure. If an unchanged implementation violates the property, preserve the trace or failing case and leave the criterion failed.

A project driver may run these checks and return the exact observed result and a reviewed evidence link. Include the scenario and revision in the receipt. Keep logs private. For a release that also needs a user-visible outcome, bind that outcome to its own criterion. Refresh the source mapping, then rerun the formal check whenever the covered behavior changes.

For an environment-specific criterion, freeze the project environment alias in its `environment` field. Use separate criteria when several environments require proof. For a target-bound trial the driver must identify the target it exercised and return its observed alias alongside `actual`. Configure the target through the project test runner. The optional `probe-recipe --environment NAME` flag checks the reported identity.

For a frozen criterion every required trial must report the expected environment. A missing or different alias cannot establish a pass. For HITL and other manual observations, record the verified alias on the evidence entry.
