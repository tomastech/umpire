# Main-delivery reconciliation and typed project plans

Read before an authorized main merge, after observing it, or when preparing explicit project-field updates. These helpers assemble mechanical facts and plans. They never accept product evidence, close issues, move board items, acquire claims or clean up worktrees. The [completion gate](acceptance-gates.md#completion-gate) still owns Done.

## Prove the parent reached main

Do not interpret "merged" without checking the actual pull request and target. A child merged into the delivery trunk is not main delivery. Record the parent identity and accepted head/base/tree in the existing acceptance packet before merge. Do not construct them from the result you are trying to prove.

Read `targetBranch` from the accepted run. A legacy run with no recorded target uses `main`. For a queue-required branch, use the [merge queue procedure](merge-queue.md). For a direct merge, use the live helper with the accepted packet.

Set `UMPIRE_SKILL_ROOT` to the absolute installed skill directory before you run the examples.

```sh
python3 "${UMPIRE_SKILL_ROOT:?}/scripts/delivery_proof.py" \
  --repo-dir "${UMPIRE_WORKTREE:?}" --remote "${UMPIRE_REMOTE:?}" \
  --accepted "${UMPIRE_ACCEPTED_PACKET:?}" --live
```

Before an authorized merge, add `--preflight`. It checks the exact open PR, accepted head and base, and current target branch. Add `--policy-check 'EXACT CHECK NAME'` for each applicable policy check. After the PR is ready, add `--wait-seconds 180` to watch pending or unreported named checks in one bounded process and re-read the accepted revision when they pass. A failing check, a changed head or base, an unreported check, and a pending check have distinct outcomes. Keep one watcher active for the submitted head and record its result in the checkpoint. For draft checks or projects without named checks, follow the project's verification workflow.

Require `preflightTargetVerified: true` before an authorized direct merge. Review branch rules, approvals, feedback, ownership, and authority separately. Keep the same packet for post-merge proof. Use `--live` alone at that step and require `deliveryTreeVerified: true`. Save both results in private evidence files.

For pull requests with 100 or more checks, use the project's revision-bound CI evidence. The live policy check accepts one GitHub check page for the selected head.

The helper reads the PR and target through GitHub CLI. It downloads the observed target commit if it is missing locally, keeping existing Git refs and `FETCH_HEAD`. The accepted source and base objects must already exist locally. Populate the input from the accepted packet:

```json
{
	"schemaVersion": 1,
	"repo": "owner/repository",
	"prNumber": 123,
	"baseBranch": "main",
	"acceptedHead": "exact forty-character accepted head SHA",
	"acceptedBase": "exact forty-character accepted main base SHA",
	"acceptedTree": "exact forty-character accepted tree SHA"
}
```

[delivery_proof.py](../../../scripts/delivery_proof.py) checks the selected repository, target and PR. It checks that the recorded merge commit is on the observed target and contains the accepted tree. Missing objects, ambiguous remotes, wrong target/head/tree or child-only integration block proof.

Squash/rebase can rewrite commits. Original child/head ancestry is not required when the merge commit contains the accepted tree. A later commit on main need not share the accepted tree.

For offline replay, replace `--live` with `--pr-json /absolute/path/to/saved-pr.json`. Save the PR observation with `number,url,state,headRefOid,baseRefName,baseRefOid,mergeCommit,mergedAt` and, when replaying named preflight checks, retain `statusCheckRollup` and each required check identity. Leave omitted checks unverified. The offline route uses already-fetched Git objects and the local remote-tracking target.

The proved merge commit must remain an ancestor of fetched main. That establishes historical main delivery, not that a later main revision still exposes unchanged behavior. A strict tree mismatch at the merged revision invalidates this proof and needs investigation. Do not repair the expected tree to match the observed result.

Keep the output with the accepted packet. The live result includes the PR and target observations, their hashes, and the exact target SHA. Refresh consuming gates before any subsequent write. Keep HITL acceptance, deployment, issue coverage, reviews and ownership in their existing gates.

After verified merge or closeout, update the linked local PR and each affected local task. Set the PR's merged flag only for MERGED readback. Use the verified local ID or GitHub reference to show the [PR closeout](pull-requests.md#show-progress-and-closeout) and [task closeout](tracking.md#show-completed-tasks-inline) in the requesting chat. Retain open tasks whose acceptance is pending.

## Plan exact single-select updates

Use an existing complete [project snapshot](fast-paths.md#github-read-batches). List only approved `contentURL`, `fieldName` and `optionName` triples after each record passes its own transition gate. Do not derive desired Done states from issue closure, a merge, or item counts. Example input after the corresponding acceptance gate passes:

```json
[
	{
		"contentURL": "https://github.com/owner/repository/issues/123",
		"fieldName": "Status",
		"optionName": "Done"
	}
]
```

```sh
python3 "${UMPIRE_SKILL_ROOT:?}/scripts/project_update_plan.py" \
  --snapshot "${UMPIRE_PROJECT_SNAPSHOT:?}" --project-id "${UMPIRE_PROJECT_ID:?}" \
  --updates "${UMPIRE_DESIRED_UPDATES:?}"
```

[project_update_plan.py](../../../scripts/project_update_plan.py) resolves unique content membership, a single-select field and its live option IDs. A matching current option yields a no-op. A different/empty value yields a structured `gh project item-edit` argument array with exact item/project/field/option IDs. Missing, inaccessible, archived, `DraftIssue`, conflicting, ambiguous, truncated or incorrectly bound target metadata blocks the plan rather than guessing.

A canonical draft pull request can still receive an explicitly desired field update, such as In review. The planner does not invent readiness/acceptance policy. Unrelated archived/null entries do not block a valid selected target. An error yields no partial executable plan. No process or network is invoked.

Treat the plan as local potentially private metadata. It preserves snapshot provenance, not a lock or transaction. Before the selected action, examine the exact item, field, option and current value. Check acceptance on the original issue. Examine the applicable issue, delivery and shared-resource claims.

Use argument arrays, never shell-evaluate the JSON. Already-matching updates need no write. After each mutation read back actual state. Partial success is not a reason to replay all actions. Keep short locks out of validation/HITL waits.

For interactive edits, use positional arguments only when installed CLI help confirms every required flag and the target resolves uniquely. Use verified IDs for automation.

## Cleanup remains a separate authorized phase

Use the [cleanup planning template](../assets/templates/cleanup-plan.md) only for an explicitly selected delivery batch. Start with read-only inventory and preserve ignored evidence before removal. A merged pull request, clean tracked status, absent remote branch or original-head non-ancestry after squash alone never proves deletion safe.

The template plans exact worktree/branch/catalog candidates and exclusions. It executes nothing. Cleanup and process termination require their own explicit user authorization, current ownership checks and immediate pre-action identity/state readback. Never turn an expired foreign claim, unknown daemon, `prunable` marker or unreadable worktree into deletion permission. Preserve unrelated resources and remote pull request and stack history.

## Opt-in worktree closeout

Use the wrapper when the user explicitly selects removal for this run. Set `UMPIRE_CLI` to the absolute path of the installed `runtime/cli.js`. Use the selected primary checkout as `UMPIRE_PRIMARY`. Fetch and verify main through the normal workflow first. Set `UMPIRE_KIND` to `intake` for intake only or `delivery` for any run that will deliver a PR.

```sh
bun "${UMPIRE_CLI:?}" worktree start --root "${UMPIRE_PRIMARY:?}" \
  --run "${UMPIRE_RUN:?}" --path "${UMPIRE_WORKTREE:?}" --branch "${UMPIRE_BRANCH:?}" \
  --repo "${UMPIRE_REPO:?}" --remote "${UMPIRE_REMOTE:?}" --target-branch "${UMPIRE_TARGET_BRANCH:?}" --base "${UMPIRE_BASE:?}" \
  --workflow "${UMPIRE_KIND:?}" --cleanup-on-complete
```

Verify the returned path and `cleanupOnComplete` before the first run mutation. The wrapper records the new checkout and its Git metadata identity in private state under the Git common directory. Resume the recorded checkout under the normal ownership checks. Keep it during handoff, blockage or cancellation. At creation, repeat `--disposable-ignored` with exact checkout-relative paths for outputs the user has agreed can be discarded, such as `node_modules`. Keep evidence outside those paths. Unknown ignored paths block removal.

After the completion gate, release every run claim and verify the releases. Record evidence outside the worktree. Verify that workers and processes have exited or detached and that no active host still uses the checkout. Preserve the checkout if uncertain. Leave the checkout before removal. Use `--complete --quiescent` only after those checks. Delivery requires the accepted packet used in reconciliation. Intake requires an unchanged starting HEAD. For apply, acquire the short [clone claim](coordination.md#shared-clone-and-delivery-ownership) under the recorded run ID and set `UMPIRE_CLEANUP_CLONE_TOKEN` to its token in the command's private environment. Release that claim after readback. Confirm the reported status before recording any cleanup.

```sh
bun "${UMPIRE_CLI:?}" worktree cleanup --root "${UMPIRE_PRIMARY:?}" \
  --run "${UMPIRE_RUN:?}" --complete --quiescent --accepted "${UMPIRE_ACCEPTED_PACKET:?}" --apply
```

For completed intake, omit `--accepted`. Omit `--apply` to preview one run. For a read-only inventory, omit the run and pass `--dry-run`, with optional repeated `--path` arguments to select exact linked worktrees. Older checkouts with no creation record remain ineligible for this route. Use the [cleanup plan](../assets/templates/cleanup-plan.md) for an explicitly authorized older batch.

After a verified transfer of delivery ownership, keep the creating run ID in `--run`. Pass the receiving run ID in `--operator-run`. The receiver must have released the delivery claim and must hold the clone claim for removal.

If the result is blocked, keep the checkout and address the reported reason. The wrapper removes an eligible checkout without force, verifies both filesystem and Git registration, and retains the branch and stack. A prior successful removal can be retried as `already_absent`.
