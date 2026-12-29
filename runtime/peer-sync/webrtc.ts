import { generateKeyPair } from "@libp2p/crypto/keys";
import type { Stream } from "@libp2p/interface";
import { multiaddr } from "@multiformats/multiaddr";
import { createLibp2p } from "libp2p";
import { pinnedAddress } from "./webrtc-policy.ts";

export const protocol = "/umpire/sync/review/1.0.0";
export const directOptions = {
	dialerVersion: 2 as const,
	maxEarlyStreams: 2,
	rtcConfiguration: { iceServers: [] },
};
const limit = 64 * 1024;
export function frame(json: string) {
	if (typeof json !== "string" || json.length >= limit)
		throw Error("Oversized WebRTC frame");
	const data = new TextEncoder().encode(json);
	if (data.length >= limit) throw Error("Oversized WebRTC frame");
	JSON.parse(json);
	return data;
}

export async function receive(stream: Stream, signal: AbortSignal) {
	stream.maxReadBufferLength = limit;
	const abort = () => stream.abort(Error("WebRTC timeout"));
	signal.throwIfAborted();
	signal.addEventListener("abort", abort, { once: true });
	try {
		const buffer = new Uint8Array(limit);
		let total = 0;
		for await (const chunk of stream) {
			if (total + chunk.byteLength >= limit)
				throw Error("Oversized WebRTC frame");
			buffer.set(chunk.subarray(), total);
			total += chunk.byteLength;
		}
		signal.throwIfAborted();
		const json = new TextDecoder("utf-8", { fatal: true }).decode(
			buffer.subarray(0, total),
		);
		JSON.parse(json);
		return json;
	} finally {
		signal.removeEventListener("abort", abort);
	}
}

let key: ReturnType<typeof generateKeyPair> | undefined;
export async function requestWebRTC(
	address: string,
	json: string,
): Promise<string> {
	const expected = pinnedAddress(address);
	const data = frame(json);
	if (typeof window === "undefined") throw Error("A browser is required");
	const { webRTCDirect } = await import("@libp2p/webrtc");
	const target = multiaddr(address);
	const transport = target.decapsulateCode(421);
	key ??= generateKeyPair("Ed25519");
	const peer = await createLibp2p({
		addresses: { listen: [] },
		connectionGater: {
			denyDialMultiaddr: (addr) =>
				!addr.equals(target) && !addr.equals(transport),
			denyDialPeer: (id) => id.toString() !== expected,
			denyInboundConnection: () => true,
			denyOutboundEncryptedConnection: (id) => id.toString() !== expected,
		},
		connectionManager: { maxConnections: 1, maxParallelDials: 1 },
		privateKey: await key,
		transports: [webRTCDirect(directOptions)],
	});
	try {
		const signal = AbortSignal.timeout(12000);
		const connection = await peer.dial(target, { signal });
		if (connection.remotePeer.toString() !== expected)
			throw Error("Unexpected WebRTC peer");
		const stream = await connection.newStream(protocol, { signal });
		stream.send(data);
		await stream.close({ signal });
		return await receive(stream, signal);
	} finally {
		await peer.stop();
	}
}
