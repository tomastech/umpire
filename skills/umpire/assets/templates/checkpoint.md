# Run checkpoint

Update the run's existing claim and evidence comment by URL. If none exists, use the selected issue or, when there is no issue, the delivery pull request. Link the same comment from related records. Read back before retries and preserve concurrent changes. For tracker-only intake, identify the verified repository, project and affected records. Include worktree and branch details when the run owns a source checkout. For new-project-only intake, use the project's evidence section. Do not repost unchanged checkpoints.

## Identity and scope

Record the run UUID, operator, time and request mode. Include the repository and project URLs, issue REST ID and milestone exit identifiers. State the delivery scope and run limit. For source work, record the route, verified remote, main base revision, delivery branch and worktree identifier. Record child branches for stacked delivery.

For a remote stack, include its URL, number, node ID and member pull requests. For one child, identify the pull request and confirm `stack: null`. Link the parent pull request or name its planned branch. Record the selected integration path and any pending async request UUID, expected head/options and last observed result. Keep absolute worktree paths/native session routing in local session context. Assignment to the same account does not prove ownership of another session's claim.

## Ownership and coordination

Include the [claim marker](coordination.md). Record the claim resource and ref, active owner UUID, last verified claim ref commit SHA, heartbeat, expiry and reserved areas. These fields mirror the authoritative atomic GitHub claim. Never include authentication or review tokens. Comments/assignment alone never acquire ownership. Record relevant peer run/issue and pull request links, dependency/contract agreements, pending coordination requests and next heartbeat.

On release/handoff record Released plus the resumable pull request, evidence and next action. Only update this run's checkpoint, preserving peers' comments. Never publish private routing URLs or source material.

## Current evidence

[Write for a shared audience](../../SKILL.md#write-for-a-shared-audience). Keep required claim fields intact. Use portable commands with placeholders for sensitive inputs and describe only the environment conditions needed to interpret the result.

Record the current state: intake, implementing, blocked, draft/review, child-integrated, ready for HITL merge, or delivered to main. Link canonical acceptance/evidence rows. Record current source/head/base/delivery revisions, commands/conditions and actual Pass/Fail/Skipped/Pending results. Include each required check's last result, observed head and environment, changed inputs, and next action. Use the frozen run's inspector freshness summary when available.

For a PR outside a child stack, pass the frozen checkout, base, and current PR identity to each agent. Keep the local draft ID, publication result, and watcher reference in the private run context so the next operator can resume readback instead of creating another PR or starting a second watcher.

## Blocker or next action

Name the concrete missing prerequisite/decision/check, responsible owner and evidence that unblocks it. If you opened a follow-up issue, make sure that it has no duplicate and link its project entry. State the next eligible action. Do not waive a HITL criterion or claim completion from child integration.

## Handoff or completion

If the parent awaits a HITL merge, give the reviewer its URL. After the merge, record the merge commit and evidence from main. List the resulting issue and project updates. Distinguish locally prepared, child-integrated, awaiting HITL merge, and delivered. Preserve worktree/branch references for resume. Cleanup is separately authorized.
