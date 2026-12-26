# Host controls and communication

Read these controls before the first project, workflow or starting-issue question. Use only tools available in the active host and mode. Follow each tool's schema and invocation rules. A skill alone cannot install a question widget or establish which controls a client supports.

## Project and issue selectors

Use the host's question tool when the mode allows it and its schema can represent the decision. Otherwise present numbered, linked choices in chat. Accept the user's explicit number or URL for this run. Change saved defaults only on a separate setup request. Do not open a browser, install a widget or start an inaccessible terminal prompt for selection.

Build options from completed GitHub discovery for the current authenticated repository and project. Refresh after an account or scope change. Retain the URL and ID for each option. Use the tool's schema for labels, values and returned choices.

Show exact project matches first, then sort by owner and numeric Project number. For issues, apply the delivery eligibility and ranking rules below. If the inventory exceeds the host limit, show the displayed range and total. Offer the next page without dropping candidates. Support direct URL or number entry through the host or chat. Do not add a literal Other option when the tool already supplies free text.

Ask only for unresolved choices. Group questions only if no answer changes another question's options or eligibility.

1. **Which project?** Ask only if [scope selection](select-project.md) cannot resolve the project. Show the project title, owner and number, URL, repository issue count and candidate issues. Recommend a project only if exactly one candidate matches all stated criteria. Explain the effect. For a single candidate include **Do not start**.
2. Resolve intake, delivery or intake then delivery from the request. If the workflow remains unclear, ask separately. Intake alone never authorizes implementation.
3. **Where do you want this run to start?** For authorized delivery, honor a named issue or a saved starting preference. Otherwise offer **Auto-pick next eligible issue (Recommended)** and **Choose an issue first** once. If the user selects work raised by other people, ask once for the exact issue or list.

A displayed question, recommendation, empty result, timeout or unrelated message leaves a required choice pending. If project scope remains unresolved, ask the operator to select the project. Wait for a deliberate choice before writes. Continue only independent read-only discovery while waiting. Never time out required scope, explicit selection or approval.

Only the optional starting preference has a default. Once delivery scope is confirmed, use the host's timeout or allow 30 seconds if none is specified. If that optional question remains unanswered, announce that Umpire will select the next eligible issue. Auto-pick considers only open, unarchived issues authored by the authenticated operator in the selected repository, with no other assignee. Recheck readiness and claims.

When the user chooses the issue picker, follow these steps.

- Refresh membership, dependencies, ownership and existing PRs before listing eligible starts. Exclude blocked work and work claimed by another run. State the reason and blocking dependency or claim outside the selector. Never offer to ignore a dependency or take over another active run.
- Prefer safely resumable work owned by this run, then eligible Ready work authored by the operator. Within each group, rank starts by higher priority first, missing values last, then milestone order and ascending issue number. Use the confirmed Project priority mapping. Without one, preserve the saved priority until the operator chooses a value or approves a mapping.
- Use recorded milestone order within approved scope. Without a recorded sequence, use the earliest unmet due date, undated last, then ascending milestone number.
- Label each option with `#number`, one outcome clause and the current Status and Priority when set. Link each full issue in the accompanying inventory.
- Explain that the chosen issue starts the confirmed story or milestone. State the stop condition. Preserve an explicit one-issue limit.
- Recheck eligibility after the answer. If the issue is no longer available, explain the change, present current options and wait for the user to select a replacement.

After selection, proceed within the authorized scope. Reopen the picker only for explicit steering, a project switch or an unresolved change to workflow or scope. If no eligible starts remain, report that result and stop automatic selection. Do not prompt after each routine step.

## Other host capabilities

Match the current action to a row. Check host tool discovery if the indicated capability is absent. A product name or earlier session cannot establish current availability.

| Need                                                    | Prefer                                                                                                                                | Fallback or boundary                                                                                                    |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Make a decision                                         | Native question widget with distinct action labels and one sentence per effect.                                                       | Numbered choices in chat with links. Respect tool mode restrictions.                                                    |
| Explain current work                                    | Host plan for the issue's dependent phases, with updates at phase changes and blockers.                                               | State the current step and next action in chat. Do not create a persistent goal, scheduled job, Page or second tracker. |
| Inspect code and run checks                             | Shell and editor diagnostics plus configured project tasks and tests.                                                                 | Select the CLI recipe covering the affected criterion. Keep every mandatory repository check.                           |
| Run a server or a check that blocks the next checkpoint | Background terminal or task with an identifiable output handle.                                                                       | Report the command and its result. Follow the wait limits below and report failures.                                    |
| Inspect a changed interface                             | Authorized page for the project, named reference and browser recipe. Verify the route, build, fixture and viewport.                   | Mark unavailable checks skipped. Restore prior viewport, theme and motion settings.                                     |
| Review an implementation                                | Host diff viewer with changed-file and PR links.                                                                                      | Name the behavior, files, reviewed revision, check results and gaps. Viewing a diff alone cannot satisfy an LLM review. |
| Reopen results                                          | Host reference for the selected project, active issue, current PR or requested reusable deliverable.                                  | Use clickable links in chat. Exclude routine logs, caches and individual file inventories.                              |
| Recover context                                         | Current session and worktree metadata plus issue and PR checkpoints.                                                                  | Refresh GitHub and Git state. Keep the workspace in place. Never spawn workers solely for presentation.                 |
| Coordinate concurrent runs                              | Scoped session discovery and authorized messages to related agents.                                                                   | Use canonical GitHub checkpoints and atomic claims. Never contact unrelated sessions or spawn agents for coordination.  |
| Delegate bounded analysis                               | Native subagent tools under [Bounded subagent work](subagents.md). Name the revision, scope, permitted actions and required decision. | Work locally if unavailable. Return source pointers, conditions, outcomes and gaps. Write ownership remains separate.   |

Use `gh` for GitHub lifecycle operations as requested by the project. Presentation tools do not replace that workflow.

Honor project and tool timeouts. For an otherwise unbounded local command, use a 15-minute timeout. Prefer completion events. Without events or a prescribed schedule, poll after 15 seconds, then at intervals of 30, 60 and 120 seconds. Keep the 120-second interval thereafter. Checkpoint at 30 minutes if still waiting. A checkpoint leaves existing deadlines in force. Maintain claim renewals independently.

Follow [Concurrent coordination](coordination.md) for run UUIDs, native session routing, GitHub mailboxes and ownership. Read peer claims, checkpoints and incoming messages at phase boundaries. Under authorized coordination, send one update per changed claim, dependency or handoff to affected peers only. Omit unchanged repeats. Keep native session links local.

Correlate by public-safe run UUID. Acknowledgement cannot grant a claim, transfer a worktree or establish evidence. GitHub claims remain authoritative without session tooling. If a check could block the five-minute renewal deadline, use a tracked background check. An expired lease stops mutations and never authorizes takeover.

## Progress, decisions, and handoff

At issue start, identify the project, issue, intended result, next action and validation. For a multi-phase issue, list only that issue's phases in the host plan. Update the active phase at implementation, verification, review and blocker resolution. Explain the result and remaining uncertainty. Omit routine tool narration.

When the user must select an evidence source, project or delivery base, state each alternative, its effect and the basis for any recommendation. With an asynchronous question tool, continue only authorized actions whose inputs and permissions remain valid for every answer. Do not reconfirm previously authorized steps.

Use the host's actual approval or escalation mechanism for restricted actions. A project selection, Auto-pick choice or preference never authorizes a sandbox bypass or deployment. Child integration is limited to the run's verified delivery branch. Merging to main defaults to a human-in-the-loop (HITL) handoff.

Only [explicit protected-main authority](autonomous.md#optional-protected-main-merge) permits the agent exception, never a queue or bypass. Set the command working directory explicitly for the new worktree. Preserve the caller's checkout and workspace. Follow the host's confirmation flow if attachment or a workspace move is required.

At pause, review or stop, link the existing issue and PR. Report the latest verified result, any blocker and the next eligible action or missing prerequisite. Update the plan to match the actual state. Keep delivery status in GitHub. Never label an open draft PR or local patch as Done.

For subagents, follow [collection and lifecycle guidance](subagents.md#collect-verify-and-finish). Authorized editing teams also use [phase events and one acceptance packet](autonomous.md#schedule-around-stable-inputs). Wait for the host's completion notification before requesting status again. An unchanged wait result never justifies repeating the same GitHub query or progress message. Follow the host's communication rules and report new facts.
