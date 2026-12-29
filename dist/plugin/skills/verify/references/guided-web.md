# Guide a web review

A reviewer can inspect what an E2E test saw, try the same change in a verified preview and return feedback for each visible result. Keep the original assertion, the reviewer’s decision and the delivery run’s evidence separate.

For terminal use, [install the CLI](../../../INSTALL.md#install-the-terminal-command) once and run `umpire verify --help`. In a coding host, use the [command for this installation](../../umpire/references/project-profile.md#first-use-check). If the host lacks an integrated browser, use the same private review URL in a local browser.

If you received a guide and recordings, go to [Open the review](#open-the-review). If you received a report, go to [Import feedback](#import-feedback).

## Prepare the guide

If a journey requires login, follow [authenticated verification](authentication.md#review-with-live-preview) before planning. Skip recording and use a private Playwright session.

Use the project’s own [browser journey](../SKILL.md#run-the-browser-journey). Choose a disposable fixture, the reviewer’s role, the exact base and head, and the deployed build. Check the preview against the deployment independently. A guide records the intended build. It cannot establish which code a server runs.

The Print Studio journey has three actions and four decisions.

| Action                 | Result to highlight                         | Observation   |
| ---------------------- | ------------------------------------------- | ------------- |
| Search for `colour`    | **Prepare the colour proof** appears        | `match`       |
| Open the task          | The description mentions registration marks | `description` |
| Press Escape           | Focus returns to the task button            | `focus`       |
| Keep the drawer closed | The search field still contains `colour`    | `search`      |

The last two observations belong to the same Escape step. Moving the highlight from the task to the field lets the reviewer reject a lost query even when focus returned correctly.

Run these examples from the component directory. Use a private, canonical directory outside the checkout for the review. The session directory must have no symlink components and on Unix must belong to you with mode 0700.

```sh
umask 077
PROJECT="$(pwd -P)"
REVIEW="$(mktemp -d)"
REVIEW="$(cd "$REVIEW" && pwd -P)"
export REVIEW
```

Export `REPO` as `owner/repository`, `BASE` and `HEAD` as full commit IDs, `PREVIEW` as the exact origin without a trailing slash and `PROOF_ID` as the seeded task button’s stable test ID. For a PR also export its number as `PR`. Use HTTPS or loopback HTTP. This example assumes the Print Studio fixture is already running at `/`. Keep its task IDs stable between capture and review. For a delivery run, use the run’s exact criteria and environment.

```sh
node --input-type=module > "$REVIEW/input.json" <<'JS'
const { REPO, PR, BASE, HEAD, PREVIEW, PROOF_ID } = process.env
const task = { by: "testId", name: PROOF_ID }
const search = { by: "role", role: "searchbox", name: "Search by title, key, assignee or label" }
const body = { by: "testId", name: "task-description" }
const expected = "Check the registration marks against the proof."
const steps = [
  {
    id: "filter", automated: "browser", instruction: "Search for colour.",
    action: { kind: "fill", target: search, value: "colour" },
    observations: [{ id: "match", human: "review", target: task, check: "visible",
      question: "Can you see Prepare the colour proof?" }],
    recovery: "Clear the search and try again."
  },
  {
    id: "open", automated: "browser", instruction: "Open Prepare the colour proof.",
    action: { kind: "click", target: task },
    observations: [{ id: "description", human: "review", target: body, check: "text",
      expected, question: "Does the description mention registration marks?" }],
    recovery: "Return to the filtered board."
  },
  {
    id: "close", automated: "browser", instruction: "Press Escape to close the task.",
    action: { kind: "press", key: "Escape" },
    observations: [
      { id: "focus", human: "review", target: task, check: "focused",
        question: "Did focus return to the proof task?" },
      { id: "search", human: "review", target: search, check: "value",
        expected: "colour", question: "Does the search field still contain colour?" }
    ],
    recovery: "Reopen the proof task and press Escape."
  }
]
console.log(JSON.stringify({
  schemaVersion: 1, repo: REPO, pullRequest: PR ? Number(PR) : undefined,
  base: BASE, head: HEAD, preview: { origin: PREVIEW, build: HEAD },
  environment: "chromium", role: "Design", fixture: "Print Studio",
  criteria: [
    { id: "browser", authority: "agent", required: true, description: "Exercise the browser journey" },
    { id: "review", authority: "human", required: true, description: "Inspect the highlighted results" }
  ],
  journeys: [{ id: "pilot", test: "Retain the board search", route: "/", steps }]
}))
JS
umpire verify plan --input "$REVIEW/input.json" --root "$PROJECT" > "$REVIEW/guide.json"
```

`--root` checks the clean checkout against the requested revision. Omit it when planning from a supplied revision without a checkout. Keep the generated guide intact. Regenerate it when the input changes.

Give each journey, step and observation a distinct stable ID. A journey starts at its `route`. Set a step’s `route` to the expected path **after** navigation, then verify content unique to the destination. Use paths without queries or fragments. Choose a unique role and exact accessible name, exact label or test ID. Supported actions are `fill`, `click`, `press`, `hover`, `move` and `observe`. Result checks are `visible`, `focused`, `checked`, `hovered`, `value` or `text`. Supply `expected` for exact value and text checks only.

Use separate automated and human criteria. Independent review stays outside journey assertions. For an unsafe or ambiguous mapping, add an `unmapped` entry such as `{"id":"contrast","criterionId":"review","reason":"Inspect the focus outline manually."}`. Uncovered criteria also appear under `manual`. Keep these checks pending for the project’s own review process.

## Record an attempt

Capture is optional. When authorized to extend the native Playwright suite, copy the [recorder](../assets/verify-record.mjs) and [recipe adapter](../assets/playwright-recipe.mjs) into the project’s `scripts/` directory. Add the following pattern to the owning test. This example uses `tests/proof.spec.mjs`. Its title must match the journey’s `test`. Keep the same assertions on ordinary runs.

```js
import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { recordWebJourney } from "../scripts/verify-record.mjs";

test("Retain the board search", async ({ page }, testInfo) => {
	await page.goto(process.env.PREVIEW);
	await expect(
		page.getByRole("heading", { name: "Print Studio" }),
	).toBeVisible();
	const search = page.getByRole("searchbox", {
		name: "Search by title, key, assignee or label",
	});
	const task = page.getByTestId(process.env.PROOF_ID);
	const body = page.getByTestId("task-description");
	async function exercise({ observe }) {
		await search.fill("colour");
		await observe("match", task, () =>
			expect(task).toContainText("Prepare the colour proof"),
		);
		await task.click();
		await observe("description", body, () =>
			expect(body).toHaveText(
				"Check the registration marks against the proof.",
			),
		);
		await page.keyboard.press("Escape");
		await observe("focus", task, () => expect(task).toBeFocused());
		await observe("search", search, () => expect(search).toHaveValue("colour"));
	}
	if (!process.env.UMPIRE_E2E_ATTEMPTS) {
		return exercise({ observe: (_id, _locator, assertion) => assertion() });
	}
	const guide = JSON.parse(await readFile(process.env.GUIDE_FILE, "utf8"));
	await recordWebJourney(
		{ page, testInfo, guide, journeyId: "pilot" },
		exercise,
	);
});
```

Save the test and adapter before freezing the revision. Use the project’s pinned Playwright and a fixed viewport. Select just the intended test and project. The following standalone run opts in to recording and trace capture. `GUIDE_FILE` is the example test’s input.

```sh
export GUIDE_FILE="$REVIEW/guide.json"
UMPIRE_E2E_OUTPUT_DIR="$REVIEW" node --input-type=module <<'JS'
import { runPlaywrightRecipe } from "./scripts/playwright-recipe.mjs"
const result = await runPlaywrightRecipe({
  args: ["tests/proof.spec.mjs", "--project", "chromium"],
  record: true
})
console.log(result.actual, result.recordings)
if (!result.ok) process.exitCode = 1
JS
```

The adapter prints the run directory and returns a `file` for each indexed attempt. Keep the first failure alongside any retry. The private attempt contains timed mouse samples, viewport dimensions and JPEG frames captured after assertions. Capture also tries to preserve a failed assertion before rethrowing it. Use the [trace](review-handoff.md#read-a-missing-value-from-a-playwright-trace) for intermediate states. A nearby screenshot alone cannot establish that an assertion passed.

For hover or parallax, use the recorder callback’s `move` helper, for example `await move(nightButton, { duration: 400 })`. It drives Playwright’s browser mouse toward the control. Assert hover, dwell, displacement and return to rest in the app. Check for accidental selection and verify keyboard, reduced motion and touch behavior separately. Split long journeys before 100 frames, 10,000 pointer samples or 16 MiB per attempt. Keep the same origin and viewport throughout capture.

### Compare rrweb with frames

For the single-page pilot, add `rrweb: true` to the options passed to `recordWebJourney` in the test above. For a copied recorder, set `UMPIRE_PLUGIN_ROOT` for that run to the verified CLI snapshot or plugin root containing `runtime/verify-recorder.js`. Use only a disposable page with synthetic content. The local recorder runs on the Playwright page during the test. Opening Live preview does not record the reviewer.

Open **Replay** and choose **Sessions** to watch the recorded interactions, or **Frames** to inspect the Playwright screenshots. Both use the same timeline. Drag the slider or choose **Previous frame** and **Next frame** to revisit checkpoints. In Print Studio, compare the letters appearing in search and the task closing on Escape. Playwright supplies every assertion result. Both views collect feedback only.

The pilot stores DOM changes in the private attempt. It masks input text except for prefixes of planned search values in matching labelled search fields. Mark sensitive regions with `data-umpire-private`. Inspect surrounding text, attributes and embedded CSS for private data. Pages with additional screenshot masks, cross-document journeys and unsupported or oversized recordings use frames alone. Limit each attempt to 16 MiB including the event stream and 10,000 rrweb events. Scripts, external resources and canvas operations are excluded from playback.

## Open the review

Set `ATTEMPT` to the returned `file` path. Repeat `--attempt` for up to six attempts. Open the local URL printed by the command. Keep that process running during review.

```sh
umpire verify review --guide "$REVIEW/guide.json" \
  --session "$REVIEW/session" --attempt "$ATTEMPT"
```

Choose **Replay**, an attempt and a checkpoint. **Recorded step** shows the instruction that led to the highlighted result. Answer the question beside it. Use **Previous frame**, **Next frame**, **Play**, **Pause** or the timeline. **Enlarge target** centers a small result and hides the recorded pointer. Replay shows sampled frames at their recorded times. The pointer label distinguishes recorded positions from interpolation. Reduced motion uses discrete updates. Playback sends no inputs to the app. A missing, expired or unreadable frame needs another attempt or a live check.

For live review, independently confirm the preview is safe for the selected role. Each preview document must return HTTP 200 on the approved origin with `X-Umpire-Build` set to the exact full reviewed head. Derive this header from the deployed build. For direct interaction with the embedded app, use a preview that permits embedding in the local review page. Keep production framing protections intact. Omit `--attempt` for live-only review.

### Verify in the integrated browser

Use a disposable preview where the same actions are safe to perform twice. Check the planned actions before enabling automation. Playwright runs the journey in an independent, anonymous Chromium session in the background. It uses the component’s installed `@playwright/test` and browser. Keep the command running. It prints a private URL and opens no windows.

```sh
umpire verify review --native --background --root "$PROJECT" \
  --guide "$REVIEW/guide.json" \
  --session "$REVIEW/native-session" --attempt "$ATTEMPT" \
  --preview "$PREVIEW" --build "$HEAD"
```

To revisit a single result on an ordinary project, add `--start OBSERVATION` to the command above. You can also launch from a failed [Library run](#start-from-a-task). No separate Playwright plugin, recorded attempt or synthetic flag is needed. Use a project with an installed Chromium browser and a matching build header on each declared document.

Open the private review URL in the requesting chat’s integrated browser. This is the default even when supplying `--root`. Reuse the tab through the review. Playwright performs the planned actions, checks prerequisites and stops at the requested result. If it asks before a step, use the highlighted control yourself or choose **Continue** to let Playwright perform it. Either choice also allows that step in the independent check.

Click, type, drag or scroll in the preview to take over. The current action finishes before control changes. Playwright waits while you explore, including through pauses and partial input. Complete the prompted action and its expected result, or restore a result you changed, to resume on the same page. **Resume guide** returns to the current check if you went elsewhere. Use **Move** to uncover the app. Escape goes to the app. Shift + Escape focuses the guide controls.

To keep exploring even when the result matches, choose **Hide guide**. The app stays interactive until you choose **Resume guide**. For a visible prompt while exploring, choose **More → Take control** at a prompt or result, then **Hand back** when ready. During setup, **Take control** is directly available. In a second view, **Take control here** transfers input to that view.

**Confirm** checks the live result again and records just your decision. **More → Replay setup** starts fresh. The prepared page expires after ten minutes without interaction. Saved decisions survive.

Setup uses a fresh anonymous browser context and allows same-origin GET requests on the approved preview. It stops on redirects, unexpected documents, blocked requests or build changes. Use only disposable data. Keep sign-ins, secrets and data-changing actions out of the guide and the interactive preview. Mark private regions with `data-umpire-private`. The masked preview stays transient unless you [save an annotated finding](#inspect-a-live-preview). **Start manually** opens a fresh embedded app session for unsupported workflows. That option and ordinary full manual reviews require the preview helper and framing permission below. Keep the private link on the reviewer’s machine.

For feedback only, omit `--background` and `--root`. Use `--review-port 41234` if the development preview needs a fixed loopback origin for framing. The private path still changes on startup.

Serve the packaged `runtime/verify-preview.js` on the disposable preview origin. Configure the preview with the **origin only** of the printed URL, such as `http://127.0.0.1:41234`. Allow that origin to frame the development preview. Keep the private path out of the app. In the preview's startup module, pass the build ID from the app and the configured review origin. Test IDs work directly. Map any role or label targets to the app's own controls. Return all exact matches so the guide can detect ambiguity.

```js
import { enableNativePreview } from "/verify-preview.js";

enableNativePreview({
	reviewOrigin,
	build,
	locate(target) {
		if (target.by === "role" && target.role === "searchbox")
			return document.querySelectorAll(
				`input[type="search"][aria-label="${CSS.escape(target.name)}"]`,
			);
		return [];
	},
});
```

Open the full private URL in the requesting chat’s integrated browser. Follow **Your turn** in the app. The pointer shows where to act. Once the guide detects your action, it highlights the result and asks a question. Choose **Confirm** (**Looks right** in feedback mode), **Reject** or **Skip**. Use **Add a note** before deciding if you want to explain a finding.

Under **More**, **Guide me** returns to the current action and **Check again** looks for a valid result first. If a prerequisite is missing after a reload, follow its cue to return to the requested check. Saved answers and draft notes stay in place. The preview checks its own path and repeats the document GET without credentials to compare the build header. Fix framing, redirects or a changed build before resuming.

When all results are confirmed and Playwright passes, choose **Approve review**. This saves the human decision and the independent check together for this guide. A recorded attempt supplies Replay only. If Playwright fails, fix the preview and choose **Run Playwright again**. Approval rechecks the build on the declared routes and requires a pass within 30 minutes. Use the same private session to resume saved answers for up to seven days. Changing a decision clears approval.

### Start from a task

Use the local browser dashboard for task-linked verification. Select an existing local issue UUID for `TASK`. To register a guide without starting a review, supply its verified plan and any approved synthetic evidence. Omit optional files if unavailable. Include `--prerelease` on first registration for a pre-release feature.

```sh
umpire verify library --root "$PROJECT" --task "$TASK" \
  --guide "$REVIEW/guide.json" --attempt "$ATTEMPT" \
  --screenshot "$REVIEW/board.png" --prerelease
umpire verify library --root "$PROJECT"
```

For a live task, add `--task "$TASK" --dashboard` to the integrated browser command above. This registers the guide and prints JSON with a task link in `dashboard` and the private review link in `url`. Use the **origin** of `url` for preview framing. Keep both links private. Open the dashboard link, choose **Start verification** and use **Back to task** to return. Other registered journeys for that same project, build, preview origin, role and fixture open from their own tasks. A standalone dashboard without a connected live build offers **Open replay**. Hosted dashboards and embedded widgets do not receive private launch links. Run independent reviewer sessions separately from the local task library.

From the local browser dashboard, choose **Verification library** beside **Archive** to see all registered project guides without starting a review. The board filters do not limit this list. Each guide shows its last regression result, or the latest background check if no regression has run. Expand a guide for its steps and run history. The dashboard can read saved results offline. A connected project preview enables runs of its authorized task and matching plan. A synthetic fixture also supports compatible historical guides. Open **Library** inside the task review for private evidence and playback.

Choose **Replay failure** on a failed regression or in **Run history**. The player starts on the failed checkpoint from that run. Use the frame controls to review the lead-up and **First failure** to return. A generated test captures the failed assertion only. If a run predates capture, the build cannot be verified or capture fails, the summary stays available without a replay.

Choose **Verify fix in Live preview** when a different build is connected for the same task and journey. Supply the matching plan with `--fix-guide FILE` or reconnect the task on a newer build. Without recording, use the action directly on the failed run. Umpire saves the failed check ID so you can reopen it from history. On a synthetic preview you can also open the saved failure replay and follow the same action into the embedded app. Playwright runs an independent check against the new build. The Library requires a synthetic fixture to rerun tests generated from recorded sessions. For an [Inspect task](#reproduce-an-inspect-task), run the test from the dashboard task instead. Automatic setup records no decisions. Review all checks yourself before approving the full guide. **Back to library** returns to the results. The new result belongs to the original guide’s history and leaves the failed run intact.

**Latest** selects the most recently registered version per task, repository, environment, role, fixture and set of journey IDs and test names. **Pre-release** filters that selection. **All versions** includes older plans. Filter by task or guide, select the target build and run one guide or the filtered set. A batch uses the selected disposable server, including for historical plans. It never reconnects to an archived URL. Matching Playwright checks run sequentially by guide. On a synthetic fixture this includes reproduced findings from that guide and its earlier versions. A project run with saved generated tests reports them as blocked. An unavailable or incompatible fixture requires another run. Results include the tested build and cannot approve a review.

The project’s local SQLite tracker holds plans, approved screenshots and attempts, decision summaries without notes, run results, failed regression frames, generated regression inputs and specs. A task may have several guides. Importing the same guide again preserves its original version order. Task library evidence persists beyond the seven-day private review window. Use **Pin to task** in History to retain a completed session, including its notes. Remove this copy separately in Library. Deleting a private clip does not remove a pinned copy or a generated test. Use disposable data for suites. Captured frames mask password controls, child frames and elements marked `data-umpire-private`. Other visible text can appear in the saved replay. Back up the project tracker as private data, including its binary evidence.

### Inspect a live preview

Use the local reviewer on a task-backed review with `--native --background --task`. Include `--dashboard` for direct links to created tasks. A recording is optional. Shared reviewer links and Replay do not create tasks.

1. Choose **Inspect** at a live prompt or result. Select an element or click a point on the frozen image. Tab and Enter pin a control. **Move pin** changes the selection. Escape cancels. Selecting the image leaves the running app alone.
2. Describe the problem and expected result. Correct the suggested guide steps to match what happened. Select **Separate from this check** for a different issue. Review the image and labels for sensitive data, including values echoed by the app. The embedded helper reconstructs a view from the document. Check external assets, canvases and scrolled regions before saving.
3. Use **Save & continue** to return to the same decision. Reopen **Findings** later or choose **Create regression task** straight away. The local task receives the annotated PNG, steps, target, viewport, path, build and source check. A related issue links to its parent task. **Open task** goes to the dashboard. Saving a finding never confirms or rejects a check.
4. After the last decision, **Keep exploring** stays in the same live app. New findings start as separate issues. Up to 12 recent control selections, edits by control name and Escape presses in the current document help draft steps. The list stays in memory until you leave exploration or the document. It omits typed values, pointer movement and idle time. Add missing steps yourself. **Back to review** returns to the saved decisions.

Private findings expire after seven days by default or the configured capture retention period. The session prunes them on access and while running. The limit is 64 findings or 64 MiB per review. Removing or expiring a finding keeps the local regression task and its evidence. To capture the reviewer’s interactions on an approved synthetic fixture, use **Record** and **Flag** as described below.

### Reproduce an Inspect task

Open the regression task in the local dashboard. Use the connected `--dashboard` review with the matching original guide, a disposable loopback Chromium app and, for fix verification, `--fix-guide` pointing to a distinct build of the same journey. This flow works without session recording.

1. In **Playwright regression**, check **Test steps and expectation**. Choose where to stop, which control to check and the expected state. For a point pin or an older finding, choose a guide control. Umpire runs only the approved single-page guide steps. Examine any extra detours, timing or purely visual issues manually. Notes never become executable actions.
2. Choose **Reproduce & generate test**. Two isolated runs check the original build. **Replay original** plays masked frames from a new Playwright run. The original annotation remains under **Visual evidence**. Blocked, intermittent and passing runs cannot establish a reproducible failure.
3. Expand **Playwright test** to inspect and download the generated `.spec.mjs`. For a standalone rerun with the project’s Playwright installation, set `UMPIRE_PREVIEW_ORIGIN` and `UMPIRE_TEST_BUILD` to the approved fixture. Review the source before adding it to a test suite.
4. After two failures, choose **Verify fix**. Umpire checks the same test twice on the configured fix. Both runs must pass for **Fix verified**. Compare **Replay original** and **Replay fix**. The task retains the test and results locally across reloads. Human approval remains a separate decision.

### Capture a reviewer’s journey

Add `--synthetic` to the integrated browser command only for disposable, single-document fixtures at `http://127.0.0.1:PORT`. The app uses the same preview helper. Set `synthetic: true` in `enableNativePreview` only if all page content is synthetic and approved for recording. Its default protects text and strips most attributes, which can reduce playback fidelity. Exclude private regions with `data-umpire-private`. Input capture is limited to planned search prefixes. The app can echo input into page text or images, so never use real secrets.

1. Choose **Record** and read the privacy notice. Consent starts capture inside the preview. **Pause** ends the clip. Resuming starts a new clip. A hidden tab, reload or unsupported document can interrupt capture. Recheck the cue when you return.
2. Choose **Flag**, point to a control or use Tab and Enter, describe the issue and choose **Save & continue**. Escape cancels the picker. **Flag this step** needs no target. Select **Separate from this check** for a detour. The note never changes a verdict. Without recording, only the note and target are saved.
3. **History** pauses recording. Choose a clip, checkpoint, retry or finding to seek. Uncheck **Skip quiet periods** for original timing. A recording can be interrupted or incomplete. Use **Replay** for the separate Playwright attempt. Delete unneeded clips and attached test results from History.
4. Choose **Create regression test** on a saved finding. Verify the target, expected result and synthetic data before **Generate and run**. Inspect and copy the generated `.spec.mjs` into the project’s authorized suite. Inspect the trace or check manually for incomplete journeys, unsupported actions and applications needing non-GET traffic. Playwright runs the recorded steps twice with clean contexts. To check a reproduced failure, serve a distinct build at the same origin and enter its full SHA. Alternatively, start the synthetic review with `--fix-guide "$REVIEW/fixed.json"` for the same journey on a separate local build. **Verify fix** then checks that build without a pasted SHA. **Regression protected** requires the same test to fail twice on the original build and pass twice on the fix. Keep the spec in the project for ongoing protection. For later runs set `UMPIRE_TEST_BUILD` and `UMPIRE_PREVIEW_ORIGIN` to the intended local fixture.

Clips are held in the private session. Use `--capture-mib` (1–256, default 64 per reviewer) and `--retention-days` (1–7, default 7). The server prunes expired clips on access and periodically for active sessions. Stop the review and clean up its private directory after use. A full store or recording gap never grants approval. Each clip is bounded to 10,000 rrweb events and 500 semantic actions. Start a new recording from the beginning of the journey for a self-contained reproduction.

### Verify independently

With background checks enabled, **Reviews** offers a fresh Playwright run and a separate walkthrough. Without a reviewer file, **Verify independently** creates a new local session. These reviews support comparison only. Keep the private link on your machine.

For distinct local reviewer credentials add `--reviewers "$REVIEW/reviewers.json"` to the integrated browser command. Create the file under the private directory before launching, using separate random credentials. The example uses two test identities.

```sh
bun -e 'const reviewers = ["Reviewer A", "Reviewer B"].map(name => ({name, token:crypto.randomUUID()})); require("node:fs").writeFileSync(process.argv[1], JSON.stringify({required:2, reviewers}, null, 2), {mode:0o600,flag:"wx"})' "$REVIEW/reviewers.json"
```

Give each authorized reviewer only their own code. The roster must be a private regular file, mode 0600. The loopback server requires access on the same machine. A code authenticates its holder. Do not treat shared codes or two test accounts as proof of two people. Use disposable browser profiles and reset the fixture for each person. Use **Switch reviewer** to sign out in the current tab.

Finish the live checks, approve with a fresh Playwright pass or record the rejected checks. Choose **Reviews** and **Submit for comparison** to lock the decisions and reveal other submissions. Sharing completed recordings and findings with submitted reviewers is optional. **Watch** opens shared clips. **Refresh comparisons** checks for new submissions. Each configured reviewer counts once. A submitted rejection holds approval even when the threshold is met. Changing the build or roster creates a separate review. Local comparisons and credentials never grant GitHub identity or formal run acceptance.

### Verify with Chromium

Use a separate window only on request or when a required browser feature is unavailable in the integrated browser. Explain that limitation first. The component must have `@playwright/test` and its Chromium browser installed.

```sh
umpire verify review --guide "$REVIEW/guide.json" \
  --session "$REVIEW/session" --attempt "$ATTEMPT" \
  --external --root "$PROJECT" --preview "$PREVIEW" --build "$HEAD"
```

1. The command opens one Chromium window with the preview and review panel together. Perform the highlighted action yourself. The panel moves out of the way of the highlighted control.
2. The guide moves to the result automatically. After Escape, judge focus first. Then look for the separate highlight on the search field. Use **More** then **Guide me** or **Check again** to return to the relevant cue. For a missing or ambiguous control, changed build or wrong route, follow the recovery instruction or leave the check pending.
3. Add optional feedback and choose **Confirm**, **Reject** or **Skip**. Skipped checks stay pending. Complete earlier steps live before confirming a later step. A replay decision records feedback only. Revisit a checkpoint to change a decision or choose **Undo** to return it to pending. Saved decisions resume from the private session for that guide.
4. Choose **Hide guide** to pause and **Resume guide** to continue. Escape belongs to the app while it has focus. **Restart journey** returns to the starting route. **Replay** stays in the same window. Close the window or press Ctrl-C in the terminal to stop the server.

Live guidance targets the preview’s root document in a sandboxed, cross-origin frame. If framing is blocked, the flow depends on a popup or third-party sign-in, or a target is inside another frame, use the native suite or [manual review](../../umpire/references/code-review.md#guide-a-teammate-review). A narrow desktop viewport cannot establish physical touch behavior. Report device gaps explicitly.

## Return a review

Choose **Preview review** under **More** during a live check or directly from Replay or the completed review. Select all checks or the current finding, plain text or GitHub Markdown. Inspect the visible text and the `UMPIRE-REVIEW/1` line together. **Remove notes** excludes them from the draft. Copy the complete report without editing it. The draft includes revision, criterion and observation references, expected state, decision, attempt identity and allowed notes. Keep private recordings outside the report. Nothing is posted automatically.

A complete live review can say **Approve** or **Approve with comments**. A rejection produces **Request changes** or **Reject all checks**. Outstanding manual checks, pending results and replay-only confirmations leave approval incomplete. The author can also receive a single finding. If the privacy or size check holds the draft, remove sensitive material or share a smaller finding. The limit is 60,000 bytes.

## Import feedback

Save the original copied report as `$REVIEW/review.txt`. Preview the mapping first. Compare the guide, revision, source, check IDs, attempted results and notes. After inspecting the preview, set `DIGEST` to its `digest` and repeat the same command with the save options.

```sh
umpire verify import --guide "$REVIEW/guide.json" --feedback "$REVIEW/review.txt"
umpire verify import --guide "$REVIEW/guide.json" --feedback "$REVIEW/review.txt" \
  --session "$REVIEW/session" --save "$DIGEST"
```

Saving keeps a local feedback record. An identical import is safe to repeat. Resolve conflicting verdicts with the reviewer. Preview again after a source, run or input change. To map an ordinary message of up to 800 characters, use `--feedback "$REVIEW/message.txt" --observation search`. A message or copied report has an unverified sender.

For an existing GitHub review or PR conversation comment, use its exact permalink in `SOURCE`, ending in `#pullrequestreview-<id>` or `#issuecomment-<id>`. Set `REVIEWER` to the designated login. The command reads GitHub and leaves the provider unchanged.

```sh
umpire verify import --guide "$REVIEW/guide.json" \
  --source "$SOURCE" --root "$PROJECT" --reviewer "$REVIEWER"
```

To inspect proposed human evidence, add `--run "$RUN_ID" --journal "$UMPIRE_JOURNAL"` for the matching frozen run. For integrated approval, include `--session "$REVIEW/native-session"` so Umpire can match the original private decisions and Playwright result. A proposal requires a complete live approval and an active GitHub approval from the designated reviewer on the matching open PR, base and head. A comment, self-review, stale approval or single finding can supply feedback only. Check `proposedEvidence` and the run generation before an explicitly authorized update through `umpire_open_run`. Local import never updates the run, publishes, merges or replaces [recipe receipts](../../umpire/references/executable-verification.md#bind-and-execute-a-delivery-check) or independent teammate review.

## Recheck a fix

Keep the previous guide, original report and failed attempt. Generate `fixed.json` for the corrected head in the same repository and PR. Compare the two guides with the original report.

```sh
umpire verify recheck --guide "$REVIEW/fixed.json" \
  --previous "$REVIEW/guide.json" --feedback "$REVIEW/review.txt"
```

The plan shows prior findings, reproduction steps, affected journeys and outstanding requirements. Default to full coverage. Add `--affected pilot` only when the diff is isolated to that journey. Shared navigation, changed dependencies or uncertain scope can still broaden the plan. Run the required checks on the new revision. When the plan returns `start`, pass that observation ID to the new review, for example `--start search`. A native background review on a project prepares the check with Playwright. In a manual review, reproduce earlier transitions before confirming it live. Obtain a fresh decision from the designated reviewer.

## Protect and remove local evidence

Use synthetic data. Screenshot capture masks password inputs, elements marked `data-umpire-private` and any additional Playwright locators passed through `mask`. Inspect the rest of the page before recording. Traces, logs, fixture inputs, other screenshots and notes can still contain private data. Give reviewers access only to approved artifacts for the exact revision.

Replay attempts expire after seven days. Expiry leaves files on disk. Follow the project’s retention rules. After the review, close the review tabs, stop the server and delete the dedicated private directory when its contents are no longer needed. Check for separately stored Playwright output, copied reports and shared artifacts. Preserve required run receipts and audit history under their own retention policy.
