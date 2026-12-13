import type {
	LanguageModelV4,
	LanguageModelV4CallOptions,
} from "@ai-sdk/provider";
import {
	WORKFLOW_DESERIALIZE,
	WORKFLOW_SERIALIZE,
} from "@ai-sdk/provider-utils";

// Only this locator is durable. The process owner installs the actual provider before dispatch or recovery.
const resolver = Symbol.for("umpire.workflow.localModel");
export function bindModel(resolve: (binding: string) => LanguageModelV4) {
	Reflect.set(globalThis, resolver, resolve);
}
class BoundModel implements LanguageModelV4 {
	readonly specificationVersion = "v4" as const;
	readonly provider = "umpire-local";
	readonly modelId = "owner-selected";
	readonly supportedUrls = {};
	constructor(readonly binding: string) {}
	static [WORKFLOW_SERIALIZE](model: BoundModel) {
		return { binding: model.binding };
	}
	static [WORKFLOW_DESERIALIZE](value: { binding: string }) {
		return new BoundModel(value.binding);
	}
	async doGenerate(options: LanguageModelV4CallOptions) {
		const resolve = Reflect.get(globalThis, resolver) as
			| ((id: string) => LanguageModelV4)
			| undefined;
		if (!resolve) throw new Error("Reconnect the selected local provider.");
		const result = await resolve(this.binding).doGenerate(options);
		return {
			content: result.content,
			finishReason: result.finishReason,
			usage: result.usage,
			warnings: [],
		};
	}
	async doStream(): Promise<never> {
		throw new Error("This specialist returns one bounded structured finding.");
	}
}
export const workflowModel = (binding: string) => new BoundModel(binding);
