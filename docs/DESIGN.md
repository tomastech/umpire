# Umpire interface design

Use the bundled Archivo fonts. Pair the mascot with the wordmark in the dashboard masthead and with **Umpire delivery** in the inspector. Use the wordmark in the inline card header. Use solid theme surfaces behind text, controls and evidence. Keep grain and halftone inside the supplied illustrations. Separate each dashboard and inspector masthead with a 2px solid `--line` rule. [Product direction](PRODUCT.md)

## Dashboard

![The Umpire dashboard with five tasks across four illustrated lanes](../plugin/assets/umpire-dashboard.png)

Place the yellow mascot and wordmark at the left of the masthead. At right, show **New task** when available, then **Quick search** and **Dashboard settings**. Use `space-between` with a 1.5vw gap and no intervening content. At 880px or less, allow wrapping with a 6px gap.

Below the masthead, show project and sprint scope, completion counts and progress bar, then the team filter. Center the assignee controls vertically with 8px gaps and keep focus outlines unclipped. At 720px or less, give the project and scope controls their own full row.

Place **Board**, **Overdue**, **Upcoming** and **Archive** in that order before the workload filters. Size Board and its count at 1.28em, or 1.14em at 880px or less, regardless of selection. Use 1em labels and 0.86em counts for the other views. Fill the pressed view with vermilion and its count badge with paper. At 540px or less, arrange the views in two equal columns above the filters.

On the local browser dashboard, place **Verification library** beside the workload views as a separate dialog button. At 540px or less give it its own row. Opening the library keeps the board filters and scroll position. Show the tested build, time and result beside each guide. Keep the suite controls visible while the list scrolls.

Open the full-width calendar below the filters and above the board heading. Hide the calendar in Overdue and Upcoming. Show the Monday–Sunday range after the calendar count. When **Show on board** is checked, repeat the range in the board heading. Otherwise show "All dates, including unscheduled". Center today's local day number in a `--yellow` circle with `--black` text. Keep the weekday outside the circle. Hatch Saturday and Sunday cells at 135° with a repeating 10px clear band and 1px of 45% ink.

Align four equal-width lanes at the top. Set the grid gap to `clamp(5px, 0.55vw, 9px)`. Put the stage name at the left of each heading and the count at its top right, including zero. Center each illustration at the bottom using that lane's `--art-height` and `--art-crop`. Reserve `--art-space` after the cards, or 80cqw in an empty lane. Keep pointer events off the artwork.

| Stage        | Background token | Light     | Dark      | Printmaker illustration                |
| ------------ | ---------------- | --------- | --------- | -------------------------------------- |
| Ready        | `--lane-ready`   | `#FCF2E2` | `#312C25` | Letterpress blocks                     |
| In progress  | `--cobalt`       | `#014BB0` | `#014BB0` | Ink roller                             |
| Needs Review | `--pink`         | `#FCA1BD` | `#FCA1BD` | Clipped proofs with registration marks |
| Done         | `--done`         | `#006C4C` | `#8DE6BD` | Stamp and checkmark                    |

At 720px or less, keep all four lanes. Give `.kanban` a minimum width of 660px and confine horizontal board scrolling to `#groups`. When grouped by assignee, show the group disclosure and total above four lanes. Keep stage counts, hide artwork and set a 150px minimum lane height.

Each task card is a button that opens the detail drawer. Use a `--surface` fill, 1.5px solid `--line` border and 6px radius. On enabled hover, add a 1px inset `--ink` ring. On keyboard focus, show a 3px solid `--lane-ink` outline with a 2px offset. Check the outline in all four lanes in both themes.

- Put the type marker and key first, then **Blocker** for open blocked work and the priority when set. Show the ⠿ grip last only when the board allows moves and the record is editable. Omit the grip in Archive, on milestones and on merged PRs.
- Place the title below the key row. Use Archivo at 1.16em, weight 730 and line height 1.06.
- In the footer, show the available labels, due date, sync state, points and assignee independently. Prefix past dates on open items with **Overdue**. Give the avatar its owner's full name.

[Dashboard styles](../runtime/ui/dashboard.css) · [Stage and card rendering](../runtime/ui/dashboard-board.ts)

## Inline cards

Start the work-item view with the wordmark and static loading placeholders. Keep the dashboard controls hidden until the host explicitly requests project selection. Show a failed or cancelled load in the same inline view.

Use the shared card surface for an empty **Needs you** inbox. Keep **Recent responses** inside the card when history exists. Show whether a reply can reach chat before the user responds. If the host cannot send it, keep the saved decision visible and show how to resume in chat.

Show the 52px wordmark in the first header only. Place the record type and key beside the written state badge. For open issues with a planning stage, use `stageLabels[stage]`. Otherwise capitalize the record state. For PRs, **Merged** takes precedence and an open draft reads **Draft**.

Keep the reference, state, title, action request, contacts and links visible above **Details**. For open blocked records, show the first known blocker title and remaining count. If no title is available, show the total. Preserve the spelling and case of names and branches.

Use `--yellow` fill and `--black` text and border for the record link. Omit the link without a target. Keep **Details** transparent. Underline either action on hover. The chevron points right when collapsed and down when expanded.

**Details** toggles the metadata and description. Hide the toggle when both are empty. Start batches and closed or merged cards collapsed. Expand a single open card with details. Preserve the user's selection on refresh. When collapsing a region that contains focus, return focus to **Details**. [Inline card rendering](../runtime/ui/inline-card.ts)

Leave 12px between adjacent inline cards (`.inline-card + .inline-card`). Use 17px titles, 14px body text and 12px metadata. Leave 4px above captions and contacts and 8px between header rows. The shared metadata grid uses 3px row and 12px column gaps. Only the metadata grid inside a card (`.inline-content > .widget-metadata`) uses a 4px row gap and a 16px column gap.

| Workload summary placement                             | Required gap                                        |
| ------------------------------------------------------ | --------------------------------------------------- |
| Above planning (`#planning`)                           | 12px                                                |
| Above the period grid (`.periods`) and between periods | 16px                                                |
| New section with an equivalent container               | Inherit the gap of the nearest equivalent container |
| New section without an equivalent container            | 12px                                                |

In each period, count all tasks due within the interval, including closed tasks. Show **Still open** from that set. Count **Completed** separately by completion date. [Workload summary](../runtime/ui/workload-summary.ts)

## Host icons

Both plugin manifests use the yellow mascot on light and dark backgrounds. MCP servers, tools and app resources advertise the 24×24 PNG for inline use. The dashboard entry also offers the 192×192 WebP. Host applications control icon placement.

## Colors

Use the [packaged theme](../runtime/ui/theme.css) for page background (`--background`), cards and fields (`--surface`), recessed groups (`--inset`) and text (`--ink`). In dark appearance these resolve to `#201E1B`, `#2A2824`, `#36332C` and `#FFF5E6` respectively. Keep the same four illustration files in both appearances. Use the lane values above, green for progress and `--accent` for inspector links.

| Paper     | Ink       | Cobalt    | Pink      | Vermilion | Yellow    | Green     |
| --------- | --------- | --------- | --------- | --------- | --------- | --------- |
| `#FEF6EB` | `#110F0C` | `#014BB0` | `#FCA1BD` | `#CF3C09` | `#FFCA07` | `#006C4C` |

## Typography

Use Archivo Black (`--display`) for lane names and counts, widget titles and inspector headings. Use Archivo (`--sans`) for dashboard card titles, prose, labels and controls. Use tabular numerals for view counts, day counts and summary group totals. Render revision code with the owning code style and its monospace fallback. Preserve the displayed value when wrapping.

Bundle the fonts, mascot and lane illustrations in the MCP Apps for offline rendering. [Font and artwork assets](../runtime/ui/assets)

## Motion

Use `--motion-feedback` (100 ms) for control feedback and `--motion-expand` (180 ms) for disclosures, overlays and drag settling. Under `prefers-reduced-motion: reduce`, set both values to 0 ms. Apply keyboard focus immediately in either mode. [Motion values](../runtime/ui/theme.css)

## Delivery inspector

Show the next gate and blockers before criteria, evidence, assignments and owners. Keep revision details, timestamps and links within their columns in both themes. Allow wrapping without clipping, overlap or horizontal page scrolling.

Use Archivo Black for the page title at `clamp(28px, 4vw, 46px)`, section headings at 18px and context headings at 14px. Set body text in Archivo at 14px. [Inspector styles](../runtime/ui/inspector.css) · [Inspector behavior and verification](inspector.md)

### Inspector layout

Center the page at a maximum width of 1120px. Above 680px, use 28px padding. Put the brand, title and introduction at the start of the header and **Refresh view** at the end. Reserve a status line above the full-width gate panel.

Use `minmax(0, 1.65fr) minmax(220px, 1fr)` with a 40px gap. Put **Acceptance evidence** and **Assignments** in the first column. Put **Run context**, ownership, dependencies and operations in the second.

At 680px or less, stack the button after the brand and introduction. Use 20px vertical and 16px horizontal page padding. Stack **Run context** below **Assignments** with a top border. Put the criterion ID and result on the first row and the description on the next.

### Inspector borders and focus

Use `--gate` for the gate fill. Give the gate 1px block-edge borders and rows 1px top separators. Keep the panel and rows square. Omit shadows, gradients, overlays and raised cards.

Underline links at 1px, increasing to 2px on hover. Keep the underline offset at 3px. For keyboard focus on links, buttons and disclosure summaries, use a 2px `--accent` outline with a 4px offset.

### Refresh view

Make the button at least 44px tall with a 6px radius and Archivo weight 600. Use `--foreground` for its fill and border and `--background` for its text. On enabled hover, change the fill and border to `--accent`. Use 0.55 opacity when unavailable or pending.

On activation, call `umpire_inspect` once for the selected run. Set `aria-disabled` on the button while pending to retain focus and hover. Set `aria-busy` on the inspector and report progress in the status line. Ignore repeat activations. On failure or cancellation, preserve the previous observations and focus. Ignore late results from a cancelled read.

### Links and disclosures

If connected with `openLinks` support, call the host's `openLink` for the canonical URL. If the call fails, report the error and direct the reader to the conversation link. When disconnected or without that capability, allow the browser's `_blank` link.

Before replacing the view, capture the focused link's `data-focus-key`. Restore focus to the matching key after render if present. Use native disclosures for **Evidence history** and **Source revision**.

### Next-gate panel

When `gate.ready` is true, show "Technical gate has recorded evidence". Otherwise show "Next gate is blocked". Include phase, scope, blockers and the reminder that a recorded result grants no permission to act.

### Ledger rows

Criteria show ID, description, acceptance authority, latest matching-revision evidence and written outcome. Assignments show role, status, question, summary and gaps. Context rows show ownership expiry, prerequisites and operation attempts.

Use `--accent` for assignment statuses and satisfied criteria. Use `--pending` for missing or pending evidence and `--muted` for optional criteria. Apply criterion-specific colors only to criterion rows.

### Connection and empty states

Use a polite live status for connecting, loaded, stale, failed and cancelled reads. When connected without a run, show **Select a run**. Without a host, direct the reader to open the inspector in a compatible client. Disable **Refresh view** without a connection or selected run.

Enable automatic frame resizing through the SDK. Use the host theme first, then the system preference through CSS. Honor reduced motion.

### Inspector limits

After the initial tool result, read again only on **Refresh view** activation. At 60 seconds after the observation timestamp, mark the visible view stale without calling the tool. Recheck freshness when the view returns to the foreground.

Show stored evidence and its acceptance authority. Keep merge, publication and deployment controls out of the inspector. In the installed client, record the client, plugin revision, selected run, rendered gate and one manual refresh outcome. Mark missing observations unverified.

## Implementation and verification

| Concern                               | Standalone source                                                                                                 |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Stored evidence and source checks     | [Runtime service](../runtime/service.ts)                                                                          |
| Fields presented to the user          | [Inspector projection](../libs/shared/contracts/inspector-model.ts)                                               |
| Tool and MCP resource registration    | [MCP server](../apps/mcp/server.ts)                                                                               |
| Preview and host bridge               | [SDK fixture](../runtime/tests/preview.ts) and [fixture host](../runtime/tests/preview-host.ts)                   |
| Keyboard, layout and lifecycle replay | [Browser checks](../runtime/tests/browser-check.mjs) and [replay instructions](inspector.md#inspector-validation) |
