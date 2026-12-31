import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { chmod, cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const home = fileURLToPath(new URL("../", import.meta.url));
export function readSourceRevision() {
	const git = (...args) => {
		const result = spawnSync("git", args, {
			cwd: home,
			encoding: "utf8",
			timeout: 5000,
		});
		return result.status === 0 ? result.stdout.trim() : null;
	};
	if (
		git("rev-parse", "--show-prefix") !== "" ||
		git("status", "--porcelain", "--untracked-files=normal") !== ""
	)
		return null;
	const head = git("rev-parse", "HEAD");
	const tree = git("rev-parse", "HEAD^{tree}");
	return head && tree ? { head, tree } : null;
}
const run = (...args) => {
	const child = spawnSync(process.execPath, args, {
		cwd: home,
		stdio: "inherit",
		timeout: 120000,
	});
	if (child.status !== 0) throw new Error("Bundle build failed");
};
export async function buildReviewBundles(output, fixture = false) {
	const { webRTCBinding } = await import("./webrtc-build.mjs");
	const src = join(home, "runtime", "peer-sync");
	const define = { UMPIRE_WEBRTC_FIXTURE: String(fixture) };
	// Share the native transport between the two private host processes.
	const helpers = await Bun.build({
		define,
		entrypoints: [
			join(src, "helper.ts"),
			join(src, "webrtc-forward-volunteer.ts"),
		],
		minify: true,
		naming: { chunk: "sync-[hash].js", entry: "sync-[name].js" },
		outdir: output,
		plugins: [webRTCBinding()],
		splitting: true,
		target: "bun",
	});
	if (!helpers.success)
		throw new AggregateError(helpers.logs, "Peer helper build failed");
	await build({
		bundle: true,
		define,
		entryPoints: [join(home, "apps/cli/guest.ts")],
		format: "esm",
		minify: true,
		outfile: join(output, "sync-guest.js"),
		platform: "browser",
	});
	await build({
		bundle: true,
		entryPoints: [join(home, "runtime", "ui", "sync-review.css")],
		loader: { ".webp": "dataurl", ".woff2": "dataurl" },
		minify: true,
		outfile: join(output, "sync-guest.css"),
	});
}
export async function buildApp(app, output, sourceRevision) {
	await mkdir(output, { recursive: true });
	if (app === "cli" || app === "mcp") {
		const entries =
			app === "cli"
				? { cli: "apps/cli/main.ts" }
				: {
						"scoped-server": "apps/mcp/scoped-server.ts",
						server: "apps/mcp/server.ts",
					};
		for (const [name, entry] of Object.entries(entries)) {
			run(
				"build",
				join(home, entry),
				"--banner",
				'#!/usr/bin/env bun\nimport { dirname as runtimeDir, delimiter as pathSeparator } from "node:path"; process.env.PATH = [runtimeDir(process.execPath), process.env.PATH].filter(Boolean).join(pathSeparator);',
				"--target=bun",
				"--packages=bundle",
				...(app === "cli"
					? ["--minify-identifiers", "--minify-whitespace"]
					: []),
				"--define",
				`__UMPIRE_SOURCE_REVISION__=${JSON.stringify(sourceRevision)}`,
				"--outfile",
				join(output, `${name}.js`),
			);
			await chmod(join(output, `${name}.js`), 0o755);
		}

		if (app === "cli") {
			const src = join(home, "runtime", "peer-sync");
			await buildReviewBundles(output);
			run(
				"build",
				join(src, "paired.ts"),
				"--target=bun",
				"--define",
				"__dirname=import.meta.dir",
				"--minify",
				"--outfile",
				join(output, "sync-replica.js"),
			);
		}
		if (app === "mcp") {
			for (const name of ["umpire.webp", "umpire-icon.png"]) {
				await cp(
					join(home, "runtime", "ui", "assets", name),
					join(output, "ui", "assets", name),
				);
			}
		}
		return;
	}
	if (app !== "dashboard" && app !== "widgets")
		throw new Error("Select cli, mcp, dashboard or widgets");

	if (app === "dashboard")
		await build({
			bundle: true,
			entryPoints: [join(home, "apps/dashboard/host.mjs")],
			format: "esm",
			minify: true,
			outfile: join(output, "dashboard-host.js"),
		});
	else {
		await build({
			bundle: true,
			entryPoints: [join(home, "runtime/web-guide-preview.ts")],
			format: "esm",
			inject: [join(home, "runtime/ui/web-guide-live-recorder.ts")],
			minify: true,
			outfile: join(output, "verify-preview.js"),
		});
		await build({
			bundle: true,
			entryPoints: [join(home, "runtime/ui/web-guide-recorder.ts")],
			format: "iife",
			globalName: "UmpireRecorder",
			minify: true,
			outfile: join(output, "verify-recorder.js"),
		});
	}
	for (const resource of app === "dashboard"
		? ["dashboard"]
		: ["inspector", "setup", "work-item", "workload-summary", "verify"])
		await bundleView(resource, output);
}
async function bundleView(resource, output) {
	const view =
		resource === "work-item"
			? "dashboard"
			: resource === "verify"
				? "web-guide"
				: resource;
	const uiJS = join(output, `${resource}.js`);
	run(
		"build",
		resource === "dashboard"
			? join(home, "apps/dashboard/main.ts")
			: join(home, "runtime/ui", `${view}.ts`),
		"--target=browser",
		...(resource === "verify" ? [] : ["--minify"]),
		"--packages=bundle",
		"--outfile",
		uiJS,
	);
	const script = (await readFile(uiJS, "utf8"))
		.replaceAll(/\r\n?/g, "\n")
		.replaceAll("</script", "<\\/script");
	const scriptDigest = createHash("sha256").update(script).digest("base64");
	const css = await build({
		bundle: true,
		entryPoints: [join(home, "runtime", "ui", `${view}.css`)],
		loader: { ".webp": "dataurl", ".woff2": "dataurl" },
		write: false,
	});
	const icon = await readFile(
		join(home, "runtime", "ui", "assets", "umpire.webp"),
		"base64",
	);
	const template = (
		await readFile(join(home, "runtime", "ui", `${view}.html`), "utf8")
	).replace(
		"</head>",
		`<link rel="icon" type="image/webp" href="data:image/webp;base64,${icon}">\n</head>`,
	);
	await writeFile(
		join(output, `${resource}.html`),
		(resource === "work-item"
			? template
					.replace(
						"<title>Umpire / dashboard</title>",
						"<title>Umpire / work item</title>",
					)
					.replace(
						'<main id="dashboard"',
						'<main id="dashboard" class="inline-view"',
					)
			: template
		)
			.replace(
				"script-src 'unsafe-inline'",
				`script-src 'sha256-${scriptDigest}'`,
			)
			.replace("/*INLINE_STYLE*/", () => css.outputFiles[0].text)
			.replace("/*INLINE_SCRIPT*/", () => script),
	);
	if (resource === "dashboard") {
		// Apply the saved appearance before the standalone host bundle loads.
		const appearance = `try {
	const saved = localStorage.getItem("umpire-dashboard-appearance");
	if (saved === "light" || saved === "dark") document.documentElement.dataset.theme = saved;
} catch {}`;
		const digest = createHash("sha256").update(appearance).digest("base64");
		const standalone = template
			.replace(
				'<html lang="en">',
				'<html lang="en" data-initial-tool="INITIAL_DASHBOARD_TOOL" data-project="INITIAL_PROJECT_PATH">',
			)
			.replace(
				"script-src 'unsafe-inline'",
				`script-src 'self' 'sha256-${digest}'`,
			)
			.replace("<style>", () => `<script>${appearance}</script>\n  <style>`)
			.replace("connect-src 'none'", "connect-src 'self'")
			.replace(
				'<script type="module">/*INLINE_SCRIPT*/</script>',
				'<script type="module" src="/host.js"></script>',
			)
			.replace("/*INLINE_STYLE*/", () => css.outputFiles[0].text);
		await writeFile(join(output, "standalone.html"), standalone);
	}
	await rm(uiJS);
}
if (import.meta.main) {
	const app = process.argv[2];
	if (!["cli", "mcp", "dashboard", "widgets"].includes(app))
		throw new Error("Select cli, mcp, dashboard or widgets");
	await buildApp(app, join(home, "dist/apps", app), readSourceRevision());
}
