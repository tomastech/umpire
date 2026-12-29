# Umpire local plugin

Read for packaged setup, typed runtime tools, custom-agent dispatch or operation recovery. The normal scope, acceptance and ownership references still govern delivery. Setup and schema inspection do not start a run.

- [Package and prerequisites](#package-and-prerequisites)
- [Setup and authority](#setup-and-authority)
- [Contracts and agent roles](#contracts-and-agent-roles)
- [Inspector](#inspector)
- [Tools and recovery](#tools-and-recovery)
- [Validation and limitations](#validation-and-limitations)
- [Journal migration and recovery](#journal-migration-and-recovery)

## Package and prerequisites

The package contains the Umpire, Umpire Verify and Umpire Review skills and five agent templates. It includes the TypeScript runtime, JSON schemas and Python helpers. Check the [first-run workflow table](first-run.md#what-each-workflow-needs) for required tools and access. Require gh-stack only for stacked delivery. Onboarding checks availability without reading credential files or installing missing tools.

Project setup can install a project-scoped SessionStart hook with the default bundle. A separately built hooks variant requires explicit selection and client trust. Local stdio requires a local execution environment. Installing a package does not establish named-agent, hook or MCP Apps support in a particular host. Examine the capabilities reported by the current host before you assign an agent or use the inspector.

## Setup and authority

Use the packaged `$umpire setup` procedure. Preview project-scoped profile changes, inspect conflicts and apply only under the current installation request. Identical files are no-ops. Conflicting files block the batch. Never overwrite personal/global configuration or enable hooks/write execution implicitly.

Marketplace plugins use the host's private `PLUGIN_DATA` location for runs. Standalone `umpire-mcp` registrations supply an absolute private journal directory in `UMPIRE_DATA_DIR`. This setting also overrides the plugin default. Preserve the selected journal across reconnects. Umpire has no daemon or cloud/model fallback. Project setup authorizes the selected workflows for a specific clone. The MCP server checks the project and its private local approval before executing bounded writes.

Operators using an existing manual registration can still supply `--enable-writes`. The flag never supplies project selection, ownership, HITL acceptance or main-merge authority. An explicit empty project workflow list still disables project writes.

Before opening a run, verify the isolated branch has no staged, unstaged, unmerged or untracked changes. Compare branch, HEAD, tree, base and criteria fingerprint with the frozen values. Examine the GitHub identity for fetch and push. Check source head and base ancestry and containment in the delivery branch.

Update a run only at a new freeze/generation. Scope and authority are immutable. Reopen repository context after server restart. Context paths and raw authentication/process diagnostics are withheld from the inspector.

## Contracts and agent roles

The built schemas cover run, assignment, result, evidence, operation and handoff. Their executable refinements remain in the runtime. JSON Schema alone cannot express all ownership/revision conditions. Include a required agent criterion for Umpire review in the frozen criteria array. Examples are `review-child-12` for one layer and `review-parent` for the parent.

At the reviewed head and base, record whether the review passed, failed or remains pending. Include the evidence source and the reviewer's findings. Missing, stale or unsuccessful evidence blocks progression through the existing criterion gate. Keep required HITL approval as its own criterion. Set criteriaHash to SHA-256 of JSON serialization of the ordered criteria array, using the runtime fingerprint helper. Keep original execution revisions and source/conditions.

The scout maps contracts. The researcher checks primary documentation. The evidence checker identifies missing or stale evidence. The implementer can edit only the source named in the assignment. The operator can run only the authorized verification or GitHub operations. Read-only roles cannot change source, generated files, browser state or tracking records.

Before a worker or operator writes, verify separate authorization and the transfer of ownership. The sender releases its claims and the receiver acquires them.

Call `umpire_dispatch` for an assignment plan. The lead starts the agent in the returned mode. Use a bounded subagent for a single question or a named agent for follow-up when the plan specifies that mode.

If the host cannot delegate, the lead may perform only tasks within the lead's current authority. Required independent review stays pending. Respect host limits and explicit user or project model and reasoning selections at dispatch. Otherwise inherit the parent settings. Workers must retain the dispatched settings and permissions. Use `umpire_collect` to collect the result. The lead still verifies the acceptance criteria. Never start a nested delivery run.

Use `umpire_assign` to persist an assignment with its current generation, identity, revision and deadline. `umpire_record_result` collects its immutable result into the same bounded journal. Duplicate identical
assignments/results are no-ops. Conflicting identities or stale generations fail.

Run updates preserve this history. Use the [decision and review contracts](daily-workflows.md#assign-and-collect) for new assignments. A result is
evidence for the lead to assess. It never changes acceptance criteria or grants authority.

## Inspector

`umpire_show_inspector` returns the same sanitized projection as `umpire_inspect` and associates it with
`ui://umpire/inspector/v1.html`. Compatible MCP Apps hosts can render this bundled resource. Tools remain
usable in clients without interface support. The resource has no external network/resource domains.

The inspector shows the next blocked gate, who can accept each criterion and its evidence history. It also shows assignments and results, claim expiry, prerequisites, operation receipts and links to the original records. Report the local revision and source-check outcome. Leave remote state unverified until the provider is read.
Missing or changed frozen context blocks readiness. The inspector omits claim tokens, context paths and operation payloads. It removes local references and text that resembles credentials before it displays the rest in text nodes.

Refresh reads the selected stored run. It does not fetch fresh GitHub evidence or start delivery. One-minute
view staleness is separate from evidence/revision freshness. Loading, errors and cancellation retain prior
observations and focus. The inspector uses host appearance first and falls back to the system preference when the host supplies none.

The SDK adjusts its size. Tab to an evidence-history or source-revision disclosure. Toggle with Enter or Space and check that focus stays visible on its summary. The inspector has no decorative animation or background polling. Installed-host behavior remains a separate
compatibility check. A local SDK fixture is explicitly labeled.

## Tools and recovery

Use capabilities and validate before opening the frozen context. Inspect and diagnose expose non-authoritative observations. Snapshots and project plans reuse the complete existing helpers without changing their envelopes. Project plans do not execute arguments.

Prepare a claim or project-field operation with a unique UUID, typed payload and expected state. The store binds payload/resource/revision and preserves terminal receipts through run updates.

Only a prepared operation can execute, once. Live preflight checks source and exact claims/bindings. Claim acquisition preserves occupied expired claims. Release/renew preserve CAS. Same-owner expired renewal is explicit recovery and leaves the run Blocked for revalidation.

Executable project-field changes are post-main reconciliation operations. Before a project field change, record proof of delivery on main. Examine the issue belongs to the selected repository and project. Confirm ownership with its REST ID.

Make sure that required evidence passes and that the prior field value still matches. Earlier tracking and pull request field execution stay with the normal explicitly owned gh operator workflow. Typed plans remain available. This avoids inferring completion semantics from arbitrary single-select names. Field/status mappings still need the owning project's explicit interpretation.

A timeout, cancellation, process failure or lost response after dispatch becomes uncertain. Do not resubmit. `umpire_readback_operation` queries the original typed target and records success only when the exact effect is observed.

An unchanged/unconfirmed target retains uncertainty. It does not prove a delayed effect cannot happen. A process restart marks running receipts uncertain. Results never imply rollback.

Renewal expectations persist the predecessor lease expiry. Both immediate and resumed readback detect a lease gap and append pending criterion observations while preserving earlier results. Fresh evidence must be appended after the gap. Opening/updating a run cannot remove history or bypass gated phase transitions. Outstanding dispatched operations block another write or phase advancement.

State has one local process owner, atomic bounded files and generation checks. For a crash, follow [journal recovery](#recover-a-crashed-owner).

`umpire_reconcile_delivery` reads fresh parent metadata and calls the existing offline delivery tree proof against already-fetched main. It never fetches, merges or accepts product evidence. Main observations bind accepted revisions. Later source changes invalidate progression. Main merge, physical observation, HITL acceptance, deployment and publication retain their normal separate gates.

## Validation and limitations

The inspector is an optional projection of the same tool results. Keep the tools available without it. For GitHub delivery report status from the verified GitHub record. Label local status and other providers separately. Show a textual connection or failure message above the gate. Retain previous rows on failure. Mark the view stale one minute after the read timestamp. Confirm delivery against the remote record before reporting it.

## Journal migration and recovery

### Reuse a journal

Stop the old journal owner and retain its exact private runs directory. For manual stdio registration, select Bun as the executable. Set the script argument to the absolute path of `runtime/server.js` in the installed bundle. Set `UMPIRE_DATA_DIR` to the previous absolute runs directory in the server's launch environment. A running old owner blocks stateful access. Hooks and GitHub writes still require explicit opt-in.

Compare a known run's repository, revision and operation receipts before and after installation. Stop on mismatch. A capabilities or schema call verifies discovery only.

For a marketplace install, resolve the new plugin's root and data directory in the host. Codex provides `PLUGIN_ROOT` and `PLUGIN_DATA`. Claude Code provides `CLAUDE_PLUGIN_ROOT` and `CLAUDE_PLUGIN_DATA`. The host can filter parent environment variables. Stop both delivery owners. Replace the placeholders with the exact absolute paths:

```sh
bun "/absolute/plugin/root/runtime/cli.js" bind-journal \
  --plugin-runs "/absolute/plugin/data/runs" \
  --previous-runs "/absolute/previous/runs"
```

The command takes both process locks, refuses a populated destination and writes a private binding to the existing journal. Future starts use the same records. A manual stdio launch can instead pass the absolute directory directly in its environment. Read a known run ID after you migrate.

### Recover a crashed owner

Inspect the private owner record and account for in-flight operations. After confirming that the process on that host stopped, an operator can restart with `--recover-owner <exact-owner-uuid>`. A live or uncertain owner or an interrupted bootstrap lock blocks recovery. Preserve locks and remote claims. Reopen the run and read back uncertain operations before further writes.
