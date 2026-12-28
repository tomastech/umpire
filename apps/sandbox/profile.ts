import { randomUUID } from "node:crypto";
import { join } from "node:path";
import { authCommand, type Vault } from "@umpire/runtime/verify-auth";
import type { website } from "./site.ts";
import type { Role } from "./views.ts";

declare const Bun: { secrets: Vault };

export async function withProfile<T>(
	site: ReturnType<typeof website>,
	role: Role,
	keychain: boolean,
	run: (profile: string, args: string[], vault: Vault) => Promise<T>,
) {
	const service = `tech.tomas.umpire.sandbox.${randomUUID()}`;
	const entries = new Map<string, string>();
	const vault: Vault = {
		async delete({ name }) {
			const removed = keychain
				? await Bun.secrets.delete({ name, service })
				: entries.delete(name);
			if (!removed || (await this.get({ name, service })) !== null)
				throw new Error("Sandbox profile cleanup failed.");
			return removed;
		},
		async get({ name }) {
			return keychain
				? Bun.secrets.get({ name, service })
				: (entries.get(name) ?? null);
		},
		async set(item) {
			if (keychain) await Bun.secrets.set({ ...item, service });
			else entries.set(item.name, item.value);
		},
	};
	const profile = `pilot/${role}`;
	const root = import.meta.dirname;
	const args = ["--root", root, "--profile", profile, "--origin", site.origin];
	const answers = ["save", site.account.user, site.account.pass];
	console.log(
		keychain
			? "Using a temporary Apple Keychain item."
			: "Using an in-memory sandbox profile.",
	);
	await authCommand(
		["setup", ...args, "--flow", join(root, `${role.toLowerCase()}.json`)],
		vault,
		async (_question, hidden) => {
			const expectsSecret = answers.length < 3;
			if (!answers.length || !!hidden !== expectsSecret)
				throw new Error("Unexpected sandbox setup prompt.");
			return answers.shift() ?? "";
		},
	);
	try {
		return await run(profile, args, vault);
	} finally {
		await authCommand(["forget", ...args], vault);
	}
}
