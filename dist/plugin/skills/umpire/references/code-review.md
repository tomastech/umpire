# Umpire code and feature review

Run after focused verification and before child integration. Review the aggregate change against its actual base before parent handoff. A standalone review uses the available diff and returns feedback in chat. A teammate review can also prepare the reviewer’s live sign-off.

For front-end changes, [audit the interface](interface-review.md#audit-the-implementation). Compare new controls and styles with the project guide and existing implementations. Check the reason for each new pattern and the evidence for affected themes.

Apply [security review](security-review.md) to the changed code and affected entry points. Use its safe verification limits and record the security evidence with the verdict.

For access, migration, shared-contract or cross-component changes, use [independent review](daily-workflows.md#assign-and-collect). Apply the same procedure to every change when the shared review policy is `independent`. Check project-specific review triggers.

For a standalone review that requires independence, give a bounded reviewer the criteria, diff and artifacts. Report the reviewer's findings and verdict directly. If a separate reviewer is unavailable, keep the criterion pending.

For a typed delivery run, include a required review criterion when freezing the layer or aggregate. Record the verdict through the existing [runtime evidence contract](plugin.md#contracts-and-agent-roles). Append the observation with the current generation with `umpire_open_run`, preserving earlier evidence. Map changes requested to fail and blocked to pending.

1. Identify the base, head, affected component, acceptance IDs and intended user action. For a local uncommitted change, include staged and unstaged changes and relevant new files. Identify the reviewed snapshot in the result. If the intended scope is ambiguous, resolve it before issuing a verdict.
2. Read applicable repository instructions, rule configuration and required reviewer policy. Follow the project's actual rule precedence. Inspect the diff, changed entry points and affected callers. Trace at least the intended behavior and a meaningful failure boundary through the implementation. For a documentation deliverable, check material claims, examples and links against the current source. Follow project-specific authoring and publication rules recorded in the project profile.
3. Use [the check selection order](choose-check.md) for each criterion. Compare each material claim with an observable result at this revision. Inspect test assertions, fixtures and any recipe receipts. For [web E2E](../../verify/SKILL.md#collect-visual-evidence-and-hand-off), check which journeys actually ran, any failed or retried tests, and whether the captured states support the visual claim. See whether the evidence would distinguish a broken implementation. For an aggregate review also inspect interactions between children. Identify regressions, missing acceptance evidence and unverified assumptions. A test run alone cannot complete this review.
4. Before a defect blocks delivery, show how a supported entry point reaches it. Cite the caller and the guard or check that reproduces the failure. For example, a component throws for an empty list. If its caller handles every empty list before mounting the component, the throw alone does not establish a defect.

   Report findings in order of impact. Give the file and line, triggering condition, effect on the user, criterion and check to repeat after the fix. If evidence is missing, name the criterion, the observation you need and the next check.

   Record **pass**, **changes requested** or **blocked** with the base and head you reviewed. For a pass, state what you inspected and any limits. For a blocked review, identify the outstanding evidence. Record required HITL approvals separately.
5. During delivery, return material defects to the owning layer. Rerun affected checks and review the updated diff before progression. A changed base, head or criterion reopens the affected review. Use the existing [acceptance packet](../assets/templates/acceptance-packet.md) to carry the verdict. The lead can do the review locally unless the project requires a separate reviewer. Describe who reviewed the change.

## Guide a teammate review

**“Review Morgan’s checkout PR and walk me through signing it off.”** Resolve a named PR through [target discovery](github-discovery.md#inspect-a-named-target). For a task or feature, follow its linked change or select the intended diff with the user. Work against the actual base and head in an isolated checkout or a verified preview of that revision. Keep the author’s branch and the reviewer’s working changes intact.

1. Apply the review steps above. For each check the author claims, identify its command or CI job, revision, result and covered criterion. Flag stale, missing or unrelated evidence. Inspect code, functional behavior, visuals, accessibility and additional checks required by this project as applicable.
2. Rerun the affected native [E2E journeys](../../verify/SKILL.md) for a browser change and any specific checks the reviewer requests. Record the command, fixture, revision and actual result alongside the author’s evidence. If a required check cannot run, state the reason and keep that criterion pending.
3. Give the reviewer a reachable preview or exact launch command, starting route, test account role and fixture. Walk through the smallest sequence that exercises the changed behavior and a meaningful failure case. For each step say what to do and what to look for. Ask what they observed. For example, open the filtered list, reload, then confirm the same filter and rows remain. When a step fails, capture the actual result and return to that step when the author updates the change.
4. Draft feedback the reviewer can send. Include actionable findings with file and line, a suggested change, verification results, and any outstanding observations. Record the designated reviewer’s explicit decision and reviewed head separately from automated results. A missing response leaves live sign-off pending. If the head advances, refresh the diff and repeat affected checks and live steps.
5. Leave the draft in chat unless the user explicitly requests submission. Before posting a comment, suggestion, approval or request for changes, confirm the target still has the reviewed head and use the reviewer’s stated decision and permitted provider action. Report the submitted review link or any provider restriction.
