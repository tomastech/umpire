import { mkdtemp, readFile, realpath, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { guideLogin } from "@umpire/runtime/verify-auth";
import { planGuide } from "@umpire/runtime/web-guide";
import { serveGuide } from "@umpire/runtime/web-guide-session";
import { withProfile } from "./profile.ts";
import { build, type website } from "./site.ts";

function readerGuide(origin: string) {
	return planGuide({
		authentication: "pilot",
		base: "a".repeat(build.length),
		criteria: [
			{
				authority: "agent",
				description: "Verify access",
				id: "browser",
				required: true,
			},
			{
				authority: "human",
				description: "Inspect the Reader dashboard",
				id: "review",
				required: true,
			},
		],
		environment: "chromium",
		fixture: "Fieldnotes",
		head: build,
		journeys: [
			{
				id: "admin",
				route: "/admin",
				steps: [
					{
						action: { kind: "observe" },
						automated: "browser",
						id: "overview",
						instruction: "Inspect the dashboard as Reader.",
						observations: [
							{
								check: "visible",
								human: "review",
								id: "dashboard",
								question: "Does this dashboard show read-only access?",
								target: {
									by: "role",
									name: "Admin dashboard",
									role: "heading",
								},
							},
						],
						recovery: "Reopen the Reader guide.",
					},
					{
						action: {
							kind: "click",
							target: {
								by: "role",
								name: "Show client details",
								role: "button",
							},
						},
						automated: "browser",
						id: "expand",
						instruction: "Show client details for Juniper Studio.",
						observations: [
							{
								check: "visible",
								human: "review",
								id: "details",
								question:
									"Can you see Juniper Studio details while Edit client stays disabled?",
								target: {
									by: "role",
									name: "Juniper Studio details",
									role: "heading",
								},
							},
						],
						recovery: "Return to the dashboard and expand the client details.",
					},
				],
				test: "Inspect a client as a Reader",
			},
		],
		preview: { build, origin },
		repo: "local/fieldnotes",
		role: "Reader",
		schemaVersion: 1,
	});
}

export async function review(
	site: ReturnType<typeof website>,
	keychain: boolean,
	show: (url: string) => Promise<void>,
) {
	const guide = readerGuide(site.origin);
	const root = import.meta.dirname;
	const file = join(
		process.env.UMPIRE_E2E_TARGET ?? join(root, "../.."),
		"dist/plugin/runtime/verify.html",
	);
	const html = await readFile(file, "utf8").catch(() => {
		throw new Error("Run bun run build before starting the sandbox guide.");
	});
	const session = await withProfile(
		site,
		"Reader",
		keychain,
		(profile, _args, vault) => guideLogin(guide, root, profile, vault),
	);
	const directory = await realpath(
		await mkdtemp(join(tmpdir(), "fieldnotes-review-")),
	);
	try {
		const { server, url } = await serveGuide(
			guide,
			{
				attempts: [],
				background: root,
				directory,
				native: true,
				signIn: async () => session,
			},
			html,
		);
		try {
			await show(url);
		} finally {
			await new Promise<void>((resolve) => server.close(() => resolve()));
		}
	} finally {
		await rm(directory, { force: true, recursive: true });
	}
}
