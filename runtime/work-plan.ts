import {
	type Assignment,
	identifier,
	sha,
	text,
} from "@umpire/contracts/contracts";
import { z } from "zod";

import { inspectHint, suggestFeature } from "./fast-path.ts";
import { type NativeChecks, nativeChecks } from "./native-checks.ts";
import { projectRoot } from "./project-config.ts";
import { findTasks, taskQuery } from "./task-discovery.ts";
import { readLibrary } from "./verification-library.ts";

export const workPlanSchema = z.strictObject({
	advisoryQuestion: text.optional(),
	comparisonBase: sha.optional(),
	componentDirectory: z.string().min(1).max(4096).optional(),
	criterionId: identifier,
	entryPoints: z.array(z.string().min(1).max(1024)).max(64).optional(),
	environment: identifier.optional(),
	evidenceQuestion: text.optional(),
	externalQuestion: text.optional(),
	inspect: inspectHint.optional(),
	projectReviewQuestion: text.optional(),
	risks: z
		.array(
			z.enum([
				"shared-contract",
				"access",
				"migration",
				"component-interaction",
			]),
		)
		.max(4),
	surface: z.enum(["web", "other"]).optional(),
	taskQuery: taskQuery.optional(),
	unknownOwner: z.boolean(),
	work: z.enum(["feature", "bug-fix", "maintenance"]),
});

export async function planForComponent(input: z.infer<typeof workPlanSchema>) {
	const {
		componentDirectory,
		taskQuery,
		inspect,
		comparisonBase,
		environment,
	} = input;
	if (
		(taskQuery || inspect || comparisonBase || environment) &&
		!componentDirectory
	)
		throw new Error("Select a componentDirectory for task lookup.");
	const root =
		componentDirectory && (taskQuery || inspect)
			? await projectRoot(componentDirectory)
			: undefined;
	const matches =
		root && taskQuery ? await findTasks(root, taskQuery) : undefined;
	let pin = inspect;
	const selected = matches?.filter((item) => item.reason === "task ID");
	if (root && selected?.length === 1 && selected[0]) {
		const db = await readLibrary(root);
		try {
			const saved = db?.bug(selected[0].id)?.recipe;
			if (saved) {
				const { label, role, testId } = saved.pin;
				pin ??= { label, pathname: saved.pathname, role, testId };
				selected[0].title = "Inspect finding";
				selected[0].excerpt = undefined;
			}
		} finally {
			db?.close();
		}
	}
	const featureCheck = root
		? await suggestFeature(
				root,
				taskQuery ?? "",
				pin,
				comparisonBase,
				environment,
			)
		: undefined;
	return {
		...(featureCheck && { featureCheck }),
		...planWork(
			input,
			componentDirectory ? await nativeChecks(componentDirectory) : undefined,
		),
		...(matches && { taskMatches: matches }),
	};
}

// Plan one criterion at a time. The host binds the suggested assignments to the actual run and source freeze.
export function planWork(
	input: z.infer<typeof workPlanSchema>,
	native?: NativeChecks,
) {
	const { criterionId } = input;
	const checks = {
		"bug-fix":
			"Verify the defect on the original revision and run the same check on the fix. For security-sensitive defects, use source inspection or safe local fixture assertions.",
		feature: "Observe the supported user action and its expected result.",
		maintenance: "Compare the public behavior before and after the change.",
	};
	const investigations: {
		role: Assignment["role"];
		question: string;
		decision: NonNullable<Assignment["decision"]>;
	}[] = [];
	function investigate(
		role: Assignment["role"],
		question: string,
		required = true,
	) {
		investigations.push({
			decision: {
				before: "implementing",
				criterionId,
				id: required ? role : "background-research",
				interaction: "one-shot",
				required,
			},
			question,
			role,
		});
	}
	if (input.unknownOwner)
		investigate(
			"scout",
			"Which supported entry point and callers own this behavior?",
		);
	if (input.externalQuestion) investigate("researcher", input.externalQuestion);
	if (input.evidenceQuestion)
		investigate("evidence-checker", input.evidenceQuestion);

	if (input.advisoryQuestion)
		investigate("researcher", input.advisoryQuestion, false);

	const riskChecks = {
		access:
			"Exercise permitted and denied access through the direct entry point. Check a change of identity or tenant where applicable.",
		"component-interaction":
			"Exercise the user action across the combined components after integration.",
		migration:
			"Read existing data after migration. Check interrupted execution and retry where supported.",
		"shared-contract":
			"Exercise each affected consumer through its supported entry point.",
	};
	const needsReview = input.risks.length > 0 || !!input.projectReviewQuestion;
	// Classify the criterion's supported consumers. A shared extension such as TSX can also target native apps.
	const web =
		input.surface === "web" ||
		(input.surface === undefined &&
			input.entryPoints?.some((path) =>
				/\.(?:html?|xhtml|vue|svelte|astro|cshtml|razor|css|html\.(?:erb|eex|heex|twig)|blade\.php|web\.[jt]sx?)$/i.test(
					path,
				),
			));
	const browserTargets =
		native?.checks.filter((c) =>
			["cypress", "playwright"].includes(c.runner ?? ""),
		) ?? [];
	const browserRunners = [...new Set(browserTargets.map((c) => c.runner))];
	const browserRunner = native
		? browserRunners.length === 1 && !native.incomplete
			? browserRunners[0]
			: "project-selection-required"
		: "playwright";
	return {
		...(native && { native }),
		...(native &&
			input.risks.includes("shared-contract") && {
				affectedCheck:
					"In the trusted workspace run native-checks --root ABS_COMPONENT --base CI_BASE_SHA, then exercise its affected consumers or broader native suites.",
			}),
		boundaryChecks: [...new Set(input.risks)].map((risk) => riskChecks[risk]),
		criterionId,
		...(web && {
			e2e: { runner: browserRunner, skill: "umpire:verify", surface: "web" },
		}),
		handoff:
			"Collect the due decisions. Check the current evidence, receipts and ownership.",
		implementation:
			"The lead owns the change unless an authorized worker acquires its own claim.",
		investigations,
		review: needsReview
			? {
					decision: {
						before: "integrating",
						criterionId,
						id: "review",
						interaction: "follow-up",
						required: true,
						review: true,
					},
					freeze:
						"Record the producer identity in independentReview on the required criterion.",
					question:
						input.projectReviewQuestion ??
						"Which supported behavior could still fail with the current passing checks?",
					role: "evidence-checker",
				}
			: {
					question:
						"Does the observed behavior meet the criterion at this revision?",
					role: "lead",
				},
		verification: web
			? `${checks[input.work]} Use umpire:verify to exercise the browser journey and record its project recipe before human review.`
			: checks[input.work],
	};
}
