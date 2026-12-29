# Autonomous delivery and advisor teams

Read when the user asks Umpire to continue without routine input, use editing workers, or merge accepted work. These are independent choices. This reference adds an opt-in execution contract. It does not start a run, grant write permissions, or weaken [acceptance](acceptance-gates.md) and [ownership](coordination.md). Read-only helpers follow [Bounded subagent work](subagents.md), which requests independent investigations for named decisions when the host permits them.

## Resolve authority once, before dependent work

Record the repository, project, story or milestone, target branch and stop conditions in the checkpoint. Keep the user's grant and review decisions in private run evidence. Record each permission separately.

| Choice                           | Default                                                                                                              | Explicit authorization changes                                                                                                     |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Continue eligible work           | Follow the selected delivery scope                                                                                   | Continue independent work within scope and user limits. Pause work that lacks a prerequisite, claim, approval or required evidence |
| Delegate read-only work          | Assign an independent evidence question under [subagent guidance](subagents.md)                                      | Narrow or disable delegation, or request particular independent investigations                                                     |
| Delegate disposable verification | Use a [scoped temporary directory](subagents.md#keep-permissions-and-ownership-explicit) within the authorized check | An operator needs separate authority to write shared state                                                                         |
| Use editing workers or operators | Main agent owns writes                                                                                               | Assign bounded implementation or verification/GitHub execution within available capacity and the ownership protocol                |
| Merge the parent into main       | HITL merge handoff                                                                                                   | Permit the specific normal protected pull request merge under the gate below                                                       |

"Continue autonomously" alone grants no extra writes, editing workers or merge authority. Use the user's explicit instructions for this run. They take precedence over delivery defaults. For example, "work autonomously, commit and open draft PRs" permits commits, the branch pushes needed for those drafts and draft publication. Apply [publication review](publication.md#autonomous-review) to each operation.

- With commit permission alone, keep the commits local. Hold any PR records with `--local-only`.
- For draft-only delivery, use `--through draft` where supported. Verify the destination, head, base and draft state before updating an existing PR and again after each write. Stop on a ready PR. Report all requested drafts and release claims at handoff. Do not mark ready, request reviews, integrate children or merge.
- "Merge to main once checks pass" authorizes the [protected merge](#optional-protected-main-merge) for the selected work, including the required ready transition. Honor any narrower stop. A draft request alone never grants merge permission.
- Keep releases, tags, distribution and deployments separate. Always obtain the required [release approvals](publication.md#coordinate-a-release).

On retry or resume, verify the grant is current. Recheck changed payloads, revisions, reviews and checks after in-scope fixes without asking for the same permission again. Stop on revocation, conflict, a changed destination or wider scope. Never carry a grant into another run.

Before work starts, ask only for decisions that affect the scope or acceptance. Examples include the intended outcome, backend choice, private data, run limits and HITL approval. Bundle independent questions.

While awaiting an optional preference, continue independent authorized work. Silence is never permission for a dependent action. Project selection and required decisions still need real answers. Do not invent new tasks just to keep workers occupied.

Repository guides can retain a stricter merge requirement reserved for an authorized maintainer. An explicit current user instruction must cover any exception to it. A skill mode or permission flag cannot override a repository prohibition by itself. Record that exception without rewriting the repository's default policy during an ordinary run.

## Delivery roles

Use these roles only if the user authorizes an editing worker or operator and the task needs one. They are responsibilities, not a mandatory three-agent team. Keep one writer unless the assignment has a named owner, a distinct write scope, a verifiable result and an explicit handoff. Read-only helpers can assist either arrangement under [subagent guidance](subagents.md).

- The lead sets the scope, defines each task and decides agent-owned criteria. For HITL or external criteria, record the designated authority’s verdict. Give each worker the [assignment contract](subagents.md#assign-one-explicit-contract). In the operator's worktree, inspect the frozen diff and images without editing files, repeating checks or writing to GitHub.
- The implementer owns the assigned files and guides. Read the criteria, capture the baseline, format and examine the changes, then commit only the reviewed assigned changes if authorized. Otherwise report the uncommitted diff to the lead. Report which tests you wrote and which checks you ran. Ask the lead about any decision that would change a public contract before expanding scope.
- The operator owns the verification commands, browser tests, reports, GitHub updates, integration and remote readback. The operator can capture the baseline while the implementer prepares the worktree. Capture and inspect the required comparison images before interface edits. Report source defects to the lead before you change application behavior.

Different active write owners never share a live run UUID or source claim. Read-only helpers do not acquire or impersonate an owner's claims. Follow the existing released/reacquired handoff for source ownership. Read-only preparation needs no source-write transfer.

A spawn does not isolate files or transfer ownership. Avoid passing the worktree back merely for a report or test change already in the operator's agreed area. A correction inside the operator's owned scope can be explicitly assigned there. Otherwise transfer ownership before the implementer resumes. No old owner writes during verification.

Use the [local handoff packet](../assets/templates/autonomous-handoff.md) once per transfer and the [acceptance packet](../assets/templates/acceptance-packet.md) at integration/main gates. Absolute paths, routing handles and exact token ledgers remain local. Public checkpoints use public-safe scope/branch identities and evidence links.

## Schedule around stable inputs

Apply the [check plan](choose-check.md#decide-before-dispatch) to commands, recipes and jobs that meet its dispatch criteria. Before a long build, verify the destination, outgoing scope, manifest and required configuration with available read-only checks. Resolve blocking mismatches first. Keep quick checks during editing when the result can change the next edit. On the final inputs, run the required suite once if it covers those assertions.

Give each simulator and shared output directory one owner across checkouts. Record the owner and the runner handle before starting dependent work. On cancellation, wait for the runner and its children to exit before releasing the resource. Keep project and tool timeouts. For an otherwise unbounded local command, set a 15-minute timeout. For long local checks, [record individual commands](pull-requests.md) with `pr-verification run` where applicable. Save each result as it finishes. Resume only missing or invalidated work.

Inspect the failed assertion, application state and elapsed time since the last input. If evidence identifies a runner or infrastructure fault, record the cause, verify the correction and retry the failed case once. Retain the original failure. After another failure, investigate and record a new reason before you schedule more work. For hosted jobs, prefer completion events. Without events or a prescribed schedule, poll after 15 seconds and double each interval up to 120 seconds. Checkpoint at 30 minutes if still waiting. Keep project and tool deadlines in force. At expiry record the last provider state and leave acceptance pending. Maintain claim renewals independently. Fetch details only when state changes.

Before dispatch under the check plan, confirm the revision, input list, test selection and output directories. Format/import-check new test code first. Start independent checks in parallel only when their inputs and generated directories do not conflict. Serialize builds sharing framework output. Do not modify input files during a check and then describe it as validating the later revision.

Record the command, source revision, environment, result and artifact. For reuse across revisions, compare the source, assertions, controls, driver, runtime, configuration, dependencies, fixture, environment and artifact inputs. A report or prose commit can reuse eligible results only if all inputs match. Keep the original test revision.

Run the checks that the new files affect. Equal aggregate Git trees can preserve accepted checks after squash integration. They do not make an earlier command a newly executed parent-head check. After integration or rebase, compare the accepted inputs with the resulting tree. Repeat checks whose criteria or inputs changed or cannot be verified. Preserve mandatory fresh and revision-bound checks.

The operator reports each phase change. Report claim acquisition, a known cause of failure, or a necessary source correction. Report completed verification, completed integration, gate readiness and release of all claims. Include the next action or real blocker.

Do not ask for periodic "still working?" updates or repeatedly query unchanged pull requests/claims. Use completion notifications or bounded event-driven waits. Maintain the host's communication requirements without treating every wakeup as a reason for another status query. Heartbeats remain the current owner's responsibility. Report new facts rather than repeating the same pending gate.

## Optional protected main merge

Default behavior remains the [HITL handoff](acceptance-gates.md#human-in-the-loop-review). Main merge is permitted only when all of these hold:

1. Current user authorization explicitly covers the repository/project, bounded scope and normal parent pull request merge. Worker authorization, a passing check, a mode name or this document alone is insufficient. Resolve revocation, narrower later instructions and repository-specific restrictions first.
2. The tracked parent must pass the full handoff gate. For a standalone PR, use the [standalone handoff](standalone-pr.md) with the same revision, checks, review and approval requirements. Check child integration for tracked delivery. Check all applicable criteria, HITL evidence, checks, reviews and branch rules for either route. Resolve actionable feedback. Upload the approved images. Examine the uploaded URLs. An unresolved product decision means the affected work is not eligible.
3. The lead records the parent URL and number, head revision, main base revision, accepted tree and permitted merge method. The operator has current delivery and area ownership, issue ownership when tracked, and the required short clone claim for the actual mutation. In a single-agent run, explicitly record the same gate before you act.
4. Immediately before the merge, examine the head and base, draft status and merge eligibility. Check branch rules, queue requirements, checks and review decisions. Read all pages of feedback. Confirm ownership and merge authority. Relevant changes invalidate clearance. If the branch requires a queue, stop before issuing any merge command. Wait for the authorized maintainer to enqueue the PR, then use [read-only queue observation](merge-queue.md).

When the operator has delegated the project’s protected merge policy for this run, take its scope, change-risk thresholds, required checks and merge method from the accepted target branch. Evaluate those conditions on the current PR. A project can encode its risk and verification thresholds in required CI. Use the [live preflight](reconciliation.md#prove-the-parent-reached-main) and add `--policy-check 'EXACT CHECK NAME'` for each such gate. Verify required check producers through the branch rules. A failed, ambiguous or missing policy check keeps the merge pending. For other repository policies, run the specified native verification and record its result against the accepted revision. A change to the policy in the proposed PR cannot authorize itself.

Continue automatically through the normal protected merge when the run's authority covers it and every gate passes. While CI is pending, wait for a new result. Repair in-scope failures. Apply the publication gate to the changed head and push only under authority for the reviewed changes and destination. Refresh the head, reviews and evidence. When a human must act, show the PR card with the remaining requirement and reviewer contacts.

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
