# Umpire product direction

Umpire turns feature requests and bug reports into tested changes. The team decides what Umpire can do autonomously and when it must ask for approval in chat. For web changes, a [guided review](../skills/verify/SKILL.md#run-guided-verification) lets reviewers try the change and flag problems before they approve it.

Use the project profile to route each request to planning, intake, verification, review or delivery. Stop at the requested outcome. Check authority before writing to a provider.

Each repository supplies its tracker, review policy and verification commands. Each change has its own acceptance criteria. A team can plan a sprint, verify a single change or take a GitHub issue through a pull request and check what reached main. [Interactive Umpire guide](lifecycle/index.html)

## Plan the work

Tasks and milestones live in a local project tracker shared by linked worktrees. Open the dashboard for the selected project or milestone to see progress, assignees and due dates.

- **Board** groups work into Ready, In progress, Needs Review and Done. Ready includes backlog and blocked tasks. Blocked tasks carry a **Blocker** label. Open the drawer to see the saved stage.
- **Done** contains closed records matching the board filters, including the week when **Show on board** is checked. **Archive** shows matching closed records across all weeks.
- On a writable board, drag a movable task between lanes or use the enabled **Stage** field in its drawer. Use **Due date** when editable. Choose **Claim task** or **Unassign task** when the drawer offers that action.

Changes persist locally. Sync starts **Off**. Choose a GitHub repository or Jira project in **Sync settings**. With **Manual**, select the record to publish. With **Automatic**, treat each eligible, unheld save as a publication attempt. Verify the provider's record before reporting success. Create a draft with `--local-only` to hold it for separate publication. [Dashboard guide](../skills/umpire/references/dashboard.md) · [Tracking and sync](../skills/umpire/references/tracking.md)

## Verify and deliver

For a review request, return findings in chat against the actual base revision. Submit provider feedback or implement fixes only when requested.

For tracked delivery, use the project's enabled GitHub workflows. Intake checks for duplicates and clarifies the outcome, dependencies and acceptance criteria. Delivery reserves the issue and affected areas, implements in an isolated checkout and verifies behavior at a specific revision.

Use a direct pull request for one independently mergeable change. For ordered changes requiring separate reviews, follow the project's stack procedure and verify the aggregate before handoff. The designated reviewer accepts the evidence. Merging to main requires authorization. Completion includes confirming the accepted change on main. [Delivery lifecycle](README.md) · [Acceptance gates](../skills/umpire/references/acceptance-gates.md)

For a browser-facing criterion, route verification to [Umpire Verify](../skills/verify/SKILL.md). Run the user journey with the project's selected browser runner, such as Playwright or Cypress. Give the reviewer the observation, tested revision and decisions that require human judgment. Include screenshots and traces when they demonstrate the result and are safe to share.

## Follow a run

In the requesting chat, show the verified task or pull request once per qualifying event. These include task creation or completion, confirmed PR creation and changes to the next PR action. Use the tracking procedure's sync rules. For a PR stack, show layers from the base upward, then the parent. Send batches of up to 20 verified records. If cards are unavailable, give the verified links or each local record's identity and state.

The inline card shows a title and written state. When a PR URL exists, use **Review changes** for open or draft PRs and **View PR** for closed or merged PRs. Omit the link without a URL.

For an unmodified **Review changes** click in a connected desktop ChatGPT host with link support, request native Codex Code Review first. If the native request fails, try the exact GitHub URL once. All other paths use the web link.

The delivery inspector shows what blocks the next step and who can accept the evidence. It reads a selected run's journal for criteria, assignments, dependencies, claim expiry and interrupted operations. **Refresh view** preserves the selection and shows whether observations apply to the frozen revision. Private paths and tokens stay out of the view. [Delivery inspector](inspector.md)

## Where Umpire runs

Codex and Claude Code run the native plugin. Other coding hosts can load the shared Agent Skills and connect to the local MCP server. Unsloth Studio connects after the operator imports its configuration. The CLI and standalone browser dashboard also work without a plugin. Each project chooses its tracker, review policy and enabled workflows. [Host compatibility](../INSTALL.md#portable-skills-and-mcp)

In ChatGPT or Claude chat, an optional read-only dashboard connection serves one owner-selected project. Use the local dashboard to claim or edit tasks. Hosted ChatGPT can also connect to a separate readiness service for a selected checkout or saved report. [Installation and host setup](../INSTALL.md)

## What counts as verified

Check user-visible behavior in the intended host at the revision under review. At 320×800 CSS pixels, reach all four lanes within the board scroller. Use the keyboard to reach every board and inline card action. Check both light and dark appearances for page overflow, clipping and lost focus.

Read back provider writes at the intended destination. Criteria requiring physical observation or human-in-the-loop acceptance need the designated person's evidence. [Verification guide](development.md#verification) · [Interface design](DESIGN.md)
