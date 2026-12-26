import { createHash } from "node:crypto";
import { realpath } from "node:fs/promises";
import { basename, dirname, isAbsolute, join, relative, sep } from "node:path";
import { sha } from "@umpire/contracts/contracts";
import { z } from "zod";
import { componentWorkflow } from "./component-workflow.ts";
import { runProcess } from "./process.ts";
import { projectRoot } from "./project-config.ts";
import { readBoundedText, readProjectFile } from "./project-profile.ts";

const name = z
	.string()
	.min(1)
	.max(200)
	.regex(/^[\w@][\w@./:-]*$/);
const path = z.string().min(1).max(512);
const profileSchema = z.strictObject({
	consumers: z
		.array(
			z.strictObject({
				covers: z.array(path).min(1).max(100),
				project: name,
				target: name,
			}),
		)
		.max(100)
		.default([]),
	graphInputsReviewed: z.boolean().default(false),
	operations: z
		.array(
			z.strictObject({
				humanOnly: z.array(path).max(32).default([]),
				operation: name,
				owner: path.optional(),
				skills: z.array(path).min(1).max(32),
			}),
		)
		.max(32)
		.default([]),
});
function runner(description: string) {
	return description
		.match(
			/\b(cypress|playwright|swift|percy|chromatic|storybook|vitest|jest|eslint|detox|xcodebuild)\b/i,
		)?.[1]
		.toLowerCase();
}
function verificationTarget(target: string) {
	if (/^verify[:_-](lean|tla|tlc|operations)$/i.test(target)) return true;
	return /^(?:build|test|e2e|lint|typecheck|check|visual|visreg|percy|chromatic|storybook)(?:$|[:_-](?:unit|ci|e2e|visual|test|web|mobile)$)/i.test(
		target,
	);
}
export async function installedNx(root: string) {
	const nxPackage = await realpath(join(root, "node_modules/nx"));
	const manifest = JSON.parse(
		await readBoundedText(join(root, "package.json"), 256 * 1024),
	);
	const declared = manifest.devDependencies?.nx ?? manifest.dependencies?.nx;
	const installed = JSON.parse(
		await readBoundedText(
			join(root, "node_modules", "nx", "package.json"),
			128 * 1024,
		),
	);
	if (
		typeof declared !== "string" ||
		declared !== installed.version ||
		!/^\d+\.\d+\.\d+(?:-[\w.-]+)?$/.test(declared)
	)
		throw new Error();
	const bin =
		typeof installed.bin === "string" ? installed.bin : installed.bin?.nx;
	if (typeof bin !== "string" || !bin || isAbsolute(bin)) throw new Error();
	const executable = await realpath(join(nxPackage, bin));
	const pathFromPackage = relative(nxPackage, executable);
	if (
		!pathFromPackage ||
		pathFromPackage.split(sep)[0] === ".." ||
		isAbsolute(pathFromPackage)
	)
		throw new Error();
	return {
		executable,
		relativeBin: `node_modules/nx/${pathFromPackage.split(sep).join("/")}`,
	};
}
export async function nativeChecks(directory: string, base?: string) {
	const root = await projectRoot(directory);
	const inventory = await componentWorkflow(root, directory);
	const hash = createHash("sha256");
	const contents = new Map<string, string>();
	let incomplete = inventory.incomplete;
	let bytes = 0;
	for (const file of Object.values(inventory.sources).flat().sort()) {
		if (bytes > 8 * 1024 * 1024) {
			incomplete = true;
			break;
		}
		// Lockfiles are inputs to the installed graph, not workflow instructions.
		if (/(?:\.lock|lock\.yaml|lock\.json)$/.test(file)) continue;
		try {
			const content = await readBoundedText(join(root, file), 256 * 1024);
			hash.update(JSON.stringify([file, content]));
			bytes += Buffer.byteLength(content);
			contents.set(file, content);
		} catch {
			incomplete = true;
		}
	}
	const humanOnly = new Set<string>();
	for (const skill of inventory.sources.skills) {
		if (basename(skill) !== "SKILL.md") continue;
		const policyPath = join(root, dirname(skill), "agents/openai.yaml");
		try {
			if ((await realpath(policyPath)) !== policyPath) throw new Error();
			const policy = await readBoundedText(policyPath, 32 * 1024);
			hash.update(JSON.stringify([skill, policy]));
			// Unrecognized policy syntax needs explicit selection as well.
			if (
				/allow_implicit_invocation/.test(policy) &&
				!/^\s+allow_implicit_invocation:\s*true\s*(?:#.*)?$/m.test(policy)
			)
				humanOnly.add(skill);
		} catch (error) {
			if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
				incomplete = true;
				humanOnly.add(skill);
			}
		}
	}
	const profile =
		(await readProjectFile(join(root, ".umpire"), "project.md")) ?? "";
	const blocks = [
		...profile.matchAll(/^```umpire-native\r?\n([\s\S]*?)^```[ \t]*\r?$/gm),
	];
	if (blocks.length > 1)
		throw new Error("Expected at most one umpire-native block");
	const mapping = profileSchema.parse(
		blocks.length ? JSON.parse(blocks[0][1]) : {},
	);
	hash.update(JSON.stringify(mapping));
	const checks: {
		source: string;
		target: string;
		runner?: string;
		cwd: string;
	}[] = [];
	const configurations = [...inventory.sources.configuration].reverse();
	const nxFile = configurations.find((f) => basename(f) === "project.json");
	const pkg = configurations.find((f) => basename(f) === "package.json");
	for (const file of [nxFile, pkg]) {
		const content = file && contents.get(file);
		if (!file || !content) continue;
		try {
			const data = JSON.parse(content);
			const isNx = file === nxFile;
			for (const [target, spec] of Object.entries(
				(isNx ? data.targets : data.scripts) ?? {},
			)) {
				if (!name.safeParse(target).success || !verificationTarget(target))
					continue;
				if (isNx && !name.safeParse(data.name).success) continue;
				if (!isNx && nxFile && dirname(file) !== dirname(nxFile)) continue;
				const identity = runner(JSON.stringify(spec)) ?? runner(target);
				checks.push({
					cwd: dirname(file),
					runner: identity,
					source: file,
					target: isNx ? `${data.name}:${target}` : target,
				});
			}
		} catch {
			incomplete = true;
		}
	}
	const makefile = configurations.find((file) => basename(file) === "Makefile");
	const nearest = configurations.find(
		(file) => file === pkg || file === nxFile || file === makefile,
	);
	if (makefile && nearest && dirname(nearest) === dirname(makefile)) {
		const rules = contents.get(makefile) ?? "";
		for (const target of new Set(
			[...rules.matchAll(/^([\w.-]+)[ \t]*:(?!=)/gm)]
				.map((m) => m[1])
				.filter(verificationTarget),
		))
			checks.push({
				cwd: dirname(makefile),
				runner: "make",
				source: makefile,
				target: `make ${target}`,
			});
	}
	const guides = inventory.sources.instructions
		.map((f) => contents.get(f) ?? "")
		.join("\n");
	const skills = inventory.sources.skills.filter(
		(f) =>
			guides.includes(f) ||
			(basename(f) === "SKILL.md" && guides.includes(dirname(f))),
	);
	if (
		new Set(mapping.operations.map((op) => op.operation)).size !==
		mapping.operations.length
	)
		throw new Error("Duplicate native operation ownership");
	const owners = [...mapping.operations];
	const hasPublishOwnerPolicy = owners.some(
		(op) => op.operation === "publish-pr",
	);
	if (!hasPublishOwnerPolicy) {
		const claims = inventory.sources.skills.filter((skill) => {
			const content = contents.get(skill) ?? "";
			const description = content.match(/^description:[^\n]+/m)?.[0] ?? "";
			return /(?:publish|open|create|submit)(?:s|ing)?[\s_-]+(?:a[\s_-]+)?(?:pull[\s_-]+requests?|prs?)\b/i.test(
				`${dirname(skill)} ${description}`,
			);
		});
		if (claims.length)
			owners.push({ humanOnly: [], operation: "publish-pr", skills: claims });
	}
	const operations = owners.map((op) => {
		const candidates = op.skills.filter(
			(s) => contents.has(s) && inventory.sources.skills.includes(s),
		);
		const owner =
			op.owner ??
			(op.skills.length === 1 &&
			(op.operation !== "publish-pr" || hasPublishOwnerPolicy)
				? op.skills[0]
				: undefined);
		if (
			!owner ||
			!candidates.includes(owner) ||
			candidates.length !== op.skills.length ||
			incomplete
		)
			return { candidates, operation: op.operation, state: "unresolved" };
		const human =
			op.humanOnly.includes(owner) ||
			humanOnly.has(owner) ||
			/^disable-model-invocation:\s*true\s*$/m.test(contents.get(owner) ?? "");
		return {
			candidates,
			operation: op.operation,
			owner,
			state: human ? "requires-user" : "selected",
		};
	});
	const result = {
		checks,
		component: inventory.component,
		fingerprint: hash.digest("hex"),
		incomplete,
		operations,
		skills,
	};
	if (base === undefined) return result;
	let selected = mapping.consumers;
	let reason =
		"Use all configured consumer suites until the affected graph and its inputs are verified.";
	let mode: "broader" | "affected" = "broader";
	let head: string | undefined;
	const git = (...args: string[]) =>
		runProcess("git", args, { cwd: root, localGitOnly: true });
	try {
		if (
			!sha.safeParse(base).success ||
			incomplete ||
			!mapping.graphInputsReviewed ||
			!selected.length
		)
			throw new Error();
		head = await git("rev-parse", "HEAD");
		if (head.length !== base.length) throw new Error();
		await git("merge-base", "--is-ancestor", base, head);
		if (await git("status", "--porcelain")) throw new Error();
		const { executable } = await installedNx(root);
		const nxShow = (...args: string[]) =>
			runProcess("node", [executable, "show", ...args, "--json"], {
				cwd: root,
				env: { NX_DAEMON: "false", NX_INTERACTIVE: "false" },
				maxBytes: 1024 * 1024,
				timeoutMs: 30000,
			});
		const projects = z
			.array(name)
			.parse(
				JSON.parse(
					await nxShow(
						"projects",
						"--affected",
						`--base=${base}`,
						`--head=${head}`,
					),
				),
			);
		const affected = selected.filter((r) => projects.includes(r.project));
		if (!affected.length) throw new Error();
		for (const project of new Set(affected.map((r) => r.project))) {
			const metadata = JSON.parse(await nxShow("project", project));
			if (
				metadata.name !== project ||
				affected.some(
					(r) =>
						r.project === project &&
						!Object.hasOwn(metadata.targets ?? {}, r.target),
				)
			)
				throw new Error();
		}
		if (
			(await git("status", "--porcelain")) ||
			(await git("rev-parse", "HEAD")) !== head
		)
			throw new Error();
		selected = affected;
		mode = "affected";
		reason = "Pinned workspace Nx resolved the affected consumer targets.";
	} catch {
		/* A missing graph or unresolved input widens verification. */
	}
	return {
		...result,
		affected: { base, consumers: selected, head, mode, reason },
	};
}
export type NativeChecks = Awaited<ReturnType<typeof nativeChecks>>;
