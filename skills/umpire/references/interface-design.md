# Umpire interface design

Start with the user's task and the rendered interface. Use the [project profile](project-profile.md) to find the affected component's fixtures and verification commands. Apply every method below that matches the observed problem.

## Establish the visual authority

For Umpire branding, preserve the original holographic prompt as provenance for the frontal color study. Keep the black and white studies and wordmark separate. Use the bundled yellow mascot for current UI instructions.

1. Check the project profile and component instructions. Start with the approved design guide for the affected page or the explicitly named reference. Next use the component catalog variant, then the equivalent control on the current page. Match role, action and state. Trace the rendered example to its source. For a new page, inspect the shared library and starter.
2. Before editing, identify which component, public variant or composition option already provides the required behavior. Reuse its layout utilities, shared styles, theme provider and semantic color, spacing and typography tokens.
3. If an option lacks a required behavior or state, name the option and the gap. Extend only the missing behavior. Preserve existing callers' defaults unless changing them is in scope. For a shared default change, list all consumers and verify each distinct rendered configuration. Introduce a new component, style or token only for a gap the existing options cannot cover.
4. Include the guide, rendered example and reuse decision in each editing assignment. List the project's appearance choices. Before handoff, [check the same fixture](interface-review.md#audit-the-implementation) at the same size and state in each explicit theme. If **System** is available, check it in both light and dark mode. Compare role tokens and behavior with the reference. Record unverified states and consumers with the evidence.

Refinement preserves factual copy, behavior, visual identity and unrelated areas. Obtain redesign scope before replacing established type families, semantic color mappings, motifs or default component geometry. Follow the specific brief and project rules before generic aesthetic advice. Resolve conflicts that affect the requested outcome before changing the disputed element.

Choose the goal from the actual content and task. An article and an interactive study on the same site can serve different goals.

| Goal                | Design priority                                                                                                           |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Decide and act      | Group the outcome heading, evidence and named action in the decision section, in that order.                              |
| Complete a task     | Repeat labeled controls in step order. Show each confirmed result in the task's status region.                            |
| Read and understand | Use the project's title and section roles, prose column width and article navigation slot.                                |
| Explore the work    | Put the artifact first in the content region. Keep labeled controls in the artifact's toolbar without obscuring the work. |

## Select the relevant method

| Task            | What to establish                                                                                                                                                                         | Umpire guide                                                                                                        |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Layout          | Keep the full primary action and focus indicator reachable in normal flow. Require persistent visibility only if the page contract specifies it. Match reading and focus order on reflow. | [Layout and grouping](interface-composition.md#diagnose-before-moving-elements)                                     |
| Typography      | Match each type role to its token. Check clipping and overlap with long fixture text and enlarged text.                                                                                   | [Typography](interface-composition.md#typography)                                                                   |
| Design critique | For each step, identify the expected action, visible label, resulting status and missing or conflicting cue.                                                                              | [Review the user experience](interface-review.md#review-the-user-experience)                                        |
| Technical audit | Check the implementation and each reachable state of the affected controls against the evidence table.                                                                                    | [Audit the implementation](interface-review.md#audit-the-implementation)                                            |
| Resilience      | Match empty, loading, failure and interruption states to actual events. Exercise each recovery path.                                                                                      | [Stress the states](interface-review.md#stress-the-states-the-product-can-encounter)                                |
| Final polish    | Apply the triage order in the review guide. After authorized fixes, replay the affected path.                                                                                             | [Triage and finish](interface-review.md#triage-and-finish)                                                          |
| Motion          | Name the transition's purpose and inspect its endpoint after interruption and with reduced motion.                                                                                        | [Motion](interface-motion.md#give-motion-a-job) and [lifecycle](interface-motion.md#preserve-control-and-lifecycle) |
| Performance     | Measure the same operation before and after the change with the same workload and test conditions.                                                                                        | [Measure the bottleneck](interface-motion.md#measure-the-bottleneck)                                                |

Before editing, name the user outcome and the element intended to receive attention first by region, role and visible text. List the content, behaviors, defaults and breakpoint rules to preserve. Identify the owner of any affected shared component. List the states and viewport sizes to test.

Distinguish a missing token, a local override, a mismatch between roles and a shared component defect. If a caller violates the contract, fix that caller. If the shared definition violates the contract, fix that definition and recheck consumers.

Group observations on one render while revision, fixture, viewport, theme, preferences and interaction state remain unchanged. After editing, replay the path and record the changes. Use [screenshot comparisons](screenshots.md) for visual claims and the project's [executable verification recipe](executable-verification.md) for behavior it exercises.

When an approved design rule changes, update the owning guide and its links to implementation files. Keep exact implementation values in source.
