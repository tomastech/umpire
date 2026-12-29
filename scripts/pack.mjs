import { execFileSync } from "node:child_process";
import {
	chmod,
	cp,
	mkdir,
	mkdtemp,
	readFile,
	rename,
	rm,
	stat,
	writeFile,
} from "node:fs/promises";
import { basename, join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import project from "../package.json" with { type: "json" };
import { bundleFiles } from "./bundle-files.mjs";
import { checkDirectories } from "./verify-directories.mjs";

const root = new URL("../", import.meta.url);
const dist = new URL("dist/", root);
const built = new URL("plugin/", dist);

async function prepareNpm(directory, inventory) {
	const manifest = JSON.parse(
		await readFile(join(directory, "package.json"), "utf8"),
	);
	manifest.name = "@tomastech/umpire";
	manifest.repository = {
		type: "git",
		url: "git+https://github.com/tomastech/umpire.git",
	};
	manifest.engines = project.engines;
	manifest.publishConfig = { access: "public" };
	const bun = project.packageManager.split("@")[1];
	const checksums = await readFile(
		join(directory, "skills/umpire/scripts", `bun-${bun}.sha256`),
		"utf8",
	);
	manifest.optionalDependencies = Object.fromEntries(
		checksums
			.trim()
			.split(/\r?\n/)
			.map((line) => {
				const match = /^[a-f0-9]{64}\s+(bun-[\w-]+)\.zip$/.exec(line);
				if (!match) throw new Error("Invalid Bun platform inventory");
				return [`@oven/${match[1]}`, bun];
			}),
	);
	await mkdir(join(directory, "bin"));
	// npm rewrites CRLF shebangs at install time, invalidating the file inventory.
	const source = (
		await readFile(new URL("scripts/npm-launcher.mjs", root), "utf8")
	).replaceAll("\r\n", "\n");
	for (const [command, file] of Object.entries(manifest.bin)) {
		const launcher = `bin/${basename(file)}`;
		manifest.bin[command] = launcher;
		await writeFile(join(directory, launcher), source);
		await chmod(join(directory, launcher), 0o755);
	}
	await writeFile(
		join(directory, "package.json"),
		`${JSON.stringify(manifest, null, 2)}\n`,
	);
	// npm resolves relative images against the repository, where plugin assets live one level deeper.
	const revision = inventory.sourceRevision?.head ?? `v${project.version}`;
	const readme = join(directory, "README.md");
	const markdown = await readFile(readme, "utf8");
	await writeFile(
		readme,
		markdown.replaceAll(
			/(\]\(|src=["'])((?:assets|docs)\/[\w./-]+\.png)(?=[)"'])/g,
			(_, prefix, path) => {
				const source = path.replace(/^assets\//, "plugin/assets/");
				return `${prefix}https://raw.githubusercontent.com/tomastech/umpire/${revision}/${source}`;
			},
		),
	);
	const files = await bundleFiles(directory);
	delete files["build.json"];
	await writeFile(
		join(directory, "build.json"),
		`${JSON.stringify({ ...inventory, files }, null, 2)}\n`,
	);
}

const inventory = JSON.parse(
	await readFile(new URL("build.json", built), "utf8"),
);
if (inventory.version !== project.version || inventory.hooks)
	throw new Error(
		"Build the standard plugin for the selected version before packaging.",
	);

const staging = await mkdtemp(new URL(".pack-", dist));
try {
	const marketplace = join(staging, "marketplace");
	const payload = join(marketplace, "dist", "plugin");
	await mkdir(join(marketplace, "dist"), { recursive: true });
	await cp(built, payload, { preserveTimestamps: true, recursive: true });
	const files = await bundleFiles(payload);
	delete files["build.json"];
	if (!isDeepStrictEqual(files, inventory.files))
		throw new Error(
			"Plugin contents changed after build. Rebuild before packaging.",
		);
	if (!files["package.json"])
		throw new Error(
			"Build is missing the CLI manifest. Rebuild before packaging.",
		);
	await checkDirectories(payload);
	await cp(join(payload, "LICENSE"), join(marketplace, "LICENSE"));
	for (const [path, host] of [
		[".agents/plugins", "codex"],
		[".claude-plugin", "claude"],
	]) {
		await mkdir(join(marketplace, path), { recursive: true });
		await cp(
			join(payload, "scripts", `${host}-marketplace.json`),
			join(marketplace, path, "marketplace.json"),
		);
	}
	const marketplaceName = `umpire-marketplace-${project.version}.tgz`;
	const pack = (name, directory, entry) =>
		execFileSync("tar", ["-czf", join(staging, name), "-C", directory, entry], {
			env: { ...process.env, COPYFILE_DISABLE: "1" },
		});
	pack(marketplaceName, marketplace, ".");
	if ((await stat(join(staging, marketplaceName))).size >= 50 * 1024 * 1024)
		throw new Error("Claude requires a marketplace archive under 50 MiB.");
	const cliName = `umpire-${project.version}.tgz`;
	const cli = join(staging, "package");
	await cp(payload, cli, { preserveTimestamps: true, recursive: true });
	pack(cliName, staging, "package");
	const npmName = `umpire-npm-${project.version}.tgz`;
	await prepareNpm(cli, inventory);
	pack(npmName, staging, "package");
	// Both catalogs and the package payload move together after the archives are complete.
	await rm(new URL("marketplace", dist), { force: true, recursive: true });
	await rename(marketplace, new URL("marketplace", dist));
	for (const name of [marketplaceName, cliName, npmName]) {
		await rename(join(staging, name), new URL(name, dist));
		console.log(`Packed dist/${name}`);
	}
} finally {
	await rm(staging, { force: true, recursive: true });
}
