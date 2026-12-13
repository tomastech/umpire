import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { z } from "zod";

export type LocalEndpoint = Readonly<{
	origin: string;
	key?: string;
	model: string;
}>;

export async function fetchLoopback(
	origin: string,
	key: string | undefined,
	path: string,
	init: RequestInit = {},
) {
	const url = new URL(path, origin);
	if (
		url.origin !== origin ||
		url.hostname !== "127.0.0.1" ||
		url.username ||
		url.password
	)
		throw new Error("Local agent requires a loopback endpoint.");
	const headers = new Headers(init.headers);
	if (key) headers.set("Authorization", `Bearer ${key}`);
	headers.set("X-oMLX-Cache-Store", "off");
	return fetch(url, {
		...init,
		headers,
		proxy: false,
		redirect: "error",
	} as RequestInit);
}

export async function boundedJson(
	response: Response,
	maximum: number,
): Promise<unknown> {
	const body = response.body;
	if (!response.ok || !body) {
		await body?.cancel();
		throw new Error("The model endpoint did not answer.");
	}
	const reader = body.getReader();
	const chunks: Uint8Array[] = [];
	let bytes = 0;
	try {
		while (true) {
			const chunk = await reader.read();
			if (chunk.done) break;
			bytes += chunk.value.length;
			if (bytes > maximum)
				throw new Error("The model endpoint response is too large.");
			chunks.push(chunk.value);
		}
		return JSON.parse(Buffer.concat(chunks).toString("utf8")) as unknown;
	} finally {
		await reader.cancel();
	}
}

// SDK providers normalize the first choice. Preserve the stricter app envelope before normalization.
const structuredEnvelope = z.object({
	choices: z
		.array(
			z.object({
				finish_reason: z.literal("stop"),
				message: z.object({
					content: z.string().max(6000),
					function_call: z.never().optional(),
					refusal: z.null().optional(),
					role: z.literal("assistant"),
					tool_calls: z.array(z.unknown()).max(0).optional(),
				}),
			}),
		)
		.length(1),
});

export function localModel(
	endpoint: LocalEndpoint,
	signal: AbortSignal,
	maximumRequestBytes: number,
) {
	const provider = createOpenAICompatible({
		baseURL: `${endpoint.origin}/v1`,
		fetch: Object.assign(
			async (
				input: Parameters<typeof fetch>[0],
				init?: Parameters<typeof fetch>[1],
			) => {
				const url = new URL(input instanceof Request ? input.url : input);
				if (
					url.origin !== endpoint.origin ||
					url.pathname !== "/v1/chat/completions" ||
					url.search
				)
					throw new Error("Invalid local model request.");
				const response = await fetchLoopback(
					endpoint.origin,
					endpoint.key,
					url.pathname,
					init,
				);
				if (response.status === 507) {
					await response.body?.cancel();
					throw new Error(
						"oMLX could not load Qwen3.8-27B. Free unified memory and try again.",
					);
				}
				const value = await boundedJson(response, 24_000);
				structuredEnvelope.parse(value);
				signal.throwIfAborted();
				return Response.json(value);
			},
			// A Bun preconnect must not bypass the loopback check.
			{ preconnect() {} },
		),
		includeUsage: true,
		name: "omlx",
		supportsStructuredOutputs: true,
		transformRequestBody(body) {
			const format = body.response_format as
				| { type?: string; json_schema?: { schema?: unknown } }
				| undefined;
			if (Buffer.byteLength(JSON.stringify(body)) > maximumRequestBytes)
				throw new Error(
					"The Local reply reached its request budget. Shorten your draft and send again.",
				);
			if (format?.type !== "json_schema") return body;
			if (!format.json_schema?.schema)
				throw new Error("Missing local output schema.");
			const { response_format: _format, ...request } = body;
			return {
				...request,
				structured_outputs: { json: format.json_schema.schema },
			};
		},
	});
	return provider.chatModel(endpoint.model);
}
