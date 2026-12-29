import { guides } from "./guides.mjs";

export const pages = [
	{
		art: "printworks",
		description:
			"Plan work, verify fixes and review pull requests with Umpire. Try interactive examples and explore the architecture before installing.",
		id: "overview",
		lines: ["From task to", "tested change."],
		title: "Umpire Docs | Plan, verify and deliver software",
	},
	{
		art: "enter",
		description:
			"Install Umpire for Codex, Claude Code or the terminal. Set up a private project and check your first task on the local board.",
		id: "quickstart",
		lines: ["Set up your", "first project."],
		panel: "codex",
		title: "Quickstart: Install Umpire and create a task | Umpire Docs",
	},
	{
		art: "tablet",
		description:
			"Write a testable request, reproduce a filter bug, verify the fix and explore review decisions in three interactive Umpire examples.",
		id: "examples",
		lines: ["Try the live", "examples."],
		panel: "plan-example",
		title: "Live examples: Plan, verify and review | Umpire Docs",
	},
	{
		art: "eye",
		description:
			"Explore Umpire’s task dashboard, GitHub and Jira sync, guided verification, private test profiles, guest reviews and pull request delivery.",
		id: "features",
		lines: ["Explore the", "features."],
		title: "Features and capabilities | Umpire Docs",
	},
	{
		art: "release-globe",
		description:
			"Follow a request through Umpire’s capability map and product lifecycle. Inspect the local tracker, verification steps, approval gates and linked source.",
		id: "architecture",
		lines: ["Inside", "Umpire."],
		panel: "map",
		title: "Architecture and product lifecycle | Umpire Docs",
	},
	{
		art: "tablet",
		description:
			"Build a regression check from your steps and expected result. Copy a prompt for Umpire Verify, download a Markdown checklist or try the sample bug.",
		id: "verify",
		lines: ["Verify a", "filter fix."],
		panel: "verify-example",
		section: "examples",
		title: "Verify a filter fix in the browser | Umpire Docs",
	},
	{
		art: "eye",
		description:
			"Create a review prompt and pull request checklist from your branch, test results and approval status. See which checks and decisions are still missing.",
		id: "review",
		lines: ["Review a", "change."],
		panel: "review-example",
		section: "examples",
		title: "Review a change and check merge readiness | Umpire Docs",
	},
	{
		art: "printworks",
		description:
			"Trace a task from host setup to implementation, review and delivery in the interactive Umpire product development diagram.",
		id: "lifecycle",
		lines: ["Follow the", "lifecycle."],
		panel: "lifecycle",
		section: "architecture",
		title: "Product development lifecycle | Umpire Docs",
	},
	{
		art: "eye",
		description:
			"Learn how Umpire Docs handles searches, examples, browser preferences, GitHub Pages hosting and email. Reset your theme or contact the publisher.",
		id: "privacy",
		lines: ["Privacy", "policy."],
		title: "Privacy policy and display preferences | Umpire Docs",
	},
	{
		art: "enter",
		description:
			"Find the Umpire Docs publisher, hosting information, terms of use, reporting contacts and information about using the examples.",
		id: "terms",
		lines: ["Terms and", "notices."],
		title: "Terms of use and legal notice | Umpire Docs",
	},
	{
		art: "release-globe",
		description:
			"Read the Umpire MIT License, copyright and permission notice, plus attribution and license details for the bundled fonts and diagram viewer.",
		id: "license",
		lines: ["License and", "credits."],
		title: "MIT License and third-party notices | Umpire Docs",
	},
	...guides.map((guide) => ({
		...guide,
		panel: guide.id,
		section: "features",
		title: `${guide.name} | Umpire Docs`,
	})),
];
