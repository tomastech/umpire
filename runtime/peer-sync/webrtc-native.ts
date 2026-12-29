import { createHash, randomUUID } from "node:crypto";
import {
	closeSync,
	constants,
	fstatSync,
	linkSync,
	lstatSync,
	mkdirSync,
	openSync,
	readFileSync,
	readSync,
	realpathSync,
	unlinkSync,
	writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { dirname, isAbsolute, join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { gunzipSync } from "node:zlib";
import type nodeDataChannel from "node-datachannel";
import type { IceUdpMuxRequest } from "node-datachannel";
import { privateIPv4 } from "./webrtc-policy.ts";

const version = "0.33.7";
const filename = "node_datachannel.node";

// @node-datachannel release archives checked against bun.lock. Sizes and SHA-256 for tgz, then add-on.
const pins = {
	"darwin-arm64": [
		3624334,
		"36bfd31ee246c6de11874d8695fca3b9a7fde8d81e2bdff1c0a693dc9a205e0c",
		8675992,
		"b90522e3211f9d8152a906a0a86638d26c5b7ea6d29d03760ac3532dc081d42c",
	],
	"darwin-x64": [
		3424651,
		"fcab36130eaea80a38c0200ed5f59f9637b51d1ac9fe121b5963c33200a9344f",
		9589624,
		"d755503846c945fd17a4408199b456a2e568ac78acf51e86ac3b3d352e528e6a",
	],
	"linux-arm64-gnu": [
		4913512,
		"9708ff402c7f255d92e8f1062113089d075f8fce3685afcfe114ac29003eadfa",
		12284616,
		"efe91fae1c49d91983da38767ffdfa6d86036db450c6ddbb1063d4f3f82b7f49",
	],
	"linux-arm64-musl": [
		6417530,
		"f81466fa68d2df594507d9b66aefc15f77d5be85bc3f624d00a934bd9b388f68",
		16904856,
		"d7a645d6a409421384f2e570f6cf78dc4b44a84b67ea12ee9253841f3f3c0246",
	],
	"linux-x64-gnu": [
		4642344,
		"43fd4f4835900e372999636a2493aadfd131fcf6e9caf60619410605ae02dafe",
		12915912,
		"2b7c325bd57d1f3315c8633ccd4ffb675d67adc9587ce767620c94c2020487c4",
	],
	"linux-x64-musl": [
		6187883,
		"c19dffa4a7b56f28a6a7c3f7692bb9a9e480882cf26147320f68e0915bf66305",
		17373632,
		"d6dcc20b0b33af736827f6059a53cb24d3a56aa9afdf6a67fafaa700d9faec1a",
	],
	"win32-arm64-msvc": [
		3259439,
		"a2e0490a745c86784d65a1482341dafbd7b8b40b2075d7cc476fa937516911bd",
		6868992,
		"cbcb3a1f20cbbe3f4ca7240976d21a3e03486c4e16c5c50aad861e46492a2c4a",
	],
	"win32-x64-msvc": [
		3069188,
		"cd2fcd39789c914c661aa4b160ed26b2ea47ffd50b8a05ae46dd484f7cc465e9",
		7453184,
		"0e42570b87cd1d657f619640b179c96268683b6b0f213b1ccffb91f5e7bf1f63",
	],
} as const;

export interface WebRTCOptions {
	enabled: boolean;
	cache?: string;
	archive?: string;
	mirror?: string;
	download?: boolean;
}

export function webRTCTarget(platform: string, arch: string, maps = "") {
	let suffix = "";
	if (platform === "linux") {
		const glibc = /\/(?:ld-linux[^/\s]*|libc\.so\.6)\s/m.test(maps);
		const musl = /\/(?:ld-musl-|libc\.musl-)[^/\s]+\.so\.1\s/m.test(maps);
		if (glibc === musl) throw Error("Unknown WebRTC libc");
		suffix = musl ? "-musl" : "-gnu";
	} else if (platform === "win32") suffix = "-msvc";
	const target = `${platform}-${arch}${suffix}`;
	if (!Object.hasOwn(pins, target)) throw Error("Unsupported WebRTC target");
	return target as keyof typeof pins;
}

function localTarget() {
	if (!(Number(process.versions.napi) >= 8))
		throw Error("WebRTC requires Node-API 8");
	return webRTCTarget(
		process.platform,
		process.arch,
		process.platform === "linux" ? readFileSync("/proc/self/maps", "utf8") : "",
	);
}

export function previewWebRTC(options: WebRTCOptions) {
	const target = localTarget();
	const cache = options.cache ?? join(homedir(), ".umpire", "runtime");
	if (
		!isAbsolute(cache) ||
		(options.archive !== undefined && !isAbsolute(options.archive))
	)
		throw Error("WebRTC requires absolute paths");
	const destination = join(cache, `webrtc-${version}`, target, filename);
	const asset = `${target}-${version}.tgz`;
	const base =
		options.mirror ??
		`https://registry.npmjs.org/@node-datachannel/${target}/-`;
	const source = new URL(base);
	if (
		source.protocol !== "https:" ||
		source.username ||
		source.password ||
		source.search ||
		source.hash
	)
		throw Error("Expected an HTTPS WebRTC package source");
	source.pathname = `${source.pathname.replace(/\/$/, "")}/${asset}`;
	return {
		bytes: pins[target][0],
		destination,
		target,
		url: source.href,
		version,
	};
}

function verify(data: Buffer, bytes: number, digest: string) {
	if (
		data.length !== bytes ||
		createHash("sha256").update(data).digest("hex") !== digest
	)
		throw Error("WebRTC integrity check failed");
}

function privateDirectory(path: string) {
	const stat = lstatSync(path);
	if (
		!stat.isDirectory() ||
		path !== realpathSync(path) ||
		stat.uid !== process.getuid?.() ||
		(stat.mode & 0o077) !== 0
	)
		throw Error("WebRTC requires a private cache");
}

function readExact(fd: number, bytes: number) {
	const result = Buffer.alloc(bytes);
	let offset = 0;
	while (offset < bytes) {
		const count = readSync(fd, result, offset, bytes - offset, null);
		if (!count) throw Error("Incomplete WebRTC file");
		offset += count;
	}
	if (fstatSync(fd).size !== bytes) throw Error("WebRTC file changed");
	return result;
}

function readPackage(path: string, bytes: number) {
	const stat = lstatSync(path);
	if (!stat.isFile() || stat.size !== bytes)
		throw Error("Invalid WebRTC archive");
	const fd = openSync(
		path,
		constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK,
	);
	try {
		const opened = fstatSync(fd);
		if (!opened.isFile() || opened.size !== bytes || opened.ino !== stat.ino)
			throw Error("WebRTC archive changed");
		return readExact(fd, bytes);
	} finally {
		closeSync(fd);
	}
}

async function download(url: string, bytes: number) {
	const response = await fetch(url, {
		credentials: "omit",
		redirect: "error",
		signal: AbortSignal.timeout(30000),
	});
	if (response.status !== 200 || !response.body)
		throw Error("WebRTC package unavailable");
	const data = Buffer.alloc(bytes);
	let offset = 0;
	const reader = response.body.getReader();
	try {
		while (true) {
			const { done, value } = await reader.read();
			if (done) break;
			if (offset + value.length > bytes)
				throw Error("WebRTC archive too large");
			data.set(value, offset);
			offset += value.length;
		}
	} finally {
		await reader.cancel();
	}
	if (offset !== bytes) throw Error("Incomplete WebRTC archive");
	return data;
}

function unpack(archive: Buffer, target: keyof typeof pins) {
	const [bytes, digest, size, binaryHash] = pins[target];
	verify(archive, bytes, digest);
	// The pinned archives contain a one-block package.json followed by the regular add-on.
	const tar = gunzipSync(archive, { maxOutputLength: size + 4096 });
	if (
		tar.toString("ascii", 1024, 1054) !== `package/${filename}\0` ||
		tar[1024 + 156] !== 48 ||
		Number.parseInt(tar.toString("ascii", 1024 + 124, 1024 + 135), 8) !== size
	)
		throw Error("Unexpected WebRTC archive layout");
	const binary = tar.subarray(1536, 1536 + size);
	verify(binary, size, binaryHash);
	return binary;
}

function verifyBinary(path: string, load = false) {
	const target = localTarget();
	const [, , size, digest] = pins[target];
	const directory = dirname(path);
	if (
		!isAbsolute(path) ||
		path !==
			join(dirname(dirname(directory)), `webrtc-${version}`, target, filename)
	)
		throw Error("Unexpected WebRTC add-on path");
	privateDirectory(directory);
	const fd = openSync(
		path,
		constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK,
	);
	try {
		const stat = fstatSync(fd);
		if (
			!stat.isFile() ||
			stat.size !== size ||
			stat.uid !== process.getuid?.() ||
			(stat.mode & 0o277) !== 0 ||
			stat.nlink !== 1
		)
			throw Error("Invalid WebRTC cache entry");
		verify(readExact(fd, size), size, digest);
		if (load) {
			// Load through the verified descriptor so replacing the cache path cannot redirect the loader.
			const mod = { exports: {} as typeof nodeDataChannel };
			process.dlopen(
				mod,
				(process.platform === "linux" ? "/proc/self/fd/" : "/dev/fd/") + fd,
			);
			return mod.exports;
		}
	} finally {
		closeSync(fd);
	}
}

export async function provisionWebRTC(options: WebRTCOptions) {
	if (options.enabled !== true) throw Error("WebRTC sharing is disabled");
	const { bytes, destination, target, url } = previewWebRTC(options);
	if (process.platform === "win32")
		throw Error("WebRTC requires Windows cache ACL verification");
	const directory = dirname(destination);
	for (const path of [
		dirname(dirname(directory)),
		dirname(directory),
		directory,
	]) {
		mkdirSync(path, { mode: 0o700, recursive: true });
		privateDirectory(path);
	}
	const lock = `${destination}.lock`;
	const deadline = Date.now() + 32000;
	while (true) {
		try {
			closeSync(openSync(lock, "wx", 0o600));
			break;
		} catch (error) {
			if (
				(error as NodeJS.ErrnoException).code !== "EEXIST" ||
				Date.now() > deadline
			)
				throw Error(
					"WebRTC cache is locked. Check for an interrupted installation.",
				);
			await sleep(100);
		}
	}
	try {
		if (lstatSync(destination, { throwIfNoEntry: false })) {
			verifyBinary(destination);
			return destination;
		}
		if (options.archive === undefined && options.download !== true)
			throw Error(
				"WebRTC is offline. Supply a pinned archive or explicitly allow download.",
			);
		const archive =
			options.archive !== undefined
				? readPackage(options.archive, bytes)
				: await download(url, bytes);
		const binary = unpack(archive, target);
		const stage = `${destination}.${randomUUID()}`;
		const fd = openSync(stage, "wx", 0o400);
		try {
			try {
				writeFileSync(fd, binary);
			} finally {
				closeSync(fd);
			}
			linkSync(stage, destination);
		} finally {
			unlinkSync(stage);
		}
		verifyBinary(destination);
		return destination;
	} finally {
		unlinkSync(lock);
	}
}

let binding: typeof nodeDataChannel | undefined;
export function loadWebRTC(path: string) {
	if (binding) throw Error("WebRTC already loaded");
	const native = verifyBinary(path, true);
	if (
		native?.getLibraryVersion() !== "0.24.6" ||
		typeof native.PeerConnection !== "function" ||
		typeof native.IceUdpMuxListener !== "function"
	)
		throw Error("Incompatible WebRTC add-on");
	// The upstream listener accepts both direct versions. Reject v1 before creating any native peer.
	class DirectListener extends native.IceUdpMuxListener {
		override onUnhandledStunRequest(
			callback: (request: IceUdpMuxRequest) => void,
		) {
			let next = 0;
			let remaining = 0;
			super.onUnhandledStunRequest((request) => {
				if (
					!request.localUfrag?.startsWith("libp2p+webrtc+v2/") ||
					!privateIPv4(request.host)
				)
					return;
				const now = Date.now();
				if (now >= next) {
					next = now + 1000;
					remaining = 16;
				}
				if (remaining-- > 0) callback(request);
			});
		}
	}
	binding = { ...native, IceUdpMuxListener: DirectListener };
}

export function verifiedWebRTCBinding() {
	if (!binding) throw Error("WebRTC has not passed verification");
	return binding;
}
