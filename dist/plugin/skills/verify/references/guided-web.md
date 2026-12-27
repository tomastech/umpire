# Guide a web review

A reviewer can inspect what an E2E test saw, try the same change in a verified preview and return feedback for each visible result. Keep the original assertion, the reviewer’s decision and the delivery run’s evidence separate.

For terminal use, [install the CLI](../../../INSTALL.md#install-the-terminal-command) once and run `umpire web-guide --help`. A coding host can use its own resolved `bun "<plugin-root>/runtime/cli.js"` in place of `umpire` without a global install.

If you received a guide and recordings, go to [Open the review](#open-the-review). If you received a report, go to [Import feedback](#import-feedback).

## Prepare the guide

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
umpire web-guide plan --input "$REVIEW/input.json" --root "$PROJECT" > "$REVIEW/guide.json"
```

`--root` checks the clean checkout against the requested revision. Omit it when planning from a supplied revision without a checkout. Keep the generated guide intact. Regenerate it when the input changes.

Give each journey, step and observation a distinct stable ID. A journey starts at its `route`. Set a step’s `route` to the expected path **after** navigation, then verify content unique to the destination. Use paths without queries or fragments. Choose a unique role and exact accessible name, exact label or test ID. Supported actions are `fill`, `click`, `press`, `hover`, `move` and `observe`. Result checks are `visible`, `focused`, `checked`, `hovered`, `value` or `text`. Supply `expected` for exact value and text checks only.

Use separate automated and human criteria. Independent review stays outside journey assertions. For an unsafe or ambiguous mapping, add an `unmapped` entry such as `{"id":"contrast","criterionId":"review","reason":"Inspect the focus outline manually."}`. Uncovered criteria also appear under `manual`. Keep these checks pending for the project’s own review process.

## Record an attempt

Capture is optional. When authorized to extend the native Playwright suite, copy the [recorder](../assets/web-guide-record.mjs) and [recipe adapter](../assets/playwright-recipe.mjs) into the project’s `scripts/` directory. Add the following pattern to the owning test. This example uses `tests/proof.spec.mjs`. Its title must match the journey’s `test`. Keep the same assertions on ordinary runs.

```js
import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { recordWebJourney } from "../scripts/web-guide-record.mjs";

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

## Open the review

Set `ATTEMPT` to the returned `file` path. Repeat `--attempt` for up to six attempts. Open the local URL printed by the command. Keep that process running during review.

```sh
umpire web-guide review --guide "$REVIEW/guide.json" \
  --session "$REVIEW/session" --attempt "$ATTEMPT"
```

Choose **Replay**, an attempt and a checkpoint. Compare the assertion with the highlighted result. Use **Previous**, **Next**, **Play**, **Pause** or the timeline. **Enlarge target** centers a small result and hides the virtual cursor. Replay shows sampled frames at their recorded times. The pointer label distinguishes recorded positions from interpolation. Reduced motion uses discrete updates. Playback sends no inputs to the app. A missing, expired or unreadable frame needs another attempt or a live check.

For live review, independently confirm the preview is safe for the selected role. Each preview document must return HTTP 200 on the approved origin with `X-Umpire-Build` set to the exact full reviewed head. Derive this header from the deployed build. Use a preview that permits embedding in the local review page. Keep production framing protections intact. The component must have `@playwright/test` and its Chromium browser installed. Supply all three live options together. Omit `--attempt` for live-only review.

```sh
umpire web-guide review --guide "$REVIEW/guide.json" \
  --session "$REVIEW/session" --attempt "$ATTEMPT" \
  --root "$PROJECT" --preview "$PREVIEW" --build "$HEAD"
```

1. The command opens one Chromium window with the preview and review panel together. Perform the highlighted action yourself. **Show action** repeats the cue. The panel moves out of the way of the highlighted control.
2. Choose **Show result** and inspect the named control. After Escape, judge focus first. Then look for the separate highlight on the search field. For a missing or ambiguous control, changed build or wrong route, follow the recovery instruction or leave the check pending.
3. Add optional feedback and choose **Confirm**, **Reject** or **Leave pending**. Complete earlier steps live before confirming a later step. A replay decision records feedback only. Revisit a checkpoint to change a decision. Saved decisions resume from the private session for that guide.
4. Choose **Hide guide** to pause and **Resume guide** to continue. Escape belongs to the app while it has focus. **Restart journey** returns to the starting route. **Replay** stays in the same window. Close the window or press Ctrl-C in the terminal to stop the server.

Live guidance targets the preview’s root document in a sandboxed, cross-origin frame. If framing is blocked, the flow depends on a popup or third-party sign-in, or a target is inside another frame, use the native suite or [manual review](../../umpire/references/code-review.md#guide-a-teammate-review). A narrow desktop viewport cannot establish physical touch behavior. Report device gaps explicitly.

## Return a review

Choose **Preview review**. Select all checks or the current finding, plain text or GitHub Markdown. Inspect the visible text and the `UMPIRE-REVIEW/1` line together. **Remove notes** excludes them from the draft. Copy the complete report without editing it. The draft includes revision, criterion and observation references, expected state, decision, attempt identity and allowed notes. Keep private recordings outside the report. Nothing is posted automatically.

A complete live review can say **Approve** or **Approve with comments**. A rejection produces **Request changes** or **Reject all checks**. Outstanding manual checks, pending results and replay-only confirmations leave approval incomplete. The author can also receive a single finding. If the privacy or size check holds the draft, remove sensitive material or share a smaller finding. The limit is 60,000 bytes.

## Import feedback

Save the original copied report as `$REVIEW/review.txt`. Preview the mapping first. Compare the guide, revision, source, check IDs, attempted results and notes. After inspecting the preview, set `DIGEST` to its `digest` and repeat the same command with the save options.

```sh
umpire web-guide import --guide "$REVIEW/guide.json" --feedback "$REVIEW/review.txt"
umpire web-guide import --guide "$REVIEW/guide.json" --feedback "$REVIEW/review.txt" \
  --session "$REVIEW/session" --save "$DIGEST"
```

Saving keeps a local feedback record. An identical import is safe to repeat. Resolve conflicting verdicts with the reviewer. Preview again after a source, run or input change. To map an ordinary message of up to 800 characters, use `--feedback "$REVIEW/message.txt" --observation search`. A message or copied report has an unverified sender.

For an existing GitHub review or PR conversation comment, use its exact permalink in `SOURCE`, ending in `#pullrequestreview-<id>` or `#issuecomment-<id>`. Set `REVIEWER` to the designated login. The command reads GitHub and leaves the provider unchanged.

```sh
umpire web-guide import --guide "$REVIEW/guide.json" \
  --source "$SOURCE" --root "$PROJECT" --reviewer "$REVIEWER"
```

To inspect proposed human evidence, add `--run "$RUN_ID" --journal "$UMPIRE_JOURNAL"` for the matching frozen run. A proposal requires a complete live approval and an active GitHub approval from the designated reviewer on the matching open PR, base and head. A comment, self-review, stale approval or single finding can supply feedback only. Check `proposedEvidence` and the run generation before an explicitly authorized update through `umpire_open_run`. Local import never updates the run, publishes, merges or replaces [recipe receipts](../../umpire/references/executable-verification.md#bind-and-execute-a-delivery-check) or independent teammate review.

## Recheck a fix

Keep the previous guide, original report and failed attempt. Generate `fixed.json` for the corrected head in the same repository and PR. Compare the two guides with the original report.

```sh
umpire web-guide recheck --guide "$REVIEW/fixed.json" \
  --previous "$REVIEW/guide.json" --feedback "$REVIEW/review.txt"
```

The plan shows prior findings, reproduction steps, affected journeys and outstanding requirements. Default to full coverage. Add `--affected pilot` only when the diff is isolated to that journey. Shared navigation, changed dependencies or uncertain scope can still broaden the plan. Run the required checks on the new revision. When the plan returns `start`, pass that observation ID to the new review, for example `--start search`. A jump locates the finding. Reproduce earlier transitions before confirming it live. Obtain a fresh decision from the designated reviewer.

## Protect and remove local evidence

Use synthetic data. Screenshot capture masks password inputs, elements marked `data-umpire-private` and any additional Playwright locators passed through `mask`. Inspect the rest of the page before recording. Traces, logs, fixture inputs, other screenshots and notes can still contain private data. Give reviewers access only to approved artifacts for the exact revision.

Replay attempts expire after seven days. Expiry leaves files on disk. Follow the project’s retention rules. After the review, close the review tabs, stop the server and delete the dedicated private directory when its contents are no longer needed. Check for separately stored Playwright output, copied reports and shared artifacts. Preserve required run receipts and audit history under their own retention policy.
