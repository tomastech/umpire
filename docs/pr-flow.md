# Deliver an Umpire pull request from a template

For other repositories, use [the installed project delivery commands](../skills/umpire/references/project-delivery.md). This guide covers Umpire’s own checks.

Start with the [illustrated PR template](../scripts/templates/pr.json). It targets the private profiles PR #46 so you can inspect a real example without publishing anything.

```sh
bun run flow:pr scripts/templates/pr.json
bun run flow:pr scripts/templates/pr.json --watch 46 --once
```

The first command validates the plan offline. The second reads GitHub and prints the checks on the specified head and base. Omit `--once` on an open PR to follow changes through completion. Add `--wait-all` to continue collecting outcomes after a failure. These commands do not update a PR, a local record or a claim.

Run `bun run flow:pr "$plan" --preflight` for the live target, sync mode, destination, selected Project, CLI support and missing prerequisites. A CLI that predates Automatic PR transitions must be updated before using that mode. With a mapped stage, the tracker adds missing Project membership under a short claim and the helper reports the item and Status. Ordinary background sync leaves draft and ready transitions pending.

### Preview concurrent pull requests

Run `bun run flow:pr "$first" "$second" --preflight` with two to 32 independent plans in intended merge order. Fetch the target and proposed commits first. All plans must name the same current base. The existing `order` reports stale plans. The additional `integration` section lists other open PR numbers against the target, predicts each cumulative squash tree and reports overlapping paths. Two PRs can edit the same file cleanly. A conflict or empty change stops prediction at that branch. Prediction is unavailable with missing objects, incomplete provider access, more than 100 open PRs against this target or Git without `merge-tree --write-tree`.

Add `--lookahead` to check the first two changes together while the first PR awaits integration. The scheduler requires an empty Actions queue and two open, mergeable PRs. It defers for drafts, requested changes, missing check results or failed checks. In a temporary bare repository, it runs `git diff --check` from the target to the second predicted tree and parses the combined root `package.json` if added or modified. Two independently valid edits to a scripts list can merge cleanly and still leave a missing comma.

Preflight reports occupied target and release claims and branches whose declared areas are held by another run. An expired active claim remains occupied. If the release area is occupied, check with its owner before moving main since new npm dispatches still require the version revision. Missing claim access or more than 100 keys yields `unavailable`. Compare `outsidePaths` for overlaps with the first 50 changed paths per outside PR. An incomplete list or a rename can hide overlaps. Confirm scope with the other owner.

The helper rechecks the target, PR heads and check state before reporting the results. Resolve a failed check on the affected branch and run the project's normal checks. No proposed code runs, no workflow is dispatched and no merge is authorized.

Check `coordination.fence` before assigning work. When GitHub withholds bypass actors, `ruleset-access-required` means a maintainer must verify access to the legacy claim creation rule. For `setup-required` or `unconfirmed`, inspect claim storage and the rule before starting. Preflight never installs a rule or migrates claims. Acquisition independently checks the live rule.

At merge time, cooperating helpers in different clones reserve the same target branch. The helper takes this short claim together with the clone claim, rechecks the live base, proof, rules and feedback, then releases both even if GitHub loses the response. A competing writer must wait and refresh preflight. Branch rules still govern outside writers. Inspect a lost response before retrying.

For paired locks the helper can read the two short claim heads alongside the existing delivery receipt. Only the receipt proves ownership. Acquisition still checks the observed heads, verifies the creation fence and uses an atomic push with exact leases. A heartbeat or a combined request over 100 keys uses a separate status read.

Compare the first landed tree with the prediction. Rebuild stale plans and rerun checks after any change to the target, order or heads. Fall back to the ordinary one-PR path if a prediction is unavailable or changes. Predictions never satisfy required checks or replace review, ownership or final tree proof.

## Prepare a delivery

Use the [ordinary PR procedure](../skills/umpire/references/fast-paths.md#resume-an-ordinary-pull-request) for the recorded worktree, live delivery and area claims, implementation, review and commit. Work from the clean, committed, trusted delivery branch of `tomastech/umpire`. Use the installed Umpire CLI, GitHub CLI, Git, Python 3, Bun and the workspace dependencies. Use Manual or Automatic sync to this repository. Check host write access before applying. This helper handles one same-repository PR targeting main. Keep stacked PRs and merge queues on their existing procedures.

Keep a private directory per PR outside the checkout. Copy the template there. Put the current private batch receipt for just this delivery, its areas and any tracked issue in `claims.json` beside it. The script renews this file while running. Keep the directory across retries.

| Field                           | Fill in                                                                                                                                                                                         |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `run`, `branch`, `areas`        | Recorded run UUID, its delivery branch and canonical area keys. Replace the example UUID.                                                                                                       |
| `head`, `base`                  | Full committed HEAD and fetched main SHAs. Main must be an ancestor of HEAD.                                                                                                                    |
| `task`, `issueRestId`           | Optional local task UUID for formal evidence. For tracked work, include the GitHub issue's REST database ID as a string. Omit the latter for standalone delivery.                               |
| `title`, `body`                 | Semantic squash subject and Markdown lines. Keep blank lines, tables and screenshots. Use `{{head}}` and `{{base}}` for pinned links. The runner owns Verification.                             |
| `local`                         | Ordered selection of `affected`, `links`, `typecheck`, `suite`, `build`, `browser`, `codex`, `claude`, `release`. Run build or suite before consumers. Supply `bump` with `release`.            |
| `checks`                        | Exact GitHub check names. Use `Workflow / job` for Actions, including matrix suffixes, and the context name for commit statuses. Include required path-filtered jobs only when they should run. |
| `pollSeconds`, `timeoutSeconds` | Polling interval and bounded wait, in seconds.                                                                                                                                                  |

For a version-only PR, copy the [version template](../scripts/templates/version-pr.json). Set `bump` to `patch`, `minor` or `major` and supply the actual base and head. Leave `checks` out unless you need extra gates. The contributor helper selects the Onboarding jobs from the committed diff. Explicitly required jobs remain mandatory.

Every version PR needs a successful `Onboarding / scope`. For an exact one-step patch to `package.json` alone, the helper accepts an explicit skip of `first-action` from the same Onboarding run if the matrix never expanded. Otherwise it waits for all three platform jobs. This includes minor and major bumps, mixed changes, unavailable Git history and partial matrix results. If CI cannot confirm the base passed Verify, it runs the full checks.

When the operator opts into [paired release review](../skills/umpire/references/publication.md#coordinate-a-release), pass the approved source pair with `--reviewed-commit-and-push DIGEST --release TAG --version-branch BRANCH` during initial publication. For the version-only PR pass `--attribution-review DIGEST --expected-head SHA --release TAG` using the result of its staged check.

For a focused plan, set `local` to `["affected"]`. The helper runs the [affected checks](development.md#affected-checks) against the plan's pinned base. Add explicit recipes only for coverage the plan still needs.

## Choose a stopping point

Use the furthest stage the operator has authorized. One command runs all preceding stages. A template cannot grant permission. Keep the [publication review](../skills/umpire/references/publication.md) decisions outside it.

```sh
bun run flow:pr "$plan" --apply --through draft
bun run flow:pr "$plan" --apply --through checks
bun run flow:pr "$plan" --apply --through ready
bun run flow:pr "$plan" --apply --through merge
```

- `draft` runs the local checks, renders the illustrated summary and creates or updates a tracked draft. It stops if the remote PR is no longer an open draft. Use `checks` to update an already-ready PR only when authorized.
- `checks` is the default with `--apply`. It also waits for the selected gates and syncs results to the same PR.
- `ready` also requests the ready transition through the tracker.
- `merge` requires explicit merge authorization and the [accepted handoff](../skills/umpire/references/autonomous.md#optional-protected-main-merge). It rechecks ownership, feedback, merge eligibility, revision, checks and current branch rules, pins the squash to the accepted head and verifies the resulting tree on fetched main. It records the merge on the local PR and releases the delivery batch. Close the parent task only when its separate acceptance criteria pass. After the version PR, continue with the [release template](release-flow.md).

The `verified` event carries `repo`, `number`, `head` and `base`. After the squash, `merged` adds the verified `mergeCommit` and `observedFetchedTarget`. Use the latter as the next base after fetching and checking it is still current. For a release, pin the accepted merge commit and stop if main has advanced. Resume the same plan after a lost response so the helper can verify the existing merge.

## Read the checks

| Policy         | Missing or pending | Final result                                                                        |
| -------------- | ------------------ | ----------------------------------------------------------------------------------- |
| `required`     | Wait               | Require success.                                                                    |
| `optional`     | Continue           | Report the result and continue.                                                     |
| `allowFailure` | Wait               | Accept success or a reported failure. Cancellation and skipped results still block. |
| `allowSkipped` | Wait               | Accept success or an explicit skip. Failure still blocks.                           |

GitHub-required results, Verify's plan and verify jobs, and all four dependency audits take priority. Unlisted jobs that appear must pass. Scoped Verify can skip suite, runtime, browser, browser-2 and formal. Onboarding can skip its unexpanded first-action matrix. The final Verify job still enforces the selected scope. The helper monitors runtime and browser-2 directly and includes their results under the final Verify row in the PR description. Incomplete or ambiguous rollups stop the helper. GitHub retains its own merge restrictions.

The [post-action workflow](../.github/workflows/pr-verification.yml) refreshes opted-in PRs when Verify, Onboarding or Dependency audits start or finish. It runs the default branch's script, reads the current head again, and replaces only recognized CI rows with fixed labels, outcomes and links to the repository's runs. Local checks, prose and images stay in place. Forks, unmarked PRs, superseded runs and occupied PR claims are skipped. The watcher reports job changes between events. GitHub's body update does not provide an atomic compare-and-swap. Avoid editing the description during a refresh. Inspect any failed readback before resuming.

## Monitor and recover

Keep one process per template. Read its JSON events, retain the original command and follow the same process while it waits. Check `step`, `changed`, `removed`, `remaining`, the head and the PR number. Local command output and diagnostics go to stderr. Keep them private.

- Exit 0 means the selected stage finished. Check whether it was a preview, a snapshot or a delivery.
- On exit 2, apply the [publication policy](../skills/umpire/references/publication.md#respond-to-a-hold) to each held operation. Repeat `--reviewed DIGEST` for each reviewed input. For feedback, read all pages and resolve findings before supplying `--feedback DIGEST`. This records a feedback review. It grants no merge authority. Review changed feedback again.
- Exit 1 means the requested stage was not confirmed. Inspect the last event and the failing evidence. After fixing code, commit the correction and update `head` and any changed `base` in the same file. Only a fast-forward of the observed PR branch is supported. Resume the same command. Matching local receipts are reused.
- For a corrected local environment on the same revision, add `--repeat CHECK --reason "what changed"`. For an authorized retry of a failed hosted run, add `--rerun RUN_ID` once. The helper waits for a new attempt. After interruption or timeout inspect Actions first and resume without the retry flag.

Keep `tracking.json`, any pending sync record and the updated claim receipt private. If interrupted, check the PID in `active` and the provider state before clearing a stale lock. Resolve pending conflicts in the tracker. Use the [coordination procedure](../skills/umpire/references/coordination.md) to release claims at handoff and reacquire them before resuming. Never reuse an expired receipt or another run's checkout.
