import { randomUUID } from "node:crypto";
import { z } from "zod";
import {
	acknowledge,
	asEnvelope,
	asReceipt,
	authenticate,
	checkDevice,
	checkReceipt,
	type deviceKeys,
	type Envelope,
	identifier,
	identitySchema,
	parseReplica,
	type Receipt,
	requireReplica,
} from "./replica-envelope.ts";
import type { ReplicaStore } from "./replica-store.ts";

const reservation = z.strictObject({
	document: identifier,
	epoch: z.int().positive(),
	expires: z.int().positive(),
	mode: z.enum(["live", "custody"]),
	operation: z.uuid(),
	recipient: identitySchema,
	sender: identitySchema,
});
type Reservation = z.infer<typeof reservation>;
type Ticket = Reservation & {
	id: string;
	packet?: Envelope;
	final?: Receipt;
	bytes: number;
};
const MiB = 1024 * 1024;
type Bucket = { available: number; updated: number };

export function volunteer(
	store: ReplicaStore,
	device: ReturnType<typeof deviceKeys>,
	policy: { relay?: boolean; custody?: boolean },
) {
	function allowed(mode: Reservation["mode"]) {
		return mode === "live" ? policy.relay === true : policy.custody === true;
	}
	function prune() {
		for (const row of store.all<Ticket>("tickets")) {
			if (
				(row.final?.expires ?? row.expires) <= Date.now() ||
				!allowed(row.mode)
			)
				store.erase("tickets", row.id);
		}
	}
	function lookup(id: string): Ticket {
		const row = store.get<Ticket>("tickets", id);
		requireReplica(
			row &&
				allowed(row.mode) &&
				(row.final?.expires ?? row.expires) > Date.now(),
		);
		return row;
	}
	function charge(key: string, bytes: number, limit: number) {
		const now = Date.now();
		const bucket = store.get<Bucket>("budget", key) ?? {
			available: limit,
			updated: now,
		};
		const available =
			Math.min(
				limit,
				bucket.available + (Math.max(0, now - bucket.updated) * limit) / 60000,
			) - bytes;
		requireReplica(available >= 0, "Volunteer transfer budget exhausted.");
		store.put("budget", key, { available, updated: now });
	}
	function check(row: Ticket, input: unknown, mode: Reservation["mode"]) {
		const packet = asEnvelope(input);
		requireReplica(
			row.mode === mode &&
				packet.mode === mode &&
				packet.via === device.identity.id &&
				!row.final &&
				row.document === packet.document &&
				row.epoch === packet.epoch &&
				row.operation === packet.operation &&
				row.sender.id === packet.sender &&
				row.recipient.id === packet.recipient &&
				row.expires < packet.expires &&
				Date.now() < row.expires,
		);
		authenticate(row.sender, packet);
		const bytes = Buffer.byteLength(JSON.stringify(packet));
		charge("aggregate", bytes, MiB * 2);
		charge(row.sender.id, bytes, MiB / 2);
		return { bytes, packet };
	}

	store.transaction(prune);
	return {
		finalReceipt(id: string, sender: string) {
			const row = lookup(id);
			requireReplica(row.sender.id === sender);
			return row.final;
		},
		finish(id: string, input: unknown) {
			return store.transaction(() => {
				const row = lookup(id);
				const receipt = asReceipt(input);
				requireReplica(row.packet && receipt.kind === "applied");
				checkReceipt(row.packet, receipt, row.recipient);
				store.put("tickets", id, {
					...row,
					bytes: 0,
					final: receipt,
					packet: undefined,
				});
				return receipt;
			});
		},
		forward(id: string, input: unknown) {
			return store.transaction(() => check(lookup(id), input, "live").packet);
		},
		held(id: string, recipient: string) {
			return store.transaction(() => {
				const row = lookup(id);
				requireReplica(
					row.recipient.id === recipient &&
						row.packet &&
						row.expires > Date.now(),
				);
				return row.packet;
			});
		},
		hold(id: string, input: unknown) {
			return store.transaction(() => {
				const row = lookup(id);
				const { packet, bytes } = check(row, input, "custody");
				if (row.packet)
					requireReplica(JSON.stringify(row.packet) === JSON.stringify(packet));
				else {
					prune();
					const rows = store.all<Ticket>("tickets");
					const used = (sender?: string) =>
						rows.reduce(
							(n, r) => n + (!sender || r.sender.id === sender ? r.bytes : 0),
							0,
						);
					requireReplica(
						bytes <= 32768 &&
							used() + bytes <= 10 * MiB &&
							used(row.sender.id) + bytes <= MiB,
						"Custody quota exceeded.",
					);
					store.put("tickets", id, { ...row, bytes, packet });
				}
				return acknowledge(device, packet, "held");
			});
		},
		prune() {
			store.transaction(prune);
		},
		release(id: string) {
			store.transaction(() => store.erase("tickets", id));
		},
		reserve(input: Reservation) {
			return store.transaction(() => {
				const scope = parseReplica(reservation, input);
				requireReplica(
					allowed(scope.mode) &&
						scope.expires > Date.now() &&
						scope.expires <= Date.now() + 3600_000 &&
						new Set([scope.sender.id, scope.recipient.id, device.identity.id])
							.size === 3,
				);
				checkDevice(scope.sender);
				checkDevice(scope.recipient);
				prune();
				const rows = store.all<Ticket>("tickets");
				requireReplica(
					rows.length < 512 &&
						!rows.some((row) => row.operation === scope.operation) &&
						(scope.mode !== "live" ||
							rows.filter((row) => row.mode === "live").length < 2),
					"Reservation unavailable.",
				);
				const id = randomUUID();
				store.put("tickets", id, { ...scope, bytes: 0, id });
				return id;
			});
		},
	};
}
