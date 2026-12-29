import type { Duplex } from "node:stream";
import type { openReplica } from "./replica.ts";
import { asEnvelope, asReceipt, requireReplica } from "./replica-envelope.ts";

type Peer = Awaited<ReturnType<typeof openReplica>>;
const maxUpdate = 192 * 1024;
const maxReceipt = 2048;
function encode(packet: object, limit: number) {
	const data = Buffer.from(JSON.stringify(packet));
	requireReplica(data.length <= limit);
	const length = Buffer.alloc(4);
	length.writeUInt32BE(data.length);
	return Buffer.concat([length, data]);
}
async function read(stream: Duplex, limit: number): Promise<unknown> {
	const data = Buffer.alloc(limit + 4);
	let size = 0;
	for await (const chunk of stream.iterator({ destroyOnReturn: false })) {
		requireReplica(
			Buffer.isBuffer(chunk) && size + chunk.length <= data.length,
		);
		chunk.copy(data, size);
		size += chunk.length;
		if (size < 4) continue;
		const expected = data.readUInt32BE();
		requireReplica(expected > 0 && expected <= limit && size <= expected + 4);
		if (size === expected + 4)
			return JSON.parse(data.toString("utf8", 4, size));
	}
	throw new Error("Replica stream closed before the frame arrived.");
}

// The host pins the authenticated remote and approves one disposable stream. No addresses cross this API.
async function once<T>(stream: Duplex, run: () => Promise<T>) {
	const timeout = setTimeout(
		() => stream.destroy(new Error("Replica exchange timed out.")),
		5000,
	);
	try {
		return await Promise.race([
			new Promise<never>((_, reject) => stream.once("error", reject)),
			run(),
		]);
	} finally {
		clearTimeout(timeout);
		stream.destroy();
	}
}

export function sendReplicaUpdate(
	peer: Peer,
	stream: Duplex,
	recipient: string,
	operation: string,
) {
	return once(stream, async () => {
		const packet = peer
			.pending()
			.find(
				(item) =>
					item.operation === operation &&
					item.recipient === recipient &&
					item.mode === "direct",
			);
		requireReplica(packet);
		stream.write(encode(packet, maxUpdate));
		const receipt = asReceipt(await read(stream, maxReceipt));
		requireReplica(receipt.operation === packet.operation);
		return peer.settle(receipt);
	});
}

export function acceptReplicaUpdate(
	peer: Peer,
	stream: Duplex,
	scope: { document: string; epoch: number; sender: string; via?: string },
) {
	return once(stream, async () => {
		const packet = asEnvelope(await read(stream, maxUpdate));
		requireReplica(
			packet.document === scope.document &&
				packet.sender === scope.sender &&
				packet.epoch === scope.epoch,
		);
		const receipt = peer.receive(packet, scope.via);
		const data = encode(receipt, maxReceipt);
		await new Promise<void>((resolve, reject) =>
			stream.write(data, (error) => (error ? reject(error) : resolve())),
		);
		return receipt.kind;
	});
}
