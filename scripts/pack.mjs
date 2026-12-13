import { execFileSync } from "node:child_process";
import {
	cp,
	mkdir,
	mkdtemp,
	readFile,
	rename,
	rm,
	writeFile,
} from "node:fs/promises";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import project from "../package.json" with { type: "json" };
import { bundleFiles } from "./bundle-files.mjs";

const root = new URL("../", import.meta.url);
const dist = new URL("dist/", root);
const built = new URL("plugin/", dist);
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
	await cp(join(payload, "LICENSE"), join(marketplace, "LICENSE"));
	for (const path of [".agents/plugins", ".claude-plugin"]) {
		await mkdir(join(marketplace, path), { recursive: true });
		await cp(
			new URL(`${path}/marketplace.json`, root),
			join(marketplace, path, "marketplace.json"),
		);
	}
	const marketplaceName = `umpire-marketplace-${project.version}.tgz`;
	const pack = (name, directory, entry) =>
		execFileSync("tar", ["-czf", join(staging, name), "-C", directory, entry], {
			env: { ...process.env, COPYFILE_DISABLE: "1" },
		});
	pack(marketplaceName, marketplace, ".");
	const cliName = `umpire-${project.version}.tgz`;
	const cli = join(staging, "package");
	await cp(payload, cli, { preserveTimestamps: true, recursive: true });
	await writeFile(
		join(cli, "package.json"),
		JSON.stringify(
			{
				author: project.author,
				bin: {
					umpire: "runtime/cli.js",
					"umpire-mcp": "runtime/server.js",
					"umpire-scoped-mcp": "runtime/scoped-server.js",
				},
				description: "Umpire CLI, browser dashboard and MCP servers",
				engines: { bun: ">=1.4.4", node: project.engines.node },
				license: project.license,
				name: "umpire",
				type: "module",
				version: project.version,
			},
			null,
			2,
		) + "\n",
	);
	pack(cliName, staging, "package");
	// Both catalogs and the package payload move together after the archives are complete.
	await rm(new URL("marketplace", dist), { force: true, recursive: true });
	await rename(marketplace, new URL("marketplace", dist));
	for (const name of [marketplaceName, cliName]) {
		await rename(join(staging, name), new URL(name, dist));
		console.log(`Packed dist/${name}`);
	}
} finally {
	await rm(staging, { force: true, recursive: true });
}
