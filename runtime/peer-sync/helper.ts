import { randomUUID } from "node:crypto";
import { createInterface } from "node:readline";
import { listenWebRTC } from "./webrtc-host.ts";
import { loadWebRTC } from "./webrtc-native.ts";

const [binding, bind, port] = process.argv.slice(2);
const pending = new Map<string, (reply: string) => void>();
loadWebRTC(binding);
const transport = await listenWebRTC(bind, Number(port), async (raw) => {
	if (Buffer.byteLength(raw) > 8192 || pending.size >= 4) throw Error("Busy");
	const id = randomUUID();
	return new Promise<string>((resolve, reject) => {
		const timer = setTimeout(() => {
			pending.delete(id);
			reject(Error("Timed out"));
		}, 10000);
		pending.set(id, (result) => {
			clearTimeout(timer);
			pending.delete(id);
			resolve(result);
		});
		process.stdout.write(JSON.stringify({ id, raw }) + "\n");
	});
});
process.stdout.write(JSON.stringify({ address: transport.address }) + "\n");
const lines = createInterface({ input: process.stdin });
try {
	for await (const line of lines) {
		const { id, result } = JSON.parse(line);
		pending.get(id)?.(result);
	}
} finally {
	await transport.stop();
}
