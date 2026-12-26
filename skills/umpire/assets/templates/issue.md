# Issue contract

Adapt this body to the repository's title and issue templates. Remove these instructions. Complete every required field. Write "none" for a verified absence and "pending" for an unresolved dependency or decision. Set labels, milestone, parent, sub-issues, dependencies and project membership through `gh`, then read them back. Keep stable acceptance IDs when editing.

## Goal

State one observable deliverable or answerable research question and the user/problem it serves. Choose implementation, bug, research or umbrella. Umbrellas map verifiable children and do not enter the implementation queue.

## Context and scope

Give the canonical project and milestone URLs, milestone exit IDs and parent issue. Explain any missing parent. For each governing product, design or source reference, give its link and version or commit. For unversioned references, give the retrieval date. List included work, exclusions, public contracts, owning project and constraints. For a bug, add the trigger, expected and actual behavior and reproduction.

## Dependencies and decisions

Link blocking issues and native blocked-by relationships. State the unblock evidence and owner. For same-delivery dependencies, record the parent delivery branch or pull request and prerequisite integration evidence before you start. Name unresolved decisions affecting outcome, scope, ownership, approval, data exposure or verification. Give each decision an owner and list required HITL or external evidence. Never mark a decision resolved by assumption.

## Acceptance criteria

| ID   | Milestone exit | Observable outcome and conditions                                                                      | Verification / expected result                                   | Authority                                                          |
| ---- | -------------- | ------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------- | ------------------------------------------------------------------ |
| AC-1 | M-1            | Concrete behavior or research answer                                                                   | Reproducible check and pass threshold                            | Agent or designated acceptance owner for HITL or external evidence |
| AC-2 | M-1            | Affected failure, interruption, privacy, lifecycle or accessibility boundary and its triggering action | Negative case, expected protected state and recovery observation | Name the authority                                                 |

Explain any inapplicable boundary instead of retaining a meaningless criterion. Activities such as "implement", "test", or "write docs" alone are not acceptance results. Umbrella criteria map to child issues and aggregate evidence. Splitting tasks must not lose an exit condition.

## Validation plan

List required repository commands, regression scenarios, environments/fixtures and comparison conditions. Distinguish correctness, visual checks, timings and presented-motion evidence. Required manual evidence needs an owner and collection method. Specify the research-only completion authority if no committed artifact is expected. Failed/skipped required checks block acceptance.

## Acceptance evidence

| Criterion ID | Result (Pending/Pass/Fail/Blocked) | Actual command/inspection result and evidence URL | Source/head/merge revision and conditions | Accepted by                  |
| ------------ | ---------------------------------- | ------------------------------------------------- | ----------------------------------------- | ---------------------------- |
| AC-1         | Pending                            | No evidence yet                                   | Record at verification                    | Match the required authority |

Link the current run checkpoint, child pull request(s) and permitted delivery-parent merge. Child integration keeps this issue open and in review. Done requires accepted evidence and verified main delivery, except explicitly accepted research-only work with no committed artifact. Agent parent merging requires explicit current user authority under the protected-main gate. Preserve limitations and actual failures and skipped checks.
