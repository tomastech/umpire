import { randomUUID } from "node:crypto";
import {
	type FileHandle,
	lstat,
	mkdir,
	open,
	readdir,
	rename,
	unlink,
} from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";
import {
	displayReport,
	type Fact,
	type ReadinessReport,
	type ReadinessSource,
	type Role,
	readPublication,
	reportSchema,
	roles,
	selectionSchema,
} from "./readiness-view.ts";

export type Cite = (
	role: Role,
	facts: readonly Fact[],
	signal: AbortSignal,
	fingerprint: string,
) => Promise<{ citations: string[] }>;
type Capture = (signal: AbortSignal) => Promise<ReadinessSource>;
const terminal = new Set<ReadinessReport["state"]>([
	"complete",
	"cancelled",
	"stale",
]);
const missing = (error: unknown) =>
	(error as NodeJS.ErrnoException)?.code === "ENOENT";

export async function observeReadiness(path: string) {
	const report = await readPublication(path);
	const presence = await lstat(`${path}.active`).catch(() => null);
	const age = presence ? Date.now() - presence.mtimeMs : Infinity;
	const connected =
		!!presence?.isFile() &&
		!(presence.mode & 0o077) &&
		age >= 0 &&
		age < 25_000 &&
		(!process.getuid || process.getuid() === presence.uid);
	return displayReport(report, connected);
}

export class Readiness {
	private readonly busy = new Set<string>();
	private readonly active = new Map<string, AbortController>();
	private readonly observers = new Map<
		string,
		{ timer: NodeJS.Timeout; file: FileHandle }
	>();
	private readonly reservations = new Set<string>();
	private readonly shutdown = new AbortController();
	readonly directory: string;
	constructor(directory: string) {
		this.directory = directory;
	}
	path(id: string) {
		return join(this.directory, `${z.uuid().parse(id)}.umpire-run`);
	}

	private async update(report: ReadinessReport) {
		const bytes = JSON.stringify(reportSchema.parse(report));
		if (Buffer.byteLength(bytes) > 96_000)
			throw new Error("Readiness report exceeds its capacity.");
		const temp = join(this.directory, `.${randomUUID()}.tmp`);
		const file = await open(temp, "wx", 0o600);
		try {
			try {
				await file.writeFile(bytes);
				await file.sync();
			} finally {
				await file.close();
			}
			await rename(temp, this.path(report.id));
		} finally {
			await unlink(temp).catch(() => {});
		}
	}

	private async publishPresence(id: string) {
		if (this.observers.has(id) || this.observers.size >= 16) return;
		const path = `${this.path(id)}.active`;
		// Replace any marker left by the same journal's departed owner.
		await unlink(path).catch((error) => {
			if (!missing(error)) throw error;
		});
		const file = await open(path, "wx", 0o600);
		const timer = setInterval(() => {
			const now = new Date();
			void file.utimes(now, now).catch(() => {});
		}, 8000);
		timer.unref();
		this.observers.set(id, { file, timer });
	}

	private async disconnect(id: string) {
		const active = this.observers.get(id);
		if (!active) return;
		this.observers.delete(id);
		clearInterval(active.timer);
		await active.file.close();
		await unlink(`${this.path(id)}.active`).catch(() => {});
	}

	private async openDirectory() {
		await mkdir(this.directory, { mode: 0o700, recursive: true });
		const info = await lstat(this.directory);
		if (
			!info.isDirectory() ||
			info.mode & 0o077 ||
			(process.getuid && process.getuid() !== info.uid)
		)
			throw new Error("A private owner directory is required.");
	}

	async run(
		id: string,
		capture: Capture,
		executor: ReadinessReport["executor"],
		signal: AbortSignal,
		cite?: Cite,
		returned?: { role: Role; fingerprint: string; citations: string[] },
	) {
		if (
			this.shutdown.signal.aborted ||
			this.busy.has(id) ||
			this.busy.size >= 4
		)
			throw new Error("Readiness is busy.");
		const path = this.path(id);
		this.busy.add(id);
		const controller = new AbortController();
		this.active.set(id, controller);
		const abort = AbortSignal.any([
			signal,
			controller.signal,
			this.shutdown.signal,
			AbortSignal.timeout(65_000),
		]);
		try {
			await this.openDirectory();
			const old = await readPublication(path).catch((error) => {
				if (missing(error)) return null;
				throw error;
			});
			if (old && old.id !== id)
				throw new Error("Stored request identity mismatch.");
			if (!old) {
				const existing = (await readdir(this.directory)).filter((name) =>
					name.endsWith(".umpire-run"),
				);
				if (
					new Set([
						...existing,
						...[...this.reservations].map((key) => `${key}.umpire-run`),
					]).size >= 256
				)
					throw new Error("Readiness capacity reached.");
				this.reservations.add(id);
			}
			if (returned && (!old || executor !== "host" || old.executor !== "host"))
				throw new Error("No host assignment.");
			const source = await capture(abort);
			abort.throwIfAborted();
			if (
				old &&
				(old.source.runId !== source.runId || old.executor !== executor)
			)
				throw new Error(
					"The request identity belongs to a different delivery or executor.",
				);
			if (old && returned) {
				const accepted = old.findings.find(
					(finding) => finding.role === returned.role,
				);
				if (
					returned.fingerprint !== old.source.fingerprint ||
					(accepted &&
						JSON.stringify(accepted.citations) !==
							JSON.stringify(returned.citations))
				)
					throw new Error("Conflicting host result.");
			}
			if (old && terminal.has(old.state)) {
				if (old.source.fingerprint !== source.fingerprint)
					throw new Error(
						"This request completed against a different source. Open its historical report or start a new check.",
					);
				return { path, report: displayReport(old, this.observers.has(id)) };
			}
			const now = new Date().toISOString();
			const report: ReadinessReport = old ?? {
				attempts: { "evidence-checker": 0, scout: 0 },
				createdAt: now,
				executor,
				findings: [],
				format: "umpire.readiness.v1",
				id,
				message: "Reading the selected source.",
				source,
				state: "running",
				updatedAt: now,
			};
			const persist = async (
				state: ReadinessReport["state"],
				message: string,
			) => {
				report.state = state;
				report.message = message;
				report.updatedAt = new Date().toISOString();
				await this.update(report);
				if (terminal.has(state)) await this.disconnect(id);
			};
			await this.publishPresence(id);
			if (source.fingerprint !== report.source.fingerprint) {
				await persist(
					"stale",
					"The source changed. Start a new readiness check for the current revision.",
				);
			} else {
				await persist("running", "Checking the source and its evidence.");
				try {
					for (const role of roles) {
						if (report.findings.some((finding) => finding.role === role))
							continue;
						abort.throwIfAborted();
						const facts = source.facts.filter((fact) => fact.role === role);
						if (executor === "host" && returned?.role !== role) continue;
						if (
							(executor === "local-model" || executor === "workflow-agent") &&
							!cite
						) {
							await persist(
								"paused",
								"Connect the selected Local model and resume.",
							);
							break;
						}
						if (report.attempts[role] >= 2) {
							await persist(
								"cancelled",
								"This specialist exhausted its two attempts. Start a new check.",
							);
							break;
						}
						report.attempts[role]++;
						await persist("running", `Checking citations for the ${role}.`);
						let result: { citations: string[] };
						if (executor === "host") {
							if (returned?.role !== role) continue;
							if (returned.fingerprint !== source.fingerprint)
								throw new Error("Returned assignment revision changed.");
							result = returned;
						} else if (
							executor === "local-model" ||
							executor === "workflow-agent"
						) {
							if (!cite) {
								await persist(
									"paused",
									"The selected Local model is unavailable. Reconnect it and resume.",
								);
								break;
							}
							result = await cite(role, facts, abort, source.fingerprint);
						} else {
							result = { citations: facts.slice(0, 6).map((fact) => fact.id) };
						}
						const { citations } = selectionSchema.parse({
							citations: result.citations,
						});
						if (
							new Set(citations).size !== citations.length ||
							citations.some((id) => !facts.some((fact) => fact.id === id))
						)
							throw new Error(
								"A specialist cited evidence outside its assignment.",
							);
						abort.throwIfAborted();
						report.findings.push({ citations, role });
						await persist("running", `Saved the ${role} citations.`);
					}
					if (report.state === "running") {
						abort.throwIfAborted();
						const refreshed = await capture(abort);
						abort.throwIfAborted();
						if (refreshed.fingerprint !== source.fingerprint)
							await persist(
								"stale",
								"Source or delivery evidence changed during the check. Start a new check.",
							);
						else if (report.findings.length === roles.length)
							await persist(
								"complete",
								"Readiness check complete. Review the cited source and blockers.",
							);
						else
							await persist(
								"awaiting-host",
								"Return the outstanding read-only specialist findings.",
							);
					}
				} catch {
					if (signal.aborted || controller.signal.aborted)
						await persist(
							"cancelled",
							"The requester cancelled this readiness check.",
						);
					else
						await persist(
							"paused",
							"The check was interrupted or its evidence was invalid. Resume from saved findings.",
						);
				}
			}
			return { path, report: displayReport(report, this.observers.has(id)) };
		} finally {
			this.reservations.delete(id);
			this.active.delete(id);
			this.busy.delete(id);
		}
	}

	async cancel(id: string) {
		const active = this.active.get(id);
		if (active) {
			active.abort();
			return { id, state: "cancelling" as const };
		}
		if (this.busy.has(id)) throw new Error("Readiness is busy.");
		this.busy.add(id);
		try {
			await this.openDirectory();
			const report = await readPublication(this.path(id));
			if (report.id !== id)
				throw new Error("Stored request identity mismatch.");
			if (!terminal.has(report.state)) {
				report.state = "cancelled";
				report.message = "The owner cancelled this readiness check.";
				report.updatedAt = new Date().toISOString();
				await this.update(report);
			}
			await this.disconnect(id);
			return report;
		} finally {
			this.busy.delete(id);
		}
	}
	interrupt() {
		this.shutdown.abort();
	}
	async close() {
		this.interrupt();
		await Promise.all(
			[...this.observers.keys()].map((id) => this.disconnect(id)),
		);
	}
}
