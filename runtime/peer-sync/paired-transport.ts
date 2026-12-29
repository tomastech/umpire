import { X509Certificate } from "node:crypto";
import { networkInterfaces } from "node:os";
import { connect, createServer, type TLSSocket } from "node:tls";
import type { openReplica } from "./replica.ts";
import { requireReplica } from "./replica-envelope.ts";
import { acceptReplicaUpdate, sendReplicaUpdate } from "./replica-stream.ts";
import { privateIPv4 } from "./webrtc-policy.ts";

type Peer = Awaited<ReturnType<typeof openReplica>>;
type Endpoint = {
	bind: string;
	remote: string;
	port: number;
	cert: string;
	key: Buffer;
	trusted: string;
	document: string;
	epoch: number;
	device: string;
	expires: number;
};

function options(endpoint: Endpoint) {
	const { bind, remote, cert, key, trusted } = endpoint;
	requireReplica(
		(bind === "127.0.0.1" && remote === "127.0.0.1") ||
			(privateIPv4(bind) && privateIPv4(remote)),
		"Select two private IPv4 addresses or two loopback addresses.",
	);
	requireReplica(
		new X509Certificate(cert).checkIP(bind) &&
			new X509Certificate(trusted).checkIP(remote),
		"Certificate does not cover the chosen private address.",
	);
	requireReplica(
		Object.values(networkInterfaces()).some((entries) =>
			entries?.some((item) => item.address === bind),
		),
		"The selected interface is unavailable.",
	);
	requireReplica(endpoint.expires > Date.now());
	return {
		ca: trusted,
		cert,
		key,
		minVersion: "TLSv1.3" as const,
		rejectUnauthorized: true,
	};
}

function verify(socket: TLSSocket, endpoint: Endpoint) {
	const remote = socket.getPeerCertificate();
	requireReplica(
		socket.authorized &&
			socket.getProtocol() === "TLSv1.3" &&
			socket.remoteAddress === endpoint.remote &&
			socket.localAddress === endpoint.bind &&
			remote?.raw?.equals(new X509Certificate(endpoint.trusted).raw) &&
			endpoint.expires > Date.now(),
		"Private peer authentication failed.",
	);
}

export async function sendPaired(
	peer: Peer,
	endpoint: Endpoint,
	snapshot = false,
) {
	const packet = peer
		.pending()
		.find(
			(item) =>
				item.document === endpoint.document &&
				item.epoch === endpoint.epoch &&
				item.mode === "direct" &&
				item.recipient === endpoint.device,
		);
	requireReplica(snapshot || packet, "No pending update for this peer.");
	const config = {
		...options(endpoint),
		host: endpoint.remote,
		localAddress: endpoint.bind,
		port: endpoint.port,
	};
	const socket = connect(config);
	const timer = setTimeout(
		() => socket.destroy(Error("Peer handshake timed out.")),
		5000,
	);
	try {
		await new Promise<void>((resolve, reject) => {
			socket.once("error", reject);
			socket.once("secureConnect", resolve);
		});
		clearTimeout(timer);
		verify(socket, endpoint);
		const outgoing = snapshot
			? peer.syncNow(endpoint.document, endpoint.device)
			: packet;
		requireReplica(outgoing);
		return await sendReplicaUpdate(
			peer,
			socket,
			endpoint.device,
			outgoing.operation,
		);
	} finally {
		clearTimeout(timer);
		socket.destroy();
	}
}

export function listenPaired(
	peer: Peer,
	endpoint: Endpoint,
	ready: (port: number) => void,
) {
	const tls = options(endpoint);
	return new Promise<string>((resolve, reject) => {
		const server = createServer({
			...tls,
			handshakeTimeout: 5000,
			requestCert: true,
		});
		server.maxConnections = 1;
		const timer = setTimeout(
			() => fail(Error("Peer listener expired.")),
			Math.min(30000, endpoint.expires - Date.now()),
		);
		function fail(error: Error) {
			clearTimeout(timer);
			server.close();
			reject(error);
		}
		server.once("error", fail);
		server.once("tlsClientError", fail);
		server.once("secureConnection", (socket) => {
			clearTimeout(timer);
			server.close();
			try {
				verify(socket, endpoint);
				acceptReplicaUpdate(peer, socket, {
					document: endpoint.document,
					epoch: endpoint.epoch,
					sender: endpoint.device,
				}).then(resolve, reject);
			} catch (error) {
				socket.destroy();
				reject(error);
			}
		});
		server.listen(endpoint.port, endpoint.bind, () => {
			const address = server.address();
			if (
				!address ||
				typeof address === "string" ||
				address.address !== endpoint.bind
			)
				return fail(Error("Unable to bind selected interface."));
			ready(address.port);
		});
	});
}
