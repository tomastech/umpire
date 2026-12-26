# Verify a GitHub merge queue

Freeze the destination repository, integration branch and base before acceptance. For a queue-required destination, save `targetBranch` and `mergeQueue` in the run. In `mergeQueue`, put the designated enqueue account in `enqueuer` and the GitHub Actions workflow IDs required by the branch policy in `workflows`. Read the applicable rules first. If required checks come from another provider, retain their separate evidence and leave the gate pending until verified. The normal direct-merge procedure does not apply to a required queue. The designated maintainer owns enqueue.

1. After the maintainer enqueues the PR, read the PR's `mergeQueueEntry` from GitHub. Starting at the observed target tip when GitHub formed the group, collect the ordered prefix of entries through the group under test. Record each PR number, its `headRefOid`, and the entry's cumulative `headCommit.oid`. Require the first `baseCommit.oid` to equal the observed queue base and every later base to equal the preceding cumulative head. On mismatch obtain a new snapshot before proceeding. A changes-requested or replacement group needs a new membership snapshot. Record the queue base separately from the PR comparison base. The queue may build newer target commits together with the PR. Reassess acceptance on changes to the PR head, comparison base, queue base, ordered membership or cumulative group head.
2. Save the plan in a local JSON file. For example, the following values describe a historical public group. Select the repository's actual workflows and the maintainer's account for a new run.

```json
{
	"repo": "Homebrew/brew",
	"targetBranch": "main",
	"base": "373a2b9e9f90d91c1b7fc3ae6850da8ad86a26ce",
	"primary": 24795,
	"enqueuer": "p-linnane",
	"workflows": [9591],
	"members": [
		{
			"number": 24795,
			"head": "1b1e0f5afe45922b660206847abacfb82adbd50a",
			"groupHead": "0fc8859f913e5cf7a0068d887b2b53b3c9f1dd6d"
		}
	]
}
```

3. Run `bun "$UMPIRE_PLUGIN_ROOT/runtime/cli.js" merge-queue --plan "$ABSOLUTE_PLAN"`. The observer reads GitHub through the existing authenticated CLI. It checks the ordered commit parents, queue identity, named enqueue account and each selected workflow's latest run attempt at the terminal group SHA. Repeating the observer only reads. A check on an individual PR cannot satisfy the group.
4. Read the JSON `state`. A `tested` group still awaits landing. For `failed` or `pending`, record the reason. Repeat observation after a provider event, changed group state or the next bounded check. For `landed`, the observer found a shared enqueue and CI window, the atomic GitHub queue update from the original base to the terminal group commit and the actual queue removal and merge for every listed member on the selected branch, and verified the final commit against that branch. The observer supports up to 32 members, 20 named Actions workflows and 12 pages of GitHub repository activity in the last year. Missing history, an unsupported group or inaccessible records leave the result pending. A recorded account identifies the actor GitHub reported. It does not establish who was at the keyboard.
5. Fetch the independently verified target. Call `umpire_reconcile_delivery` with the run, parent PR number and observed `groupBase` SHA. Set `queueMembers` to the ordered plan members with each `number`, `head` and `groupHead` intact. The runtime uses the run's frozen repository, integration base, target and workflow policy, re-reads provider evidence and checks local Git ancestry before saving the group proof. Read the stored receipt before any completion update.
