import { WorkflowAgent } from "@ai-sdk/workflow";
import { createHook } from "workflow";
import { qualificationModel } from "./model.ts";

/** Exercise a model step and a durable human-in-the-loop checkpoint without granting an external effect. */
export async function qualifyReadiness(token: string, revision: string) {
	"use workflow";
	const agent = new WorkflowAgent({
		maxRetries: 0,
		model: qualificationModel(),
	});
	const result = await agent.generate({
		prompt: "Select the fictional source citation.",
		timeout: 12000,
	});
	using approval = createHook<{ revision: string; approved: boolean }>({
		token,
	});
	const answer = await approval;
	return {
		approved: answer.approved && answer.revision === revision,
		citation: result.text,
		revision,
	};
}
