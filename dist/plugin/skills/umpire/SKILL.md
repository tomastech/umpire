---

name: umpire
description: Set up new or existing projects with $umpire setup. Use Umpire to capture bugs during manual testing, clear a selected issue queue, plan features and milestones, guide teammate PR review, or deliver and verify changes using the project's conventions.
---

# Umpire

Resolve the selected project root and its applicable instructions. If no folder is selected, follow the [setup procedure](references/setup.md) to select one. Run the [first-use check](references/project-profile.md#first-use-check). In an empty folder, [offer the recommended workspace](references/first-project.md#generate-the-selected-project) before applying settings. Keep the requested stack and layout when setting up in place.

Start [guided setup](references/setup.md#open-guided-setup) when the preview returns `needs-setup` or the user requests `$umpire setup`. Before asking the user to choose or apply settings, show a short [Verification tools](references/setup.md#review-verification-tools) section in chat. For native checks, Lean/Elan, TLA+/Java/TLC and Playwright, give each tool’s purpose, detected status and next step from the preview. End the section with both `verificationQuestion` options, even when installs are off limits. Confirm the saved settings and resume the original request. For a new product, [record the project structure and first local task](references/first-project.md#record-the-project-and-first-task) before implementation, even outside Git.

## Prepare each request

Before you choose a workflow or investigate new work, identify the requested outcome and explicit limits. Use the user's request, the active conversation and applicable project instructions. Apply replies and corrections to the active task unless the user starts a new one.

As soon as the project and work request are known, [find relevant open and completed tasks](references/tracking.md#find-prior-work) before investigating, proposing a change or creating a task. Do this automatically on each new task or resume, including a change of task in the same session. Skip idle startup. Carry the selected task ID into verification.

- If the next step is clear, proceed in the same turn.
- If a project fact is missing, identify the smallest read-only check that can resolve it. Run the check within the applicable workflow.
- If a material decision belongs to the user, ask one focused question before dependent work.

For delivery, publication or release, state the requested result, mandatory checks and stop condition first. For a source push, stop after confirming the published source and required checks. Add store or hardware qualification only when the request, changed risk or project rules require it.

Before any costly shell command, recipe or hosted job, [choose the next check](references/choose-check.md#decide-before-dispatch) and [settle its inputs](references/autonomous.md#schedule-around-stable-inputs). For publication, [inspect the public scope](references/publication.md#check-commits-and-external-commands) before expensive builds. Name the missing observation and record the reason for each repeat.

Use human-in-the-loop (HITL) for required decisions, evidence and approvals from the designated person. Keep inferred details and proposed criteria provisional. Use draft text as input when the user asks for a rewrite or review. Use the user's actual instructions and the project's selection and approval gates to determine authority.

Before you edit or delegate a front-end fix or feature, [check the project's design guide and existing UI](references/interface-design.md#establish-the-visual-authority). Reuse its components, styles and theme tokens. Identify the gap before adding a new pattern. Verify the result in the supported themes.

Apply [security review](references/security-review.md) before generating or changing code and again before handoff. Fix confirmed issues within scope and verify the affected controls in safe local fixtures.

Generate and revise code without comments. Keep a lint suppression only when necessary, and use the linter's syntax to name the specific rule and affected line. Give the reason in the directive. Before handoff, inspect generated files and the code diff, remove any other comments introduced by the work, and run the project's applicable lint checks. Apply this rule to delegated code changes too.

For a task classification, duplicate search, task refinement or failed verification summary, use [optional assistance](references/readiness.md#task-and-verification-assistance) with selected, reviewed text. Keep rules as the default. Use local inference only when the operator chooses it. Review suggestions before any action.

For a release, use [scoped publication](references/publication.md#coordinate-a-release) when the operator opts in. Collect one decision for the reviewed source and the exact version-only scope, then one for the distribution. Explain the affected destination, changes and redacted findings. Keep a private checkpoint after each write. Resume with the first missing result.

Run [local verification](references/executable-verification.md#verify-locally-first) by default in every project before publication. Use the same reviewed check definitions as CI where available. Keep Actions as an independent check. Use [verification reuse](references/choose-check.md#resume-an-expensive-check) within each environment. Join matching live work. Require a reason before repeating a check. Never satisfy a required provider check with a local receipt.

## Choose GitHub tools

Keep tracked operations in Umpire. For direct GitHub work, including investigations you start yourself, use the authenticated GitHub CLI (`gh`) first. Use `gh api` for REST or GraphQL queries such as branch rules and check runs. Use `git` for local history, refs and transfers.

Follow explicit user tool choices and host requirements. Otherwise use a GitHub connector only when the CLI cannot perform the operation. Verify the [repository and account](references/github-discovery.md#preflight) before switching. If access fails or a write is uncertain, resolve the permission or check the result before retrying. Keep all ownership and publication checks in force.

## Write for a shared audience

Assume future contributors may read the code, commits, GitHub and Jira records, even in a private project. Explain the behavior, decisions and evidence in terms a reader outside this session can verify. Use synthetic examples and repository-relative paths. Keep personal details, customer information, private conversations, machine paths, internal links, logs and troubleshooting notes in private evidence outside the checkout and synced fields. Never include credentials.

Before committing or publishing, inspect the staged diff, filenames, attribution, final messages, rendered fields, links and attachments that will reach that audience. Check generated content, hidden markup and file metadata too. Review fields before saving when sync is automatic. Preserve required coordination markers and approved attribution. If material is sensitive, replace it with a safe example or summary. If disclosure is uncertain or required evidence cannot be shared safely, hold that write and report the gap privately.

## Choose a workflow

Recognize the requested activity from ordinary language. For work on the Umpire dashboard or a visual dashboard test in Codex Desktop, open the [standalone testing view](references/dashboard.md#project-dashboard) in the current chat’s integrated browser. Use the same route for follow-up notes, evidence or review feedback until the user changes the goal. A clear request needs no mode selector.

| When the user wants to                                                      | Start here                                                           |
| --------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Capture bugs while manually testing one area or sweeping the app            | [Bug hunting](references/work-sessions.md#bug-hunting)               |
| Fix a pasted list or clear the findings from a testing chat                 | [Bug clearing](references/work-sessions.md#bug-clearing)             |
| Research a feature or restructure and map the work into tasks or milestones | [Planning](references/work-sessions.md#planning)                     |
| Review a teammate’s task, feature or PR and guide live sign-off             | [Teammate review](references/code-review.md#guide-a-teammate-review) |
| Deliver a change, or use another existing Umpire workflow                   | Follow the project profile and the procedures below.                 |

Use local records for tasks, pull requests and milestones from creation through closeout. Use the saved task sync mode and destination. For a local task or selected Jira ticket, use [standalone delivery](references/standalone-pr.md) for authorized GitHub pull requests. If a provider is offline, record progress locally and show its local card. On reconnection, verify scope, claims and pending bindings before publishing or resuming remote delivery. Check the review policy and enabled workflows before opening a GitHub run.

When creating tasks, follow the [due-date default](references/tracking.md#plan-issues-and-milestones). Leave `dueDate` unset unless the user specifies a date or asks for an unscheduled task.

When the user names an existing GitHub issue or pull request, start with [named-target discovery](references/github-discovery.md#inspect-a-named-target). Use normal scope selection for new work or an incomplete result.

| Request                                       | Procedure                                                                                                                                                                                                                    |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Start a new product                           | [Choose a workspace, record the first task and verify the change](references/first-project.md).                                                                                                                              |
| `$umpire setup`                               | [Configure Umpire](references/setup.md) and record the [project profile](references/project-profile.md).                                                                                                                     |
| Plan or implement a local change              | [Plan the work](references/daily-workflows.md) by acceptance criterion.                                                                                                                                                      |
| Create, edit or list tasks, PRs or milestones | [Track the work locally](references/tracking.md). Off keeps work local. Manual sync publishes selected records. Automatic sync can publish on save. Use `--local-only` at creation to hold a draft for explicit publication. |
| Sync a task, PR or milestone                  | [Sync tasks and milestones](references/tracking.md) to the confirmed GitHub repository or Jira project. Sync PRs only to GitHub.                                                                                             |
| `$umpire dashboard`                           | [Open the project planner](references/dashboard.md) for the selected local project.                                                                                                                                          |
| `$umpire summary`                             | [Summarize workload](references/tracking.md#summarize-workload) for today and the current week.                                                                                                                              |
| Verify a feature or fix                       | [Choose the next check](references/choose-check.md) for each acceptance criterion.                                                                                                                                           |
| `$umpire verify` or verify a web journey      | Use [Umpire Verify](../verify/SKILL.md) and record its outcome in the existing acceptance packet.                                                                                                                            |
| `$umpire review`                              | [Review the selected change](references/code-review.md).                                                                                                                                                                     |
| `$umpire improve`                             | [Propose fast paths](references/improve.md) from this session and save the user's selections.                                                                                                                                |
| Check readiness                               | [Inspect the checkout or frozen delivery](references/readiness.md#coding-host-workflow).                                                                                                                                     |
| Triage GitHub issues or refine a backlog      | [Select scope](references/select-project.md), then [run intake](references/intake.md). Stop after the requested intake.                                                                                                      |
| Publish a standalone or maintenance PR        | [Run standalone PR delivery](references/standalone-pr.md) for the selected repository and change.                                                                                                                            |
| Implement a selected GitHub issue             | [Run delivery](references/delivery.md) within the selected scope.                                                                                                                                                            |
| Take a GitHub report through a pull request   | [Run intake then delivery](references/delivery.md) in one run. Confirm that both workflows are enabled.                                                                                                                      |

Local checks, reviews and improvements work without a GitHub board. Keep discovered shortcuts in session until the user requests improve.

Before sharing tracker content, commits, pull requests, comments or attachments, [check the exact publication](references/publication.md). Run the preflight before external writes. Keep held material local until reviewed.

Before you create a commit, follow the [commit subject convention](references/pull-requests.md#write-commit-subjects).

## Communication style

Use ASD-STE100 Issue 9 and the [Umpire writing rules](references/writing.md) for questions, updates, handoffs, issues and pull requests. Give each instruction a direct verb. In a progress update, name the current step or give its result. For example, write "The build is in progress." After it finishes, give the result. Avoid the phrase "load-bearing". Include the evidence, criteria, identifiers and links that the reader needs.
