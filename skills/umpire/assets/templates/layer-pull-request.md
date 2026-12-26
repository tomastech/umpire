# Child pull request body

Follow the [pull request guide](../../references/pull-requests.md). Use the repository template. Remove its instructions and unused sections.

Prepare the repository-conforming title and this body before opening the draft. Record its actual head and base, issue labels and milestone, and selected project membership. When linking to the source issue, use Refs in the child pull request and its commits. Reserve closing keywords for the parent to main.

## Summary

Describe the problem and resulting behavior. Refs #issue. Link the project or milestone. Name the criterion IDs this layer changes, its prerequisite layers and behavior left to later layers.

## Stack and integration scope

Identify the delivery branch. Keep run and worktree identifiers in the coordination checkpoint and local paths in private evidence. Link the pull requests for the lower and upper layers. Link the parent pull request or name the planned branch if the parent does not yet exist. For a remote GitHub Stack record its URL, numeric stack number, node ID and verified members.

For one unstacked child record its pull request identity and verified `stack: null`, not a nonexistent stack ID. Record current head and base SHAs, the applicable integration path, and any accepted published lower-layer dependency evidence. Child integration targets the delivery trunk only. Any parent merge is a separate HITL merge handoff or explicitly authorized protected-main gate. This child uses Refs, not closing keywords.

## Acceptance evidence

| Issue / criterion | Actual result                  | Evidence / command / conditions | Verified head SHA / authority        |
| ----------------- | ------------------------------ | ------------------------------- | ------------------------------------ |
| #issue / AC-1     | Pending, Pass, Fail or Blocked | Link concrete result            | Exact revision and required acceptor |

[Render one Verification section](../../references/pull-requests.md#record-and-publish-verification) for the layer's head and actual base before opening the draft. Include required checks and regression scenarios with outcomes or reasons for gaps. Refresh it with CI results. Record cumulative stack-tip validation, required reviews and resolved feedback before child integration. Keep the child in draft through implementation and pre-review checks. Mark it ready for human review or checks triggered by ready status. Missing required evidence blocks integration.

## Visual changes

Use the [screenshot matrix and comparison table](../../references/screenshots.md). Show the frozen PR base and reviewed head for a changed screen or the head for a new screen. If the base advances, reopen the comparison and capture the new pair. Label each row with location, state, theme and dimensions. Open each published image. Match its contents and dimensions to the inspected capture, row, state and revision. Record layout, theme and motion checks, exceptions and missing evidence. Link design updates. Remove this section only if the layer has no visible changes.

## Limitations and handoff

List known limitations and outstanding HITL or external approvals. After integration, link remote merge/delivery SHA and resulting-head validation. Issue remains open and in review until accepted permitted parent delivery to main is verified.
