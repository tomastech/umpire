# Bounded subagent work

Before delegating, make sure that the current host supports the assignment and that the work fits Umpire's ownership rules below.

Use the [daily workflows](daily-workflows.md) to select a decision, phase and execution mode.

## Choose work worth delegating

During a Umpire run, delegation can save time or keep investigation details out of the main conversation. Delegate independent read-only work when either benefit applies. Give each agent a specific assignment. This skill explicitly requests that delegation.

Read-only delegation needs no additional worker-choice prompt. Editing workers and shared-resource operators still need explicit authorization. Honor user limits, including a request to work alone. Editing this skill or reading a reference alone does not start delegation or delivery.

Keep scope, requirements, decisions, integration and acceptance with the main agent. Assign one question at a fixed revision. Examples include identifying an affected contract, checking official documentation, reading a failure log or finding gaps in tests.

Give each agent a distinct question. Keep a single lookup or a step that must wait for the preceding result local, unless a required independent review applies. Delegate separable questions tied to named decisions. Do not split work merely to fill available slots. More agents consume more tokens and add coordination overhead.

Use one worker per independent question within host capacity. Combine questions that require the same investigation. Continue independent main-agent work while they run. Do not repeat their investigation. Parallel tests need separate output locations and stable inputs under [validation scheduling](autonomous.md#schedule-around-stable-inputs). If a test writes files or changes browser or external state, name the writable resources in its brief. Apply the rules below.

## Assign one explicit contract

In the assignment brief, identify the current request and applicable corrections. Mark the parts of inherited context that apply. Include the following details.

- State the question, the expected deliverable, the selected repository, project and issue, and any exclusions. Say whether the agent can write and who authorized it.
- Give the agent the frozen revision or snapshot, assigned paths, owning component, covering instructions, constraints and dependency contracts. Exclude private data and unrelated conversation history.
- Name the tools and resources the agent can use. Identify its write permissions and when it must stop. It can delegate only if the assignment permits it.
- Specify what findings and evidence to return, when to report a blocker and which decision must wait for the result.

For example, delegate one source-path trace and one analysis of an existing test-failure log against the same frozen revision. Ask the mapper for entry points and file references, and the log analyst for the demonstrated failure and missing evidence. Continue unrelated preparation, then collect both before you choose the fix. Neither assignment authorizes editing, running mutating tests, or updating GitHub.

Ask for findings with a file and symbol or an official source. Include the revision, conditions, checks, failures and skipped checks. Ask which decision the lead must make next. Keep raw logs in their existing safe artifact location and return a pointer. A confident summary without evidence cannot satisfy an acceptance criterion.

## Keep permissions and ownership explicit

Subagents inherit the parent's current sandbox and approval policy. A read-only assignment is a behavioral restriction, not a separate enforced sandbox. Custom agent files cannot elevate permissions or replace the parent's provider/MCP configuration. If a tool needs unavailable approval, return the failure to the main agent. Do not change permission settings, launch another client, or use delegation to bypass the restriction.

Read-only helpers work under the selected run's scope and need no source-write claim or new delivery branch. They must not renew/release the parent's claims, mutate tracking, or become independent Umpire runs. Use an immutable snapshot or source freeze for revision-bound results. Concurrent live exploration must report that limitation and be rechecked at the accepted revision.

A disposable verification assignment can write only to a named private temporary directory. If the check is within the user-authorized scope, specify the frozen source, exact commands, writable directory, expected evidence and cleanup. Protect the source and build tree, real user profiles, shared caches and services, and GitHub state. If the check needs those resources, assign it to the lead or an authorized operator.

Editing workers and shared-resource verification or GitHub operators still require explicit current user authorization under [autonomous delivery](autonomous.md). Before writes, give each active owner a distinct run UUID and apply the existing [release/reacquire protocol](coordination.md). A native spawn does not create an isolated worktree or transfer a claim. Independent writers use separate worktrees/areas. A shared delivery worktree has one active write owner at a time. Source, generated output, browser/server and tracking operations all need a named owner.

If ownership overlaps or cannot be maintained, serialize. Do not let the parent edit the same area while a worker owns it.

Delegation preserves one issue at a time per run and exclusive delivery-parent ownership. Process two issues under one aggregate parent serially. Independent runs keep their own delivery parents. Worker authorization alone does not create a shared-parent exception.

## Collect, verify and finish

Track the assignment, thread handle and inputs locally. Use native steering and completion notifications where available. Otherwise check at the assignment deadline or when a dependent decision becomes due.

Wait for every result required by the next decision before you proceed. A timeout, interrupted thread or unavailable tool is missing evidence, never a passing result. Steer or stop only this run's delegated agents. Peer-session coordination follows its own protocol.

The lead must verify ownership and compare conflicting claims against the same frozen revision and cited evidence. Recheck disputed behavior. Leave the decision pending if evidence remains inconclusive. Re-run affected checks after input changes. Read-only review findings supplement required checks and requested OCR review. They do not replace either. Report the consolidated outcome, material findings and unresolved gaps rather than forwarding every transcript.

On cancellation, scope change or handoff, stop affected assignments, collect saved results and account for in-flight writes/processes. A stopped agent is not proof that its processes ended or claims were released. Verify those states before ownership transfer, then close completed threads where supported. Preserve worktrees and evidence under the normal cleanup rules.

## Models and portability

Respect host limits and explicit user or project selections at dispatch. Without a selection, leave overrides unset and inherit the parent configuration. Workers must never switch models independently. Do not hardcode a model roster, thread count or effort into this reusable workflow.

Reuse an available agent from the same run only if its tools, ownership, permitted context, model and reasoning settings match the new brief. Custom agent TOML files are optional persistent configuration, not a prerequisite for Umpire. Create or change a role only on request. Give each role a specific task and the capabilities it needs. Examine the current official configuration documentation for the schema.

If subagent tools are absent, disabled or at capacity, do the work locally or in sequence. Report any limit that affects the result. Never emulate delegation by silently starting additional sessions or CLI processes.
