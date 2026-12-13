# Interface composition

Use with [interface design](interface-design.md) for layout, typography and copy changes inside an established identity.

## Diagnose before moving elements

Inspect the actual page and its shared components. Identify the primary reading or task path, which items belong together, the intended density and what must change across widths. Compare repeated roles across nearby pages before inventing a local solution.

- Blur the view or look at it with your eyes partly closed. Make sure the primary element, supporting element and major groups remain distinct.
- Group related items by proximity before you add containers. Use repeated cards or columns for equivalent content.
- Contrast tight internal spacing with generous separation between groups. Use the existing grid, spacing scale and container roles.
- Check optical alignment as well as mathematical alignment. Compare rendered edges, baselines and control geometry to named neighboring references.
- Adapt structure to priority: reflow, collapse or reorder deliberately. DOM reading order and keyboard focus order must remain coherent with the visual order.

Test the page in narrow, intermediate and wide containers. Check enlarged text, long titles and missing content. Test any fixed or overlaid elements that affect the page. Fix unwanted horizontal overflow without clipping meaningful content or focus rings. Small visible marks can have larger interaction targets.

## Typography

Keep approved families and roles unless identity replacement is in scope. Establish hierarchy through size, weight, space and tone together. Do not add a family or arbitrary size to compensate for weak grouping.

- Compare heading, body, label, metadata and data roles at a glance. Use the same style for the same role across pages and states.
- Inspect line length and leading using real copy. Roughly 45 to 75 characters is a useful prose diagnostic, not a reason to override documented editorial measures.
- Check long headings, narrow columns, font fallback and loading, missing weights, zoom and text scaling. Reserve image and media space to prevent disruptive layout shift.
- Balance short headings where useful. Put a manual line break between phrases. Test it at every supported width. Do not force desktop line breaks onto a phone.
- Use tabular numerals, code typography and metadata styles when the content benefits. Preserve the site's established annotation language.
- Load only needed font assets and weights through the existing framework conventions. Verify fallback behavior rather than assuming a declared loading strategy prevents reflow.

## Color, imagery and copy

Use existing semantic tokens and preserve their meanings across themes. Inspect text, controls, focus and selected/disabled states on their backgrounds. Color must not be the sole carrier of meaning. Check text contrast against the applicable standard. WCAG AA requires at least 4.5:1 for ordinary text and 3:1 for large text.

Keep artwork, icon family, stroke, sizing, aspect ratio and optical alignment coherent. Reuse approved assets and useful alternative text. Use an image or diagram only if it explains the subject.

Give each control a label that names its action. State the outcome in feedback. In an error message, explain the problem and the next action. Preserve factual claims and established terminology. Make empty states useful without inventing capabilities, testimonials, statistics or content. Pages for reading need real prose and an ordered heading structure under the repository's page-introduction contract.

## Verify the result

Inspect the complete affected path at its representative sizes in each supported theme. Confirm clear hierarchy, natural grouping, intentional rhythm, readable text, usable targets and agreement between visual, reading and focus order. Report concrete locations and conditions for remaining defects. A bare claim that the layout is responsive is insufficient.

Finish with [review and finish](interface-review.md).
