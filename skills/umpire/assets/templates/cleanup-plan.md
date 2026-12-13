# Local cleanup plan

Use only when cleanup is explicitly requested for a named completed delivery batch. Keep paths, process identities and evidence inventories local. Planning does not authorize removal or termination.

| Field               | Record                                                                                                                                                    |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Authority and scope | Quote the current cleanup instruction. Identify the delivery run, its parent, permitted resources, exclusions and stop condition.                         |
| Delivered proof     | Examine the parent's MERGED state, its merge commit on fetched main and the accepted tree. Record unresolved criteria.                                    |
| Ownership           | Examine current claims and peer activity. Block cleanup if another owner has an expired or uncertain claim.                                               |
| Candidate worktree  | Canonical path, repository/common-dir identity, branch, exact HEAD, locked/prunable state and last inspection                                             |
| Candidate branch    | Exact ref/tip, current/protected/foreign-use exclusions, all worktree usages and remote history                                                           |
| Working content     | Staged/unstaged/untracked status **and** ignored evidence, recordings, caches or other retained artifacts                                                 |
| Preservation        | Safe evidence copied/exported outside the candidate and verified. No private content committed or uploaded                                                |
| Owned processes     | Identify each process, its owner, the evidence of who started it and how to stop it. Exclude unrelated processes and processes with unknown owners.       |
| Stack catalog       | Exact completed records and tool-supported cleanup behavior. Never modify another run's stack                                                             |
| Decision            | Candidate / Blocked / Excluded, with evidence and concrete reason. No unsupported "safe" assertion                                                        |
| Fresh action gate   | Re-read exact tip/path/status/ignored evidence/ownership immediately before any authorized action                                                         |
| Readback            | List remaining worktrees, refs, catalog entries and processes. Make sure that the retained evidence is intact. Record failures and where cleanup stopped. |

Keep a candidate table with one row per resource. Missing or changed evidence invalidates that row. Do not batch-delete by branch prefix, age or a stale inventory. Squash/rebase rewrites require merge/content proof rather than original-tip ancestry alone. Clean tracked status does not cover ignored material. Do not use force removal/deletion to bypass blockers or automate daemon discovery/termination from a broad process-name match.

If a cleanup command times out or is interrupted, inspect actual state before you retry. A repeated invocation in an old transcript is not evidence that retrying was necessary or safe. Preserve claim history and public pull request and stack history. Stop at the requested scope/limit and record anything retained.
