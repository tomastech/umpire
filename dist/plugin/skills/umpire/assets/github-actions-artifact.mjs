import { createHash } from "node:crypto";
import { inspectActionsStep } from "./github-actions-step.mjs";

export async function githubActionsArtifact(options, approval, archive) {
	const { allowReuse, approver, artifact, branch, repository } = options;
	if (
		allowReuse !== true ||
		branch !== "main" ||
		typeof artifact !== "string" ||
		!artifact.trim() ||
		typeof approver !== "string" ||
		!approver.trim() ||
		approval?.decision !== "approved" ||
		approval.approver !== approver ||
		approval.repository !== repository
	)
		throw new Error(
			"Require workflow permission and manual approval for artifact reuse.",
		);

	const result = await inspectActionsStep(
		options,
		async ({ api, head, id }) => {
			if (approval.head !== head || approval.runId !== id)
				throw new Error("The approval covers a different revision or run.");
			const listing = await api(
				`runs/${id}/artifacts?name=${encodeURIComponent(artifact)}&per_page=2`,
			);
			const item = listing.artifacts?.[0];
			if (
				listing.total_count !== 1 ||
				!Array.isArray(listing.artifacts) ||
				listing.artifacts.length !== 1 ||
				item?.name !== artifact ||
				!Number.isSafeInteger(item.id) ||
				item.id <= 0 ||
				item.id !== approval.artifactId ||
				item.expired !== false ||
				item.workflow_run?.id !== id ||
				item.workflow_run.head_sha !== head ||
				item.workflow_run.head_branch !== branch ||
				item.digest !== approval.digest ||
				!Buffer.isBuffer(archive) ||
				!archive.length ||
				archive.length !== item.size_in_bytes
			)
				throw new Error(
					"Rebuild through verification. The approved artifact is unavailable or has changed.",
				);
			return item;
		},
	);
	const digest = `sha256:${createHash("sha256").update(archive).digest("hex")}`;
	if (digest !== result.digest)
		throw new Error(
			"Rebuild through verification. The archive digest differs.",
		);
	return {
		actual: `verified ${digest}`,
		artifact: `https://github.com/${repository}/actions/runs/${result.workflow_run.id}/artifacts/${result.id}`,
		environment: "github-actions",
	};
}
