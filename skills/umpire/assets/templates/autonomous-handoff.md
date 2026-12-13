# Local autonomous handoff

Use once at a real ownership transfer. This is local session state, not a replacement for the public checkpoint or live GitHub status. Do not publish local paths, private routes or token ledgers.

| Field                   | Value to record                                                                                                                                                   |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Phase / terminal event  | Record the frozen revision, the verification to run, the expected handoff and who will release the claim.                                                         |
| Authority               | Current user instruction, repository/project/scope, editing-worker/main-merge permissions, HITL gates and exclusions                                              |
| Sender and receiver     | Record each run UUID and assigned role. Make sure that the receiver is ready.                                                                                     |
| Workspace               | Verified local worktree, remote identity, delivery/child branches, fetched main SHA                                                                               |
| Freeze                  | HEAD, tree, clean state, relevant source, configuration and dependency hashes                                                                                     |
| Ownership               | List the resources, released tokens and confirmed remote state. Before the receiver writes, it must acquire claims under its own UUID.                            |
| Public checkpoint       | Existing comment URL and current evidence revision                                                                                                                |
| Allowed receiver writes | Identify the permitted changes to verification tools, reports, guides, pull requests and tracking. List application fixes only if the assignment authorizes them. |
| Acceptance              | Each criterion and its result: Pass, Fail or Pending, original revision, command/artifact, HITL authority where required                                          |
| Reuse                   | Identify the inputs and tree that match, the evidence that still applies and the checks that remain.                                                              |
| Remaining work          | Ordered batch, required browser states/baseline location, expected outputs and stop conditions                                                                    |

Sender stops writes and proves release. Receiver acknowledges the packet, verifies clean freeze/remote state and acquires claims. Acknowledgement is not ownership. On mismatch, prepare read-only and resolve the discrepancy. Never steal an expired or uncertain claim.
