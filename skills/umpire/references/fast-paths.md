# Operational fast paths

Use after the relevant [scope](select-project.md), [acceptance](acceptance-gates.md) and [ownership](coordination.md) decisions. These are cheaper implementations of the same gates, not shortcuts around them. Check installed `gh`/gh-stack help once per run/tool version. Reuse verified identities and capabilities locally. Refresh mutable state at the gate that consumes it.

- [Choose a project fast path](#choose-a-project-fast-path)
- [Resume an ordinary pull request](#resume-an-ordinary-pull-request)
- [Deliver standalone maintenance](#standalone-maintenance)
- [Batch GitHub reads](#github-read-batches)
- [Update issues and pull requests](#issues-project-updates-and-pull-request-gates)
- [Collect browser evidence](#browser-navigation-and-evidence)
- [Schedule screenshots and checks](#screenshots-and-validation-scheduling)

## Choose a project fast path

Use the selected project's [saved entries](project-profile.md#reuse-a-project-fast-path). Examine the matching component, trigger and prerequisites, then examine the observed result. Use the documented full check if the shortcut cannot cover the change. To propose a session discovery for the team, use [`$umpire improve`](improve.md).

The following sections document Umpire's own GitHub and browser helpers for operations that need them.

## Resume an ordinary pull request

Use the selected direct or standalone route. Keep one [checkpoint](../assets/templates/checkpoint.md) and accepted packet. Give scouts and reviewers the recorded repository, worktree, frozen base and current PR head. Refresh mutable facts at the gate that consumes them. Dependent layers follow [stacked delivery](worktrees-and-stacks.md#publish-and-integrate).

1. Verify the selected tracker route, fetch the exact target and batch the required claims. Check for an existing delivery and branch collisions. Use `worktree start` from the primary checkout. Repeat it with the original arguments to verify and resume the recorded checkout, including its original base after the target advances. Apply the existing ownership checks each time. Cleanup is opt-in.
2. In the clean delivery checkout, [record the checks and render the verification summary](pull-requests.md#record-and-publish-verification). Save the rendered body in the local draft. Run `publish-pr` with that ID, the frozen head and a current private receipt for the active delivery and area claims. Include the issue claim for tracked work. Use an acquire or renew receipt containing only the claims still held. A successful batch already verifies its own readback. Save the verified PR number before showing its card. If publication is interrupted, read the destination first. Verify and bind any matching PR. Retry with the same record and frozen head only after confirming absence. The command confirms an open same-repository PR and refuses a conflicting head, assignee, base, or binding.
3. Use the project's checks for draft verification and mark the PR ready when the handoff gate allows it. After readiness, use one bounded [CI wait](reconciliation.md#prove-the-parent-reached-main) per submitted head when the merge gate has named policy checks. While pending, keep the same watcher and perform independent work. Refresh the [verification summary](pull-requests.md#refresh-a-bound-pull-request) with the current results. Refresh applicable branch rules, feedback, claims and head/base before an authorized merge. A replaced head invalidates the previous result.
4. After merge, use live proof with the same accepted packet. Record the verified merge commit and target. Close only eligible linked records, then release the exact claims in one batch. Use separate authorization for cleanup.

Set `UMPIRE_PLUGIN_ROOT` to the installed plugin directory. Set the other variables from the checkpoint and the selected local record.

```sh
bun "$UMPIRE_PLUGIN_ROOT/runtime/cli.js" worktree start \
  --root "$UMPIRE_PRIMARY" --run "$UMPIRE_RUN" --path "$UMPIRE_WORKTREE" \
  --repo "$UMPIRE_REPO" --remote "$UMPIRE_REMOTE" --base "$UMPIRE_BASE_SHA" \
  --target-branch "$UMPIRE_TARGET_BRANCH" --branch "$UMPIRE_DELIVERY_BRANCH" --workflow delivery
bun "$UMPIRE_PLUGIN_ROOT/runtime/cli.js" publish-pr "$UMPIRE_LOCAL_PR_ID" \
  --root "$UMPIRE_WORKTREE" --repo "$UMPIRE_REPO" --remote "$UMPIRE_REMOTE" \
  --run "$UMPIRE_RUN" --head-sha "$UMPIRE_HEAD_SHA" --claim-receipt "$UMPIRE_ACTIVE_RECEIPT" \
  --area "$UMPIRE_AREA" --issue-rest-id "$UMPIRE_ISSUE_REST_ID"
```

Repeat `--area` for each affected area. For standalone delivery, use `--standalone` in place of `--issue-rest-id`. The publisher verifies the recorded worktree and named claims before writes. It opens a draft for the initial delivery head. Use the ordinary update procedure when a published PR needs a new revision. For publication from an older worktree without a recorded start or with legacy claims, use the [manual route](pull-requests.md#publish-without-overwriting-concurrent-edits).

## Standalone maintenance

Use this sequence after the project profile or the user's explicit request selects [standalone delivery](standalone-pr.md).

1. Gather repository identity, current default branch, matching PRs and exact claim keys in one preflight. When the profile identifies all affected areas, read their claims with the delivery claim in one batch. Verify ownership before edits and use the isolated checkout.
2. Freeze the head and comparison base. Compare the entire diff with the recipe's eligibility rule. Run the focused check and use lead review when the project policy permits it. Fall back to normal checks if the diff, risk or required evidence falls outside the recipe.
3. Use one fresh pre-merge snapshot for the PR and proof checks. Include complete feedback and applicable branch rules. With explicit merge authority, check the expected head at merge and verify the accepted tree on fetched main before post-merge steps. Read back each uncertain write before retrying.

## GitHub read batches

Use the exact item and field identity for a single Project update and its readback. The typed runtime resolves those IDs without scanning the board. Reuse full snapshots for discovery during the same phase. When an existing integration delivers a provider event, use it to trigger exact-target readback. Otherwise, bound refresh to the active target and respect provider rate-limit and retry signals.

For two or more refs, use a supported read-only batch and paginate to completion. Mutate only exact targets under the current ownership token. Use [gh_snapshot.py](../../../scripts/gh_snapshot.py) for complete claim and project inventory JSON.

Set `UMPIRE_SKILL_ROOT` to the absolute installed skill directory before you run the examples.

```sh
python3 "${UMPIRE_SKILL_ROOT:?}/scripts/gh_snapshot.py" claims --repo "${UMPIRE_REPO:?}"
python3 "${UMPIRE_SKILL_ROOT:?}/scripts/gh_snapshot.py" project --id "${UMPIRE_PROJECT_ID:?}"
```

The claims query reads ref heads and `claim.json` blobs together. It requests up to 100 entries per page in each namespace. It reads both legacy branch refs and non-branch notes refs. Both inventories are fully paginated. Duplicate resources across them fail closed. It validates every record before optional `--active-only` filtering.

An active expired claim remains occupied. Keep the observed SHA token, actual ref, run, scope, expiry and snapshot timestamp. Use [claim.py](../../../scripts/claim.py) for exact-token status/acquire/renew/release and mutation readback. A discovery snapshot never grants ownership. Do not alter or delete old claim refs to speed discovery. Authorized relocation follows [storage migration](claim-storage.md).

The project command walks items and live field definitions separately. It retains archived, null/inaccessible, draft and pull request content distinctions and checks bounded nested connection counts. A truncated nested connection fails explicitly rather than yielding a successful partial inventory. Field-value types outside the documented selection still need their owning query before a decision. Examine the returned project identity/repository membership. Neither item counts nor a Status value establishes eligibility: inspect canonical bodies, comments, native prerequisites, accepted delivery and overlapping claims.

Both commands use the installed `gh` credentials for GitHub.com. They reject arbitrary queries and mutations. They limit subprocess time, output and page count. An error prevents either command from returning a complete snapshot. They do not inspect credentials or cache authorization.

For an unsupported host/schema or nested truncation, use the canonical paginated [discovery recipes](github-discovery.md) and resolve missing data. Do not treat an error as zero work. Snapshot output can contain repository issue metadata. Keep private-project output local and publish only reviewed safe excerpts.

`claim.py list` inventories both namespaces in one remote read and fetches their observed objects in one batch before reading local records. The GraphQL bulk path uses `max(1, ceil(L / 100)) + max(1, ceil(N / 100))` requests for L legacy and N notes claims, including successful empty pages. These are source-derived request counts, not measured latency claims. Mutable inventories are not transactionally frozen across pages. Immediately before a write, reread the target by its verified ID and every mutable prerequisite used to authorize the operation.

## Issues, project updates and pull request gates

Keep a local run record. Record the repository, project node ID, number and owner. Include field, option and item IDs, issue REST IDs and numbers, and pull request identities. These IDs have different meanings. Discover these identifiers once. Keep the original observations.

After a change, refresh the affected records. A body edit alone does not require a new inventory of projects, labels and milestones. Never commit private routing paths or credential details in that manifest.

After canonical selection, batch the independent reads. Screen every remote payload before displaying it. Set `UMPIRE_PLUGIN_ROOT` to the installed plugin directory. Use a shell with pipeline failure reporting so a failed upstream read stops the batch.

```sh
gh issue view "${UMPIRE_ISSUE_NUMBER:?}" --repo "${UMPIRE_REPO:?}" \
  --json number,title,url,state,stateReason,body,assignees,labels,milestone,closedByPullRequestsReferences |
  bun "${UMPIRE_PLUGIN_ROOT:?}/runtime/cli.js" track screen
gh api --paginate --slurp "repos/${UMPIRE_REPO:?}/issues/${UMPIRE_ISSUE_NUMBER:?}/comments?per_page=100" |
  bun "${UMPIRE_PLUGIN_ROOT:?}/runtime/cli.js" track screen
gh api --paginate --slurp "repos/${UMPIRE_REPO:?}/issues/${UMPIRE_ISSUE_NUMBER:?}/dependencies/blocked_by?per_page=100" |
  bun "${UMPIRE_PLUGIN_ROOT:?}/runtime/cli.js" track screen
```

For each connection used in the decision, paginate the pull request, parent and sub-issue data independently. Hold the decision if completeness remains unknown. Do not pass concatenated `gh --paginate` GraphQL JSON objects to one `json.loads`. Use explicit cursor requests, `--slurp` where supported, or an incremental JSON decoder. Check GraphQL `errors` even when the process succeeds. A nested `first:100` is not automatically paginated by the outer connection.

For project updates, reuse discovered item/field/option IDs with the installed machine interface:

The offline [typed update planner](reconciliation.md#plan-exact-single-select-updates) can resolve a complete snapshot plus explicit desired values into exact IDs and no-ops. It emits argument arrays and never executes them or decides acceptance.

```sh
gh project item-edit --id "${UMPIRE_ITEM_ID:?}" --project-id "${UMPIRE_PROJECT_ID:?}" \
  --field-id "${UMPIRE_STATUS_FIELD_ID:?}" --single-select-option-id "${UMPIRE_STATUS_OPTION_ID:?}"
```

This example is a mutation and requires the corresponding ownership/acceptance gate. Prepare the issue and pull request metadata changes together. Acquire the applicable short locks before the writes. Read back the changes once.

GraphQL mutation aliases or multiple CLI operations can succeed or fail separately. Inspect partial successes before you retry, never replay an entire batch blindly. Preserve concurrent issue and pull request body edits. Keep short locks out of builds, browser checks and HITL waits.

One pull request query returns the head, base, body and review results. It also returns the draft status, merge eligibility, merge state and checks:

```sh
gh pr view "${UMPIRE_PR_NUMBER:?}" --repo "${UMPIRE_REPO:?}" \
  --json number,url,state,isDraft,headRefName,headRefOid,baseRefName,baseRefOid,mergeable,mergeStateStatus,body,reviewDecision,reviews,statusCheckRollup,autoMergeRequest,mergeCommit,mergedAt |
  bun "${UMPIRE_PLUGIN_ROOT:?}/runtime/cli.js" track screen
```

That summary alone is not the gate. Paginate review threads/comments/check/status connections where the CLI omits completeness information. Inspect applicable branch rules, queue requirements and mandatory reviews. Reuse static narrative/IDs, but re-read mutable head/base/rules/feedback immediately before integration or authorized main merge. For a PR that targets main, use the saved snapshot and accepted revision for [preflight proof](reconciliation.md#prove-the-parent-reached-main). Build the [acceptance packet](../assets/templates/acceptance-packet.md) from these reads once. Reuse the state the lead already recorded if it still applies.

Before you select the integration command, examine the child stack on GitHub. For a remote multi-child stack, use its numeric stack number. One child with `stack:null` uses the documented [SHA-guarded async path](worktrees-and-stacks.md#single-child-integration). Store a pending request UUID and resume readback instead of resubmitting. A child API never targets the parent/main. Do not probe merge behavior with live test mutations.

After the parent merges, use the live [main-delivery proof](reconciliation.md#prove-the-parent-reached-main) against the original accepted packet. Use saved pull request metadata and fetched Git objects for offline replay. Record `savedPullRequest.mergeCommit.oid` and `observedFetchedTarget` from the proof before closeout.

## Browser navigation and evidence

For a repeatable web journey, select the matching route and test through [web E2E verification](../../verify/SKILL.md#run-the-browser-journey). A proved fixture, test selection and expected result can become a [saved project fast path](improve.md) on request. Keep the full journey as its fallback.

Use the existing host tool or project replay when it exercises the required interaction. Record the missing capability before selecting a fallback. Select the existing shared tab by its ID. Read a fresh page snapshot.

For a native Codex replay, call `umpire_runtime_identity` in the chat that will open the widget. Match its version, head and tree to the expected bundle inventory. If the tool is missing, the source revision is null, or the values differ, refresh the host connection and check again before taking evidence. Open a new widget on the verified connection. A fresh app-server discovery or a disk inventory does not identify an existing chat's server or prove a native click.

If the server revision matches, reuse that server. Capture roles/IDs once for the current document. Navigation resets that inventory. Before input, name the expected route, enabled control or changed content. Act through observed selectors and wait for that condition in the active document. Do not repeat full inventory/setup after every click or use fixed sleeps as proof of readiness.

If the task needs a separate Chrome DevTools Protocol replay, use [browser_helpers.mjs](../../../scripts/browser_helpers.mjs) with the existing transport. The helpers support target activation, navigation, visibility waits and native Enter input. The helper does not discover tabs or start a browser. Keep the actual process/profile/server lifecycle in the caller's `try/finally`, using explicitly owned temporary resources. On macOS, canonicalize the temporary root before you derive vault/key paths: `/var` can alias `/private/var`. A rejected alias is a browser test setup failure, not an app defect.

Inside an existing replay, import helpers relative to that replay and pass its bounded `send` transport and observed IDs:

```js
await activateTargetAndWaitVisible(send, { targetId, sessionId });
await navigateAndWaitVisible(send, {
	url: appUrl,
	targetId,
	sessionId,
	readyExpression:
		"document.querySelector('#ready-control')?.disabled === false",
});
await pressEnter(send, sessionId);
```

Replace the example readiness selector with an observed control. Include actual request/result conditions after input. Use project limits. For missing limits, allow 30 seconds for startup, 15 seconds per transport call and 16 MiB of captured command output. Verify process exit after a timeout. A command can finish after its timeout.

Keep ownership. Ignore callbacks from the previous attempt. Clean up before reuse. A timeout does not confirm cancellation.

After navigation, the driver waits for the returned frame or loader to commit. Only then does it check readiness. The old page cannot satisfy a reload. Declare a known redirect destination with `expectedURL`. Do not loosen readiness to any URL just to pass. Missing loader identity is handled as same-document navigation, not evidence that a new document loaded.

Creating a spare target can hide the primary. Activate the actual primary and condition-wait `document.visibilityState === 'visible'` before dispatch. A real hide test switches targets deliberately. Never redefine `document.hidden` to force a pass.

For a native Enter event, send the Enter key, the carriage return `\r` and matching key codes. For invalid input, verify the expected field fails validation and no submission occurs. For valid input, verify the submission and its confirmation. Preserve native validation rather than bypassing it with programmatic form submission when testing keyboard behavior.

Before real navigation/reload, snapshot in-page request observations to a host-side segment tagged with source/document generation. New documents reset page-local arrays. Never label a post-navigation zero as the full-run request count.

Record callback instrumentation separately from browser interactions. Use a delayed server response or a simulated delivery error to test stale callbacks. Test the actual endpoint and original data source separately. Restore native fetch and remove instrumentation before visual capture.

Use the [browser handoff recipe](../assets/templates/browser-handoff.md) for before and after conditions, owned cleanup and recording scope. No browser helper proves physical input fidelity, animation/FPS, screenshots or live app acceptance. For each product criterion, perform its user action on the required surface. Record unobserved device, motion and host criteria separately.

## Screenshots and validation scheduling

Check `gh pr create/edit --help` for `--attach` early, before interface edits. Capture required before images in the accepted-base worktree during read-only setup. For each child use its actual PR base SHA for the reviewed head. Open the affected disclosure and inspect the controls it contains. Store safe fictional fixture IDs and framing/media conditions locally for the after run. Record the section selector, viewport, scroll offset, disclosure state and crop rectangle. Reuse those conditions on the actual interface. Never recreate the view with injected DOM or CSS.

Finish formatting and import validation before dispatch under the check plan. Freeze the files each check reads. Schedule application checks against stable inputs while independent read-only work proceeds. Do not overlap commands that contend for generated output.

After an evidence commit or equal-tree squash merge, follow the [evidence reuse rules](autonomous.md#schedule-around-stable-inputs). Make sure that the inputs match. Keep the revision for the original check. A tool/config/source change triggers affected checks. Prose-only persistence does not by itself justify repeating every build.

Follow the [screenshot matrix](screenshots.md#choose-screenshot-sizes). Check each image's dimensions and framing. Use relative paths only in a body file passed to an attachment command. For `publish-pr`, use verified uploaded URLs or mark the upload pending until an authorized edit. Inspect the rendered PR and open each image before you save the URL map. Reuse valid child URLs in the aggregate parent. A new pull request does not require a duplicate upload.

If a child’s base advances, recapture every required before-and-after pair for that child, even with an unchanged head. For other rebases or base changes, recapture affected views. A partial attachment failure requires readback before retry, preserving successful URLs and concurrent body edits. No asset branch, committed screenshot binary, tool upgrade or unsafe upload workaround is implied. See [Screenshots](screenshots.md) for the complete gate.
