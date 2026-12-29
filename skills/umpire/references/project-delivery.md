# GitHub delivery for a project

Use this route for template-driven work on a single same-repository GitHub pull request or release. Keep the existing [standalone](standalone-pr.md) or [tracked](delivery.md) procedure for ownership, acceptance and authorization. Keep forks, stacks and merge queues on the project's normal procedure.

## Configure a checkout

During [guided setup](setup.md), offer this option when the user selects GitHub delivery. Show the detected repository, its default branch and the proposed delivery branch. Inspect trusted CI files and local verification commands. Confirm which jobs are required, which may be skipped, and which release workflows to wait for. Check for other publishing destinations and protected environments. Do not copy a different project's choices or store tokens in plans, settings or commands.

Run from the root of each Git checkout. Use the installed CLI, Git and authenticated GitHub CLI. Check the remote before applying. Setup reads the default branch from GitHub on first use. Supply `--base-branch pilot` for a different integration branch or `--remote upstream` to replace `origin`. Later previews keep the previous selection until explicitly changed. Linked worktrees share the private settings in the common Git directory. Independent clones have separate settings.

Create a private JSON file outside the checkout. Use the workflow and job names shown in GitHub Actions, including matrix suffixes. A local recipe is a label, an executable and its individual arguments. Review commands before applying. A PR plan can select only saved recipes.

```json
{
	"workflows": { "Quality": ["test", "browser", "metrics"] },
	"required": ["Quality / test"],
	"allowSkipped": ["Quality / browser"],
	"local": { "test": ["Unit tests", "npm", "test"] },
	"releaseWorkflows": ["publish.yml"]
}
```

```sh
umpire setup delivery --root "$PWD" --config "$HOME/studio-delivery.json" --base-branch pilot
umpire setup delivery --root "$PWD" --config "$HOME/studio-delivery.json" --base-branch pilot --apply
```

A new `--config` replaces the check and release choices. Omit it to keep them for the same repository. All configured jobs are required by default, except those explicitly allowed to skip. Set the required list when other jobs can be optional or allowed to fail. Supply at least one required check and one local recipe for a PR. A release-only setup can omit both.

To enable automatic PR table updates, add `--install-workflow` to the preview and confirmed apply. Review the two files under `.github` and deliver them through the normal PR process. Existing edits are protected. The updater runs from the **GitHub default branch**, even when the delivery branch is `pilot`. The PR introducing the workflow cannot exercise it. Test on a subsequent opted-in PR. Each configured workflow start and completion refreshes all recognized jobs for that revision. Private local commands stay on this machine.

Setup leaves write access and sync unchanged. For PRs, confirm delivery and Manual or Automatic sync to this repository in [project setup](setup.md). Select the intended repository with `--github-repo OWNER/REPO` if needed, especially for a non-default remote. Preserve any other sync destination unless the user approves a change. Use the ordinary delivery procedure when this automation does not match the user's settings.

## Prepare and monitor a PR

Fetch the selected base. Use the [registered delivery worktree](reconciliation.md#opt-in-worktree-closeout), current delivery and area claims, and verified commit. Keep a private directory for this PR outside the checkout with owner-only permissions (mode `0700`). Put the current claim batch receipt in `claims.json` there and keep it across retries.

```sh
plan="$HOME/private/studio-pr/plan.json"
umpire flow pr --template > "$plan"
```

Fill in the registered run UUID, exact area keys, title and Markdown body lines. Select local checks in execution order. Add `issueRestId` for tracked work or `task` for local formal evidence. Confirm the repository, base branch and both full revisions. Keep the generated Verification section out of the input. The helper expands `{{head}}` and `{{base}}` and owns the verification rows.

```sh
umpire flow pr "$plan"
umpire flow pr "$plan" --apply --through draft
umpire flow pr "$plan" --watch 12 --wait-all
```

Use only authorized stages. The first command previews the local sync mode, destination, selected Project and delivery access. The second runs checks and creates or updates the tracked draft. A read-only watch reports changes without editing the PR. Use `--once` for a snapshot. The standard watch stops at the first blocker. Use `--wait-all` to collect the other outcomes before it exits with the failure. Keep the session on the process until it finishes or needs intervention.

For a live read-only check, run `umpire flow pr "$plan" --preflight`. Supply two to 32 independent plans in landing order on the same fetched base to see stale inputs, other open PR numbers, overlapping paths, conflicts and predicted cumulative squash trees. Add `--lookahead` for local checks on the first two changes together when Actions has no queued runs and both open PRs are eligible. It runs `git diff --check` and parses a new or modified root `package.json`. These observations never replace required checks. Refresh each later plan when its predecessor changes or merges. Fall back to one PR at a time when prediction is unavailable. Resolve missing prerequisites before applying. With mapped Project stages, publication reports the item and Status and claims missing membership before adding it. Ordinary Automatic sync leaves PR lifecycle changes to explicit delivery.

| Plan check     | Missing or pending | Final result                       |
| -------------- | ------------------ | ---------------------------------- |
| `required`     | Wait               | Require success                    |
| `optional`     | Continue           | Report the result                  |
| `allowFailure` | Wait               | Accept success or failure          |
| `allowSkipped` | Wait               | Accept success or an explicit skip |

Use exact keys such as `Quality / metrics` in the plan's `checks.optional` list. Branch rules and saved gates take precedence. Review unexpected jobs. After a fix, update the plan revisions and reverify. An explicitly authorized `--rerun RUN_ID` retries failed jobs for this PR and commit. Check provider state before repeating an interrupted action.

Use `--apply --through checks` to wait and sync the results. Only use `ready` or `merge` when authorized. Verify approvals, feedback and [publication checks](publication.md) independently. A plan never supplies permission.

## Release a project

The `verified` event identifies the repository, PR number, base and head. After a squash, use the `merged` event’s `mergeCommit` for the accepted revision and `observedFetchedTarget` for the next base. If the branch advanced again, verify the newer tree before release.

Confirm Manual sync for project release. From a clean checkout at the selected remote branch tip, generate a separate plan with `umpire flow release --template`. Fill in the exact tag, title and notes. Optional files use repository-relative paths and SHA-256 digests. Preview with `umpire flow release FILE`. Follow [release approvals](publication.md#coordinate-a-release). With draft approval run `umpire flow release FILE --apply --through draft`. Review the verified assets, release text, destinations and digest with the user.

Only after explicit approval run `umpire flow release FILE --apply --through publish --publish DIGEST`. The helper waits for the configured release-triggered workflows for this tag and commit. Leave protected deployment approvals to the user. Repository workflows own package publishing and verification. Inspect any failed or delayed run and resume the same plan after resolving it.
