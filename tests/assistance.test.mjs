import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";

const runtime = fileURLToPath(
	new URL("../dist/plugin/runtime/", import.meta.url),
);
const env = { ...process.env };
for (const name of [
	"UMPIRE_READINESS_MODEL",
	"UMPIRE_READINESS_MODEL_KEY",
	"UMPIRE_READINESS_MODEL_ORIGIN",
])
	env[name] = "";
async function cli(args, input, config = {}, status = 0) {
	const out = await new Promise((resolve, reject) => {
		const child = spawn("bun", [`${runtime}cli.js`, ...args], {
			env: { ...env, ...config },
			timeout: 30000,
		});
		let output = "";
		for (const stream of [child.stdout, child.stderr])
			stream.on("data", (chunk) => {
				output += chunk;
			});
		child.on("error", reject);
		child.on("close", (code) => resolve({ code, output }));
		child.stdin.end(input ? JSON.stringify(input) : "");
	});
	assert.equal(out.code, status, out.output);
	assert.doesNotMatch(out.output, /fixture-private-value/);
	return status ? out.output : JSON.parse(out.output);
}

test("packaged assistance keeps operator control and validates local structured replies", async (t) => {
	const requests = [];
	let answer = { type: "bug" };
	const server = createServer(async (req, res) => {
		assert.equal(req.url, "/v1/chat/completions");
		const chunks = [];
		for await (const chunk of req) chunks.push(chunk);
		const data = JSON.parse(Buffer.concat(chunks).toString());
		assert.equal(data.model, "Qwen3.8-27B");
		assert(data.structured_outputs.json);
		requests.push(data);
		res.writeHead(200, { "content-type": "application/json" });
		res.end(
			JSON.stringify({
				choices: [
					{
						finish_reason: "stop",
						index: 0,
						message: { content: JSON.stringify(answer), role: "assistant" },
					},
				],
				created: 1,
				id: "synthetic",
				model: data.model,
				usage: { completion_tokens: 1, prompt_tokens: 1, total_tokens: 2 },
			}),
		);
	});
	await new Promise((ok, fail) => {
		server.once("error", fail);
		server.listen(0, "127.0.0.1", ok);
	});
	t.after(() => server.close());
	let proxied = 0;
	const proxy = createServer((_req, res) => {
		proxied++;
		res.writeHead(502);
		res.end();
	});
	await new Promise((ok, fail) => {
		proxy.once("error", fail);
		proxy.listen(0, "127.0.0.1", ok);
	});
	t.after(() => proxy.close());
	const config = {
		HTTP_PROXY: `http://127.0.0.1:${proxy.address().port}`,
		NO_PROXY: "",
		NODE_USE_ENV_PROXY: "1",
		no_proxy: "",
		UMPIRE_READINESS_MODEL: "Qwen3.8-27B",
		UMPIRE_READINESS_MODEL_ORIGIN: `http://127.0.0.1:${server.address().port}`,
	};
	const local = ["assist", "--executor", "local"];
	const input = { operation: "classify", text: "Save crashes" };
	assert.equal((await cli(["model", "status"])).status, "unconfigured");
	assert.equal(
		(
			await cli(["model", "status"], undefined, {
				...config,
				UMPIRE_READINESS_MODEL_ORIGIN: "https://example.test",
			})
		).status,
		"invalid",
	);
	await cli(local, input, {}, 1);
	await cli(
		local,
		{ ...input, text: "private conversation fixture-private-value" },
		config,
		1,
	);
	assert.equal((await cli(["assist"], input, config)).executor, "rules");
	assert.equal(requests.length, 0);
	assert.equal(
		(await cli(["model", "probe"], undefined, config)).connection,
		"verified",
	);
	const duplicates = {
		candidates: [{ id: "T1", title: "Save crashes" }],
		operation: "duplicates",
		text: "Save crashes",
	};
	answer = { ids: ["T2"] };
	await cli(local, duplicates, config, 1);
	answer = { ids: ["T1"] };
	assert.deepEqual((await cli(local, duplicates, config)).suggestion, answer);
	answer = {
		criterion: "A reload retains the chosen theme.",
		title: "Keep the theme",
	};
	assert.deepEqual(
		(await cli(local, { operation: "refine", text: "Keep the theme" }, config))
			.suggestion,
		answer,
	);
	const request = {
		check: "Import",
		head: "a".repeat(40),
		observed: "Three missing records",
		operation: "failure",
		status: "fail",
	};
	answer = { summary: "private conversation fixture-private-value" };
	await cli(local, request, config, 1);
	answer = { summary: "Import omitted three records." };
	const folder = await mkdtemp(join(tmpdir(), "umpire-assist-"));
	t.after(() => rm(folder, { force: true, recursive: true }));
	const client = new Client({ name: "fixture", version: "1" });
	try {
		await client.connect(
			new StdioClientTransport({
				args: [`${runtime}server.js`],
				command: "bun",
				env: { ...env, ...config, UMPIRE_DATA_DIR: folder },
			}),
		);
		const reply = await client.callTool({
			arguments: { executor: "local", request },
			name: "umpire_assist",
		});
		assert.deepEqual(reply.structuredContent.data, {
			check: request.check,
			executor: "local",
			head: request.head,
			operation: "failure",
			requiresReview: true,
			status: "fail",
			suggestion: answer,
		});
	} finally {
		await client.close();
	}
	assert.equal(requests.length, 6);
	assert.equal(proxied, 0);
});
