import { createHash } from "node:crypto";

export class PublicationError extends Error {}

const blocked = () =>
	new PublicationError(
		"Publication blocked. Remove the detected credential and check whether it needs rotation.",
	);
const sensitiveName =
	/^(?:[\w-]+[_-])?(?:password|passwd|api[_-]?key|client[_-]?secret|access[_-]?token|refresh[_-]?token|auth[_-]?token|secret[_-]?key|token|secret)$/i;
const assignments = new RegExp(
	String.raw`\b${sensitiveName.source.slice(1, -1)}["']?\s*[:=]\s*(?:["']([^"'\r\n]+)["']|([^\s"'{}()[\],;\u0060]+))`,
	"gi",
);
const credentials = [
	/^(?:set-cookie|cookie)\s*:\s*[^;\s=]+=[^\s;]+/im,
	/-----BEGIN (?:[\w-]+ )*PRIVATE KEY-----/,
	/\b(?:gh[pousr]_[\w]{30,}|github_pat_[\w]{40,}|(?:AKIA|ASIA)[A-Z0-9]{16}|sk-(?:proj-|ant-)?[\w-]{20,}|xox[baprs]-[\w-]{10,}|glpat-[\w-]{16,}|AIza[\w-]{35})/,
	/\beyJ[\w-]{8,}\.[\w-]{8,}\.[\w-]{8,}/,
	/\b(?:authorization\s*[:=]\s*["']?(?:basic|bearer)\s+|bearer\s+)[\w.+/=-]{8,}/i,
	/[?&](?:access_token|token|key|api_key|signature|sig|x-amz-signature|x-goog-signature)=[^&\s"'<>]+/i,
	/\b(?!ssh:\/\/git@)[a-z][\w+.-]{0,30}:\/\/[^\s/@]+@/i,
];

const review = [
	/https?:\/\/(?:[^/\s.]+(?:[/:]|$)|[^/\s]+\.atlassian\.net\/(?:browse|wiki)\/)|https?:\/\/github\.com\/[^/\s]+\/[^/\s]+\/(?:issues|pull|blob|discussions)\//i,
	/(?:^|[\\/\s])(?:\.env(?:\.[\w.-]+)?|\.npmrc|id_rsa|id_ed25519|(?!process\.env\.)[\w.-]+\.(?:pem|p12|pfx|key|sqlite3?|db))\b/im,
	/\b(?:private conversation|customer data|internal only|confidential|session transcript)\b/i,
	/(?:\/(?:Users|home|private\/(?:tmp|var)|tmp|var\/folders)\/|[a-z]:[\\/]Users[\\/]|file:\/\/|~\/)/i,
	/\b(?:localhost|127\.0\.0\.1|10\.\d+|192\.168|172\.(?:1[6-9]|2\d|3[01]))(?:[.:/]|$)|\b[\w.-]{1,253}\.(?:internal|local|corp)\b/i,
	/\b(?:session|thread|conversation|run|claim)[ _-]*(?:id|uuid|token)\s*[:=]\s*\S+|\b(?:codex|claude):[\da-f-]{20,}/i,
	/(?<![a-z\d-])agent:[a-z\d]/i,
	/!\[|<img\b|<video\b|<audio\b|attachment:|github\.com\/user-attachments\/|data:\w+\/|(?:^|[\s(/])[\w.-]+\.(?:log|har|trace|zip|tgz|png|jpe?g|webp|gif|mp4|mov|pdf)(?:$|[\s)#?])/im,
	/Traceback \(most recent call last\)|^\s*at .+:\d+:\d+\)?$|^diff --git |^-----BEGIN |^Cookies?:/im,
];

function inspect(text: string) {
	if (credentials.some((pattern) => pattern.test(text))) throw blocked();
	let ambiguous = false;
	const fields = text
		.replaceAll("\x60", '"')
		.replace(
			/^Claim token: (?:"(?:[a-f0-9]{40}|[a-f0-9]{64})"|[a-f0-9]{40}|[a-f0-9]{64})$/gm,
			(line) => line.replace("token", "refid"),
		);
	for (const match of fields.matchAll(assignments)) {
		const [, quoted, plain] = match;
		if (quoted) throw blocked();
		if (
			!plain ||
			/^(?:process\.env\.|z\.|undefined$|null$|string$|await$)/.test(plain)
		)
			continue;
		if (["(", "["].includes(fields[match.index + match[0].length])) {
			ambiguous = true;
			continue;
		}
		if (plain === "$" && fields[match.index + match[0].length] === "{")
			continue;
		if (/^token\b/i.test(match[0]) && /^[a-z]{1,7}$/i.test(plain))
			ambiguous = true;
		else throw blocked();
	}
	return (
		ambiguous ||
		review.some((pattern) => pattern.test(text)) ||
		[
			...text
				.replace(/\bgit@github\.com(?=[:/])/gi, "")
				.matchAll(/[\w.+-]{1,128}@([\w.-]+\.[a-z]{2,})\b/gi),
		].some(
			([, domain]) =>
				!/(?:^|\.)example\.(?:com|org|net|test)$|\.test$|^users\.noreply\.github\.com$/i.test(
					domain,
				),
		)
	);
}

export function requiresPublicationReview(
	value: unknown,
	locations: string[] = [],
	source = "input",
) {
	let hold = false;
	function scan(input: unknown) {
		if (typeof input === "string") {
			const decoded = input
				.replace(/&#(x[\da-f]{1,6}|\d{1,7});/gi, (_, n: string) =>
					String.fromCodePoint(
						Math.min(0x10ffff, Number(n.toLowerCase().replace(/^x/, "0x"))),
					),
				)
				.replace(/&(?:amp;)?lowbar;/g, "_")
				.replace(/&(?:amp;)?colon;/g, ":")
				.replace(/&(?:amp;)?sol;/g, "/")
				.replaceAll("&amp;", "&")
				.replaceAll("\\_", "_")
				.replace(/%([\da-f]{2})/gi, (_, hex: string) =>
					String.fromCharCode(Number.parseInt(hex, 16)),
				);
			if (inspect(input)) hold = true;
			if (decoded !== input && inspect(decoded)) hold = true;
			let line = 1;
			let offset = 0;
			for (const match of decoded.matchAll(
				/(?<![a-z0-9])codex:\/\/threads\/[^\s/?#]+/gi,
			)) {
				hold = true;
				if (locations.length >= 8) break;
				for (; offset < match.index; offset++)
					if (decoded[offset] === "\n") line++;
				locations.push(`${source} line ${line}`);
			}
		} else if (input && typeof input === "object") {
			for (const [key, field] of Object.entries(input)) {
				scan(key);
				if (typeof field === "string" && sensitiveName.test(key) && field)
					throw blocked();
				scan(field);
			}
		}
	}
	scan(value);
	return hold;
}

export function assertPublishable(
	value: unknown,
	reviewed?: string,
	contentNeedsReview = false,
	locations: string[] = [],
	summary = "",
) {
	if (!requiresPublicationReview(value, locations) && !contentNeedsReview)
		return;
	const digest = createHash("sha256")
		.update(JSON.stringify(value))
		.digest("hex");
	if (!reviewed?.split(",").includes(digest))
		throw new PublicationError(
			"Publication held. " +
				summary +
				"Inspect the exact content, links and attachments for this audience. Remove private details. Follow the publication policy for review digest " +
				digest +
				" before retrying with --reviewed. Releases and uncertain disclosures require operator approval." +
				(locations.length
					? ` Codex thread links at ${locations.join(", ")} (up to 8 locations).`
					: ""),
		);
}
