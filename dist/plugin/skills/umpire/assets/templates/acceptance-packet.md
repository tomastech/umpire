# Accepted integration / parent packet

Send one concise packet when the operator is ready for the lead's decision. Refresh changed fields rather than resending unchanged logs.

| Field                 | Evidence                                                                                                                                                                                                          |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Operation / authority | Name the operation, its scope and the allowed method. Cite the user authorization for a protected parent merge.                                                                                                   |
| Exact target          | Record the repository, pull request URL and number, current base branch and revision, head revision and accepted tree.                                                                                            |
| Delivery route        | For direct delivery, identify the single PR to main. For stacked delivery, list the remote stack, its members and their order. For a single child, verify `stack: null`. Keep the parent outside the child stack. |
| Acceptance            | Record each criterion's result, acceptance owner and revision. Identify any work still waiting for delivery on main.                                                                                              |
| Check freshness       | Per criterion: last result, observed head and environment, what changed since the check, and the next required action. In a typed run, use the freshness summary from `umpire_inspect`.                           |
| Checks / reuse        | Confirm one rendered Verification section at the current head and base. Check local and CI outcomes. For reused evidence, verify the original revision, inputs and tree. Run every required check.                |
| Code review           | Reviewer, reviewed base and head, verdict, findings and fix/recheck evidence                                                                                                                                      |
| Feedback / rules      | Current draft and mergeability, required approvals, paginated reviews/comments/threads, branch rules and queue/auto-merge state                                                                                   |
| Visual evidence       | Check each [required size](../../references/screenshots.md#choose-screenshot-sizes), state, theme and uploaded image against the inspected capture. Record exceptions and missing evidence.                       |
| Ownership             | Make sure that the current owner's claims have not expired. Acquire short mutation claims immediately before the operation.                                                                                       |
| Lead decision         | Exact approved head/base/tree/method, or concrete blocker. A new relevant revision invalidates it                                                                                                                 |
| Completion            | Remote operation/readback, merge revision, fetched-main/tree proof, tracked issue/project reconciliation and all-claim release                                                                                    |

Save the accepted repository, PR, head, base and tree as the [proof input](../../references/reconciliation.md#prove-the-parent-reached-main) in this packet. Use the same input through preflight and readback.

Keep local routing/path/token details in the handoff ledger. No packet field substitutes for the linked acceptance/coordination requirements or permits missing HITL evidence. After an uncertain mutation, read back that operation before you retry.
