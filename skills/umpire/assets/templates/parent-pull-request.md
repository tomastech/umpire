# Delivery parent pull request body

Follow [pull request handling](../../references/pull-requests.md). Use the repository template and remove instructions and unused sections. Supply a repository-conforming title. Set the head to the recorded delivery branch and the base to the recorded integration branch. Record project membership, labels verified for the aggregate and the verified milestone link. State when no milestone is assigned. Keep the parent outside the child stack. An authorized maintainer merges by default. Any agent merge needs separate [explicit protected-main authority](../../references/autonomous.md#optional-protected-main-merge). Never enqueue or enable auto-merge for main.

## Summary

Explain the problem and aggregate result, selected project or milestone scope and exclusions. Use `Closes #issue` only for completely delivered issues whose evidence passes. Use `Refs #issue` for partial work and umbrellas. Compare the parent diff with its current base. Update criteria, exclusions, closing references and evidence to match.

## Delivery and child coverage

Identify the story or milestone and delivery branch. Keep run and worktree identifiers in the coordination checkpoint and local paths in private evidence. Record the original main revision, current main base revision and parent head revision. Link each remote GitHub Stack and each single child pull request. For a stack, include its number, node ID and member pull requests. Identify the merge commits, delivery evidence, issues and criteria for each.

Before handoff, verify all required children are integrated into the delivery branch. Unmerged upper branches are outside the diff. After opening a draft parent, continue the selected child work until coverage is complete, a prerequisite blocks progress or the recorded run limit is reached. State any remaining prerequisite or limit. Give the reviewer one parent to merge. Link each child stack for inspection.

## Aggregate acceptance evidence

| Milestone exit / issue criterion | Result                         | Evidence at parent head / conditions | Acceptance authority                                               |
| -------------------------------- | ------------------------------ | ------------------------------------ | ------------------------------------------------------------------ |
| M-1 / #issue AC-1                | Pending, Pass, Fail or Blocked | Concrete check/artifact and revision | Agent or designated acceptance owner for HITL or external evidence |

[Render one Verification section](../../references/pull-requests.md#record-and-publish-verification) for the current parent head against fetched main before opening the draft. Refresh it with CI results. Include review decisions, feedback and the result of the main divergence check.

Child-only checks do not prove the final combination. List failures and skipped checks and unresolved acceptance. Keep the PR in draft through implementation and pre-review checks. [Mark ready](../../references/acceptance-gates.md#human-in-the-loop-review) for human review or checks that require ready status. Wait for all required evidence and approvals before merging. After a head, base or criteria change, reassess affected checks. Rerun checks without valid reusable evidence and preserve all required provider checks.

## Visual changes

Use the [screenshot matrix and comparison table](../../references/screenshots.md) for the aggregate diff against current main. Label each row with location, state, theme and dimensions. Open every published image. Compare the displayed state, dimensions and contents with the inspected parent capture against fetched main. Record layout, theme and motion checks, exceptions and missing evidence. Link design updates. Refresh affected captures when the head or base changes. Remove this section only if the aggregate diff has no visible changes.

<a id="human-merge-handoff"></a>

## HITL merge handoff

Confirm child scope integrated, parent base matches the recorded integration branch, closing references accurate, required evidence/reviews complete, and no main auto-merge/queue enabled. State known limitations and any deployment step for the authorized maintainer. Ready is not delivered. Hand off to the authorized maintainer unless this run holds explicit protected-main authority and passes all required gates. An authorized advisor run supplies its exact [acceptance packet](acceptance-packet.md) and protected-main clearance. After the permitted merge, reconcile issues and project statuses and milestone evidence against fetched main, accurately naming the merge operator.
