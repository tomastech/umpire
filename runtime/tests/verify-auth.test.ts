import assert from "node:assert/strict";
import { mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { join } from "node:path";
import { test } from "node:test";
import { chromium } from "@playwright/test";
import { authCommand, authenticate, guideLogin } from "../verify-auth.ts";
import type { LoginSession } from "../verify-login.ts";
import { planGuide } from "../web-guide.ts";
import { backgroundCheck } from "../web-guide-background.ts";
import { projectPreview } from "../web-guide-project.ts";
import { serveGuide } from "../web-guide-session.ts";

function store() {
	const entries = new Map<string, string>();
	return {
		async delete({ name }: { name: string }) {
			return entries.delete(name);
		},
		entries,
		async get({ name }: { name: string }) {
			return entries.get(name) ?? null;
		},
		async set({
			name,
			value,
			persist,
		}: {
			name: string;
			value: string;
			persist: string;
		}) {
			assert.equal(persist, "local");
			entries.set(name, value);
		},
	};
}

const root = await realpath(process.cwd());
const profile = "pilot/Editor";
const args = (origin: string) => [
	"--root",
	root,
	"--profile",
	profile,
	"--origin",
	origin,
];
function prompt(
	staged = false,
	user = "fixture-account",
	entry = staged ? "/" : "/login",
) {
	const answers = [
		entry,
		staged ? "#comment" : "",
		"#email",
		staged ? "#next" : "",
		"#pass",
		"#submit",
		"/session",
		"/app",
		"#editor",
		"save",
		user,
		"fixture-word",
	];
	return async (_question: string, hidden?: boolean) => {
		assert.equal(!!hidden, answers.length <= 2);
		return answers.shift() ?? "";
	};
}

test("login setup, project and role boundaries, cancellation and removal use only the selected vault entry", async () => {
	const vault = store();
	const origin = "https://pilot.example";
	const options = args(origin);
	await authCommand(["setup", ...options], vault, prompt());
	assert.equal(vault.entries.size, 1);
	for (const [folder, site, role] of [
		[root, origin, "dev/Editor"],
		[root, origin, "pilot/Reader"],
		[root, `${origin}.org`, profile],
		[`${root}/other`, origin, profile],
	])
		await assert.rejects(
			authenticate(folder, site, role, vault),
			/Login unavailable/,
		);
	for (const id of [
		"production/Editor",
		"prod/Editor",
		"pilot/",
		"unknown/Reader",
	])
		for (const action of ["setup", "check", "open", "forget"])
			await assert.rejects(
				authCommand(
					[
						action,
						...(action === "open" ? ["--external"] : []),
						"--root",
						root,
						"--profile",
						id,
						"--origin",
						origin,
					],
					vault,
					prompt(),
				),
				/Production requires/,
			);
	await assert.rejects(
		authCommand(["open", ...options], vault),
		/integrated browser/,
	);
	await assert.rejects(
		authCommand(["check", "--external", ...options], vault),
		/umpire verify auth/,
	);
	const withUser = new URL(origin);
	withUser.username = "test";
	for (const site of [
		"http://pilot.example",
		withUser.href.slice(0, -1),
		"https://pilot.example/app",
	])
		await assert.rejects(
			authCommand(["setup", ...args(site)], vault, prompt()),
			/exact HTTPS/,
		);
	const previous = new Map(vault.entries);
	await assert.rejects(
		authCommand(["setup", ...options], vault, prompt(false, "  ")),
		/Enter both test credentials/,
	);
	const cancel = prompt();
	await assert.rejects(
		authCommand(["setup", ...options], vault, async (question, hidden) =>
			question.includes("Type save") ? "no" : cancel(question, hidden),
		),
		/cancelled/,
	);
	assert.deepEqual(vault.entries, previous);
	await assert.rejects(
		authCommand(
			["setup", ...options],
			{
				...vault,
				async set() {
					throw new Error("fixture-word");
				},
			},
			prompt(),
		),
		/^Error: Could not update the system vault/,
	);
	await authCommand(["forget", ...options], vault);
	assert.equal(vault.entries.size, 0);
});

const head = "b".repeat(40);
function editorGuide(origin: string, click = false) {
	return planGuide({
		authentication: "pilot",
		base: "a".repeat(40),
		criteria: [
			{
				authority: "agent",
				description: "Verify access",
				id: "browser",
				required: true,
			},
			{
				authority: "human",
				description: "Check the editor",
				id: "review",
				required: true,
			},
		],
		environment: "chromium",
		fixture: "Blog",
		head,
		journeys: [
			{
				id: "blog",
				route: "/app",
				steps: [
					{
						action: click
							? {
									kind: "click",
									target: { by: "role", name: "Comment", role: "button" },
								}
							: { kind: "observe" },
						automated: "browser",
						id: "editor",
						instruction: "Check the comment control.",
						observations: ["Comment", "Preview"].map((name) => ({
							check: "visible",
							human: "review",
							id: name.toLowerCase(),
							question: `Is ${name} visible?`,
							target: { by: "role", name, role: "button" },
						})),
						recovery: "Open the editor again.",
					},
				],
				test: "Open the editor",
			},
		],
		preview: { build: head, origin },
		repo: "example/blog",
		role: "Editor",
		schemaVersion: 1,
	});
}

async function reviewChecks(
	origin: string,
	login: LoginSession,
	directory: string,
) {
	const guide = editorGuide(origin);
	const { guideId, manual, revision, ...input } = guide;
	const journey = input.journeys[0];
	const first = journey.steps[0];
	const preview = first.observations.pop();
	assert.ok(preview);
	journey.steps.push({
		...first,
		action: { kind: "click", target: preview.target },
		id: "preview-step",
		instruction: "Open the preview.",
		observations: [preview],
	});
	const html = await readFile(
		join(root, "dist/plugin/runtime/verify.html"),
		"utf8",
	);
	const options = {
		attempts: [],
		background: root,
		directory,
		native: true,
		signIn: async () => login,
	};
	const plan = planGuide(input);
	const review = await serveGuide(plan, options, html);
	const browser = await chromium.launch();
	try {
		const page = await browser.newPage({
			viewport: { height: 700, width: 980 },
		});
		page.setDefaultTimeout(7500);
		await page.goto(review.url);
		const confirm = page.locator("#confirm");
		const proceed = page.locator("#continue-step");
		await confirm.click();
		await proceed.waitFor({ state: "visible" });
		await page.reload();
		await proceed.waitFor({ state: "visible" });
		assert.match(
			(await page.locator("#title").textContent()) ?? "",
			/Check 2 of 2/,
		);
		await proceed.click();
		await page
			.getByText("Playwright passed", { exact: true })
			.first()
			.waitFor();
		await confirm.click();
		await page.locator("#approve").waitFor({ state: "visible" });
		assert.equal((await page.context().cookies()).length, 0);
		assert.equal(await page.locator("iframe[src]").count(), 0);
		const fix = await serveGuide(
			plan,
			{
				...options,
				directory: join(directory, "fix"),
				retest: {
					id: guideId,
					observationId: "preview",
					run: 1,
					task: "fixture",
				},
			},
			html,
		);
		try {
			await page.goto(fix.url);
			await proceed.waitFor({ state: "visible" });
			assert.match(
				(await page.locator("#title").textContent()) ?? "",
				/Check 2 of 2/,
			);
			assert.match(
				(await page.locator("#progress").textContent()) ?? "",
				/0 of 2 reviewed/,
			);
		} finally {
			fix.server.close();
		}
	} finally {
		await browser.close();
		review.server.close();
	}
}

test("Playwright signs in before review, shares only a test session and blocks stale access", async () => {
	let expired = false;
	let challenge = "";
	let posts = 0;
	let forbidden = 0;
	let redirect = false;
	const server = createServer((req, res) => {
		res.setHeader("content-type", "text/html");
		if (req.url === "/")
			return res.end('<a id="comment" href="/staged">Comment</a>');
		if (req.url === "/login" || req.url === "/staged")
			return res.end(
				`<form action="/session" method="post"><input id="email" name="user">
				<button type="button" id="next" onclick="document.querySelector('#pass').hidden=false">Next</button>
				<input id="pass" type="password" name="pass" ${req.url === "/staged" ? "hidden" : ""}><button id="submit">Sign in</button></form>`,
			);
		if (req.url === "/session" && req.method === "POST") {
			let body = "";
			req.on("data", (chunk) => {
				body += chunk;
			});
			req.on("end", () => {
				if (body !== "user=fixture-account&pass=fixture-word") {
					res.writeHead(403);
					res.end();
					return;
				}
				posts++;
				res.writeHead(303, {
					location: redirect ? `http://localhost:${port}/other` : "/app",
					"set-cookie": "test=fixture-session; HttpOnly; Path=/",
				});
				res.end();
			});
			return;
		}
		if (req.url === "/other") forbidden++;
		if (req.url === "/app" && expired) {
			res.setHeader("x-umpire-build", head);
			return res.end('<input type="password">');
		}
		if (req.url === "/app" && !req.headers.cookie)
			return res.end(`<input id="email"><input id="pass" type="password"><button id="submit">Sign in</button>
				<script>document.querySelector("button").onclick = () => setTimeout(() => {
					document.cookie = "test=fixture-session; Path=/";
					document.body.innerHTML = '<main id="editor">Signed in</main>';
				}, 200)</script>`);
		if (
			req.url === "/app" &&
			!expired &&
			req.headers.cookie === "test=fixture-session"
		) {
			res.setHeader("x-umpire-build", head);
			return res.end(
				'<main id="editor"><button onclick="document.querySelector(\'input\').hidden=false">Comment</button><form><button type="button">Preview</button></form><input type="password" hidden></main>' +
					challenge,
			);
		}
		res.writeHead(401);
		res.end();
	});
	await new Promise<void>((ready) => server.listen(0, "127.0.0.1", ready));
	const address = server.address();
	assert.ok(address && typeof address !== "string");
	const port = address.port;
	const origin = `http://127.0.0.1:${port}`;
	const guide = editorGuide(origin);
	const vault = store();
	const directory = await mkdtemp(join(root, ".auth-test-"));
	try {
		await authCommand(["setup", ...args(origin)], vault, prompt());
		await assert.rejects(
			authCommand(
				["check", ...args(origin), "--script", "package.json"],
				vault,
			),
			/reviewed .mjs/,
		);
		assert.equal(posts, 0);
		const script = join(directory, "check.mjs");
		await writeFile(
			script,
			'export default async page=>{await page.getByRole("button",{name:"Preview"}).click()}',
		);
		await authCommand(["check", ...args(origin), "--script", script], vault);
		await authCommand(["setup", ...args(origin)], vault, prompt(true));
		await assert.rejects(
			guideLogin(guide, root, "dev/Editor", vault),
			/exact test/,
		);
		const login = await guideLogin(guide, root, profile, vault);
		assert.equal(posts, 2);
		await assert.rejects(
			serveGuide(
				guide,
				{
					attempts: [],
					background: root,
					directory,
					native: true,
					signIn: () => guideLogin(guide, root, profile, vault),
					start: "unknown",
				},
				"",
			),
			/Select an observation/,
		);
		assert.equal(posts, 2);
		assert.doesNotMatch(
			JSON.stringify({ guide, login }),
			/fixture-(word|session|account)/,
		);
		assert.throws(
			() => login.storage(root, origin, { ...guide, role: "Admin" }),
			/mismatched/,
		);
		await assert.rejects(
			serveGuide(
				guide,
				{
					attempts: [],
					background: root,
					capture: { days: 1, mib: 1 },
					directory,
					native: true,
					signIn: async () => login,
					start: "comment",
				},
				"",
			),
			/without shared access/,
		);
		await reviewChecks(origin, login, directory);
		const reauth = backgroundCheck(editorGuide(origin, true), root, {
			login,
			readOnly: true,
		});
		await reauth.finished;
		assert.equal(reauth.status().status, "failed");
		assert.match(reauth.status().message, /could not confirm/);
		reauth.close();
		const check = backgroundCheck(guide, root, { login, readOnly: true });
		const live = projectPreview(guide, root, "comment", login);
		try {
			const frame = await live.start({ height: 600, width: 980 }, "light");
			assert.equal(frame.status, "preparing", frame.message);
			const ready = await live.control({
				action: "project",
				generation: 0,
				intent: "refresh",
				view: frame.view,
			});
			assert.ok("status" in ready && ready.status === "ready");
			await live.validate(frame.view, "comment", true);
			await check.finished;
			assert.equal(check.status().status, "passed", check.status().message);
			await check.approval();
			expired = true;
			await assert.rejects(check.approval(), /expired/);
			await assert.rejects(live.validate(frame.view, "comment", true));
			assert.equal(posts, 2);
		} finally {
			live.close();
			check.close();
		}
		expired = false;
		challenge = '<dialog open><input autocomplete="one-time-code"></dialog>';
		await assert.rejects(guideLogin(guide, root, profile, vault), /MFA/);
		const stale = backgroundCheck(guide, root, { login, readOnly: true });
		await stale.finished;
		assert.equal(stale.status().status, "failed");
		stale.close();
		challenge = "";
		const interrupted = join(directory, "interrupted.mjs");
		await writeFile(
			interrupted,
			'export default async page=>{await page.getByRole("button",{name:"Comment"}).click()}',
		);
		await assert.rejects(
			authCommand(["check", ...args(origin), "--script", interrupted], vault),
			/MFA/,
		);
		const samePage = store();
		await authCommand(
			["setup", ...args(origin)],
			samePage,
			prompt(false, undefined, "/app"),
		);
		await authCommand(["check", ...args(origin)], samePage);
		redirect = true;
		await assert.rejects(
			guideLogin(guide, root, profile, vault),
			/Sign-in stopped/,
		);
		assert.equal(forbidden, 0);
	} finally {
		server.close();
		await rm(directory, { force: true, recursive: true });
	}
});
