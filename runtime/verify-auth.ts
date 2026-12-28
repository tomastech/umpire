import { realpath, stat } from "node:fs/promises";
import { resolve, sep } from "node:path";
import { parseArgs } from "node:util";
import { preview, type WebGuide } from "@umpire/contracts/web-guide";
import { z } from "zod";
import { readBoundedText } from "./project-profile.ts";
import { fingerprint } from "./store.ts";
import { TrackingError } from "./tracking-store.ts";
import { login, useSession } from "./verify-login.ts";

type Key = { service: string; name: string };
export type Vault = {
	get(key: Key): Promise<string | null>;
	set(item: Key & { value: string; persist: "local" }): Promise<void>;
	delete(key: Key): Promise<boolean>;
};
declare const Bun: { secrets: Vault };

const path = z
	.string()
	.max(256)
	.regex(/^\/(?!\/)[^\s?#\\]*$/);
const selector = z
	.string()
	.min(1)
	.max(128)
	.regex(/^[^\p{C}]+$/u)
	.refine((value) => !value.includes(">>"));
const flowSchema = z.strictObject({
	entry: path,
	landing: path,
	next: selector.optional(),
	open: selector.optional(),
	passwordField: selector,
	post: z.array(path).min(1).max(2),
	ready: selector,
	submit: selector,
	userField: selector,
});
const field = z
	.string()
	.max(512)
	.regex(/^[^\p{Cc}]*$/u);
const account = z.strictObject({
	flow: flowSchema,
	password: field.min(1),
	username: field.regex(/\S/),
});
export type Account = z.infer<typeof account>;

export const authUsage = `umpire verify auth setup --root DIR --profile dev/ROLE --origin ORIGIN [--flow FILE]
umpire verify auth check --root DIR --profile dev/ROLE --origin ORIGIN [--script FILE.mjs]
umpire verify auth open --external --root DIR --profile dev/ROLE --origin ORIGIN
umpire verify auth forget --root DIR --profile dev/ROLE --origin ORIGIN`;

function key(root: string, origin: string, profile: string) {
	if (
		!preview.shape.origin.safeParse(origin).success ||
		!/^(dev|pilot)\/[a-zA-Z0-9][a-zA-Z0-9_.-]{0,63}$/.test(profile)
	)
		throw new TrackingError(
			"Use dev/ROLE or pilot/ROLE with an exact HTTPS or loopback origin. Production requires human-in-the-loop login and a separate decision for each change.",
		);
	return {
		name: fingerprint({ origin, profile, root }),
		service: "tech.tomas.umpire.verify",
	};
}

async function ask(question: string, hidden = false): Promise<string> {
	const input = process.stdin;
	if (!input.isTTY || !process.stderr.isTTY)
		throw new TrackingError(
			"Run setup yourself in a private interactive terminal.",
		);
	const raw = input.isRaw;
	input.setRawMode(true);
	try {
		process.stderr.write(`${question} `);
		return await new Promise<string>((resolve, reject) => {
			let answer = "";
			function finish(cancel: boolean) {
				input.off("data", read);
				input.off("end", stop);
				input.off("error", stop);
				input.pause();
				if (cancel)
					reject(new TrackingError("Setup cancelled. No account saved."));
				else resolve(answer);
			}
			function stop() {
				finish(true);
			}
			function read(chunk: Buffer) {
				for (const c of chunk.toString()) {
					if (c === "\r" || c === "\n") return finish(false);
					if (c === "\x7f" || c === "\b") {
						if (answer && !hidden) process.stderr.write("\b \b");
						answer = [...answer].slice(0, -1).join("");
					} else {
						if (/\p{Cc}/u.test(c) || answer.length >= 512) return stop();
						answer += c;
						if (!hidden) process.stderr.write(c);
					}
				}
			}
			input.once("end", stop);
			input.once("error", stop);
			input.on("data", read);
			input.resume();
		});
	} finally {
		input.setRawMode(!!raw);
		process.stderr.write("\n");
	}
}

async function setup(file: string | undefined, prompt: typeof ask) {
	async function steps() {
		const entry = await prompt("Start path, e.g. /login");
		const open =
			(await prompt("CSS selector to open login (Enter to skip)")) || undefined;
		const userField = await prompt("Username or email input selector");
		const next =
			(await prompt("Next button selector (Enter for one form)")) || undefined;
		const passwordField = await prompt("Password input selector");
		const submit = await prompt("Sign-in button selector");
		const post = (
			await prompt("Allowed login POST paths, separated by a space")
		)
			.trim()
			.split(/\s+/);
		const landing = await prompt("Signed-in path, e.g. /app");
		const ready = await prompt("Selector visible only for this signed-in role");
		return {
			entry,
			landing,
			next,
			open,
			passwordField,
			post,
			ready,
			submit,
			userField,
		};
	}
	const input = file
		? JSON.parse(await readBoundedText(file, 4096))
		: await steps();
	const flow = flowSchema.safeParse(input);
	if (!flow.success)
		throw new TrackingError(
			"Check the login steps and paths. No account saved.",
		);
	if (
		(await prompt(
			"Review the login steps " +
				JSON.stringify(flow.data) +
				"\nType save to store or replace this disposable test account. Never use a production account.",
		)) !== "save"
	)
		throw new TrackingError("Setup cancelled. No account saved.");
	const username = await prompt("Test username or email (hidden)", true);
	const credentials = account.safeParse({
		flow: flow.data,
		password: await prompt("Test password (hidden)", true),
		username,
	});
	if (!credentials.success)
		throw new TrackingError("Enter both test credentials. No account saved.");
	return JSON.stringify(credentials.data);
}

export async function authenticate(
	root: string,
	origin: string,
	profile: string,
	vault: Vault = Bun.secrets,
) {
	const id = key(root, origin, profile);
	if (
		process.env.DEBUG ||
		process.env.PWDEBUG ||
		process.env.UMPIRE_E2E_ATTEMPTS
	)
		throw new TrackingError(
			"Disable browser debug logs and recording before sign-in.",
		);
	let credentials: Account;
	try {
		credentials = account.parse(JSON.parse((await vault.get(id)) ?? "null"));
	} catch {
		throw new TrackingError(
			"Login unavailable. Unlock the system vault or run umpire verify auth setup for this project, origin and profile.",
		);
	}
	return login(root, origin, profile, credentials);
}

export async function guideLogin(
	guide: WebGuide,
	root: string,
	profile: string,
	vault: Vault = Bun.secrets,
) {
	if (
		!guide.authentication ||
		profile !== `${guide.authentication}/${guide.role}`
	)
		throw new TrackingError(
			"Select the guide’s exact test environment and role.",
		);
	return authenticate(root, guide.preview.origin, profile, vault);
}

export async function authCommand(
	[operation, ...args]: string[],
	vault: Vault = Bun.secrets,
	prompt = ask,
) {
	if (!operation || operation === "--help") {
		console.log(authUsage);
		return;
	}
	const file = { type: "string" } as const;
	const { values } = parseArgs({
		args,
		options: {
			external: { type: "boolean" },
			flow: file,
			origin: file,
			profile: file,
			root: file,
			script: file,
		},
	});
	const { origin, profile, flow, script } = values;
	if (
		!values.root ||
		(values.external && operation !== "open") ||
		!origin ||
		!profile ||
		(flow !== undefined && operation !== "setup") ||
		(script !== undefined && operation !== "check")
	)
		throw new TrackingError(authUsage);
	const root = await realpath(values.root);
	const id = key(root, origin, profile);
	if (operation === "open" && !values.external)
		throw new TrackingError(
			"Use verify review with a signed-in guide in the integrated browser. For separate Chromium debugging, add --external.",
		);
	if (operation === "setup" || operation === "forget") {
		let value: string | undefined;
		if (operation === "setup") {
			process.stderr.write(
				`Test login for ${JSON.stringify({ origin, profile, root })}\n`,
			);
			value = await setup(flow, prompt);
		}
		try {
			if (value) await vault.set({ ...id, persist: "local", value });
			else await vault.delete(id);
		} catch {
			throw new TrackingError(
				"Could not update the system vault. Check access before retrying.",
			);
		}
		console.log(
			value
				? "Test login saved. Run umpire verify auth check."
				: "Test login removed.",
		);
		return;
	}
	if (operation !== "check" && operation !== "open")
		throw new TrackingError(authUsage);
	const path = script ? await realpath(resolve(root, script)) : undefined;
	if (
		script !== undefined &&
		(!path?.startsWith(root + sep) ||
			!path.endsWith(".mjs") ||
			!(await stat(path)).isFile())
	)
		throw new TrackingError("Select a reviewed .mjs check inside the project.");
	const session = await authenticate(root, origin, profile, vault);
	await useSession(root, origin, session, operation === "open", path);
	console.log("Authenticated test check passed.");
}
