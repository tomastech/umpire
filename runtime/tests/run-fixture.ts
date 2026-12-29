import { randomUUID } from "node:crypto";
import { type Run, runSchema } from "@umpire/contracts/contracts";

export function fixture(): Run {
	return runSchema.parse({
		authority: {
			editingWorkers: false,
			instruction:
				"Implement the fictional scope; an authorized maintainer merges main.",
			parentMerge: "human",
		},
		capabilities: {
			apps: false,
			browser: false,
			hooks: false,
			namedAgents: false,
			notifications: false,
			subagents: false,
		},
		claims: [],
		criteria: [
			{
				authority: "agent",
				description: "Required behavior passes",
				id: "AC-1",
				required: true,
			},
		],
		deliveryBranch: "umpire-runs/fixture/delivery",
		dependencies: [],
		evidence: [],
		id: randomUUID(),
		phase: "verifying",
		projectURL: "https://github.com/users/example/projects/1",
		repo: "example/project",
		requiredClaims: ["issue-123"],
		revision: {
			base: "b".repeat(40),
			criteriaHash: "c".repeat(64),
			head: "a".repeat(40),
		},
		schemaVersion: 1,
		scope: "A bounded fictional delivery",
	});
}
