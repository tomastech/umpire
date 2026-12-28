# Pull request writing, issue links, and feedback

Read before creating a pull request or changing its scope, title, body, branch, issue links, evidence or review state. For a standalone PR, use the repository template and record the scope and evidence from the [acceptance packet](../assets/templates/acceptance-packet.md). For tracked delivery, compose the repository template with Umpire's [child](../assets/templates/layer-pull-request.md) or [parent](../assets/templates/parent-pull-request.md) contract. These contracts retain acceptance/validation evidence even when a brief cover note would otherwise suffice.

For a configured single-repository PR, use [project delivery templates](project-delivery.md) to draft, watch, sync or merge through the authorized stage.

Use the [publication checks](publication.md) before committing, pushing or sharing a draft.

## Inspect the actual review boundary

Verify repository, branch/worktree, current pull request, its actual base, head SHA and remote state. Read all commits and the full diff against that base before updating the description. A child's base can be another child or the delivery trunk. In tracked delivery, only the delivery parent targets main. Do not rewrite bases to simplify the description.

## Write commit subjects

[Review the staged content and message for a shared audience](../SKILL.md#write-for-a-shared-audience). Apply the same check to branch names, trailers, squash messages, review comments and generated pull request text.

Follow the repository's commit conventions, template and hooks. If the repository specifies no commit subject convention, use `<type>(<scope>): <subject>`. The scope is optional. Write a present-tense action and its object on one line. Apply the repository’s subject length limit when defined. Choose `feat`, `fix`, `docs`, `style`, `refactor`, `test` or `chore`. For example, use `fix(setup): preserve the saved profile`.

On the owning layer, explicitly stage only the files and hunks for one outcome, including its tests and documentation. Do not bypass hooks or include another task's changes. A closing keyword in a child commit can close the issue when the commit reaches main. This also applies when the child pull request body uses Refs.

## Write for the reviewer

Lead with the concrete problem and resulting behavior. For changed user-visible behavior, state the trigger and the old and new observations. For a new behavior, give the trigger and expected result. Add implementation detail only to explain a decision, risk, compatibility requirement or review order. For a cross-package change, describe the public contract. Tell the reviewer where to start.

Use one opening paragraph for the problem and result. Give each distinct risk, compatibility decision or required review order its own paragraph. Follow the repository's pull request title convention if one exists. Otherwise, use the commit subject convention for the title. State the narrowest scope that describes the change.

Use the commit subject convention for the squash commit subject. If you control the squash, supply that subject when the merge tool supports it. For a HITL squash handoff, include the intended subject.

If the scope changes, update the title and body against the final diff. Retain required fields and give one row per selected check with the result, revision, remaining gap and approved evidence link when available. Remove unused sections and template instructions. Do not paste continuous integration logs, conversation history or abandoned approaches without a relevant tradeoff.

For visible changes, use the [screenshot matrix and comparison table](screenshots.md). Verify the dimensions, state and uploaded images for each required size before visual sign-off. Performance and accessibility claims need separate checks.

## Record and publish verification

For a task with [formal verification](executable-verification.md#selecting-a-formal-check), supply `--task "$ISSUE_ID"` on each `pr-verification render`, including refreshes. Use the local issue ID. Reserve `--tracked-id` for the PR. Confirm the tested revision, reason for any skip, and permission to share each pinned source link.

State what was tested, the observed result and any remaining risk or required action. Keep setup narratives and personal workarounds in private notes. Report failures, skipped checks and reduced coverage. For every repeated check include the prior outcome, reason for repetition and final result. Keep logs private. A substitute check earns its own result and leaves the original gap visible. For example, “Chromium passed the sign-in scenario. Firefox remains blocked until a compatible runner is available.”

Before publishing any draft, including a standalone, stack, parent or release PR, render exactly one Verification section. Remove empty template headings and keep author notes outside the managed markers. Start from the clean submitted commit and the full comparison base SHA. Keep the evidence directory private and outside the checkout. Use one check ID per command or scenario. Keep labels and result descriptions suitable for the repository's audience.

```sh
UMPIRE_EVIDENCE=$(mktemp -d)
bun "$UMPIRE_PLUGIN_ROOT/runtime/cli.js" pr-verification run \
  --root "$PWD" --base "$UMPIRE_BASE_SHA" --evidence-dir "$UMPIRE_EVIDENCE" \
  --id typecheck --label "TypeScript" -- bun run typecheck
bun "$UMPIRE_PLUGIN_ROOT/runtime/cli.js" pr-verification render \
  --root "$PWD" --base "$UMPIRE_BASE_SHA" --evidence-dir "$UMPIRE_EVIDENCE" \
  --task "$ISSUE_ID" --body-file "$UMPIRE_DRAFT_BODY" > "$UMPIRE_PUBLISHED_BODY"
```

Use the rendered file to create the local draft and publish it. Run the project's relevant formal, browser, release and other commands through the same recorder. Give an optional `--result` description of a successful assertion and an approved HTTPS `--link` to shareable evidence. Use `record --status skipped|blocked|pending` when a selected check cannot run yet or is inapplicable. Give one sentence naming the missing prerequisite and next action or the reason for exclusion. For a typed delivery, also pass `--journal ABS --run UUID --repo OWNER/REPO` to render current observations without copying private logs or review material. A recorded observation is one input to the acceptance gate.

Check the rendered head and base against the submitted head and live target. Require a row for each selected check, with an observed result, evidence link or reason. An empty preview cannot be published. Keep required gaps visible in the draft and repeat the affected checks before acceptance. For visible changes, include the inspected screenshots in the body and record missing comparisons or uploads as pending.

Use a different output path from the draft input. Inspect the complete rendered body, including imported CI labels, results and evidence URLs, on each publication or refresh. Publish only verified outcomes and approved links without embedded secrets or temporary access signatures. Keep logs, traces and private receipts local.

### Refresh a bound pull request

Refresh verification when a selected check finishes, a finding is resolved or the reviewed revision changes. Show unfinished checks as pending. Recheck affected behavior at the new revision. Start with an open, synced PR that you can edit. Use the local PR ID for `--tracked-id` and the GitHub number for `--pr`. Redirect only standard output to a new private file.

```sh
UMPIRE_REFRESH=$(mktemp "$UMPIRE_EVIDENCE/refresh.XXXXXX")
bun "$UMPIRE_PLUGIN_ROOT/runtime/cli.js" pr-verification render \
  --tracked-id "$PR_ID" --task "$ISSUE_ID" --repo "$REPO" --pr "$PR_NUMBER" \
  --root "$PWD" --base "$UMPIRE_BASE_SHA" --evidence-dir "$UMPIRE_EVIDENCE" > "$UMPIRE_REFRESH"
```

The command checks the destination, binding, ownership, GitHub snapshot and revisions. It prints the proposed local body with a refreshed Verification section to standard output and the observed local revision to standard error. Save only through the revision-guarded edit below. Without `--tracked-id`, the GitHub preview can include generated plan text and tracking markers. Never save that preview as the local description. Both modes leave the tracker and GitHub unchanged. If the command fails, discard the output.

1. Review the full file and its evidence links. Check the revision that Actions tested. An empty rollup means GitHub reported no checks. Run the [publication check](publication.md#check-commits-and-external-commands) on the file.
2. With sync Off, keep the file local and stop here. For a coordinated update, hold the [PR's resource claim](tracking.md#manage-an-existing-record). Recheck the selected destination, local binding and GitHub title, body, head and base before saving. If any changed, stop for [review](tracking.md#recover-or-resolve-a-conflict).
3. Use `track edit ID --local-only --if-revision RENDERED_REVISION --body-file ABS --root ABS` with the reviewed file. This skips Automatic sync for this save. Do not use `gh pr edit` on a bound PR. It leaves the local record stale.
4. In Manual and Automatic modes, use the revision returned by the edit in `track sync ID --if-revision SAVED_REVISION --root ABS --target github --repo OWNER/REPO`. If a revision changed, inspect the new edits before retrying. Never substitute the latest revision without review.
5. Verify the published title, body, head and base before you merge. Confirm `track show ID --root ABS` reports `synced` for this PR. Check the binding again after you [record the verified merge](#show-progress-and-closeout).

## Verify issue relationships

Resolve each issue from explicit user input, the selected canonical task, or verified branch, commit, pull request and tracker records. Fetch its repository, title, scope, state and acceptance criteria. Do not infer a relationship solely from a similar title or a coincidental number. Use `owner/repo#number` or full URLs for cross-repository references.

| Location                                    | Reference semantics                                                                                             |
| ------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Child pull request body and commits         | `Refs #123`. Integration into the delivery trunk is not completion                                              |
| Draft parent with pending acceptance        | `Refs #123`. Replace only after full coverage is verified                                                       |
| Parent with every issue criterion passing   | `Closes #123` for fully covered issues. Completion still requires the permitted merge and fetched-main evidence |
| Partial issue, umbrella or research context | `Refs #123`. Do not promise closure                                                                             |

Do not change a pull request base or close an issue merely to make GitHub's link interface work. Reconcile native relationships/project membership where required by intake. If a project uses an external tracker, follow its adapter and verified linkback URLs. External tickets are optional unless required locally. Never invent keys, assume a bot name/regex, or import a Linear dependency into every run.

## Publish without overwriting concurrent edits

Keep a new PR in draft until `track show ID --root ABS` reports `synced` for the expected repository and number. If GitHub rewrote local image paths, [bind verified screenshot uploads](screenshots.md#bind-verified-screenshot-uploads) on the first attempt. Use `--session` with local creation or edits only. If binding fails, stop before marking ready.

For a bound PR, [update the local record](#refresh-a-bound-pull-request). For manual creation, use `gh` with the verified repository and explicit pull request identity. Pass the prepared title with `--title`. Write multiline bodies to a temporary UTF-8 file and pass `--body-file`. Avoid shell interpolation of issue content. Create new pull requests as drafts. For stacked delivery, create and verify each new child pull request before [linking the layers](worktrees-and-stacks.md#publish-and-integrate). Create the parent separately once its delivery branch has a real diff.

Before publishing, create the local PR with `track create pull_request --local-only --root ABS --title TITLE --body-file FILE --base BASE --head HEAD --draft`. Save its local ID and private session reference. Use the local card and continue permitted local work if the provider is unavailable. For ordinary direct delivery, use the [resumable publisher](fast-paths.md#resume-an-ordinary-pull-request). For manual publication or a stack layer, verify the authenticated human account with `github-operator --root ABS`. Create the PR with `--assignee @me` and explicit `--repo`, `--head`, and `--base` in the selected repository. Bind it with `track bind ID --key NUMBER --target github --repo OWNER/REPO --created-here --root ABS`. This checks the saved creator, GitHub author, assignee, and both branch repositories. Preserve explicit unassignment on later syncs. On an uncertain response, look up the exact repository, head and base before attempting creation again. Use ordinary binding for an existing third-party pull request, including one from a fork.

Before you edit, fetch the current body/title through the intake trust gate and compare with the version used to prepare the update. Preserve concurrent edits, notes and screenshot URLs. Merge only the intended changes. Verify current delivery and area ownership and applicable short claims. Tracked delivery also requires issue ownership.

After writes, read back title/body/base/head, links, project metadata and attachment URLs. On partial failure or timeout inspect remote state before any retry. Do not create a duplicate pull request or attachment set.

### Show new pull requests inline

After GitHub confirms that you created a pull request, call `umpire_show_pull_request` in the same turn. Pass the selected project root and `githubPullRequest` with the verified `repo` and `number`. This applies to drafts as well as open pull requests. For a new local-only PR pass its local `id`. If the tool is unavailable or cannot read the pull request, give its verified GitHub link or local reference, title and state. Never repeat the write to recover a card.

If a separate operator publishes the pull request, return the verified reference to the lead. The lead shows the card in the requesting chat.

For each batch of new pull requests, compare verified identities before and after creation. Include drafts and creations confirmed after an uncertain response. Order stacked children from the base upward, then include the parent if new. For `N` new PRs, send exactly `ceil(N / 20)` calls. Split the ordered list into consecutive blocks of 20. Send any smaller final block in its own call. Pass the selected `projectRoot` and the block’s ordered `items` array each time. Each entry contains `githubPullRequest` or a local `id`. If cards are unavailable, give the verified links. Skip existing PRs during ordinary edits, resumptions and readback. For changes to the next action, use the progress rule below.

### Show progress and closeout

Call `umpire_show_pull_request` in the requesting chat when the required action, blocker, responsible reviewer or terminal state changes. Examples include failed CI, required human review, merge and closure. Use the verified GitHub reference when online, or the local `id` after recording the transition offline. Update that same local record when moving to review, closing or merging. Use `track edit ID --state closed --merged --root ABS` only for a verified merge. For a bound PR in Manual mode, sync that revision to the same repository and confirm the binding reports `synced`. Reopened work returns to open. Mounted cards refresh while their host remains connected. A new terminal card supplies the outcome when the old transcript cannot update.

## Iterate on checks and feedback

Read checks and review threads at the current head, including paginated feedback. Distinguish actionable code failures, infrastructure/tool failures, informational comments, required checks and HITL approval gates. Verify a finding against the source before you edit. Explain concrete false positives or unresolved product decisions without dismissing required acceptance. Apply [Umpire review](code-review.md) to the revised diff and follow any repository-specific feedback procedure.

Use [read-batch recipes and one gate packet](fast-paths.md#issues-project-updates-and-pull-request-gates) to avoid rediscovering the same IDs and evidence. Reuse read-back attachment URLs in the parent when captures remain valid. Do not upload the same images again solely because the pull request number changed.

Fix in-scope root causes on the owning layer, run affected local checks, and propagate lower-layer fixes through gh-stack. Refresh changed head and base SHAs, required checks, narrative, issue references and screenshots. [Refresh each bound PR](#refresh-a-bound-pull-request) through its local record. Resolve a thread only after you examine the fix and make sure that you have permission to resolve the thread. Preserve the evidence/reply needed by the reviewer.

For a ready PR with named policy checks, use one [180-second preflight watcher](reconciliation.md#prove-the-parent-reached-main) per submitted head. For other waits apply the [observation deadline](autonomous.md#schedule-around-stable-inputs). At expiry checkpoint the pending checks and follow the handoff claim rules. Repeated unchanged polling is not progress. Apply Umpire's retry limits. Recurring undiagnosed failures, inaccessible checks or pending HITL acceptance block the affected gate while independent work can continue. Green continuous integration does not authorize main merge, clearing draft early, or relaxing [acceptance gates](acceptance-gates.md).
