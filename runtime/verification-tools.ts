import { createHash } from "node:crypto";
import { constants } from "node:fs";
import { access, readdir, stat } from "node:fs/promises";
import { homedir } from "node:os";
import { delimiter, isAbsolute, join } from "node:path";
import type { SetupCheck } from "@umpire/contracts/setup-model";
import { componentDirectories } from "./component-workflow.ts";
import { readBoundedBytes, readProjectFile } from "./project-profile.ts";
import { cachedTlcJar, tlaToolsVersion, tlcDigest } from "./tlc.ts";
import { recipeInterpreter } from "./verification.ts";

async function executable(name: string, folders: string[]) {
	const suffixes = process.platform === "win32" ? [".exe", ".cmd"] : [""];
	for (const folder of folders) {
		for (const suffix of suffixes) {
			const path = join(folder, name + suffix);
			if (process.platform === "darwin" && path === "/usr/bin/java") continue;
			try {
				await access(path, constants.X_OK);
				if ((await stat(path)).isFile()) return true;
			} catch {}
		}
	}
	return false;
}

async function leanPin(folders: string[]) {
	for (const folder of folders) {
		const pin = await readProjectFile(folder, "lean-toolchain", 256);
		if (pin !== null) return pin;
	}
	return null;
}

async function leanCompiler(pin: string | null, home: string) {
	const toolchains = join(home, "toolchains");
	const names =
		pin === null
			? await readdir(toolchains).catch(() => [])
			: [pin.trim().replace("leanprover/lean4:", "leanprover--lean4---")];
	for (const name of names) {
		const version =
			/^leanprover--lean4---(v4\.\d+\.\d+(?:-rc\d+)?|nightly-\d{4}-\d{2}-\d{2})$/.exec(
				name,
			)?.[1];
		if (!version) continue;
		if (await executable("lean", [join(toolchains, name, "bin")]))
			return {
				found: pin
					? `Found the pinned Lean ${version} compiler.`
					: `Lean ${version} found in Elan. Choose a toolchain and pin it in lean-toolchain.`,
			};
		if (pin)
			return {
				remedy: `Install the pinned compiler with elan toolchain install leanprover/lean4:${version}. Confirm it with elan toolchain list.`,
			};
	}
	if (pin !== null) throw new Error();
	return {
		remedy:
			"Choose a toolchain with Elan and pin it in lean-toolchain. Use elan toolchain list to confirm installation.",
	};
}

async function checkedJar() {
	const jar = process.env.TLA2TOOLS || cachedTlcJar();
	if (!isAbsolute(jar)) return false;
	const bytes = await readBoundedBytes(jar, 4 * 1024 * 1024);
	return createHash("sha256").update(bytes).digest("hex") === tlcDigest;
}

export async function verificationTools(
	root: string,
	plan: {
		proposals: { argv: string[]; driver?: string }[];
		registered?: { driver: string }[];
		runners?: Set<string>;
	},
	directory = root,
): Promise<SetupCheck[]> {
	const folders = componentDirectories(root, directory).directories.reverse();
	const bins = folders.map((folder) => join(folder, "node_modules/.bin"));
	const paths = (process.env.PATH ?? "").split(delimiter).filter(isAbsolute);
	const home = process.env.ELAN_HOME || join(homedir(), ".elan");
	const javaPaths = process.env.JAVA_HOME
		? [...paths, join(process.env.JAVA_HOME, "bin")]
		: [...paths];
	for (const bin of paths)
		if (bin.endsWith("/bin"))
			javaPaths.push(join(bin, "../opt/openjdk@21/bin"));
	const pin = await leanPin(
		folders.flatMap((folder) => [folder, join(folder, "formal")]),
	).catch(() => "");
	const [elan, lean, java, tlc, browser, manifests, declarations] =
		await Promise.all([
			executable("elan", [...paths, join(home, "bin")]),
			leanCompiler(pin, home).catch(() => ({
				found: undefined,
				remedy:
					"Check the lean-toolchain file and confirm the requested compiler appears in elan toolchain list.",
			})),
			executable("java", javaPaths),
			checkedJar().catch(() => false),
			executable("playwright", bins),
			Promise.all(
				folders.map((folder) =>
					readProjectFile(folder, "package.json", 256 * 1024)
						.then((text) => text && JSON.parse(text))
						.catch(() => null),
				),
			),
			Promise.all(
				folders.map((folder) =>
					readProjectFile(join(folder, ".umpire"), "formal.json", 16384)
						.then((text) => text && JSON.parse(text))
						.catch(() => null),
				),
			),
		]);
	const targets = [
		...plan.proposals.map((p) => p.argv.at(-1) ?? ""),
		...manifests.flatMap((m) => Object.keys(m?.scripts ?? {})),
		...declarations.flatMap((d) => Object.keys(d ?? {})),
	];
	const wantsLean =
		pin !== null || targets.some((t) => /(?:^|:)verify[:_-]lean$/i.test(t));
	const wantsTlc = targets.some((t) =>
		/(?:^|:)verify[:_-](?:tla|tlc)$/i.test(t),
	);
	const distribution = declarations
		.map((d) => d?.["verify:tla"]?.tool ?? d?.["verify:tlc"]?.tool)
		.find(
			(tool) =>
				typeof tool === "string" && /^TLA\+ tools \d+\.\d+\.\d+$/.test(tool),
		);
	const otherDistribution =
		distribution && distribution !== `TLA+ tools ${tlaToolsVersion}`;
	const checks: SetupCheck[] = [];
	function add(
		id: string,
		use: string,
		found: string | false | undefined,
		remedy: string,
		url?: string,
	) {
		checks.push({
			action: !found && url ? { label: "Setup instructions", url } : undefined,
			detail: found || undefined,
			id,
			remedy: found ? undefined : remedy,
			required: false,
			status: found ? "ready" : "needs-attention",
			use,
		});
	}
	const index = manifests.findIndex(
		(manifest) => typeof manifest?.scripts?.["setup:formal"] === "string",
	);
	if (index >= 0) {
		const value = manifests[index].packageManager;
		const manager =
			typeof value === "string" && /^(npm|pnpm|yarn|bun)@/.exec(value)?.[1];
		const script = manager
			? `${manager} run setup:formal`
			: "setup:formal with the project package manager";
		add(
			"formal-setup",
			"Project setup script",
			`Review the setup:formal script and dependencies in the ${folders[index] === root ? "project root" : "selected component"}. With approval, run ${script}, then check again.`,
			"",
		);
	}
	const installLean = "https://lean-lang.org/install/manual/";
	add(
		"elan",
		"Elan toolchain manager",
		elan && "Elan executable found.",
		"Install Elan and expose it on PATH.",
		installLean,
	);
	add("lean", "Lean proofs", lean.found, lean.remedy ?? "", installLean);
	add(
		"java",
		"Java for TLC",
		java && "Java executable found. Confirm its version with java -version.",
		"Confirm the project's Java version and set JAVA_HOME or add Java to PATH.",
		"https://adoptium.net/temurin/releases/",
	);
	add(
		"tlc",
		"TLA+ model checking",
		!otherDistribution &&
			tlc &&
			`Checksum verified for tla2tools.jar from TLA+ tools ${tlaToolsVersion}. Check Java separately.`,
		otherDistribution
			? `Check the project's ${distribution} JAR and checksum with its own setup procedure. Confirm Java separately.`
			: `Set TLA2TOOLS to the absolute path of a verified tla2tools.jar from release ${tlaToolsVersion}. Check the cache or override if the JAR is missing or its checksum differs.`,
		otherDistribution
			? "https://github.com/tlaplus/tlaplus/releases"
			: `https://github.com/tlaplus/tlaplus/releases/tag/v${tlaToolsVersion}`,
	);
	add(
		"playwright",
		"Playwright browser tests",
		browser &&
			"Project CLI found. Browser installation and launch still need verification.",
		"Install the project's Playwright dependencies and browser binaries, then run a browser smoke test.",
		"https://playwright.dev/docs/intro",
	);
	const runners = new Set(plan.proposals.map((p) => p.argv[0]));
	for (const { driver } of plan.proposals)
		if (driver) runners.add(recipeInterpreter(driver));
	for (const id of plan.runners ?? []) {
		if (["swift", "xcodebuild", "bun", "node", "python3"].includes(id))
			runners.add(id);
		if (
			![
				"cypress",
				"percy",
				"chromatic",
				"storybook",
				"vitest",
				"jest",
				"eslint",
				"detox",
			].includes(id)
		)
			continue;
		add(
			id,
			`${id} runner`,
			(await executable(id, bins)) &&
				"Project CLI found. Run the project check to verify its environment.",
			`Review the project's ${id} target and install its locked dependencies with the project's package manager. Confirm the runner with a local check.`,
		);
	}
	for (const { driver } of plan.registered ?? [])
		runners.add(recipeInterpreter(driver));
	for (const id of runners) {
		if (
			![
				"bun",
				"make",
				"node",
				"npm",
				"pnpm",
				"python3",
				"swift",
				"xcodebuild",
				"yarn",
			].includes(id)
		)
			continue;
		add(
			id,
			`${id} runner`,
			(await executable(id, paths)) && "Executable found on PATH.",
			`Install the project version of ${id} and expose it on PATH.`,
		);
	}
	// Keep every optional tool discoverable, including in an empty project.
	const selected = new Set([
		...runners,
		...(plan.runners ?? []),
		"formal-setup",
	]);
	if (wantsLean) for (const id of ["elan", "lean"]) selected.add(id);
	if (wantsTlc) for (const id of ["java", "tlc"]) selected.add(id);
	return checks.sort(
		(a, b) => Number(selected.has(b.id)) - Number(selected.has(a.id)),
	);
}
