import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import { test } from "node:test";
import {
	type GuideAttempt,
	type GuideTarget,
	guideAttempt,
} from "@umpire/contracts/web-guide";
import {
	type RegressionInput,
	regressionInput,
} from "@umpire/contracts/web-guide-regression";
import { planGuide } from "../web-guide.ts";
import { backgroundCheck } from "../web-guide-background.ts";
import { openLive } from "../web-guide-live.ts";
import {
	runInspectRegression,
	runRegression,
} from "../web-guide-regression.ts";

const head = "b".repeat(40);
const fix = "c".repeat(40);
const target: GuideTarget = { by: "role", name: "Search", role: "searchbox" };
function guide(origin: string) {
	return planGuide({
		base: "a".repeat(40),
		criteria: [
			{
				authority: "agent",
				description: "Search",
				id: "browser",
				required: true,
			},
			{
				authority: "human",
				description: "Check value",
				id: "review",
				required: true,
			},
		],
		environment: "chromium",
		fixture: "Synthetic search",
		head,
		journeys: [
			{
				id: "find",
				route: "/",
				steps: [
					{
						action: { kind: "fill", target, value: "co" },
						automated: "browser",
						id: "type",
						instruction: "Search",
						observations: [
							{
								check: "value",
								expected: "co",
								human: "review",
								id: "query",
								question: "Value still present?",
								target,
							},
						],
						recovery: "Try again",
					},
				],
				test: "Find a task",
			},
		],
		preview: { build: head, origin },
		repo: "example/studio",
		role: "Design",
		schemaVersion: 1,
	});
}
const input: RegressionInput = {
	interactions: [
		{ kind: "click", target, time: 0 },
		{ kind: "fill", target, time: 50, value: "c" },
		{ kind: "fill", target, time: 180, value: "co" },
	],
	observationId: "query",
};

test("a regression uses only authorized controls, prerequisites and fixture data", async () => {
	const local = guide("http://127.0.0.1:8000");
	const root = process.cwd();
	assert.equal((await runRegression(local, root, input)).status, "manual");
	assert.equal(
		(
			await runRegression(
				guide("https://example.test"),
				root,
				input,
				undefined,
				true,
			)
		).status,
		"manual",
	);
	for (const attempt of [
		{ interactions: [] },
		{ interactions: input.interactions.slice(0, 2) },
		{
			interactions: [
				...input.interactions,
				{ kind: "fill", target, time: 220, value: "private" },
			],
		},
		{
			interactions: [
				...input.interactions,
				{ key: "Enter", kind: "press", time: 220 },
			],
		},
		{
			interactions: [
				...input.interactions,
				{ kind: "click", target: { by: "testId", name: "delete" }, time: 220 },
			],
		},
		{ build: fix },
	]) {
		const result = await runRegression(
			local,
			root,
			regressionInput.parse({ ...input, ...attempt }),
			undefined,
			true,
		);
		assert.equal(result.status, "manual");
		assert.equal(result.source, "");
	}
	assert.equal(
		regressionInput.safeParse({ ...input, source: "untrusted" }).success,
		false,
	);
});

test("approval stays closed during regression checks and on error", async () => {
	const local = { ...guide("http://127.0.0.1:8000"), journeys: [] };
	let blocked: boolean | undefined;
	const check = backgroundCheck(local, process.cwd(), {
		readOnly: true,
		async regressions() {
			throw new Error("Fixture unavailable");
		},
		report(_, flag) {
			blocked = flag;
		},
	});
	assert.equal(check.status().status, "running");
	await assert.rejects(check.approval());
	await check.finished;
	assert.equal(check.status().status, "failed");
	assert.equal(blocked, true);
	await assert.rejects(check.approval());
});

test("Inspect requires the exact guide prefix and a proven original before verifying a fix", async () => {
	const local = guide("http://127.0.0.1:8000");
	for (const request of [
		input,
		{ ...input, interactions: [] },
		{
			...input,
			interactions: [
				{ kind: "fill", target, time: 0, value: "other" } as const,
			],
		},
		{ ...input, build: fix, interactions: input.interactions.slice(-1) },
	]) {
		const { result, attempt } = await runInspectRegression(
			local,
			process.cwd(),
			request,
		);
		assert.equal(result.status, "manual");
		assert.equal(result.source, "");
		assert.equal(attempt, undefined);
	}
});

test("Inspect and live review agree on exact whitespace in preformatted text", {
	skip: process.env.UMPIRE_REGRESSION_BROWSER !== "1",
}, async () => {
	let build = head;
	let text = "Red Sky";
	let hidden = false;
	const server = createServer((_req, res) => {
		res.writeHead(200, {
			"content-type": "text/html",
			"X-Umpire-Build": build,
		});
		res.end(`<pre data-testid="line" ${hidden ? "hidden" : ""}>${text}</pre>`);
	}).listen(0, "127.0.0.1");
	try {
		await once(server, "listening");
		const address = server.address();
		assert.ok(address && typeof address === "object");
		const origin = `http://127.0.0.1:${address.port}`;
		const { guideId, revision, manual, ...input } = guide(origin);
		const step = input.journeys[0].steps[0];
		step.action = { kind: "observe" };
		step.observations[0] = {
			...step.observations[0],
			check: "text",
			expected: "Blue Sky <sea>",
			target: { by: "testId", name: "line" },
		};
		const request = { interactions: [], observationId: "query" };
		const root = process.cwd();
		const local = planGuide(input);
		const before = await runInspectRegression(local, root, request);
		assert.equal(before.result.failures, 2);
		assert.match(before.result.source, /checkVisibility/);
		const literal = before.result.source.match(/\.toBe\(("[^\n]+")\)/)?.[1];
		assert.ok(literal);
		assert.doesNotMatch(literal, /[<>]/);
		assert.equal(JSON.parse(literal), "Blue Sky <sea>");
		build = fix;
		const preview = { build, origin };
		const corrected = planGuide({ ...input, head: build, preview });
		for (const state of ["extra space", "hidden", "exact"]) {
			hidden = state === "hidden";
			text =
				state === "extra space"
					? "Blue  Sky &lt;sea&gt;"
					: "Blue Sky &lt;sea&gt;";
			const exact = state === "exact";
			const after = await runInspectRegression(
				local,
				root,
				{ ...request, build },
				before.result,
				preview,
			);
			assert.equal(after.result.source, before.result.source);
			assert.equal(
				after.result.status,
				exact ? "protected" : "reproduced",
				after.result.message,
			);
			const live = await openLive(corrected, {
				...preview,
				headless: true,
				root,
			});
			try {
				await live.start("find");
				const inspection = await live.inspect("find", "type", "query");
				assert.equal(inspection.status === "ready", exact);
			} finally {
				await live.close();
			}
		}
	} finally {
		server.closeAllConnections();
		server.close();
	}
});

test("approval must still be fresh after the last route check", {
	skip: process.env.UMPIRE_REGRESSION_BROWSER !== "1",
}, async () => {
	const now = Date.now;
	let finishAt: number | undefined;
	const server = createServer((_req, res) => {
		if (finishAt !== undefined) Date.now = () => finishAt ?? now();
		res.writeHead(200, { "content-type": "text/html", "X-Umpire-Build": head });
		res.end('<input type="search" aria-label="Search">');
	}).listen(0, "127.0.0.1");
	try {
		await once(server, "listening");
		const address = server.address();
		assert.ok(address && typeof address === "object");
		const local = guide(`http://127.0.0.1:${address.port}`);
		const check = backgroundCheck(local, process.cwd());
		await check.finished;
		const deadline =
			Date.parse((await check.approval()).checkedAt) + 30 * 60_000;
		Date.now = () => deadline - 1;
		finishAt = deadline;
		assert.equal(Date.parse((await check.approval()).approvedAt), deadline);
		Date.now = () => deadline - 1;
		finishAt = deadline + 1;
		await assert.rejects(check.approval(), /expired/);
		assert.equal(check.status().status, "failed");
		await assert.rejects(check.approval(), /Wait for Playwright/);
		check.close();
	} finally {
		Date.now = now;
		server.closeAllConnections();
		server.close();
	}
});

test("Inspect captures the complete guided path to a pinned assertion on both builds and blocks private controls", {
	skip: process.env.UMPIRE_REGRESSION_BROWSER !== "1",
}, async () => {
	let build = head;
	let masked = false;
	const server = createServer((_req, res) => {
		res.writeHead(200, {
			"content-type": "text/html",
			"X-Umpire-Build": build,
		});
		res.end(`<input type="search" aria-label="Search" ${masked ? "data-umpire-private" : ""}>
			<button>Reset</button>
			<input type="password" value="sensitive">
			<script>
			document.onkeydown=e=>{
				e.preventDefault();
				if(e.key==="Escape" && ${build === head})document.querySelector("input").value="";
			};
			</script>`);
	}).listen(0, "127.0.0.1");
	try {
		await once(server, "listening");
		const address = server.address();
		assert.ok(address && typeof address === "object");
		const local = guide(`http://127.0.0.1:${address.port}`);
		const steps = local.journeys[0].steps;
		steps.push({
			...steps[0],
			action: { key: "Escape", kind: "press" },
			id: "escape",
			observations: [
				{
					check: "visible",
					human: "review",
					id: "reset",
					question: "Reset visible?",
					target: { by: "role", name: "Reset", role: "button" },
				},
			],
		});
		const root = process.cwd();
		const request: RegressionInput = {
			check: "value",
			expected: "co",
			interactions: [
				{ kind: "fill", target, time: 0, value: "co" },
				{ key: "Escape", kind: "press", time: 1 },
			],
			observationId: "reset",
			target,
		};
		const original = await runInspectRegression(local, root, request);
		assert.equal(original.result.status, "reproduced", original.result.message);
		assert.equal(original.result.failures, 2);
		assert.match(original.result.source, /keyboard.press\("Escape"\)/);
		assert.match(original.result.source, /toHaveValue\("co"\)/);
		const before = guideAttempt.parse(original.attempt);
		assert.deepEqual(
			before.frames.map((f) => [f.observationId, f.outcome]),
			[
				["query", "pending"],
				["reset", "fail"],
			],
		);
		assert.ok(before.frames.every((f) => f.rect && f.image.startsWith("/9j/")));
		assert.equal(before.status, "failed");
		build = fix;
		const retry = (expected = "co") =>
			runInspectRegression(
				local,
				root,
				{ ...request, build, expected },
				original.result,
				{ build, origin: local.preview.origin },
			);
		assert.equal((await retry("changed")).result.status, "manual");
		masked = true;
		const blocked = await retry();
		assert.equal(blocked.result.status, "manual");
		assert.equal(blocked.attempt, undefined);
		masked = false;
		const fixed = await retry();
		assert.equal(fixed.result.status, "protected", fixed.result.message);
		assert.equal(fixed.result.trials, 2);
		assert.equal(fixed.result.source, original.result.source);
		const after = guideAttempt.parse(fixed.attempt);
		assert.equal(after.status, "passed");
		assert.deepEqual(
			after.frames.map((f) => f.outcome),
			["pending", "pass"],
		);
	} finally {
		server.closeAllConnections();
		server.close();
	}
});

test("reproduction checks timing and requires the same failing test to pass twice against the selected fix", {
	skip: process.env.UMPIRE_REGRESSION_BROWSER !== "1",
}, async () => {
	let build = head;
	const server = createServer((_req, res) => {
		res.writeHead(200, {
			"content-type": "text/html",
			"X-Umpire-Build": build,
		});
		res.end(`<input type="search" aria-label="Search">
				<script>
				let prior=0;
				document.querySelector('input').oninput=e=>{
					if (${build === head} && e.target.value==='co' && prior && performance.now()-prior>70) e.target.value='bug';
					prior=performance.now();
				};
				</script>`);
	}).listen(0, "127.0.0.1");
	try {
		await once(server, "listening");
		const address = server.address();
		assert.ok(address && typeof address === "object");
		const local = guide(`http://127.0.0.1:${address.port}`);
		const root = process.cwd();
		const attempts: GuideAttempt[] = [];
		const capture = (attempt: GuideAttempt) => attempts.push(attempt);
		const before = await runRegression(
			local,
			root,
			input,
			undefined,
			true,
			undefined,
			capture,
		);
		assert.equal(before.status, "reproduced", before.message);
		assert.equal(before.failures, 2);
		assert.equal(attempts.length, 1);
		const replay = guideAttempt.parse(attempts[0]);
		assert.equal(replay.guideId, local.guideId);
		assert.equal(replay.journeyId, "find");
		assert.equal(replay.regression?.check, "value");
		assert.equal(replay.status, "failed");
		assert.equal(replay.frames.length, 1);
		assert.equal(replay.frames[0].observationId, "query");
		assert.equal(replay.frames[0].outcome, "fail");
		assert.ok(replay.frames[0].rect);
		assert.ok(replay.frames[0].time >= 1000);
		assert.match(replay.frames[0].image, /^\/9j\//);
		assert.match(before.source, /waitForTimeout\(130\)/);
		assert.match(before.source, /pressSequentially/);
		assert.match(before.source, /context\.unrouteAll\(\{ behavior: "wait"/);
		assert.equal(
			(
				await runRegression(
					local,
					root,
					{ ...input, build: fix },
					before,
					true,
					undefined,
					capture,
				)
			).status,
			"manual",
		);
		assert.equal(attempts.length, 1);
		build = fix;
		assert.equal(
			(
				await runRegression(
					local,
					root,
					{ ...input, build: fix, expected: "changed" },
					before,
					true,
				)
			).status,
			"manual",
		);
		const after = await runRegression(
			local,
			root,
			{ ...input, build: fix },
			before,
			true,
			undefined,
			capture,
		);
		assert.equal(attempts.length, 1);
		assert.equal(after.status, "protected", after.message);
		assert.equal(after.source, before.source);
		assert.equal(after.failures, 0);
	} finally {
		server.closeAllConnections();
		server.close();
	}
});

test("read-only background replays stop at the first failure and require the approved build", {
	skip: process.env.UMPIRE_REGRESSION_BROWSER !== "1",
}, async () => {
	let build = head;
	let broken = true;
	const server = createServer((_req, res) => {
		res.writeHead(200, {
			"content-type": "text/html",
			"X-Umpire-Build": build,
		});
		res.end(`<input type="search" aria-label="Search">
			<input type="password" value="sensitive"><div data-umpire-private>private</div>
			<script>if (${broken}) document.querySelector("input").addEventListener("input", e => setTimeout(() => e.target.value = "bug", 0));</script>`);
	}).listen(0, "127.0.0.1");
	try {
		await once(server, "listening");
		const address = server.address();
		assert.ok(address && typeof address === "object");
		const local = guide(`http://127.0.0.1:${address.port}`);
		const observations = local.journeys[0].steps[0].observations;
		observations.unshift({
			check: "visible",
			human: "review",
			id: "field",
			question: "Visible?",
			target,
		});
		observations.push({
			check: "visible",
			human: "review",
			id: "later",
			question: "Still visible?",
			target,
		});
		const attempts: GuideAttempt[] = [];
		async function run(outcome: "passed" | "failed" | "blocked") {
			let blocked: boolean | undefined;
			const check = backgroundCheck(local, process.cwd(), {
				captureFailure: (attempt) => attempts.push(attempt),
				readOnly: true,
				regressions: async () => ({ message: `Suite ${outcome}`, outcome }),
				report(_, flag) {
					blocked = flag;
				},
			});
			await check.finished;
			assert.equal(blocked, outcome === "blocked");
			if (check.status().status !== "passed")
				await assert.rejects(check.approval());
			return check.status();
		}
		const failed = await run("passed");
		assert.equal(failed.status, "failed");
		assert.match(failed.message, /Value still present.*Suite passed/);
		assert.equal(attempts.length, 1);
		const replay = guideAttempt.parse(attempts[0]);
		assert.equal(replay.status, "failed");
		assert.equal(replay.test, "Find a task");
		assert.deepEqual(
			replay.frames.map((f) => [f.observationId, f.outcome]),
			[
				["field", "pass"],
				["query", "fail"],
			],
		);
		assert.ok(replay.frames[0].time < replay.frames[1].time);
		assert.ok(
			replay.frames.every(
				(frame) => frame.rect && frame.image.startsWith("/9j/"),
			),
		);
		broken = false;
		assert.deepEqual(await run("passed"), {
			message: "Suite passed",
			status: "passed",
		});
		assert.deepEqual(await run("failed"), {
			message: "Suite failed",
			status: "failed",
		});
		assert.deepEqual(await run("blocked"), {
			message: "Suite blocked",
			status: "failed",
		});
		assert.equal(attempts.length, 1);
		build = fix;
		assert.equal((await run("passed")).status, "failed");
		assert.equal(attempts.length, 1);
	} finally {
		server.closeAllConnections();
		server.close();
	}
});
