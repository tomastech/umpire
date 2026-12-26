# Interface review and finish

Use with [interface design](interface-design.md). Keep a requested critique or audit read-only unless fixes are authorized. For implementation, use the same questions to shape the change and its final check.

## Review the user experience

Before inspecting source, walk the rendered path. For each step record the expected action, visible cue, outcome and obstacle. Then inspect the implementation and browser measurements. Match each observation to a source location or measurement. Label design judgments and unverified concerns separately from confirmed defects.

Compare heading order, control labels and visual tokens with the project's guide and a named example for the same task. Check that the control's marker identifies its action, a non-color cue indicates state and the destination has a heading or result. Exercise each supported cancellation, invalid input and retry path. Record which input survives and where focus moves.

Apply each heuristic to a named action on the requested path. Do not penalize an article for lacking application help or shortcuts. Use numeric quality scores only with a documented rubric and evidence for each scored item.

This review does not require subagents. Any delegation follows the current task's authorization and [bounded subagent work](subagents.md).

## Audit the implementation

Map each affected interaction to its project verification recipe. Run those checks and the mandatory project checks. Record the test conditions for each finding.

| Dimension           | Concrete evidence                                                                                                                                                                                                                                            |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Accessibility       | Verify control semantics, accessible names and states, heading levels, landmarks and equivalent image text. Check visible focus, task-order traversal and keyboard exit from every region or dialog.                                                         |
| Reuse               | Compare the shared variant for the same role, action and states. Identify duplicate behavior, copied styles and overrides that bypass variants or tokens.                                                                                                    |
| Themes              | Check tokens and contrast in each supported theme. Exercise default, hover, focus-visible, pressed, selected, pending and disabled states where reachable. Include combinations such as selected with focus. Test theme switching if available.              |
| Responsive behavior | Use the capture matrix, affected component breakpoints and text scales from [Interface composition](interface-composition.md#diagnose-before-moving-elements). Record zoom, text scale, longest fixture, scroll bounds, hit-box dimensions and input method. |
| Interaction         | Activate rendered controls by pointer and keyboard. Record the visible response, interruption and recovery. Exercise supported touch paths and label them as synthesized or physical.                                                                        |
| Integrity           | Open links and load assets. Compare copy with approved text and displayed results with observed data. Check deployment and framework requirements. Report new and preexisting console errors separately.                                                     |
| Performance         | Compare matched workloads and report timing and lifecycle recovery separately under [motion and performance](interface-motion.md).                                                                                                                           |

Apply the project's accessibility baseline or WCAG 2.2 AA to affected interactions if none is specified. Measure each pointer target's hit box in CSS pixels. Where the WCAG AA minimum target-size criterion applies, check both dimensions against 24×24. For a smaller target, identify the applicable exception and show the supporting measurements, including neighboring targets for the spacing exception. Treat 44×44 as a comfort goal unless the project requires it. A mobile viewport alone establishes layout only.

## Stress the states the product can encounter

- Use approved content plus a title that wraps, a missing image, zero results, an unbroken URL wider than its container and enlarged text. Check wrapping and flex or grid minimum sizes before truncating. Keep the values needed to identify a record and complete the task accessible by keyboard and pointer.
- For asynchronous actions, record the owning view or session, individual request or attempt, and event invalidating each response. Show progress at dispatch. Display success only for the current confirmed request. Exercise failure, cancellation, repeat activation and late results from superseded requests. Check that late results cannot replace a newer outcome. Preserve permitted input when correction or retry is available.
- Test offline and timeout for network actions. Test denied access for operations that require permission. Offer recovery only through features the product implements.
- For custom drag and slider controls, start inside the handle and release beyond the drag region or track. Exercise a second pointer, pointer cancellation, lost capture and blur. After each case, verify the next gesture works without reload. Check vertical scrolling outside the handle and after each interaction ends.
- Disable scripting, fonts and optional browser APIs separately. Check visible fallback text, labels and content for overlap or clipping. Verify zoom, glyph coverage, text direction and wrapping for supported writing systems. Test translation or RTL when supported or requested.
- Check keyboard focus at the disclosure trigger, invalid field, destination heading and overlay target according to the interaction contract. Verify focus restoration after dismissal. Match each control's accessible name to its visible label or icon action. Confirm a written result or equivalent non-color cue after activation.

## Triage and finish

Use the project's severity rubric. Without one, order confirmed findings by user harm, then blocked acceptance, source path and line. For authorized fixes, address blocked tasks, misleading status and inaccessible controls first. Next fix missing recovery and state feedback. Then address hierarchy, responsive layout and shared-component consistency. Treat a change as cosmetic only when it leaves these behaviors intact.

For each actionable finding record severity, location, triggering state, observed behavior, user impact and a concrete correction. Cite standards only when the criterion applies. Identify verified behaviors the change must preserve. Group repeated cosmetic findings by shared cause after functional findings.

After authorized fixes, replay the full path with each supported input method. Compare [screenshots](screenshots.md) from matched states on the baseline and reviewed revisions. Run required repository checks and inspect the final diff for unrelated changes. Restore prior browser settings. Stop only processes and release only resources created for this review.

Recheck findings from a different or unknown revision against current source and render before treating them as open. Record passes, failures, skipped states and limits. Automated checks alone cannot establish visual quality or complete accessibility. Missing required evidence blocks acceptance under Umpire's gates.
