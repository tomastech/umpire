import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { once } from "node:events";
import { readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { createInterface } from "node:readline/promises";
import {
	expect,
	type Locator,
	type Page,
	type TestInfo,
	test,
} from "@playwright/test";
import { serveGuide } from "@umpire/runtime/web-guide-session";
import { createCanonicalTempRoot } from "../../scripts/browser_helpers.mjs";

const cli = join(
	process.env.UMPIRE_E2E_TARGET ?? process.cwd(),
	"dist/plugin/runtime/cli.js",
);
const { recordWebJourney } = await import(
	join(cli, "../../skills/verify/assets/web-guide-record.mjs")
);
type Recorder = {
	observe(
		id: string,
		target: Locator,
		assertion: () => Promise<void>,
	): Promise<void>;
	move(target: Locator, options?: { duration: number }): Promise<void>;
};

async function plan(
	testInfo: TestInfo,
	origin: string,
	head: string,
	fixture: string,
	steps: unknown[],
) {
	const input = {
		base: "a".repeat(head.length),
		criteria: [
			{
				authority: "agent",
				description: "Exercise the browser journey",
				id: "browser",
				required: true,
			},
			{
				authority: "human",
				description: "Inspect the highlighted results",
				id: "review",
				required: true,
			},
		],
		environment: "chromium",
		fixture,
		head,
		journeys: [{ id: "pilot", route: "/", steps, test: testInfo.title }],
		preview: { build: head, origin },
		pullRequest: 3,
		repo: "example/print-studio",
		role: "Design",
		schemaVersion: 1,
	};
	const path = testInfo.outputPath("plan.json");
	await writeFile(path, JSON.stringify(input));
	const result = execFileSync(
		"bun",
		[cli, "web-guide", "plan", "--input", path],
		{ encoding: "utf8" },
	);
	await writeFile(testInfo.outputPath("guide.json"), result);
	return JSON.parse(result);
}

async function review(page: Page, info: TestInfo, run: () => Promise<void>) {
	const session = await createCanonicalTempRoot("umpire-guide-pilot-");
	const directory = process.env.UMPIRE_E2E_ATTEMPTS;
	const id = info.annotations.find(
		(a) => a.type === "umpire-attempt",
	)?.description;
	if (!id) throw new Error("Missing recording.");
	const attempt = directory
		? join(directory, id, "attempt.json")
		: info.outputPath("attempt.json");
	const server = spawn(
		"bun",
		[
			cli,
			"web-guide",
			"review",
			"--guide",
			info.outputPath("guide.json"),
			"--attempt",
			attempt,
			"--session",
			session,
		],
		{ stdio: ["ignore", "pipe", "inherit"] },
	);
	const exited = once(server, "exit");
	const lines = createInterface({ input: server.stdout });
	try {
		const { value: url } = await lines[Symbol.asyncIterator]().next();
		if (!url?.startsWith("http://127.0.0.1:"))
			throw new Error("Packaged review did not start.");
		await page.goto(url);
		await expect(page.locator("#workspace")).toBeVisible();
		await run();
	} finally {
		lines.close();
		server.kill("SIGTERM");
		await exited;
		await rm(session, { force: true, recursive: true });
	}
}

const proof = "Prepare the colour proof";
const description = "Check the registration marks against the proof.";
const focusQuestion = "Did focus return to the proof task?";
const searchQuestion = "Does the search field still contain “colour”?";
const matchQuestion = "Can you see Prepare the colour proof?";
const detailQuestion = "Does the description mention registration marks?";
const searchTarget = {
	by: "role",
	name: "Search by title, key, assignee or label",
	role: "searchbox",
};
const drawerTarget = { by: "testId", name: "task-description" };
function dashboardSteps(name: string) {
	const taskTarget = { by: "testId", name };
	return [
		{
			action: { kind: "fill", target: searchTarget, value: "colour" },
			automated: "browser",
			id: "filter",
			instruction: "Search for colour.",
			observations: [
				{
					check: "visible",
					human: "review",
					id: "match",
					question: matchQuestion,
					target: taskTarget,
				},
			],
			recovery: "Clear the search and try again.",
		},
		{
			action: { kind: "click", target: taskTarget },
			automated: "browser",
			id: "open",
			instruction: "Open Prepare the colour proof.",
			observations: [
				{
					check: "text",
					expected: description,
					human: "review",
					id: "description",
					question: detailQuestion,
					target: drawerTarget,
				},
			],
			recovery: "Return to the filtered board.",
		},
		{
			action: { key: "Escape", kind: "press" },
			automated: "browser",
			id: "close",
			instruction: "Press Escape to close the task.",
			observations: [
				{
					check: "focused",
					human: "review",
					id: "focus",
					question: focusQuestion,
					target: taskTarget,
				},
				{
					check: "value",
					expected: "colour",
					human: "review",
					id: "search",
					question: searchQuestion,
					target: searchTarget,
				},
			],
			recovery: "Reopen the proof task and press Escape.",
		},
	];
}

test("one live window keeps Escape in the app and the search result clear of the guide", async () => {
	const origin = "https://studio.invalid";
	const steps = dashboardSteps("proof");
	const body = `<!doctype html>
<input type="search" aria-label="${searchTarget.name}" style="position:fixed;right:24px;bottom:24px">
<button data-testid="proof" onclick="document.querySelector('dialog').showModal()">${proof}</button>
<dialog onclose="document.querySelector('input').value=''"><p data-testid="${drawerTarget.name}">${description}</p></dialog>`;
	const head = createHash("sha256").update(body).digest("hex");
	const guide = await plan(test.info(), origin, head, "Print Studio", steps);
	const directory = await createCanonicalTempRoot("umpire-guide-live-");
	const { server, page, url } = await serveGuide(
		guide,
		{
			attempts: [],
			directory,
			live: { build: head, headless: true, origin, root: process.cwd() },
		},
		await readFile(join(cli, "../web-guide.html"), "utf8"),
	);
	try {
		assert(page);
		const viewport = { height: 740, width: 320 };
		await page.setViewportSize(viewport);
		let blocked = false;
		await page.route(`${origin}/`, (route) =>
			route.fulfill({
				body,
				contentType: "text/html",
				headers: blocked
					? { "X-Frame-Options": "DENY", "X-Umpire-Build": head }
					: { "X-Umpire-Build": head },
			}),
		);
		await page.goto(url);
		const frame = page.locator("#umpire-preview");
		const app = frame.contentFrame();
		const search = app.getByRole("searchbox");
		const task = app.getByTestId("proof");
		const instruction = page.locator("#instruction");
		const result = page.locator("#result");
		const confirm = page.locator("#confirm");
		async function action(index: number) {
			await expect(instruction).toHaveText(steps[index].instruction);
			await expect(result).toBeEnabled();
		}
		await action(0);
		await expect(frame).toHaveJSProperty("contentDocument", null);
		expect(await frame.boundingBox()).toEqual({ x: 0, y: 0, ...viewport });
		expect(await search.evaluate(() => document.referrer)).toBe("");
		const before = await search.boundingBox();
		await page.locator("#pause").click();
		await expect(page.locator("#pause")).toHaveText("Resume guide");
		expect(await search.boundingBox()).toEqual(before);
		await page.locator("#pause").click();
		await action(0);
		await search.fill("colour");
		await result.click();
		await confirm.click();
		await action(1);
		await task.click();
		await result.click();
		await confirm.click();
		await action(2);
		await page.keyboard.press("Escape");
		await expect(task).toBeFocused();
		await expect(search).toHaveValue("");
		await result.click();
		await expect(page.locator("#prompt")).toHaveText(focusQuestion);
		await confirm.click();
		await expect(page.locator("#prompt")).toHaveText(searchQuestion);
		await expect(confirm).toBeDisabled();
		expect(await search.boundingBox()).toEqual(before);
		await search.click({ trial: true });
		await page.locator("#note").fill("Search cleared on Escape.");
		await page.locator("#reject").click();
		await expect(page.locator("#list")).toContainText("Rejected");
		await page.locator("#draft").click();
		await expect(page.locator("#output")).toHaveValue(
			/^Request changes.*pilot\/close\/search[^\n]*live mismatch → reject · Search cleared on Escape/s,
		);
		await page.locator("#back").click();
		blocked = true;
		await page.locator("#restart").click();
		await expect(page.locator("#live-status")).toContainText(
			"framing permission",
		);
		await expect(confirm).toBeDisabled();
		await page.locator("#watch").click();
		await expect(frame).toBeHidden();
		await expect(page.locator("#try")).toBeVisible();
		expect(page.context().pages()).toHaveLength(1);
	} finally {
		await page?.context().close();
		server.close();
		await rm(directory, { force: true, recursive: true });
	}
});

async function expectSpotlight(
	page: Page,
	box: Awaited<ReturnType<Locator["boundingBox"]>>,
	width: number,
	height: number,
) {
	await expect(page.locator(".replay-highlight")).toBeVisible();
	const screen = await page.locator(".replay-screen").boundingBox();
	const mark = await page.locator(".replay-highlight").boundingBox();
	if (!box || !screen || !mark) throw new Error("Missing highlighted region.");
	expect((mark.x - screen.x) / screen.width).toBeCloseTo(box.x / width);
	expect((mark.y - screen.y) / screen.height).toBeCloseTo(box.y / height);
	expect(mark.width / screen.width).toBeCloseTo(box.width / width);
	expect(mark.height / screen.height).toBeCloseTo(box.height / height);
}

for (const width of [1440, 320]) {
	test(`Print Studio reviews focus separately from a cleared search at ${width}px`, async ({
		page,
	}, info) => {
		const preview = process.env.UMPIRE_PREVIEW_URL;
		if (!preview) throw new Error("The dashboard fixture did not start.");
		const height = width === 320 ? 740 : 960;
		await page.setViewportSize({ height, width });
		await page.emulateMedia({
			colorScheme: width === 320 ? "dark" : "light",
			reducedMotion: "reduce",
		});
		await page.clock.setFixedTime(new Date("2026-11-25T12:00:00Z"));
		await page.goto(preview);
		await expect(
			page.getByRole("heading", { name: "Print Studio" }),
		).toBeVisible();
		const search = page.getByRole("searchbox", { name: searchTarget.name });
		const task = page
			.getByRole("region", { exact: true, name: "Ready" })
			.getByRole("button", { name: /Prepare the colour proof/ });
		const taskId = await task.getAttribute("data-testid");
		if (!taskId) throw new Error("Proof task has no stable test target.");
		await expect(page.getByTestId(taskId)).toHaveCount(1);
		const guide = await plan(
			info,
			new URL(preview).origin,
			"b".repeat(40),
			"Print Studio",
			dashboardSteps(taskId),
		);
		const drawer = page.getByTestId(drawerTarget.name);
		await assert.rejects(
			recordWebJourney(
				{ guide, journeyId: "pilot", page, testInfo: info },
				async ({ observe }: Recorder) => {
					await search.fill("colour");
					await observe("match", task, () => expect(task).toContainText(proof));
					await task.click();
					await expect(page.getByRole("dialog", { name: proof })).toBeVisible();
					await observe("description", drawer, () =>
						expect(drawer).toHaveText(description),
					);
					await page.keyboard.press("Escape");
					await expect(search).toHaveValue("colour");
					await search.evaluate((el: HTMLInputElement) => {
						el.value = "";
					});
					await observe("focus", task, () => expect(task).toBeFocused());
					await observe("search", search, async () =>
						assert.equal(
							await search.inputValue(),
							"colour",
							"Search was cleared",
						),
					);
				},
			),
			/Search was cleared/,
		);
		const focusBox = await task.boundingBox();
		const searchBox = await search.boundingBox();
		await page.screenshot({ path: info.outputPath(`clean-${width}.png`) });
		await review(page, info, async () => {
			const confirm = page.locator("#confirm");
			const prompt = page.locator("#prompt");
			for (const question of [matchQuestion, detailQuestion]) {
				await expect(prompt).toHaveText(question);
				await confirm.click();
			}
			await expect(prompt).toHaveText(focusQuestion);
			await expectSpotlight(page, focusBox, width, height);
			await expect(confirm).toBeEnabled();
			await confirm.press("Enter");
			await expect(prompt).toHaveText(searchQuestion);
			const note = "The search field is empty after Escape.";
			await page.locator("#note").fill(note);
			await page.reload();
			await expect(prompt).toHaveText(searchQuestion);
			await expect(page.locator("#note")).toHaveValue(note);
			await expect(page.locator(".replay-result")).toContainText("Failed");
			await expect(confirm).toBeDisabled();
			await expectSpotlight(page, searchBox, width, height);
			expect(
				await page.evaluate(() => document.documentElement.scrollWidth),
			).toBe(width);
			await page.screenshot({
				fullPage: true,
				path: info.outputPath(`review-${width}.png`),
			});
			await page.locator("#reject").click();
			await expect(
				page.locator("#list").getByRole("button", { name: searchQuestion }),
			).toContainText(/reject/i);
			await expect(
				page.locator("#list").getByRole("button", { name: focusQuestion }),
			).toContainText(/confirm/i);
			await page.locator("#draft").click();
			const output = page.getByRole("dialog").locator("#output");
			await expect(output).toHaveValue(
				/The search field is empty after Escape/,
			);
			const text = await output.inputValue();
			expect(text).not.toContain("data:image");
			await page.evaluate(() => {
				let copy = "";
				Object.defineProperty(navigator, "clipboard", {
					value: {
						readText: async () => copy,
						writeText: async (value: string) => {
							copy = value;
						},
					},
				});
			});
			await page.locator("#copy").click();
			await expect
				.poll(() => page.evaluate(() => navigator.clipboard.readText()))
				.toBe(text);
			const feedback = info.outputPath("review.txt");
			const file = info.outputPath("guide.json");
			const command = (...args: string[]) =>
				JSON.parse(
					execFileSync(
						"bun",
						[cli, "web-guide", ...args, "--feedback", feedback],
						{ encoding: "utf8" },
					),
				);
			if (width === 320) {
				await page.locator("#format").selectOption("markdown");
				await expect(output).toHaveValue(/^## Request changes/);
			}
			await writeFile(feedback, await output.inputValue());
			const preview = command("import", "--guide", file);
			expect(preview.verified).toBe(false);
			expect(
				preview.decisions.map((d: { verdict: string }) => d.verdict),
			).toEqual(["confirm", "confirm", "confirm", "reject"]);
			const prior = info.outputPath("prior.json");
			await writeFile(prior, JSON.stringify(guide));
			await plan(
				info,
				guide.preview.origin,
				"c".repeat(40),
				"Print Studio",
				dashboardSteps(taskId),
			);
			const recheck = command(
				"recheck",
				"--guide",
				file,
				"--previous",
				prior,
				"--affected",
				"pilot",
			);
			expect(recheck.start).toBe("search");
			expect(recheck.status).toBe("pending");
			await writeFile(file, JSON.stringify(guide));
		});
	});
}

const siteStyle = `<!doctype html><meta charset="utf-8"><title>Light studies</title><style>
body{margin:0;color:#173b3e;background:#f9f5ea;font:18px system-ui}
main{width:720px;margin:12vh auto}
h1{font:64px Georgia;margin:.4em 0}
a{color:inherit;text-underline-offset:.35em}
section{position:relative;overflow:hidden;height:260px;background:#f9c387;border-radius:20px;margin:32px 0}
section:before{content:"";position:absolute;left:45%;top:30px;width:86px;height:86px;background:#fff2c0;border-radius:50%}
figure{margin:0;position:absolute;bottom:-180px;left:-15%;width:95%;height:360px;background:#559186;border-radius:50%}
#dunes{left:16%;bottom:-230px;background:#16454a}
nav{display:flex;justify-content:space-between}
button{background:transparent;color:inherit;width:160px;padding:16px;border:2px solid currentColor;border-radius:40px;font:inherit}
button:is(:hover,:focus-visible){background:#16454a;color:white}
</style><main><p>PRINT STUDIO &nbsp; / &nbsp; FIELD NOTES</p>`;
const home = `${siteStyle}<h1>Light studies</h1><a href="/ridge">Open the ridge study</a></main>`;
const scene = `${siteStyle}<h1>Ridge at dusk</h1><section role="img" aria-label="Ridge layers"><figure id="hills"></figure><figure id="dunes"></figure></section>
<nav><button>Day</button><button>Reset</button><button>Night</button></nav></main>
<script>
document.addEventListener('pointermove',event=>{
  const dx=matchMedia('(prefers-reduced-motion: reduce)').matches?0:event.clientX-innerWidth/2;
  document.querySelector('#hills').style.transform='translateX('+dx/20+'px)';
  document.querySelector('#dunes').style.transform='translateX('+dx/10+'px)';
});
</script>`;

test("a private replay follows a second document and a real pointer sweep", async ({
	page,
}, info) => {
	const origin = "https://study.invalid";
	const head = createHash("sha256").update(home).update(scene).digest("hex");
	let requests = 0;
	await page.route(`${origin}/**`, async (route) => {
		requests++;
		await route.fulfill({
			body: new URL(route.request().url()).pathname === "/" ? home : scene,
			contentType: "text/html",
			headers: { "X-Umpire-Build": head },
		});
	});
	const link = { by: "role", name: "Open the ridge study", role: "link" };
	const result = { by: "role", name: "Ridge at dusk", role: "heading" };
	const layers = { by: "role", name: "Ridge layers", role: "img" };
	const sweep = ["Day", "Night", "Reset"];
	const steps = [
		{
			action: { kind: "observe" },
			automated: "browser",
			id: "visit",
			instruction: "Find the ridge study.",
			observations: [
				{
					check: "visible",
					human: "review",
					id: "start",
					question: "Can you find the ridge study?",
					target: link,
				},
			],
			recovery: "Return to Light studies.",
		},
		{
			action: { kind: "click", target: link },
			automated: "browser",
			id: "open",
			instruction: "Open the ridge study.",
			observations: [
				{
					check: "visible",
					human: "review",
					id: "arrival",
					question: "Did Ridge at dusk open?",
					target: result,
				},
			],
			recovery: "Go back to Light studies.",
			route: "/ridge",
		},
		...sweep.map((name) => {
			const target = { by: "role", name, role: "button" };
			return {
				action: { kind: "hover", target },
				automated: "browser",
				id: `hover-${name}`,
				instruction: `Move the pointer to ${name}.`,
				observations: [
					{
						check: "hovered",
						human: "review",
						id: `button-${name}`,
						question: `Is ${name} highlighted?`,
						target,
					},
					{
						check: "visible",
						human: "review",
						id: name,
						question:
							name === "Reset"
								? "Have both layers returned to center?"
								: `Does the foreground move farther toward ${name}?`,
						target: layers,
					},
				],
				recovery: "Return to the center.",
				route: "/ridge",
			};
		}),
	];
	const guide = await plan(info, origin, head, "Light studies", steps);
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.goto(origin);
	const study = page.getByRole("link", { name: link.name });
	const heading = page.getByRole("heading", { name: result.name });
	const sceneImage = page.getByRole("img", { name: layers.name });
	await recordWebJourney(
		{ guide, journeyId: "pilot", page, testInfo: info },
		async ({ move, observe }: Recorder) => {
			await observe("start", study, () => expect(study).toBeVisible());
			await study.click();
			await expect(page).toHaveURL(`${origin}/ridge`);
			await observe("arrival", heading, () => expect(heading).toBeVisible());
			for (const name of sweep) {
				const target = page.getByRole("button", { name });
				await move(target, { duration: 400 });
				await observe(`button-${name}`, target, async () => {
					await expect(target).toHaveCSS("background-color", "rgb(22, 69, 74)");
				});
				await observe(name, sceneImage, async () => {
					const dx = name === "Day" ? -280 : name === "Night" ? 280 : 0;
					expect(
						await page
							.locator("figure")
							.evaluateAll((nodes) =>
								nodes.map(
									(el) => new DOMMatrix(getComputedStyle(el).transform).m41,
								),
							),
					).toEqual([dx / 20, dx / 10]);
				});
			}
		},
	);
	const documents = requests;
	await review(page, info, async () => {
		await page.getByRole("button", { exact: true, name: "Play" }).click();
		await expect(page.locator("#prompt")).toHaveText(
			"Have both layers returned to center?",
		);
		await expect(page.locator(".replay-cursor")).toBeVisible();
		await expect(page.locator("#confirm")).toBeEnabled();
		await page.screenshot({ path: info.outputPath("review-sweep.png") });
		expect(requests).toBe(documents);
	});
});
