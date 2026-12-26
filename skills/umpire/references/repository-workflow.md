# Repository workflow

Read before implementation or when adapting Umpire to another repository. This reference owns reusable working methods. The repository's instructions and guides own its actual architecture, commands and exceptions. Consulting this guide for local work alone starts no delivery and requires no GitHub Project, claims or stack. For an authorized standalone GitHub PR, follow [standalone delivery](standalone-pr.md) and its ownership checks.

## Discover the contract before editing

Read applicable root and nested instructions, the project guide, manifests, task configuration, continuous integration and review rules. Trace the implementation, direct consumers, exports, tests and generated sources that determine behavior. Read the [project profile](project-profile.md) for the selected component and follow its links to the owning guides. Resolve conflicts using the user's scope and the repository's documented ownership. Do not replace local conventions with defaults from an example repository.

Establish only what the change needs:

| Concern          | Resolve from the repository                                                                                                                                         |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Ownership        | Deployable app, feature, interface or utility that owns the behavior, its direct consumers and affected source areas                                                |
| Public contracts | Package exports, declared workspace dependencies, dependency direction, cycles and API compatibility                                                                |
| Runtime          | Static or server deployment, prerendering and hydration, asset base paths, offline behavior and generated outputs                                                   |
| Interaction      | Keyboard/focus, responsive layouts, themes, motion preferences, fixture, visible marker, permitted input and recovery for loading, error, empty and disabled states |
| Lifecycle        | Resource ownership, cancellation/disposal, hidden work, measurement and rendering budgets                                                                           |
| Tooling          | Pinned runtime/package manager, locked installation, inferred tasks, names of environment and cache inputs read by the target, with private values withheld         |
| Evidence         | Acceptance IDs, expected results, negative cases, required checks and HITL acceptance                                                                               |

Discover the project's review rules, their precedence, required checks and approval owners before implementation. Inspect the rules that apply to the changed paths. Use [Umpire review](code-review.md) to assess the actual change after verification.

## Implement at the owning boundary

Reuse existing public components and utilities. Keep dependencies explicit. Move code into a shared package when another component needs it. Where the repository separates entry points, keep routing, injection and wiring there. Place domain logic in the owning feature or service. Avoid private cross-package imports, boundary allowlists or new dependencies to evade the model.

Before you create an interface component or change its API, state ownership or composition, read the [component guide](component-architecture.md). Apply it to the planned change. Use the local contracts above to plan component boundaries. Give that plan to any authorized editing worker. Before handoff, examine the diff and its consumers against the component checklist. Keep documented repository exceptions explicit.

Preserve generated-file ownership, deployment constraints and deterministic initial rendering. Browser resources need explicit lifecycle cleanup. Apply project performance checks and thresholds to repeated frame, input, scroll and timer callbacks. For visual work, use [interface design maintenance](interface-design.md) alongside the repository's design notes. Inspect direct consumers before you change a shared contract. Update manifests/lockfiles and cache inputs only when the change requires them.

Keep the diff bounded to the issue and preserve unrelated working changes. For Umpire delivery, use the owning child layer and current claims under [worktrees and stacks](worktrees-and-stacks.md) and [coordination](coordination.md). Shared methods never grant additional mutation authority.

## Validate the result

Select checks from the actual diff and repository requirements. Use focused checks to diagnose, then complete all required checks before progression. Do not weaken a required suite to save time. Add regression coverage for an observable failure or contract boundary, rather than assertions that mirror the implementation.

Check combined behavior when several packages or layers interact. Route/export changes need the repository's built-output verification. Interface changes need its actual browser states and [visual evidence](screenshots.md). For documentation or skill changes, check the content, local links and diff. Validate each changed command, bundled path or host behavior with its owning procedure. Skip unrelated application builds.

Record actual results, revision, conditions, failures and skips. A hidden animation run, operation count or callback timing cannot establish presented FPS. Apply the [acceptance gates](acceptance-gates.md) before you advance Umpire work. Passing a checker alone does not fulfill HITL criteria.

## Maintain one owner for each fact

Keep reusable procedures in the skill. Keep repository paths, stack choices, commands and exceptions in the repository’s existing guides. Limit adapters to project-specific command mapping and result extraction. Link current implementations rather than copying source or maintaining another status ledger. Keep local constraints for routine edits in the agent instructions. Link each detailed procedure where the agent needs it.

When a convention changes, update its owning guide and configured review criteria together. Verify paths, commands and rule selection. A discovered recurring failure can justify a narrow skill improvement. One project-specific exception does not become a universal rule.
