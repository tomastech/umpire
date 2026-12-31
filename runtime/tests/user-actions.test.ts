import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import {
	actionCard,
	actionRequest,
	actionTickets,
	surface,
} from "@umpire/contracts/widgets";
import { TrackingStore } from "../tracking-store.ts";
import {
	inspectDeployment,
	recordNpmReview,
	requestAction,
	respondToAction,
} from "../user-actions.ts";
import { isolateTrackingHome } from "./tracking-home.ts";

isolateTrackingHome();
const runtime = fileURLToPath(
	new URL("../../dist/plugin/runtime/", import.meta.url),
);
const choice = {
	component: "ChoiceRequest",
	data: { options: ["Today", "Tomorrow"], question: "When should we resume?" },
};
test("pending requests survive a new chat, with fresh app-only response tickets", async (t) => {
	const projectRoot = await mkdtemp(join(tmpdir(), "umpire-resume-"));
	const env = { ...process.env, UMPIRE_DATA_DIR: join(projectRoot, "state") };
	const cli = (command: string, ...args: string[]) =>
		JSON.parse(
			execFileSync(
				process.execPath,
				[join(runtime, "cli.js"), command, "--root", projectRoot, ...args],
				{ encoding: "utf8", env },
			),
		);
	const connect = async () => {
		const client = new Client({ name: "resume", version: "1" });
		await client.connect(
			new StdioClientTransport({
				args: [join(runtime, "server.js")],
				command: process.execPath,
				cwd: projectRoot,
				env,
			}),
		);
		return client;
	};
	t.after(() => rm(projectRoot, { force: true, recursive: true }));
	cli("setup", "--apply");
	let client = await connect();
	const call = (name: string, args = {}) =>
		client.callTool({ arguments: { projectRoot, ...args }, name });
	try {
		const { tools } = await client.listTools();
		for (const name of [
			"umpire_request_action",
			"umpire_pending_actions",
			"umpire_show_widget",
		]) {
			const tool = tools.find((t) => t.name === name);
			assert.deepEqual(tool?._meta?.ui, {
				resourceUri: "ui://umpire/work-item/v1.html",
			});
			assert.deepEqual(tool?._meta?.["openai/ui"], {
				preferredModelDisplayMode: "inline",
			});
			assert.equal(
				tool?.annotations?.readOnlyHint,
				name !== "umpire_request_action",
			);
		}
		assert.deepEqual(
			tools.find((t) => t.name === "umpire_respond_action")?._meta?.ui,
			{ visibility: ["app"] },
		);
		assert.deepEqual(
			tools.find((t) => t.name === "umpire_answer_in_chat")?._meta?.ui,
			{ visibility: ["model"] },
		);
		const ask = () => call("umpire_request_action", { widget: choice });
		const first = await ask();
		const [item] = actionCard.parse(first.structuredContent).data.actions;
		const old = actionTickets.parse(first._meta?.actionTickets)[item.id];
		assert(!JSON.stringify(first.content).includes(old));
		const resource = first.content.find((c) => c.type === "resource");
		assert(resource && "text" in resource.resource);
		const message = surface.parse(JSON.parse(resource.resource.text));
		assert.deepEqual(
			message.createSurface.dataModel.data,
			actionCard.parse(first.structuredContent).data,
		);
		assert(
			!surface.safeParse({
				...message,
				createSurface: { ...message.createSurface, catalogId: "other" },
			}).success,
		);
		assert(
			!surface.safeParse({
				...message,
				createSurface: {
					...message.createSurface,
					components: [
						{ ...message.createSurface.components[0], component: "Script" },
					],
				},
			}).success,
		);
		assert.equal(
			message.createSurface.components[0].component,
			"ChoiceRequest",
		);
		assert.equal(
			actionCard.parse((await ask()).structuredContent).data.actions[0].id,
			item.id,
		);
		await client.close();
		assert.equal(cli("setup").pendingActions, 1);
		assert.equal(cli("actions").actions[0].id, item.id);
		client = await connect();
		const pending = await call("umpire_pending_actions");
		assert.deepEqual(actionCard.parse(pending.structuredContent).data.actions, [
			item,
		]);
		const token = actionTickets.parse(pending._meta?.actionTickets)[item.id];
		assert.notEqual(token, old);
		const answer = (index: number, key = token) =>
			call("umpire_respond_action", {
				action: {
					id: item.id,
					index,
					response: "choose",
					revision: item.revision,
					token: key,
				},
			});
		assert.equal((await answer(1, old)).isError, true);
		assert.equal((await answer(5)).isError, true);
		const replied = actionCard.parse((await answer(1)).structuredContent);
		assert.equal(replied.data.recent[0].answer, "Tomorrow");
		assert.equal((await answer(0)).isError, true);
		assert.equal(cli("setup").pendingActions, 0);
		const [next] = actionCard.parse((await ask()).structuredContent).data
			.actions;
		assert.notEqual(next.id, item.id);
		const reply = {
			id: next.id,
			index: 0,
			response: "choose",
			revision: next.revision,
		};
		const sync = (action: unknown) => call("umpire_answer_in_chat", { action });
		for (const bad of [
			{ ...reply, id: item.id },
			{ ...reply, revision: 2 },
			{ ...reply, index: 5 },
			{ ...reply, index: undefined, response: "confirm" },
			{ ...reply, index: undefined, response: "check" },
		])
			assert.equal((await sync(bad)).isError, true);
		assert.equal(cli("setup").pendingActions, 1);
		assert.equal(
			actionCard.parse((await sync(reply)).structuredContent).data.recent[0]
				.answer,
			"Today",
		);
		assert.equal((await sync(reply)).isError, true);
		assert.equal(cli("setup").pendingActions, 0);
		const show = (component: string) =>
			call("umpire_show_widget", {
				widget: { component, data: { requestId: item.id } },
			});
		assert.equal((await show("ManualStep")).isError, true);
		assert.equal(
			actionCard.parse((await show("ChoiceRequest")).structuredContent).data
				.recent[0].status,
			"answered",
		);
	} finally {
		await client.close();
	}
});

test("requests enforce the catalog, project scope and correction rules", async (t) => {
	const root = await mkdtemp(join(tmpdir(), "umpire-manual-"));
	const store = await TrackingStore.open(root);
	t.after(async () => {
		store.close();
		await rm(root, { force: true, recursive: true });
	});
	for (const v of [
		{ ...choice, html: "script" },
		{ ...choice, data: { ...choice.data, options: ["yes", "yes"] } },
		{ component: "ManualStep", data: { instruction: "a\nb" } },
		{
			component: "DeploymentReview",
			data: { attempt: 1, environment: "npm", runId: 2, url: "bad" },
		},
	])
		assert(!actionRequest.safeParse(v).success);
	const step = await requestAction(root, store, {
		component: "ManualStep",
		data: { instruction: "Restart the device." },
	});
	const input = {
		id: step.id,
		revision: 1,
		token: randomBytes(32).toString("hex"),
	};
	await assert.rejects(
		respondToAction(root, store, { ...input, response: "confirm" }),
	);
	await respondToAction(root, store, { ...input, response: "blocked" });
	assert.equal(store.actions().actions[0].status, "blocked");
	assert.throws(() => store.updateAction(step, "reported"));
	await respondToAction(root, store, {
		...input,
		response: "report",
		revision: 2,
	});
	const confirm = await requestAction(root, store, {
		component: "ConfirmationRequest",
		data: { operation: "Continue?", target: "Current task" },
	});
	await respondToAction(root, store, {
		...input,
		id: confirm.id,
		response: "decline",
	});
	assert.deepEqual(
		store.actions().recent.map((a) => a.status),
		["declined", "reported"],
	);
});

test("deployment evidence is limited to the verified GitHub run and attempt", async (t) => {
	const root = await mkdtemp(join(tmpdir(), "umpire-run-"));
	const store = await TrackingStore.open(root);
	t.after(async () => {
		store.close();
		await rm(root, { force: true, recursive: true });
	});
	const repo = "example/project";
	execFileSync("git", ["init", "-q"], { cwd: root });
	execFileSync(
		"git",
		["remote", "add", "origin", `https://github.com/${repo}`],
		{ cwd: root },
	);
	const request = {
		component: "DeploymentReview" as const,
		data: { attempt: 1, environment: "npm", runId: 42 },
	};
	const head = "a".repeat(40);
	const run = {
		conclusion: null,
		head_sha: head,
		id: 42,
		repository: { full_name: repo },
		run_attempt: 1,
		status: "waiting",
	};
	const environment = { name: "npm" };
	const review = { environment, reviewers: [{ type: "Team" }] };
	let waiting = [review];
	const read = async (_: string, method: string, path: string) => {
		assert.equal(method, "GET");
		if (path.endsWith("pending_deployments")) return waiting;
		if (path.endsWith("approvals"))
			return [{ environments: [environment], state: "approved" }];
		assert.equal(path, "repos/example/project/actions/runs/42");
		return { ...run };
	};
	assert.equal(
		(await inspectDeployment(root, request, undefined, read)).status,
		"pending",
	);
	const action = store.requestAction({ head, repo, request });
	await assert.rejects(
		respondToAction(
			root,
			store,
			{
				id: action.id,
				response: "confirm",
				revision: action.revision,
			},
			"chat",
		),
	);
	assert.equal(store.userAction(action.id).status, "pending");
	assert.equal(await recordNpmReview(root, repo, run), action.id);
	const race = await inspectDeployment(
		root,
		request,
		action,
		async (r, m, path) => {
			const result = await read(r, m, path);
			if (path.endsWith("pending_deployments")) run.run_attempt = 2;
			return result;
		},
	);
	assert.equal(race.status, "superseded");
	run.run_attempt = 1;
	waiting = [];
	assert.equal(
		(await inspectDeployment(root, request, undefined, read)).status,
		"unknown",
	);
	assert.equal(
		(await inspectDeployment(root, request, action, read)).status,
		"approved",
	);
	await recordNpmReview(root, repo, {
		...run,
		conclusion: "success",
		status: "completed",
	});
	assert.equal(store.userAction(action.id).status, "completed");
	run.run_attempt++;
	assert.equal(
		(await inspectDeployment(root, request, action, read)).status,
		"superseded",
	);
	run.repository.full_name = "other/repo";
	await assert.rejects(inspectDeployment(root, request, action, read));
});
