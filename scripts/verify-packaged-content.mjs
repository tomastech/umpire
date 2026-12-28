import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import {
	affectedChecks,
	checkProjectMapping,
	copiedDocs,
} from "./affected-checks.mjs";
import { checkReadmeImages } from "./check-references.mjs";

const mapImage = "umpire-capability-map.png";
const sourceManifest = "plugin/plugin.json";
const catalogs = new Map([
	[".agents/plugins/marketplace.json", [["plugins", 0, "description"]]],
	[
		".claude-plugin/marketplace.json",
		[
			["metadata", "description"],
			["plugins", 0, "description"],
		],
	],
	[
		sourceManifest,
		[
			["description"],
			["extensions", "com.openai", "interface", "longDescription"],
			["extensions", "com.openai", "interface", "shortDescription"],
		],
	],
]);
const allowed = new Set([
	"README.md",
	...copiedDocs,
	`plugin/assets/${mapImage}`,
	...catalogs.keys(),
]);
const git = (...args) => execFileSync("git", args, { encoding: "utf8" });
const [base, variant, ...extra] = process.argv.slice(2);
assert.match(base ?? "", /^[a-f0-9]{40}$/, "Supply the accepted base commit");
assert.ok(
	!extra.length && (variant === undefined || variant === "--hooks"),
	"Use --hooks only for the hooks variant",
);
assert.equal(
	git("rev-parse", "--show-prefix").trim(),
	"",
	"Run at the project root",
);
const clean = () => git("status", "--porcelain", "--untracked-files=normal");
assert.equal(clean(), "", "Packaging checkout must be clean");
const head = git("rev-parse", "HEAD").trim();
const tree = git("rev-parse", "HEAD^{tree}").trim();
git("merge-base", "--is-ancestor", base, head);
const docs = affectedChecks(base, head) === "packaged-docs";
if (docs) await checkProjectMapping(base, head);
if (!docs)
	assert.equal(
		git("diff", "--summary", base, head),
		"",
		"File layout or metadata changed",
	);
const changes = git(
	"diff",
	"--no-renames",
	"--name-status",
	"-z",
	base,
	head,
).split("\0");
assert.equal(changes.pop(), "");
assert.ok(
	changes.length > 0 && changes.length % 2 === 0,
	"Expected changed files",
);
const paths = [];
for (let index = 0; index < changes.length; index += 2) {
	const [status, path] = changes.slice(index, index + 2);
	assert.ok(
		docs || (status === "M" && allowed.has(path)),
		`Outside the packaged content check: ${JSON.stringify(path)}`,
	);
	paths.push(path);
}
const text = (path) => readFileSync(path, "utf8");
const json = (path) => JSON.parse(text(path));
for (const path of paths) {
	if (!catalogs.has(path)) continue;
	const old = JSON.parse(git("show", `${base}:${path}`));
	const next = json(path);
	for (const field of catalogs.get(path)) {
		const key = field.at(-1);
		const container = (value) =>
			field.slice(0, -1).reduce((node, part) => node[part], value);
		const value = container(next)[key];
		assert.ok(
			typeof value === "string" && value.trim(),
			`Invalid copy in ${path}`,
		);
		container(old)[key] = value;
	}
	assert.deepEqual(next, old, `Only description fields can change in ${path}`);
}

const hooks = variant === "--hooks";
execFileSync("bun", ["run", "check"], { stdio: "inherit" });
execFileSync("bun", ["run", hooks ? "build:hooks" : "build"], {
	stdio: "inherit",
});
const output = hooks ? "dist/plugin-with-hooks" : "dist/plugin";
const inventory = json(`${output}/build.json`);
assert.deepEqual(inventory.sourceRevision, { head, tree });
assert.equal(inventory.hooks, hooks);
const readme = text(`${output}/README.md`);
const { homepage } = json(sourceManifest);
assert.equal(
	readme,
	text("README.md")
		.replace("](docs/README.md)", `](${homepage}/tree/main/docs)`)
		.replace(
			"](docs/lifecycle/umpire-map.html)",
			`](${homepage}/blob/main/docs/lifecycle/umpire-map.html)`,
		)
		.replaceAll("](apps/", `](${homepage}/blob/main/apps/`)
		.replace(
			"](benchmarks/README.md)",
			`](${homepage}/blob/main/benchmarks/README.md)`,
		)
		.replaceAll("](plugin/assets/", "](assets/"),
);
for (const name of copiedDocs)
	assert.equal(text(`${output}/${name}`), text(name));
assert.ok(
	readFileSync(`${output}/assets/${mapImage}`).equals(
		readFileSync(`plugin/assets/${mapImage}`),
	),
	"Packaged capability map image differs from source",
);
await checkReadmeImages(".", output, readme, paths);
const manifest = json(sourceManifest);
manifest.version = json("package.json").version;
if (hooks) manifest.extensions["com.openai"].hooks = "./hooks/optional.json";
assert.deepEqual(json(`${output}/plugin.json`), manifest);
const claude = json(`${output}/.claude-plugin/plugin.json`);
for (const key of ["description", "name", "version"])
	assert.equal(claude[key], manifest[key]);
assert.equal(inventory.version, manifest.version);
assert.equal(git("rev-parse", "HEAD").trim(), head, "Packaging head changed");
assert.equal(clean(), "", "Packaging checkout changed");
console.log(JSON.stringify({ base, head, hooks, paths, tree }));
