import { privateConfig } from "./private-config.ts";
import { listenForwarding } from "./webrtc-forward-host.ts";
import { listenWebRTC } from "./webrtc-host.ts";
import { loadWebRTC } from "./webrtc-native.ts";

function configuration(path: string) {
	const { enabled, ip, port, webRTCPort, token, tls } = privateConfig(path) as {
		enabled: boolean;
		ip: string;
		port: number;
		webRTCPort: number;
		token: string;
		tls: { cert: string; key: string };
	};
	if (
		enabled !== true ||
		typeof tls?.cert !== "string" ||
		typeof tls.key !== "string"
	)
		throw Error("Forwarding disabled");
	return {
		enabled,
		ip,
		port,
		tls: { cert: Buffer.from(tls.cert), key: Buffer.from(tls.key) },
		token,
		webRTCPort,
	};
}

export async function startVolunteer(binding: string, config: string) {
	const options = configuration(config);
	loadWebRTC(binding);
	const owner = listenForwarding(options);
	try {
		const guest = await listenWebRTC(
			options.ip,
			options.webRTCPort,
			owner.forward,
		);
		return {
			address: guest.address,
			endpoint: owner.endpoint,
			async stop() {
				await owner.stop();
				await guest.stop();
			},
		};
	} catch (error) {
		await owner.stop();
		throw error;
	}
}

if (import.meta.main) {
	try {
		const volunteer = await startVolunteer(process.argv[2], process.argv[3]);
		process.stdout.write(
			`${JSON.stringify({ address: volunteer.address, endpoint: volunteer.endpoint })}\n`,
		);
		let closing = false;
		async function close() {
			if (closing) return;
			closing = true;
			process.stdin.pause();
			await volunteer.stop();
		}
		process.once("SIGINT", close);
		process.once("SIGTERM", close);
		process.stdin.once("end", close);
		process.stdin.resume();
	} catch {
		process.stderr.write(
			"Unable to start private review forwarding. Check the configuration and verified runtime.\n",
		);
		process.exitCode = 1;
	}
}
