# Umpire interface design

Start with the user task and inspect the current interface. Choose the Umpire method below that addresses the observed problem. Use the [project profile](project-profile.md) to find the component's fixtures and verification commands. The project's design notes define its visual identity, tokens and component contracts.

## Establish the visual authority

1. Find the design or style guide for the affected surface. Check the project profile, component instructions and component catalog. Inspect the rendered page and trace a comparable control to its source. If the project has no guide, follow the nearest consistent examples. For a new surface, check the shared library and starter.
2. Identify what you can reuse before editing. Start with the existing component, its public variants and composition options. Reuse its behavior, layout utilities and shared styles. Follow the surface's theme provider and semantic tokens for colors, spacing and typography. A value copied from one theme can break another.
3. If an existing option falls short, name the closest match and the missing behavior or state. Make the smallest compatible extension. Check other consumers when you change a shared default. Add a new component, style or token only for the remaining gap and follow the project's conventions.
4. Include the guide, example and reuse decision in any editing assignment. Before handoff, [check the rendered result](interface-review.md#audit-the-implementation) against the reference in each supported theme. Record any unverified states with the existing evidence.

Distinguish refinement from redesign. Refinement preserves established identity, factual copy, behavior and unrelated areas. Replacing that identity needs redesign scope. A user's specific brief and documented project choices take precedence over generic aesthetic advice. Do not impose bans on established fonts, annotations, grids, geometry or other intentional motifs.

Identify the visitor's goal for the page or component:

| Goal                | Design priority                                         |
| ------------------- | ------------------------------------------------------- |
| Decide and act      | Clear value, evidence and primary action                |
| Complete a task     | Predictable controls, scanability and visible outcomes  |
| Read and understand | Editorial hierarchy, measure and navigation             |
| Explore the work    | Let the artifact lead. Keep supporting controls legible |

A portfolio article and an interactive study can need different treatment within one identity. Choose from actual content and use rather than a category template.

## Select the relevant method

| Task            | What to establish                                                                                        | Umpire guide                                                                                                        |
| --------------- | -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Layout          | The primary action stays visible and the reading order makes sense as the layout reflows.                | [Layout and grouping](interface-composition.md#diagnose-before-moving-elements)                                     |
| Typography      | Headings, labels and body text remain distinguishable with real content and enlarged text.               | [Typography](interface-composition.md#typography)                                                                   |
| Design critique | Walk the user's path and identify where hierarchy, wording or feedback makes the next step unclear.      | [Review the user experience](interface-review.md#review-the-user-experience)                                        |
| Technical audit | Examine the rendered controls and their implementation for specific defects in the affected states.      | [Audit the implementation](interface-review.md#audit-the-implementation)                                            |
| Resilience      | Exercise the relevant empty, loading, error and interrupted states and verify recovery.                  | [Stress the states](interface-review.md#stress-the-states-the-product-can-encounter)                                |
| Final polish    | Resolve the findings in order of user impact and replay the affected path.                               | [Triage and finish](interface-review.md#triage-and-finish)                                                          |
| Motion          | Identify what the transition communicates and examine its endpoint after interruption or reduced motion. | [Motion](interface-motion.md#give-motion-a-job) and [lifecycle](interface-motion.md#preserve-control-and-lifecycle) |
| Performance     | Measure the bottleneck before and after you change it under comparable conditions.                       | [Measure the bottleneck](interface-motion.md#measure-the-bottleneck)                                                |

Before you edit, identify the user outcome and the most prominent element. State what must stay fixed. List the states and viewport sizes to test. Resolve the owner of shared components before you change a shared component to fix a local issue. Distinguish missing tokens, one-off implementations, conceptual mismatches and local defects. Fix the cause at its narrowest correct boundary.

Batch related checks on the same render. After you edit, replay the affected path and record what changed. Use [screenshot comparisons](screenshots.md) for visual claims and the project's [executable verification recipe](executable-verification.md) for behavior it can exercise.

When a decision changes, update its owning design note and source map. Keep exact implementation values in source. Avoid another competing design system.
