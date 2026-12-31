import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { z } from "zod";
import {
	type AssistanceRequest,
	assistanceRequest,
	checkedRequest,
	checkedSuggestion,
	modelEnvironment,
	modelStatus,
} from "./assistance-contract.ts";
import { runProcess } from "./process.ts";
import { SetupError } from "./project-config.ts";

export const assistanceInput = z.strictObject({
	executor: z.enum(["rules", "local"]).optional(),
	request: assistanceRequest,
});
function normalize(value: string) {
	return value.replace(/\s+/g, " ").trim();
}

function words(value: string) {
	const tokens =
		value
			.toLowerCase()
			.replace(/n['’]t\b/g, " not")
			.match(/[\p{L}\p{N}]+/gu) ?? [];
	const loss = /^(drops|loses|omits|omitted|absent|lost|missing)$/;
	const missing = tokens.some((word) => loss.test(word));
	return new Set(
		tokens
			.filter((word) => !/^(a|an|the|is|are|was|were|from)$/.test(word))
			.map((word) => {
				if (loss.test(word)) return "missing";
				if (missing && /^(rows?|records?)$/.test(word)) return "record";
				if (word === "initial") return "first";
				if (word === "final") return "last";
				return word;
			}),
	);
}

function similarity(left: Set<string>, right: Set<string>) {
	const differences = [...left, ...right].filter(
		(word) => left.has(word) !== right.has(word),
	);
	if (
		differences.some((word) =>
			/\p{N}|^(no|not|never|without|first|last|before|after|enable|disable)$/u.test(
				word,
			),
		)
	)
		return 0;
	const unmatched = new Set(differences);
	let common = (left.size + right.size - unmatched.size) / 2;
	for (const word of unmatched) {
		if (!/^[a-z]{4,}ed$/.test(word)) continue;
		const stem = word.slice(0, -2);
		if (unmatched.has(stem) && left.has(word) !== left.has(stem)) {
			unmatched.delete(stem);
			unmatched.delete(word);
			common++;
		}
	}
	return common / Math.max(1, left.size + right.size - common);
}

function rules(input: AssistanceRequest) {
	if (input.operation === "failure")
		return { summary: normalize(input.observed).slice(0, 500) };
	const text = normalize(input.text);
	if (input.operation === "classify") {
		if (/^(investigate|compare|explore|research)\b/i.test(text))
			return { type: "research" };
		if (
			/\b(broken|fails?|crashes?|regression|error|bug|incorrect|missing|freezes|froze|hangs|hung|unresponsive|(?:gets|is|was) (?:frozen|stuck)|(?:stops?|stopped) responding)\b/i.test(
				text,
			)
		)
			return { type: "bug" };
		return {
			type: /^(program|umbrella|epic)\b/i.test(text) ? "umbrella" : "task",
		};
	}
	if (input.operation === "refine") {
		const [first, ...rest] = text.split(/(?<=[.!?])\s+/);
		return {
			criterion: (
				rest.join(" ") ||
				`Verify the observable result of this request: ${first}`
			).slice(0, 160),
			title: first.slice(0, 160),
		};
	}
	const source = words(text);
	return {
		ids: input.candidates
			.map((c) => ({ id: c.id, score: similarity(source, words(c.title)) }))
			.filter((c) => c.score > 0.6)
			.sort((a, b) => b.score - a.score)
			.slice(0, 3)
			.map((c) => c.id),
	};
}

async function infer(request: AssistanceRequest, signal?: AbortSignal) {
	if (modelStatus().status !== "configured")
		throw new SetupError(
			"Configure the local model in the plugin process. Run model status for diagnostics.",
		);
	const runner = fileURLToPath(
		new URL("../workflow/dist/specialist.mjs", import.meta.url),
	);
	try {
		return JSON.parse(
			await runProcess(
				process.execPath,
				["--no-env-file", runner, "--assist"],
				{
					cwd: dirname(runner),
					env: modelEnvironment(),
					maxBytes: 16000,
					signal,
					stdin: JSON.stringify(request),
					timeoutMs: 25000,
				},
			),
		);
	} catch {
		throw new SetupError(
			"Local model request failed. Check model availability and structured output support with model probe.",
		);
	}
}

export async function assist(
	input: z.infer<typeof assistanceInput>,
	signal?: AbortSignal,
) {
	const request = checkedRequest(input.request);
	const executor = input.executor ?? "rules";
	const suggestion = checkedSuggestion(
		request,
		executor === "local" ? await infer(request, signal) : rules(request),
	);
	return {
		executor,
		operation: request.operation,
		requiresReview: true,
		suggestion,
		...(request.operation === "failure" && {
			check: request.check,
			head: request.head,
			status: request.status,
		}),
	};
}

export async function modelCommand(args: string[]) {
	if (args.length === 1 && args[0] === "status") return modelStatus();
	if (args.length === 1 && args[0] === "probe") {
		const result = await assist({
			executor: "local",
			request: {
				operation: "classify",
				text: "The save button crashes the application.",
			},
		});
		if (!("type" in result.suggestion) || result.suggestion.type !== "bug")
			throw new SetupError(
				"The local model did not identify the synthetic regression.",
			);
		return { ...modelStatus(), connection: "verified" };
	}
	throw new SetupError("Choose model status or model probe.");
}

export async function assistCommand(args: string[]) {
	const { values } = parseArgs({
		args,
		options: { executor: { type: "string" } },
	});
	const chunks: Buffer[] = [];
	let bytes = 0;
	for await (const chunk of process.stdin) {
		bytes += chunk.length;
		if (bytes > 16000)
			throw new SetupError("Supply a bounded assistance request.");
		chunks.push(chunk);
	}
	return assist(
		assistanceInput.parse({
			executor: values.executor,
			request: JSON.parse(Buffer.concat(chunks).toString("utf8")),
		}),
	);
}
