import type { LoroDoc, PeerID } from "loro-crdt/base64";
import { z } from "zod";
import {
	identifier,
	parseReplica,
	requireReplica,
} from "./replica-envelope.ts";

const title = z.string().min(1).max(256);
const body = z.string().max(8192);
const criteria = z
	.array(z.strictObject({ id: identifier, text: z.string().min(1).max(512) }))
	.max(64)
	.refine(
		(items) => new Set(items.map((item) => item.id)).size === items.length,
	);
const draft = z.strictObject({
	criteria: criteria.optional(),
	description: body.optional(),
	notes: body.optional(),
	title: title.optional(),
});
export type ReplicaDraft = z.infer<typeof draft>;

const writer = z
	.string()
	.regex(/^[1-9][0-9]{0,19}$/)
	.refine((id) => id.length < 20 || id <= "18446744073709551615");
const counter = z.int().min(0).max(1_000_000);
const vector = z
	.record(writer, counter)
	.refine((v) => Object.keys(v).length <= 256);
const opId = z.string().regex(/^[0-9]{1,7}@[0-9]{1,3}$/);
const pos = z.int().min(0).max(8192);
const deletion = z.strictObject({
	len: z.int().min(1).max(8192),
	pos,
	start_id: opId,
	type: z.literal("delete"),
});
const op = z.union([
	z.strictObject({
		container: z.enum(["cid:root-description:Text", "cid:root-notes:Text"]),
		content: z.union([
			deletion,
			z.strictObject({ pos, text: body, type: z.literal("insert") }),
		]),
		counter,
	}),
	z.strictObject({
		container: z.literal("cid:root-criteria:List"),
		content: z.union([
			deletion,
			z.strictObject({ pos, type: z.literal("insert"), value: criteria }),
		]),
		counter,
	}),
	z.strictObject({
		container: z.literal("cid:root-task:Map"),
		content: z.strictObject({
			key: z.literal("title"),
			type: z.literal("insert"),
			value: title,
		}),
		counter,
	}),
]);
// Validate every operation, including deleted history, before crossing the WASM boundary.
const updates = z.strictObject({
	changes: z
		.array(
			z.strictObject({
				deps: z.array(opId).max(256),
				id: opId,
				lamport: counter,
				msg: z.null(),
				ops: z.array(op).min(1).max(512),
				timestamp: z.literal(0),
			}),
		)
		.max(512),
	peers: z.array(writer).max(256),
	schema_version: z.literal(1),
	start_version: vector,
});
const message = z.strictObject({ target: vector, updates });

export function readDraft(doc: LoroDoc) {
	const value = parseReplica(
		z.strictObject({
			criteria: criteria.optional(),
			description: body.optional(),
			notes: body.optional(),
			task: z.strictObject({ title: title.optional() }).optional(),
		}),
		doc.toJSON(),
	);
	const { task, ...text } = value;
	return { ...task, ...text };
}

export function editDraft(doc: LoroDoc, input: ReplicaDraft) {
	const patch = parseReplica(draft, input);
	if (patch.title !== undefined) doc.getMap("task").set("title", patch.title);
	for (const name of ["description", "notes"] as const) {
		if (patch[name] !== undefined) doc.getText(name).update(patch[name]);
	}
	if (patch.criteria) {
		const items = doc.getList("criteria");
		const prior = items.toArray();
		// Keep stable entries so a concurrent insertion is not duplicated on unrelated edits.
		let before = 0;
		let after = 0;
		const same = (index: number, next: number) => {
			const value = prior[index];
			const item = patch.criteria?.[next];
			return (
				item &&
				value &&
				typeof value === "object" &&
				"id" in value &&
				"text" in value &&
				item.id === value.id &&
				item.text === value.text
			);
		};
		while (same(before, before)) before++;
		while (
			after + before < Math.min(prior.length, patch.criteria.length) &&
			same(prior.length - after - 1, patch.criteria.length - after - 1)
		)
			after++;
		if (prior.length > before + after)
			items.delete(before, prior.length - before - after);
		for (let i = before; i < patch.criteria.length - after; i++)
			items.insert(i, patch.criteria[i]);
	}
	doc.commit();
	readDraft(doc);
}

function current(doc: LoroDoc) {
	return Object.fromEntries(
		[...doc.oplogVersion().toJSON()].sort(([a], [b]) => a.localeCompare(b)),
	);
}
export function version(doc: LoroDoc) {
	return JSON.stringify(current(doc));
}

export function documentEngine({
	LoroDoc,
	VersionVector,
}: typeof import("loro-crdt/base64")) {
	function load(snapshot: string) {
		const doc = new LoroDoc();
		if (snapshot) doc.import(Buffer.from(snapshot, "base64"));
		return doc;
	}
	function update(doc: LoroDoc, from?: string) {
		let base: InstanceType<typeof VersionVector> | undefined;
		if (from !== undefined) {
			requireReplica(typeof from === "string" && from.length <= 8192);
			const counters = parseReplica(vector, JSON.parse(from));
			const local = current(doc);
			const entries = new Map<PeerID, number>();
			for (const [writer, value] of Object.entries(counters)) {
				if (local[writer])
					entries.set(writer as PeerID, Math.min(value, local[writer]));
			}
			base = new VersionVector(entries);
		}
		const value = JSON.stringify({
			target: current(doc),
			updates: doc.exportJsonUpdates(base),
		});
		requireReplica(
			Buffer.byteLength(value) <= 128 * 1024,
			"Shared document history is full.",
		);
		parseReplica(message, JSON.parse(value));
		return value;
	}
	function save(doc: LoroDoc) {
		readDraft(doc);
		update(doc);
		return Buffer.from(doc.export({ mode: "snapshot" })).toString("base64");
	}
	function apply(snapshot: string, value: unknown) {
		const data = parseReplica(message, value);
		const candidate = load(snapshot);
		const before = current(candidate);
		if (
			Object.entries(data.updates.start_version).some(
				([writer, last]) => (before[writer] ?? 0) <= last,
			)
		)
			return null;
		const result = candidate.importJsonUpdates(JSON.stringify(data.updates));
		const after = current(candidate);
		if (
			result.pending?.size ||
			Object.entries(data.target).some(
				([writer, end]) => (after[writer] ?? 0) < end,
			)
		)
			return null;
		const concurrent =
			Object.entries(before).some(
				([writer, end]) => (data.target[writer] ?? 0) < end,
			) &&
			Object.entries(after).some(
				([writer, end]) => (before[writer] ?? 0) < end,
			);
		return { concurrent, snapshot: save(candidate) };
	}
	return { apply, load, save, update };
}
