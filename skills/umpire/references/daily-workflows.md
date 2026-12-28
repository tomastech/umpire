# Plan work for a delivery decision

Use this procedure during intake, implementation and review. Local work can use the plan without a GitHub project or journal.

Before local implementation, [record the work](#record-local-work), including the first change in a standalone folder. When creating a branch or worktree, use [ticket-first naming](worktrees-and-stacks.md#name-new-checkouts-and-branches).

For a local edit with named files and a known check, read the profile, targets and tests together once. Reuse unchanged instructions. Resolve missing facts from the owning file before expanding the search.

1. Identify the user action, expected observation and criterion ID. Read the project profile and applicable reviewer rules. For new components and features, use the [project architecture guide](project-architecture.md) to identify the owning domain, established stack and feature placement. If the change reaches another component, run the [setup preview](project-profile.md#first-use-check) for that directory. Use its team skills, project targets and CI sources to select the native verification path.
2. Check existing evidence and the project fast path. For front-end work, [identify the components and styles to reuse](interface-design.md#establish-the-visual-authority) and include their source paths and affected themes in the plan. Use [security review](security-review.md#plan-before-editing) to identify trust boundaries and safe checks for generated or changed code. Record each known risk or unresolved question. Include the applicable controls and fixture limits in any editing assignment.
3. Call `umpire_plan_work` for each affected criterion when the tool is available. Supply the absolute `componentDirectory`, work type, risks, consumer `entryPoints` and whether the owner is unknown. Supply `surface` when you know which interface the criterion exercises. Plan the journey returned in `e2e` before implementation. For local work without the tool, use the same [surface selection](../../verify/SKILL.md#select-the-surface) and the project's review policy.
4. Require an external answer only when different answers would change a named implementation decision. For an unclear test, include the specific evidence question. Use `advisoryQuestion` for requested background research that can finish later.
5. If a fast path returns `projectReviewQuestion`, include that question. When the shared review policy is `independent`, supply a `projectReviewQuestion` for each change naming its criterion, entry point, expected observation and failure condition. Keep any stricter project rules.
6. Freeze the criteria before dispatch. For required independent review in a typed run, set `independentReview.producer` to the producer's host identity.
7. Send independent questions together against one revision. In a typed run, record assignments and returns one at a time with the current journal generation.
8. When a finding changes a decision, update the plan. Recheck the source freeze before using a result.
9. Apply the [comment-free generation rule](#generate-code-without-comments). Run the [selected checks](choose-check.md), including applicable lint. Follow the [review procedure](code-review.md) before integration and again on the combined parent change.

## Generate code without comments

Generate and revise code without comments. Include this rule in delegated edits. Allow only an inline suppression for a reproducible lint violation when a compliant change would break required behavior. Name the rule, affected line and reason in the directive. Before handoff, inspect generated files and the diff. Remove other comments introduced by the change.

## Record local work

Use the [prior work lookup](tracking.md#find-prior-work). Compare the owner, expected result and acceptance criteria. Reuse one matching open task. Resolve ambiguous matches before writing. A clarification, a retest or a fix for a failed criterion stays on its task. A separate deliverable, even in the same chat, gets its own lookup and local task. Link related outcomes to an umbrella when they share one delivery. Keep completed work closed. Never create records for idle startup or an explanation alone.

Resolve the [private chat reference](tracking.md#plan-issues-and-milestones) in the requesting host. Use the actual `codex:ID` or `claude:ID` as `CHAT` on issue and PR creates and edits. The host shell can supply it automatically. Check the environment in the calling chat, since a long-running tool shell may lack it or belong to another session. Pass the verified value explicitly across that boundary. Keep it out of titles, descriptions, branches, provider writes and shared evidence. Never guess a missing ID.

For missing work, include the requested outcome and observable criteria in the body. Use the project's primary root for intake. These commands hold a local draft. Follow [intake](intake.md#apply-and-verify) for authorized publication of the same record.

```sh
bun "$UMPIRE_PLUGIN_ROOT/runtime/cli.js" track create issue --local-only --root "$ROOT" --session "$CHAT" --title "$TITLE" --body-file "$BODY"
bun "$UMPIRE_PLUGIN_ROOT/runtime/cli.js" track show "$ISSUE_ID" --root "$ROOT"
```

Use the returned `id` as `ISSUE_ID`. Verify the saved task and [show the card](tracking.md#show-new-tasks-inline) in the requesting chat that turn. For a selected open task missing this chat in `local.sessions`, run `track edit ID --root ABS --local-only --if-revision N --session "$CHAT"` and read it back. A setup preview or `umpire_plan_work` alone saves no task. After an uncertain write, search before retrying.

## Start or resume implementation

For delivery-capable work, [reserve the task and branch](worktrees-and-stacks.md#start-from-fetched-main-before-mutations) before editing, even if publication will come later. Use [worktree start](fast-paths.md#resume-an-ordinary-pull-request) from the primary checkout. Keep the original run, base, branch and directory on resume. Cleanup is opt-in. Repeat setup for the selected checkout, confirm ownership and run the following there.

```sh
bun "$UMPIRE_PLUGIN_ROOT/runtime/cli.js" track start "$ISSUE_ID" --root "$PWD" --session "$CHAT" --run "$UMPIRE_RUN"
```

Add `--require-merge` when the requested outcome requires a merged PR, including if added later. For authorized in-place local work in the primary directory or a standalone folder, replace `--run "$UMPIRE_RUN"` with `--in-place`. Never use it to bypass a required delivery checkout. Require `ready: true`, the selected task ID and the intended project root and branch. Use that directory for every source write. For grouped local work start the open parent first, then each child sharing its checkout under the same operator, chat and run. Recheck live claims separately. A local start grants no remote authority.

On each implementation turn run `track start` from the selected checkout. Read `local.implementation` in `track show` to recover the run and branch. A new implementing chat must attach its own session before starting. This selects the active chat for completion. An in-place start can move to a registered delivery checkout. Keep that run on every later turn.

## Finish implementation

Record the result and remaining work on the same task. Keep it open for unfinished changes, checks, review, human decisions or delivery. A draft or an implementation awaiting acceptance belongs in review. Show [PR cards](pull-requests.md#show-new-pull-requests-inline) at each verified lifecycle event. Keep the local PR state current. When a merge is required, verify the clean checkout and confirm the bound PR is synced as merged for that repository, head and target branch. A local merge flag alone is insufficient.

Match the verified PR head commit to the current checkout. For checks with uncertain inputs collect fresh evidence for this change before attesting to verification.

Review the current revision, [verification plan](choose-check.md#resume-a-task-across-sessions), acceptance evidence and any provider readback. The flags below attest to existing evidence. They never supply human approval. Use them only when every required criterion and approval has passed. Use the same checkout selection as at start. For local-only work include `--local-only`.

```sh
bun "$UMPIRE_PLUGIN_ROOT/runtime/cli.js" track finish "$ISSUE_ID" --root "$PWD" --session "$CHAT" --run "$UMPIRE_RUN" --if-revision "$REVISION" --verified --accepted --local-only
```

On refusal keep the task open and resolve the reported gap. After success verify closure and [show the completed task](tracking.md#show-completed-tasks-inline) even if an opening card was shown. Use the confirmed provider identity when applicable. When a card fails, give its verified ID or link, title and state in chat without repeating the write.

## Daily examples

| Engineer request                                  | Plan and execution                                                                                                                                                                          | Evidence at handoff                                                                                                                         |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Add a reporting page for licensed partners        | Declare the access risk. Ask the scout to identify consumers if ownership is unclear. The producer implements the feature. A separate evidence checker reviews the route and tenant switch. | Exercise allowed access, denied direct navigation and a tenant switch. Record the reviewer's verdict and the lead's acceptance observation. |
| Fix a CLI upgrade that overwrites a saved profile | Reproduce the loss using a hand-edited profile. Run setup twice. Use the same driver on the original and fixed revisions. Request research only if a version-specific API is uncertain.     | The original revision loses the edit. The fixed revision preserves it. Preview leaves a new project untouched.                              |
| Update receipt-page copy                          | Use the saved render check if its conditions match. The lead inspects the actual heading.                                                                                                   | Record the observed heading in the target environment.                                                                                      |
| Upgrade a serializer shared by the API and a CLI  | Ask the researcher about the version change. In parallel, ask the scout which consumers read the old format. Assign separate input fixtures. Use the shared-contract risk.                  | Check an existing record and a new record through both public entry points. Give the reviewer both results.                                 |
| Deliver an API change and a dependent UI change   | Record the API contract decision under its criterion. If the UI assignment needs that result, include its key in `decision.dependsOn`. The lead dispatches both assignments in order.       | Verify the combined user action after integration. Retain the original evidence for each child.                                             |

For a cross-component change, keep a single lead. Use one worktree owner for each shared write area. Independent checks need separate output paths. Treat tests that update fixtures or browser state as writes. Preserve the [ownership rules](subagents.md) and each project's HITL approvals.

## Assign and collect

For each planned investigation, copy its role, question and decision into the normal assignment contract. Supply its UUID, revision, deadline, resources and output requirements. In a typed run, record it with `umpire_assign`. For a standalone PR, keep the brief in its acceptance packet. Start the worker in the mode returned by the host plan. If delegation is unavailable, the lead may answer only questions that require neither independence nor a named human or external authority.

A decision key consists of its criterion ID and its decision ID. Omit the criterion ID for a run-wide decision. Set `before` to the first phase that needs the answer. For optional read-only work, set `required` to false. Cancel the worker and record its terminal result if the optional decision is withdrawn, resolved with cited evidence or superseded by a new freeze. Account for active processes before cleanup.

Use `one-shot` for a single answer. Use `follow-up` when the reviewer needs to revisit a finding. At dispatch respect host limits and explicit user or project selections, including any lookup configuration. Otherwise inherit the parent configuration. Workers must never switch models independently.

Give the independent reviewer the criteria, diff and artifacts before the producer's explanation. Record the actual reviewer handle and verdict in `result.review` for a typed run or in the standalone acceptance packet. Use separate host identities for the producer and reviewer. The host supplies these identities. Umpire checks that the recorded identities differ. A passing verdict needs cited sources and passing checks. Keep required HITL approval separate.

When a CI job or dispatch script already knows the browser journey, [include fresh browser observations in the initial review assignment](../../verify/references/review-handoff.md).

If the reviewer requests changes, send the finding to the owning layer. Recheck the affected behavior at the new freeze. If the reviewer lacks evidence, record the gap. For a retry on the same freeze, use a new assignment UUID for the same decision and question. Stop repeated attempts without new evidence. If a separate reviewer is unavailable, keep the criterion pending.

At a phase transition, the runtime checks each due decision. A blocked or cancelled required decision needs a successful retry. The gate also checks required evidence and operation receipts. Legacy assignments retain their original integration wait.

## Resolve native checks for an affected component

Run `native-checks --root ABS_COMPONENT` through the packaged CLI or supply the same component directory to `umpire_plan_work`. Inspect the scoped Nx targets, package scripts, skill paths and source fingerprint before choosing the component's check. A discovered or selected skill still needs its normal host invocation and authority. Repeat discovery when an instruction, skill, policy or check definition changes.

Confirm that the selected checkout permits execution of its Nx plugins. Without that authority, use file-only discovery and report the graph unchecked. When authorized, use the [workspace's project graph, boundary rules and resolved tasks](project-architecture.md#work-with-an-existing-nx-workspace). For a shared change, pass the actual CI comparison SHA as `--base SHA`. The CLI uses the root package's exact Nx version and local executable. It queries Nx for affected projects and verifies their target definitions. This can load repository plugins. Setup and the planning tool only read files.

When CI names stories or journeys outside the component directory, link them to their maintained targets in the existing project profile. One optional block also resolves operations claimed by several skills.

```umpire-native
{
  "graphInputsReviewed": true,
  "consumers": [
    {"project":"design-stories","target":"visual","covers":["Button.stories.tsx"]},
    {"project":"checkout-e2e","target":"e2e","covers":["purchase.cy.ts"]}
  ],
  "operations": [
    {"operation":"publish-pr","skills":[".agents/skills/release/SKILL.md",".claude/skills/review/SKILL.md"],"owner":".agents/skills/release/SKILL.md"}
  ]
}
```

Set `graphInputsReviewed` only after confirming that the graph represents the shared inputs and consumers for this selection. Include the full broader suite in `consumers`. Missing history, dirty source, unresolved inputs or an unavailable exact Nx installation selects that broader suite. Without a mapping, inspect and run the repository’s full native verification procedure. For competing skills, omit `owner` until the repository designates one. List explicitly user-invoked skill paths in `humanOnly` when the host does not declare that policy.
