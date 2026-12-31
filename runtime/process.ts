import { spawn } from "node:child_process";

export class ProcessFailure extends Error {
	readonly reason: "exit" | "timeout" | "overflow" | "cancelled" | "spawn";
	constructor(reason: ProcessFailure["reason"]) {
		super(
			`Subprocess ${reason}; diagnostics withheld. Read back any dispatched mutation before retrying.`,
		);
		this.reason = reason;
	}
}

export function processEnvironment(
	overrides?: Readonly<Record<string, string>>,
) {
	const env = { ...process.env, ...overrides };
	for (const key of Object.keys(env)) {
		if (
			key.startsWith("GIT_CONFIG_") ||
			["GIT_DIR", "GIT_WORK_TREE", "GIT_INDEX_FILE", "GH_REPO"].includes(key)
		) {
			delete env[key];
		}
	}
	return env;
}

type ProcessOptions = Readonly<{
	cwd: string;
	env?: Readonly<Record<string, string>>;
	timeoutMs?: number;
	maxBytes?: number;
	signal?: AbortSignal;
	stdin?: string;
	localGitOnly?: boolean;
}>;

export function runProcess(
	executable: string,
	args: readonly string[],
	options: ProcessOptions & { readonly preserveWhitespace?: boolean },
): Promise<string> {
	return runProcessBytes(executable, args, options).then((bytes) => {
		const output = bytes.toString("utf8");
		return options.preserveWhitespace ? output : output.trim();
	});
}

export function runProcessBytes(
	executable: string,
	args: readonly string[],
	options: ProcessOptions,
): Promise<Buffer> {
	const timeoutMs = options.timeoutMs ?? 120000;
	const maxBytes = options.maxBytes ?? 8 * 1024 * 1024;
	if (
		!Number.isFinite(timeoutMs) ||
		timeoutMs < 1 ||
		timeoutMs > 1800000 ||
		!Number.isSafeInteger(maxBytes) ||
		maxBytes < 1 ||
		maxBytes > 16 * 1024 * 1024
	) {
		return Promise.reject(new Error("Invalid process bounds"));
	}
	if (options.signal?.aborted)
		return Promise.reject(new ProcessFailure("cancelled"));
	return new Promise((resolve, reject) => {
		const env = processEnvironment(options.env);
		if (options.localGitOnly) {
			env.GIT_NO_LAZY_FETCH = "1";
			env.GIT_ALLOW_PROTOCOL = "";
			env.GIT_TERMINAL_PROMPT = "0";
		}
		const child = spawn(executable, [...args], {
			cwd: options.cwd,
			detached: process.platform !== "win32",
			env,
			stdio: ["pipe", "pipe", "pipe"],
		});
		const chunks: Buffer[] = [];
		let bytes = 0;
		let failure: ProcessFailure | undefined;
		let killTimer: ReturnType<typeof setTimeout> | undefined;
		const signalGroup = (signal: NodeJS.Signals) => {
			try {
				if (child.pid && process.platform !== "win32")
					process.kill(-child.pid, signal);
				else child.kill(signal);
			} catch {
				/* The process may already have exited. */
			}
		};
		const stop = (reason: ProcessFailure["reason"]) => {
			if (failure) return;
			failure = new ProcessFailure(reason);
			signalGroup("SIGTERM");
			killTimer = setTimeout(() => signalGroup("SIGKILL"), 250);
		};
		const timer = setTimeout(() => stop("timeout"), timeoutMs);
		const cancel = () => stop("cancelled");
		options.signal?.addEventListener("abort", cancel, { once: true });
		const receive = (chunk: Buffer, output: boolean) => {
			bytes += chunk.length;
			if (bytes > maxBytes) stop("overflow");
			if (output && !failure) chunks.push(chunk);
		};
		child.stdout.on("data", (v: Buffer) => receive(v, true));
		child.stderr.on("data", (v: Buffer) => receive(v, false));
		child.stdin.on("error", () => {
			/* Closed input is reported by exit. */
		});
		child.on("error", () => {
			failure ??= new ProcessFailure("spawn");
		});
		child.on("close", (code) => {
			if (failure) signalGroup("SIGKILL");
			clearTimeout(timer);
			if (killTimer) clearTimeout(killTimer);
			options.signal?.removeEventListener("abort", cancel);
			if (failure) reject(failure);
			else if (code !== 0) reject(new ProcessFailure("exit"));
			else resolve(Buffer.concat(chunks));
		});
		child.stdin.end(options.stdin);
		if (options.signal?.aborted) cancel();
	});
}
