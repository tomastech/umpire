# Acceptance and progression gates

Use these gates when you create or refine work, update its status, integrate a child pull request or confirm delivery. Resolve the project through [scope selection](select-project.md) first. Verify the primary clone and remote before tracker-only writes. For source work, reserve the task and examine the isolated worktree and unique branch based on fetched main before edits.

Check [ownership](coordination.md) before each write. Acquire the issue and area claims and any short claim required for a shared resource or clone. An assignment, an acknowledged message or an expired claim does not authorize a write. Map the states below to the board's existing field options. Keep status on that board.

You can acquire, renew or release a claim without a prior issue claim. The same exception covers updates to this run's own ownership or mailbox comment. This exception never permits editing task bodies, status, code or another owner's checkpoint without the applicable ownership gate.

Parent merging defaults to a human-in-the-loop (HITL) handoff. An explicitly authorized run can use [the additional protected main-merge gate](autonomous.md#optional-protected-main-merge) after the same complete parent-handoff gate. The authorized agent must collect the same evidence and obtain the same approvals as an authorized maintainer. Never target main with a child-stack operation.

## Evidence contract

For each project, milestone, delivery issue and pull request, record the intended outcome and the evidence needed to accept it. Give each criterion a stable identifier, such as `P-1`, `M-1` or `AC-1`. Link each project outcome to its milestone criteria.

Link those criteria to the issues and child pull requests that implement them, then to the parent pull request. Keep the wording in one place. Use an umbrella issue to group work into verifiable child issues. Select the child issues for implementation.

For each criterion record:

| ID   | Observable outcome and conditions                        | Verification / expected result                                     | Actual evidence and revision                                        | Authority                                                        | Result                          |
| ---- | -------------------------------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------- | ---------------------------------------------------------------- | ------------------------------- |
| AC-1 | Concrete behavior, including relevant failure boundaries | Reproducible command, inspection, or experiment and pass threshold | Result/artifact URL, source/head SHA, date and relevant environment | Agent, designated acceptance owner for HITL or external evidence | Pending, Pass, Fail, or Blocked |

Missing evidence, unchecked boxes, placeholders, an unavailable tool, a skipped required check, and an unreturned HITL decision are not Pass. Use an explained N/A only for an inapplicable check, not an unmet criterion. Preserve failed/skipped results alongside later passing evidence. New code, criteria, head and base changes, or relevant main updates invalidate affected evidence. Rerun what changed and justify any reused evidence. Never downgrade an expected result solely to obtain Pass.

For an executable criterion, import the actual [recipe receipt](executable-verification.md) for every attempt. Review the control, delivery observation and revision before progressing.

## Gates and state transitions

| Transition                                          | Required evidence                                                                                                                                                                                                                                                                                                                                                                                                                          |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Intake to Backlog                                   | Describe the in-scope outcome. Link the repository, project, parent and milestone. Look for duplicates. Record open questions, dependencies, acceptance identifiers and the validation plan.                                                                                                                                                                                                                                               |
| Backlog to Ready                                    | Define work that can be implemented. Give each criterion its conditions, expected result, check and acceptance owner. Cover relevant failure, lifecycle, privacy and accessibility cases. Identify public contracts and the owning project. Look for dependency cycles and verify prerequisites under the rule below. Resolve material decisions and competing claims.                                                                     |
| Ready to In progress                                | Recheck readiness against GitHub. Acquire the issue and area claims atomically and record the current token and heartbeat in the issue. Identify the run and its operator. Examine the isolated worktree, main base revision, delivery branch and planned parent. Exclude unrelated changes, competing claims, overlapping active areas and worktrees owned by another run. Check ownership and the shared clone before you create layers. |
| In progress to In review                            | Link the focused implementation or pull request. Map each criterion to evidence for its revision. Report repository checks and identify findings or missing checks that block readiness. An incomplete draft can stay in review.                                                                                                                                                                                                           |
| Child pull request to integrated in delivery branch | Full child-integration gate below, then remote merge/ancestry readback and resulting delivery-head validation. Issue remains open and in review.                                                                                                                                                                                                                                                                                           |
| Parent to ready for permitted merge                 | Full parent-handoff gate below. An authorized maintainer normally merges. Agent execution also requires explicit current user authorization and the protected main-merge gate. No queue/auto-merge.                                                                                                                                                                                                                                        |
| Issue to Done                                       | Apply the completion gate below. Use the research exception only if the issue meets its conditions.                                                                                                                                                                                                                                                                                                                                        |
| Milestone/project to complete                       | Link passing evidence for every exit criterion and intended outcome. Verify delivery on main and make sure that all required tasks and HITL approvals are complete. Close only the selected milestone or project and confirm its status.                                                                                                                                                                                                   |

An intake request can refine a task whose dependencies are still open. Leave it Backlog/Blocked rather than Ready until the dependency gate is satisfied. An active task with newly missing evidence goes back to the appropriate review/blocked state. Record blocker, owner, next action, and unblock evidence once.

## Dependency rule

Normal prerequisites require accepted delivery on main (or accepted non-code research evidence). A closed-as-not-planned issue or an open pull request does not satisfy them. Work from another delivery parent remains blocked until delivered. Do not chain independent worktrees through unpublished code.

Within **one recorded delivery parent**, a prerequisite can unblock dependent implementation through either of these verified paths:

- For a published lower layer, examine the implementation at the published head. Examine its acceptance evidence, continuous integration results, reviews and necessary HITL evidence at that revision. The pull request must be ready for review. The dependent branch must contain that head and stay above it in this run's child batch. Record the source revision, delivery branch, pull request relationship and conditional evidence in the dependent issue. Publish the multi-layer batch as a GitHub Stack and examine its remote order and membership before integration. If the lower layer changes, invalidate the affected evidence, rebase the dependent layers and repeat their checks.
- For an integrated child, make sure that GitHub merged the child pull request into this delivery branch. Make sure that the prerequisite passed acceptance. Record the source and merge revisions in the dependent issue. Examine the resulting content and branch ancestry.

Both paths permit implementation only. Keep issues open until accepted parent delivery to main. An open/draft pull request, local code, queued integration or a Ready label alone is insufficient. Main-merge/issue-closure completion conditions are evaluated at completion, not demanded before child implementation/integration. A product prerequisite requiring a real deployment, main-only behavior, unresolved decision or missing HITL evidence cannot use this exception. Reopen/block descendants if prerequisite evidence becomes invalid.

## Child-integration gate

Before each child integration, refresh the actual child batch, remote member pull requests and their base and head SHAs. For two or more children, find the remote GitHub Stack. Examine its member order, node ID, numeric stack number and delivery base. For exactly one child, a verified `stack: null` is expected. Use the [single-child path](worktrees-and-stacks.md#single-child-integration), not a fabricated second layer. Apply these checks to every pull request in the batch:

- The trunk is this run's delivery branch. It has verified main ancestry and is not main or any protected/release branch. The parent pull request to main is absent from the child stack. Resolve the target unambiguously (numeric arguments can match a stack before a pull request). Abort if membership/trunk differs from the recorded plan.
- All included implementation/acceptance criteria Pass at the current heads and the cumulative batch tip passes relevant integration checks. Required manual product evidence exists. Missing approvals are not self-approvals. The later permitted parent merge and issue closure are completion conditions, not circular prerequisites to child integration.
- Pull requests are open, ready for review, conflict-free, and satisfy required continuous integration and repository rules/reviews. Pending, failed, cancelled, stale or unavailable required checks block merging. If no continuous integration applies, record why and the actual required local results. Absence of continuous integration is not itself proof of validation.
- [Umpire review](code-review.md) passes at the current base and head. Record the verdict and revision in the acceptance packet.
- Actionable feedback is resolved and any mandatory reviewer acceptance is present. Never dismiss reviews, rewrite criteria, bypass branch protection, or use administrative overrides to pass.
- The planned operation can only update the delivery branch. Inspect upstream targets/auto-merge state. Never enqueue a main merge or merge a stack containing the parent. No mutation can race a known rebase/foreign owner. Refresh if heads or bases changed.
- Every included issue and area claim and the short shared-clone claim belong to this run at fresh tokens. Relevant peer messages/contracts are reconciled. Retain/renew or reacquire lower-layer claims before integration. Stop on an expired/lost/uncertain claim. Clone serialization does not grant permission to update another run's worktrees or delivery parent.

For a remote stack use its verified **numeric stack number** with `gh stack merge`. Its GraphQL node ID is not a CLI argument. For a singleton use its verified pull request number and expected head SHA with the documented async API. Never choose a merge path from local branch count alone, pass an ambiguous target, or target the parent/main. If the server queues integration, report Queued and wait for actual merge before you claim integration. Dependent implementation still requires one of the separate dependency paths above.

After merge read back pull request state, delivery SHA and inclusion of the changes. If the merge preserves commits, verify their ancestry. For a squash merge or rebase, examine the merged pull request, its merge commit and the resulting content. Never claim original head ancestry when the method rewrote it. Validate the actual resulting delivery head. Unexpected differences block subsequent work.

<a id="human-handoff-gate"></a>

## Human-in-the-loop Review

Review the aggregate diff using [Umpire review](code-review.md), including behavior across child boundaries. Resolve findings and record the verdict at the parent base and head before handoff.

For stacked delivery, make sure GitHub integrated every planned child into the delivery branch. In the parent, link each remote stack, its member pull requests, merge revisions and any single children. For direct delivery, verify the single PR from the reserved delivery branch. For both routes, compare the PR diff with the delivery scope and examine each issue and applicable milestone criterion.

Fetch main. For direct work, bring the fetched main revision into the owned delivery branch using the repository's Git workflow, then revalidate the current diff and refresh the PR. For stacked work, use the [stack recovery procedure](worktrees-and-stacks.md). Validate the delivery PR against the current main revision.

If you [reuse evidence](autonomous.md#schedule-around-stable-inputs), make sure that its inputs match and record the revision where the check ran. Resolve relevant continuous integration failures and review feedback. Record the exact parent head and base. Update the [pull request description](pull-requests.md) for the full diff and examine the required [screenshots](screenshots.md) at those revisions. Make sure that reviewers can open the uploaded images.

Verify the integration target, issue links and closing keywords. Keep the parent in draft while implementation or pre-review verification is incomplete. Mark it ready when the next requirement is a human review or a check triggered by ready status. Refresh the PR card to show who or what is needed. Keep the merge gate closed until GitHub and every applicable acceptance check pass.

Give the designated reviewer the PR link and the code owners GitHub requested. An agent merge follows [protected-main authorization](autonomous.md#optional-protected-main-merge). Use the configured queue procedure for a queue-required target.

## Completion gate

Observe the parent's remote MERGED state, merge commit, and fetched main delivery (respecting squash/rebase semantics). Do not infer this from a closed issue or successful child merge. Confirm every criterion Pass, including required HITL evidence, and identify which issues were fully delivered. Explicitly reconcile issue closure and project Done status.

On a branch other than the default branch, a closing keyword can leave the issue open. Partial issues stay open. Link milestone evidence and check milestone/project exit criteria independently. If the maintainer merged with missing evidence, leave affected work open/Blocked or reopen it. A merge does not retroactively make a failed criterion pass.

The [read-only reconciliation helpers](reconciliation.md) can assemble main and accepted-tree facts and exact project-field plans. Mechanical proof does not accept criteria or HITL evidence, and emitted update arguments grant neither ownership nor permission. Refresh the consuming live gate and use the ordinary claimed mutation/readback path.

Research-only work with no committed artifact can close on the recorded acceptance authority's evidence without a pull request. Committed docs/experiments still require accepted parent delivery to main through the permitted operator. Never simulate HITL camera or voice evidence or close an umbrella because its currently listed children are closed.
