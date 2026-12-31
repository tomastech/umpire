import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import {
	cp,
	lstat,
	mkdir,
	readdir,
	readFile,
	rename,
	rm,
	writeFile,
} from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import claudeMarketplace from "../.claude-plugin/marketplace.json" with {
	type: "json",
};
import project from "../package.json" with { type: "json" };
import { readmeImage } from "./affected-checks.mjs";
import { buildApp, readSourceRevision } from "./build-app.mjs";
import { bundleFiles, sourceFilter } from "./bundle-files.mjs";
import { checkReferences } from "./check-references.mjs";

const home = fileURLToPath(new URL("../", import.meta.url));
const hooks = process.argv.includes("--hooks");
const dist = join(home, "dist");
const sourceRevision = readSourceRevision();
const readmeImages = new Set();
const sourceReferences = await checkReferences(home, {
	readmeImages,
	source: true,
});
await mkdir(dist, { recursive: true });
if ((await lstat(dist)).isSymbolicLink())
	throw new Error("Unsafe output directory");
const output = join(dist, hooks ? "plugin-with-hooks" : "plugin");
const staging = join(dist, `.build-${randomUUID()}`);
await mkdir(staging);

function claudeCatalog(source) {
	const catalog = structuredClone(claudeMarketplace);
	catalog.plugins[0].source = source;
	return `${JSON.stringify(catalog, null, "\t")}\n`;
}

try {
	for (const folder of ["runtime", "scripts", "agent-templates", "schemas"]) {
		await mkdir(join(staging, folder), { recursive: true });
	}
	const sourceCopy = { filter: sourceFilter(home), recursive: true };
	await cp(join(home, "skills"), join(staging, "skills"), sourceCopy);
	const agentTemplates = join(home, "assets", "agents");
	await cp(agentTemplates, join(staging, "agent-templates"), sourceCopy);
	await cp(
		agentTemplates,
		join(staging, "skills", "umpire", "assets", "agents"),
		sourceCopy,
	);
	await mkdir(join(staging, "skills", "umpire", "scripts"), {
		recursive: true,
	});
	for (const directory of ["scripts", "skills/umpire/scripts"])
		await cp(
			join(home, "runtime", "publication.ts"),
			join(staging, directory, "publication.ts"),
		);
	const helpers = [
		"claim",
		"migrate_claims",
		"gh_snapshot",
		"project_update_plan",
		"delivery_proof",
		"merge_queue",
		"rollout_evidence",
		"pilot_report",
		"worktree_cleanup",
	];
	for (const directory of ["scripts", "skills/umpire/scripts"]) {
		const target = join(staging, directory);
		for (const name of [
			...helpers,
			"browser_helpers",
			"claim-store",
			"snapshot-common",
			"json",
		])
			await cp(
				join(home, "scripts", `${name}.mjs`),
				join(target, `${name}.mjs`),
			);
		for (const name of helpers)
			await writeFile(
				join(target, `${name}.py`),
				`#!/usr/bin/env python3
import os, sys
from pathlib import Path
os.execvp("bun", ["bun", "--no-env-file", str(Path(__file__).resolve().with_suffix(".mjs")), *sys.argv[1:]])
`,
				{ mode: 0o755 },
			);
	}
	for (const [source, target] of [
		["scripts/bundle-files.mjs", "bundle-files.mjs"],
		["runtime/delivery/pr-checks.mjs", "pr-checks.mjs"],
		[".agents/plugins/marketplace.json", "codex-marketplace.json"],
	])
		await cp(join(home, source), join(staging, "scripts", target));
	await writeFile(
		join(staging, "scripts", "claude-marketplace.json"),
		claudeCatalog("./dist/plugin"),
	);
	for (const app of ["cli", "mcp", "dashboard", "widgets"])
		await buildApp(app, join(staging, "runtime"), sourceRevision);
	const workflow = spawnSync(
		"node",
		[join(home, "scripts", "build-workflow.mjs"), join(staging, "workflow")],
		{
			cwd: home,
			stdio: "inherit",
			timeout: 120000,
		},
	);
	if (workflow.status !== 0) throw new Error("WorkflowAgent packaging failed.");
	for (const font of ["archivo", "archivo-black"]) {
		await cp(
			join(home, "runtime", "ui", "assets", `${font}-OFL.txt`),
			join(staging, `${font}-OFL.txt`),
		);
	}
	const { contractSchemas } = await import("../apps/mcp/server.ts");
	const { z } = await import("zod");
	for (const [name, schema] of Object.entries(contractSchemas)) {
		await writeFile(
			join(staging, "schemas", `${name}.json`),
			`${JSON.stringify(z.toJSONSchema(schema), null, 2)}\n`,
		);
	}
	const manifest = JSON.parse(
		await readFile(join(home, "plugin", "plugin.json"), "utf8"),
	);
	manifest.version = project.version;
	await writeFile(
		join(staging, "package.json"),
		`${JSON.stringify(
			{
				author: project.author,
				bin: {
					umpire: "runtime/cli.js",
					"umpire-mcp": "runtime/server.js",
					"umpire-scoped-mcp": "runtime/scoped-server.js",
				},
				description: manifest.description,
				engines: { bun: ">=1.4.4", node: project.engines.node },
				license: project.license,
				name: project.name,
				type: "module",
				version: project.version,
			},
			null,
			2,
		)}\n`,
	);
	if (hooks) manifest.extensions["com.openai"].hooks = "./hooks/optional.json";
	await writeFile(
		join(staging, "plugin.json"),
		`${JSON.stringify(manifest, null, 2)}\n`,
	);
	await cp(join(home, "plugin", "assets"), join(staging, "assets"), sourceCopy);
	await cp(join(home, "plugin", "mcp.json"), join(staging, "mcp.json"));
	for (const name of ["INSTALL.md", "LICENSE", "PRIVACY.md", "SECURITY.md"])
		await cp(join(home, name), join(staging, name));
	for (const name of readmeImages) {
		if (!readmeImage(name) || !name.startsWith("docs/")) continue;
		const path = join(home, name);
		if (!sourceCopy.filter(path) || !(await lstat(path)).isFile())
			throw new Error(`Expected a tracked README image: ${name}`);
		await cp(path, join(staging, name));
	}
	const readme = await readFile(join(home, "README.md"), "utf8");
	await writeFile(
		join(staging, "README.md"),
		readme
			.replace("](docs/README.md)", `](${manifest.homepage}/tree/main/docs)`)
			.replace(
				"](docs/lifecycle/umpire-map.html)",
				`](${manifest.homepage}/blob/main/docs/lifecycle/umpire-map.html)`,
			)
			.replaceAll("](apps/", `](${manifest.homepage}/blob/main/apps/`)
			.replace(
				"](benchmarks/README.md)",
				`](${manifest.homepage}/blob/main/benchmarks/README.md)`,
			)
			.replaceAll("](plugin/assets/", "](assets/"),
	);
	const claudeDirectory = join(staging, ".claude-plugin");
	await mkdir(claudeDirectory);
	const listing = manifest.extensions["com.openai"].interface;
	const claudeManifest = {
		author: manifest.author,
		description: manifest.description,
		documentationUrl: `${manifest.homepage}/blob/main/INSTALL.md`,
		homepage: manifest.homepage,
		icon: listing.logo,
		license: manifest.license,
		mcpServers: {
			umpire: {
				args: ["--no-install", `\${CLAUDE_PLUGIN_ROOT}/runtime/server.js`],
				command: "bun",
				env: { UMPIRE_PLUGIN_RUNS: `\${CLAUDE_PLUGIN_DATA}/runs` },
				type: "stdio",
			},
		},
		name: manifest.name,
		network: {
			hosts: [
				"127.0.0.1",
				"localhost",
				"github.com",
				"api.github.com",
				"release-assets.githubusercontent.com",
				"*.atlassian.net",
				"api.atlassian.com",
				"registry.npmjs.org",
			],
		},
		privacyPolicyUrl: listing.privacyPolicyURL,
		supportUrl: listing.supportURL,
		termsOfServiceUrl: listing.termsOfServiceURL,
		version: manifest.version,
	};
	await writeFile(
		join(claudeDirectory, "plugin.json"),
		`${JSON.stringify(claudeManifest, null, 2)}\n`,
	);
	const agentDirectory = join(staging, "agents");
	await mkdir(agentDirectory);
	for (const file of await readdir(join(staging, "agent-templates"))) {
		const role = Bun.TOML.parse(
			await readFile(join(staging, "agent-templates", file), "utf8"),
		);
		const frontmatter = [
			"---",
			`name: ${role.name}`,
			`description: ${JSON.stringify(role.description)}`,
			"---",
		];
		await writeFile(
			join(agentDirectory, `${role.name}.md`),
			`${frontmatter.join("\n")}\n\n${role.developer_instructions}`,
		);
	}
	if (hooks)
		await cp(
			join(home, "plugin", "hooks.json"),
			join(staging, "hooks", "optional.json"),
		);
	const checked = await checkReferences(staging);
	console.log(
		`Checked ${checked.links} local links in ${checked.pages} packaged Markdown files.`,
	);
	const hashes = await bundleFiles(staging);
	const finalRevision = readSourceRevision();
	if (
		sourceRevision &&
		(sourceRevision.head !== finalRevision?.head ||
			sourceRevision.tree !== finalRevision?.tree)
	)
		throw new Error("Source revision changed during the bundle build");
	await writeFile(
		join(staging, "build.json"),
		`${JSON.stringify({ files: hashes, hooks, referenceChecks: { bundle: checked, source: sourceReferences }, schemaVersion: 1, sourceRevision, version: manifest.version }, null, 2)}\n`,
	);
	// This fixed generated output never contains runtime data; state lives in PLUGIN_DATA.
	try {
		const info = await lstat(output);
		if (info.isSymbolicLink()) throw new Error("Unsafe output directory");
		await rm(output, { recursive: true });
	} catch (error) {
		if (error.code !== "ENOENT") throw error;
	}
	await rename(staging, output);
	if (!hooks) {
		const directory = join(dist, ".claude-plugin");
		await mkdir(directory, { recursive: true });
		if (!(await lstat(directory)).isDirectory())
			throw new Error("Unsafe Claude marketplace directory");
		const temporary = join(directory, randomUUID());
		await writeFile(temporary, claudeCatalog("./plugin"), { flag: "wx" });
		await rename(temporary, join(directory, "marketplace.json"));
	}
	console.log(
		`Built Umpire ${hooks ? "with optional hooks" : "without hooks"} at ${output}`,
	);
} finally {
	await rm(staging, { force: true, recursive: true });
}
