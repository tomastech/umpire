# Select a GitHub project and delivery scope

This guide covers tracked intake and delivery. First check whether an explicit direct PR request or a maintenance rule in the project profile selects the [standalone PR route](standalone-pr.md).

Read [host controls](harness-experience.md) when you present the project choice.

Use the [plugin guide](plugin.md) for typed contracts, supported roles and operation recovery. Read-only discovery can use GitHub CLI before the Umpire MCP server is connected. Verify write access in the connected host before you start intake or delivery. Scope, ownership and acceptance gates still apply.

Run the [GitHub preflight](github-discovery.md#preflight) and resolve the repository from the checkout or explicit request. For a named existing task, [verify its exact Project and membership](github-discovery.md#inspect-a-named-target) using the recorded, explicit or saved Project. If the exact lookup cannot establish scope, use the normal paginated queries. Load the applicable repository/project adapter from local instructions.

Resolve a project in this order:

1. For a resumed run, use its recorded project. Stop before writes if its scope cannot be verified. A request for a different project needs a new run.
2. For a new run with an explicit project, verify its scope through discovery. Use it for this run. If discovery cannot verify it, report the problem and wait for a resolution before writes. Use setup when the user wants to change the saved default.
3. For a new run without an explicit project, use the saved default only when the intended repository matches the verified checkout repository. Verify its exact URL and live repository linkage through the named target or linked-project inventory. Use it without asking again when it matches. With Manual sync, keep the verified selection and apply the publication checks to the requested records. Report an unavailable mapping before asking for a replacement.
4. If no project was resolved, ask the user to choose, even when only one project is open. Use a compatible choice tool or a numbered chat selector. Wait for a deliberate choice before writes.

When asking, present open projects with title, owner/number, URL, repository issue count, and candidate issues. Identify closed and empty projects separately. Counts describe inventory. Project selection alone grants no work-item scope. Offer another person’s issue only as a named choice for the operator. Assess dependencies before you call work eligible.

Resolve mode from the request. Ask if intake, delivery, or intake then delivery is unclear. Intake alone must not start implementation. Use the verified named issue when supplied. Otherwise offer Auto-pick or Choose an issue first for delivery, respecting existing limits.

Use the current request to set the run's immutable `workflow` to `intake`, `delivery` or `intake-then-delivery`. For a combined request, use the same selected project, scope and run ID from the first intake action through delivery. Use the setup host check and run `doctor --root ABS --request MODE --host-writes STATUS`. Add `--delivery-mode stacked` when the recorded run or selected work requires stacked delivery. Check `request.ready` before starting. If a requested workflow is disabled, explain which choice would need to change in project setup. Leave existing preferences in place until the user changes them. An intake-only run can finish after its verified backlog criteria and claim checks.

Before selection, use only the discovery tools. If no project is linked and the user has supplied none, ask the user to supply a URL or specify a project to create. For a new project, use the [project template](../assets/templates/project.md). A request to create a named/scoped project satisfies that choice. Creating it is not permission to implement it unless delivery was requested. Resolve authentication/pagination failures before you present inventory as authoritative.

Retain the repository, project owner/number/node ID/URL, live field options, mode, run ID, and limits. State scope once and proceed. For metadata-only intake and task reservation, use the verified primary checkout. Acquire the applicable claims there and use [intake readback](intake.md#apply-and-verify). Before source changes, reserve the task and verify an isolated checkout of fetched main as described in [delivery](delivery.md#3-verify-the-checkout-and-implement). A combined run carries its original run ID and confirmed claims into the source-bound runtime.

Intake authorizes that setup and in-scope backlog edits. Delivery permits issue claims, focused commits and pushes, and pull requests. It permits checked child-stack merges only into this run's delivery branch. Parent merging defaults to a human-in-the-loop (HITL) handoff. The separate [explicit protected-main authorization gate](autonomous.md#optional-protected-main-merge) is the only agent exception. Neither delivery nor that exception authorizes auto-merge/queues into main, deployment, protection bypasses, broad account imports, or external messages.

For delivery, resolve a bounded delivery story or milestone from the request and project evidence. Absent a narrower request, use the next unmet milestone. Do not silently turn Auto-pick or the first issue choice into a one-issue limit. Continue eligible work within scope, including operator-selected dependencies that pass the same-delivery checks. Stop when the work covers the scope or only a HITL or external prerequisite remains. Publishing a child or creating a draft parent is a checkpoint, not the end of the loop.
