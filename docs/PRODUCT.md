# Umpire product direction

**Software factory**

Umpire is a software factory for starting new digital products and maintaining existing ones. Follow a consistent product development lifecycle from intake through delivery, with built-in practices for planning, verification, and review.

Each repository supplies its tracker, review policy and verification commands. Each change has its own acceptance criteria. A team can use Umpire to plan a sprint, verify a single change, or carry a GitHub issue through a pull request and check what reached main. [Interactive Umpire guide](lifecycle/index.html)

## Plan the work

Tasks and milestones live in a local project tracker shared by linked worktrees. The dashboard opens the selected project or milestone. It shows progress, assignees, due dates and four lanes for scanning work. Ready also holds backlog and blocked tasks. Blocked tasks carry a Blocker label, and the drawer shows the saved stage. Done and Archive show closed tasks. On a writable board, drag a task between lanes to change its stage. Use the task drawer to change its status, assignee or due date when the action is available. These changes persist locally. Sync starts Off. Choose a GitHub repository or Jira project in Sync settings. Manual sync publishes the record you select. Automatic sync can publish eligible records as you create or edit them. Use `--local-only` when drafting a record for separate publication. [Dashboard guide](../skills/umpire/references/dashboard.md) · [Tracking and sync](../skills/umpire/references/tracking.md)

## Verify and deliver

A request to review a change can finish with findings against its base revision. A request to deliver work uses the project’s enabled GitHub workflows. Intake checks for duplicates and clarifies the outcome, dependencies and acceptance criteria. Delivery reserves the issue and affected areas, implements in an isolated checkout and verifies the behavior at a specific revision. An independent change can use one pull request. Ordered changes can use a stack. The designated reviewer accepts the evidence. Merging to main requires authorization, and completion includes checking the accepted change on main. [Delivery lifecycle](README.md) · [Acceptance gates](../skills/umpire/references/acceptance-gates.md)

For a browser-facing criterion, the delivery plan routes verification to [Umpire Verify](../skills/verify/SKILL.md). Run the user journey with the project’s selected browser runner, such as Playwright or Cypress. Screenshots and traces help explain the result. The reviewer receives the observation at the tested revision and any decisions that still need human judgment.

## Follow a run

In a coding host, Umpire can show an inline card after confirming task creation or completion, or after opening a GitHub pull request. The card carries the title, written state and available links. The PR button opens the pull request in the native Codex Code Review workspace when available, with GitHub as a fallback.

The delivery inspector shows what blocks the next step and who can accept it. It reads a selected run’s journal for criteria, assignments, dependencies, claim expiry and interrupted operations. Refresh keeps the selection and shows whether observations apply to the frozen revision. Private paths and tokens stay out of the view. [Delivery inspector](inspector.md)

## Where Umpire runs

Codex and Claude Code run the local plugin. Each project chooses its setup and enables the workflows it needs. In ChatGPT or Claude chat, an optional read-only dashboard connection serves one owner-selected project. Use the local dashboard to claim or edit tasks. Hosted ChatGPT can also connect to a separate readiness service for a selected checkout or a saved report. [Installation and host setup](../INSTALL.md)

## What counts as verified

Check user-visible behavior in the intended host and at the revision under review. The board and inline cards must remain usable at narrow widths, by keyboard, and in light and dark appearances. Verify provider writes against the intended destination. Criteria requiring physical observation or human-in-the-loop acceptance need the designated person’s evidence. [Verification guide](development.md#verification) · [Interface design](DESIGN.md)
