# Interface review and finish

Use with [interface design](interface-design.md). Keep a requested critique or audit read-only unless fixes are authorized. For implementation, use the same questions to shape the change and its final check.

## Review the user experience

First inspect the rendered user path and record the design assessment. Then inspect source and measurable browser evidence. Keeping these observations separate reduces anchoring. Synthesize them before recommending changes. This method does not require subagents. Any delegation follows the current task's authorization and [bounded subagent work](subagents.md).

See whether the hierarchy, language and visual design fit the product. Make sure that users can recognize controls, see the current state and navigate consistently. Check how users control actions, avoid errors and recover. Apply only relevant heuristics. Do not penalize an article for lacking application help or shortcuts. Avoid unsupported numeric quality scores.

## Audit the implementation

Inspect the source and run the relevant checks on the same user path. Record the conditions for each finding.

| Dimension           | Concrete evidence                                                                                                                                    |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Accessibility       | Semantic controls, accessible names/states, ordered headings, landmarks, useful alternatives, visible focus, logical tab order and no keyboard traps |
| Reuse               | Compare with the closest shared component. Check for duplicate behavior, copied styles and overrides that bypass variants or tokens.                 |
| Themes              | Check tokens and contrast in each supported theme, including focus, hover, selected and disabled states. Test theme switching where available.       |
| Responsive behavior | Narrow/intermediate/wide layouts, zoom, long copy, overflow, target geometry and input behavior                                                      |
| Interaction         | Real activation, keyboard alternatives, visible outcomes, touch where supported and recovery after interruption                                      |
| Integrity           | Working links/assets, accurate copy, framework/deployment constraints, no console errors or misleading state                                         |
| Performance         | Actual loading/rendering costs and lifecycle behavior under [motion and performance](interface-motion.md)                                            |

WCAG AA target sizing is generally 24×24 CSS pixels or an applicable exception, including sufficient spacing. A 44×44 target is a useful comfort goal, not the AA threshold. Evaluate geometry in context. A mobile viewport proves layout only. Record whether gesture evidence used synthesized touch or physical hardware.

## Stress the states the product can encounter

- Use real content plus long titles, missing images, empty results, long URLs and enlarged text. Check wrapping and flex/grid minimum sizing before you use truncation. Do not hide essential content.
- Where asynchronous work exists, exercise loading, success, failure, cancellation, repeated activation and stale results. Keep progress and final state honest. Preserve user input after recoverable failures.
- Test offline, timeout and permission-limited paths only where the feature has those dependencies. Offer recovery supported by the actual product rather than adding backend behavior to a static site.
- On custom drag or slider controls, exercise release outside, a second pointer, pointer cancellation, lost capture and blur. The next interaction must work without reloading. Keep ordinary page scrolling available.
- Preserve readable fallback content when scripting, fonts or optional browser APIs fail. Respect user zoom and relevant text/script handling. Test translation or RTL only when part of supported content or scope.
- Confirm focus remains visible and sensible after disclosures, validation, route changes and overlays. Every applicable control state needs an understandable name and outcome.

## Triage and finish

Fix blocked tasks, misleading status and inaccessible controls first. Next address missing recovery behavior and states the interface fails to show. Then examine the visual hierarchy, responsive layout and consistency with shared components. Leave cosmetic changes until the task works across the affected views.

For each actionable finding, record severity, location, triggering state, observed behavior, user impact and a concrete correction. Separate verified defects from design judgments and untested concerns. Cite standards only when their actual criterion applies. Report strengths worth preserving and keep minor polish findings proportionate.

After authorized fixes, walk the full path again with relevant mouse, keyboard and touch input. Check [screenshots](screenshots.md) from the running product at comparable revisions and states. Run the repository's required checks. Inspect the final diff for unrelated changes. Restore temporary browser preferences and owned resources.

An old critique describes an earlier revision. Recheck it against current source and render before you treat its findings as open. Record actual passes, failures, skipped states and limits. A clean automated check is neither a visual verdict nor proof of complete accessibility. Required missing evidence still blocks acceptance under Umpire's gates.
