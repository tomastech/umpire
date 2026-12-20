import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execute = promisify(execFile);

async function read(program, args) {
	const { stdout } = await execute(program, args, {
		maxBuffer: 2 * 1024 * 1024,
		timeout: 15000,
	});
	return stdout.trim();
}

function successful(entry) {
	return entry?.status === "completed" && entry.conclusion === "success";
}

function unique(entries, name) {
	const matches = entries.filter((entry) => entry.name === name);
	if (matches.length !== 1 || !successful(matches[0]))
		throw new Error(`Expected one completed, successful ${name}`);
	return matches[0];
}

// The project-owned driver pins the reviewed workflow and selects the exact CI observation.
export async function inspectActionsStep(
	{ repository, workflow, workflowBlob, branch, job, step },
	observe,
	inspectFailed = false,
) {
	if (
		!/^[\w-]+\/[\w.-]+$/.test(repository) ||
		!/^[\w.-]+\.ya?ml$/.test(workflow) ||
		!/^[a-f0-9]{40}(?:[a-f0-9]{24})?$/.test(workflowBlob) ||
		!branch ||
		!job ||
		!step
	)
		throw new Error(
			"Select the repository, reviewed workflow blob, push branch, job and step.",
		);
	const origin = await read("git", ["remote", "get-url", "origin"]);
	const urls = [
		`https://github.com/${repository}`,
		`git@github.com:${repository}`,
		`ssh://git@github.com/${repository}`,
	];
	if (!urls.some((url) => origin === url || origin === `${url}.git`))
		throw new Error("Checkout origin differs from the selected repository.");
	const head = await read("git", ["rev-parse", "--verify", "HEAD^{commit}"]);
	const workflowPath = `.github/workflows/${workflow}`;
	const blob = await read("git", [
		"rev-parse",
		"--verify",
		`${head}:${workflowPath}`,
	]);
	if (blob !== workflowBlob)
		throw new Error("Review the workflow definition at this revision.");
	const api = async (path) =>
		JSON.parse(
			await read("gh", [
				"api",
				"--hostname",
				"github.com",
				`repos/${repository}/actions/${path}`,
			]),
		);
	const query = new URLSearchParams({
		branch,
		event: "push",
		head_sha: head,
		per_page: "1",
	});
	async function currentRun() {
		const list = await api(
			`workflows/${encodeURIComponent(workflow)}/runs?${query}`,
		);
		const run = list.workflow_runs?.[0];
		if (
			list.total_count !== 1 ||
			list.workflow_runs?.length !== 1 ||
			!(
				successful(run) ||
				(inspectFailed &&
					run?.status === "completed" &&
					run.conclusion === "failure")
			) ||
			!Number.isSafeInteger(run.id) ||
			run.id <= 0 ||
			run.run_attempt !== 1 ||
			run.head_sha !== head ||
			run.path !== workflowPath ||
			run.event !== "push" ||
			run.head_branch !== branch ||
			run.repository?.full_name !== repository ||
			run.head_repository?.full_name !== repository
		)
			throw new Error(
				"Expected one successful first-attempt push run for the selected repository, workflow, branch and revision.",
			);
		return run.id;
	}
	const id = await currentRun();
	const list = await api(`runs/${id}/attempts/1/jobs?per_page=100`);
	if (!Array.isArray(list.jobs) || list.jobs.length !== list.total_count)
		throw new Error("The Actions job listing is incomplete.");
	const jobs = list.jobs.filter((entry) => entry.name === job);
	const observed = jobs[0];
	if (
		jobs.length !== 1 ||
		!(
			successful(observed) ||
			(inspectFailed &&
				observed?.status === "completed" &&
				observed.conclusion === "failure")
		)
	)
		throw new Error("Expected one completed job");
	if (
		observed.run_id !== id ||
		observed.run_attempt !== 1 ||
		observed.head_sha !== head ||
		!Number.isSafeInteger(observed.id) ||
		observed.id <= 0 ||
		!Array.isArray(observed.steps)
	)
		throw new Error(
			"The Actions job has no matching attempt, revision or steps.",
		);
	unique(observed.steps, step);
	const result = await observe({
		api,
		head,
		id,
		jobId: observed.id,
		repository,
	});
	if ((await currentRun()) !== id)
		throw new Error("The Actions run changed during verification.");
	return result;
}
export function githubActionsStep(options) {
	return inspectActionsStep(options, ({ id, jobId, repository }) => ({
		actual: `${options.job} / ${options.step} passed`,
		artifact: `https://github.com/${repository}/actions/runs/${id}/job/${jobId}`,
		environment: "github-actions",
	}));
}
