import {
	createCipheriv,
	createDecipheriv,
	createHash,
	createPublicKey,
	generateKeyPairSync,
	privateDecrypt,
	publicEncrypt,
	randomBytes,
	randomUUID,
	sign,
	verify,
} from "node:crypto";
import { z } from "zod";

export function requireReplica(
	condition: unknown,
	reason = "Replica permission denied.",
): asserts condition {
	if (!condition) throw new Error(reason);
}

export function parseReplica<T>(schema: z.ZodType<T>, value: unknown): T {
	const result = schema.safeParse(value);
	requireReplica(result.success, "Invalid replica message.");
	return result.data;
}

export const identifier = z.string().regex(/^[A-Za-z0-9_-]{1,96}$/);
const fingerprint = z.string().regex(/^[a-f0-9]{64}$/);
export const identitySchema = z.strictObject({
	encryption: z.string().max(512),
	id: fingerprint,
	signing: z.string().max(128),
});
export type ReplicaIdentity = z.infer<typeof identitySchema>;
const signature = z.string().regex(/^[A-Za-z0-9_-]{86}$/);
const binding = {
	document: identifier,
	epoch: z.int().positive(),
	expires: z.int().positive(),
	operation: z.uuid(),
	recipient: fingerprint,
	sender: fingerprint,
	version: z.literal(1),
};
export type ReplicaRoute = { via: string; mode: "live" | "custody" };
const envelopeSchema = z.strictObject({
	mode: z.enum(["direct", "live", "custody"]),
	via: fingerprint.nullable(),
	...binding,
	ciphertext: z.string().max(180000),
	kind: z.literal("update"),
	signature,
	wrapped: z.string().length(342),
});
const receiptSchema = z.strictObject({
	...binding,
	digest: fingerprint,
	issuer: fingerprint,
	kind: z.enum(["applied", "pending", "held"]),
	signature,
});
const claimSchema = z.strictObject({
	...binding,
	kind: z.literal("claim"),
	signature,
});
export type Envelope = z.infer<typeof envelopeSchema>;
export type Receipt = z.infer<typeof receiptSchema>;
export type Claim = z.infer<typeof claimSchema>;

export function digest(data: string) {
	return createHash("sha256").update(data).digest("hex");
}

export function deviceKeys() {
	const signing = generateKeyPairSync("ed25519");
	const encryption = generateKeyPairSync("rsa", { modulusLength: 2048 });
	const publicKeys = {
		encryption: encryption.publicKey
			.export({ format: "der", type: "spki" })
			.toString("base64url"),
		signing: signing.publicKey
			.export({ format: "der", type: "spki" })
			.toString("base64url"),
	};
	return {
		encryption: encryption.privateKey
			.export({ format: "pem", type: "pkcs8" })
			.toString(),
		identity: { id: digest(JSON.stringify(publicKeys)), ...publicKeys },
		signing: signing.privateKey
			.export({ format: "pem", type: "pkcs8" })
			.toString(),
	};
}
type Device = ReturnType<typeof deviceKeys>;

function publicKey(value: string) {
	return createPublicKey({
		format: "der",
		key: Buffer.from(value, "base64url"),
		type: "spki",
	});
}
export function checkDevice({ id, signing, encryption }: ReplicaIdentity) {
	const rsa = publicKey(encryption);
	requireReplica(
		id === digest(JSON.stringify({ encryption, signing })) &&
			publicKey(signing).asymmetricKeyType === "ed25519" &&
			rsa.asymmetricKeyType === "rsa" &&
			rsa.asymmetricKeyDetails?.modulusLength === 2048,
	);
}

export function encrypt(key: Uint8Array, context: string, value: string) {
	const nonce = randomBytes(12);
	const cipher = createCipheriv("aes-256-gcm", key, nonce);
	cipher.setAAD(Buffer.from(context));
	return Buffer.concat([
		nonce,
		cipher.update(value, "utf8"),
		cipher.final(),
		cipher.getAuthTag(),
	]).toString("base64url");
}
export function decrypt(key: Uint8Array, context: string, value: string) {
	const bytes = Buffer.from(value, "base64url");
	const decipher = createDecipheriv("aes-256-gcm", key, bytes.subarray(0, 12));
	decipher.setAAD(Buffer.from(context));
	decipher.setAuthTag(bytes.subarray(-16));
	return Buffer.concat([
		decipher.update(bytes.subarray(12, -16)),
		decipher.final(),
	]).toString();
}

// Signed records and AEAD headers are flat. Wire key order is not significant.
function encode(record: object) {
	return JSON.stringify(record, Object.keys(record).sort());
}

function signed<T extends object>(device: Device, body: T) {
	return {
		...body,
		signature: sign(null, Buffer.from(encode(body)), device.signing).toString(
			"base64url",
		),
	};
}
export function authenticate(
	member: ReplicaIdentity,
	packet: Envelope | Receipt | Claim,
) {
	const { signature, ...body } = packet;
	requireReplica(
		member.id === ("issuer" in body ? body.issuer : body.sender) &&
			verify(
				null,
				Buffer.from(encode(body)),
				publicKey(member.signing),
				Buffer.from(signature, "base64url"),
			),
	);
}

export type Scope = {
	document: string;
	epoch: number;
	expires: number;
	owner: string;
	members: ReplicaIdentity[];
};
function address(device: Device, scope: Scope, recipient: string) {
	return {
		document: scope.document,
		epoch: scope.epoch,
		expires: scope.expires,
		operation: randomUUID(),
		recipient,
		sender: device.identity.id,
		version: 1 as const,
	};
}

export function sealUpdate(
	device: Device,
	scope: Scope,
	recipient: ReplicaIdentity,
	update: string,
	route?: ReplicaRoute,
) {
	const header = {
		...address(device, scope, recipient.id),
		kind: "update" as const,
		mode: route?.mode ?? "direct",
		via: route?.via ?? null,
	};
	// Each unicast has a new content key. No shared group secret survives a membership change.
	const key = randomBytes(32);
	const wrapped = publicEncrypt(
		{ key: publicKey(recipient.encryption), oaepHash: "sha256" },
		key,
	).toString("base64url");
	const ciphertext = encrypt(key, encode(header), update);
	return parseReplica(
		envelopeSchema,
		signed(device, { ...header, ciphertext, wrapped }),
	);
}

export function openUpdate(device: Device, packet: Envelope): unknown {
	const { signature, wrapped, ciphertext, ...header } = packet;
	const key = privateDecrypt(
		{ key: device.encryption, oaepHash: "sha256" },
		Buffer.from(wrapped, "base64url"),
	);
	return JSON.parse(decrypt(key, encode(header), ciphertext));
}

export function acknowledge(
	device: Device,
	packet: Envelope,
	kind: Receipt["kind"],
): Receipt {
	const { version, document, epoch, sender, recipient, operation, expires } =
		packet;
	return signed(device, {
		digest: digest(JSON.stringify(packet)),
		document,
		epoch,
		expires,
		issuer: device.identity.id,
		kind,
		operation,
		recipient,
		sender,
		version,
	});
}

export function checkReceipt(
	packet: Envelope,
	receipt: Receipt,
	issuer: ReplicaIdentity,
) {
	authenticate(issuer, receipt);
	requireReplica(
		receipt.digest === digest(JSON.stringify(packet)) &&
			receipt.operation === packet.operation &&
			receipt.document === packet.document &&
			receipt.epoch === packet.epoch &&
			receipt.expires === packet.expires &&
			receipt.sender === packet.sender &&
			receipt.recipient === packet.recipient &&
			(receipt.kind === "held" || receipt.issuer === packet.recipient),
	);
}

export function claim(device: Device, scope: Scope): Claim {
	return signed(device, {
		...address(device, scope, scope.owner),
		kind: "claim",
	});
}
export const asEnvelope = (input: unknown) =>
	parseReplica(envelopeSchema, input);
export const asReceipt = (input: unknown) => parseReplica(receiptSchema, input);
export const asClaim = (input: unknown) => parseReplica(claimSchema, input);
