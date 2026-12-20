# Autonomous delivery and advisor teams

Read when the user asks Umpire to continue without routine input, use editing workers, or merge accepted work. These are independent choices. This reference adds an opt-in execution contract. It does not start a run, grant write permissions, or weaken [acceptance](acceptance-gates.md) and [ownership](coordination.md). Read-only helpers follow [Bounded subagent work](subagents.md), which explicitly requests useful delegation during a run.

## Resolve authority once, before dependent work

Record the repository, project, story or milestone, mode and stop conditions in the existing checkpoint. Record each permission separately:

| Choice                           | Default                                                                                                              | Explicit authorization changes                                                                                      |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Continue eligible work           | Follow the selected delivery scope                                                                                   | Advance through clear in-scope work until covered, a real prerequisite, or a user limit                             |
| Delegate read-only work          | Skill-requested when useful under [subagent guidance](subagents.md)                                                  | Narrow or disable delegation, or request particular independent investigations                                      |
| Delegate disposable verification | Use a [scoped temporary directory](subagents.md#keep-permissions-and-ownership-explicit) within the authorized check | An operator needs separate authority to write shared state                                                          |
| Use editing workers or operators | Main agent owns writes                                                                                               | Assign bounded implementation or verification/GitHub execution within available capacity and the ownership protocol |
| Merge the parent into main       | HITL merge handoff                                                                                                   | Permit the specific normal protected pull request merge under the gate below                                        |

"Continue autonomously" alone supplies neither editing-worker authorization nor main-merge authorization. Read-only delegation comes from the skill's explicit instruction, not that phrase. "Merge to main when checks pass and no input is needed" can supply the latter for the stated scope. Honor explicit authorization already present in the active conversation. Do not ask again at every issue. Do not carry a historical exception into an unrelated project or future run. A new run records its own project choice and applicable authority.

Before work starts, ask only for decisions that affect the scope or acceptance. Examples include the intended outcome, backend choice, private data, run limits and HITL approval. Bundle independent questions.

While awaiting an optional preference, continue independent authorized work. Silence is never permission for a dependent action. Project selection and required decisions still need real answers. Do not invent new tasks just to keep workers occupied.

Repository guides can retain a stricter merge requirement reserved for an authorized maintainer. An explicit current user instruction must cover any exception to it. A skill mode or permission flag cannot override a repository prohibition by itself. Record that exception without rewriting the repository's default policy during an ordinary run.

## Delivery roles

Use these roles only if the user authorizes an editing worker or operator and the task needs one. They are responsibilities, not a mandatory three-agent team. Keep a single writer when delegation would add more coordination than value. Read-only helpers can assist either arrangement under [subagent guidance](subagents.md).

- The lead sets the scope, defines each task, interprets the criteria and makes the acceptance decision. Give each worker the [assignment contract](subagents.md#assign-one-explicit-contract). In the operator's worktree, inspect the frozen diff and images without editing files, repeating checks or writing to GitHub.
- The implementer owns the assigned files and guides. Read the criteria, capture the baseline, format and examine the changes, then commit a clean revision. Report which tests you wrote and which checks you ran. Ask the lead about a material contract question before expanding scope.
- The operator owns the verification commands, browser tests, reports, GitHub updates, integration and remote readback. The operator can capture the baseline while the implementer prepares the worktree. Capture and inspect the required comparison images before interface edits. Report source defects to the lead before you change application behavior.

Different active write owners never share a live run UUID or source claim. Read-only helpers do not acquire or impersonate an owner's claims. Follow the existing released/reacquired handoff for source ownership. Read-only preparation needs no source-write transfer.

A spawn does not isolate files or transfer ownership. Avoid passing the worktree back merely for a report or test change already in the operator's agreed area. A correction inside the operator's owned scope can be explicitly assigned there. Otherwise transfer ownership before the implementer resumes. No old owner writes during verification.

Use the [local handoff packet](../assets/templates/autonomous-handoff.md) once per transfer and the [acceptance packet](../assets/templates/acceptance-packet.md) at integration/main gates. Absolute paths, routing handles and exact token ledgers remain local. Public checkpoints use public-safe scope/branch identities and evidence links.

## Schedule around stable inputs

Use the [check plan](choose-check.md#decide-before-dispatch) for direct commands, recipes and hosted jobs. Resolve inexpensive publication, packaging and configuration failures before a long build. Keep quick checks during editing when the result can change the next edit. On the final inputs, run the required suite once if it covers those assertions.

Give each simulator and shared output directory one owner across checkouts. Record the owner and the runner handle before starting dependent work. On cancellation, wait for the runner and its children to exit before releasing the resource. Use a runner with enough time for each command. For long local checks, [record individual commands](pull-requests.md) with `pr-verification run` where applicable. Save each result as it finishes. Resume only missing or invalidated work.

Inspect the failed assertion, application state and elapsed time since the last input. For a plausible infrastructure failure, correct the condition and retry the failed case once. Retain the original failure. After another failure, investigate and record a new reason before you schedule more work. For hosted jobs, prefer completion events. Otherwise increase the wait between checks up to a deadline. Fetch details only when state changes.

Agree on the source freeze and validation manifest before launching expensive checks. Format/import-check new test code first. Start independent checks in parallel only when their inputs and generated directories do not conflict. Serialize builds sharing framework output. Do not modify input files during a check and then describe it as validating the later revision.

Record command, source revision or relevant input hashes, environment, result and artifact. A report or prose commit can reuse application test results. First, make sure that the source, configuration and dependencies used by those tests match. Keep the original test revision.

Run the checks that the new files affect. Equal aggregate Git trees can preserve accepted checks after squash integration. They do not make an earlier command a newly executed parent-head check. Different relevant main content, rebases or criteria invalidate affected evidence. Repository-mandated fresh checks still apply.

The operator reports each phase change. Report claim acquisition, a known cause of failure, or a necessary source correction. Report completed verification, completed integration, gate readiness and release of all claims. Include the next action or real blocker.

Do not ask for periodic "still working?" updates or repeatedly query unchanged pull requests/claims. Use completion notifications or bounded event-driven waits. Maintain the host's communication requirements without treating every wakeup as a reason for another status query. Heartbeats remain the current owner's responsibility. Report new facts rather than repeating the same pending gate.

## Optional protected main merge

Default behavior remains the [HITL handoff](acceptance-gates.md#human-in-the-loop-review). Main merge is permitted only when all of these hold:

1. Current user authorization explicitly covers the repository/project, bounded scope and normal parent pull request merge. Worker authorization, a passing check, a mode name or this document alone is insufficient. Resolve revocation, narrower later instructions and repository-specific restrictions first.
2. The tracked parent must pass the full handoff gate. For a standalone PR, use the [standalone handoff](standalone-pr.md) with the same revision, checks, review and approval requirements. Check child integration for tracked delivery. Check all applicable criteria, HITL evidence, checks, reviews and branch rules for either route. Resolve actionable feedback. Upload the approved images. Examine the uploaded URLs. An unresolved product decision means the affected work is not eligible.
3. The lead records the parent URL and number, head revision, main base revision, accepted tree and permitted merge method. The operator has current delivery and area ownership, issue ownership when tracked, and the required short clone claim for the actual mutation. In a single-agent run, explicitly record the same gate before you act.
4. Immediately before the merge, examine the head and base, draft status and merge eligibility. Check branch rules, queue requirements, checks and review decisions. Read all pages of feedback. Confirm ownership and merge authority. Relevant changes invalidate clearance. For a queue-required branch use [read-only queue observation](merge-queue.md) after the authorized maintainer acts. The command can enqueue or enable auto-merge implicitly. Stop for the required HITL workflow instead.

When the operator has delegated the project’s protected merge policy for this run, take its scope, change-risk thresholds, required checks and merge method from the accepted target branch. Evaluate those conditions on the current PR. A project can encode its risk and verification thresholds in required CI. Use the [live preflight](reconciliation.md#prove-the-parent-reached-main) and add `--policy-check 'EXACT CHECK NAME'` for each such gate. Verify required check producers through the branch rules. A failed, ambiguous or missing policy check keeps the merge pending. For other repository policies, run the specified native verification and record its result against the accepted revision. A change to the policy in the proposed PR cannot authorize itself.

Continue automatically through the normal protected merge when the run's authority covers it and every gate passes. While CI is pending, wait for a new result. Repair an in-scope failing check and push the fix, then refresh the head, reviews and evidence. When a human must act, show the PR card with the remaining requirement and reviewer contacts.

Check installed help and use the repository-allowed method. For an explicitly allowed squash, set the target and head from the accepted packet. Set `UMPIRE_SQUASH_SUBJECT` to the [prepared commit subject](pull-requests.md#write-commit-subjects).

```sh
gh pr merge "${UMPIRE_PARENT_PR:?}" --repo "${UMPIRE_REPO:?}" \
  --squash --match-head-commit "${UMPIRE_ACCEPTED_HEAD:?}" \
  --subject "${UMPIRE_SQUASH_SUBJECT:?}"
```

Never add `--admin`, `--auto`, `--delete-branch`, direct main pushes, force pushes, protection changes or a stack merge targeting main. The SHA option guards the head. It is not an atomic base-SHA guard. Refresh the base immediately beforehand, stop on observed changes, and examine the actual resulting tree afterward. If concurrent main changes produce an unexpected result, do not mark delivery Done or attempt an automatic reversal. Preserve evidence and reassess.

Read back remote MERGED state, merge commit and fetched main contents using the actual merge semantics. Record **agent-executed under user authorization**, even if GitHub's actor is the owner's account. Do not label that a manual merge. For tracked delivery, apply the [completion gate](acceptance-gates.md#completion-gate) and update fully accepted issues and project items. For a standalone PR, record the verified merge and accepted tree in its packet.

Release the claims with their exact tokens. Examine the recorded releases. Keep local branches. Preserve worktrees unless this run has [enrolled worktree closeout](reconciliation.md#opt-in-worktree-closeout). Repository-configured automatic remote-head deletion is an observed server action, not permission for agent cleanup. Deployment, publication, private uploads, missing HITL evidence and unrelated future work remain separate permissions.

After tracked completion, refresh eligible work once. Continue within the selected scope, or stop with the concrete decision/evidence required. No daemon, scheduled continuation or indefinite claim retention is created.
