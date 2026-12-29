# Project dashboard

For dashboard development, visual testing or a dashboard bug hunt, launch one standalone dashboard on a free loopback port. For installed-client checks, record the installed version and use the [resolved CLI](project-profile.md#first-use-check). To test source changes, build the selected checkout and use `bun dist/plugin/runtime/cli.js` from that build.

Run `umpire dashboard --port 0` from the selected project. Open the printed private loopback URL in the requesting chat’s integrated browser, or a local browser if unavailable. In Codex use `open_in_codex` with a `browser` target. Verify the project heading before interaction. For another project, pass `--project /absolute/project`. Without a project use `--projects` for the global **Projects** view. To confine the session to one project, use `--root /absolute/project`.

For verification, use disposable projects with a private tracker and catalog. Verify the fixture project title before editing. Stop only that preview when finished. Leave other chats’ dashboards running.

## Find work

Use **Quick search** immediately before the **Dashboard settings** gear in the masthead, or press Command-K or Control-K. Search tasks and pull requests or run a command. **New task** appears only when available. Open **Dashboard settings** to switch projects, change appearance, manage sync or select **Refresh workload**. Open a new folder from **Projects**.

The initial scope is **All work**. **Show on board** is checked for the local Monday–Sunday week. A known Git operator is preselected if task editing is unavailable or the operator owns a record. Otherwise the board starts with **All assignees**.

Open **Filters** using the sliders button after **Filter work…** in the workload toolbar. Select an assignee or group lanes by assignee. The operator’s option keeps the **(you)** suffix after another member is selected. Use **Claim task** on unassigned work or **Unassign task** on your own task.

Select a milestone to view a sprint. A dated sprint shows ◷ and the time until local midnight after its end date. After that deadline, a closed sprint shows **Sprint ended** and an open one shows **Past due**. Apply scope, assignee and search first. **Show on board** restricts Board totals to the selected week. Progress uses that period in Board and Archive and all matches in Overdue and Upcoming.

The calendar above the board shows due dates. The lanes are **Ready**, **In progress**, **Needs Review** and **Done**. Ready includes backlog and blocked tasks. Blocked tasks carry a **Blocker** label. Activate a card to read **Stage** in the right-hand details dialog. Closed tasks also appear in Archive.

For lanes with more than 24 records, scroll or press Tab to reach additional cards. The dashboard renders pages of 24 within 600px of the viewport. It retains focused, dragged and pinned pages and loads the target page before moving focus. Counts, filters and search include all matching records.

## Inspect and edit a record

Open a card to inspect its description, activity and sync destinations. Drag the dialog’s left edge or focus **Task details width**. Left widens the dialog by 16px and Right narrows it by 16px. Home sets the minimum width of `min(320px, round(87.5% of viewport width))`. End leaves `min(96px, round(7.5% of viewport width))` of the board exposed.

A record without a provider binding shows **Local only**. Each binding shows **Pending sync**, **Synced**, **Local changes**, **Sync conflict** or **Human review required**. The browser preview reads the same local records from the main checkout and its worktrees.

The dashboard checks for refresh every 15 seconds and on visibility changes. It requires a visible, connected view with host tool access and no refresh or move in progress. Board refresh also requires loaded data and closed detail, sprint, command and project pickers.

On a writable board, drag a task to another lane or change **Stage** in the details dialog. If Stage is text only, do not attempt a move. A saved move updates the local tracker.

Check **Sync settings** before editing. Off keeps changes local. Manual waits for record selection. Automatic attempts publication on save. Check the target, binding, local-only hold, ownership and publication review first. Report the local save and confirmed remote readback separately.

The drawer identifies the destination. **Publish** creates a provider record, including for a local-only draft. **Publish a copy** creates one at another destination. **Retry publishing** repeats an unsuccessful first publication. **Sync now** updates an existing binding and **Retry sync** retries a pending or failed sync. Pull requests sync only to GitHub.

On the local dashboard, use **New sprint** next to **Scope**. Enter a name and an optional end date. After a successful reload select the returned sprint. If the save succeeds but reload fails, refresh the board without creating another sprint. In an editable task, choose a **Sprint** to save it immediately. Choose **No sprint** to clear that task's link. These actions save to the local tracker. With Automatic, check the selected destination for publication after saving. With Manual sync, publish the milestone before syncing tasks linked to it.

## In a coding host

For `$umpire dashboard`, resolve the project root from the user's request or current checkout. With MCP Apps, call `umpire_show_dashboard` with that absolute path as `projectRoot`. On success in Codex Desktop, end the response without additional text. If opening fails, report the error. Where the panel is unavailable, use `umpire dashboard --root ABS --port 0` for the same project in a local browser. In a tools-only chat, return the tool’s text summary.

In Codex Desktop, select **Open** → **Umpire Dashboard**. Use the host’s pin action for that panel if present. To verify pinning, record the host build, observed control and placement, then reopen the host. Leave persistence unverified if the control or reopening step is unavailable. The Open menu opens the most recently configured or opened Umpire project that is still available. Use **Dashboard settings** to switch projects. The project list remembers up to 32 projects.

If no saved project is available, choose **Ask chat to open this workspace**. If the host can’t send the request, enter `$umpire dashboard` in the workspace’s chat. This also opens the current workspace directly.

Drag an editable calendar task to another visible day to save its due date. In the drawer, choose **Due date** or clear the date with **×**. For a typed date, press Enter or leave the field to save. On an unscheduled task, choose **Next Friday** to schedule it. On Friday this sets the date one week ahead. Use **Previous week**, **This week** and **Next week** to change the calendar week. The board shows its date range. Clear **Show on board** in the calendar header to include all dates and unscheduled records. Collapsing the date grid changes only its visibility. Use the [local tracking commands](tracking.md) for other planning fields.

Use **Overdue** for unfinished work due before today and **Upcoming** for work due today or later. Both lists follow the sprint, assignee and search filters across all weeks. Changing the calendar week leaves these lists unchanged.

In Overdue or Upcoming, check each editable row to move or use **Select all editable** for all matches, including rows outside the viewport. **Move to this week · [date]** uses the current local week’s Friday on weekdays, including Friday itself. On weekends it uses today. Calendar navigation does not change the shortcut. For another date choose **New due date**, then **Reschedule**. Only the due date changes. **Stop after this item** preserves earlier saves. Read saved, unchanged, failed and unsynced totals. Refresh if the read failed. Reselect only remaining records after confirming their current dates and revisions.

Open **Archive** for the project’s completion history. The timeline follows the selected scope, assignee and search filters across all weeks. Open or collapse a completion day. Scroll down or select **Load older items** to append earlier completion groups within the active filters. Records without a recorded completion date appear in **Completion date unknown** at the end.

Inline cards display the last successful read. Hide **Details** for an empty body. Otherwise expand only a single open or draft card initially. Batches and terminal cards start collapsed. Keep known blockers and review requests visible. Preserve the user’s explicit expansion choice for each card across refreshes. When collapsing hides focus, return focus to **Details**. On refresh failure, retain the card and show “Could not refresh. Showing the last available information.” above it. Clear the warning on success. At closeout show a refreshed card in the requesting chat.

## Umpire widget spacing

Use these gaps only for Umpire widgets. For other products, follow their own surface guides.

| Placement                      | Gap                                            |
| ------------------------------ | ---------------------------------------------- |
| Between adjacent inline cards  | 12px                                           |
| Above planning                 | 12px                                           |
| Above the workload period grid | 16px                                           |
| Between workload periods       | 16px                                           |
| New section with a peer        | Inherit the nearest equivalent container’s gap |
| New section without a peer     | 12px                                           |

## In ChatGPT or Claude chat

Choose a host in the optional [Umpire setup step](setup.md), then register the server with [ChatGPT or Claude](../../../INSTALL.md#connect-the-project-dashboard). In a chat with that connector enabled, request the owner-selected dashboard or type `$umpire dashboard`. The connector calls `umpire_show_dashboard` without `projectRoot`. The owner selects the project when starting the server.

Hosted connections are read-only. Use the local dashboard to claim or edit a task under your operator identity.
