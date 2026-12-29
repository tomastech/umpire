import { spawn } from "node:child_process";
import { once } from "node:events";
import { realpath } from "node:fs/promises";
import { isAbsolute, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { startBrowserDashboard } from "@umpire/dashboard-server";
import { TrackingError } from "../tracking-database.ts";
import { dashboardVerification } from "../web-guide-dashboard.ts";
import { localFeedback } from "./author.ts";
import { serveReviews } from "./host.ts";
import { discoverWebRTC } from "./webrtc-discovery.ts";
import { previewWebRTC, provisionWebRTC } from "./webrtc-native.ts";
import { privateIPv4 } from "./webrtc-policy.ts";

const help = `Umpire Sync · experimental review sharing
umpire sync runtime [--mirror HTTPS_URL] [--cache ABS] [--archive ABS] [--download]
umpire sync serve --root ABS --allow-guest --local
umpire sync inbox --root ABS --task UUID --guide SHA256
umpire sync revoke --root ABS --task UUID --guide SHA256 --review UUID
umpire sync serve --root ABS --allow-guest --bind PRIVATE_IPV4 --hostname TRUSTED_HOST --cert ABS --key ABS [--port N] [--https-fallback] [--https-only] [--download] [--relay-config ABS]
umpire sync volunteer --config ABS [--download | --archive ABS]
umpire sync discover --bind PRIVATE_IPV4 [--advertise]
umpire sync peer identity|pair|edit|show|listen|send|confirm|unpair --state ABS --storage-key ABS [--document ID]
  pair --trust SHA256 --owner DEVICE_ID --epoch N --expires UNIX_MS
  listen|send --bind PRIVATE_IPV4 --peer PRIVATE_IPV4 --port N --allow-peer
  send [--snapshot] · confirm --version VERSION
umpire sync self-test --peers 2|10|100

The local demo stays on loopback. Private hosting requires a trusted certificate.
Guests holding a link may read the preview and submit one unverified response.
Review the runtime plan before authorising a download. Use --archive for offline provisioning.
Stop with Ctrl+C. Discovery is independent and never authorises a peer.`;
const str = { type: "string" } as const;
const flag = { type: "boolean" } as const;
function port(text: string | undefined) {
	if (!text) return 0;
	if (!/^\d{1,5}$/.test(text) || Number(text) > 65535)
		throw new TrackingError("Choose a valid port.");
	return Number(text);
}
export async function syncCommand(args: string[]) {
	const [command, ...rest] = args;
	if (!command || command === "--help") {
		console.log(help);
		return;
	}
	if (command === "inbox" || command === "revoke") {
		const { values } = parseArgs({
			args: rest,
			options: {
				guide: str,
				root: str,
				task: str,
				...(command === "revoke" ? { review: str } : {}),
			},
		});
		if (!values.root || (command === "revoke" && !values.review))
			throw new TrackingError(help);
		console.log(
			JSON.stringify(
				await localFeedback(
					values.root,
					{ guide: values.guide, task: values.task },
					typeof values.review === "string" ? values.review : undefined,
				),
			),
		);
		return;
	}
	if (process.env.UMPIRE_SYNC_DISABLED === "1" && command !== "self-test")
		throw new TrackingError("Sharing is disabled.");
	const replicaEntry = import.meta.url.endsWith(".ts")
		? "./paired.ts"
		: "./sync-replica.js";
	if (command === "peer") {
		const { pairedCommand } = await import(
			new URL(replicaEntry, import.meta.url).href
		);
		console.log(JSON.stringify(await pairedCommand(rest)));
		return;
	}
	const { values: v } = parseArgs({
		args: rest,
		options: {
			advertise: flag,
			"allow-guest": flag,
			archive: str,
			bind: str,
			cache: str,
			cert: str,
			config: str,
			download: flag,
			hostname: str,
			"https-fallback": flag,
			"https-only": flag,
			key: str,
			local: flag,
			mirror: str,
			peers: str,
			port: str,
			"relay-config": str,
			root: str,
		},
	});
	if (command === "self-test") {
		const { replicaSelfCheck } = await import(
			new URL(replicaEntry, import.meta.url).href
		);
		console.log(JSON.stringify(await replicaSelfCheck(Number(v.peers ?? 2))));
		return;
	}
	if (command === "discover" && v.bind) {
		const hints = await discoverWebRTC({
			advertise: v.advertise,
			enabled: true,
			ip: v.bind,
			onHint: ({ ip, expires }) =>
				console.log(JSON.stringify({ expires, ip, trust: "unverified" })),
		});
		for (const signal of ["SIGINT", "SIGTERM"] as const)
			process.once(signal, hints.stop);
		return;
	}
	const opts = {
		archive: v.archive,
		cache: v.cache,
		download: v.download,
		enabled: true,
		mirror: v.mirror,
	};
	if (v.archive && v.download)
		throw new TrackingError("Choose an archive or a download.");
	if (command === "runtime") {
		console.log(JSON.stringify(previewWebRTC(opts), null, 2));
		if (v.archive || v.download) {
			await provisionWebRTC(opts);
			console.log("Verified WebRTC runtime installed.");
		}
		return;
	}
	const runtime = fileURLToPath(
		new URL(
			import.meta.url.endsWith(".ts") ? "../../dist/plugin/runtime/" : "./",
			import.meta.url,
		),
	);
	if (command === "volunteer" && v.config && isAbsolute(v.config)) {
		const binding = await provisionWebRTC(opts);
		const child = spawn(
			process.execPath,
			[
				"--no-env-file",
				"--no-install",
				join(runtime, "sync-webrtc-forward-volunteer.js"),
				binding,
				v.config,
			],
			{ cwd: runtime, env: {}, stdio: ["pipe", "inherit", "inherit"] },
		);
		const stop = () => child.stdin.end();
		process.once("SIGINT", stop);
		process.once("SIGTERM", stop);
		try {
			const [code] = await once(child, "exit");
			if (code !== 0) throw new TrackingError("Volunteer unavailable.");
		} finally {
			process.off("SIGINT", stop);
			process.off("SIGTERM", stop);
		}
		return;
	}
	if (
		command !== "serve" ||
		!v.root ||
		!isAbsolute(v.root) ||
		!v["allow-guest"] ||
		(v["relay-config"] && (v.local || v["https-only"])) ||
		(v["https-only"] && (v["https-fallback"] || v.download || v.archive))
	)
		throw new TrackingError(help);
	const root = await realpath(v.root);
	const bind = v.local ? "127.0.0.1" : v.bind;
	if (
		!bind ||
		(v.local
			? v.bind || v.hostname || v.key || v.cert || v.download || v.archive
			: !privateIPv4(bind) ||
				!v.cert ||
				!isAbsolute(v.cert) ||
				!v.key ||
				!isAbsolute(v.key))
	)
		throw new TrackingError(help);
	const httpOnly = v.local || v["https-only"];
	const binding = httpOnly
		? undefined
		: await provisionWebRTC(opts).catch(() => {
				throw new TrackingError(
					"WebRTC unavailable. Preview sync runtime, supply --archive or explicitly enable --download. Use --https-only for approved HTTPS reviews.",
				);
			});
	const service = await serveReviews({
		bind,
		binding,
		cert: v.cert,
		fallback: Boolean(httpOnly || v["https-fallback"]),
		hostname: v.hostname,
		key: v.key,
		port: port(v.port),
		relayConfig: v["relay-config"],
		root,
		runtime,
	});
	const verification = { ...dashboardVerification(), review: service.review };
	try {
		const dashboard = await startBrowserDashboard({
			port: 0,
			project: root,
			runtimeDirectory: runtime,
			verification,
		});
		console.log("Umpire dashboard: " + dashboard.url);
		console.log("Guest viewer: " + service.origin);
		let closing = false;
		for (const signal of ["SIGINT", "SIGTERM"] as const)
			process.once(signal, () => {
				if (closing) return;
				closing = true;
				verification.close();
				void Promise.allSettled([dashboard.close(), service.close()]);
			});
	} catch (error) {
		await service.close();
		throw error;
	}
}
