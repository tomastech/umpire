import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import {
	chmod,
	mkdtemp,
	readFile,
	realpath,
	rm,
	symlink,
	writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { frame, requestWebRTC } from "../peer-sync/webrtc.ts";
import {
	discoverWebRTC,
	discoveryAnnouncement,
	discoveryHint,
} from "../peer-sync/webrtc-discovery.ts";
import { listenWebRTC } from "../peer-sync/webrtc-host.ts";
import {
	loadWebRTC,
	previewWebRTC,
	provisionWebRTC,
	verifiedWebRTCBinding,
	webRTCTarget,
} from "../peer-sync/webrtc-native.ts";
import { pinnedAddress, privateIPv4 } from "../peer-sync/webrtc-policy.ts";

test("WebRTC pins eight wrapper targets and rejects ambiguous libc", () => {
	for (const arch of ["arm64", "x64"]) {
		assert.equal(webRTCTarget("darwin", arch), `darwin-${arch}`);
		assert.equal(webRTCTarget("win32", arch), `win32-${arch}-msvc`);
		assert.equal(
			webRTCTarget("linux", arch, "/lib/ld-linux-x86-64.so.2\n"),
			`linux-${arch}-gnu`,
		);
		assert.equal(
			webRTCTarget("linux", arch, "/lib/ld-musl-aarch64.so.1\n"),
			`linux-${arch}-musl`,
		);
	}
	for (const maps of ["", "/lib/ld-musl-aarch64.so.1\n/lib/libc.so.6\n"])
		assert.throws(() => webRTCTarget("linux", "x64", maps), /libc/);
	assert.throws(() => webRTCTarget("darwin", "unknown"), /Unsupported/);
});

test("WebRTC refuses local-only installation, unapproved listeners and discovery", async () => {
	await assert.rejects(
		provisionWebRTC({ download: true, enabled: false }),
		/disabled/,
	);
	assert.throws(verifiedWebRTCBinding, /verification/);
	await assert.rejects(
		listenWebRTC("127.0.0.1", 0, async (data) => data),
		/private/,
	);
	await assert.rejects(
		discoverWebRTC({
			enabled: false,
			ip: "10.1.1.1",
			onHint: () => assert.fail(),
		}),
		/approved/,
	);
	const announcement = discoveryAnnouncement();
	assert.match(discoveryHint(announcement) ?? "", /^v1-[0-9a-f]{32}$/);
	assert.notEqual(
		discoveryHint(announcement),
		discoveryHint(discoveryAnnouncement()),
	);
	assert.equal(discoveryHint(announcement.subarray(0, 15)), undefined);
	assert.equal(discoveryHint(Buffer.alloc(1024)), undefined);
});

test("WebRTC permits only a single pinned private route and bounded JSON", async () => {
	const address =
		"/ip4/192.168.10.11/udp/5555/webrtc-direct/certhash/uEi" +
		"A".repeat(44) +
		"/p2p/12D3KooW" +
		"B".repeat(44);
	assert.equal(pinnedAddress(address), `12D3KooW${"B".repeat(44)}`);
	for (const ip of ["10.0.0.1", "172.16.0.1", "172.31.0.1", "192.168.1.10"])
		assert.ok(privateIPv4(ip));
	for (const ip of [
		"0.0.0.0",
		"127.0.0.1",
		"169.254.169.254",
		"10.001.1.1",
		"172.32.0.1",
		"192.168.999.10",
		"192.0.2.1",
		"localhost",
	]) {
		await assert.rejects(
			requestWebRTC(address.replace("192.168.10.11", ip), "{}"),
			/pinned/,
		);
	}
	for (const invalid of [
		`${address}/tcp/42`,
		address.replace("5555", "65536"),
		address.split("/p2p/")[0],
		address.replace("uEi", "bad"),
	])
		assert.throws(() => pinnedAddress(invalid), /pinned/);
	assert.throws(() => frame("invalid"));
	assert.throws(() => frame(JSON.stringify("€".repeat(22000))), /Oversized/);
	assert.equal(frame(JSON.stringify("a".repeat(65533))).length, 65535);
});

async function temporaryCache() {
	return realpath(await mkdtemp(join(tmpdir(), "umpire-webrtc-")));
}
test("WebRTC offline policy never falls through to a registry and rejects cache substitution", {
	skip: process.platform === "win32",
}, async () => {
	const cache = await temporaryCache();
	try {
		const options = { cache, enabled: true };
		const { bytes, url, destination } = previewWebRTC({
			...options,
			mirror: "https://mirror.invalid/preseed",
		});
		assert.match(
			url,
			/^https:\/\/mirror.invalid\/preseed\/[^/]+-0\.33\.7\.tgz$/,
		);
		assert.throws(
			() => previewWebRTC({ ...options, mirror: "http://mirror.invalid" }),
			/HTTPS/,
		);
		await assert.rejects(provisionWebRTC(options), /offline/);
		const archive = join(cache, "invalid.tgz");
		await writeFile(archive, Buffer.alloc(bytes));
		await assert.rejects(
			provisionWebRTC({ ...options, archive, download: true }),
			/integrity/,
		);
		await symlink(archive, destination);
		await assert.rejects(provisionWebRTC(options));
		assert.throws(() => loadWebRTC(destination));
		assert.throws(verifiedWebRTCBinding);
	} finally {
		await rm(cache, { force: true, recursive: true });
	}
});

test("WebRTC enforces mirror policy, bounded downloads and interrupted transfer cleanup", {
	skip: process.platform === "win32",
}, async () => {
	const cache = await temporaryCache();
	try {
		const source = fileURLToPath(
			new URL("../peer-sync/webrtc-native.ts", import.meta.url),
		);
		const script = `import assert from "node:assert/strict";
 import {previewWebRTC,provisionWebRTC} from ${JSON.stringify(source)};
 const options={cache:process.cwd(),download:true,enabled:true,mirror:"https://mirror.invalid/preseed"};
 const {bytes,url}=previewWebRTC(options);
 let calls=0;
 globalThis.fetch=async (target,init)=>{
 assert.equal(target,url);
 assert.equal(init.redirect,"error");
 assert.equal(init.credentials,"omit");
 assert.ok(init.signal);
 calls++;
 return new Response(new Uint8Array(calls===1 ? 1 : bytes+1));
 };
 await assert.rejects(provisionWebRTC({...options,enabled:false}),/disabled/);
 await assert.rejects(provisionWebRTC({...options,download:false}),/offline/);
 assert.equal(calls,0);
 await assert.rejects(provisionWebRTC(options),/Incomplete/);
 await assert.rejects(provisionWebRTC(options),/too large/);
 assert.equal(calls,2);
 `;
		const result = spawnSync(
			process.execPath,
			["--no-env-file", "-e", script],
			{
				cwd: cache,
				encoding: "utf8",
				env: { PATH: process.env.PATH },
				timeout: 5000,
			},
		);
		assert.equal(result.status, 0, result.stderr);
	} finally {
		await rm(cache, { force: true, recursive: true });
	}
});

const archive = process.env.UMPIRE_WEBRTC_TEST_ARCHIVE;
test("WebRTC provisions once from an offline release, checks warm cache and rejects tampering", {
	skip: !archive,
}, async () => {
	const cache = await temporaryCache();
	try {
		const options = { archive, cache, enabled: true };
		const [path, second] = await Promise.all([
			provisionWebRTC(options),
			provisionWebRTC(options),
		]);
		assert.equal(path, second);
		assert.equal(await provisionWebRTC({ cache, enabled: true }), path);
		const data = await readFile(path);
		data[0] ^= 1;
		await chmod(path, 0o600);
		await writeFile(path, data);
		await chmod(path, 0o400);
		await assert.rejects(provisionWebRTC(options), /integrity/);
		assert.throws(() => loadWebRTC(path), /integrity/);
	} finally {
		await rm(cache, { force: true, recursive: true });
	}
});

declare const Bun: {
	build(options: object): Promise<{ outputs: { path: string }[] }>;
};
test("Bundled WebRTC helper returns a fragmented loopback review to clean browsers", {
	skip: !archive,
	timeout: 30000,
}, async () => {
	const cache = await temporaryCache();
	const { build } = await import("esbuild");
	const { chromium, webkit } = await import("@playwright/test");
	const { webRTCBinding } = await import(
		new URL("../../scripts/webrtc-build.mjs", import.meta.url).href
	);
	const src = (file: string) =>
		fileURLToPath(new URL(`../peer-sync/${file}.ts`, import.meta.url));
	const define = { UMPIRE_WEBRTC_FIXTURE: "true" };
	try {
		const path = await provisionWebRTC({ archive, cache, enabled: true });
		const entry = join(cache, "fixture.ts");
		await writeFile(
			entry,
			`import {loadWebRTC} from ${JSON.stringify(src("webrtc-native"))};
 import {listenWebRTC} from ${JSON.stringify(src("webrtc-host"))};
 loadWebRTC(process.argv[2]);
 const host=await listenWebRTC("127.0.0.1",0,async (json,id)=>JSON.stringify({data:JSON.parse(json),id}));
 console.log(host.address);
 for await(const _ of Bun.stdin.stream()) break;
 await host.stop();`,
		);
		const { outputs } = await Bun.build({
			define,
			entrypoints: [entry],
			outdir: cache,
			plugins: [webRTCBinding()],
			target: "bun",
		});
		assert.doesNotMatch(
			await readFile(outputs[0].path, "utf8"),
			/candidateLocalPaths|Attempted to require/,
		);
		const script = await build({
			bundle: true,
			define,
			entryPoints: [src("webrtc")],
			format: "iife",
			globalName: "UmpireDirect",
			platform: "browser",
			write: false,
		});
		const child = spawn(
			process.execPath,
			["--no-env-file", outputs[0].path, path],
			{
				cwd: cache,
				env: { PATH: process.env.PATH },
				stdio: ["pipe", "pipe", "inherit"],
				timeout: 25000,
			},
		);
		const exit = once(child, "exit");
		try {
			const address = (
				await createInterface({ input: child.stdout })
					[Symbol.asyncIterator]()
					.next()
			).value;
			assert.ok(address);
			assert.match(address, /^\/ip4\/127\.0\.0\.1\/udp\//);
			for (const driver of [chromium, webkit]) {
				const browser = await driver.launch({ timeout: 8000 });
				try {
					const page = await browser.newPage();
					await page.route("**/*", (route) =>
						route.request().url() === "http://127.0.0.1/guest"
							? route.fulfill({
									body: "<title>Synthetic</title>",
									contentType: "text/html",
								})
							: route.abort(),
					);
					await page.goto("http://127.0.0.1/guest");
					await page.addScriptTag({ content: script.outputFiles[0].text });
					const got: unknown = await page.evaluate(async (address: string) => {
						const direct = (
							window as unknown as {
								UmpireDirect: { requestWebRTC: typeof requestWebRTC };
							}
						).UmpireDirect;
						const exchange = async (message: string) =>
							JSON.parse(
								await direct.requestWebRTC(address, JSON.stringify(message)),
							);
						const first = await exchange("sample");
						const second = await exchange("X".repeat(59000));
						return [first.data, first.id === second.id, second.data.length];
					}, address);
					assert.deepEqual(got, ["sample", true, 59000]);
					if (driver === chromium) {
						const wrongPeer =
							address.slice(0, -1) + (address.endsWith("1") ? "2" : "1");
						await assert.rejects(
							page.evaluate(async (addr: string) => {
								const direct = (
									window as unknown as {
										UmpireDirect: { requestWebRTC: typeof requestWebRTC };
									}
								).UmpireDirect;
								return direct.requestWebRTC(addr, "{}");
							}, wrongPeer),
						);
					}
				} finally {
					await browser.close();
				}
			}
		} finally {
			child.stdin.end("stop\n");
			await exit;
		}
	} finally {
		await rm(cache, { force: true, recursive: true });
	}
});
