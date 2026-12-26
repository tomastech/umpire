# Interface composition

Use with [interface design](interface-design.md) for layout, typography and copy changes that preserve the project's visual identity.

## Diagnose before moving elements

Inspect the running page and shared components. Record the entry point, ordered user steps and completion signal. For each task or record, identify its label, controls and feedback. Compare row height, gaps and items per row with the same component elsewhere in the workflow.

- Identify primary and secondary elements by type role or position. Match each group to its heading and content region. If you blur the view to explore hierarchy, verify the result on the unmodified page.
- Place each label and status closer to its own control than to neighboring controls. Use the existing grid and spacing scale before adding containers. Separate groups by more than their internal gaps unless the guide specifies equal spacing.
- Reuse the record component for repeated records. In comparisons, align matching fields by column. Compare text baselines, visible icon edges and control bounds with a named neighbor. Preserve the icon set's optical offsets.
- Apply the component's breakpoint rules. Wrap in source order unless the project calls for collapse or reordering. Match DOM order to the visible reading sequence. Check focus order, including arrow-key navigation inside composite controls.

Record the rendered container width at the project's capture sizes or the standard screenshot sizes. Test both sides of each affected container breakpoint. Use a wrapping title, an unbroken string wider than its column and a missing optional field. Use the project's specified scales. If none are specified, check 200% browser zoom, then restore normal zoom and check 200% text enlargement separately. Record unsupported controls and unverified scales.

Scroll past each sticky threshold and open each overlay. Verify that focused controls and close actions remain unobscured. Confine horizontal scrolling to documented scroll regions. Keep page content and focus indicators inside the viewport or reachable within those regions. Measure each hit box separately from the visible glyph.

## Typography

Preserve approved families and type roles unless the user requests an identity change. Apply each role's size, weight, line height, spacing and text color together. Correct grouping through spacing before changing typography.

- Compare headings, body text, labels, metadata and data with the corresponding role tokens across pages and states. Use approved copy or representative synthetic text in the supported language and format.
- Measure complete lines of prose. Flag lengths outside 45–75 characters for review only. Use the project's documented editorial limits for acceptance.
- Test long headings and narrow columns at the required zoom and text scales. Use the heading's wrapping rule. If the design specifies a manual break, put it between phrases. Check every supported layout and remove desktop-only breaks on phones.
- For aligned numeric columns use tabular figures. Apply the project's code style to literals and metadata style to record attributes. Match each annotation's marker, label syntax, placement and type role.
- Load only the font faces needed by supported roles, states and languages through the project loader. Delay and then block the font request. Check fallback glyphs, wrapping, missing weights and control geometry in both cases.
- Reserve media dimensions or aspect ratio before load. Compare adjacent content positions before and after each asset loads.

## Color, imagery and copy

Use the project's semantic tokens in each theme. Check foregrounds against their rendered backgrounds in every reachable state, including hover, focus, press, selection, pending and disabled. Give each status a text or shape cue that works without color.

Use the project's accessibility standard, version and level. If none is specified, apply WCAG 2.2 AA to the affected interactions. Report only the criteria tested. Never infer whole-product conformance from these checks. Under WCAG AA, use at least 4.5:1 for ordinary text and 3:1 for large text where the contrast criterion applies. Classify size, weight and exceptions under the applicable version.

Reuse the approved artwork and icon set. Match stroke, size token, intrinsic aspect ratio and baseline offset. Add an image or diagram only if it conveys a fact, relationship or step. Describe information missing from adjacent text in the alternative text. Use empty alt text for decorative images.

Label each control by action, including icon-only controls. While an action is pending, show progress. After confirmation, name the action, target and result. In an error message, identify the problem and the next supported step. For empty results, name the absent records and current scope. Offer a recovery action only when the product supports it.

Preserve factual claims and project terminology. Never invent capabilities, testimonials, statistics or page content. Start reading pages with the project's page introduction. Use approved prose and nest subsection headings one level below their parent.

## Verify the result

Walk the affected path at the capture sizes and any width that reproduces a defect, in each supported theme. Compare type roles, group gaps, wrapping, contrast, target bounds and reading and focus order with the reference. For each remaining defect, record the route, control, viewport, theme, input sequence and observed failure.

Finish with [review and finish](interface-review.md).
