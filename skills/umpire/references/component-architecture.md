# Component-based architecture

Read before generating or changing interface components, their public APIs, state ownership or composition. Apply again to the completed diff before handoff or integration.

Use with [repository workflow](repository-workflow.md). The user's scope and the repository's documented architecture, framework contracts and exceptions take precedence over these defaults. This reference does not require a new framework, state store, folder scheme or refactor of unrelated code.

## Establish the component boundary

Before you write code, identify the owning feature or interface package, existing components and direct consumers. Record the following boundary plan in the existing implementation notes. Mark unused fields as inapplicable.

- The component's single responsibility and the behavior that stays with its parent, service or adapter.
- Its public inputs, composition slots/children and typed events or callbacks.
- The owner of each state value, required providers and external resources, with cleanup and cancellation responsibility.
- Each reachable loading, empty, error, disabled, theme, motion, keyboard and focus state. For each, record the trigger, visible text or marker, available inputs, focus target and check.

Reuse an existing public component if its API supports the required content, interactions, semantics and themes. Record any gaps before extending it. Identify who owns each domain decision and external read. Keep these out of rendering when their contracts change independently. A component needs no separate file or layer for each concern. Before promoting code to a shared package, name the current consuming packages and shared owner. Keep single-package behavior local.

## Design explicit interfaces

- Give the component one public responsibility. Hide internal state, helpers, subcomponents and styling details. Consumers use only declared inputs, events, slots and documented providers. Exclude private imports, dependencies on a parent's or sibling's document structure and incidental global state.
- For caller-defined regions, use children or named slots. For fixed semantic content, use typed inputs. Preserve existing framework contracts.
- Keep inputs immutable. Review the component's responsibilities when it has at least 8 explicitly declared props or at least 200 nonblank implementation lines. Exclude inherited passthrough attributes. These thresholds trigger review only. Keep the component together if it still has one responsibility.
- Model mutually exclusive modes with a union or discriminated union, rather than contradictory booleans. Keep independent capabilities as separate booleans when that is the truthful contract.
- Define explicit TypeScript prop and event contracts in TypeScript projects. Use the host language's equivalent elsewhere. Export only contracts intended for consumers. Declare each consumed field's name, type and optionality. Validate unknown external values before reading those fields. Avoid `any` and unchecked prop spreading. Native wrappers can forward narrowly typed native attributes while preserving controlled values, handlers, refs and accessible names.
- Preserve existing API naming, native and framework names such as `disabled`, public compatibility and documented design-system conventions. Where no convention exists, use `is` for state, `has` for possession and `can` for permitted actions. Use `on` for public callbacks and `handle` for internal event handlers.
- Data flows down through inputs. Child events request changes from the state owner. Do not mutate parent inputs. Identify components that only forward unrelated values. Use an existing provider or slot when the repository defines one for that dependency. A provider or compound-component context must document its dependencies and missing-provider behavior. Do not duplicate established theme or preference providers.

## Own state and side effects

Render presentation from inputs. Keep transient interaction state in its sole reader and updater. If several components share the state, move the single writable value to their lowest common owner. Do not mirror the same value in separate stores.

Keep remote/server state separate from interface preferences and interaction state. Reuse the repository's existing data-loading boundary instead of introducing a global store or fetching library by default. Supply resolved data to presentation where the architecture calls for it. Preserve supported server-component data loading and static-export constraints. Client lifecycle rules do not prohibit framework-supported server loading.

Rendering the same inputs and state must produce the same result. Keep network mutations, subscriptions, timers and imperative DOM work out of the render path. Tie each effect to one documented trigger. Name the lifecycle hook, controller or service adapter that starts it, cancels work, rejects stale results and disposes resources. Preserve prerendering and hydration. Put the client boundary around the smallest supported subtree containing the browser-only operation. Preserve server-renderable siblings.

## Preserve presentation contracts

Use the repository's styling system and semantic design tokens. Scope component-specific styles through its supported utilities, CSS modules or equivalent. Avoid accidental global leaks and coupling to a consumer's selector hierarchy. Documented shared styles, inheritance and theme providers remain valid contracts.

Use native semantic elements and accessible names, with ARIA where the interaction requires it. Check keyboard operation, visible focus, focus movement and disabled behavior. Show the operation result as text beside its control or in the established status region. Give the recovery action on failure. Preserve responsive layouts, each supported theme and applicable app and system reduced-motion states. Use [interface design](interface-design.md) for visual decisions and the repository's performance guide for animation or high-frequency work.

Colocate implementation, private types, scoped styles and tests according to the repository's naming and file layout. Test the changed public interaction and assert its observable result. Add a failure or recovery assertion when the contract defines one. Do not require a separate directory, barrel file or unit-test file for every component. Expose only intended components and public types through established package exports or entry points. Keep private helpers private and preserve dependency direction.

## Apply during generation and validation

Apply the boundary plan while generating code. If the user authorizes editing workers, include this reference, the boundary plan and applicable local exceptions in their assignment. Delegation does not transfer acceptance or ownership.

Before handoff or integration, inspect the changed component and direct consumers against this checklist. Fix concrete violations in scope and record applicable exceptions with their repository source. Summarize the outcome in the existing validation/handoff record rather than creating another status document.

| Concern           | Verification                                                                                                                                                                                |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Responsibility    | Identify the component's purpose and the owners of presentation, domain logic and data access. Review its size and props before you decide whether to split it.                             |
| Interface         | Verify typed inputs and events, slots or children for caller-defined regions and typed data for fixed content. Reject contradictory modes, unchecked forwarding and mutated inputs.         |
| Coupling          | Make sure that consumers use public exports and declared dependencies. Identify required providers. Remove dependencies on private document structure or incidental parent or global state. |
| State and effects | Identify one owner for each state value. Verify deterministic rendering and hydration. Run effects outside render. Test cleanup, cancellation and stale results where applicable.           |
| Presentation      | Check control semantics, accessible names, keyboard input and focus. Verify affected layouts, themes, motion settings and error states.                                                     |
| Evidence          | For each affected component, list the triggered type, build, boundary and behavior checks with results, revision, skipped checks and missing evidence.                                      |

Exercise each changed public boundary with a triggering input and an observable result. For a regression, verify the assertion detects the original failure. Component size, prop count and source wording cannot establish behavior. Follow repository-required browser and build checks and [acceptance gates](acceptance-gates.md). This checklist and a successful compile alone do not establish acceptance.
