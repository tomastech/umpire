import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { cp, mkdtemp, readFile, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { promisify } from "node:util";
import { buildWorkflow } from "../scripts/build-workflow.mjs";

const execute = promisify(execFile);
test("the packaged worker retains the fetch step ID recorded by 1.6.6", async () => {
	const step =
		"step//./node_modules/.bun/workflow@5.6.1+db47da4d671cbc66/node_modules/workflow/dist/stdlib//fetch";
	for (const file of ["flow.mjs", "specialist.mjs"])
		assert.ok(
			(
				await readFile(
					new URL(`../dist/plugin/workflow/dist/${file}`, import.meta.url),
					"utf8",
				)
			).includes(step),
		);
});
test("packaged WorkflowAgent resumes a durable approval in another process and replays the accepted revision", async () => {
	const root = await mkdtemp(join(tmpdir(), "umpire-wf-qualify-"));
	try {
		const binary = await buildWorkflow(join(root, "package"), true);
		const call = async (action, world, job) =>
			JSON.parse(
				(
					await execute(
						process.execPath,
						[binary, action, world, ...(job ? [job.id, job.token] : [])],
						{
							maxBuffer: 24000,
							timeout: 45000,
						},
					)
				).stdout.trim() || "null",
			);
		for (const action of ["approve", "stale", "cancel"]) {
			const world = join(root, action);
			const job = await call("start", world);
			const result = await call(action, world, job);
			if (action !== "cancel") {
				assert.equal(result.approved, action === "approve");
				assert.deepEqual(await call("replay", world, job), result);
			}
		}
	} finally {
		await rm(root, { force: true, recursive: true });
	}
});

test("production bundle uses only its selected loopback model and reopens the same result offline", async () => {
	const dir = await mkdtemp(join(tmpdir(), "umpire-wf-model-"));
	const pack = join(dir, "workflow/dist/specialist.mjs");
	let calls = 0;
	let failNext = false;
	const server = createServer(async (req, res) => {
		assert.equal(req.url, "/v1/chat/completions");
		const chunks = [];
		for await (const chunk of req) chunks.push(chunk);
		const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
		assert.equal(body.model, "Qwen3.8-27B");
		assert(body.structured_outputs.json);
		calls++;
		if (failNext) {
			failNext = false;
			res.writeHead(503);
			res.end();
			return;
		}
		res.writeHead(200, { "Content-Type": "application/json" });
		res.end(
			JSON.stringify({
				choices: [
					{
						finish_reason: "stop",
						index: 0,
						message: {
							content: '{"citations":["source-1"]}',
							role: "assistant",
						},
					},
				],
				created: 1,
				id: "fake",
				model: body.model,
				usage: { completion_tokens: 1, prompt_tokens: 1, total_tokens: 2 },
			}),
		);
	});
	await new Promise((resolve, reject) => {
		server.once("error", reject);
		server.listen(0, "127.0.0.1", resolve);
	});
	const env = {
		...process.env,
		UMPIRE_READINESS_MODEL: "Qwen3.8-27B",
		UMPIRE_READINESS_MODEL_KEY: "",
		UMPIRE_READINESS_MODEL_ORIGIN: `http://127.0.0.1:${server.address().port}`,
	};
	let input = JSON.stringify({
		facts: [{ id: "source-1", role: "scout", text: "Fictional commit." }],
		fingerprint: "a".repeat(64),
		id: randomUUID(),
		role: "scout",
	});
	const call = () =>
		new Promise((resolve, reject) => {
			const child = execFile(
				process.execPath,
				[pack, dir],
				{ cwd: dir, env, maxBuffer: 24000, timeout: 45000 },
				(error, stdout, stderr) =>
					error
						? reject(new Error(stderr || error.message))
						: resolve(JSON.parse(stdout)),
			);
			child.stdin.end(input);
		});
	try {
		await cp(
			new URL("../dist/plugin/workflow/", import.meta.url),
			join(dir, "workflow"),
			{ recursive: true },
		);
		assert.deepEqual(await call(), { citations: ["source-1"] });
		assert.equal(calls, 1);
		const accepted = input;
		input = JSON.stringify({ ...JSON.parse(input), id: randomUUID() });
		failNext = true;
		await assert.rejects(call());
		assert.deepEqual(await call(), { citations: ["source-1"] });
		assert.equal(calls, 3);
		input = accepted;
		await new Promise((resolve) => server.close(resolve));
		assert.deepEqual(await call(), { citations: ["source-1"] });
		assert.equal(calls, 3);
	} finally {
		server.closeAllConnections();
		if (server.listening) await new Promise((resolve) => server.close(resolve));
		await rm(dir, { force: true, recursive: true });
	}
});
