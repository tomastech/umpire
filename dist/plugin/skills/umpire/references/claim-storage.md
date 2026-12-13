# Claim storage migration

Read only for an explicitly requested coordination-storage migration. Normal claim operations do not
delete refs, change repository protection or initialize this cutover. The [coordination contract](coordination.md)
still owns authorization, active ownership and recovery.

## Storage and compatibility

Legacy refs are `refs/heads/umpire/claims/<resource>`. The destination is
`refs/notes/umpire/claims/<resource>`: ordinary Git commit refs in a non-branch namespace, not Git notes
attached to application commits. The complete commit graph and exact SHA token survive relocation.
These refs are public-safe metadata, not private storage. Fresh clones discover/fetch them through the
helper. Normal branch fetches and branch-list pages do not include them.

The immutable `refs/notes/umpire/storage` marker records the chosen namespaces, repository and creation-fence
ruleset ID. Without it, updated helpers continue creating legacy claims. With it, new resources use notes.
Existing legacy resources keep their original location until individually migrated. Both readers reject
duplicate ownership across namespaces. `gh_snapshot.py` discovers both namespaces but never grants ownership.

Before migration, make sure that the selected remote supports the destination ref namespace. Make sure that the server prevents creation of new legacy claim branches. Disposable-remote tests cover the helper's behavior.

## Upgrade before cutover

1. Deliver the compatible helper, snapshot and packaging changes through the repository's normal HITL
   merge boundary. Refresh the accepted source in every active owner. Rebuild installed packages explicitly.
   Do not edit another owner's worktree or install/update their client silently.
2. Coordinate with reachable owners before installing the fence. Updated clients can continue renewing
   active legacy claims. Older clients can renew or release an existing ref. After the restriction takes effect, the server rejects a new legacy ref. That fail-closed behavior is intentional, not a reason to bypass it.
3. Keep active claims in place, even when expired. Migrating storage never releases or takes over ownership.
   Later reruns can move those resources after their normal owner release. Preserve worktrees, source
   evidence and all non-claim branches throughout.

## Plan, fence, apply

Use the helper path in the accepted worktree or bundle. Replace the explicit repository, private local plan
path and numeric ruleset ID below with verified values. Never commit private plan paths or raw inventories.

Set `UMPIRE_SKILL_ROOT` to the absolute installed skill directory before you run the examples.

```sh
python3 "${UMPIRE_SKILL_ROOT:?}/scripts/migrate_claims.py" plan \
  --remote origin --repo OWNER/REPOSITORY
```

Planning is read-only toward GitHub. Save its JSON output to an explicit local file using the calling host's
normal output capture. Review the `moves` resource/SHA pairs, `activeLegacyClaims`, remaining batch count
and `storageHead`. Each batch is capped at 256 released refs. Malformed/ambiguous claims fail the whole plan.
Plans are expectations, not locks or permission to operate another run.

The plan's `requiredGuard` is the exact standalone GitHub repository ruleset required for cutover:
active branch target. Only `refs/heads/umpire/claims/*`. No exclusions or bypass actors.

A single `creation`
restriction. Under the migration authorization, create it through the repository's normal administrative
interface and read back its numeric ID. Do not alter existing main/live protection or add a bypass. Creation-only leaves existing active refs renewable/releasable and permits the migration's source deletions.

```sh
python3 "${UMPIRE_SKILL_ROOT:?}/scripts/migrate_claims.py" apply \
  --remote origin --plan /absolute/private/claim-migration.json --ruleset-id 123
```

The apply command checks that fetch and push use the same endpoint for the live GitHub repository. It checks the exact creation restriction twice. It checks each planned released head and the expected marker state again. The command creates local recovery refs for each commit under `refs/umpire-migration-backup/`. It sends one atomic push.

Each destination ref must be absent. Each legacy source must match its planned revision. On the first push, the marker must be absent. A concurrent reacquisition rejects the entire transaction. There is no separate-copy/delete
fallback and no mutation retry. The server must support atomic pushes.

Readback requires the marker and every moved resource at its exact original head, with legacy sources absent.
An intervening operation after a successful push can make readback uncertain. Inspect current refs/history
before you prepare a fresh plan. Never blindly replay a timed-out batch. A fresh plan after a completed cutover
is a no-op until another released legacy claim becomes eligible.

## Preserve the fence and history

Do not remove the creation fence, delete the marker, prune notes refs or restore legacy refs as a rollback. Old clients must never regain permission to create a parallel lock.

If migration fails, stop. Compare the live refs with the plan. Update the affected owner. Examine the state before you continue. Recovery refs are
additional local pointers. Destination refs preserve the full authoritative remote histories.

Examine the final branch count separately from claim counts, and confirm active owner/token/ref continuity.
Record migrated/skipped counts, source revision, marker head, ruleset ID, actual results and unresolved client
upgrades. Keep live ownership in GitHub rather than copying a second status ledger into documentation.
