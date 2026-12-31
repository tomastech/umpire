import { spawnSync } from "node:child_process";
import { isAbsolute, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { deliveryMode, requestMode } from "@umpire/contracts/contracts";
import { type ActionRecord, deploymentLink } from "@umpire/contracts/widgets";
import { startBrowserDashboard } from "@umpire/dashboard-server";
import { z } from "zod";
import { assistCommand, modelCommand } from "./assistance.ts";
import { runFlow } from "./delivery/flow-cli.mjs";
import { publishPullRequest } from "./direct-publish.ts";
import {
	featureMap,
	improve,
	learnSymptom,
	printMap,
	queryFastPath,
	resolveFastPath,
} from "./fast-path.ts";
import { formalCommand } from "./formal-results.ts";
import { hostSetup, hostUsage } from "./host-setup.ts";
import { bindJournal, boundJournal, journalDirectory } from "./journal.ts";
import { nativeChecks } from "./native-checks.ts";
import { prVerification } from "./pr-verification.ts";
import { preferencesCommand } from "./preferences.ts";
import { doctor, hostWriteStatus } from "./prerequisites.ts";
import { processEnvironment, runProcess } from "./process.ts";
import {
	projectRoot,
	readConfig,
	SetupError,
	trackerSchema,
} from "./project-config.ts";
import { projectProfile } from "./project-profile.ts";
import { runProjectSetup } from "./project-setup.ts";
import {
	projectStarter,
	starterPresets,
	workspaceStarter,
} from "./project-starter.ts";
import { PublicationError } from "./publication.ts";
import { publicationCheck } from "./publication-cli.ts";
import { Runtime } from "./service.ts";
import { startSetup } from "./setup-http.ts";
import { trackingCommand, worktreeCommand } from "./tracking-cli.ts";
import { githubOperator } from "./tracking-github.ts";
import {
	TrackingError,
	TrackingStore,
	trackingSource,
} from "./tracking-store.ts";
import { executeRecipe, probeRecipe } from "./verification.ts";
import { verificationCommand } from "./verification-plan.ts";
import { verifyLocal } from "./verify-local.ts";
import { verifyCommand } from "./web-guide.ts";
import { dashboardVerification } from "./web-guide-dashboard.ts";
import { readWorkloadSummary } from "./workload-summary.ts";

export { setup } from "./project-setup.ts";
export { verifyUsage } from "./web-guide.ts";
export { hostUsage };
export async function hook(input: unknown) {
	const event = z
		.object({
			hook_event_name: z.enum([
				"SessionStart",
				"SubagentStart",
				"SubagentStop",
				"PreCompact",
				"Stop",
				"Interrupt",
			]),
		})
		.parse(input).hook_event_name;
	return {
		systemMessage:
			event === "SessionStart"
				? "Umpire: on the first request in an active project, check pendingActions and surface any outstanding requests with umpire_pending_actions before resuming. Startup does not grant permission."
				: event === "Interrupt"
					? "Umpire interrupted: account for owned processes and preserve operation readback before handoff."
					: "Umpire: preserve the current checkpoint, evidence revision and claim handoff at this phase. A hook grants no authority.",
	};
}
async function main() {
	const args = process.argv.slice(2);
	if (args[0] === "actions") {
		const { values } = parseArgs({
			args: args.slice(1),
			options: { root: { type: "string" } },
		});
		if (!values.root || !isAbsolute(values.root))
			throw new TrackingError("Select an absolute project root.");
		const { primary } = await trackingSource(await projectRoot(values.root));
		const store = await TrackingStore.openReadOnly(primary);
		try {
			const { actions, recent } = store?.actions() ?? {
				actions: [],
				recent: [],
			};
			const printable = (a: ActionRecord) => ({ ...a, url: deploymentLink(a) });
			console.log(
				JSON.stringify(
					{ actions: actions.map(printable), recent: recent.map(printable) },
					null,
					2,
				),
			);
		} finally {
			store?.close();
		}
		return;
	}
	if (args[0] === "sync") {
		const { syncCommand } = await import("./peer-sync/command.ts");
		return syncCommand(args.slice(1));
	}
	if (
		args[0] === "onboard" ||
		(args[0] === "doctor" &&
			args.some((arg) => arg === "--host" || arg.startsWith("--host=")))
	)
		return hostSetup(args.slice(1), args[0]);
	if (
		args[0] === "setup" &&
		args[1] !== "delivery" &&
		(args.length === 1 ||
			args[1] === "--help" ||
			args.some((arg) => arg === "--host" || arg.startsWith("--host=")))
	)
		return hostSetup(args.slice(1));
	if (args[0] === "flow" || (args[0] === "setup" && args[1] === "delivery")) {
		return runFlow(
			args,
			fileURLToPath(
				new URL(
					args[0] === "setup" && import.meta.url.endsWith("/cli.ts")
						? "./delivery/"
						: "../scripts/",
					import.meta.url,
				),
			),
		);
	}
	if (args[0] === "assist" || args[0] === "model") {
		console.log(
			JSON.stringify(
				await (args[0] === "assist" ? assistCommand : modelCommand)(
					args.slice(1),
				),
				null,
				2,
			),
		);
		return;
	}
	if (args[0] === "publication-check") {
		const result = await publicationCheck(args.slice(1));
		console.log(JSON.stringify({ checked: true, ...result }));
		return;
	}
	if (args[0] === "formal-check") {
		console.log(JSON.stringify(await formalCommand(args.slice(1))));
		return;
	}
	if (args[0] === "verify") {
		await verifyCommand(args.slice(1));
		return;
	}
	if (args[0] === "pr-verification") {
		await prVerification(args.slice(1));
		return;
	}
	if (args[0] === "publish-pr") {
		console.log(JSON.stringify(await publishPullRequest(args.slice(1))));
		return;
	}
	if (args[0] === "preferences") {
		console.log(
			JSON.stringify(await preferencesCommand(args.slice(1)), null, 2),
		);
		return;
	}
	if (args[0] === "dashboard") {
		const { values } = parseArgs({
			args: args.slice(1),
			options: {
				port: { type: "string" },
				project: { type: "string" },
				projects: { type: "boolean" },
				root: { type: "string" },
			},
		});
		if (
			values.projects &&
			(values.project !== undefined || values.root !== undefined)
		)
			throw new SetupError("Choose --projects, --project or --root.");
		let initialProject = values.project;
		if (
			initialProject === undefined &&
			values.root === undefined &&
			!values.projects
		)
			initialProject = await projectRoot(process.cwd());
		const runtimeDirectory = fileURLToPath(
			new URL(
				import.meta.url.endsWith(".ts") ? "../dist/plugin/runtime/" : "./",
				import.meta.url,
			),
		);
		const verification = dashboardVerification();
		const dashboard = await startBrowserDashboard({
			editable: true,
			initialProject,
			port: values.port ?? 4173,
			project: values.root,
			runtimeDirectory,
			verification,
		});
		console.log(`Umpire dashboard: ${dashboard.url}`);
		for (const signal of ["SIGTERM", "SIGINT"] as const)
			process.once(signal, () => {
				verification.close();
				void dashboard.close();
			});
		return;
	}
	if (args[0] === "github-operator") {
		const { values } = parseArgs({
			args: args.slice(1),
			options: { root: { type: "string" } },
		});
		if (!values.root)
			throw new SetupError("Select a project with github-operator --root ABS.");
		console.log(
			JSON.stringify({
				login: await githubOperator(await projectRoot(values.root)),
			}),
		);
		return;
	}
	const helper = new Map([
		["claim", "claim.mjs"],
		["migrate-claims", "migrate_claims.mjs"],
		["snapshot", "gh_snapshot.mjs"],
		["project-update-plan", "project_update_plan.mjs"],
		["delivery-proof", "delivery_proof.mjs"],
	]).get(args[0]);
	if (helper) {
		const path = fileURLToPath(
			new URL(`../scripts/${helper}`, import.meta.url),
		);
		const child = spawnSync(
			process.execPath,
			["--no-env-file", path, ...args.slice(1)],
			{
				env: processEnvironment(),
				stdio: "inherit",
				// The proof owns its bounded wait and subsequent provider readback.
				timeout: helper === "delivery_proof.mjs" ? undefined : 180000,
			},
		);
		if (child.error)
			throw new SetupError(
				"Helper did not complete. Read back before retrying.",
			);
		process.exitCode = child.status ?? 1;
		return;
	}
	const observer = new Map([
		["merge-queue", "merge_queue.mjs"],
		["rollout", "rollout_evidence.mjs"],
		["pilot", "pilot_report.mjs"],
	]).get(args[0]);
	if (observer) {
		const { values } = parseArgs({
			args: args.slice(1),
			options: { plan: { type: "string" } },
		});
		if (!values.plan || !isAbsolute(values.plan))
			throw new SetupError("Select an absolute JSON plan path with --plan.");
		const output = await runProcess(
			"bun",
			[
				"--no-env-file",
				fileURLToPath(new URL(`../scripts/${observer}`, import.meta.url)),
				"--plan",
				values.plan,
			],
			{ cwd: process.cwd(), timeoutMs: 180000 },
		);
		console.log(output);
		return;
	}
	if (args[0] === "worktree") {
		const output = await worktreeCommand(args.slice(1));
		console.log(output);
		if (output.startsWith("{") && JSON.parse(output).status === "blocked")
			process.exitCode = 1;
		return;
	}
	if (args[0] === "starter") {
		const { values } = parseArgs({
			args: args.slice(1),
			options: {
				apply: { default: false, type: "boolean" },
				preset: { type: "string" },
				revision: { type: "string" },
				root: { type: "string" },
				template: { type: "string" },
			},
		});
		const preset = z
			.enum(starterPresets)
			.safeParse(values.preset ?? "workspace");
		if (
			!values.root ||
			(values.template === undefined) !== (values.revision === undefined) ||
			(values.preset !== undefined && values.template !== undefined) ||
			!preset.success
		)
			throw new SetupError(
				"Use starter --root ABS_EMPTY [--preset workspace|angular|react | --template ABS_CHECKOUT --revision FULL_COMMIT] [--apply]",
			);
		console.log(
			JSON.stringify(
				values.template !== undefined && values.revision !== undefined
					? await projectStarter(
							values.root,
							values.template,
							values.revision,
							values.apply,
						)
					: await workspaceStarter(values.root, preset.data, values.apply),
				null,
				2,
			),
		);
		return;
	}
	if (args[0] === "native-checks") {
		const { values } = parseArgs({
			args: args.slice(1),
			options: { base: { type: "string" }, root: { type: "string" } },
		});
		if (!values.root)
			throw new Error("Use native-checks --root ABS_COMPONENT [--base SHA]");
		console.log(
			JSON.stringify(await nativeChecks(values.root, values.base), null, 2),
		);
		return;
	}
	if (args[0] === "track") {
		console.log(JSON.stringify(await trackingCommand(args.slice(1)), null, 2));
		return;
	}
	if (args[0] === "summary") {
		const { values } = parseArgs({
			args: args.slice(1),
			options: { root: { type: "string" } },
		});
		if (!values.root)
			throw new TrackingError("Use summary --root ABS_PROJECT.");
		console.log(
			JSON.stringify(
				await readWorkloadSummary(await projectRoot(values.root)),
				null,
				2,
			),
		);
		return;
	}
	if (args[0] === "improve") {
		const { values } = parseArgs({
			args: args.slice(1),
			options: {
				apply: { default: false, type: "boolean" },
				learn: { type: "string" },
				reviewed: { type: "string" },
				root: { type: "string" },
				symptom: { type: "string" },
			},
		});
		if (!values.root)
			throw new Error(
				"Use improve --root ABS [--apply] with one candidate on stdin.",
			);
		if (
			values.learn !== undefined ||
			values.symptom !== undefined ||
			values.reviewed !== undefined
		) {
			if (
				values.apply !== (values.reviewed !== undefined) ||
				!values.learn ||
				!values.symptom
			)
				throw new Error(
					"Use improve --root ABS --learn ID --symptom TEXT [--apply --reviewed DIGEST].",
				);
			console.log(
				JSON.stringify(
					await learnSymptom(
						values.root,
						values.learn,
						values.symptom,
						values.reviewed,
					),
					null,
					2,
				),
			);
			return;
		}
		const chunks: Buffer[] = [];
		let size = 0;
		for await (const chunk of process.stdin) {
			size += chunk.length;
			if (size > 64 * 1024) throw new Error("Candidate is too large.");
			chunks.push(chunk);
		}
		const result = await improve(
			values.root,
			JSON.parse(Buffer.concat(chunks).toString("utf8")),
			values.apply,
		);
		console.log(JSON.stringify(result, null, 2));
		return;
	}
	if (args[0] === "feature-map") {
		const { values } = parseArgs({
			args: args.slice(1),
			options: {
				base: { type: "string" },
				check: { type: "boolean" },
				markdown: { type: "boolean" },
				root: { type: "string" },
			},
		});
		if (!values.root)
			throw new Error(
				"Use feature-map --root ABS [--base SHA] [--markdown] [--check]",
			);
		const map = await featureMap(values.root, values.base);
		console.log(values.markdown ? printMap(map) : JSON.stringify(map, null, 2));
		if (
			values.check &&
			(!map.features.length ||
				map.unmapped.length ||
				map.features.some((item) => item.reason || item.conflicts.length))
		)
			process.exitCode = 1;
		return;
	}
	if (args[0] === "fast-path") {
		const { values } = parseArgs({
			args: args.slice(1),
			options: {
				base: { type: "string" },
				control: { type: "string" },
				environment: { type: "string" },
				feature: { type: "string" },
				id: { type: "string" },
				origin: { type: "string" },
				query: { type: "string" },
				root: { type: "string" },
			},
		});
		if (
			!values.root ||
			[values.id, values.control, values.query].filter((v) => v !== undefined)
				.length !== 1 ||
			values.query === "" ||
			values.id === "" ||
			values.control === "" ||
			(values.feature && !values.control)
		)
			throw new Error(
				"Use fast-path --root ABS (--id ID | --control NAME [--feature NAME] | --query REPORT) [--origin ORIGIN] [--base SHA] [--environment NAME]",
			);
		console.log(
			JSON.stringify(
				values.query
					? await queryFastPath(
							values.root,
							values.query,
							values.base,
							values.environment,
							values.origin,
						)
					: await resolveFastPath(
							values.root,
							values.id ?? {
								control: values.control ?? "",
								feature: values.feature,
							},
							values.origin,
							values.base,
							values.environment,
						),
				null,
				2,
			),
		);
		return;
	}
	if (args[0] === "verify-local" || args[0] === "verification-plan") {
		const result = await (args[0] === "verify-local"
			? verifyLocal
			: verificationCommand)(args.slice(1));
		console.log(JSON.stringify(result, null, 2));
		if ("pass" in result && !result.pass) process.exitCode = 1;
		return;
	}
	if (args[0] === "probe-recipe") {
		const { values } = parseArgs({
			args: args.slice(1),
			options: {
				base: { type: "string" },
				environment: { type: "string" },
				expect: { type: "string" },
				recipe: { type: "string" },
				root: { type: "string" },
				scenario: { type: "string" },
			},
		});
		if (!values.root || !values.recipe || values.expect === undefined)
			throw new Error(
				"Use probe-recipe --root ABS --recipe ID --expect VALUE [--scenario ID] [--base SHA]",
			);
		const result = await probeRecipe(
			values.root,
			values.recipe,
			values.expect,
			values.scenario,
			values.environment,
			values.base,
		);
		console.log(JSON.stringify(result, null, 2));
		if (!result.pass) process.exitCode = 1;
		return;
	}
	if (args[0] === "verify-recipe") {
		const { values } = parseArgs({
			args: args.slice(1),
			options: {
				baseline: { type: "string" },
				criterion: { type: "string" },
				journal: { type: "string" },
				run: { type: "string" },
			},
		});
		const directory = await boundJournal(
			journalDirectory(
				values.journal ? { UMPIRE_DATA_DIR: values.journal } : process.env,
			),
		);
		if (!values.run || !values.criterion)
			throw new Error("Select a run and criterion");
		const result = await executeRecipe(
			directory,
			values.run,
			values.criterion,
			values.baseline,
		);
		console.log(JSON.stringify(result, null, 2));
		if (!result.pass) process.exitCode = 1;
		return;
	}
	if (args[0] === "profile") {
		if (
			args[1] !== "--root" ||
			!args[2] ||
			args.length > 4 ||
			(args.length === 4 && args[3] !== "--apply")
		)
			throw new Error("Use profile --root ABS [--apply]");
		const profile = await projectProfile(args[2], args[3] === "--apply");
		process.stdout.write(`${JSON.stringify(profile, null, 2)}\n`);
		return;
	}
	if (args[0] === "bind-journal") {
		if (
			args.length !== 5 ||
			args[1] !== "--plugin-runs" ||
			args[3] !== "--previous-runs"
		)
			throw new Error("Use bind-journal --plugin-runs ABS --previous-runs ABS");
		await bindJournal(args[2], args[4]);
		process.stdout.write(
			"Existing delivery journal bound. Reopen the plugin and verify a known run.\n",
		);
		return;
	}
	if (args[0] === "hook") {
		let data = "";
		for await (const chunk of process.stdin) {
			data += chunk.toString();
			if (Buffer.byteLength(data) > 16384) throw new Error("Hook input limit");
		}
		process.stdout.write(`${JSON.stringify(await hook(JSON.parse(data)))}\n`);
		return;
	}
	if (args[0] === "capabilities") {
		const runtime = new Runtime(
			fileURLToPath(new URL("../scripts/", import.meta.url)),
		);
		process.stdout.write(
			`${JSON.stringify(await runtime.capabilities(), null, 2)}\n`,
		);
		return;
	}
	if (args[0] === "setup-ui") {
		if (args.length !== 3 || args[1] !== "--root" || !args[2])
			throw new Error("Use setup-ui --root ABS");
		await startSetup(args[2]);
		return;
	}
	if (args[0] === "doctor") {
		const { values } = parseArgs({
			args: args.slice(1),
			options: {
				"delivery-mode": { type: "string" },
				"host-writes": { type: "string" },
				request: { type: "string" },
				root: { type: "string" },
				tracker: { type: "string" },
				workflow: { type: "string" },
			},
		});
		const root = await projectRoot(values.root ?? process.cwd());
		const saved = await readConfig(join(root, ".umpire"));
		const tracker = trackerSchema.safeParse(
			values.tracker ?? saved?.tracker ?? "local",
		);
		if (!tracker.success)
			throw new SetupError("Select a tracker before checking this machine.");
		const request = requestMode.optional().parse(values.request);
		const host = hostWriteStatus.parse(values["host-writes"] ?? "unverified");
		const report = await doctor(
			root,
			tracker.data,
			saved?.workflows,
			host,
			request,
			deliveryMode.optional().parse(values["delivery-mode"]),
			values.workflow,
		);
		if (values.workflow !== undefined) {
			const workflow = report.workflows[values.workflow];
			const steps = report.checks.filter((check) =>
				workflow.pending.includes(check.id),
			);
			if (workflow.pending.includes("workflow-disabled"))
				steps.push({
					id: "workflow-disabled",
					remedy:
						"Run project setup to select and approve this GitHub workflow.",
					status: "blocked",
					use: values.workflow,
				});
			console.log(
				JSON.stringify(
					{
						workflow: values.workflow,
						...workflow,
						steps,
						...((values.workflow === "delivery" ||
							values.workflow === "standalone-delivery") && {
							prLifecycle: ["manual", "automatic"],
						}),
					},
					null,
					2,
				),
			);
		} else console.log(JSON.stringify(report, null, 2));
		return;
	}
	if (args[0] !== "setup")
		throw new SetupError(
			"Use setup --root ABS, doctor --root ABS, or capabilities.",
		);
	const result = await runProjectSetup(args.slice(1));
	console.log(JSON.stringify(result, null, 2));
	if ("blocked" in result && result.blocked) process.exitCode = 1;
}
export function runCLI() {
	return main().catch((error: unknown) => {
		process.stderr.write(
			error instanceof SetupError ||
				error instanceof TrackingError ||
				error instanceof PublicationError
				? `${error.message}\n`
				: "Umpire command rejected. Check the selected root, file type and size, arguments, or setup conflicts.\n",
		);
		process.exitCode = 1;
	});
}
if (import.meta.main) void runCLI();
