import { sha } from "@umpire/contracts/contracts";
import { checkpoints, type GuideSession } from "@umpire/contracts/web-guide";
import {
	type ActionRecord,
	type ActionRequest,
	type ActionResponse,
	actionTitle,
	deploymentLink,
	isPending,
} from "@umpire/contracts/widgets";
import { z } from "zod";
import { githubRemoteRepository } from "./github-remote.ts";
import { runProcess } from "./process.ts";
import { requiresPublicationReview } from "./publication.ts";
import { githubApi } from "./tracking-github.ts";
import { remoteTextFlagged } from "./tracking-review.ts";
import {
	TrackingError,
	TrackingStore,
	trackingSource,
} from "./tracking-store.ts";
import { readLibrary } from "./verification-library.ts";

type Deployment = Extract<ActionRequest, { component: "DeploymentReview" }>;
const invalid = () =>
	new TrackingError("Recheck this request in the selected project.");
const environment = z.object({ name: z.string() });
const pending = z.array(
	z.object({
		environment,
		reviewers: z.array(z.object({ type: z.enum(["User", "Team"]) })),
	}),
);
const history = z.array(
	z.object({ environments: z.array(environment), state: z.string() }),
);

async function githubOrigin(root: string) {
	return githubRemoteRepository(
		(
			await runProcess("git", ["remote", "get-url", "origin"], {
				cwd: root,
				localGitOnly: true,
				timeoutMs: 5000,
			})
		).trim(),
	);
}

export async function recordNpmReview(
	root: string,
	repo: string,
	run: {
		id: number;
		run_attempt: number;
		head_sha: string;
		status: string;
		conclusion: string | null;
	},
) {
	if ((await githubOrigin(root)) !== repo) throw invalid();
	const { primary } = await trackingSource(root);
	const done = run.status === "completed";
	const store = done
		? await TrackingStore.openExisting(primary)
		: await TrackingStore.open(primary);
	if (!store) return;
	try {
		for (const a of store.actions().actions) {
			const r = a.request;
			if (
				r.component !== "DeploymentReview" ||
				a.repo !== repo ||
				a.head !== run.head_sha ||
				r.data.runId !== run.id ||
				r.data.environment !== "npm"
			)
				continue;
			if (r.data.attempt < run.run_attempt) store.updateAction(a, "superseded");
			else if (done && r.data.attempt === run.run_attempt)
				store.updateAction(
					a,
					run.conclusion === "success" ? "completed" : "failed",
				);
		}
		if (!done)
			return store.requestAction({
				head: run.head_sha,
				repo,
				request: {
					component: "DeploymentReview",
					data: { attempt: run.run_attempt, environment: "npm", runId: run.id },
				},
			}).id;
	} finally {
		store.close();
	}
}

export async function inspectDeployment(
	root: string,
	{ data }: Deployment,
	previous?: ActionRecord,
	read = githubApi,
) {
	const repo = await githubOrigin(root);
	if (!repo || (previous && repo !== previous.repo)) throw invalid();
	const path = `repos/${repo}/actions/runs/${data.runId}`;
	const readRun = async () =>
		z
			.object({
				conclusion: z.string().nullable(),
				head_sha: sha,
				id: z.literal(data.runId),
				repository: z.object({ full_name: z.string() }),
				run_attempt: z.int().positive(),
				status: z.string(),
			})
			.parse(await read(root, "GET", path));
	const run = await readRun();
	if (run.repository.full_name.toLowerCase() !== repo.toLowerCase())
		throw invalid();
	const identity = { head: run.head_sha, repo };
	if (
		run.run_attempt !== data.attempt ||
		(previous && run.head_sha !== previous.head)
	)
		return { ...identity, status: "superseded" } as const;
	if (run.status === "completed")
		return {
			...identity,
			status: run.conclusion === "success" ? "completed" : "failed",
		} as const;
	const reviews = pending
		.parse(await read(root, "GET", `${path}/pending_deployments`))
		.filter((p) => p.environment.name === data.environment);
	let status: "pending" | "unknown" | "approved" | "rejected" =
		reviews.length === 1 && reviews[0].reviewers.length ? "pending" : "unknown";
	if (previous && !reviews.length && run.run_attempt === 1) {
		const decisions = history
			.parse(await read(root, "GET", `${path}/approvals`))
			.filter((r) => r.environments.some((e) => e.name === data.environment));
		if (
			decisions.length === 1 &&
			(decisions[0].state === "approved" || decisions[0].state === "rejected")
		)
			status = decisions[0].state;
	}
	const latest = await readRun();
	if (latest.repository.full_name !== run.repository.full_name) throw invalid();
	if (
		latest.head_sha !== run.head_sha ||
		latest.run_attempt !== run.run_attempt
	)
		return { ...identity, status: "superseded" } as const;
	return {
		...identity,
		status: latest.status === "completed" ? "unknown" : status,
	} as const;
}
export async function requestAction(
	root: string,
	store: TrackingStore,
	request: ActionRequest,
) {
	const values = Object.values(request.data)
		.flat()
		.filter((v): v is string => typeof v === "string");
	if (
		remoteTextFlagged(...values) ||
		values.some((v) => requiresPublicationReview(v))
	)
		throw invalid();
	if (request.component === "DeploymentReview") {
		const { repo, head, status } = await inspectDeployment(root, request);
		if (status !== "pending") throw invalid();
		return store.requestAction({ head, repo, request });
	}
	if (request.component === "VerifyStep") {
		const { guideId, observationId } = request.data;
		const library = await readLibrary(root);
		try {
			if (!library) throw invalid();
			const guide = library.guide(guideId);
			const question = checkpoints(guide).find(
				(c) => c.observation.id === observationId,
			)?.observation.question;
			if (
				!question ||
				remoteTextFlagged(question) ||
				requiresPublicationReview(question)
			)
				throw invalid();
			return store.requestAction({ head: guide.head, question, request });
		} finally {
			library?.close();
		}
	}
	return store.requestAction({ request });
}
export async function respondToAction(
	root: string,
	store: TrackingStore,
	input: Omit<ActionResponse, "token">,
	via: "card" | "chat" = "card",
) {
	const action = store.userAction(input.id);
	const { request } = action;
	if (
		action.revision !== input.revision ||
		!isPending(action) ||
		(input.response === "choose") !== (input.index !== undefined)
	)
		throw invalid();
	switch (request.component) {
		case "DeploymentReview": {
			if (via !== "card" || input.response !== "check") throw invalid();
			const observed = await inspectDeployment(root, request, action).catch(
				() => ({ status: "unknown" as const }),
			);
			return observed.status === action.status
				? action
				: store.updateAction(action, observed.status);
		}
		case "ConfirmationRequest":
			if (input.response === "confirm" || input.response === "decline") {
				if (via === "chat")
					return store.updateAction(
						action,
						"answered",
						input.response === "confirm"
							? "Confirmed in chat"
							: "Declined in chat",
					);
				return store.updateAction(
					action,
					input.response === "confirm" ? "confirmed" : "declined",
				);
			}
			break;
		case "ChoiceRequest": {
			const answer = request.data.options[input.index ?? -1];
			if (input.response === "choose" && answer)
				return store.updateAction(action, "answered", answer);
			break;
		}
		case "ManualStep":
			if (input.response === "report" || input.response === "blocked")
				return store.updateAction(
					action,
					input.response === "report" ? "reported" : "blocked",
				);
			break;
	}
	throw invalid();
}
export function actionText(a: ActionRecord) {
	const { request } = a;
	const extra =
		request.component === "ChoiceRequest"
			? request.data.options.join(" / ")
			: request.component === "ConfirmationRequest"
				? request.data.target
				: request.component === "VerifyStep"
					? `Open Verify in the local dashboard · ${request.data.taskId} · ${request.data.guideId} · ${request.data.observationId}`
					: deploymentLink(a);
	return [actionTitle(a), extra, a.status, a.answer]
		.filter(Boolean)
		.join(" · ");
}
export async function pendingVerifyActions(
	root: string,
	task: string,
	guideId: string,
) {
	const { primary } = await trackingSource(root);
	const store = await TrackingStore.openReadOnly(primary);
	try {
		return store?.verifyActions(task, guideId).filter(isPending) ?? [];
	} finally {
		store?.close();
	}
}
export async function recordVerifyActions(
	root: string,
	task: string,
	guideId: string,
	decisions: GuideSession["decisions"],
) {
	const { primary } = await trackingSource(root);
	const store = await TrackingStore.openExisting(primary);
	if (!store) return;
	try {
		for (const a of store.verifyActions(task, guideId)) {
			const r = a.request;
			if (r.component !== "VerifyStep" || a.status === "superseded") continue;
			const decision = decisions.find(
				(d) => d.observationId === r.data.observationId,
			);
			if (!decision || decision.observedAt < a.createdAt) continue;
			const status =
				decision.verdict === "confirm"
					? "confirmed"
					: decision.verdict === "reject"
						? "rejected"
						: "pending";
			const answer = status === "pending" ? undefined : decision.mode;
			if (status !== a.status || answer !== a.answer)
				store.updateAction(a, status, answer);
		}
	} finally {
		store.close();
	}
}
