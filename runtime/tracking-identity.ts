import { userInfo } from "node:os";
import { planningSchema } from "@umpire/contracts/tracking-plan";
import { ProcessFailure, runProcess } from "./process.ts";
import { sessionReference, TrackingError } from "./tracking-store.ts";

export async function committerIdentity(root: string) {
	try {
		const identity = await runProcess("git", ["var", "GIT_COMMITTER_IDENT"], {
			cwd: root,
			localGitOnly: true,
			maxBytes: 4096,
			timeoutMs: 5000,
		});
		const match = identity.match(/^(.*?) <([^<>]+)> \d+ [+-]\d{4}$/);
		const name = planningSchema.shape.owner.unwrap().safeParse(match?.[1]);
		if (name.success && match?.[2]) return { email: match[2], name: name.data };
	} catch (error) {
		if (!(error instanceof ProcessFailure)) throw error;
	}
}

export async function humanCreator(
	root: string,
	git: boolean,
): Promise<{ name: string; email?: string }> {
	const identity = await committerIdentity(root);
	if (identity) return identity;
	if (git)
		throw new TrackingError(
			"Configure the human operator's Git identity before creating a task or pull request.",
		);
	return {
		name: planningSchema.shape.owner.unwrap().parse(userInfo().username),
	};
}

export function localSession(explicit?: string) {
	const env = process.env;
	const reference =
		explicit ??
		(env.CODEX_THREAD_ID
			? `codex:${env.CODEX_THREAD_ID}`
			: env.CLAUDE_CODE_SESSION_ID
				? `claude:${env.CLAUDE_CODE_SESSION_ID}`
				: undefined);
	return reference ? [sessionReference.parse(reference)] : undefined;
}
