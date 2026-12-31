# Concurrent runs, GitHub claims, and session messages

Read at the start of a GitHub run, before claims or shared stack and tracking writes. Each independent run needs its own selected scope. Use the verified primary clone for tracker-only intake and reservation. Source writers need an isolated main-rooted checkout. Coordination alone does not authorize spawning workers.

- [Atomic claims](#ownership-and-atomic-claims)
- [Acquire, renew and release claims](#acquire-heartbeat-release)
- [Expired claims and handoff](#expired-claims-and-explicit-handoff)
- [Agent communication](#agent-to-agent-awareness-and-communication)
- [Shared clone and delivery ownership](#shared-clone-and-delivery-ownership)

Read-only helpers within a selected run follow the skill-requested [subagent workflow](subagents.md). They do not become independent runs or claim owners. Editing workers require the separate [authorization and handoff](autonomous.md). GitHub is the cross-machine coordination source. Host messages provide faster contact.

For discovery of two or more refs, use the read-only [bulk snapshot fast path](fast-paths.md#github-read-batches) when supported. Paginate incomplete inventories. Keep the claim helper’s exact-token status/acquire/renew/release path for ownership mutations. A snapshot is not a lock and an expired active claim remains occupied. Authorized advisor teams use one [structured transfer](../assets/templates/autonomous-handoff.md), distinct run UUIDs and the same release/reacquire protocol.

## Ownership and atomic claims

Assignees, labels, board status and comments are useful displays, **not exclusive locks**. Different sessions can use the same GitHub login. Give each independent run or active write owner a unique UUID. Reuse the UUID only when resuming the same stopped owner. A receiving owner uses a distinct UUID after the sender releases the claims. Never share a live run ID between write owners. Read-only helpers carry the parent run's scope for context but cannot act on its ownership tokens.

In the run's worktree, invoke the bundled [claim.mjs](../../../scripts/claim.mjs) against the verified configured GitHub remote. A claim ref contains only a public-safe claim record and its history. New claims live at `refs/notes/umpire/claims/<resource>`, outside the branch list. The helper reads existing `refs/heads/umpire/claims/<resource>` ownership until release. Authorized acquisition and applied GitHub workflow setup handle [storage migration](claim-storage.md) automatically.

Use its returned `ref`, not an assumed prefix. These coordination refs never enter a delivery stack, pull request, application diff or main. The first acquire atomically requires an absent ref. Subsequent acquire/renew/release requires the exact previous head. The helper passes the expected SHA to `git push --force-with-lease` so a concurrent ref update rejects the push. Claims are coordination among cooperating sessions, not a security boundary against arbitrary writers.

The record contains run UUID, project identity, resource/scope, state, heartbeat and 15-minute expiry. The returned commit SHA is the **claim token**. Persist each successful replacement token in the current checkpoint/session. Use only public-safe scope names. No local absolute paths, private session URLs, captures, secrets or conversation text in GitHub refs/comments. Keep host routing handles in session context and correlate peers through the public run UUID.

| Resource key                                                  | Required ownership                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| ------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `delivery-<sha256-of-head-branch>`                            | One active run owns the delivery worktree/parent and all its child stacks. Hold through the active story, release before HITL waits or a stop. Reacquire before you resume that parent.                                                                                                                                                                                                                                                                    |
| `issue-<REST-issue-id>`                                       | One owner for implementation **or intake editing** of a canonical task, even when it appears in several projects. Use the issue REST ID, not project item ID/issue number.                                                                                                                                                                                                                                                                                 |
| `area-<sha256-of-canonical-area>`                             | Reserve each affected source/contract area before edits or integration. Use existing canonical area keys. For new keys, identify the owning Nx project, package or documented feature area. If boundaries overlap, agree on the key before acquisition. Unowned docs use their canonical directory. Before peers divide a shared area, they must agree on its boundaries. Each peer must use those boundaries. Do not subdivide an area to bypass a claim. |
| `intake`                                                      | Short repository-wide lock for creation that needs semantic duplicate detection, such as projects, milestones and issues. Refresh duplicates **after** acquiring it. Release after readback.                                                                                                                                                                                                                                                               |
| `project-item-<sha256-of-project-and-content-ids>`            | Short lock for the membership of known content in a verified project. Hash the exact project node ID and content node ID with a newline between them. Verify the returned item ID before any field writes.                                                                                                                                                                                                                                                 |
| `project-<sha256-of-project-node-id>` / `milestone-<REST-id>` | Short lock for edits to shared contracts, field/schema/priority policy or completion. Existing issue and pull request field updates also require their issue ownership.                                                                                                                                                                                                                                                                                    |
| `clone-<sha256-of-host-and-real-git-common-dir>`              | Short lock for shared-clone gh-stack catalog/branch mutations, including init/add/checkout/rebase/sync/submit/push/merge. All worktrees in one clone derive the same key. Publish the digest, not the host/path.                                                                                                                                                                                                                                           |

Derive hashes from exact canonical UTF-8 strings using SHA-256, lowercase hex. Keep canonical area keys in issue scope/checkpoints. Inspect peer scope/claims before you choose them. Different tasks touching one area coordinate or serialize. Worktrees alone do not resolve conflicting contracts or duplicate outcomes.

If a project spans repositories, name one coordination repository in its contract. Every run uses it for shared project and creation locks. If absent, block shared project writes until that choice is recorded. Task/area/clone locks remain in the implementation repository.

The helper requires a configured remote with one identical fetch and push endpoint. Examine its GitHub repository identity first. It never writes main, steals expired claims, changes hooks or bypasses repository rules. Only an atomic migration can remove a released legacy branch while preserving its exact head under the new namespace.

Protected metadata refs, missing permission, unsupported access, malformed state and network errors block affected mutations. Do not fall back to a comment-only lock. Metadata branch pushes can trigger existing continuous integration. Respect applicable rules rather than disabling checks.

## Acquire, heartbeat, release

Commands below are illustrative. Replace values with verified identities. Use the actual skill path if it differs in the worktree. `--scope` can repeat. All output is JSON. A nonzero exit is not ownership.

Set `UMPIRE_SKILL_ROOT` to the [verified resource root](project-profile.md#first-use-check) before running the examples.

```sh
bun --no-env-file "${UMPIRE_SKILL_ROOT:?}/scripts/claim.mjs" list --remote origin
bun --no-env-file "${UMPIRE_SKILL_ROOT:?}/scripts/claim.mjs" acquire --remote origin \
  --resource issue-123456 --run <run-uuid> --project <owner/number> --scope <canonical-area>
bun --no-env-file "${UMPIRE_SKILL_ROOT:?}/scripts/claim.mjs" renew --remote origin \
  --resource issue-123456 --run <run-uuid> --expect <last-confirmed-token>
bun --no-env-file "${UMPIRE_SKILL_ROOT:?}/scripts/claim.mjs" status --remote origin --resource issue-123456
bun --no-env-file "${UMPIRE_SKILL_ROOT:?}/scripts/claim.mjs" release --remote origin \
  --resource issue-123456 --run <run-uuid> --expect <last-confirmed-token>
```

For a new delivery, reserve its exact delivery, issue and area resources together before creating the worktree. Use one atomic batch for the new reservation. For subsequent multi-claim operations, batch the requested resources when supported. Legacy clients follow the lock order below. Use batch status to obtain the current tokens for the exact resources:

```sh
bun --no-env-file "${UMPIRE_SKILL_ROOT:?}/scripts/claim.mjs" batch-status --remote origin \
  --resource issue-123456 --resource area-example
bun --no-env-file "${UMPIRE_SKILL_ROOT:?}/scripts/claim.mjs" batch --remote origin \
  --request /absolute/private/request.json --receipt /absolute/private/receipt.json
bun --no-env-file "${UMPIRE_SKILL_ROOT:?}/scripts/claim.mjs" batch-readback --remote origin \
  --receipt /absolute/private/receipt.json
```

Use inline arguments for an interactive batch. Pass `--claim RESOURCE` for a new ref or `--claim RESOURCE=TOKEN` for an exact existing head. For renewal or release, select the resources and use the last confirmed receipt from the same run and remote. Use a new private output receipt for every operation.

```sh
bun --no-env-file "${UMPIRE_SKILL_ROOT:?}/scripts/claim.mjs" batch --remote origin \
  --batch-action acquire --run "$UMPIRE_RUN" --project "$UMPIRE_PROJECT" \
  --scope "$UMPIRE_AREA" --claim issue-123456 --claim area-example \
  --receipt /absolute/private/acquire.json
bun --no-env-file "${UMPIRE_SKILL_ROOT:?}/scripts/claim.mjs" batch --remote origin \
  --batch-action renew --run "$UMPIRE_RUN" --from-receipt /absolute/private/acquire.json \
  --claim issue-123456 --claim area-example --receipt /absolute/private/renew.json
```

Use `--batch-action release` with the most recent confirmed tokens at closeout. Select a subset to release a short lock separately. If a batch returns an uncertain result, read back its output receipt before you use its tokens.

Each snapshot reads the live remote refs. The helper reuses local Git objects by exact object ID and fetches missing objects. When a PR sync needs both the PR and Project membership, the PR helper acquires and releases these short claims in atomic pairs. Its `short-claim` event reports the resource kinds and milliseconds spent acquiring, working and releasing. An occupied claim exits with an error and reports `status=occupied` and `elapsedMs` for the failed attempt. Count contention separately from successful work.

Set `run`, `action` and `claims` in the JSON request. Each claim contains `resource` and `expect`. Use `null` only when the ref is absent. For acquisition, include the public `project` and optional `scope` array. Use a new private receipt path for each batch. The receipt contains the intended ref and exact resulting token for each resource. Read back an interrupted batch using that receipt before another mutation. If the server rejects atomic pushes, stop and diagnose the provider capability. Use the typed `claim-batch` operation for a source-bound runtime run.

1. After project selection, discover live claims plus issue, checkpoint and pull request state and matching peer sessions. Exclude occupied tasks, active duplicate delivery, and overlapping areas. Resume the recorded checkout for an existing delivery. Create a worktree only after a new source run reserves its resources.
2. Order delivery reservations by delivery parent, then issue, then affected area keys in sorted order. Legacy sequential clients must use this order. Intake task edits need the issue claim but no delivery-parent claim unless committed implementation is requested. Map each shared mutation to the resource table. Acquire the required short locks in sorted order before the first shared write. Never wait while holding a subset of newly requested locks. On contention release that newly acquired subset, preserve the issue's honest checkpoint, contact the owner and choose independent work. If abandoning an unstarted issue, release its claim too. Replan rather than escalating to another run's parent/issue/area ownership.
3. Read back the active run and its exact token. Then write the claim marker in the GitHub checkpoint. For delivery from Ready, assign the issue and set its status to In progress. For intake edits, retain the stage determined by the intake gate. If the display update fails, keep the atomic claim. Read back the state before repair. Start implementation only after the issue shows its owner. Create child layers only under the clone lock, after issue ownership succeeds.
4. Renew active delivery, issue and area claims at least every five minutes from the live owning session. Renew them before each phase that changes files, commits, branches or metadata and before integration or completion. Renewal can run while the owned checkout has edits. Keep full revision checks for publication and integration. Read back the new tokens and confirm unexpired ownership. If a renewal crossed expiry, refresh eligibility and revision-bound acceptance before more writes. Release short locks before builds or HITL waits.
5. On lost ownership, stop new writes to the resource. Cancel active writes only through supported cancellation. Read back uncertain results before recovery. Preserve the worktree and diff, notify the peer and record the conflict. Never commit/push/merge another owner's resource or overwrite its checkpoint. Passing checks obtained without current ownership do not restore it. If still the recorded owner after a pause, a successful expected-token renewal can resume ownership. Recheck eligibility/evidence first.
6. At handoff, blockage or stop, publish a checkpoint that peers can find. Link the pull request, diff and evidence. State the next action and whether work can resume. Release the short, area, issue and delivery claims you own with their exact tokens. Make sure that each claim shows Released. Do not hold locks while awaiting HITL review. Keep project In review/Blocked and preserve pull request and worktree references. A later session must inspect and resume the existing delivery rather than select the issue as untouched Ready work. If work continues on the same story, release the completed task's issue and area claims at its checkpoint. Keep the delivery claim current.

If a push times out/fails, query status before you retry. Read back the remote state to learn whether the write succeeded. Recover a token only when its run and expected action/history match this session. Otherwise stop. The helper never auto-retries a failed mutation.

A release appends a record to the existing ref. An earlier owner cannot release a successor's claim with its old token. The helper can migrate a released legacy branch and [clean up old releases](claim-storage.md#released-claim-retention) during later acquisitions. Leave deletion to the helper. If a handoff receipt no longer matches, stop and verify the current owner before arranging a fresh reservation.

Umpire verifies the server rule preventing new legacy branches and can add that exact rule with repository administrator access. It moves only released refs in atomic batches, keeping their heads and histories. Active claims, even expired ones, stay in place.

After migration, retain the fence, storage marker and non-branch histories. A duplicate resource across namespaces blocks status and mutations. Follow [the cutover procedure](claim-storage.md). Never copy/delete refs in separate pushes or bypass a failed atomic transaction.

Claim protocol writes and messages/updates to this run's own checkpoint are allowed while acquiring, releasing or reporting lost ownership. They must not change task body/status or another run's comment. After release, the owner can update only its own display to Released with the verified release token. A message asking for ownership never permits changing the task itself before acquisition.

## Expired claims and explicit handoff

Expiry leaves the claim with its recorded owner. Contact the recorded run. Check peer activity, the pull request, the checkpoint and any operations still in progress. Keep the task out of the run until you resolve the uncertainty. A responding owner checkpoints and releases before the receiver acquires under its own UUID. An acknowledged message alone is not a lock transfer.

Before the receiver continues, it must reacquire the claim and area claims. It must examine GitHub and the source again. It must compare its own worktree and base with the recorded values.

For an [open, synced PR](project-delivery.md#prepare-and-monitor-a-pr) on the same registered checkout and GitHub account, use the private plan directory to switch sessions. Finish pending sync first. Keep the original plan’s `run` and worktree registration intact. Agree on a new receiver UUID and publish the checkpoint above.

1. The current operator runs `umpire flow pr "$plan" --apply --handoff "$receiver"`. Include `--operator-run "$current"` if this operator already received a handoff. Wait for the `handoff` event confirming release, then stop writing.
2. The designated receiver runs `umpire flow pr "$plan" --apply --operator-run "$receiver" --through checks` if authorized to sync. This verifies the same PR author and sole assignee, base, head, tracker revision and released tokens. It reacquires the exact batch under the new UUID before resuming normal checks. Keep supplying `--operator-run` on later applies. Ready and merge still require separate authorization.
3. If interrupted, inspect the private `handoff-*.json` release receipt or its `.acquired` counterpart with `batch-readback`. Repeat the same command only after confirming the corresponding mutation. Changed refs, operator, eligibility or PR content require fresh review. For a different account or checkout use the explicit coordination procedure and verify the new ownership independently.

If the target advances during transfer, keep the original plan and checkout intact. The designated receiver can verify the new full target SHA and run `umpire flow pr "$plan" --apply --operator-run "$receiver" --recover-handoff "$new_base"`. The PR and Git remote must both report that SHA. The original delivery, head, owner, tracker and clean checkout must still match. This command reacquires only the released batch or confirms the receiver’s existing acquisition after a lost response. It stops at `handoff-recovered` before local checks or PR changes. Refresh the branch under the usual ownership rules, update the plan and reverify before continuing.

If an abandoned session cannot release its claim, prepare its token, last heartbeat and session evidence. Include the pull request evidence and proposed recovery steps. Only the original operator or a recovery owner already authorized by the repository may approve recovery for the recorded UUID and expected token. Without explicit approval keep the claim blocked. An explicitly authorized operator can release the claim with the expected token and recorded owner UUID. Never silently impersonate the owner, delete/reset the ref, or take over merely because a lease expired.

If the token changed, recovery must stop and reassess. Continue other independent work rather than polling or repeatedly requesting the same decision.

## Agent-to-agent awareness and communication

At startup and each task or phase transition, refresh claims and GitHub checkpoints for the selected issue, delivery parent and affected dependencies. If the host supports session discovery, get the current session identity. List sessions for the selected repository and project.

Match their run UUIDs, issues and branches against ownership records and checkpoints. Do not inspect unrelated chats or treat the same account as proof of the same run. Keep routing IDs locally. A public-safe run UUID in the session title/checkpoint can help correlation.

Use the current host's messaging capability for an existing session or related agent. Discover its schema and delivery semantics. Queue ordinary coordination. Interrupt active work only for an immediate ownership or conflict correction. This workflow authorizes in-scope agent coordination, not unrelated email/Slack messages, creating sessions, or expanding another run's task. Never instruct a foreign peer to merge main or bypass protections.

Only the lead can authorize the operator that owns the exact parent to merge it. Examine current user authorization under the [protected main-merge gate](autonomous.md#optional-protected-main-merge).

Notify a run’s owner when a shared issue, area, contract, dependency or planned integration changes. Include dependency readiness, proposed shared contract changes, conflicts, handoffs, releases and integration. Identify the run UUID and reserved areas.

Link the issue, project and pull request. Give the applicable head revision or claim token, intended action and response you need. Do not broadcast unchanged heartbeats or paste private conversations. Check incoming coordination at phase boundaries. Acknowledgement confirms understanding, not ownership or completed evidence.

If the host lacks session discovery or messaging, use the GitHub issue or parent pull request checkpoint. Match messages by run UUID. Add a targeted coordination comment only for a concrete dependency/conflict/handoff request, then read back. Do not overwrite the peer's comment or repeatedly post unchanged pings.

At each transition read comments and claims that match the issue, delivery branch, shared areas or recorded dependencies. A cross-machine run can be unreachable through native tools. GitHub claims still block duplicate work. An unavailable messaging tool never permits ignoring ownership. Record the blocked contact and continue independent work.

## Shared clone and delivery ownership

One active run owns a delivery parent/worktree and its stack at a time. Independent sessions use separate worktrees and delivery trunks, even within the same project. Do not attach a child to another live run's parent or run gh-stack commands that move its branches. Shared-clone commands require the clone claim **and** a fresh catalog/foreign-worktree check.

A clone lock only serializes commands. It does not authorize rebasing/syncing another run's branches. Release it immediately after command/readback. Gh-stack's internal lock remains an additional safeguard.

Derive the clone resource as `clone-` followed by the SHA-256 of the OS hostname, a colon, and the canonical absolute Git common-directory path, with no trailing newline. Use the same resource for [enrolled worktree closeout](reconciliation.md#opt-in-worktree-closeout).

For direct PR merges, the helper also reserves `target-` followed by the SHA-256 of the exact destination branch name without a ref prefix or trailing newline. All clones pointing to that repository share the key. Acquire it atomically with the clone claim at the final merge check. Never hold it while waiting for CI or a human decision. On contention refresh the live base and checks after the preceding owner releases it.

Hold the clone claim while reattaching an enrolled worktree after handoff. Confirm ownership and the current checkout before releasing the claim.

Several issues can have published layers in the same delivery batch while implementation proceeds one issue at a time. A validated lower layer is not permission to edit it after releasing its claims. Retain/renew or reacquire every included issue and area claim before you change its layer or integrate the batch. Stop if a member is foreign-owned. Single-child asynchronous integration uses the same claims as a multi-child stack merge. The run must own the delivery, issue, area and short clone claims.

Before you integrate or edit shared project state, reread peer claims, changed contracts, base and head SHAs and incoming messages. Notify affected peers when an interface or dependency changes. Preserve their pending decisions.

Before another run resumes the parent, the previous owner must release its claims. The receiver must check claim, area, stack and worktree ownership. Otherwise start an independent story from fetched main. All acceptance gates remain unchanged. Main merging defaults to a HITL handoff and requires separate explicit authorization for the protected agent exception.
