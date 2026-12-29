import { randomBytes } from "node:crypto";
import { createSocket } from "node:dgram";
import { once } from "node:events";
import { networkInterfaces } from "node:os";
import { AUTHORITATIVE_ANSWER, decode, encode } from "dns-packet";
import { privateIPv4 } from "./webrtc-policy.ts";

const service = "_umpire-sync._udp.local";
const group = "224.0.0.251";
const ttl = 30;

export function discoveryAnnouncement() {
	return encode({
		answers: [
			{
				data: `v1-${randomBytes(16).toString("hex")}`,
				name: service,
				ttl,
				type: "TXT",
			},
		],
		flags: AUTHORITATIVE_ANSWER,
		type: "response",
	});
}

export function discoveryHint(packet: Buffer) {
	if (
		packet.length < 12 ||
		packet.length > 256 ||
		packet.readUInt32BE(0) !== 0x8400 ||
		packet.readUInt32BE(4) !== 1 ||
		packet.readUInt32BE(8) !== 0
	)
		return;
	try {
		const answer = decode(packet).answers?.[0];
		if (
			answer?.name !== service ||
			answer.type !== "TXT" ||
			answer.ttl !== ttl ||
			!Array.isArray(answer.data) ||
			answer.data.length !== 1
		)
			return;
		const token = answer.data[0].toString();
		if (/^v1-[0-9a-f]{32}$/.test(token)) return token;
	} catch {
		return;
	}
}

interface DiscoveryOptions {
	enabled: boolean;
	ip: string;
	advertise?: boolean;
	onHint: (hint: { ip: string; token: string; expires: number }) => void;
}

export async function discoverWebRTC({
	enabled,
	ip,
	advertise,
	onHint,
}: DiscoveryOptions) {
	if (enabled !== true || !privateIPv4(ip))
		throw Error("Select an approved private discovery interface");
	const nic = Object.values(networkInterfaces())
		.flat()
		.find((item) => item?.address === ip && !item.internal);
	if (!nic) throw Error("Discovery interface unavailable");
	const socket = createSocket({ reuseAddr: true, type: "udp4" });
	let timer: ReturnType<typeof setInterval> | undefined;
	let stopped = false;
	function stop() {
		if (stopped) return;
		stopped = true;
		clearInterval(timer);
		socket.close();
	}
	try {
		const listening = once(socket, "listening");
		socket.bind(5353, group);
		await listening;
		socket.on("error", stop);
		socket.addMembership(group, ip);
		socket.setMulticastInterface(ip);
		socket.setMulticastTTL(1);
		socket.setMulticastLoopback(false);
		const mask = nic.netmask.split(".").map(Number);
		const network = (addr: string) =>
			addr
				.split(".")
				.map((octet, i) => Number(octet) & mask[i])
				.join(".");
		const local = network(ip);
		const seen = new Set<string>();
		socket.on("message", (packet, source) => {
			if (
				source.port !== 5353 ||
				source.address === ip ||
				!privateIPv4(source.address) ||
				seen.has(source.address) ||
				seen.size >= 64 ||
				network(source.address) !== local
			)
				return;
			const token = discoveryHint(packet);
			if (token) {
				seen.add(source.address);
				onHint({ expires: Date.now() + ttl * 1000, ip: source.address, token });
			}
		});
		const announce = () => {
			seen.clear();
			if (advertise === true) socket.send(discoveryAnnouncement(), 5353, group);
		};
		announce();
		timer = setInterval(announce, ttl * 500);
		return { stop };
	} catch (error) {
		stop();
		throw error;
	}
}
