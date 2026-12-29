import { X509Certificate } from "node:crypto";
import { constants } from "node:fs";
import { lstat, open, realpath } from "node:fs/promises";
import { dirname, isAbsolute, join, resolve, sep } from "node:path";
import type { Readable } from "node:stream";
import { parseArgs } from "node:util";
import { z } from "zod";
import { listenPaired, sendPaired } from "./paired-transport.ts";
import { openReplica } from "./replica.ts";
import {
	digest,
	identifier,
	identitySchema,
	parseReplica,
	type ReplicaIdentity,
	requireReplica,
} from "./replica-envelope.ts";
import { openReplicaStore } from "./replica-store.ts";

export { replicaSelfCheck } from "./replica.ts";

const addressBook = z.strictObject({
	certificate: z.string().max(16384),
	identity: identitySchema,
	trust: z.string().length(64),
});
type Pair = {
	remote: z.infer<typeof addressBook>;
	epoch: number;
	expires: number;
	localTrust: string;
};

async function outsideCheckout(path: string) {
	for (let dir = path; dir !== dirname(dir); dir = dirname(dir)) {
		const git = await lstat(join(dir, ".git")).catch(
			(error: NodeJS.ErrnoException) => {
				if (error.code !== "ENOENT") throw error;
			},
		);
		requireReplica(
			!git,
			"Keep peer state and storage keys outside Git checkouts.",
		);
	}
}
async function readFile(file: string, requirePrivateMode = true) {
	requireReplica(
		isAbsolute(file) && (await realpath(file)) === file,
		"Select a canonical file path.",
	);
	const handle = await open(
		file,
		constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK,
	);
	try {
		const stat = await handle.stat();
		requireReplica(
			stat.isFile() &&
				stat.nlink === 1 &&
				stat.uid === process.getuid?.() &&
				stat.size <= 16384 &&
				(!requirePrivateMode || (stat.mode & 0o077) === 0),
			"Expected a private owner-only file.",
		);
		return await handle.readFile();
	} finally {
		await handle.close();
	}
}
function publicIdentity(identity: ReplicaIdentity, cert: string) {
	const certificate = new X509Certificate(cert).toString();
	return {
		certificate,
		identity,
		trust: digest(JSON.stringify([identity.id, certificate])),
	};
}

async function input(source: Readable): Promise<unknown> {
	const chunks: Buffer[] = [];
	let size = 0;
	for await (const part of source) {
		const chunk = Buffer.from(part);
		size += chunk.length;
		requireReplica(size <= 128 * 1024, "Peer input too large.");
		chunks.push(chunk);
	}
	try {
		return JSON.parse(Buffer.concat(chunks).toString());
	} catch {
		throw Error("Supply one JSON value on standard input.");
	}
}

const str = { type: "string" } as const;
export async function pairedCommand(
	args: string[],
	source: Readable = process.stdin,
	ready = (port: number) => console.error(JSON.stringify({ listening: port })),
) {
	requireReplica(
		process.env.UMPIRE_SYNC_DISABLED !== "1",
		"Sharing is disabled.",
	);
	const [action, ...rest] = args;
	const network = action === "listen" || action === "send";
	requireReplica(
		network ||
			["identity", "pair", "show", "edit", "confirm", "unpair"].includes(
				action,
			),
		"Select a peer command.",
	);
	const { values: v } = parseArgs({
		args: rest,
		options: {
			"allow-peer": { type: "boolean" },
			bind: str,
			document: str,
			epoch: str,
			expires: str,
			owner: str,
			peer: str,
			port: str,
			snapshot: { type: "boolean" },
			state: str,
			"storage-key": str,
			trust: str,
			version: str,
		},
	});
	requireReplica(
		!v.snapshot || action === "send",
		"Only send accepts --snapshot.",
	);
	const state = v.state;
	const storageKeyPath = v["storage-key"];
	requireReplica(
		state &&
			storageKeyPath &&
			isAbsolute(state) &&
			resolve(state) === state &&
			(await realpath(state)) === state &&
			!storageKeyPath.startsWith(state + sep),
		"Choose a private state directory and a separate storage key file.",
	);
	await outsideCheckout(state);
	await outsideCheckout(dirname(storageKeyPath));
	const directory = await lstat(state);
	requireReplica(
		directory.isDirectory() &&
			directory.uid === process.getuid?.() &&
			!(directory.mode & 0o077),
		"Use an owner-only state directory.",
	);
	if (network)
		requireReplica(
			v["allow-peer"] &&
				v.bind &&
				v.peer &&
				v.port &&
				/^[0-9]{1,5}$/.test(v.port) &&
				Number(v.port) <= 65535 &&
				(action === "listen" || Number(v.port) > 0),
			"Approve one private peer exchange with --allow-peer, --bind, --peer and --port.",
		);
	const database = join(state, "replica.sqlite");
	if (action !== "identity")
		requireReplica(
			(await lstat(database)).isFile(),
			"Create a local peer identity first.",
		);
	const key = await readFile(storageKeyPath);
	const peer = await openReplica({ database, enabled: true, key });
	try {
		if (action === "identity")
			return publicIdentity(
				peer.identity,
				(await readFile(join(state, "cert.pem"), false)).toString(),
			);
		const document = parseReplica(identifier, v.document);
		if (action === "show")
			return {
				draft: peer.read(document),
				status: peer.status(document),
				version: peer.version(document),
			};
		if (action === "edit") {
			const patch = await input(source);
			requireReplica(
				patch && typeof patch === "object" && !Array.isArray(patch),
			);
			peer.edit(document, patch, v.version);
			return peer.status(document);
		}
		if (action === "confirm") {
			requireReplica(v.version);
			peer.confirmDraft(document, v.version);
			return peer.status(document);
		}
		const book = openReplicaStore(database, key);
		try {
			if (action === "unpair") {
				peer.unsubscribe(document);
				book.transaction(() => book.erase("pair", document));
				return { unpaired: true };
			}
			const local = publicIdentity(
				peer.identity,
				(await readFile(join(state, "cert.pem"), false)).toString(),
			);
			const pair = book.get<Pair>("pair", document);
			if (action === "pair") {
				const remote = parseReplica(addressBook, await input(source));
				const candidate = publicIdentity(remote.identity, remote.certificate);
				const epoch = Number(v.epoch);
				const expires = Number(v.expires);
				requireReplica(
					v.trust === remote.trust &&
						candidate.trust === remote.trust &&
						candidate.certificate === remote.certificate &&
						remote.identity.id !== peer.identity.id &&
						remote.certificate !== local.certificate &&
						v.owner &&
						(!pair || epoch > pair.epoch || pair.remote.trust === remote.trust),
					"Check the paired identity, certificate and epoch.",
				);
				peer.subscribe({
					document,
					epoch,
					expires,
					members: [peer.identity, remote.identity],
					owner: v.owner,
				});
				book.transaction(() =>
					book.put("pair", document, {
						epoch,
						expires,
						localTrust: local.trust,
						remote,
					} satisfies Pair),
				);
				return { epoch, expires, paired: remote.identity.id };
			}
			requireReplica(
				pair &&
					pair.localTrust === local.trust &&
					peer.status(document).epoch === pair.epoch &&
					v.bind &&
					v.peer,
				"Pair this device and document first.",
			);
			const endpoint = {
				bind: v.bind,
				cert: local.certificate,
				device: pair.remote.identity.id,
				document,
				epoch: pair.epoch,
				expires: pair.expires,
				key: await readFile(join(state, "key.pem")),
				port: Number(v.port),
				remote: v.peer,
				trusted: pair.remote.certificate,
			};
			try {
				const result =
					action === "listen"
						? await listenPaired(peer, endpoint, ready)
						: await sendPaired(peer, endpoint, v.snapshot);
				return { pending: peer.status(document).pending, result };
			} finally {
				endpoint.key.fill(0);
			}
		} finally {
			book.close();
		}
	} finally {
		peer.close();
		key.fill(0);
	}
}
