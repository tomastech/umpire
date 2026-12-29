# Deliver an Umpire pull request from a template

For other repositories, use [the installed project delivery commands](../skills/umpire/references/project-delivery.md). This guide covers Umpire’s own checks.

Start with the [illustrated PR template](../scripts/templates/pr.json). It targets the private profiles PR #46 so you can inspect a real example without publishing anything.

```sh
bun run flow:pr scripts/templates/pr.json
bun run flow:pr scripts/templates/pr.json --watch 46 --once
```

The first command validates the plan offline. The second reads GitHub and prints the checks on the specified head and base. Omit `--once` on an open PR to follow changes through completion. Add `--wait-all` to continue collecting outcomes after a failure. These commands do not update a PR, a local record or a claim.

Run `bun run flow:pr "$plan" --preflight` for the live target, sync mode, destination, selected Project, CLI support and missing prerequisites. A CLI that predates Automatic PR transitions must be updated before using that mode. With a mapped stage, the tracker adds missing Project membership under a short claim and the helper reports the item and Status. Ordinary background sync leaves draft and ready transitions pending.

For several independent PRs, pass `"$first" "$second" --preflight` in intended merge order. A stale base requires a new plan and checks. Recheck each later branch after the preceding PR changes or merges. A clean result for a different combined tree cannot be reused.

## Prepare a delivery

Use the [ordinary PR procedure](../skills/umpire/references/fast-paths.md#resume-an-ordinary-pull-request) for the recorded worktree, live delivery and area claims, implementation, review and commit. Work from the clean, committed, trusted delivery branch of `tomastech/umpire`. Use the installed Umpire CLI, GitHub CLI, Git, Python 3, Bun and the workspace dependencies. Use Manual or Automatic sync to this repository. Check host write access before applying. This helper handles one same-repository PR targeting main. Keep stacked PRs and merge queues on their existing procedures.

Keep a private directory per PR outside the checkout. Copy the template there. Put the current private batch receipt for just this delivery, its areas and any tracked issue in `claims.json` beside it. The script renews this file while running. Keep the directory across retries.

| Field                           | Fill in                                                                                                                                                                                            |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `run`, `branch`, `areas`        | Recorded run UUID, its delivery branch and canonical area keys. Replace the example UUID.                                                                                                          |
| `head`, `base`                  | Full committed HEAD and fetched main SHAs. Main must be an ancestor of HEAD.                                                                                                                       |
| `task`, `issueRestId`           | Optional local task UUID for formal evidence. For tracked work, include the GitHub issue's REST database ID as a string. Omit the latter for standalone delivery.                                  |
| `title`, `body`                 | Semantic squash subject and Markdown lines. Keep blank lines, tables and screenshots. Use `{{head}}` and `{{base}}` for pinned links. The runner owns Verification.                                |
| `local`                         | Ordered selection of `links`, `typecheck`, `suite`, `build`, `browser`, `codex`, `claude`, `release`. Keep the build or suite before checks that consume its output. Supply `bump` with `release`. |
| `checks`                        | Exact GitHub check names. Use `Workflow / job` for Actions, including matrix suffixes, and the context name for commit statuses. Include required path-filtered jobs only when they should run.    |
| `pollSeconds`, `timeoutSeconds` | Polling interval and bounded wait, in seconds.                                                                                                                                                     |

For a version-only PR, copy the [version template](../scripts/templates/version-pr.json). Set `bump` to `patch`, `minor` or `major` and supply the actual base and head. Leave `checks` out unless you need extra gates. The contributor helper selects the Onboarding jobs from the committed diff. Explicitly required jobs remain mandatory.

Every version PR needs a successful `Onboarding / scope`. For an exact one-step patch to `package.json` alone, the helper accepts an explicit skip of `first-action` from the same Onboarding run if the matrix never expanded. Otherwise it waits for all three platform jobs. This includes minor and major bumps, mixed changes, unavailable Git history and partial matrix results. If CI cannot confirm the base passed Verify, it runs the full checks.

When the operator opts into [paired release review](../skills/umpire/references/publication.md#coordinate-a-release), pass the approved source pair with `--reviewed-commit-and-push DIGEST --release TAG --version-branch BRANCH` during initial publication. For the version-only PR pass `--attribution-review DIGEST --expected-head SHA --release TAG` using the result of its staged check.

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

GitHub-required results, Verify's plan and verify jobs, and all four dependency audits take priority. Unlisted jobs that appear must pass. Scoped Verify can skip suite, browser and formal. Onboarding can skip its unexpanded first-action matrix. The final Verify job still enforces the selected scope. Incomplete or ambiguous rollups stop the helper. GitHub retains its own merge restrictions.

The [post-action workflow](../.github/workflows/pr-verification.yml) refreshes opted-in PRs when Verify, Onboarding or Dependency audits start or finish. It runs the default branch's script, reads the current head again, and replaces only recognized CI rows with fixed labels, outcomes and links to the repository's runs. Local checks, prose and images stay in place. Forks, unmarked PRs, superseded runs and occupied PR claims are skipped. The watcher reports job changes between events. GitHub's body update does not provide an atomic compare-and-swap. Avoid editing the description during a refresh. Inspect any failed readback before resuming.

## Monitor and recover

Keep one process per template. Read its JSON events, retain the original command and follow the same process while it waits. Check `step`, `changed`, `removed`, `remaining`, the head and the PR number. Local command output and diagnostics go to stderr. Keep them private.

- Exit 0 means the selected stage finished. Check whether it was a preview, a snapshot or a delivery.
- On exit 2, apply the [publication policy](../skills/umpire/references/publication.md#respond-to-a-hold) to each held operation. Repeat `--reviewed DIGEST` for each reviewed input. For feedback, read all pages and resolve findings before supplying `--feedback DIGEST`. This records a feedback review. It grants no merge authority. Review changed feedback again.
- Exit 1 means the requested stage was not confirmed. Inspect the last event and the failing evidence. After fixing code, commit the correction and update `head` and any changed `base` in the same file. Only a fast-forward of the observed PR branch is supported. Resume the same command. Matching local receipts are reused.
- For a corrected local environment on the same revision, add `--repeat CHECK --reason "what changed"`. For an authorized retry of a failed hosted run, add `--rerun RUN_ID` once. The helper waits for a new attempt. After interruption or timeout inspect Actions first and resume without the retry flag.

Keep `tracking.json`, any pending sync record and the updated claim receipt private. If interrupted, check the PID in `active` and the provider state before clearing a stale lock. Resolve pending conflicts in the tracker. Use the [coordination procedure](../skills/umpire/references/coordination.md) to release claims at handoff and reacquire them before resuming. Never reuse an expired receipt or another run's checkout.
