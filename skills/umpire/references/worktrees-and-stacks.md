# Worktrees, child stacks, and a gated parent

Use this guide for the delivery stack and inspect `gh stack --help` and the relevant subcommand help before implementation. If the host provides a stack-design guide, consult it for version-specific details. Examples below use `init --base`, `push`, `link`, and `view --json` behavior. Use explicit remote flags for commands that support them if `remote.pushDefault` is unset. Before installing extensions or changing global configuration, verify explicit user authorization for the named tool or setting and destination.

- [Plan the layers](#plan-the-layers)
- [Worktree and branch ownership](#shape-and-ownership)
- [Name new checkouts and branches](#name-new-checkouts-and-branches)
- [Start from fetched main](#start-from-fetched-main-before-mutations)
- [Publish and integrate](#publish-and-integrate)
- [Integrate a single child](#single-child-integration)
- [Reconcile and continue](#reconcile-and-continue)
- [HITL handoff and recovery](#hitl-handoff-and-recovery)

Follow [Concurrent coordination](coordination.md). One live run owns each delivery worktree/parent under its long-lived delivery claim, acquired before issue and area claims. Acquire issue and area claims before edits and the short shared-clone claim before gh-stack/catalog/branch mutations. Inspect peer worktrees/catalog after locking.

If a command would affect another active run's branches, stop and coordinate. Release the clone claim after readback and before long checks. Independent sessions use separate run branches/worktrees. Only an explicit released/reacquired handoff can transfer an existing parent.

## Plan the layers

Before editing, assign one outcome, its supporting changes and its verification to each layer. Order layers by dependency, with the foundation at the bottom. Record the intended branches, each layer's base and its checks. Build and check the foundation first. Keep a layer's dependencies in that layer or below it.

Under the clone claim, check the proposed child name before each `gh stack init` or `gh stack add`. Check local refs, the verified remote, and linked worktrees for exact names and prefix collisions. Both commands can adopt an existing branch. Choose an unused name for a new layer. Reuse a branch only through the recorded resume checks. Start each branch switch from a clean checkout.

## Shape and ownership

| Branch                          | Pull request target                                                                                                                                                                                                                                 |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `gh-123-feat-dashboard`         | Start the delivery branch at the recorded `origin/main` revision. The parent pull request targets main. Hand it to an authorized maintainer unless the current request explicitly authorizes agent merge and every protected-main condition passes. |
| `gh-123-feat-dashboard-data`    | The lower child targets the delivery branch.                                                                                                                                                                                                        |
| `gh-123-feat-dashboard-display` | The upper child targets the lower child branch.                                                                                                                                                                                                     |

The delivery branch is the base for the child stack. Keep the parent pull request outside the stack and target main. Integrating the child layers into the delivery branch puts all accepted work in that parent.

Merging only the bottom layer of a stack based on main would omit unmerged upper layers. A batch with two or more layers has a remote GitHub Stack. A single child is a valid local batch in gh-stack but has no remote Stack object. Link each stack, its member pull requests and any single child from the parent.

Source delivery uses an isolated worktree and unique delivery branch from fetched main after task reservation. A direct task uses this branch for its single PR. Stacked work uses this branch as the shared base for focused child branches. `gh stack` supports a linear stack. Give unrelated stories separate worktrees and pull requests.

In the [checkpoint](../assets/templates/checkpoint.md), record the run ID, issue owner and the reviewed worktree basename when allocated. Include the verified remote, main base revision and delivery branch for source work. Include stack IDs for stacked runs. Retain the absolute worktree path only in local session context. Start parallel workers only with separate authorization.

## Name new checkouts and branches

Select the task before you start implementation. Use `gh-123` for GitHub issue #123 in the selected repository, the canonical Jira key such as `UMP-123`, or the full UUID from a [local task](tracking.md). Record the full task identity with the chosen branch and worktree. The local naming prefix uses the first eight UUID characters.

Set `UMPIRE_PLUGIN_ROOT` to the installed plugin directory and run:

```sh
bun "$UMPIRE_PLUGIN_ROOT/runtime/cli.js" worktree name \
  --ticket UMP-123 --type feat --description "Implement dashboard"
```

Use the returned `branch` and the `directory` basename. Both are `ump-123-feat-implement-dashboard` in this example. Choose `feat`, `fix`, `chore`, `docs`, `refactor`, `test`, or `hotfix`. Describe the task with its action and object using ASCII letters or digits. Record the chosen description. Omit host-default prefixes such as `codex/`. If the repository requires a branch namespace, use a lowercase namespace and keep the generated directory basename. The full branch name can contain up to 200 characters.

For each new child layer, use the same command with its task and a distinct description for the layer. For a layer that shares the parent task, append the layer's concern to the description as in the table. Use the name for `gh stack init` or `gh stack add` in the same checkout.

Tracker-only intake runs without a source checkout. When resuming a combined run with a checkout recorded before task selection, keep its recorded branch and worktree. Name new child branches from the selected task.

On resume, use the exact recorded path and branch. Keep the original names after a task title change or provider sync. Use the uppercase Jira key in tracker records and connected pull request titles for Jira development linking.

## Start from fetched main, before mutations

Use these steps for source work. Choose the delivery branch and worktree name with the [naming procedure](#name-new-checkouts-and-branches). Reserve the selected task and exact delivery branch before creating the checkout. For direct delivery, complete steps 1–3 and continue with the [direct delivery procedure](delivery.md#direct-delivery).

1. Inspect status/branch, all worktrees (`git worktree list --porcelain`), remotes, existing claims, local stack catalog, and open/merged pull requests. Preserve the caller's checkout and unrelated unpublished commits. Resolve the remote containing the recorded integration branch. Do not assume an upstream or remote URL.
2. Fetch the exact remote integration branch and record its SHA. Check local and remote refs for case-insensitive collisions, including occupied prefixes, and check directory and worktree registrations. If unrelated work occupies the name, choose and reserve a new name before creating the checkout. For ordinary GitHub delivery, use [worktree start](fast-paths.md#resume-an-ordinary-pull-request) with the verified primary checkout, reserved branch, and fetched SHA. For work expected to reach a PR later, register the checkout with `worktree start` now, including local tasks. A manual Git worktree or independent clone lacks this registration. Never copy dirty changes into the worktree implicitly.
3. [Verify the task and checkout](daily-workflows.md#start-or-resume-implementation) before editing. Run every mutation/implementation command with the new worktree as working directory. Check `git rev-parse --show-toplevel`, current branch, clean status, and main SHA ancestry. Set up repository-required tracked commit hooks. Check the worktree against its pinned tools and dependencies. For missing or stale dependencies, use the repository’s frozen-lockfile installation. A host workspace move is separate and must follow that tool's confirmation requirements.
4. For stacked delivery, read back the issue and area claims before planning the layers. Record the run UUID and confirmed tokens in the designated checkpoint fields without creating duplicate claims. Then acquire the short clone claim. Follow the [layer collision checks](#plan-the-layers) before you run `gh stack init --base <delivery-branch> <first-child-branch>` or `gh stack add <child-branch>` **inside this worktree**. Commit the current concern before adding a layer. Verify `gh stack view --json` shows the delivery trunk and expected branches. Save its identity after remote submission. Scope claim metadata refs out of stacks and pull requests.

If the user opts into cleanup for this run, pass the [enrolled worktree creation](reconciliation.md#opt-in-worktree-closeout) options in step 2. Store evidence and any files needed after the run in a private location outside the enrolled checkout.

Before you resume, check ownership, repository, remote and original fetched main base. Check delivery and child branch ancestry and the remote pull request state. Reuse only the recorded worktree and stack. Never force-checkout a branch occupied by another worktree or silently take over an active run. A branch that fails these checks is not a valid resume target. If a prior parent merged, reconcile it and start the next story from newly fetched main.

## Publish and integrate

Before you publish children, publish the delivery trunk with `git push --set-upstream <verified-remote> <delivery-branch>` and read back its remote SHA. The trunk must exist remotely as the bottom child's pull request base. Push the selected child branches with `gh stack push --remote <verified-remote>` under the clone claim.

Commit only the current layer's concern. Follow [pull request handling](pull-requests.md) for full-diff writing, issue semantics and concurrent edits, and [Screenshots](screenshots.md) for visible changes. Read repository templates. Check for an existing PR at each exact repository, head and base. For a missing PR, prepare the [layer body](../assets/templates/layer-pull-request.md) and [render the verification summary](pull-requests.md#record-and-publish-verification) for its head and actual base. Save the rendered body in the local PR record and open it with `gh pr create --repo <owner/name> --base <verified-base> --head <child-branch> --draft --assignee @me --title <prepared-title> --body-file <prepared-body>`. Verify and bind it with `track bind --created-here` as described in the [pull request guide](pull-requests.md#publish-without-overwriting-concurrent-edits). If creation was uncertain, find and verify the exact PR before retrying.

When two or more selected children have confirmed PRs, link their exact URLs in bottom-to-top order. Run `gh stack link --remote <verified-remote> --base <delivery-branch> <lowest-pr-url> <next-pr-url> [...]`. Read back the stack membership and each PR's branches. Attach the applicable source links, labels, milestone, project membership and evidence. Verify the result and [show each new child inline](pull-requests.md#show-new-pull-requests-inline).

For [draft-only delivery](autonomous.md#resolve-authority-once-before-dependent-work), verify each requested layer remains a draft after linking. Stop before requesting reviews or integrating any child, even when all checks pass.

Review each layer against its actual base and run its checks at the published head before requesting review. [Refresh the verification summary](pull-requests.md#refresh-a-bound-pull-request) with current results for each layer and for the parent. Request reviews from the bottom up whenever an upper layer relies on a changed contract in a lower layer. GitHub applies stack rules and CI using the stack trunk, which here is the delivery branch. Check the rules and CI that apply there. Run and record required layer checks that only trigger for PRs to main. Repeat the combined checks for the parent against main at handoff.

Wait until accepted child integration gives the delivery branch a diff. Do not create an empty commit for the parent. Use the [parent template](../assets/templates/parent-pull-request.md) and render the verification summary for the combined diff against the current integration branch. Save the rendered body in the local PR record, then open the draft with `gh pr create --repo <owner/name> --base <recorded-integration-branch> --head <delivery-branch> --draft --assignee @me --title <prepared-parent-title> --body-file <prepared-parent-body>`. Verify and bind it with `track bind --created-here`, then [show it inline](pull-requests.md#show-new-pull-requests-inline). Until the parent exists, record the planned parent branch in the child checkpoints. Add the verified URL when you create it.

Continue the bounded story after each published/validated layer. Before integration, an accepted published lower layer can satisfy the [same-delivery dependency gate](acceptance-gates.md#dependency-rule). Commit the current change.

Run `gh stack add <next-child-branch>` above the existing batch. This lets real dependent work form a GitHub Stack instead of forcing each issue to land separately. Main-only or missing HITL product evidence still blocks affected work. Do not add empty/fake concerns to meet a tool's minimum count, or impose a one-issue stop unless requested.

### Select the integration path

Apply every [child-integration gate](acceptance-gates.md#child-integration-gate). Refresh `gh stack view --json` and live pull requests. Query `pullRequest.stack` through `gh api graphql` to distinguish the remote shape. The local JSON reports the base branch, child branches and pull requests, not the remote stack number. Before either integration path, record the head and base revisions. Examine the repository, member order and membership, delivery branch, current ownership and all included criteria.

For a native stack, get its API URL with `gh api --paginate 'repos/<owner>/<repo>/stacks?pull_request=<member-pr-number>&per_page=100'`. Match its stack number, node ID, base and members to the GraphQL readback.

| Verified remote shape                                                                                                            | Integration path                                                                                                                                                                                                                                                                                                         |
| -------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Two or more child pull requests in a real GitHub Stack                                                                           | Record its node ID, **numeric stack number**, URL, base and paginated members. Use `gh stack merge <verified-stack-number> --yes <allowed-method-flag>`. The node ID is not a CLI argument. Numeric targets resolve stacks before pull requests. Validate every included unmerged member. The parent/main must be absent |
| Exactly one published child, `stack: null`, based directly on this delivery trunk                                                | Use the single-child async path below after the identical acceptance/ownership gate. No remote stack number exists or is needed                                                                                                                                                                                          |
| Multiple intended children with missing/mismatched remote stack, inaccessible/uncertain metadata, or unsupported API/permissions | Repair gh-stack submission/linking under the clone claim or checkpoint the real blocker. Do not misclassify this as a singleton or bypass requirements                                                                                                                                                                   |

With two or more real layers, `gh stack link` creates or updates the GitHub Stack. Examine its remote grouping before integration.

Do not invoke `gh stack link` or `gh stack merge` to repair an expected one-child `stack: null`. The v0.3.0 merge command looks up a remote Stack. A pull request number alone cannot merge an unstacked child with this command. Recheck the installed commands and verify remote stack membership after an upgrade.

Apply repository rules first. Use the authorized batch’s selected method if permitted. If the batch names no method and several are allowed, stop and ask the operator to choose before integration. Never infer a default from the order of the flags. Use `--merge` only when merge commits are enabled. Use `--squash` or `--rebase` only when permitted and selected. Method selection grants no merge authority. There is no `--remote` flag on `gh stack merge`. Never use `gh pr merge` for a remote Stack, include the parent in a child stack, or run a main-rooted stack merge.

### Single-child integration

Use the normal branch and pull request publication workflow for one child. Immediately before the merge request, make sure that you own the delivery, issue, area and clone claims. Recheck the repository, pull request number, exact head revision and base branch.

Make sure that the child is open, ready and has `stack: null`. Require its base to equal this run's recorded non-main delivery trunk. Reject the parent, main, protected/release targets, competing ownership or an unexpected extra layer. The same child acceptance, checks, reviews and resulting-head validation apply.

Use GitHub's asynchronous merge API, which supports an unstacked pull request as well as a Stack. Supply the **`sha`** precondition, explicit repository and pull request and allowed method. `direct_merge` prevents silently enqueueing work. The SHA protects the head. The base can still change.

Keep ownership current. Examine the base immediately before submission. If you cannot confirm it, stop. Set the variables below only from that verified repository/child/head and the allowed merge method. An unset value fails before the command runs:

```sh
gh api --method PUT "repos/${UMPIRE_REPO:?}/pulls/${UMPIRE_CHILD_PR:?}/merge-async" \
  -f "sha=${UMPIRE_CHILD_HEAD_SHA:?}" \
  -f "merge_method=${UMPIRE_MERGE_METHOD:?}" \
  -f merge_action=direct_merge
```

For `squash`, add `-f "commit_title=${UMPIRE_SQUASH_SUBJECT:?}"` with the [prepared commit subject](pull-requests.md#write-commit-subjects).

An accepted request still needs a confirmed result. For `pending`, save the request UUID, expected head and options in the checkpoint. Read `GET .../pulls/<child-pr>/merge-async/<uuid>` at phase changes or after [bounded waits](autonomous.md#schedule-around-stable-inputs) until a terminal state or the observation deadline. At expiry checkpoint the pending UUID and resume by readback. Maintain heartbeats and avoid duplicate submissions. On timeout, conflict/409 or uncertain output, read back the existing operation and pull request before you retry.

A 409 can refer to different options. `failed`, unavailable API or unmet rules blocks the operation. Never switch to a protection bypass. Unexpected `enqueued` is pending integration, not merged, and never advances integration evidence. Require remote pull request `MERGED`, the merge commit, unchanged target identity and verified resulting delivery contents. Never target main or the parent with a single-child API call.

### Reconcile and continue

Read back merged/queued states and delivery head. Wait for actual integration and validate the resulting head before you record an integrated prerequisite. The accepted-published-lower-layer dependency path is separate.

After a squash, read back the resulting commit subject and compare it with the commit convention.

If a queued operation is still pending, preserve the checkpoint. Do not select an overlapping new merge or claim completion. Verify only intended refs changed. Keep issue/project state In review and use Refs in children. Create or update the parent draft once a real delivery diff exists.

After either integration path use non-interactive `gh stack sync --remote <verified-remote>` to reconcile local and remote state. Omit `--prune`. Before sync or rebase, verify the recorded trunk, the expected local and published layer order, and the owners of every affected checkout. Stop on unexpected retargeting, membership changes, or foreign ownership. After sync, examine the resulting branch graph and flags. Treat `Sync aborted` as a stop even when the command exits zero. If the previous batch has fully merged, keep its GitHub Stack membership and pull requests. Start the next child batch from the updated delivery branch. If members remain, reconcile them before you add or edit layers. Never reuse merged child branches as new implementation layers.

Use the same parent and checkpoint for successive accepted batches. Record remote stack numbers, node IDs and URLs. For a single child, record its pull request identity. Include the merge history. While the parent is a draft, refresh the eligible issues within scope. Continue until main-merge handoff, an unmet prerequisite or the run limit.

For a lower-layer fix, acquire the clone claim and run `gh stack checkout <owning-branch> --print-path` for the recorded local layer. Read the path from stdout only on success. The command returns the existing linked checkout when the branch is occupied and switches the current checkout when it is free. Verify the returned path, branch and run ownership before editing. In a clone with multiple remotes, verify that `remote.pushDefault` names the intended remote before using a command such as checkout that has no `--remote` flag.

Commit the fix on its owning layer. After refreshing the stack and ownership checks, run `gh stack rebase --upstack --remote <verified-remote>` from that layer under the clone claim. Inspect the new local branch heads and bases. For each affected branch, verify current run ownership, expected remote base, changed diff, required pre-push checks and publication clearance. Run `gh stack push --remote <verified-remote>` and read back the GitHub PR heads and bases. Invalidate evidence tied to changed revisions and rerun the affected checks before review or integration.

Conflicts must be resolved in the tool's recorded owning worktree. Rebase/sync can touch other clean worktrees because the catalog is shared. Inspect ownership first and do not disturb another active run. Never force-push main or use destructive reset/stash/cleanup to clear a blocker.

<a id="human-handoff-and-recovery"></a>

## HITL handoff and recovery

At the bounded scope's end, fetch main and inspect divergence. Reconcile main changes in the delivery branch's worktree. Use gh-stack to apply them to each active child stack. Reassess combined checks against the refreshed parent and base. Run every mandatory fresh or invalidated check. Record the original revision for each permitted reuse. Stop on foreign ownership/conflicts that cannot be safely resolved. Do not present stale-head checks as current evidence.

Before [parent handoff](acceptance-gates.md#human-in-the-loop-review), make sure that the work covers the scope and all included children have merged. Complete the combined pre-review checks at the parent head. Mark the parent ready for human review or a check triggered by ready status. Keep merge blocked until all criteria, checks and approvals pass. Verify that the base is main and that the agent has enabled neither auto-merge nor queue enrollment. If the branch requires a queue, retain the rule and hand enqueue to the designated maintainer. Present one parent pull request that contains the combined work. Link the preserved GitHub Stacks, their member pull requests and any single children.

Give the integration revisions and acceptance evidence. After marking ready under the rule above, stop for the authorized maintainer to merge into main. The earlier draft was only a checkpoint. Only [explicit protected-main authority](autonomous.md#optional-protected-main-merge) allows the agent to merge the parent after this gate. Never run a stack merge targeting main, enable parent auto-merge/queue, push to main or deploy. Passing checks do not authorize a merge.

Stop the affected integration if gh-stack is absent or cannot support a remote multi-child Stack, including exit code 9. Stop if the asynchronous API fails, permission is missing or a protected delivery branch needs HITL review. State the blocker and next action. Continue any independent eligible work.

Expected one-child `stack: null` alone is not such a failure. Do not emulate a stack through manual main merges. A later run verifies remote state before retries. Preserve worktrees/branches at handoff. Deletion/pruning requires explicit cleanup authorization.

At handoff/stop checkpoint the existing delivery before releasing claims. Do not leave an issue appearing unimplemented or reserve it indefinitely while waiting for HITL action. The receiving run reacquires issue/areas, verifies released parent/worktree ownership and current graph/evidence, then resumes. Native messages coordinate this sequence. The GitHub claim transition decides ownership.

After verified main delivery, [reconciliation](reconciliation.md) provides a read-only proof builder and a [cleanup planning template](../assets/templates/cleanup-plan.md). Use cleanup only when explicitly requested. Inventory ignored evidence, foreign ownership and owned processes as well as clean tracked status. Never delete by prefix or treat an old plan as current permission.
