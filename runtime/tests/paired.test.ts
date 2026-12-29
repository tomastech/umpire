import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import {
	chmod,
	mkdir,
	mkdtemp,
	realpath,
	rm,
	writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import { test } from "node:test";
import { pairedCommand } from "../peer-sync/paired.ts";

const address = ["--allow-peer", "--bind", "127.0.0.1", "--peer", "127.0.0.1"];
const document = ["--document", "sample"];

async function fixture(directory: string, name: string) {
	const state = join(directory, name);
	await mkdir(state, { mode: 0o700 });
	const storage = join(directory, `${name}.storage`);
	await writeFile(storage, randomBytes(32), { mode: 0o600 });
	const key = join(state, "key.pem");
	const result = spawnSync(
		"openssl",
		[
			"req",
			"-x509",
			"-newkey",
			"rsa:2048",
			"-nodes",
			"-days",
			"1",
			"-subj",
			`/CN=${name}`,
			"-addext",
			"subjectAltName=IP:127.0.0.1",
			"-keyout",
			key,
			"-out",
			join(state, "cert.pem"),
		],
		{ encoding: "utf8", timeout: 5000 },
	);
	assert.equal(result.status, 0, result.stderr);
	await chmod(key, 0o600);
	const run = (
		action: string,
		args: string[] = [],
		body: unknown = null,
		ready?: (port: number) => void,
	) =>
		pairedCommand(
			[
				action,
				"--state",
				state,
				"--storage-key",
				storage,
				...(action === "identity" ? [] : document),
				...args,
			],
			Readable.from([JSON.stringify(body)]),
			ready,
		);
	const card = await run("identity");
	assert("identity" in card);
	return { card, run, state, storage };
}
type Host = Awaited<ReturnType<typeof fixture>>;

async function exchange(sender: Host, receiver: Host, flags: string[] = []) {
	let release: (port: number) => void;
	const ready = new Promise<number>((resolve) => {
		release = resolve;
	});
	const listening = receiver.run(
		"listen",
		[...address, "--port", "0"],
		null,
		(port) => release(port),
	);
	const delivery = ready.then((port) =>
		sender.run("send", [...address, "--port", String(port), ...flags]),
	);
	return Promise.all([listening, delivery]);
}

test("an untrusted TLS client leaves the draft unchanged and the sender's pending operation recoverable", async () => {
	const root = await mkdtemp(join(await realpath(tmpdir()), "umpire-tls-"));
	try {
		const a = await fixture(root, "a");
		const b = await fixture(root, "b");
		const c = await fixture(root, "c");
		const grant = [
			"--epoch",
			"1",
			"--owner",
			b.card.identity.id,
			"--expires",
			String(Date.now() + 300000),
			"--trust",
		];
		await a.run("pair", [...grant, b.card.trust], b.card);
		await b.run("pair", [...grant, c.card.trust], c.card);
		await a.run("edit", [], { notes: "Untrusted client" });
		await assert.rejects(exchange(a, b));
		const left = await a.run("show"),
			right = await b.run("show");
		assert("draft" in left && "draft" in right);
		assert.equal(left.status?.pending, 1);
		assert.deepEqual(right.draft, {});
	} finally {
		await rm(root, { force: true, recursive: true });
	}
});

test("paired TLS hosts exchange only a pinned draft with one approved command per direction", async () => {
	const root = await mkdtemp(join(await realpath(tmpdir()), "umpire-paired-"));
	try {
		const a = await fixture(root, "a");
		const b = await fixture(root, "b");
		const opts = [
			"--epoch",
			"1",
			"--owner",
			a.card.identity.id,
			"--expires",
			String(Date.now() + 300000),
			"--trust",
		];
		await assert.rejects(a.run("pair", [...opts, a.card.trust], b.card));
		await assert.rejects(a.run("edit", [], { notes: "Unpaired" }));
		await a.run("pair", [...opts, b.card.trust], b.card);
		await b.run("pair", [...opts, a.card.trust], a.card);
		await assert.rejects(a.run("edit", [], { status: "approved" }));
		await assert.rejects(a.run("edit", [], { notes: "x".repeat(128 * 1024) }));
		await chmod(a.storage, 0o644);
		await assert.rejects(a.run("show"), /owner-only/);
		await chmod(a.storage, 0o600);
		await a.run("edit", [], { title: "Retain search" });
		await b.run("edit", [], { notes: "Try keyboard" });
		await assert.rejects(
			a.run("listen", [
				"--bind",
				"127.0.0.1",
				"--peer",
				"127.0.0.1",
				"--port",
				"0",
			]),
		);
		await assert.rejects(
			a.run("send", [
				"--allow-peer",
				"--bind",
				"127.0.0.1",
				"--peer",
				"0.0.0.0",
				"--port",
				"12345",
			]),
		);
		assert.deepEqual(await exchange(a, b), [
			{ pending: 1, result: "applied" },
			{ pending: 0, result: "applied" },
		]);
		assert.deepEqual(await exchange(b, a), [
			{ pending: 0, result: "applied" },
			{ pending: 0, result: "applied" },
		]);
		const left = await a.run("show"),
			right = await b.run("show");
		assert("draft" in left && "draft" in right);
		assert.deepEqual(left.draft, {
			notes: "Try keyboard",
			title: "Retain search",
		});
		assert.deepEqual(left.draft, right.draft);
		assert.equal(left.status.pending, 0);
		await assert.rejects(a.run("confirm", ["--version", "{}"]));
		await a.run("confirm", ["--version", String(left.version)]);
		await a.run("edit", [], { notes: "Unsent change" });
		const renewed = [...opts];
		renewed[1] = "2";
		await a.run("pair", [...renewed, b.card.trust], b.card);
		await b.run("pair", [...renewed, a.card.trust], a.card);
		const reviewed = await a.run("show");
		assert("draft" in reviewed && reviewed.status?.reviewRequired);
		await a.run("confirm", ["--version", String(reviewed.version)]);
		assert.deepEqual(await exchange(a, b, ["--snapshot"]), [
			{ pending: 0, result: "applied" },
			{ pending: 0, result: "applied" },
		]);
		const restored = await b.run("show");
		assert("draft" in restored);
		assert.deepEqual(restored.draft, reviewed.draft);
		await a.run("unpair");
		await assert.rejects(a.run("show"));
		await assert.rejects(a.run("pair", [...opts, b.card.trust], b.card));
	} finally {
		await rm(root, { force: true, recursive: true });
	}
});
