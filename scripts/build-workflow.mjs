import { spawnSync } from "node:child_process";
import { cp, mkdir, readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { hasModelStep } from "../workflow/model-step.mjs";

const require = createRequire(import.meta.url);
const base = fileURLToPath(new URL("../workflow/", import.meta.url));
const workflowPackage = resolve(
	dirname(require.resolve("workflow/api")),
	"../package.json",
);
const cli = resolve(
	dirname(workflowPackage),
	JSON.parse(await readFile(workflowPackage, "utf8")).bin.workflow,
);
const localPackage = resolve(
	dirname(require.resolve("@workflow/world-local")),
	"../package.json",
);
export async function buildWorkflow(output, qualification = false) {
	const portion = qualification ? "qualification" : "production";
	const child = spawnSync(
		process.execPath,
		[cli, "build", "--target", "standalone"],
		{
			cwd: join(base, portion),
			stdio: "inherit",
			timeout: 90000,
		},
	);
	if (child.status !== 0) throw new Error("Workflow compiler failed.");
	const manifest = JSON.parse(
		await readFile(
			join(base, portion, ".well-known/workflow/v1/manifest.json"),
			"utf8",
		),
	);
	const name = qualification ? "readiness.ts" : "specialist.ts";
	if (
		!manifest.workflows[name] ||
		!hasModelStep(manifest) ||
		!manifest.classes["model.ts"]
	)
		throw new Error(
			"The workflow build lacks its durable model step or provider binding.",
		);
	await mkdir(join(output, "dist"), { recursive: true });
	// Local World checks its own version at ../package.json, including after bundling.
	await cp(localPackage, join(output, "package.json"));
	const outfile = join(
		output,
		"dist",
		qualification ? "qualify.mjs" : "specialist.mjs",
	);
	await build({
		banner: {
			js: 'import {createRequire as umpireBundleRequire} from "node:module"; var require=umpireBundleRequire(import.meta.url);',
		},
		bundle: true,
		entryPoints: [
			join(base, qualification ? "qualification.mjs" : "runner.mjs"),
		],
		format: "esm",
		minify: true,
		outfile,
		platform: "node",
		target: "node24",
	});
	return outfile;
}
if (
	process.argv[1] &&
	resolve(process.argv[1]) === fileURLToPath(import.meta.url)
)
	await buildWorkflow(
		process.argv[2] && !process.argv[2].startsWith("--")
			? resolve(process.argv[2])
			: resolve(base, "../dist/workflow"),
		process.argv.includes("--qualification"),
	);
