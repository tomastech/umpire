# Project dashboard

For dashboard development, visual testing or a dashboard bug hunt in Codex Desktop, launch the standalone dashboard on a free loopback port. When testing source changes, build the selected checkout and run its `dist/plugin/runtime/cli.js`. Otherwise use the installed plugin's `runtime/cli.js`. Run `bun /path/to/runtime/cli.js dashboard --port 0` and open the printed URL in the current chat with `open_in_codex` and a `browser` target. Leave other chats’ dashboards running. The command opens the current project’s board. When the chat is attached to a different project, pass `--project /absolute/project` to open that board. For a chat without a project, pass `--projects` to open the global Projects view. Use `--root /absolute/project` when the session must be confined to that one project. Use disposable projects and a private tracker and catalog for verification.

Open **Quick search** beside **New task** to find work or run a command. Open **Dashboard settings** to switch projects, change appearance, manage sync or refresh. Use the global Projects view to open a new folder.

The board opens on the current week across milestones with the local Git operator selected. Open **Filters** beside the search field to change the assignee or group board lanes. The assignee filter marks that person with “(you)”. Select another assignee or **All assignees** to change focus. Use **Claim task** to take an unassigned task or **Unassign task** to release your task. Select a milestone to view it as a sprint. The progress bar and counts follow the selected assignee, week and workload filters. A dated milestone shows a countdown. The weekly calendar opens above the board and shows recorded due dates. The four lanes are Ready, In progress, Needs Review and Done. Ready also includes backlog and blocked tasks. Blocked tasks carry a Blocker label. Open the drawer to see a task’s saved stage. Group by assignee or filter by a team member. Closed tasks also appear in Archive.

On large boards, scroll or use Tab to reach more tasks. The dashboard renders nearby cards as you move. Counts, filters and search include matching tasks outside the visible area.

Open a task or pull request to inspect its description, local activity and sync destinations. Drag the left edge of the drawer to resize it. With the resize handle focused, use Left or Right to adjust the width, Home for the narrowest view or End for the widest. Part of the board stays visible. Each board entry shows whether it is local, pending, synced, changed or awaiting review. A visible dashboard refreshes automatically in hosts that support app tool calls. The browser preview reads the same local records from the main checkout and its worktrees. Press Command-K or Control-K to search tasks and pull requests or run a board command. On a writable board, drag a task to another status or use the status control in its detail drawer. Each saved move updates the local tracker.

Check **Sync settings** before making changes. Off keeps changes local. Manual lets you select a record to sync. Automatic attempts to publish eligible creates and edits.

The drawer identifies the destination. **Publish** creates a provider record, including for a local-only draft. **Publish a copy** creates one at another destination. **Retry publishing** repeats an unsuccessful first publication. **Sync now** updates an existing binding and **Retry sync** retries a pending or failed sync. Pull requests sync only to GitHub.

On the local dashboard, use **New sprint** next to **Scope**. Enter a name and an optional end date. The dashboard selects the sprint after saving. In an editable task, choose a **Sprint** to save it immediately. Choose **No sprint** to clear that task's link. These actions save to the local tracker. With Automatic sync they can also publish to the selected destination. With Manual sync, publish the milestone before syncing tasks linked to it.

## In a coding host

For `$umpire dashboard`, resolve the project root from the user's request or current checkout. Call `umpire_show_dashboard` with that absolute path as `projectRoot`. Once the tool succeeds in Codex Desktop, let the planner stand on its own. Omit a text summary, display-mode caveats, and Expand instructions. Report a concrete error if opening fails. Use the tool's text summary in hosts that lack MCP Apps.

In Codex Desktop, open **Umpire Dashboard** from the **Open** menu and use its pin control to keep it available. The Open menu opens the most recently configured or opened Umpire project that is still available. Use **Dashboard settings** to switch projects. The project list remembers up to 32 projects. Use `$umpire dashboard` to open the current workspace directly.

Drag an editable calendar task to another visible day to save its due date. In the drawer, choose **Due date** or clear the date with **×**. For a typed date, press Enter or leave the field to save. On an unscheduled task, choose **Next Friday** to schedule it. On Friday this sets the date one week ahead. Use **Previous week**, **This week** and **Next week** to change the calendar week. The board shows its date range. Turn off the week filter to include all dates and unscheduled records. Use the [local tracking commands](tracking.md) for other planning fields.

Use **Overdue** for unfinished work due before today and **Upcoming** for work due today or later. Both lists follow the sprint, assignee and search filters across all weeks. Changing the calendar week leaves these lists unchanged.

Select the items you want to move. The one-click action sets their due date to the Friday shown, or to today on weekends. For a different date, choose **New due date** and select **Reschedule**. Only the due date changes. **Select all editable** includes matching items beyond the visible rows. **Stop after this item** leaves earlier saves in place. Check the result before retrying any changes.

Open **Archive** for the project’s completion history. The timeline follows the selected scope, assignee and search filters across all weeks. Open or collapse a completion day. Scroll down or select **Load older items** to see earlier work. Records without a recorded completion date appear in **Completion date unknown** at the end.

Inline task and PR cards show their latest state. Batches, closed cards and merged cards start collapsed. Use **Details** to expand a card. Known blockers and review requests remain visible. In hosts with app tool calls, refreshes preserve your selection. A warning appears if the latest refresh fails. At closeout the delivery workflow shows a fresh card in the requesting chat.

## In ChatGPT or Claude chat

Choose a host in the optional [Umpire setup step](setup.md), then register the server with [ChatGPT or Claude](../../../INSTALL.md#connect-the-project-dashboard). In a chat with that connector enabled, ask it to open the Umpire dashboard or type `$umpire dashboard`. The connector calls `umpire_show_dashboard` with no project path. The owner selects the project when starting the server.

Hosted connections are read-only. Use the local dashboard to claim or edit a task under your operator identity.
