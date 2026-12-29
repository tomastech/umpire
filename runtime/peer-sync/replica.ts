import { randomBytes } from "node:crypto";
import { z } from "zod";
import {
	documentEngine,
	editDraft,
	type ReplicaDraft,
	readDraft,
	version,
} from "./replica-document.ts";
import {
	acknowledge,
	asClaim,
	asEnvelope,
	asReceipt,
	authenticate,
	type Claim,
	checkDevice,
	checkReceipt,
	claim,
	deviceKeys,
	digest,
	type Envelope,
	identifier,
	identitySchema,
	openUpdate,
	parseReplica,
	type Receipt,
	type ReplicaIdentity,
	type ReplicaRoute,
	requireReplica,
	type Scope,
	sealUpdate,
} from "./replica-envelope.ts";
import { volunteer } from "./replica-relay.ts";
import { openReplicaStore } from "./replica-store.ts";

export type { ReplicaDraft, ReplicaIdentity };

const subscription = z.strictObject({
	document: identifier,
	epoch: z.int().positive(),
	expires: z.int().positive(),
	members: z.array(identitySchema).min(1).max(8),
	owner: z.string().length(64),
});
type State = {
	scope: Scope;
	snapshot: string;
	outbox: Envelope[];
	parked: Envelope[];
	receipts: Receipt[];
	concurrent: boolean;
	reviewRequired: boolean;
	proposal?: Claim;
	winner?: Claim;
};
type ReplicaOptions = {
	database: string;
	key: Uint8Array;
	enabled: boolean;
	relay?: boolean;
	custody?: boolean;
};

function member(scope: Scope, id: string) {
	const key = scope.members.find((peer) => peer.id === id);
	requireReplica(key);
	return key;
}
function active(scope: Scope) {
	return scope.expires > Date.now();
}
function verifyInbound(scope: Scope, input: Envelope | Claim, self: string) {
	requireReplica(
		scope.document === input.document &&
			scope.epoch === input.epoch &&
			active(scope) &&
			input.expires > Date.now() &&
			input.expires <= scope.expires &&
			input.recipient === self &&
			input.sender !== self,
	);
	authenticate(member(scope, input.sender), input);
}

export async function replicaSelfCheck(count: number) {
	requireReplica(
		Number.isInteger(count) && count >= 2 && count <= 100,
		"Choose 2 to 100 synthetic peers.",
	);
	const start = performance.now();
	const peers: Awaited<ReturnType<typeof openReplica>>[] = [];
	let delivered = 0;
	let converged = 0;
	let duplicateReceipts = 0;
	try {
		for (let index = 0; index < count; index++) {
			peers.push(
				await openReplica({
					database: ":memory:",
					enabled: true,
					key: randomBytes(32),
				}),
			);
		}
		const [owner, ...editors] = peers;
		for (const [index, editor] of editors.entries()) {
			const document = `fixture-${index}`;
			const grant = {
				document,
				epoch: 1,
				expires: Date.now() + 60000,
				members: [owner.identity, editor.identity],
				owner: owner.identity.id,
			};
			owner.subscribe(grant);
			editor.subscribe(grant);
			owner.edit(document, { title: "Keep search" });
			editor.edit(document, { notes: "Keyboard checked" });
		}
		for (const packet of owner.pending()) {
			const editor = editors.find(
				(peer) => peer.identity.id === packet.recipient,
			);
			requireReplica(editor);
			const receipt = editor.receive(packet);
			requireReplica(
				receipt.kind === "applied" &&
					editor.receive(packet).signature === receipt.signature,
			);
			duplicateReceipts++;
			owner.settle(receipt);
			const [reply] = editor.pending();
			requireReplica(editor.settle(owner.receive(reply)) === "applied");
			delivered += 2;
			const value = owner.read(packet.document);
			requireReplica(
				value.title === "Keep search" &&
					value.notes === "Keyboard checked" &&
					JSON.stringify(value) ===
						JSON.stringify(editor.read(packet.document)),
			);
			converged++;
		}
		const pending = peers.reduce(
			(count, peer) => count + peer.pending().length,
			0,
		);
		requireReplica(pending === 0 && converged === count - 1);
		return {
			converged,
			delivered,
			documents: editors.length,
			duplicateReceipts,
			elapsedMs: Math.round(performance.now() - start),
			peers: count,
			pending,
		};
	} finally {
		for (const peer of peers) peer.close();
	}
}

export async function openReplica(options: ReplicaOptions) {
	requireReplica(options.enabled === true);
	const engine = documentEngine(await import("loro-crdt/base64"));
	const store = openReplicaStore(options.database, options.key);
	try {
		const device = store.transaction(() => {
			const existing = store.get<ReturnType<typeof deviceKeys>>(
				"local",
				"device",
			);
			if (existing) return existing;
			const created = deviceKeys();
			store.put("local", "device", created);
			return created;
		});
		const self = device.identity.id;
		function load(document: string) {
			const state = store.get<State>("docs", document);
			requireReplica(
				state && active(state.scope) && state.scope.document === document,
			);
			member(state.scope, self);
			return state;
		}
		function change<T>(document: string, action: (state: State) => T) {
			return store.transaction(() => {
				const state = load(document);
				const result = action(state);
				requireReplica(
					state.outbox.length <= 64 &&
						state.parked.length <= 32 &&
						state.receipts.length <= 1024,
					"Replica queue is full.",
				);
				store.put("docs", document, state);
				return result;
			});
		}
		function permitted(mode: Envelope["mode"]) {
			return (
				mode === "direct" ||
				(mode === "live" && options.relay === true) ||
				(mode === "custody" && options.custody === true)
			);
		}
		function queue(
			state: State,
			recipient: string,
			update: string,
			route?: ReplicaRoute,
		) {
			if (route)
				requireReplica(
					permitted(route.mode) &&
						route.via !== self &&
						route.via !== recipient,
				);
			requireReplica(
				!state.reviewRequired,
				"Review the previous epoch before sharing.",
			);
			requireReplica(recipient !== self);
			const packet = sealUpdate(
				device,
				state.scope,
				member(state.scope, recipient),
				update,
				route,
			);
			state.outbox.push(packet);
			return packet;
		}

		function apply(state: State, packet: Envelope) {
			const result = engine.apply(state.snapshot, openUpdate(device, packet));
			if (!result) return null;
			state.concurrent ||= result.concurrent;
			state.snapshot = result.snapshot;
			const receipt = acknowledge(device, packet, "applied");
			state.receipts.push(receipt);
			return receipt;
		}
		function replay(state: State) {
			let advanced: boolean;
			do {
				advanced = false;
				state.parked = state.parked.filter((packet) => {
					if (packet.expires <= Date.now() || !permitted(packet.mode))
						return true;
					try {
						verifyInbound(state.scope, packet, self);
						if (!apply(state, packet)) return true;
						advanced = true;
						return false;
					} catch {
						// A now-conflicting parked edit must not prevent its predecessor from committing.
						return true;
					}
				});
			} while (advanced && state.parked.length);
		}

		return {
			confirmDraft(document: string, expectedVersion: string) {
				return change(document, (state) => {
					requireReplica(
						version(engine.load(state.snapshot)) === expectedVersion,
						"Shared draft changed. Compare and retry.",
					);
					state.reviewRequired = false;
					state.concurrent = false;
				});
			},
			decideClaim(input: unknown, approve: boolean) {
				const proposal = asClaim(input);
				return change(proposal.document, (state) => {
					requireReplica(state.scope.owner === self);
					verifyInbound(state.scope, proposal, self);
					if (approve === true) state.winner ??= proposal;
					return {
						status:
							state.winner?.operation === proposal.operation &&
							state.winner.sender === proposal.sender
								? "accepted"
								: "declined",
						winner: state.winner?.sender,
					};
				});
			},
			edit(
				document: string,
				patch: ReplicaDraft,
				expectedVersion?: string,
				route?: ReplicaRoute,
			) {
				return change(document, (state) => {
					const doc = engine.load(state.snapshot);
					const before = version(doc);
					requireReplica(
						expectedVersion === undefined || before === expectedVersion,
						"Shared draft changed. Compare and retry.",
					);
					editDraft(doc, patch);
					if (before !== version(doc)) {
						state.snapshot = engine.save(doc);
						const update = engine.update(doc, before);
						for (const peer of state.scope.members)
							if (peer.id !== self) queue(state, peer.id, update, route);
					}
					return readDraft(doc);
				});
			},
			identity: { ...device.identity },
			pending() {
				return store
					.all<State>("docs")
					.filter((state) => active(state.scope))
					.flatMap((state) =>
						state.outbox.filter(
							(packet) => packet.expires > Date.now() && permitted(packet.mode),
						),
					);
			},
			proposeClaim(document: string) {
				return change(document, (state) => {
					requireReplica(self !== state.scope.owner);
					state.proposal ??= claim(device, state.scope);
					return { proposal: state.proposal, status: "tentative" as const };
				});
			},
			read(document: string) {
				return readDraft(engine.load(load(document).snapshot));
			},
			receive(input: unknown, authenticatedVia?: string) {
				const packet = asEnvelope(input);
				requireReplica(
					permitted(packet.mode) &&
						(packet.mode === "direct"
							? packet.via === null && authenticatedVia === undefined
							: !!authenticatedVia && packet.via === authenticatedVia),
				);
				return change(packet.document, (state) => {
					verifyInbound(state.scope, packet, self);
					const same = (other: Envelope | Receipt) =>
						other.operation === packet.operation &&
						other.sender === packet.sender;
					const prior = state.receipts.find(same);
					if (prior) {
						requireReplica(prior.digest === digest(JSON.stringify(packet)));
						return prior;
					}
					const parked = state.parked.find(same);
					if (parked)
						requireReplica(JSON.stringify(parked) === JSON.stringify(packet));
					const receipt = apply(state, packet);
					if (!receipt) {
						if (!parked) state.parked.push(packet);
						return acknowledge(device, packet, "pending");
					}
					if (parked)
						state.parked = state.parked.filter((other) => !same(other));
					replay(state);
					return receipt;
				});
			},
			reviewEpoch(document: string, epoch: number) {
				const prior = store.get<State>("quarantine", `${document}/${epoch}`);
				requireReplica(prior);
				return {
					draft: readDraft(engine.load(prior.snapshot)),
					outgoing: prior.outbox.length,
					parked: prior.parked.length,
					proposal: prior.proposal,
				};
			},
			rotateStorageKey: store.rotateStorageKey,
			settle(input: unknown, volunteer?: ReplicaIdentity) {
				const receipt = asReceipt(input);
				return change(receipt.document, (state) => {
					const packet = state.outbox.find(
						(other) => other.operation === receipt.operation,
					);
					requireReplica(packet && packet.sender === self);
					if (receipt.kind === "held") {
						requireReplica(
							options.custody === true &&
								volunteer &&
								packet.mode === "custody" &&
								packet.via === volunteer.id,
						);
						checkDevice(volunteer);
						checkReceipt(packet, receipt, volunteer);
					} else
						checkReceipt(
							packet,
							receipt,
							member(state.scope, packet.recipient),
						);
					if (receipt.kind === "applied")
						state.outbox = state.outbox.filter((other) => other !== packet);
					return receipt.kind;
				});
			},
			status(document: string) {
				const state = load(document);
				return {
					concurrent: state.concurrent,
					epoch: state.scope.epoch,
					parked: state.parked.length,
					pending: state.outbox.length,
					reviewRequired: state.reviewRequired,
					winner: state.winner?.sender,
				};
			},
			subscribe(input: Scope) {
				return store.transaction(() => {
					const scope = parseReplica(subscription, input);
					requireReplica(
						active(scope) && scope.expires <= Date.now() + 24 * 3600_000,
					);
					for (const peer of scope.members) checkDevice(peer);
					const members = new Set(scope.members.map((peer) => peer.id));
					requireReplica(members.size === scope.members.length);
					member(scope, scope.owner);
					member(scope, self);
					requireReplica(!store.get("retired", scope.document));
					const prior = store.get<State>("docs", scope.document);
					if (prior) {
						if (JSON.stringify(prior.scope) === JSON.stringify(scope)) return;
						// A new audience needs a new, explicitly seeded document. Never replay private history into it.
						requireReplica(
							scope.epoch > prior.scope.epoch &&
								scope.owner === prior.scope.owner,
						);
						for (const peer of scope.members) member(prior.scope, peer.id);
						if (prior.outbox.length || prior.parked.length || prior.proposal) {
							store.put(
								"quarantine",
								`${scope.document}/${prior.scope.epoch}`,
								prior,
							);
						}
					}
					store.put("docs", scope.document, {
						concurrent: prior?.concurrent ?? false,
						outbox: [],
						parked: [],
						receipts: [],
						reviewRequired: !!(
							prior?.reviewRequired ||
							prior?.outbox.length ||
							prior?.parked.length
						),
						scope,
						snapshot: prior?.snapshot ?? "",
						winner:
							prior?.winner && members.has(prior.winner.sender)
								? prior.winner
								: undefined,
					} satisfies State);
				});
			},
			syncNow(
				document: string,
				recipient: string,
				from?: string,
				route?: ReplicaRoute,
			) {
				return change(document, (state) =>
					queue(
						state,
						recipient,
						engine.update(engine.load(state.snapshot), from),
						route,
					),
				);
			},
			unsubscribe(document: string) {
				store.transaction(() => {
					const prior = store.get<State>("docs", document);
					requireReplica(prior);
					store.put("retired", document, true);
					store.erase("docs", document);
					for (const saved of store.all<State>("quarantine")) {
						if (saved.scope.document === document)
							store.erase("quarantine", `${document}/${saved.scope.epoch}`);
					}
				});
			},
			version(document: string) {
				return version(engine.load(load(document).snapshot));
			},
			...volunteer(store, device, options),
			close: store.close,
		};
	} catch (error) {
		store.close();
		throw error;
	}
}
