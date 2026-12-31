import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { once } from "node:events";
import { mkdtemp, readFile, realpath, rm, symlink } from "node:fs/promises";
import { createConnection, createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { openReplica, replicaSelfCheck } from "../peer-sync/replica.ts";
import {
	deviceKeys,
	openUpdate,
	sealUpdate,
} from "../peer-sync/replica-envelope.ts";
import {
	acceptReplicaUpdate,
	sendReplicaUpdate,
} from "../peer-sync/replica-stream.ts";

const document = "draft";
type Peer = Awaited<ReturnType<typeof openReplica>>;
function options(database = ":memory:") {
	return { database, enabled: true, key: randomBytes(32) };
}
function subscribe(a: Peer, ...peers: Peer[]) {
	const members = [a, ...peers];
	const scope = {
		document,
		epoch: 1,
		expires: Date.now() + 3600_000,
		members: members.map((p) => p.identity),
		owner: a.identity.id,
	};
	for (const peer of members) peer.subscribe(scope);
	return scope;
}
async function fixture(run: (path: (name: string) => string) => Promise<void>) {
	const directory = await mkdtemp(
		join(await realpath(tmpdir()), "umpire-replica-"),
	);
	try {
		await run((name) => join(directory, name));
	} finally {
		await rm(directory, { force: true, recursive: true });
	}
}

test("replica persists a gap, applies it after restart, then recovers a lost final response", async () => {
	await fixture(async (path) => {
		const author = options(path("author"));
		const editor = options(path("editor"));
		let a = await openReplica(author);
		let b = await openReplica(editor);
		try {
			subscribe(a, b);
			a.edit(document, { description: "Untouched 🟢", title: "Canary title" });
			a.edit(document, { notes: "After the first change" });
			const [first, second] = a.pending();
			const pending = b.receive(second);
			assert.equal(a.settle(pending), "pending");
			assert.equal(a.pending().length, 2);
			assert.deepEqual(b.read(document), {});
			assert.equal(b.status(document).parked, 1);
			b.close();
			b = await openReplica(editor);
			assert.equal(b.status(document).parked, 1);
			const firstReceipt = b.receive(first);
			assert.equal(firstReceipt.kind, "applied");
			assert.equal(b.status(document).parked, 0);
			assert.deepEqual(b.read(document), a.read(document));
			b.close();
			b = await openReplica(editor);
			a.close();
			a = await openReplica(author);
			assert.deepEqual(a.pending(), [first, second]);
			assert.deepEqual(b.receive(first), firstReceipt);
			assert.throws(() =>
				a.settle({ ...firstReceipt, operation: second.operation }),
			);
			assert.throws(() => a.settle({ ...pending, kind: "applied" }));
			assert.equal(a.settle(firstReceipt), "applied");
			assert.equal(a.settle(b.receive(second)), "applied");
			assert.equal(a.pending().length, 0);
			assert.deepEqual(b.read(document), a.read(document));
			for (const database of [author.database, editor.database]) {
				const raw = await readFile(database);
				for (const canary of [
					"Canary title",
					"PRIVATE KEY",
					"After the first change",
					first.operation,
				])
					assert(!raw.includes(canary));
			}
			await assert.rejects(openReplica(options(author.database)));
		} finally {
			a.close();
			b.close();
		}
	});
});

test("conflicting concurrent edits to one criterion preserve both original drafts", async () => {
	const a = await openReplica(options());
	const b = await openReplica(options());
	try {
		subscribe(a, b);
		const change = (text: string) => ({ criteria: [{ id: "base", text }] });
		a.edit(document, change("Original"));
		a.settle(b.receive(a.pending()[0]));
		a.edit(document, change("First"));
		b.edit(document, change("Second"));
		for (const [left, right] of [
			[a, b],
			[b, a],
		]) {
			const before = left.read(document);
			const cursor = left.version(document);
			const update = right.syncNow(document, left.identity.id, cursor);
			assert.throws(() => left.receive(update), /Invalid replica message/);
			assert.deepEqual(left.read(document), before);
			assert.deepEqual(left.version(document), cursor);
		}
	} finally {
		a.close();
		b.close();
	}
});

test("pairwise updates converge under partitions; full history and vector catch-up preserve independent fields", async () => {
	const a = await openReplica(options()),
		b = await openReplica(options()),
		c = await openReplica(options());
	try {
		subscribe(a, b, c);
		const original = { id: "base", text: "Retain search" };
		a.edit(document, { criteria: [original], description: "One" });
		const [base] = a.pending();
		a.settle(b.receive(base));
		const cursor = b.version(document);
		a.edit(document, {
			criteria: [original, { id: "a", text: "Keyboard" }],
			description: "One two",
			title: "Keep search",
		});
		b.edit(document, {
			criteria: [{ id: "b", text: "Focus" }, original],
			description: "Zero One",
			notes: "Feedback",
		});
		const delta = a.syncNow(document, b.identity.id, cursor);
		const reply = b.syncNow(document, a.identity.id, a.version(document));
		assert.equal(a.settle(b.receive(delta)), "applied");
		assert.equal(b.settle(a.receive(reply)), "applied");
		assert.deepEqual(a.read(document), b.read(document));
		assert.equal(a.status(document).concurrent, true);
		assert.equal(b.read(document).description, "Zero One two");
		assert.deepEqual(
			a.read(document).criteria?.map((item) => item.id),
			["b", "base", "a"],
		);
		assert.throws(
			() => a.edit(document, { title: "Stale" }, cursor),
			/Compare and retry/,
		);
		a.settle(c.receive(a.syncNow(document, c.identity.id)));
		assert.deepEqual(c.read(document), a.read(document));
		c.edit(document, { notes: "Revised" }, c.version(document));
		c.settle(
			a.receive(c.syncNow(document, a.identity.id, a.version(document))),
		);
		assert.deepEqual(a.read(document), c.read(document));
	} finally {
		a.close();
		b.close();
		c.close();
	}
});

test("subscriptions confine drafts and refuse wrong identities, forged envelopes and a disallowed history", async () => {
	const a = await openReplica(options()),
		b = await openReplica(options());
	try {
		const sender = deviceKeys();
		const scope = {
			document,
			epoch: 1,
			expires: Date.now() + 60000,
			members: [a.identity, b.identity, sender.identity],
			owner: a.identity.id,
		};
		assert.throws(() =>
			a.subscribe({
				...scope,
				members: [{ ...a.identity, encryption: b.identity.encryption }],
			}),
		);
		a.subscribe(scope);
		b.subscribe(scope);
		assert.throws(() =>
			a.edit(document, { title: "Public", ...{ provider: "private-canary" } }),
		);
		assert.deepEqual(a.read(document), {});
		assert.throws(() => a.edit(document, { notes: "x".repeat(8193) }));
		assert.throws(() => a.syncNow(document, "other"));
		assert.throws(() => a.read("unknown"));
		a.edit(document, { title: "Public" });
		const [packet] = a.pending();
		assert(!JSON.stringify(packet).includes("Public"));
		assert.throws(() => a.receive(packet));
		for (const bad of [
			{ version: 2 },
			{ document: "another" },
			{ operation: randomUUID() },
			{ ciphertext: "changed" },
			{ recipient: a.identity.id },
			{ kind: "approve" },
		]) {
			assert.throws(() => b.receive({ ...packet, ...bad }));
		}
		const invalid = sealUpdate(
			sender,
			scope,
			b.identity,
			JSON.stringify({
				target: { "1": 1 },
				updates: {
					changes: [
						{
							deps: [],
							id: "0@0",
							lamport: 0,
							msg: null,
							ops: [
								{
									container: "cid:root-private:Map",
									content: { key: "status", type: "insert", value: "accepted" },
									counter: 0,
								},
							],
							timestamp: 0,
						},
					],
					peers: ["1"],
					schema_version: 1,
					start_version: {},
				},
			}),
		);
		assert.throws(() => b.receive(invalid), /Invalid replica message/);
		assert.deepEqual(b.read(document), {});
		b.receive(packet);
		assert.deepEqual(b.read(document), { title: "Public" });
		b.unsubscribe(document);
		assert.throws(() => b.receive(packet));
		assert.throws(() => b.subscribe(scope));
	} finally {
		a.close();
		b.close();
	}
});

test("the owner arbitrates two tentative offline claims, rekeys future delivery and isolates old work", async () => {
	const a = await openReplica(options()),
		b = await openReplica(options()),
		c = await openReplica(options());
	try {
		const scope = subscribe(a, b, c);
		const first = b.proposeClaim(document);
		const second = c.proposeClaim(document);
		assert.equal(first.status, "tentative");
		assert.equal(second.status, "tentative");
		assert.throws(() => b.decideClaim(second.proposal, true));
		assert.equal(a.decideClaim(first.proposal, true).status, "accepted");
		assert.equal(a.decideClaim(second.proposal, true).status, "declined");
		assert.equal(a.status(document).winner, b.identity.id);
		assert.deepEqual(a.read(document), {});
		c.edit(document, { notes: "Disconnected" });
		a.edit(document, { title: "Shared" });
		const rotated = { ...scope, epoch: 2, members: [a.identity, b.identity] };
		a.subscribe(rotated);
		b.subscribe(rotated);
		assert.equal(a.reviewEpoch(document, 1).outgoing, 2);
		assert.throws(() => a.receive(c.pending()[0]));
		assert.throws(() => a.syncNow(document, c.identity.id));
		assert.throws(() => a.subscribe(scope));
		assert.throws(() => a.subscribe({ ...scope, epoch: 3 }));
		assert.deepEqual(a.pending(), []);
		assert.throws(
			() => a.syncNow(document, b.identity.id),
			/Review the previous epoch/,
		);
		assert.throws(() => a.confirmDraft(document, "{}"));
		a.confirmDraft(document, a.version(document));
		const snapshot = a.syncNow(document, b.identity.id);
		const another = a.syncNow(document, b.identity.id);
		assert.notEqual(snapshot.wrapped, another.wrapped);
		assert.throws(() => c.receive(snapshot));
		assert.throws(() => openUpdate(deviceKeys(), snapshot));
		a.settle(b.receive(snapshot));
		assert.deepEqual(b.read(document), { title: "Shared" });
		assert.throws(() => a.decideClaim(second.proposal, true));
	} finally {
		a.close();
		b.close();
		c.close();
	}
});

test("renewal retains a claim until its winner leaves the document", async () => {
	const owner = await openReplica(options()),
		winner = await openReplica(options()),
		editor = await openReplica(options());
	try {
		const scope = subscribe(owner, winner, editor);
		const { proposal } = winner.proposeClaim(document);
		owner.decideClaim(proposal, true);
		owner.subscribe({ ...scope, epoch: 2 });
		assert.equal(owner.status(document).winner, winner.identity.id);
		const reduced = {
			...scope,
			epoch: 3,
			members: [owner.identity, editor.identity],
		};
		owner.subscribe(reduced);
		editor.subscribe(reduced);
		assert.equal(owner.status(document).winner, undefined);
		assert.throws(() => owner.decideClaim(proposal, true));
		const next = editor.proposeClaim(document);
		assert.deepEqual(owner.decideClaim(next.proposal, true), {
			status: "accepted",
			winner: editor.identity.id,
		});
	} finally {
		owner.close();
		winner.close();
		editor.close();
	}
});

test("one-hop custody survives a volunteer restart and returns a final receipt with sender and recipient offline in turn", async () => {
	await fixture(async (path) => {
		const sender = { ...options(path("sender")), custody: true };
		const recipient = { ...options(path("recipient")), custody: true };
		const volunteer = { ...options(path("host")), custody: true, relay: true };
		let a = await openReplica(sender),
			b = await openReplica(recipient),
			v = await openReplica(volunteer);
		const scope = subscribe(a, b);
		const route = {
			document,
			epoch: 1,
			expires: scope.expires - 60000,
			mode: "custody" as const,
			recipient: b.identity,
			sender: a.identity,
		};
		b.close();
		a.edit(document, { notes: "Small delivery" }, undefined, {
			mode: "custody",
			via: v.identity.id,
		});
		const [packet] = a.pending();
		const ticket = v.reserve({ ...route, operation: packet.operation });
		assert.throws(() => v.forward(ticket, packet));
		assert.throws(() => v.held(ticket, a.identity.id));
		assert.throws(() =>
			v.hold(ticket, { ...packet, recipient: v.identity.id }),
		);
		const held = v.hold(ticket, packet);
		assert.equal(a.settle(held, v.identity), "held");
		assert.deepEqual(a.pending(), [packet]);
		a.close();
		v.close();
		v = await openReplica(volunteer);
		b = await openReplica(recipient);
		const receipt = b.receive(v.held(ticket, b.identity.id), v.identity.id);
		assert.deepEqual(b.read(document), { notes: "Small delivery" });
		assert.throws(() => v.finish(ticket, held));
		v.finish(ticket, receipt);
		assert.throws(() => v.held(ticket, b.identity.id));
		b.close();
		v.close();
		v = await openReplica(volunteer);
		a = await openReplica(sender);
		assert.equal(a.settle(v.finalReceipt(ticket, a.identity.id)), "applied");
		assert.deepEqual(a.pending(), []);
		v.release(ticket);
		assert.throws(() => v.finalReceipt(ticket, a.identity.id));
		v.close();
		a.close();
	});
});

test("live reservations are opt-in, destination-bound, capacity limited and recoverable", async () => {
	const a = await openReplica({ ...options(), relay: true }),
		b = await openReplica({ ...options(), relay: true }),
		v = await openReplica({ ...options(), relay: true });
	try {
		subscribe(a, b);
		a.edit(document, { notes: "First" }, undefined, {
			mode: "live",
			via: v.identity.id,
		});
		const [packet] = a.pending();
		const route = {
			document,
			epoch: 1,
			expires: Date.now() + 60000,
			mode: "live" as const,
			operation: packet.operation,
			recipient: b.identity,
			sender: a.identity,
		};
		assert.throws(() => v.reserve({ ...route, mode: "custody" }));
		assert.throws(() => v.reserve({ ...route, expires: Date.now() - 1 }));
		assert.throws(() => a.reserve(route));
		const ticket = v.reserve(route);
		const second = v.reserve({ ...route, operation: randomUUID() });
		assert.throws(() => v.reserve({ ...route, operation: randomUUID() }));
		assert.throws(() => v.forward(second, packet));
		assert.throws(() =>
			v.forward(ticket, { ...packet, recipient: v.identity.id }),
		);
		v.release(second);
		assert.throws(() => b.receive(packet));
		assert.throws(() => b.receive(packet, a.identity.id));
		assert.equal(
			a.settle(b.receive(v.forward(ticket, packet), v.identity.id)),
			"applied",
		);
		assert.equal(a.pending().length, 0);
	} finally {
		a.close();
		b.close();
		v.close();
	}
});

test("rotation preserves committed records and fences a concurrent handle with its obsolete key", async () => {
	await fixture(async (path) => {
		const old = options(path("old"));
		const next = options(old.database);
		const owner = await openReplica(old);
		const stale = await openReplica(old);
		const scope = subscribe(owner);
		owner.edit(document, { title: "Saved" });
		owner.rotateStorageKey(next.key);
		assert.throws(() => stale.subscribe({ ...scope, document: "new" }));
		stale.close();
		owner.close();
		await assert.rejects(openReplica(old));
		const reopened = await openReplica(next);
		try {
			assert.deepEqual(reopened.identity, owner.identity);
			assert.deepEqual(reopened.read(document), { title: "Saved" });
		} finally {
			reopened.close();
		}
	});
});

test("disabled policy and unsafe storage fail before creating a replica", async () => {
	await fixture(async (path) => {
		const database = path("denied");
		await assert.rejects(openReplica({ ...options(database), enabled: false }));
		await assert.rejects(readFile(database));
		await symlink(database, path("link"));
		await assert.rejects(openReplica(options(path("link"))));
		await assert.rejects(readFile(database));
	});
});

test("one approved stream exchanges a signed update and final receipt, wrong scope retains the outbox", async () => {
	const a = await openReplica(options());
	const b = await openReplica(options());
	const server = createServer();
	try {
		subscribe(a, b);
		a.edit(document, { title: "Local stream" });
		const [packet] = a.pending();
		server.listen(0, "127.0.0.1");
		await once(server, "listening");
		const address = server.address();
		assert(address && typeof address === "object");
		const { port } = address;
		async function exchange(selected: string) {
			const accepted = once(server, "connection");
			const socket = createConnection(port, "127.0.0.1");
			const [remote] = await accepted;
			return Promise.all([
				sendReplicaUpdate(a, socket, b.identity.id, packet.operation),
				acceptReplicaUpdate(b, remote, {
					document: selected,
					epoch: 1,
					sender: a.identity.id,
				}),
			]);
		}
		await assert.rejects(exchange("other"));
		assert.deepEqual(b.read(document), {});
		assert.equal(a.pending().length, 1);
		assert.deepEqual(await exchange(document), ["applied", "applied"]);
		assert.equal(a.pending().length, 0);
		assert.deepEqual(b.read(document), a.read(document));
	} finally {
		server.close();
		a.close();
		b.close();
	}
});

test("synthetic self-check bounds the cohort and counts final receipts", async () => {
	await assert.rejects(replicaSelfCheck(101));
	const report = await replicaSelfCheck(2);
	assert.equal(report.delivered, 2);
	assert.equal(report.converged, 1);
	assert.equal(report.duplicateReceipts, 1);
	assert.equal(report.pending, 0);
});
