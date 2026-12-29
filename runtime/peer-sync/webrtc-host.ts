import "reflect-metadata";
import { createLibp2p } from "libp2p";
import { directOptions, frame, protocol, receive } from "./webrtc.ts";
import { verifiedWebRTCBinding } from "./webrtc-native.ts";
import { pinnedAddress, privateIPv4 } from "./webrtc-policy.ts";

declare const UMPIRE_WEBRTC_BUNDLED: boolean;

export async function listenWebRTC(
	ip: string,
	port: number,
	reply: (json: string, peerId: string) => Promise<string>,
) {
	if (!privateIPv4(ip) || !Number.isInteger(port) || port < 0 || port > 65535)
		throw Error("Select a private interface and UDP port");
	if (typeof UMPIRE_WEBRTC_BUNDLED === "undefined" || !UMPIRE_WEBRTC_BUNDLED)
		throw Error("Use the bundled WebRTC helper");
	verifiedWebRTCBinding();
	const { webRTCDirect } = await import("@libp2p/webrtc");
	const peer = await createLibp2p({
		addresses: { listen: [`/ip4/${ip}/udp/${port}/webrtc-direct`] },
		connectionGater: {
			denyDialMultiaddr: () => true,
			denyDialPeer: () => true,
		},
		connectionManager: {
			inboundUpgradeTimeout: 10000,
			maxConnections: 4,
			maxIncomingPendingConnections: 4,
		},
		transports: [webRTCDirect(directOptions)],
	});
	try {
		let pending = 0;
		await peer.handle(
			protocol,
			async (stream, connection) => {
				if (pending >= 4) {
					stream.abort(Error("WebRTC capacity reached"));
					return;
				}
				pending++;
				try {
					const signal = AbortSignal.timeout(12000);
					const data = await receive(stream, signal);
					const result = await reply(data, connection.remotePeer.toString());
					signal.throwIfAborted();
					stream.send(frame(result));
					await stream.close({ signal });
				} catch {
					stream.abort(Error("WebRTC request failed"));
				} finally {
					pending--;
				}
			},
			{ maxInboundStreams: 1 },
		);
		const address = peer.getMultiaddrs()[0]?.toString();
		if (
			!address?.startsWith(`/ip4/${ip}/udp/`) ||
			pinnedAddress(address) !== peer.peerId.toString()
		)
			throw Error("No matching WebRTC interface");
		return {
			address,
			stop: async () => {
				await peer.stop();
			},
		};
	} catch (error) {
		await peer.stop();
		throw error;
	}
}
