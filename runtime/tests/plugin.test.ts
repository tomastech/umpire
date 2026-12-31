import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import project from "../../package.json" with { type: "json" };
import { hook, setup } from "../cli.ts";
import { diagnose } from "../gates.ts";
import { runProcess } from "../process.ts";
import { Runtime } from "../service.ts";
import { runScopeURL } from "../store.ts";
import { repositoryFixture } from "./fixtures.ts";

const plugin = fileURLToPath(new URL("../../dist/plugin/", import.meta.url));
test("runtime rejects the primary checkout, stale source, scope escalation and executable no-ops", async () => {
	const fixture = await repositoryFixture();
	const root = await mkdtemp(join(tmpdir(), "umpire-boundaries-"));
	const runtime = new Runtime(root);
	try {
		await runtime.initialize(join(root, "state"));
		await assert.rejects(
			runtime.open(fixture.run, join(fixture.root, "primary"), "origin", null),
		);
		const doc = await runtime.open(
			fixture.run,
			fixture.directory,
			"origin",
			null,
		);
		await assert.rejects(
			runtime.open(
				{ ...fixture.run, scope: "Unrelated work" },
				fixture.directory,
				"origin",
				doc.generation,
			),
		);
		await assert.rejects(
			runtime.open(
				{ ...fixture.run, targetBranch: "release/trunk" },
				fixture.directory,
				"origin",
				doc.generation,
			),
			/immutable/,
		);
		await assert.rejects(
			runtime.open(
				{
					...fixture.run,
					mergeQueue: { enqueuer: "maintainer", workflows: [17] },
				},
				fixture.directory,
				"origin",
				doc.generation,
			),
			/immutable/,
		);
		await assert.rejects(
			runtime.prepare(fixture.run.id, doc.generation, randomUUID(), {
				contentURL: "https://github.com/example/project/issues/1",
				fieldId: "field-id",
				fieldName: "Status",
				fromOptionId: "same",
				itemId: "item-id",
				kind: "project-update",
				optionName: "In review",
				projectId: "project-id",
				toOptionId: "same",
			}),
		);
		await fixture.git(
			"commit",
			"--allow-empty",
			"-m",
			"chore: change source revision",
		);
		await assert.rejects(
			runtime.prepare(fixture.run.id, doc.generation, randomUUID(), {
				action: "acquire",
				expect: null,
				kind: "claim",
				remote: "origin",
				resource: "issue-123",
				scopes: ["fixture"],
			}),
		);
	} finally {
		await runtime.close();
		await rm(root, { force: true, recursive: true });
		await rm(fixture.root, { force: true, recursive: true });
	}
});
test("packaged server serves pinned modern discovery as well as the separately tested legacy handshake", async () => {
	const root = await mkdtemp(join(tmpdir(), "umpire-modern-"));
	const copy = join(root, "plugin");
	const client = new Client(
		{ name: "umpire-modern-fixture", version: "0.1.0" },
		{ versionNegotiation: { mode: { pin: "2026-07-28" } } },
	);
	try {
		await cp(plugin, copy, { recursive: true });
		const inventory = join(copy, "build.json");
		const build = JSON.parse(await readFile(inventory, "utf8"));
		await client.connect(
			new StdioClientTransport({
				args: [join(copy, "runtime/server.js")],
				command: process.execPath,
				cwd: root,
				env: { ...process.env, UMPIRE_DATA_DIR: join(root, "private") },
			}),
		);
		await writeFile(
			inventory,
			JSON.stringify({
				sourceRevision: { head: "a".repeat(40), tree: "b".repeat(40) },
			}),
		);
		async function identity(expected?: object) {
			const result = await client.callTool({
				arguments: expected ? { expected } : {},
				name: "umpire_runtime_identity",
			});
			return JSON.parse(JSON.stringify(result)).structuredContent.data;
		}
		const loaded = {
			sourceRevision: build.sourceRevision,
			version: project.version,
		};
		assert.deepEqual(await identity(), loaded);
		const expected = {
			sourceRevision: build.sourceRevision ?? {
				head: "a".repeat(40),
				tree: "b".repeat(40),
			},
			version: build.version,
		};
		assert.deepEqual(await identity(expected), {
			...loaded,
			matchesCandidate: Boolean(build.sourceRevision),
		});
		const stale = await identity({ ...expected, version: "other" });
		assert.equal(stale.matchesCandidate, false);
		assert.match(stale.warning, /version differs.*Reconnect/);
		for (const key of ["head", "tree"]) {
			const revision = expected.sourceRevision;
			const changed = await identity({
				...expected,
				sourceRevision: {
					...revision,
					[key]: "0".repeat(revision[key].length),
				},
			});
			assert.equal(changed.matchesCandidate, false);
			if (build.sourceRevision)
				assert.match(changed.warning, /revision differs.*Reconnect/);
			else assert.equal(changed.warning, undefined);
		}
		await assert.rejects(readFile(join(root, "private", "owner.lock")), {
			code: "ENOENT",
		});
		const plan = await client.callTool({
			arguments: {
				criterionId: "AC-1",
				entryPoints: ["app/index.html"],
				risks: [],
				unknownOwner: false,
				work: "maintenance",
			},
			name: "umpire_plan_work",
		});
		const planned = JSON.parse(JSON.stringify(plan)).structuredContent.data;
		assert.equal(planned.review.role, "lead");
		assert.equal(planned.e2e.skill, "umpire:verify");
		await writeFile(
			join(root, "package.json"),
			JSON.stringify({ scripts: { e2e: "cypress run" } }),
		);
		await mkdir(join(root, ".umpire/fast-paths"), { recursive: true });
		await writeFile(join(root, "checkout.spec.ts"), "@checkout");
		await writeFile(
			join(root, ".umpire/fast-paths/checkout.json"),
			JSON.stringify({
				component: "shop",
				expected: "Paid",
				fallback: "Check the whole shop",
				feature: {
					control: "Project",
					environment: "chromium",
					fixture: "checkout.spec.ts",
					name: "Checkout",
					role: "combobox",
					sources: ["package.json"],
					tag: "@checkout",
					test: "checkout.spec.ts",
				},
				id: "checkout",
				route: "/cart",
				steps: ["Pay"],
				trigger: "Confirm payment",
			}),
		);
		const scoped = await client.callTool({
			arguments: {
				componentDirectory: root,
				criterionId: "checkout",
				inspect: { label: "Project", pathname: "/cart", role: "select" },
				risks: [],
				surface: "web",
				unknownOwner: false,
				work: "feature",
			},
			name: "umpire_plan_work",
		});
		const scopedPlan = JSON.parse(JSON.stringify(scoped)).structuredContent
			.data;
		assert.equal(scopedPlan.e2e.runner, "cypress");
		assert.equal(scopedPlan.featureCheck.recipe.id, "checkout");
		assert.equal(scopedPlan.native.checks[0].target, "e2e");
		assert.ok(
			(await client.listTools()).tools.some(
				(v) => v.name === "umpire_validate",
			),
		);
		const result = await client.callTool({
			arguments: { kind: "assignment", value: { schemaVersion: 99 } },
			name: "umpire_validate",
		});
		assert.equal(
			JSON.parse(JSON.stringify(result)).structuredContent.data.valid,
			false,
		);
	} finally {
		await client.close();
		await rm(root, { force: true, recursive: true });
	}
});

test("packaged manifests, schemas and profiles have no source-checkout dependency or default hooks", async () => {
	const manifest = JSON.parse(
		await readFile(join(plugin, "plugin.json"), "utf8"),
	);
	const mcp = JSON.parse(await readFile(join(plugin, "mcp.json"), "utf8"));
	assert.equal(manifest.name, "umpire");
	assert.equal(manifest.extensions["com.openai"].hooks, undefined);
	assert.equal(mcp.mcpServers.umpire.type, "stdio");
	assert.equal(
		mcp.mcpServers.umpire.args[0],
		`\${PLUGIN_ROOT}/runtime/server.js`,
	);
	const built = JSON.parse(await readFile(join(plugin, "build.json"), "utf8"));
	const claude = JSON.parse(
		await readFile(join(plugin, ".claude-plugin/plugin.json"), "utf8"),
	);
	const ui = manifest.extensions["com.openai"].interface;
	for (const icon of [
		ui.composerIcon,
		ui.composerIconDark,
		ui.logo,
		ui.logoDark,
		claude.icon,
	]) {
		assert.equal(icon, "./assets/umpire.png");
	}
	assert.ok(built.files["assets/umpire.png"]);
	for (const host of [
		"127.0.0.1",
		"api.github.com",
		"*.atlassian.net",
		"registry.npmjs.org",
	])
		assert.ok(claude.network.hosts.includes(host), host);
	for (const metadata of [manifest, claude, built]) {
		assert.equal(metadata.version, project.version);
	}
	const sourceRoot = fileURLToPath(new URL("../../", import.meta.url));
	for (const file of Object.keys(built.files)) {
		assert.ok(
			!(await readFile(join(plugin, file), "utf8")).includes(sourceRoot),
			file,
		);
	}
	for (const role of [
		"scout",
		"researcher",
		"evidence-checker",
		"implementer",
		"operator",
	]) {
		const parsed = JSON.parse(
			await runProcess(
				process.execPath,
				[
					"-e",
					"console.log(JSON.stringify(Bun.TOML.parse(await Bun.file(process.argv[1]).text())))",
					join(plugin, "agent-templates", `umpire-${role}.toml`),
				],
				{ cwd: tmpdir() },
			),
		);
		assert.equal(parsed.name, `umpire-${role}`);
		assert.equal(typeof parsed.developer_instructions, "string");
		assert.equal(parsed.model, undefined);
		assert.equal(parsed.sandbox_mode, undefined);
	}
	assert.equal(
		JSON.parse(await readFile(join(plugin, "schemas/run.json"), "utf8")).type,
		"object",
	);
});
test("packaged MCP server runs outside checkout and validates tools without write or credential leakage", async () => {
	const root = await mkdtemp(join(tmpdir(), "umpire-package-"));
	const fixture = await repositoryFixture();
	const client = new Client({ name: "umpire-fixture", version: "0.1.0" });
	try {
		await cp(plugin, join(root, "plugin"), { recursive: true });
		const PRIVATE_TEST_SECRET = randomUUID();
		const transport = new StdioClientTransport({
			args: [join(root, "plugin/runtime/server.js")],
			command: process.execPath,
			cwd: root,
			env: {
				...process.env,
				PRIVATE_TEST_SECRET,
				UMPIRE_DATA_DIR: join(root, "private"),
			},
		});
		await client.connect(transport);
		assert.equal(client.getServerVersion()?.version, project.version);
		const tools = await client.listTools();
		const resources = await client.listResources();
		const mascot = await readFile(
			new URL("../ui/assets/umpire-icon.png", import.meta.url),
		);
		assert.deepEqual(
			[mascot.readUInt32BE(16), mascot.readUInt32BE(20)],
			[24, 24],
		);
		for (const item of [
			client.getServerVersion(),
			...tools.tools,
			...resources.resources,
		]) {
			assert.ok(
				item?.icons?.some(
					(icon) =>
						icon.mimeType === "image/png" &&
						icon.theme === undefined &&
						icon.sizes?.includes("24x24") &&
						icon.src === `data:image/png;base64,${mascot.toString("base64")}`,
				),
				item?.name,
			);
		}
		assert.ok(
			resources.resources.some(
				(v) =>
					v.uri === "ui://umpire/inspector/v1.html" &&
					v.mimeType === "text/html;profile=mcp-app",
			),
		);
		for (const { name, title, annotations } of tools.tools) {
			assert.ok(name.length <= 64, name);
			assert.ok(title?.trim(), name);
			assert.equal(annotations?.title, title, name);
			assert.equal(typeof annotations?.readOnlyHint, "boolean", name);
			assert.equal(typeof annotations?.destructiveHint, "boolean", name);
			assert.equal(typeof annotations?.openWorldHint, "boolean", name);
			if (annotations?.readOnlyHint)
				assert.equal(annotations.destructiveHint, false, name);
		}
		const hints = (name: string) =>
			tools.tools.find((tool) => tool.name === name)?.annotations;
		assert.equal(hints("umpire_readback_operation")?.readOnlyHint, false);
		assert.equal(hints("umpire_execute_operation")?.destructiveHint, true);
		assert.equal(hints("umpire_record_result")?.destructiveHint, false);
		assert.equal(hints("umpire_record_result")?.readOnlyHint, false);
		const input = (name: string) =>
			tools.tools.find((tool) => tool.name === name)?.inputSchema;
		const payload = input("umpire_prepare_operation")?.properties?.payload as {
			oneOf: {
				properties: { kind: { const: string } };
				additionalProperties: boolean;
			}[];
		};
		assert.deepEqual(
			payload.oneOf.map((option) => option.properties.kind.const).sort(),
			["claim", "claim-batch", "project-update"],
		);
		for (const option of payload.oneOf)
			assert.equal(option.additionalProperties, false);
		const execute = input("umpire_execute_operation");
		assert.equal(execute?.additionalProperties, false);
		assert.deepEqual(Object.keys(execute?.properties ?? {}).sort(), [
			"generation",
			"operationId",
			"runId",
		]);
		const reconciliation = tools.tools.find(
			(v) => v.name === "umpire_reconcile_delivery",
		);
		assert.deepEqual(
			Object.keys(reconciliation?.inputSchema.properties ?? {}).sort(),
			["groupBase", "parentNumber", "queueMembers", "runId"],
		);
		assert.ok(tools.tools.every((v) => !v.name.includes("shell")));
		const invalid = await client.callTool({
			arguments: { kind: "run", value: { schemaVersion: 99 } },
			name: "umpire_validate",
		});
		assert.equal(
			JSON.parse(JSON.stringify(invalid)).structuredContent.data.valid,
			false,
		);
		const opened = await client.callTool({
			arguments: {
				generation: null,
				remote: "origin",
				repositoryDirectory: fixture.directory,
				run: fixture.run,
			},
			name: "umpire_open_run",
		});
		assert.notEqual(opened.isError, true);
		const inspection = await client.callTool({
			arguments: { runId: fixture.run.id },
			name: "umpire_inspect",
		});
		const data = JSON.parse(JSON.stringify(inspection)).structuredContent.data;
		assert.equal(data.gate.ready, false);
		assert.ok(data.gate.blockers.length > 0);
		const refused = await client.callTool({
			arguments: {
				generation: 0,
				operationId: randomUUID(),
				runId: fixture.run.id,
			},
			name: "umpire_execute_operation",
		});
		assert.equal(refused.isError, true);
		assert.ok(!JSON.stringify(refused).includes(PRIVATE_TEST_SECRET));
		assert.ok(!JSON.stringify(inspection).includes(fixture.directory));
		await client.close();
	} finally {
		await client.close().catch(() => {});
		await rm(root, { force: true, recursive: true });
		await rm(fixture.root, { force: true, recursive: true });
	}
});

test("setup previews, installs once, preserves unrelated files and blocks all planned writes on conflict", async () => {
	const fixture = await repositoryFixture();
	const templates = join(plugin, "agent-templates");
	try {
		const preview = await setup(fixture.directory, templates);
		assert.equal(preview.applied, false);
		assert.equal(
			preview.actions.filter((v) => v.action === "create").length,
			5,
		);
		assert.equal(
			(await setup(fixture.directory, templates, true)).applied,
			true,
		);
		assert.ok(
			(await setup(fixture.directory, templates, true)).actions.every(
				(v) => v.action === "noop",
			),
		);
		const path = join(fixture.directory, ".codex/agents/umpire-scout.toml");
		await writeFile(path, "owner-specific profile\n");
		const result = await setup(fixture.directory, templates, true);
		assert.equal(result.blocked, true);
		assert.equal(await readFile(path, "utf8"), "owner-specific profile\n");
	} finally {
		await rm(fixture.root, { force: true, recursive: true });
	}
});

test("hooks are pure bounded reminders and do not require or read transcripts", async () => {
	const a = await hook({
		hook_event_name: "Stop",
		transcript_path: "/private/not-read",
	});
	assert.deepEqual(await hook({ hook_event_name: "Stop" }), a);
	assert.ok(!JSON.stringify(a).includes("/private"));
	await assert.rejects(hook({ hook_event_name: "Unknown" }));
});

for (const scenario of [
	"acquire",
	"expired renewal",
	"delayed readback",
	"timely renewal",
]) {
	const action = scenario === "acquire" ? "acquire" : "renew";
	test(`${scenario}: lost response requires exact readback and lease-gap revalidation`, async () => {
		const root = await mkdtemp(join(tmpdir(), "umpire-recovery-"));
		const fixture = await repositoryFixture();
		const runtime = new Runtime(root, true);
		const token = randomBytes(20).toString("hex");
		const renewed = randomBytes(20).toString("hex");
		const script = `
const args = process.argv.slice(2);
const value = flag => args[args.indexOf(flag) + 1];
const remote = Bun.file(import.meta.dir + "/remote.json");
if (args[0] === "status") {
	console.log(await remote.exists() ? await remote.text() : "null");
} else {
	const now = Date.now() - ${scenario === "delayed readback" ? 120000 : 0};
	await Bun.write(remote, JSON.stringify({
		version: 1, resource: value("--resource"), run: value("--run"),
		token: ${JSON.stringify(renewed)}, state: "active",
		expires_at: new Date(now + 900000).toISOString(),
		updated_at: new Date(now).toISOString(), project: "example/1", scope: ["fixture"]
	}));
	const count = Bun.file(import.meta.dir + "/count");
	await Bun.write(count, String(await count.exists() ? Number(await count.text()) + 1 : 1));
	process.exit(1);
}
`;
		try {
			await writeFile(join(root, "claim.mjs"), script);
			await runtime.initialize(join(root, "state"));
			if (action === "renew") {
				const now = Date.now();
				const expiresAt =
					now + (scenario === "timely renewal" ? 60000 : -60000);
				const record = {
					expires_at: new Date(expiresAt).toISOString(),
					project: "example/1",
					resource: "issue-123",
					run: fixture.run.id,
					scope: ["fixture"],
					state: "active",
					token,
					updated_at: new Date(expiresAt - 15 * 60000).toISOString(),
					version: 1,
				};
				await writeFile(join(root, "remote.json"), JSON.stringify(record));
				fixture.run.claims.push({
					expiresAt: record.expires_at,
					resource: record.resource,
					runId: record.run,
					state: "active",
					token,
				});
				fixture.run.evidence.push({
					actor: "agent",
					conditions: "Earlier fictional verification",
					criterionId: "AC-1",
					id: "original-pass",
					observedAt: new Date(now - 180000).toISOString(),
					result: "pass",
					revision: fixture.run.revision,
					schemaVersion: 1,
					source: runScopeURL(fixture.run),
				});
			}
			let doc = await runtime.open(
				fixture.run,
				fixture.directory,
				"origin",
				null,
			);
			if (action === "renew") {
				doc = await runtime.store.write(
					{ ...doc.run, phase: "verifying" },
					doc.generation,
				);
				await writeFile(join(fixture.directory, "uncommitted.txt"), "editing");
				await assert.rejects(
					runtime.verifySource(doc.run),
					/worktree has edits/,
				);
			}
			const operationId = randomUUID();
			// biome-ignore assist/source/useSortedKeys: The operation hash must match the serialized claim payload field order.
			doc = await runtime.prepare(fixture.run.id, doc.generation, operationId, {
				kind: "claim",
				action,
				remote: "origin",
				resource: "issue-123",
				expect: action === "renew" ? token : null,
				scopes: ["fixture"],
			});
			await assert.rejects(
				runtime.execute(fixture.run.id, doc.generation, operationId),
			);
			doc = await runtime.store.read(fixture.run.id);
			assert.equal(doc.operations[0].status, "uncertain");
			await assert.rejects(
				runtime.execute(fixture.run.id, doc.generation, operationId),
			);
			doc = await runtime.readback(fixture.run.id, operationId);
			assert.equal(doc.operations[0].status, "succeeded");
			assert.equal(await readFile(join(root, "count"), "utf8"), "1");
			assert.equal(doc.run.claims[0].token, renewed);
			if (scenario === "timely renewal") {
				assert.equal(doc.run.phase, "verifying");
				assert.equal(doc.run.evidence.at(-1)?.result, "pass");
			} else if (action === "renew") {
				assert.equal(doc.run.phase, "blocked");
				assert.equal(doc.run.evidence[0].result, "pass");
				assert.equal(doc.run.evidence.at(-1)?.result, "pending");
				assert.equal(diagnose(doc.run).ready, false);
				await rm(join(fixture.directory, "uncommitted.txt"));
				const changed = await runtime.setPhase(
					fixture.run.id,
					doc.generation,
					"verifying",
				);
				await assert.rejects(
					runtime.setPhase(fixture.run.id, changed.generation, "integrating"),
				);
				await assert.rejects(
					runtime.open(
						{ ...changed.run, evidence: [changed.run.evidence[0]] },
						fixture.directory,
						"origin",
						changed.generation,
					),
				);
			}
		} finally {
			await runtime.close();
			await rm(root, { force: true, recursive: true });
			await rm(fixture.root, { force: true, recursive: true });
		}
	});
}

test("a typed claim batch recovers all tokens together after dispatch loses its response", async () => {
	const root = await mkdtemp(join(tmpdir(), "umpire-batch-recovery-"));
	const fixture = await repositoryFixture();
	let runtime = new Runtime(root, true);
	const helper = `
import assert from "node:assert/strict";
const args = process.argv.slice(2);
const value = flag => args[args.indexOf(flag) + 1];
const receipt = Bun.file(value("--receipt"));
if (args[0] === "batch") {
	const request = await Bun.file(value("--request")).json();
	assert.equal(request.action, "renew");
	assert.equal(request.claims.length, 2);
	const now = Date.now();
	const claims = request.claims.map((row, index) => ({
		expires_at: new Date(now + 900000).toISOString(),
		project: "example/1", resource: row.resource, run: request.run, scope: ["fixture"],
		state: "active", token: String(index + 2).repeat(40),
		updated_at: new Date(now).toISOString(), version: 1
	}));
	await Bun.write(receipt, JSON.stringify({
		batchId: "0bb6f374-a1d0-4701-8199-45a16ed17331", claims, leaseGap: false
	}));
	const count = Bun.file(import.meta.dir + "/dispatches");
	await Bun.write(count, String(await count.exists() ? Number(await count.text()) + 1 : 1));
	process.exit(1);
}
assert.equal(args[0], "batch-readback");
console.log(await receipt.text());
`;
	try {
		await writeFile(join(root, "claim.mjs"), helper);
		await runtime.initialize(join(root, "state"));
		const resources = ["issue-123", "area-fixture"];
		const token = randomBytes(20).toString("hex");
		const run = {
			...fixture.run,
			claims: resources.map((resource) => ({
				expiresAt: new Date(Date.now() + 60000).toISOString(),
				resource,
				runId: fixture.run.id,
				state: "active" as const,
				token,
			})),
			deliveryMode: "direct" as const,
			requiredClaims: resources,
		};
		let doc = await runtime.open(run, fixture.directory, "origin", null);
		await assert.rejects(
			runtime.open(
				{ ...run, deliveryMode: "stacked" },
				fixture.directory,
				"origin",
				doc.generation,
			),
			/immutable/,
		);
		await writeFile(
			join(fixture.directory, "still-editing.txt"),
			"uncommitted",
		);
		const operationId = randomUUID();
		doc = await runtime.prepare(run.id, doc.generation, operationId, {
			action: "renew",
			claims: resources.map((resource) => ({
				expect: token,
				resource,
			})),
			kind: "claim-batch",
			remote: "origin",
			scopes: [],
		});
		await assert.rejects(runtime.execute(run.id, doc.generation, operationId));
		doc = await runtime.store.read(run.id);
		assert.equal(doc.operations[0].status, "uncertain");
		assert.deepEqual(
			doc.run.claims.map((claim) => claim.token),
			[token, token],
		);
		await assert.rejects(
			runtime.execute(run.id, doc.generation, operationId),
			/not prepared/,
		);
		const generation = doc.generation;
		await runtime.close();
		runtime = new Runtime(root, true);
		await runtime.initialize(join(root, "state"));
		doc = await runtime.readback(run.id, operationId);
		assert.equal(doc.generation, generation + 1);
		assert.equal(doc.operations[0].status, "succeeded");
		assert.deepEqual(
			doc.run.claims.map((claim) => claim.token[0]),
			["2", "3"],
		);
		assert.equal(await readFile(join(root, "dispatches"), "utf8"), "1");
		await assert.rejects(runtime.verifySource(doc.run), /worktree has edits/);

		const missingReceipt = randomUUID();
		doc = await runtime.prepare(run.id, doc.generation, missingReceipt, {
			action: "renew",
			claims: doc.run.claims.map((claim) => ({
				expect: claim.token,
				resource: claim.resource,
			})),
			kind: "claim-batch",
			remote: "origin",
			scopes: [],
		});
		await runtime.store.operation(
			run.id,
			doc.generation,
			missingReceipt,
			"running",
		);
		await runtime.close();
		runtime = new Runtime(root, true);
		await runtime.initialize(join(root, "state"));
		await assert.rejects(
			runtime.readback(run.id, missingReceipt),
			/receipt unavailable/,
		);
		doc = await runtime.store.read(run.id);
		assert.equal(doc.operations.at(-1)?.status, "uncertain");
		await assert.rejects(
			runtime.execute(run.id, doc.generation, missingReceipt),
			/not prepared/,
		);
	} finally {
		await runtime.close();
		await rm(root, { force: true, recursive: true });
		await rm(fixture.root, { force: true, recursive: true });
	}
});

test("configured runs enforce the requested workflow and preserve it on resume", async () => {
	const fixture = await repositoryFixture();
	const runtime = new Runtime(fixture.root, true);
	try {
		const settings = join(fixture.directory, ".umpire");
		await mkdir(settings);
		await writeFile(
			join(settings, "config.json"),
			JSON.stringify({
				review: "risk-based",
				schemaVersion: 1,
				tracker: "github",
				workflows: ["intake"],
			}),
		);
		await fixture.git("add", ".umpire");
		await fixture.git(
			"-c",
			"user.name=Fixture",
			"-c",
			"user.email=test@example.invalid",
			"commit",
			"-m",
			"Enable intake",
		);
		fixture.run.revision.head = await fixture.git("rev-parse", "HEAD");
		await runtime.initialize(join(fixture.root, "state"));
		for (const workflow of ["delivery", "intake-then-delivery"] as const) {
			await assert.rejects(
				runtime.open(
					{ ...fixture.run, workflow },
					fixture.directory,
					"origin",
					null,
				),
				/disabled/,
			);
		}
		const run = { ...fixture.run, workflow: "intake" as const };
		const saved = await runtime.open(run, fixture.directory, "origin", null);
		assert.equal(saved.run.workflow, "intake");
		assert.equal(
			(await runtime.open(run, fixture.directory, "origin", saved.generation))
				.run.workflow,
			"intake",
		);
	} finally {
		await runtime.close();
		await rm(fixture.root, { force: true, recursive: true });
	}
});
