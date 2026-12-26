---

name: umpire
description: Set up new or existing projects with $umpire setup. Use Umpire to capture bugs during manual testing, fix selected findings and report blocked or unverified items, plan features and milestones, guide teammate PR review, or deliver and verify changes using the project's conventions.
---

# Umpire

Resolve the selected worktree and component. Read the project profile, instructions for the affected paths and `componentWorkflow.sources` in host precedence order. If no folder is selected, follow the [setup procedure](references/setup.md) to select one. Run the [first-use check](references/project-profile.md#first-use-check). In an empty folder, [offer the recommended workspace](references/first-project.md#generate-the-selected-project) before applying settings. Keep the requested stack and layout when setting up in place. A startup hook authorizes no setup changes or delivery. For an active project, [choose a workflow](#choose-a-workflow) from the user’s request and the project profile.

Start [guided setup](references/setup.md#open-guided-setup) when the preview returns `needs-setup` or the user requests `$umpire setup`. Before asking the user to choose or apply settings, show [Verification tools](references/setup.md#review-verification-tools) in chat. Use one line each for native checks, Lean/Elan, TLA+/Java/TLC and Playwright. Give the purpose, preview status and next action. End with both `verificationQuestion` options verbatim, even when installs are off limits. Read back the effective tracker, review policy, workflows, startup and sync after apply. Report mismatches before dependent work. Resume the original request. For a new product, [record the project structure and first local task](references/first-project.md#record-the-project-and-first-task) before implementation, even outside Git.

## Prepare each request

Before you choose a workflow or investigate new work, identify the requested outcome and explicit limits. Use the user's request, the active conversation and applicable project instructions. Keep the active outcome and limits for clarifications. Change scope only on explicit redirection or a new incompatible goal.

As soon as the project and work request are known, [find relevant open and completed tasks](references/tracking.md#find-prior-work) before investigating, proposing a change or creating a task. Do this automatically on each new task or resume, including a change of task in the same session. Skip idle startup. Carry the selected task ID into verification.

- Proceed in the same turn when the target, inputs, authority and next operation are known.
- For a local edit with named files and a known check, read the profile, target and tests together. Skip broad discovery unless a dependency or instruction is missing. If you need only checkout access, call `umpire_capabilities` with `projectRoot` and `accessOnly: true`. Use the full call for prerequisites. Keep all setup, ownership and approval gates.
- Preserve existing assertions. When tests are in scope, isolate each changed rule with inputs that distinguish the expected result from a plausible wrong result. Include a near miss for matching rules. Verify the last edit once per required check. Reuse passes only when every evidence source agrees on identity, revision, state, inputs and environment. Missing or conflicting evidence requires a fresh check.
- If a project fact is missing, name the value. Read its owning field or file first. Expand to additional sources only if missing or inconsistent.
- Ask when a missing choice changes the selected work, destination, authority or acceptance criterion and no applicable default resolves it. Name one blocked action, the unresolved field and its available choices. Wait for that choice before the action.

For delivery, publication or release, state the requested result, mandatory checks and stop condition first. For a source push, stop after confirming the published source and required checks. Add a hardware or store check when an explicit criterion, project rule or changed platform contract requires that observation. Name the trigger.

Plan every build, suite, verification recipe, hosted job and shared-runner check regardless of duration. Also plan other commands expected to exceed 30 seconds. Before dispatch, [choose the next check](references/choose-check.md#decide-before-dispatch) and [settle its inputs](references/autonomous.md#schedule-around-stable-inputs). Exempt read-only lookups. For publication, [inspect the public scope](references/publication.md#check-commits-and-external-commands) before building. Name the missing observation and record the reason for each repeat.

Use human-in-the-loop (HITL) for required decisions, evidence and approvals. Use the authority recorded for each criterion. If missing, ask who owns the decision and leave acceptance pending. Label each unconfirmed criterion Proposed. Resolve it with its decision owner before treating it as required or satisfied. Use draft text as input when the user asks for a rewrite or review. Use the user's actual instructions and the project's selection and approval gates to determine authority.

Before you edit or delegate a front-end fix or feature, [check the project's design guide and existing UI](references/interface-design.md#establish-the-visual-authority). Reuse its components, styles and theme tokens. Before adding a pattern, name the existing component, required state or interaction, and the behavior that its supported variants cannot provide. Enumerate the project’s appearance choices. Check the same fixture in each explicit theme and both resolutions of System when present.

Apply [security review](references/security-review.md) before generating or changing code and again before handoff. Fix confirmed issues within scope and verify the affected controls locally. Use synthetic records and isolated storage. Route provider actions to project fixture transports. Keep live credentials and production endpoints out of the run.

Generate and revise code without comments. Retain only a rule-specific inline suppression for a reproducible violation. Explain why a compliant change would break the required behavior. Include the reason, rule and affected line in the directive. Before handoff, inspect generated files and the code diff, remove any other comments introduced by the work, and run the project's applicable lint checks. Apply this rule to delegated code changes too.

For a task classification, duplicate search, task refinement or failed verification summary, use [optional assistance](references/readiness.md#task-and-verification-assistance). Send only fields needed for the chosen assistance task. Screen the selected text for credentials and private content before submission. Use rules unless the operator selected the local provider for the requested task. Treat the response as a suggestion pending review.

For a release, use [scoped publication](references/publication.md#coordinate-a-release) when the operator opts in. Collect one decision for the reviewed source and the exact version-only scope, then one for the distribution. Explain the affected destination, changes and redacted findings. Keep a private checkpoint after each write. Read the destination and reconcile each uncertain write with the checkpoint. Resume at the first unconfirmed step without duplicating a confirmed write.

Run [local verification](references/executable-verification.md#verify-locally-first) by default in every project before publication. Use the same reviewed check definitions as CI where available. Keep Actions as an independent check. Use [verification reuse](references/choose-check.md#resume-an-expensive-check) within each environment. Join only a live check whose planned inputs match the verification decision. Record changed inputs or missing coverage before repeating. Never satisfy a required provider check with a local receipt.

## Choose GitHub tools

Keep tracked operations in Umpire. For direct GitHub work, including investigations you start yourself, use the authenticated GitHub CLI (`gh`) first. Use `gh api` for REST or GraphQL queries such as branch rules and check runs. Use `git` for local history, refs and transfers.

Follow explicit user tool choices and host requirements. Otherwise switch to a connector only for a missing CLI capability. Verify the [repository and account](references/github-discovery.md#preflight) before switching. If access fails or a write is uncertain, resolve the permission or check the result before retrying. Keep all ownership and publication checks in force.

## Write for a shared audience

Assume future contributors may read the code, commits, GitHub and Jira records, even in a private project. Explain the behavior, decisions and evidence in terms a reader outside this session can verify. Use synthetic examples and repository-relative paths. Keep personal details, customer information, private conversations, machine paths, internal links, logs and troubleshooting notes in private evidence outside the checkout and synced fields. Never include credentials.

Before committing or publishing, inspect the staged diff, filenames, attribution, final messages, rendered fields, links and attachments that will reach that audience. Check generated content, hidden markup and file metadata too. Review fields before saving when sync is automatic. Preserve required coordination markers and approved attribution. Replace private source material with fictional values. Recheck rendered text, hidden markup, links and attachment metadata. Hold unresolved disclosures. If disclosure is uncertain or required evidence cannot be shared safely, hold that write and report the gap privately.

## Choose a workflow

Recognize the requested activity from ordinary language. For work on the Umpire dashboard or a visual dashboard test in Codex Desktop, open the [standalone testing view](references/dashboard.md#project-dashboard) in the current chat’s integrated browser. Keep dashboard testing feedback in the requesting chat’s standalone preview. Recheck the target project and revision when either changes. Skip the activity chooser for one matching workflow. Preserve every unresolved scope selection and approval.

| When the user wants to                                                      | Start here                                                           |
| --------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Capture bugs while manually testing one area or sweeping the app            | [Bug hunting](references/work-sessions.md#bug-hunting)               |
| Fix a pasted list or clear the findings from a testing chat                 | [Bug clearing](references/work-sessions.md#bug-clearing)             |
| Research a feature or restructure and map the work into tasks or milestones | [Planning](references/work-sessions.md#planning)                     |
| Review a teammate’s task, feature or PR and guide live sign-off             | [Teammate review](references/code-review.md#guide-a-teammate-review) |
| Deliver a change, or use another existing Umpire workflow                   | Follow the project profile and the procedures below.                 |

Use local records for tasks, pull requests and milestones from creation through closeout. Use the saved task sync mode and destination. For a local task or selected Jira ticket, use [standalone delivery](references/standalone-pr.md) for authorized GitHub pull requests. If a provider is offline, record progress locally. Render the affected record using its confirmed local ID. Mark provider publication unconfirmed until readback. On reconnection, verify scope, claims and pending bindings before publishing or resuming remote delivery. Check the review policy and enabled workflows before opening a GitHub run.

When creating tasks, follow the [due-date default](references/tracking.md#plan-issues-and-milestones). Omit `dueDate` to use the first Friday strictly after creation. Set `null` only for an explicitly unscheduled task. Otherwise pass the supplied date.

When the user names an existing GitHub issue or pull request, start with [named-target discovery](references/github-discovery.md#inspect-a-named-target). Use [scope selection](references/select-project.md) for new work or if discovery leaves the target, ownership or required membership unresolved.

| Request                                       | Procedure                                                                                                                                                                                                                                           |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Review Umpire inline cards or workload gaps   | [Check widget spacing](references/dashboard.md#umpire-widget-spacing).                                                                                                                                                                              |
| Classify team pilot events                    | [Count reviews, failures and interventions](references/team-pilot.md#count-pilot-events).                                                                                                                                                           |
| Evaluate productivity gains or fixture p95    | [Review productivity claims](references/team-pilot.md#review-productivity-claims) or [compare Umpire benchmarks](references/team-pilot.md#compare-umpire-benchmarks).                                                                               |
| Start a new product                           | [Choose a workspace, record the first task and verify the change](references/first-project.md).                                                                                                                                                     |
| `$umpire setup`                               | [Configure Umpire](references/setup.md) and record the [project profile](references/project-profile.md).                                                                                                                                            |
| Plan or implement a local change              | [Plan the work](references/daily-workflows.md) by acceptance criterion.                                                                                                                                                                             |
| Create, edit or list tasks, PRs or milestones | [Track the work locally](references/tracking.md). Off keeps work local. Manual sync publishes selected records. Automatic attempts publication on save for unheld records. Use `--local-only` at creation to hold a draft for explicit publication. |
| Sync a task, PR or milestone                  | [Sync tasks and milestones](references/tracking.md) to the confirmed GitHub repository or Jira project. Sync PRs only to GitHub.                                                                                                                    |
| `$umpire dashboard`                           | [Open the project planner](references/dashboard.md) for the selected local project.                                                                                                                                                                 |
| `$umpire summary`                             | [Summarize workload](references/tracking.md#summarize-workload) for today and the current week.                                                                                                                                                     |
| Verify a feature or fix                       | [Choose the next check](references/choose-check.md) for each acceptance criterion.                                                                                                                                                                  |
| `$umpire verify` or verify a web journey      | Use [Umpire Verify](../verify/SKILL.md) and record its outcome in the existing acceptance packet.                                                                                                                                                   |
| `$umpire review`                              | [Review the selected change](references/code-review.md).                                                                                                                                                                                            |
| `$umpire improve`                             | [Propose fast paths](references/improve.md) from this session and save the user's selections.                                                                                                                                                       |
| Check readiness                               | [Inspect the checkout or frozen delivery](references/readiness.md#coding-host-workflow).                                                                                                                                                            |
| Triage GitHub issues or refine a backlog      | [Select scope](references/select-project.md), then [run intake](references/intake.md). Stop after the requested intake.                                                                                                                             |
| Publish a standalone or maintenance PR        | [Run standalone PR delivery](references/standalone-pr.md) for the selected repository and change.                                                                                                                                                   |
| Implement a selected GitHub issue             | [Run delivery](references/delivery.md) within the selected scope.                                                                                                                                                                                   |
| Take a GitHub report through a pull request   | [Run intake then delivery](references/delivery.md) in one run. Confirm that both workflows are enabled.                                                                                                                                             |

Local checks, reviews and improvements work without a GitHub board. Keep discovered shortcuts in session until the user requests improve.

Before sharing tracker content, commits, pull requests, comments or attachments, [check the exact publication](references/publication.md). Run the preflight before external writes. Keep the write on hold until the exact payload and destination pass publication review. Recheck after either changes.

Before you create a commit, follow the [commit subject convention](references/pull-requests.md#write-commit-subjects).

## Communication style

Use ASD-STE100 Issue 9 and the [Umpire writing rules](references/writing.md) for questions, updates, handoffs, issues and pull requests. Give each instruction a direct verb. In a progress update, name the current step or give its result. For example, write "The build is in progress." After it finishes, give the result. Avoid the phrase "load-bearing". For each reported result include the criterion, target ID, revision where applicable, observation and shareable evidence reference. State any missing check.
