import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, readFile, symlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { setTimeout as dwell } from "node:timers/promises";
import { createCanonicalTempRoot } from "../../scripts/browser_helpers.mjs";
import {
	dashboardSteps,
	description,
	printPlan,
	proof,
	searchTarget,
} from "./print-studio.ts";
import { printStudio, studioExamples } from "./serve.ts";

const runtime = join(
	process.env.UMPIRE_E2E_TARGET ?? process.cwd(),
	"dist/plugin/runtime",
);
const projectMode = process.env.UMPIRE_STUDIO_PROJECT === "1";
const cli = join(runtime, "cli.js");
const parent =
	process.env.UMPIRE_STUDIO_DIR ?? join(process.cwd(), "artifacts");
await mkdir(parent, { recursive: true });
const dir = await createCanonicalTempRoot("print-studio-", parent);
const { project, issue, preview, ids } = await printStudio(
	dir,
	new Intl.DateTimeFormat("sv-SE").format(new Date()),
	true,
);
const upstream = new URL(preview.url);
const sites = [];
let reviewOrigin, server;
function stop() {
	server?.kill("SIGTERM");
	for (const site of sites) site.stop(true);
	void preview.close();
}
process.once("SIGTERM", stop);
process.once("SIGINT", stop);
try {
	await symlink(
		join(process.cwd(), "node_modules"),
		join(project, "node_modules"),
		"dir",
	);
	const html = (await (await fetch(upstream)).text()).replace(
		"</body>",
		'<script type="module" src="/enable.js"></script></body>',
	);
	const rawHost = await (await fetch(new URL("/host.js", upstream))).text();
	const host = rawHost.replace(
		/fetch\("\/tool",\s*\{\s*body:\s*(JSON\.stringify\([\w$]+\))[\s\S]*?method:\s*"POST"[^}]*\}\)/,
		'fetch("/fixture?read="+encodeURIComponent($1))',
	);
	assert.notEqual(host, rawHost);
	const helper = await readFile(join(runtime, "verify-preview.js"), "utf8");
	const bootstrap = `import {enableNativePreview} from "/helper.js";
enableNativePreview({${projectMode ? "" : "synthetic:true,"}reviewOrigin:REVIEW_ORIGIN,build:BUILD,locate(target){
return target.by==="role"&&target.role==="searchbox"&&target.name==="Search by title, key, assignee or label"?document.querySelectorAll('input[type="search"][aria-label="Search by title, key, assignee or label"]'):[];
}});`;

	const trustedActions = projectMode
		? `
	let typed = false, opened = false;
	window.addEventListener("input",event=>{
		if(event.target.matches?.('input[type="search"][aria-label="${searchTarget.name}"]'))
			typed=event.isTrusted && event.target.value==="colour";
	},true);
	window.addEventListener("click",event=>{
		if(event.target.closest?.('[data-testid="task-#1"]'))
			opened=typed && event.isTrusted;
	},true);
	window.addEventListener("keydown",event=>{
		if(event.key==="Escape" && document.querySelector("dialog.detail[open]")){
			const search=document.querySelector('input[type="search"][aria-label="${searchTarget.name}"]');
			if(search?.value==="colour" && !(opened && event.isTrusted)) search.value="";
			opened=false;
		}
	},true);`
		: "";

	function site(broken) {
		const init =
			bootstrap +
			(broken
				? `
	window.addEventListener("keydown",event=>{
		if(event.key==="Escape" && document.querySelector("dialog.detail[open]")){
			const search=document.querySelector('input[type="search"][aria-label="${searchTarget.name}"]');
			if(search?.value==="colour") search.value="";
		}
	},true);`
				: trustedActions);
		const build = createHash("sha256")
			.update(html)
			.update(host)
			.update(helper)
			.update(init)
			.digest("hex");
		const demo = Bun.serve({
			async fetch(req, s) {
				if (req.headers.get("host") !== s.url.host)
					return new Response(null, { status: 403 });
				const path = new URL(req.url).pathname;
				if (req.method === "GET") {
					const contents = {
						"/": html,
						"/enable.js": init
							.replace("REVIEW_ORIGIN", JSON.stringify(reviewOrigin ?? ""))
							.replace("BUILD", JSON.stringify(build)),
						"/helper.js": helper,
						"/host.js": host,
					};
					if (Object.hasOwn(contents, path))
						return new Response(contents[path], {
							headers: {
								"Cache-Control": "no-store",
								"Content-Security-Policy": `frame-ancestors ${reviewOrigin ?? "'none'"}`,
								"Content-Type":
									path === "/" ? "text/html; charset=utf-8" : "text/javascript",
								"Referrer-Policy": "no-referrer",
								"X-Content-Type-Options": "nosniff",
								"X-Umpire-Build": build,
							},
						});
				}
				if (path === "/fixture" && req.method === "GET") {
					const body = new URL(req.url).searchParams.get("read");
					if (
						!body ||
						body.length > 8192 ||
						![
							"umpire_show_dashboard",
							"umpire_dashboard_archive",
							"umpire_dashboard_refresh",
							"umpire_dashboard_item",
						].includes(JSON.parse(body).name)
					)
						return new Response(null, { status: 403 });
					return fetch(new URL("/tool", upstream), {
						body,
						headers: {
							"Content-Type": "application/json",
							Origin: upstream.origin,
						},
						method: "POST",
						redirect: "error",
					});
				}
				return new Response(null, { status: 404 });
			},
			hostname: "127.0.0.1",
			maxRequestBodySize: 8192,
			port: 0,
		});

		sites.push(demo);
		return { build, origin: demo.url.origin };
	}
	const fixed = site(false);
	const broken = site(true);
	function run(...args) {
		return execFileSync("bun", [cli, "verify", ...args], {
			encoding: "utf8",
		});
	}
	async function plan(name, site, title, steps = dashboardSteps("task-#1")) {
		const input = printPlan(
			title,
			site.origin,
			site.build,
			"Print Studio",
			steps,
		);
		delete input.pullRequest;
		input.base = createHash("sha256").update(host).digest("hex");
		await writeFile(join(dir, "input.json"), JSON.stringify(input));
		const path = join(dir, `${name}.json`);
		await writeFile(path, run("plan", "--input", join(dir, "input.json")));
		return path;
	}
	const title = "Retain the board search";
	const baseline = await plan("fixed", fixed, title);
	const active = await plan("guide", broken, title);
	const common = ["--root", project, "--task", issue];
	async function seedRecordings() {
		const { chromium, expect } = await import("@playwright/test");
		const { recordWebJourney } = await import(
			join(runtime, "../skills/verify/assets/verify-record.mjs")
		);
		const browser = await chromium.launch({ headless: true });
		async function record(path, failure, example) {
			const guide = JSON.parse(await readFile(path, "utf8"));
			const page = await browser.newPage({
				reducedMotion: "reduce",
				viewport: { height: 960, width: 1440 },
			});
			await page.goto(guide.preview.origin);
			await expect(
				page.getByRole("heading", { name: "Print Studio" }),
			).toBeVisible();
			const search = page.getByRole("searchbox", { name: searchTarget.name });
			const task = page.getByTestId(example?.id ?? "task-#1");
			const body = page.getByTestId("task-description");
			const attempt = `${path}.attempt.json`;
			const recording = recordWebJourney(
				{
					guide,
					journeyId: "pilot",
					page,
					rrweb: true,
					testInfo: {
						annotations: [],
						outputPath: () => attempt,
						project: { name: "chromium" },
						retry: 0,
						title: guide.journeys[0].test,
					},
				},
				async ({ observe, move }) => {
					const query = example?.query ?? "colour";
					if (query) {
						await search.click();
						await search.pressSequentially(query, { delay: 130 });
						await observe("match", task, () =>
							expect(task).toContainText(example?.title ?? proof),
						);
						await dwell(700);
					}
					await move(task, { duration: 500 });
					await task.click();
					await observe("description", body, () =>
						expect(body).toHaveText(example?.body ?? description),
					);
					if (example?.query) return;
					await dwell(1000);
					await page.keyboard.press("Escape");
					await expect(page.locator("dialog.detail")).toBeHidden();
					await observe("focus", task, () => expect(task).toBeFocused());
					if (example) return;
					await dwell(850);
					await observe("search", search, async () =>
						assert.equal(
							await search.inputValue(),
							"colour",
							"Search cleared on Escape",
						),
					);
				},
			);
			if (failure) await assert.rejects(recording, /Search cleared on Escape/);
			else await recording;
			const data = JSON.parse(await readFile(attempt, "utf8"));
			assert.ok(data.rrweb?.length);
			assert.equal(data.frames.at(-1)?.outcome, failure ? "fail" : "pass");
			await page.close();
			return attempt;
		}
		try {
			const previous = await record(baseline, false);
			const screenshot = join(dir, "Expected search after Escape.jpg");
			const baselineAttempt = JSON.parse(await readFile(previous, "utf8"));
			await writeFile(
				screenshot,
				Buffer.from(baselineAttempt.frames.at(-1).image, "base64"),
				{ mode: 0o600 },
			);
			run(
				"library",
				...common,
				"--guide",
				baseline,
				"--attempt",
				previous,
				"--screenshot",
				screenshot,
			);
			for (const [i, example] of studioExamples.entries()) {
				const id = `task-#${i + 3}`;
				const [filter, open, close] = dashboardSteps(id);
				filter.action.value = example.query;
				filter.instruction = `Search for ${example.query}.`;
				filter.observations[0].question = `Can you see “${example.title}”?`;
				open.instruction = `Open “${example.title}”.`;
				open.observations[0].expected = example.body;
				open.observations[0].question = i
					? "Does the layout call for a 3 mm bleed?"
					: "Is the mix two parts indigo to one part black?";
				open.recovery = "Return to the board and reopen the task.";
				close.observations = close.observations.slice(0, 1);
				close.observations[0].question = "Did focus return to the poster task?";
				close.recovery = "Reopen the poster task and press Escape.";
				const path = await plan(
					`guide-${i}`,
					broken,
					example.test,
					example.query ? [filter, open] : [open, close],
				);
				const recording = await record(path, false, { ...example, id });
				run(
					"library",
					"--root",
					project,
					"--task",
					ids[i + 2],
					"--guide",
					path,
					"--attempt",
					recording,
				);
			}
			return await record(active, true);
		} finally {
			await browser.close();
		}
	}
	const attempt = projectMode ? undefined : await seedRecordings();
	const review = [
		cli,
		"verify",
		"review",
		...common,
		"--native",
		...(projectMode ? [] : ["--synthetic"]),
		"--background",
		"--dashboard",
		"--prerelease",
		"--guide",
		active,
		"--fix-guide",
		baseline,
		"--session",
		join(dir, "session"),
		...(attempt ? ["--attempt", attempt] : []),
		"--preview",
		broken.origin,
		"--build",
		broken.build,
	];
	server = spawn("bun", review, { stdio: ["ignore", "pipe", "inherit"] });
	const out = createInterface({ input: server.stdout });
	const { value } = await out[Symbol.asyncIterator]().next();
	const { url: link, dashboard } = JSON.parse(value);
	const url = new URL(link);
	reviewOrigin = url.origin;
	console.log(
		JSON.stringify({
			dashboard,
			dir,
			...(projectMode
				? { reviewFlags: review.filter((arg) => arg.startsWith("--")) }
				: {}),
			url: url.href,
			...broken,
			fixed,
			issue,
			pid: process.pid,
			project,
		}),
	);
	server.once("exit", stop);
} catch (e) {
	stop();
	console.error(e);
	process.exitCode = 1;
}
