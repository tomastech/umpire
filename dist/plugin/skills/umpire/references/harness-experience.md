# Host controls and communication

Read this when you start the loop. Choose from the tools available in the current host, including their schemas and mode restrictions. A skill coordinates tools. It does not install a multiple-choice widget or guarantee that every client has the same interface.

## Project and issue selectors

Use the host's question tool if it supports the requested decision in the current mode.

If the host has no compatible question tool, list numbered options with links in chat. Ask the user to select a project or issue. Keep the choice in chat. Do not open a browser, install a widget or start a terminal prompt the user cannot answer.

Build options from the just-discovered GitHub inventory. Include the project owner and number or the issue number in each label. Keep the URL and ID for each option. Explain what the recommended choice does. Respect the tool's option limit.

If the list exceeds the tool limit, show the highest-ranked options. Let the user see more options or enter a known URL or number. Never imply a partial list is complete. Do not add a literal Other/free-text option when the tool already supplies one.

Ask whichever choices are still needed. Group independent questions when the tool supports it.

1. **Which project?** Ask only if [scope selection](select-project.md) could not resolve the project. Show available project names and owner/numbers, recommending the one matching the request. For a single project, include a deliberate way to decline starting. Resolve intake, delivery, or intake then delivery from the request. If unclear, ask as an additional choice. Intake must not imply permission to implement.
2. **Where do you want this run to start?** Offer **Auto-pick next eligible issue (Recommended)** and **Choose an issue first**. A user-provided starting issue or existing run preference overrides this default. Auto-pick considers only the operator’s eligible issues. Ask once for the exact issue or list when the user chooses work raised by other people.

Use the active tool's schema for labels, values and returned choices. A display acknowledgement leaves the selection pending until the user answers.

When the project remains unresolved, wait for the user's choice and continue only independent read-only discovery. A picker recommendation, empty result, timeout, or unrelated new message leaves the choice pending. Give the user time to answer the optional first-issue question. If it remains unanswered, say that Umpire will select the next eligible issue.

If the user chooses an issue picker:

- Refresh membership, dependencies, ownership, and existing pull requests before you present eligible starts. Label options with `#number`, a short outcome, and useful status/priority context. Link the full issues in the accompanying inventory.
- Say that the chosen issue starts the selected project's delivery loop within the bounded delivery story. If the user asks for one issue only, preserve that run limit.
- Keep blocked or claimed work out of the eligible shortlist and briefly explain why. Do not offer a choice to ignore a dependency or take over another active run.
- Recheck eligibility after the answer, since GitHub state can have changed while the widget was open. If the selected issue is no longer available, explain the change. Present the current choices. Let the user select the replacement.
- Once a project/start choice is settled, proceed autonomously. Bring the picker back for explicit steering, a project switch, a material unresolved decision, or when no eligible work remains. Do not prompt after every normal step.

## Other host capabilities

Use these only when present and relevant. Their own tool instructions govern invocation.

| Need                        | Prefer                                                                                                           | Fallback / boundary                                                                                                |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Make a meaningful choice    | Native question widget with concise, mutually exclusive options                                                  | A numbered linked question in chat. Respect tool mode restrictions                                                 |
| Explain current work        | A native plan/todo tool for a multi-step issue, plus concise commentary at checkpoints                           | A short commentary plan. Do not create a persistent goal, scheduled job, Page, or second task tracker              |
| Inspect code and run checks | Available shell and editor diagnostics, plus the repository's configured tasks and tests                         | Focused CLI checks. Do not assume editor test discovery exists or replace required repository validation           |
| Run a longer check/server   | Existing task/background terminal facilities with an identifiable output handle                                  | Report the running command and result once available. Do not busy-poll or leave failures unreported                |
| Inspect changed interface   | Shared browser page, current references, and existing browser validation recipes                                 | Record unavailable visual checks as skipped. Restore temporary viewport/theme/motion settings                      |
| Review an implementation    | Host diff viewer with clickable changed-file and pull request links                                              | A concise diff summary and evidence. A diff view is not an LLM review                                              |
| Reopen useful results       | Artifact/reference tool for the selected project, active issue, pull request, or requested reusable deliverable  | Clickable links in commentary/final. Avoid registering routine logs, caches, or every file                         |
| Recover context             | Current-session/worktree metadata and existing issue and pull request checkpoints                                | Refresh GitHub/git state. Do not move the chat's workspace or spawn workers merely to improve presentation         |
| Coordinate concurrent runs  | Scoped session discovery plus the host's messaging capability, or messages to already-related agents             | Canonical GitHub issue/parent checkpoints and atomic claims. No unrelated external messaging or new agent spawning |
| Delegate bounded analysis   | Native subagent tools under [Bounded subagent work](subagents.md), with explicit assignments and concise results | Work locally if unavailable. Session creation is not an implicit fallback and write ownership remains separate     |

Continue using `gh` for GitHub lifecycle operations as requested by the project. Presentation tools complement that workflow. They do not replace it. If a necessary tool is absent, examine the host's tool discovery. A product name or earlier session does not establish current availability.

Follow [Concurrent coordination](coordination.md) for run UUIDs, native session routing, GitHub mailboxes and ownership. Read peer claims and checkpoints and incoming messages at phase boundaries. Announce relevant work/dependency changes without flooding peers. Native session links stay local.

Correlate by public-safe run UUID. A message being accepted or acknowledged does not grant a claim, transfer a worktree, or prove evidence. Missing session tooling leaves GitHub claims authoritative. Use background checks when necessary to maintain heartbeat checkpoints. An expired lease stops mutations and never authorizes stealing work.

## Progress, decisions, and handoff

At issue start, identify the project, issue, intended result, next action, and validation. For substantial work, keep the host plan focused on the current issue rather than copying the backlog. Update it at meaningful transitions: implementation, verification, review, and blocker resolution. Explain what was learned and what remains uncertain. Avoid narrating every tool call.

Use the choice tool when the user must make a decision. Examples include the evidence source, a project change or a choice between prepared delivery bases. Include the concrete alternatives, recommendation, and effect on the current issue. Ask while continuing independent work when an async tool is available. Do not use questions to repeatedly reconfirm already-authorized implementation steps.

Approval prompts belong to the host's actual approval/escalation mechanism. A project selector, Auto-pick choice, or general preference widget is not a sandbox bypass or deployment authorization. Umpire's child-integration authority is limited to its verified delivery branch. Main merging defaults to a HITL handoff.

Only [explicit protected-main authority](autonomous.md#optional-protected-main-merge) permits the agent exception, never a queue or bypass. Use explicit command working directories for the new worktree. Do not silently change the chat's workspace. If the host requires confirmation to attach/move a workspace, follow that flow while keeping the caller's checkout intact.

At a pause, review or stop, link the current issue and pull request. Give the check result, blocker and next eligible work. Update the host plan to reflect the actual state. Keep delivery status in GitHub and do not label an open draft pull request or local patch as Done.

For subagents, follow [collection and lifecycle guidance](subagents.md#collect-verify-and-finish). Authorized editing teams also use [phase events and one acceptance packet](autonomous.md#schedule-around-stable-inputs). Wait for the host's completion notification before requesting status again. A bounded wait that returns no change does not justify another unchanged GitHub query or a repetitive "still waiting" update. Follow the host's communication requirements and provide new facts when available.
