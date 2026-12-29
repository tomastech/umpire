---

name: review
description: Review a teammate's task, feature or PR, rerun requested checks and affected browser journeys, and guide live sign-off, or review a delivery change against its acceptance criteria and revision-specific evidence. Use for Umpire widget spacing, pilot events, productivity claims and benchmark comparisons.
---

# Umpire Review

For a review question, read the matching section before answering. Use the same rule when checking a change.

Open the private review in the requesting chat’s integrated browser by default. Keep the reviewer in the same tab. Use a separate local browser only on request or if the integrated browser is unavailable or lacks a required feature. Explain the limitation first.

For a signed-in journey, [verify the role and environment](../verify/references/authentication.md) with the reviewer's own test account. Never reuse the author's session. Leave production sign-in and each production change to the operator.

| Review topic                                                       | Required reference                                                                          |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------- |
| Inline cards, planning, workload periods or section gaps in Umpire | [Umpire widget spacing](../umpire/references/dashboard.md#umpire-widget-spacing)            |
| Bot comments, human reviews, check failures or prompt retries      | [Count pilot events](../umpire/references/team-pilot.md#count-pilot-events)                 |
| Productivity gains, matched tasks or comparative claims            | [Review productivity claims](../umpire/references/team-pilot.md#review-productivity-claims) |
| Fixture trials, p95 or release comparison design                   | [Compare Umpire benchmarks](../umpire/references/team-pilot.md#compare-umpire-benchmarks)   |

For a rules lookup, answer from that section and stop. For a change review, continue below.

For direct GitHub investigations, [use GitHub CLI first](../umpire/SKILL.md#choose-github-tools), including when checking PR feedback and review status.

For a standalone review, run the [first-use check](../umpire/references/project-profile.md#first-use-check). For `needs-setup`, run [`$umpire setup`](../umpire/references/setup.md). For `needs-profile`, restore the profile with saved settings. Respect the activation and access results before reviewing. [Find prior work](../umpire/references/tracking.md#find-prior-work) once the project and review target are known.

When the user names a teammate’s task, feature or PR, use [guided teammate review](../umpire/references/code-review.md#guide-a-teammate-review). If the requested review mode is unclear, ask whether the user wants live sign-off. For another standalone review, follow [Umpire code and feature review](../umpire/references/code-review.md) and return the findings in chat. At an integration or handoff gate, return Pass, Changes requested or Blocked to the current verification step. Record the base, head, criterion, verdict and evidence in the existing acceptance packet. Keep the verdict separate from required human approvals.
