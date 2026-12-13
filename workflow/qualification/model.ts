import {
	WORKFLOW_DESERIALIZE,
	WORKFLOW_SERIALIZE,
} from "@ai-sdk/provider-utils";
import { MockLanguageModelV4 } from "ai/test";

/** Fictional provider confined to the qualification bundle. */
class QualificationModel extends MockLanguageModelV4 {
	static [WORKFLOW_SERIALIZE]() {
		return {};
	}
	static [WORKFLOW_DESERIALIZE]() {
		return new QualificationModel();
	}
	constructor() {
		super({
			doGenerate: async () => ({
				content: [{ text: "source-1", type: "text" }],
				finishReason: { raw: "stop", unified: "stop" },
				usage: {
					inputTokens: { cacheRead: 0, cacheWrite: 0, noCache: 1, total: 1 },
					outputTokens: { reasoning: 0, text: 1, total: 1 },
				},
				warnings: [],
			}),
			modelId: "readiness-fixture",
			provider: "umpire-fixture",
		});
	}
}
export const qualificationModel = () => new QualificationModel();
