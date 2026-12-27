import { execFileSync } from "node:child_process";
import { mkdir, rm } from "node:fs/promises";
import { join } from "node:path";
import { TrackingStore } from "@umpire/runtime/tracking-store";
import { createCanonicalTempRoot } from "../../scripts/browser_helpers.mjs";
import { startDashboardPreview } from "../../scripts/preview-dashboard.mjs";

export const studioExamples = [
	{
		body: "Use two parts indigo to one part black.",
		owner: "Design",
		query: "midnight",
		stage: "in-progress",
		test: "Find the ink recipe",
		title: "Mix the midnight ink",
	},
	{
		body: "Allow a 3 mm bleed on every edge.",
		owner: "Design",
		query: "",
		stage: "in-review",
		test: "Review trim and keyboard focus",
		title: "Approve the poster layout",
	},
] as const;
export async function printStudio(
	scratch: string,
	dueDate = "2026-11-26",
	examples = false,
) {
	const project = join(scratch, "Print Studio");
	const ids: string[] = [];
	await mkdir(project);
	process.env.UMPIRE_TRACKING_HOME = join(scratch, "tracking-home");
	execFileSync("git", ["init", "-q"], { cwd: project });
	execFileSync("git", ["config", "user.name", "Design"], { cwd: project });
	execFileSync("git", ["config", "user.email", "design@example.test"], {
		cwd: project,
	});
	const tracker = await TrackingStore.open(project);
	try {
		const tasks = [
			{
				body: "Check the registration marks against the proof.",
				planning: { dueDate, owner: "Design", stage: "ready" },
				state: "open",
				title: "Prepare the colour proof",
			},
			{
				body: "The archived print is ready for collection.",
				planning: { dueDate: "2026-11-25", owner: "Press" },
				state: "closed",
				title: "Deliver the first edition",
			},
			...(examples
				? studioExamples.map(({ title, body, owner, stage }) => ({
						body,
						planning: { dueDate, owner, stage },
						state: "open" as const,
						title,
					}))
				: []),
		] as const;
		for (const [index, task] of tasks.entries()) {
			const { id, body, milestone, revision, state, title } = tracker.save(
				undefined,
				"issue",
				task,
				{ creator: "Design" },
			);
			ids.push(id);
			if (index === 0)
				tracker.saveFormalResult(
					id,
					{ name: "Design" },
					{
						command: "bun run verify:lean",
						head: "b".repeat(40),
						origin: "local",
						property: "Every print has four matching registration marks",
						reason: "The proof passed. The broken control failed as expected.",
						repo: "example/print-studio",
						sources: [
							{
								digest: "e".repeat(64),
								path: "formal/Registration.lean",
								pinned: true,
							},
						],
						status: "pass",
						target: "verify:lean",
						tool: "Lean 4",
					},
					[],
				);
			tracker.record(id, "github:example/print-studio", {
				key: String(index + 1),
				pending: false,
				revision,
				snapshot: { body, milestone, state, title },
			});
		}
	} finally {
		tracker.close();
	}
	const preview = await startDashboardPreview({
		port: 0,
		project,
		runtimeDirectory: join(
			process.env.UMPIRE_E2E_TARGET ?? process.cwd(),
			"dist/plugin/runtime",
		),
	});

	return { ids, issue: ids[0], preview, project };
}

if (import.meta.main) {
	const scratch = await createCanonicalTempRoot("umpire-e2e-tracker-");

	let preview: Awaited<ReturnType<typeof startDashboardPreview>> | undefined;
	const stopped = new Promise<void>((resolve) => {
		process.once("SIGTERM", resolve);
		process.once("SIGINT", resolve);
	});
	try {
		({ preview } = await printStudio(scratch));
		console.log(preview.url);
		await stopped;
	} finally {
		await preview?.close();
		await rm(scratch, { force: true, recursive: true });
	}
}
