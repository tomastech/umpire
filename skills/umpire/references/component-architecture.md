# Component-based architecture

Read before generating or changing interface components, their public APIs, state ownership or composition. Apply again to the completed diff before handoff or integration.

Use with [repository workflow](repository-workflow.md). The user's scope and the repository's documented architecture, framework contracts and exceptions take precedence over these defaults. This reference does not require a new framework, state store, folder scheme or refactor of unrelated code.

## Establish the component boundary

Before you write code, identify the owning feature/interface package, existing components and direct consumers. Record a short boundary plan in the existing implementation notes:

- The component's single responsibility and the behavior that stays with its parent, service or adapter.
- Its public inputs, composition slots/children and typed events or callbacks.
- The owner of each state value, required providers and external resources, with cleanup and cancellation responsibility.
- Relevant loading, empty, error, disabled, theme, motion and keyboard and focus states, plus the checks that exercise them.

Reuse an existing public component when it fits. Separate presentation, domain decisions and data access when they have different reasons to change. A simple component need not acquire a separate file or layer for each concern. Promote code to a shared package only when actual consumers and repository ownership justify it.

## Design explicit interfaces

- Keep components cohesive and loosely coupled. Hide internal state, helpers, subcomponents and styling details. Consumers use the public interface. They do not depend on private imports, a parent's or sibling's document structure, or incidental global state.
- Prefer composition over inheritance and growing configuration switches. Use children or named slots when callers need to supply a region's content. Retain ordinary data props for fixed semantic content.
- Keep inputs focused and immutable. Review the component's responsibilities if it exceeds roughly 7 to 10 props or 200 lines. Keep a cohesive component together. Count native passthrough attributes in context.
- Model mutually exclusive modes with a union or discriminated union, rather than contradictory booleans. Keep independent capabilities as separate booleans when that is the truthful contract.
- Define explicit TypeScript prop and event contracts in TypeScript projects. Use the host language's equivalent elsewhere. Export only contracts intended for consumers. Avoid `any`, vague object types and unchecked prop spreading. Native wrappers can forward narrowly typed native attributes while preserving controlled values, handlers, refs and accessible names.
- Follow existing API naming. Prefer `is`/`has`/`can` for new custom boolean props, `on` for public callbacks and `handle` for internal event handlers. Preserve native/framework names such as `disabled`, existing public compatibility and documented design-system conventions.
- Data flows down through inputs. Child events request changes from the state owner. Do not mutate parent inputs. Use explicit dependencies rather than drilling unrelated props through many layers. A documented provider or compound-component context is valid when its dependency and missing-provider behavior are clear. Do not duplicate established theme or preference providers.

## Own state and side effects

Default to presentational components that render from inputs. Keep transient interaction state with the component that owns it. Lift shared state only to the lowest common owner. Avoid mirrored or duplicated state that can become stale.

Keep remote/server state separate from interface preferences and interaction state. Reuse the repository's existing data-loading boundary instead of introducing a global store or fetching library by default. Supply resolved data to presentation where the architecture calls for it. Preserve supported server-component data loading and static-export constraints. Client lifecycle rules do not prohibit framework-supported server loading.

For the same inputs and state, rendering must be deterministic and free of unexpected side effects. Keep network mutations, subscriptions, timers and imperative DOM work out of the render path. Put effects in the appropriate lifecycle hook, controller or service adapter. Own cleanup, cancellation, stale-result protection and disposal at that boundary. Preserve prerendering and hydration and keep client-only boundaries as small as the framework permits.

## Preserve presentation contracts

Use the repository's styling system and semantic design tokens. Scope component-specific styles through its supported utilities, CSS modules or equivalent. Avoid accidental global leaks and coupling to a consumer's selector hierarchy. Documented shared styles, inheritance and theme providers remain valid contracts.

Use native semantic elements and accessible names, with ARIA where the interaction requires it. Check keyboard operation, focus visibility and movement, disabled behavior and meaningful status/error feedback. Preserve responsive layouts, each supported theme and applicable app/system reduced-motion states. Use [interface design](interface-design.md) for visual decisions and the repository's performance guide for animation or high-frequency work.

Colocate implementation, private types, scoped styles and meaningful tests according to the repository's existing naming and file layout. Do not force a component directory, barrel file or unit-test file for every component. Expose only intended components and public types through the established package exports or entry points. Keep private helpers private and preserve dependency direction.

## Apply during generation and validation

Apply the boundary plan while generating code. If the user authorizes editing workers, include this reference, the boundary plan and applicable local exceptions in their assignment. Delegation does not transfer acceptance or ownership.

Before handoff or integration, inspect the changed component and direct consumers against this checklist. Fix concrete violations in scope and record applicable exceptions with their repository source. Summarize the outcome in the existing validation/handoff record rather than creating another status document.

| Concern           | Verification                                                                                                                                                                                |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Responsibility    | Identify the component's purpose and the owners of presentation, domain logic and data access. Review its size and props before you decide whether to split it.                             |
| Interface         | Explicit typed inputs/events, composition where useful, no contradictory modes, unchecked forwarding or mutated inputs.                                                                     |
| Coupling          | Make sure that consumers use public exports and declared dependencies. Identify required providers. Remove dependencies on private document structure or incidental parent or global state. |
| State and effects | Identify one owner for each state value. Verify deterministic rendering and hydration. Run effects outside render. Test cleanup, cancellation and stale results where applicable.           |
| Presentation      | Check control semantics, accessible names, keyboard input and focus. Verify affected layouts, themes, motion settings and error states.                                                     |
| Evidence          | Report the relevant type, build, boundary and behavior checks. Identify failures, skipped checks and missing evidence.                                                                      |

Use meaningful regression coverage for behavior or a public boundary that can fail. Do not assert component size, prop count or source wording as a substitute for behavior. Follow repository-required browser/build checks and [acceptance gates](acceptance-gates.md). This checklist and a successful compile alone do not establish acceptance.
