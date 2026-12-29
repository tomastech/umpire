export const guides = [
	{
		art: "enter",
		description:
			"Connect Codex, Claude Code or another supported agent to Umpire. Preview the setup and check which skills a new chat can use.",
		example: "umpire setup --host unsloth",
		exampleTitle: "Preview the Unsloth Studio connection",
		id: "hosts",
		lines: ["Connect an", "agent."],
		name: "Coding agents and portable skills",
		recovery:
			"If the file check passes but the chat cannot find Umpire, check which profile loaded the import. Reload that profile and verify the server is enabled before trying a new chat.",
		steps: [
			"Check the proposed skill folders and server file. Other agents that scan the same skills folder can discover these skills too.",
			"If the preview matches your setup, repeat the command with --apply. Run umpire doctor --host unsloth to check the files.",
			"Import ~/.umpire/portable/unsloth.json into Unsloth Studio and enable the server. Open a fresh chat in the selected project.",
			"Ask the agent to call umpire_runtime_identity and check the reported version. Use umpire_capabilities to see which actions the project allows.",
		],
	},
	{
		art: "tablet",
		description:
			"Turn a bug report or feature idea into a task. Find related work, record dependencies and agree on a testable result before editing code.",
		example:
			"$umpire Find any existing task for the owner filter. Plan a local fix so closing a task keeps the selected owner. Include a keyboard check. Stop before editing code or publishing anything.",
		exampleTitle: "Ask for a plan in your project chat",
		id: "intake",
		lines: ["Plan a", "task."],
		name: "Intake and planning",
		recovery:
			'If two tasks look alike, run umpire track show ID --root "$PWD" with each local ID and compare their acceptance criteria. Confirm which record to continue before creating another.',
		steps: [
			"Compare matching tasks by owner, expected result and current stage. Keep completed work closed and use a related task as context if the bug has returned.",
			"Choose a starting state you can repeat. Give Mira and Leo one task each, then filter the board to Mira.",
			"Record the action and result. Open Mira’s task with Enter, close it with Escape and confirm that only her task remains.",
			"Check the proposed owner and any prerequisite work before you agree to start implementation.",
		],
	},
	{
		art: "printworks",
		description:
			"See who owns each task, what’s due this week and where work is waiting for review. Find older tasks in the archive.",
		example: "umpire dashboard --port 0",
		exampleTitle: "Open the board from your project folder",
		id: "dashboard",
		lines: ["Read the", "board."],
		name: "Dashboard and workload",
		recovery:
			"If a task is missing, choose All work and All assignees, clear the search and uncheck Show on board for the selected week. Check Archive for completed tasks.",
		steps: [
			"Keep the terminal running. Open its private address on the same computer and confirm the project name.",
			"Open Filters beside the search field and choose an assignee. Use the calendar to see which tasks are due in the selected week.",
			"Open a card and read Stage. A card in Ready can still be in the backlog or marked with a Blocker.",
			"Check Overdue for unfinished work due before today. Upcoming includes work due today and later, even outside the selected week.",
		],
	},
	{
		art: "release-globe",
		description:
			"Keep work on your machine or sync tasks to GitHub or Jira. Check the destination and retry a failed sync without creating duplicates.",
		example:
			'umpire track create issue --local-only --root "$PWD" --title "Keep the owner filter"',
		exampleTitle: "Create a local issue in the current project",
		id: "sync",
		lines: ["Share a", "task."],
		name: "Tracking and sync",
		recovery:
			'On the same task, choose Retry publishing to GitHub or Jira for an unlinked issue, or Retry sync for an existing link. For a sync conflict, run umpire track review ID --root "$PWD" in a private terminal. Compare both versions and keep the review token there.',
		steps: [
			"Run this once if you want a new local task. Keep the ID from the result and open the task on the board.",
			"Check the provider, destination and mode in Sync settings. Creating a task with --local-only keeps later edits local until you publish it or link it to an existing issue.",
			"In Manual mode, sync any linked milestone first. When ready, choose Publish to GitHub or Publish to Jira and check the issue link.",
			"Use Sync now for later changes. Check the title on the provider and verify the status if your project maps stages.",
		],
	},
	{
		art: "eye",
		description:
			"Reproduce a browser bug and repeat the same steps on a fix. Keep the results and screenshots together for a reviewer.",
		example: 'umpire verify library --root "$PWD"',
		exampleTitle: "Find saved checks for this project",
		id: "verification",
		lines: ["Verify a", "fix."],
		name: "Guided verification",
		recovery:
			"If the option to verify a fix is missing, confirm that a different build is connected to the same task and journey. Reconnect the matching guide before recording a new result.",
		steps: [
			"Match the task, build, role and sample data to the issue. If there is no matching guide, ask Umpire Verify to prepare the steps before you begin.",
			"In a local Live preview with sample data, select Mira, open her task and press Escape. Check the selected owner and the visible cards.",
			"If the owner resets, use Inspect to pin the filter. Check the image and labels for private data before choosing Save & continue. Choose Reject to record the failed check.",
			"Connect the corrected build for the same journey and choose Verify fix in Live preview. Repeat the check with the same data and compare the two results.",
		],
	},
	{
		art: "enter",
		description:
			"Test a site as a specific user role. Keep sign-in details in your system credential store and check which account is active before continuing.",
		example:
			'umpire verify auth setup --root "$PWD" --profile pilot/Editor --origin https://pilot.example',
		exampleTitle: "Set up a pilot profile in a private terminal",
		id: "profiles",
		lines: ["Test by", "role."],
		name: "Private test profiles",
		recovery:
			"If the role marker disappears, stop the check. Confirm the origin, account and build, then begin a fresh session. Handle production sign-in and multi-factor prompts yourself.",
		steps: [
			"Use a trusted checkout with the project’s Playwright Chromium installed. Verify the pilot deployment independently and replace https://pilot.example with its origin.",
			"Run setup and choose a page element visible only to editors. Enter test credentials only at the hidden prompts. Keep passwords and session data out of chat.",
			"Repeat the command with check in place of setup. Umpire checks the role in headless Chromium and prints “Authenticated test check passed.” on success.",
			"Compare the guest view with a signed-in Editor guide in Live preview. Check that only the editor can open the comment form. Stop before submitting it.",
		],
	},
	{
		art: "eye",
		description:
			"Check a pull request against its base, reproduce a finding and see what evidence a reviewer still needs to accept the change.",
		example:
			"$umpire review the current branch against its base. Check whether closing a task preserves the owner filter. Report findings and missing evidence here. Leave the code and pull request unchanged.",
		exampleTitle: "Request a review in your project chat",
		id: "reviews",
		lines: ["Check the", "diff."],
		name: "Code review and acceptance",
		recovery:
			"If a new commit lands during review, compare it with the revision you checked. Repeat the affected checks and identify any findings that still apply before requesting a decision.",
		steps: [
			"Confirm the target branch, base and head revision. Read the acceptance criteria before inspecting the changed files.",
			"Rerun the filter check independently with Escape and the Close button. Then select Everyone and check that both tasks reappear.",
			"For a defect, record the steps, expected result, observed behavior and relevant file. If you cannot reach the correct build, report what blocked the check.",
			"Give the reviewer the findings and revision. Record their decision separately from the automated results.",
		],
	},
	{
		art: "printworks",
		description:
			"Choose where Umpire should stop, from local changes to a draft pull request or an authorized merge. See which checks and approvals are missing.",
		example:
			"$umpire Plan delivery of the owner filter fix through a draft pull request. Identify the task, required checks and approvals. Stop before editing files, committing or publishing.",
		exampleTitle: "Preview the delivery plan in chat",
		id: "delivery",
		lines: ["Prepare a", "draft PR."],
		name: "Pull request delivery",
		recovery:
			"When the branch changes, review the new diff using Changes since this check if available. Repeat affected checks on the latest revision.",
		steps: [
			"Confirm the issue, project, owner and dependencies. Agree on the branch’s scope and the point where work must stop.",
			"If you authorize implementation, check that the task is reserved and the isolated checkout belongs to the intended branch.",
			"In the delivery inspector, use Acceptance evidence to compare the recorded revision and environment with the planned check. Look in Assignments to see who needs to act.",
			"Before authorizing a draft, check the diff, destination branch and verification notes. Stop at the draft if that was the agreement. With permission, mark it ready for review and wait for required approvals before merging.",
		],
	},
	{
		art: "release-globe",
		description:
			"Invite a guest to review one verification on a private network. Preview what they will see and revoke the invitation when they’re done.",
		example: "bun tests/e2e/peer-review-preview.ts",
		exampleTitle: "Run the local demo from a built Umpire checkout",
		id: "guest",
		lines: ["Invite a", "reviewer."],
		name: "Guest reviews",
		recovery:
			"If the confirmation is lost after sending, choose Retry sending in the same private window. Keep that window open until the receipts agree.",
		steps: [
			"Keep the demo running and open the printed dashboard address on this computer. The demo uses a temporary project and a local connection.",
			"Open Prepare the colour proof, choose Share review, then Preview invitation. Check the title, build, summary and questions for private data before choosing Create review link.",
			"Keep the link private. Open it in a private window on the same computer. Choose Open review, answer the question and send feedback. Refresh the author’s inbox and compare receipts.",
			"Choose Revoke link and confirm the original link no longer opens the review. The local reviewer decides whether to accept the work. Press Ctrl+C to discard the demo project.",
		],
	},
];
