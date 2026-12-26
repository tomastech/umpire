# Umpire interface design

The dashboard, inline cards and delivery inspector share the visual language of a print studio. Heavy headings and straight rules establish reading order. Grain and halftone belong to the illustrations. Task titles, controls and evidence use clean surfaces. Each surface answers a different question about the same work. [Product direction](PRODUCT.md)

## Dashboard

![The Voting Board demo with five tasks across Umpire’s four illustrated lanes](../plugin/assets/umpire-dashboard.png)

The masthead places the yellow mascot and Umpire wordmark on the left and global controls on the right. Keep the space between them clear. Place Quick search between New task and Dashboard settings. The next row shows project scope, completion progress and team members. Align the assignee controls and leave room for their focus rings. Give Board the largest label and count. Keep Overdue, Upcoming and Archive compact beside the workload filters. The full-width weekly calendar opens above the work board. Use a yellow circle for today, hatch weekends, and show the selected date range.

Align four equal-width lanes at the top with narrow gutters. Put each written stage name and count above its cards. Anchor the artwork below them so the work stays readable as a lane fills.

| Stage        | Background in light appearance | Printmaker illustration                |
| ------------ | ------------------------------ | -------------------------------------- |
| Ready        | Ivory                          | Letterpress blocks                     |
| In progress  | Cobalt                         | Ink roller                             |
| Needs Review | Pink                           | Clipped proofs with registration marks |
| Done         | Green                          | Stamp and checkmark                    |

Use a thin ink outline around each task card. Put the task ID and available drag handle first, give the title the most weight, and show the due date and assignee when present. Narrow panes keep the four lanes in a horizontally scrollable board while the dashboard controls wrap. Grouping by assignee uses compact lanes and per-group counts. [Dashboard styles](../runtime/ui/dashboard.css) · [Stage and card rendering](../runtime/ui/dashboard-board.ts)

## Inline cards

Show the wordmark once per batch. Put the record type and identifier in plain text beside a written stage or state badge. Keep blockers and review requests visible when details are collapsed. Reserve yellow for the primary link. Use **Details** for supporting fields and the description. Preserve the spelling and case of names and branches. [Inline card rendering](../runtime/ui/inline-card.ts)

Use 17px titles, 14px body text and 12px metadata. Space related fields by 4px, rows by 8px and sections by 12px or 16px. In the workload summary, separate tasks due in a period from tasks completed during it. [Workload summary](../runtime/ui/workload-summary.ts)

## Host icons

Both plugin manifests point to the yellow mascot. The same artwork works on light and dark backgrounds. MCP servers, tools and app resources advertise the compact PNG for inline use. The dashboard entry also offers the larger WebP. Host applications control where they display these icons.

## Colors

Warm ivory and near-black ink anchor light appearance. Dark appearance reverses the neutral surfaces and text while keeping the illustrations and colored lanes recognizable. Vermilion marks the selected workload view, green fills the progress bar, and cobalt identifies links. Keep written state labels and visible keyboard focus on every lane color. The theme defines the neutral surfaces and accessible text colors for both appearances. [Packaged theme](../runtime/ui/theme.css)

| Paper     | Ink       | Cobalt    | Pink      | Vermilion | Yellow    | Green     |
| --------- | --------- | --------- | --------- | --------- | --------- | --------- |
| `#FEF6EB` | `#110F0C` | `#014BB0` | `#FCA1BD` | `#CF3C09` | `#FFCA07` | `#006C4C` |

## Typography

Use Archivo Black for prominent headings and Archivo for task titles, prose, labels and controls. Use tabular numerals for dates or counts where alignment matters. Code and revisions can use the system monospace font. Fonts, mascot and lane illustrations are bundled in the MCP Apps so the host can render them offline. [Font and artwork assets](../runtime/ui/assets)

## Motion

Use the shared theme timing for control feedback, disclosure, overlays, and drag settling. Set feedback to 100 ms and layout or overlay transitions to 180 ms. Keep keyboard focus immediate and make nonessential transitions immediate when the system requests reduced motion. [Motion values](../runtime/ui/theme.css)

## Delivery inspector

Show the next gate and its blockers first. Follow with the criteria, evidence, assignments and owners. Keep revision details, timestamps and links readable in either appearance. The inspector uses Archivo Black at 28–46 px for the page title, 18 px for section headings and 14 px for context headings. Body text uses Archivo at 14 px. [Inspector styles](../runtime/ui/inspector.css) · [Inspector behavior and verification](inspector.md)

### Inspector layout

Center the page and cap its width at 1120px. Place the title and introduction opposite the Refresh view button. Reserve a line for connection status above the full-width gate panel.

Use `minmax(0, 1.65fr) minmax(220px, 1fr)` for the two columns. Put evidence and assignments in the wider column. Put context, ownership, dependencies and operations in the other.

At 680px and below, stack the header and columns. Use 20px vertical and 16px horizontal page padding. Separate the context below the evidence with a top border. Put the criterion identifier and result on the first row and the description on the next.

### Inspector borders and focus

Use the gate background and one-pixel separators to group rows. Keep the gate panel and rows square. The button uses the control radius. The gate has borders at its block edges.

Omit shadows, gradients, overlays and raised cards. Underline links with a one-pixel line and a three-pixel offset. Thicken the line on hover. Use a two-pixel outline with a four-pixel offset for focus.

### Refresh view

Make the button at least 44px tall. Use Archivo in semibold. Use the foreground color for the fill and the background color for the text. These colors switch with the theme.

Hover uses the accent color when enabled. Use 0.55 opacity when unavailable or pending. Set `aria-disabled` during a pending read so the button retains focus and its hover treatment.

Refresh calls `umpire_inspect` once for the selected run. Ignore repeat activations while the read is pending. Report progress through the status line and `aria-busy`. On failure or cancellation, preserve the previous observations and keyboard focus. Ignore late results from a cancelled read.

### Links and disclosures

Underlined canonical links use the host link capability with a browser fallback. Stable focus keys restore link focus after rendering. Native disclosures expose evidence history and source revision with keyboard controls and visible focus.

### Next-gate panel

The full-width gate panel shows its heading, phase, scope and blockers. It reminds the reader that a recorded result grants no permission to act. The title distinguishes blocked gates from technical gates with recorded evidence.

### Ledger rows

Criteria show ID, description, acceptance authority, latest matching-revision evidence and textual outcome. Assignments show role, status, question, summary and gaps. Context rows show ownership expiry, prerequisites and operation attempts. Assignment labels use the generic result color. Criterion mappings are separate.

### Connection and empty states

A polite live status reports connecting, loaded, stale, failed and cancelled reads. Unselected/disconnected views explain recovery. Refresh is unavailable without a connected selected run. The view becomes stale one minute after its read timestamp. Refresh is manual.

The inspector enables automatic frame resizing through the software development kit. Use the host theme first, then the system preference through CSS. Honor the system’s reduced-motion setting.

### Inspector limits

Refresh only when the user asks. Show stored evidence and its acceptance authority. Keep merge, publication and deployment controls out of the inspector. Confirm installed-host support in the installed host.

## Implementation and verification

| Concern                               | Standalone source                                                                                                 |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Stored evidence and source checks     | [Runtime service](../runtime/service.ts)                                                                          |
| Fields presented to the user          | [Inspector projection](../libs/shared/contracts/inspector-model.ts)                                               |
| Tool and MCP resource registration    | [MCP server](../apps/mcp/server.ts)                                                                               |
| Preview and host bridge               | [SDK fixture](../runtime/tests/preview.ts) and [fixture host](../runtime/tests/preview-host.ts)                   |
| Keyboard, layout and lifecycle replay | [Browser checks](../runtime/tests/browser-check.mjs) and [replay instructions](inspector.md#inspector-validation) |
