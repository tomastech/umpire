# Interface motion and performance

Use with [interface design](interface-design.md) for animation and performance work. Before changing loops, geometry, observers, sizing, blur or scrolling, read the project's performance guide and the component's motion notes. Record the approved timing tokens and budgets. Resolve conflicting requirements before changing timing.

## Give motion a job

For each transition, name the triggering event, affected element, animated property, starting and ending values, timing and cancellation result. Identify the state change, relationship or feedback the motion communicates. For a commissioned sequence, identify the subject and approved scene boundaries.

Acknowledge input on activation. For asynchronous work, show the pending state and retain the selection and focus until completion or cancellation. Use the artifact's authored sequence where the brief makes the artifact the primary experience. Keep task controls independently operable.

Before editing, identify the claim to test, metric, unit, collection method, workload and applicable budget. Map each reveal to a preceding state, trigger and endpoint. Omit reveals unrelated to a task or approved sequence. Do not animate every static area or add a dependency just to make a refinement visible.

Reuse the project's CSS, Web Animations API or renderer when it supports the required ordering, cancellation and endpoint. Record a missing capability before switching. Use the existing transform or opacity pattern where it represents the change. Measure the result. Neither property guarantees low rendering cost.

Animate layout dimensions only when the transition requires reflow. Measure the layout cost against the project's budget. For masks, filters, shadows and canvas effects, identify the painted bounds relative to the owning element. Compare paint and compositing with the effect enabled and disabled. Remove temporary compositor hints on completion, cancellation, replacement and teardown.

## Preserve control and lifecycle

- With scripts disabled, verify that primary text, fallback media and static navigation appear without a motion trigger.
- Follow the project's app and system motion precedence. Without a project rule, reduce motion whenever either setting requests it. Both conflicts have the same outcome. App normal with system reduced means reduced motion. App reduced with system normal also means reduced motion. When both agree, use their shared setting. Test all supported combinations and record the effective preference. Preserve the final content, selection, outcome text and focus target without requiring spatial movement.
- Trigger repeated activation, navigation, resize, theme changes and restored scroll during and after each supported sequence. Check the destination state and replay count.
- Pause drawing when the document is hidden or the target leaves its visible region. Preserve required nonvisual state updates. Dispose of listeners, observers, timers, workers and frame requests when their owner ends.
- Follow the project's resume rule. Without one, resume unfinished sequences from saved progress, keep completed sequences at their final state and advance live clocks by elapsed time. Layout changes alone must never restart a completed sequence.
- Keep layout and style measurements and registry scans out of frame loops and repeating pointer, scroll, wheel and touch-move handlers. List the events that invalidate cached positions or dimensions. Refresh affected measurements before the next dependent calculation.

## Measure the bottleneck

Record both revision IDs. Match viewport, device, browser version, visibility, preferences, cache, network, input sequence, workload and sampling window. Report mismatches as comparison limits.

Use the agreed performance budget and method. Without a budget, collect three matched 10-second traces of the same interaction per revision. Report median and 95th-percentile (p95) frame time for each revision. If frame timing is unavailable, state the gap. Do not invent a release threshold.

- For loading issues, identify requests required to display the first viewport. Record transfer sizes, start order, completion times, font reflow and layout shifts. Verify the primary visible content loads without a scroll trigger.
- For interaction latency, use a trace to identify long tasks, repeated geometry reads, work on unchanged inputs and paint durations by region. Check whether the delay comes from script, layout, paint or compositing.
- Before removing code, confirm that required behavior still works without it. Use memoization, containment or virtualization only when a trace ties that operation to the delay. Verify the measured improvement and affected behavior before retaining the change.

Report operation counts, JavaScript callback timings, lab loading measurements and presented frame rate separately. Never infer higher FPS or lower GPU cost from callback duration or read counts. If a hidden or interrupted sample cannot establish continuous playback, mark that measurement skipped. Report intentional cancellation and recovery checks separately. Keep unmeasured paint and compositing costs explicit.

After editing, rerun the same workload, affected behavior checks and required browser journeys. Confirm keyboard input, responsive layout, each theme, reduced motion, endpoints and lifecycle recovery. Record untested conditions. Finish through [review and finish](interface-review.md).
