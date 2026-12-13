import { spawnSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { delimiter, dirname, isAbsolute, join, resolve } from "node:path";

const tlcVersion = "1.7.4";
const tlcDigest =
	"936a262061c914694dfd669a543be24573c45d5aa0ff20a8b96b23d01e050e88";
const cacheOverride = process.env.XDG_CACHE_HOME ?? "";
const cacheHome = isAbsolute(cacheOverride)
	? cacheOverride
	: process.platform === "darwin"
		? join(homedir(), "Library", "Caches")
		: join(homedir(), ".cache");
export const tlcJarPath = join(
	cacheHome,
	"umpire",
	"formal",
	`tla2tools-${tlcVersion}.jar`,
);

const digest = (bytes) => createHash("sha256").update(bytes).digest("hex");

export function toolEnvironment() {
	const env = { ...process.env };
	if (env.PATH !== undefined)
		env.PATH = env.PATH.split(delimiter)
			.map((entry) => resolve(entry))
			.join(delimiter);
	if (env.JAVA_HOME) env.JAVA_HOME = resolve(env.JAVA_HOME);
	if (env.ELAN_HOME) env.ELAN_HOME = resolve(env.ELAN_HOME);
	return env;
}

function commandOutput(command, args) {
	const result = spawnSync(command, args, { encoding: "utf8", timeout: 10000 });
	if (result.status === 0) return result.stdout.trim();
}

function homebrew() {
	return [
		"brew",
		"/opt/homebrew/bin/brew",
		"/usr/local/bin/brew",
		"/home/linuxbrew/.linuxbrew/bin/brew",
	].find((command) => commandOutput(command, ["--version"]) !== undefined);
}

function brewProgram(formula, name) {
	const brew = homebrew();
	const prefix =
		brew && commandOutput(brew, ["--prefix", "--installed", formula]);
	if (prefix && isAbsolute(prefix)) return join(prefix, "bin", name);
}

function workingProgram(programs, versionFlag) {
	return programs.find(
		(program) => program && commandOutput(program, [versionFlag]) !== undefined,
	);
}

export function javaExecutable() {
	return (
		workingProgram(
			[
				"java",
				process.env.JAVA_HOME && resolve(process.env.JAVA_HOME, "bin", "java"),
			],
			"-version",
		) ?? workingProgram([brewProgram("openjdk@21", "java")], "-version")
	);
}

export function elanExecutable() {
	const elanHome = resolve(process.env.ELAN_HOME || join(homedir(), ".elan"));
	return (
		workingProgram(["elan", join(elanHome, "bin", "elan")], "--version") ??
		workingProgram([brewProgram("elan-init", "elan")], "--version")
	);
}

export async function leanToolchain() {
	return (
		await readFile(new URL("./lean-toolchain", import.meta.url), "utf8")
	).trim();
}

if (import.meta.main) {
	const installedJava = javaExecutable();
	const installedElan = elanExecutable();
	const missing = [];
	if (!installedJava) missing.push("openjdk@21");
	if (!installedElan) missing.push("elan-init");
	if (missing.length) {
		const brew = homebrew();
		if (!brew)
			throw new Error(
				`Set up Homebrew to install ${missing.join(" and ")}, or install Java and Elan with your platform's package manager.`,
			);
		const install = spawnSync(brew, ["install", ...missing], {
			stdio: "inherit",
		});
		if (install.status !== 0)
			throw new Error("Homebrew could not install the formal tools.", {
				cause: install.error,
			});
	}
	const elan = installedElan ?? elanExecutable();
	if (!(installedJava ?? javaExecutable()) || !elan)
		throw new Error(
			"Formal tools setup could not find working Java and Elan installations.",
		);

	const toolchain = await leanToolchain();
	const install = spawnSync(elan, ["toolchain", "install", toolchain], {
		stdio: "inherit",
	});
	if (install.status !== 0)
		throw new Error(
			`Elan could not install ${toolchain}. Check elan on PATH and its output.`,
			{
				cause: install.error,
			},
		);

	const cached = await readFile(tlcJarPath).catch((error) => {
		if (error.code !== "ENOENT") throw error;
	});
	if (!cached || digest(cached) !== tlcDigest) {
		const url = `https://github.com/tlaplus/tlaplus/releases/download/v${tlcVersion}/tla2tools.jar`;
		const response = await fetch(url, { signal: AbortSignal.timeout(30_000) });
		if (!response.ok)
			throw new Error(`TLC download failed (HTTP ${response.status})`);
		const bytes = new Uint8Array(await response.arrayBuffer());
		if (digest(bytes) !== tlcDigest)
			throw new Error("TLC JAR checksum mismatch");

		await mkdir(dirname(tlcJarPath), { recursive: true });
		const temporary = `${tlcJarPath}.${randomUUID()}`;
		try {
			await writeFile(temporary, bytes, { flag: "wx" });
			await rename(temporary, tlcJarPath);
		} finally {
			await rm(temporary, { force: true });
		}
	}
	console.log(`Formal tools ready. TLC v${tlcVersion} JAR at ${tlcJarPath}`);
}
