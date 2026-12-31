# Claim storage migration

New claims use non-branch refs. An authorized acquisition or applying approved GitHub workflows with
GitHub tracking checks storage automatically. Setup previews, status, list and snapshots stay read-only.
The [coordination contract](coordination.md) governs authorization, active ownership and recovery.

## Storage and compatibility

Legacy refs are `refs/heads/umpire/claims/<resource>`. The destination is
`refs/notes/umpire/claims/<resource>`. These refs point to ordinary Git commits with the complete
history and original SHA token. They only contain public-safe metadata. Fresh clones discover them through the
helper. Normal branch fetches and branch-list pages do not include them.

The immutable `refs/notes/umpire/storage` marker records the chosen namespaces, repository and creation-fence
ruleset ID. If the marker is missing, Umpire verifies the repository and creation rule before installing
the marker and moving released claims in atomic batches. Both readers reject
duplicate ownership across namespaces. `gh_snapshot.mjs` discovers both namespaces but never grants ownership.

Before cutover, record provider evidence for the selected remote’s destination namespace and atomic push support. Hold migration if either is unverified.
Umpire reuses the dedicated creation rule or adds it with repository administrator access. It never changes existing protections. A missing permission, unsupported ref namespace or uncertain guard
blocks acquisition. Resolve the reported condition and repeat the approved workflow setup or
acquisition. Never create a legacy branch as a fallback.

GitHub's **Get a repository ruleset** API shows `bypass_actors` only to ruleset writers. If GitHub omits this field, Umpire cannot confirm the rule, even when a storage marker exists. Acquisition and migration require a GitHub identity with write access to the ruleset. An owner can still renew or release an existing claim. A release can leave cleanup pending until a ruleset writer checks storage again.

## Released claim retention

After a successful single or batch acquisition on a migrated repository, Umpire checks up to 100 other claim refs. Larger inventories are sampled on each acquisition. A ref becomes eligible for deletion **7 days after its latest release**. Idle repositories keep their refs until work resumes. Status, list, setup, renewal and release do not run this cleanup.

Set `UMPIRE_CLAIM_RETENTION_DAYS` in the environment that runs Umpire. Use whole days from 1 to 9999, or `0` to disable cleanup. Invalid values skip cleanup. Set the same value on all clients and runners sharing a remote. A client with a shorter period can remove a released ref sooner.

Cleanup only targets released refs under `refs/notes/umpire/claims/`. It skips active claims even after expiry. Each deletion requires the exact inspected commit in one atomic Git push. If another run reacquires a claim or the server refuses the batch, Umpire leaves the acquisition in place and defers cleanup. Never force a deletion.

Deleting a ref removes its claim history from discovery. If you need longer handoffs, increase retention before releasing. If a saved release receipt no longer verifies, check the live resources and arrange a new reservation. Never treat a missing ref as proof of ownership.

## Upgrade before cutover

List the UUID and owner of each unreleased legacy claim, including expired leases. Record contact or failed contact for each owner. Upgrade older clients before acquiring new resources. They can still renew or release their existing
refs. The server rejects creation of new legacy refs. Umpire leaves active claims in place even when
expired. Only the owner can release them through the normal workflow. An updated helper migrates
released refs after confirming release. If cleanup is pending, the next acquisition or applied GitHub
workflow setup checks again. Never replay a confirmed release to retry migration.

## Plan, fence, apply

For manual recovery, use the helper path in the accepted worktree or bundle. Replace the explicit repository, private local plan
path and numeric ruleset ID below with verified values. Never commit private plan paths or raw inventories.

Set `UMPIRE_SKILL_ROOT` to the [verified resource root](project-profile.md#first-use-check) before running the examples.

```sh
bun --no-env-file "${UMPIRE_SKILL_ROOT:?}/scripts/migrate_claims.mjs" plan \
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
bun --no-env-file "${UMPIRE_SKILL_ROOT:?}/scripts/migrate_claims.mjs" apply \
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

If migration fails, stop. Compare the marker, legacy refs, destination heads and histories with the saved plan. Notify affected owners and resolve discrepancies before planning another batch. Recovery refs are
additional local pointers. Destination refs preserve the full authoritative remote histories.

Examine the final branch count separately from claim counts, and confirm active owner/token/ref continuity.
Record migrated/skipped counts, source revision, marker head, ruleset ID, actual results and unresolved client
upgrades. Keep live ownership in GitHub rather than copying a second status ledger into documentation.
