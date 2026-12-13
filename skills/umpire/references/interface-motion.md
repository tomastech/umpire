# Interface motion and performance

Use with [interface design](interface-design.md) for animation and performance work. Read the repository's performance guide and owning motion notes before you change loops, geometry, observers, sizing, blur or scrolling. Existing budgets and approved timings take precedence over generic animation advice.

## Give motion a job

Identify the state, relationship, feedback or authored moment the motion communicates. Routine reading and task flows need prompt feedback and continuity. A portfolio study can make the artifact itself the experience. Preserve that distinction within one site.

Before you edit, identify the main motion and the feedback that supports it. Describe interruptions and the final static state. Identify what you must measure. Prefer a coherent sequence over unrelated section reveals. Do not animate every static area or add a dependency merely to make a refinement visible.

Use existing CSS, Web Animations API or renderer conventions according to sequencing and cancellation needs. Transform and opacity are useful foundations, but neither guarantees cheap rendering. Masks, filters, shadows and canvas effects need a bounded region and measured cost. Avoid casual animation of layout-driving properties. Remove temporary compositor hints when the motion stops.

## Preserve control and lifecycle

- Keep useful content available by default so failed scripts do not leave the page invisible.
- Honor both app and system motion preferences through the existing preference contract. Reduced motion must retain meaningful final states and understandable feedback. It need not preserve spatial movement.
- Exercise interruption, repeated activation, navigation, resize, theme changes and restored scroll where applicable. Do not replay a completed sequence merely because the layout changed.
- Stop unnecessary hidden/offscreen work and dispose of listeners, observers, timers, workers and animation frames under the owning lifecycle. Resume from coherent state.
- Keep layout/style measurement and registry scans out of frame loops and high-frequency input handlers. Cache geometry and refresh it at the events that invalidate it.

## Measure the bottleneck

Record comparable before and after revision, viewport, device/browser, visibility, preferences, cache/network conditions and workload. Identify whether the problem is loading, interaction latency, JavaScript, layout, paint or compositing before you choose a remedy.

Inspect critical asset sizes/loading order, font reflow, unnecessary JavaScript and layout shifts for loading problems. Do not lazy-load the primary above-fold content by reflex. For runtime problems, inspect long tasks, repeated measurements, unnecessary work and expensive paint areas. Add memoization, containment or virtualization only when the measured bottleneck and correctness constraints justify them.

Separate operation counts, JavaScript callback timings, lab loading measurements and presented frame rate. A faster callback or fewer reads does not prove higher FPS or lower GPU cost. Hidden/interrupted motion checks are skipped evidence. Preserve unresolved paint/compositing limits instead of claiming an unmeasured speedup.

After the change, rerun the relevant correctness and browser checks under comparable conditions. Confirm keyboard and responsive behavior, each supported theme, app/system reduced motion, complete endpoints and lifecycle recovery. Finish through [review and finish](interface-review.md).
