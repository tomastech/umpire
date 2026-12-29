# GitHub delivery

Start with [project and scope selection](select-project.md). Use the applicable repository instructions and project profile. The lead decides whether the work meets the criteria. Use [bounded subagent work](subagents.md) when delegating and [autonomous delivery](autonomous.md) for authorized editing workers or a protected parent merge. Read [acceptance gates](acceptance-gates.md) before tracking changes.

Freeze the integration branch as `targetBranch` at run creation. Follow the [merge queue procedure](merge-queue.md) when its rules require a queue. Throughout delivery, main refers to this recorded integration branch.

Use direct delivery for one independently mergeable task in one repository. Use stacked delivery for dependent layers that need separate pull request reviews. Give unrelated, independently mergeable tasks separate direct runs. For new source-bound runs save `deliveryMode: "direct"` or `"stacked"`. A saved run without a delivery mode follows its recorded stacked workflow. For work across repositories, use linked repository tasks and a separate PR per repository. Verify dependencies before starting each task.

Before implementation, [plan the work](daily-workflows.md) for each affected criterion. Use the same plan during verification and review.

Load additional working methods only when needed:

| Task                                                                                                   | Reference                                                                                        |
| ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------ |
| Discover ownership, monorepo contracts, required validation and documentation owners                   | [Repository workflow](repository-workflow.md), before implementation                             |
| Generate or change interface components, public APIs, state ownership or composition                   | [Component architecture](component-architecture.md), before implementation and during validation |
| Write/refresh pull requests, link verified issues, handle continuous integration and review feedback   | [pull request handling](pull-requests.md), before you publish or update pull requests            |
| Capture/upload visible changes and keep comparisons current                                            | [Screenshots](screenshots.md), for interface changes                                             |
| Maintain or review an interface's design, layout, typography, interaction and motion                   | [Interface design](interface-design.md), for visual work                                         |
| Delegate bounded investigation or analysis                                                             | [Bounded subagent work](subagents.md), before spawning or assigning helpers                      |
| Continue without routine prompts, use authorized editing workers, or merge a parent with authorization | [Autonomous delivery](autonomous.md), before you choose that execution mode                      |
| Batch GitHub reads, reuse browser navigation/validation and prepare one handoff/gate packet            | [Operational fast paths](fast-paths.md), when those operations are needed                        |
| Verify merged main content, plan exact project updates, or prepare explicitly requested cleanup        | [Reconciliation](reconciliation.md), at completion/update/cleanup checkpoints                    |

Repository instructions supply local adapters, paths, commands, templates and exceptions. Keep these facts outside the reusable workflow. A focused task can read these references directly without invoking the project-delivery loop. This does not broaden Umpire's trigger or grant additional authority.

## 2. Intake or select one eligible issue

For intake, follow the [intake guide](intake.md). Look for duplicates. Refine the milestones and tasks, attach their project entries and apply the readiness gate. Repeat until the requested scope is covered. Pause dependent intake if an unanswered decision changes scope, eligibility, acceptance, ownership or destination. Continue independent authorized items. In a combined run, use intake to record newly discovered work within the delivery scope. For a delivery-only request, report backlog work that needs a separate intake decision. Report ideas outside the scope separately.

For a named issue, [refresh the exact item and its scope](github-discovery.md#inspect-a-named-target). For auto-pick, use only the operator candidate results and rerun named-target discovery with `--auto-pick` before reserving the candidate. A user-selected external item follows the [intake scope rules](intake.md#select-and-inspect). Repository-only issues provide context. Add membership deliberately before you select them.

Honor a verified named issue first, then the saved starting preference. Otherwise offer Auto-pick and Choose an issue first once under [scope selection](select-project.md). For a requested choice, present eligible issues and recheck the answer against live state. The selected issue starts the authorized loop. GitHub remains the delivery tracker.

- Select open, non-archived issues in the repository/project. Exclude pull requests, deleted/inaccessible content, draft notes, and umbrellas. Promote drafts only through duplicate-checked intake.
- Prefer safely resumable work owned by this run, then eligible Ready work authored by the operator. Sort by highest priority first, missing values last, then by the [confirmed milestone order](select-project.md) with absent milestones last. Break remaining ties by ascending issue number. Do not take over another run or duplicate an active branch or pull request.
- Read the full issue/comments, acceptance criteria, parent, native blocked-by and textual prerequisites, and linked pull requests. Closed-as-not-planned is not delivered. An open prerequisite pull request alone never clears a dependency. The [same-delivery dependency gate](acceptance-gates.md#dependency-rule) permits implementation above an accepted published lower layer or after verified child integration. It does not mark delivery Done or waive HITL or main-only prerequisites.
- Inspect the files, Git history and pull request before you call work unimplemented. Resume the recorded worktree/branch, reconcile work merged by an authorized maintainer, or record missing evidence.
- If Ready is empty in a delivery-only run, report which prerequisite is missing. In an intake-then-delivery run, rank eligible unblocked Backlog tasks from the same operator selection by the Ready ordering above. Refine the first through intake and the [issue template](../assets/templates/issue.md). Ask for a product decision only if the issue and project leave incompatible choices about the outcome, exclusions or acceptance conditions. HITL evidence stays pending.

Before creating a worktree, follow [Concurrent coordination](coordination.md). Inspect the canonical issue, its existing deliveries, active claims, checkpoints, overlapping source areas and related sessions. A read-only helper can work from the writer's frozen revision without allocating a writable branch.

1. Resolve the recorded delivery branch or choose the prospective branch name without creating it. In the verified primary clone, use the [atomic claim helper](../../../scripts/claim.py) to reserve the delivery branch, canonical issue and affected areas together. Legacy sequential clients claim delivery, then issue, then areas. Read back ownership and recheck existing deliveries. On contention, attach read-only to the current run or choose independent work. Use the recorded branch and worktree for a safely resumable delivery.
2. Record the [claim marker](../assets/templates/coordination.md) and [checkpoint](../assets/templates/checkpoint.md). Read back ownership before you assign the issue or set it to In progress. Create a new coding checkout only for a task this run can start.
3. Once you own the issue, acquire the shared-clone claim before you create child layers. Handle one issue at a time in this run. Other runs can own independent issues.
4. Renew long-lived claims at least every five minutes. Before each write, examine the run identifier, token and expiry. Stop writing if ownership is lost or uncertain. An expired claim still belongs to its owner.
5. Use authorized session tools or GitHub checkpoints to contact owners of overlapping resources or recorded dependencies. Check incoming messages when the phase changes.

## 3. Verify the checkout and implement

Before implementation, examine the isolated worktree and the delivery branch based on fetched main. Use the [checkout procedure](worktrees-and-stacks.md#start-from-fetched-main-before-mutations) with the reserved branch. Record the context, revision and confirmed claims in the run. For stacked delivery, use `gh stack init --base <delivery-branch> <first-child-branch>` under the short clone claim. For direct delivery, implement on the delivery branch, such as `gh-123-feat-dashboard`.

To add an owned layer above an unmerged batch, use `gh stack add <child-branch>`. Follow the [worktree and stack guide](worktrees-and-stacks.md). Never implement in the caller's checkout, silently copy unrelated changes, or adopt an arbitrary existing branch. Create implementation branches and pull requests only within the selected delivery scope.

Follow [Repository workflow](repository-workflow.md) to identify ownership, public contracts and runtime, interaction and lifecycle constraints. Before editing, name the supported entry point, fixture, action, expected result and check that detects failure. Apply the review criteria and design, performance, routing and privacy guides covering each changed component or data boundary. For component work, read [Component architecture](component-architecture.md), establish the boundary plan and apply it during generation. Include it and local exceptions in any authorized editing-worker assignment.

Implement the current issue’s criteria on its owning layer. Assert each changed behavior through a supported caller. For a browser outcome, run [the selected journey in the project's browser runner](../../verify/SKILL.md) against the changed checkout before requesting review. Record decisions that affect future work in the pull request or an existing project decision log. Keep private captures, personal thoughts, credentials, and vault content out of commits/public tracking. Do not weaken criteria to make the implementation pass. A material scope change returns through intake and invalidates affected evidence.

For each criterion, follow [Choose the next check](choose-check.md). Bind new agent-verifiable software behavior to a project recipe under [Executable feature verification](executable-verification.md). For bug fixes capture the failing baseline and corrected outcome with the same driver. For new behavior, require a negative control if the change affects access, includes a migration, alters a shared contract, crosses component boundaries or meets a project-defined high-risk condition. In any of these cases, exercise a negative fixture or broken variant with a distinct expected result. Record both observations. Apply the [safe verification limits](security-review.md#plan-before-editing) to security-sensitive checks of the baseline and the fix. If the required behavior cannot be observed, report the gap and keep it pending.

Apply repository path and risk triggers to the full base-to-head diff and direct consumers. Run those checks and every unconditional check. Record the revision, conditions and results for each acceptance ID. For component work, examine the diff and its direct consumers against the [component checklist](component-architecture.md#apply-during-generation-and-validation). Record evidence and documented exceptions in the existing handoff. Load [Screenshots](screenshots.md) for visible changes.

Run the bundled [Umpire review](code-review.md) against the verified change. Record findings and the verdict in the acceptance packet. Fix confirmed in-scope defects affecting a supported entry point or required criterion on the owning layer. Record other findings, their disposition and outstanding evidence. Revalidate and review the new revision. Required failed, skipped or pending checks and approvals block integration.

Repair concrete failures in scope. Do not invent manual evidence, pass hidden motion checks, bypass checks, or expand into speculative refactors. Record recurring failures without a new diagnosis as blockers and continue independent eligible work.

### Direct delivery

Use one branch and one pull request to main. Use the publication and readback steps from the [single-PR procedure](standalone-pr.md) under tracked issue and Project authority. Before creating, check for an existing pull request by verified repository, head and base. Recover the existing pull request after a timeout and verify it against the frozen revision before any retry. Use the applicable short membership claim when adding the PR to the selected Project.

Keep the local task's stage and implementing session current as work moves through implementation and review. Link the tracked issue in the draft. Review the exact PR revision and complete the applicable acceptance, CI and feedback gates. Use the [acceptance packet](../assets/templates/acceptance-packet.md) for this one pull request. A direct run transitions from verifying to handoff. For draft-only work, hand off the verified draft and release claims. Otherwise mark it ready once pre-review verification passes so GitHub can request required code owners. Hold the merge for any outstanding approval. Use `Closes #<issue>` when the PR fully covers the issue and its criteria pass. Default to a HITL merge handoff and use the [completion gate](acceptance-gates.md#completion-gate) after verifying delivery to fetched main.

## 4. Publish and integrate stacked children

Follow the [pull request guide](pull-requests.md). Read the full diff against the actual base. Read the repository's commit and pull request templates.

Use them with the [layer pull request template](../assets/templates/layer-pull-request.md). Follow [Publish and integrate](worktrees-and-stacks.md#publish-and-integrate) to reuse or create each draft with its prepared body, verify and bind it, then link the confirmed PRs. Preserve concurrent body edits. Add each pull request to the selected project with labels/milestone and verified issue/parent links.

Child pull requests and commits use `Refs #<issue>`: merging into a non-main delivery branch is integration, not issue completion. Once the delivery branch has a diff, create or update one parent pull request to main. Use the [parent pull request template](../assets/templates/parent-pull-request.md). It remains outside the child stack.

Only the parent uses closing keywords for fully covered issues with passing acceptance. Incomplete/partial/umbrella work uses Refs. Keep the parent in draft while implementation or aggregate pre-review checks remain incomplete.

Check continuous integration and feedback using [pull request iteration](pull-requests.md#iterate-on-checks-and-feedback). Resolve actionable findings and rerun affected checks. Continue implementing eligible layers in the bounded story instead of requiring each issue to merge before the next starts. Submit real multi-layer batches as GitHub Stacks, then apply the full [child-integration gate](acceptance-gates.md) to every included head. Use `gh stack merge` for a verified remote stack.

A batch with exactly one unstacked child uses the documented [single-child async merge](worktrees-and-stacks.md#single-child-integration). A missing stack object for that one child is expected, not an exhausted/blocked run. Genuine API, permission or acceptance failures block the affected operation. Never use child integration to merge the parent or bypass protections. Read back remote SHAs/merge state and validate the resulting delivery head. Issues remain open and in review until accepted main delivery.

If either head or base changes, a rebase occurs or criteria change, recheck [merge authority](autonomous.md#optional-protected-main-merge) and evidence against the current revision pair and criteria. Before a shared tracking or stack write, acquire the short resource or clone claims. Check other worktrees and current peer activity. Release the claims as soon as you confirm the write. Notify affected peers about contract/dependency/integration changes. A clone lock does not authorize touching their branches.

After a failed/timed-out mutation, read back the resource before you retry. Look for an existing copy first. Update an existing checkpoint instead of posting repeated unchanged evidence.

## 5. Handoff, reconcile, repeat

After integration, use the [rollout observer](rollout-evidence.md) when the team requests deployment evidence. Record the deployed artifact and health separately from source integration. For a staged adoption, use the [team pilot report](team-pilot.md) with the service owners.

Make sure that the delivery PR covers the scope. For stacked runs, confirm that every accepted child reached the delivery branch. Examine the PR against current main and apply the [handoff gate](acceptance-gates.md#human-in-the-loop-review). Include the [acceptance packet](../assets/templates/acceptance-packet.md) freshness summary.

For stacked runs, link each GitHub Stack, its member pull requests and any single child. Follow the [handoff gate](acceptance-gates.md#human-in-the-loop-review). Respect a draft-only stop. Otherwise mark ready when only human review or checks triggered by ready status remain. Hold merge until every applicable check and approval passes. At maintainer handoff, checkpoint the verified state and release the run’s claims. Proceed to agent merge only with current claims and explicit authority under the [protected main-merge gate](autonomous.md#optional-protected-main-merge). Never enqueue or enable auto-merge for main. Confirm delivery by readback.

After each checkpoint refresh scope, dependencies, and claims. Continue eligible work within the selected delivery story, including dependent work supported by the accepted-published-lower-layer or verified-integration paths. Limit the parent to its recorded delivery story. Give unrelated work a separate main-rooted worktree and delivery parent. While waiting for HITL evidence or review, work on independent eligible items without repeatedly polling unchanged pull requests.

After you confirm the authorized merge, apply the [completion gate](acceptance-gates.md#completion-gate). Check delivery on main. Read each linked issue. Close only open, fully accepted issues within the authorized scope. Verify closure and reconcile each project status. After completion and claim release, run [enrolled worktree closeout](reconciliation.md#opt-in-worktree-closeout) if the user opted in at creation.

Before the completion report, call `umpire_show_task` with the surviving project root that owns the local records and the verified `githubIssue` repository and number. Group completed issues by surviving project root. Preserve operation order within each project. Send one `items` array per consecutive group of up to 20 verified references. Present the inline card when the host renders it. If the root, tool or card is unavailable, include the issue links and their verified states in the report.

Examine the milestone evidence against the delivered work. Distinguish a HITL merge from agent execution under current user authorization. Research-only work without a committed artifact can close on the acceptance authority/evidence recorded in its issue. It cannot waive HITL criteria. A closed issue, green continuous integration, or an empty board alone never completes a milestone/project.

Stop at user/run limits, fulfilled intake scope, completed delivery scope, or no eligible work. Record a blocker and next action once, then continue other eligible work. Retry transient reads at most twice. Retry a create once only after readback proves it absent. If outcome/access remains uncertain, stop affected mutations. Never delete worktrees/branches or prune a stack as routine cleanup without authorization.

If work stops, meets a blocker or awaits HITL review, update the run checkpoint. Record the current pull request, revision, missing evidence and next action.

If ownership is lost, stop affected writes and use only this run's permitted checkpoint. Notify affected peers and release owned claims with exact tokens. Preserve claim history and worktrees. A receiving session must reacquire ownership and resume the delivery from its checkpoint. Abandoned claims require verified owner release or explicitly authorized HITL recovery. Continue independent work while ownership remains uncertain.

Report the selected project, mode and intake changes. Identify the worktree, branch, stack and parent pull request. List the criteria, check results, blockers and next eligible work. Distinguish locally prepared, child-integrated, ready for HITL merge, and delivered to main. On a later run, read the current state. Verify the resumed run’s recorded project through scope selection. A different project requires a new run.
