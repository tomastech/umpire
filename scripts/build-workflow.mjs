import { spawnSync } from "node:child_process";
import { cp, mkdir, readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { hasModelStep } from "../workflow/model-step.mjs";

const require = createRequire(import.meta.url);
const base = fileURLToPath(new URL("../workflow/", import.meta.url));
const compiler = fileURLToPath(
	new URL("./compile-workflow.mjs", import.meta.url),
);
const localPackage = resolve(
	dirname(require.resolve("@workflow/world-local")),
	"../package.json",
);
export async function buildWorkflow(output, qualification = false) {
	const portion = qualification ? "qualification" : "production";
	const root = join(base, portion);
	const child = spawnSync(process.execPath, [compiler], {
		cwd: root,
		stdio: "inherit",
		timeout: 90000,
	});
	if (child.status !== 0) throw new Error("Workflow compiler failed.");
	const generated = join(root, ".well-known/workflow/v1");
	const manifest = JSON.parse(
		await readFile(join(generated, "manifest.json"), "utf8"),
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
	const runner = qualification ? "qualify" : "specialist";
	const outdir = join(output, "dist");
	await build({
		banner: {
			js: 'import {createRequire as umpireBundleRequire} from "node:module"; var require=umpireBundleRequire(import.meta.url);',
		},
		bundle: true,
		entryPoints: {
			[runner]: join(base, qualification ? "qualification.mjs" : "runner.mjs"),
			flow: join(generated, "flow.mjs"),
			steps: join(generated, "__step_registrations.mjs"),
		},
		format: "esm",
		outdir,
		outExtension: { ".js": ".mjs" },
		platform: "node",
		splitting: true,
		target: "node24",
	});
	return join(outdir, `${runner}.mjs`);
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
