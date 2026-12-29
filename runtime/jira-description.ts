import { isDeepStrictEqual } from "node:util";
import {
	planningHeading,
	planningMarker,
	planningTitle,
} from "@umpire/contracts/tracking-plan";
import type {
	BlockContent,
	Definition,
	PhrasingContent,
	RootContent,
} from "mdast";
import { fromMarkdown } from "mdast-util-from-markdown";
import { toMarkdown } from "mdast-util-to-markdown";
import { type Snapshot, TrackingError } from "./tracking-store.ts";

type Mark = { type: string; attrs?: { href: string; title?: string } };
type Node = {
	type: string;
	content?: Node[];
	text?: string;
	marks?: Mark[];
	attrs?: Record<string, unknown>;
};

function unsupported(): never {
	throw new TrackingError(
		"Jira description has formatting outside the local tracking format.",
	);
}

function textNode(text: string, marks: Mark[] = []): Node {
	return { text, type: "text", ...(marks.length && { marks }) };
}

function safeLink(url: string) {
	return ["https:", "http:", "mailto:"].includes(
		URL.parse(url)?.protocol ?? "",
	);
}

export function jiraDocument(body: string, planId?: string) {
	const tree = fromMarkdown(body);
	const definitions = new Map<string, Definition>();
	for (const node of tree.children)
		if (node.type === "definition" && !definitions.has(node.identifier))
			definitions.set(node.identifier, node);

	const literal = (node: RootContent) =>
		body.slice(node.position?.start.offset, node.position?.end.offset);
	function inline(node: PhrasingContent, marks: Mark[] = []): Node[] {
		switch (node.type) {
			case "text":
				return node.value
					? [textNode(node.value.replaceAll("\n", " "), marks)]
					: [];
			case "break":
				return [{ type: "hardBreak" }];
			case "inlineCode":
				return [
					textNode(node.value, [
						{ type: "code" },
						...marks.filter((mark) => mark.type === "link"),
					]),
				];
			case "strong":
			case "emphasis": {
				const next = [
					...marks,
					{ type: node.type === "strong" ? "strong" : "em" },
				];
				return node.children.flatMap((child) => inline(child, next));
			}
			case "link":
			case "linkReference": {
				const target =
					node.type === "link" ? node : definitions.get(node.identifier);
				if (target && safeLink(target.url)) {
					const link = {
						attrs: {
							href: target.url,
							...(target.title && { title: target.title }),
						},
						type: "link",
					};
					return node.children.flatMap((child) =>
						inline(child, [...marks, link]),
					);
				}
				break;
			}
		}
		return [textNode(literal(node), marks)];
	}

	function block(node: RootContent): Node {
		switch (node.type) {
			case "paragraph":
				return {
					content: node.children.flatMap((child) => inline(child)),
					type: "paragraph",
				};
			case "heading":
				return {
					attrs: { level: node.depth },
					content: node.children.flatMap((child) => inline(child)),
					type: "heading",
				};
			case "list":
				return {
					type: node.ordered ? "orderedList" : "bulletList",
					...(node.ordered &&
						node.start != null &&
						node.start !== 1 && { attrs: { order: node.start } }),
					content: node.children.map(block),
				};
			case "listItem": {
				const content = node.children.map((child) =>
					["paragraph", "list", "code"].includes(child.type)
						? block(child)
						: { content: [textNode(literal(child))], type: "paragraph" },
				);
				if (!content.length || content[0].type !== "paragraph")
					content.unshift({ type: "paragraph" });
				return {
					content,
					type: "listItem",
				};
			}
			case "blockquote": {
				const content = node.children.map((child) =>
					child.type === "paragraph"
						? block(child)
						: { content: [textNode(literal(child))], type: "paragraph" },
				);
				return {
					content: content.length ? content : [{ type: "paragraph" }],
					type: "blockquote",
				};
			}
			case "thematicBreak":
				return { type: "rule" };
			case "code":
				return {
					type: "codeBlock",
					...(node.lang && { attrs: { language: node.lang } }),
					...(node.value && { content: [textNode(node.value)] }),
				};
			default:
				return { content: [textNode(literal(node))], type: "paragraph" };
		}
	}

	// Only the generated trailer owns the hidden planning delimiter.
	const index = planId
		? tree.children.findLastIndex(
				(node, i) =>
					node.type === "html" &&
					node.value === planningMarker &&
					i > 0 &&
					literal(tree.children[i - 1]) === planningTitle &&
					body
						.slice(tree.children[i - 1].position?.start.offset)
						.startsWith(`${planningHeading}\n\n- `),
			)
		: -1;
	const content: Node[] = [];
	for (const [i, node] of tree.children.entries()) {
		if (i === index || node.type === "definition") continue;
		const result = block(node);
		if (index >= 0 && i === index - 1)
			result.attrs = { ...result.attrs, localId: planId };
		content.push(result);
	}
	return {
		content: content.length ? content : [{ type: "paragraph" }],
		type: "doc",
		version: 1,
	};
}

// Jira may assign editor-local IDs, omit empty content, reorder marks or merge neighboring text.
function comparable(value: unknown): unknown {
	if (Array.isArray(value)) return value.map(comparable);
	if (!value || typeof value !== "object") return value;
	const fields = Object.entries(value);
	const result: Record<string, unknown> = Object.create(null);
	for (const [key, child] of fields) {
		if (key === "attrs" && child && typeof child === "object") {
			const attrs = Object.fromEntries(
				Object.entries(child).filter(
					([k, v]) =>
						k !== "localId" && v !== null && !(k === "order" && v === 1),
				),
			);
			if (Object.keys(attrs).length) result.attrs = attrs;
		} else if (key === "content" && Array.isArray(child)) {
			const content: Node[] = [];
			for (const entry of child) {
				const node = comparable(entry) as Node;
				const last = content.at(-1);
				if (
					node?.type === "text" &&
					last?.type === "text" &&
					typeof node.text === "string" &&
					typeof last.text === "string" &&
					isDeepStrictEqual(last.marks, node.marks)
				)
					last.text += node.text;
				else content.push(node);
			}
			if (content.length) result.content = content;
		} else if (key === "marks" && Array.isArray(child)) {
			if (child.length)
				result.marks = [...child].sort((a, b) =>
					String(a?.type).localeCompare(String(b?.type)),
				);
		} else result[key] = child;
	}
	return result;
}

function markdownInline(node: Node): PhrasingContent {
	if (node.type === "hardBreak") return { type: "break" };
	if (node.type !== "text" || typeof node.text !== "string")
		return unsupported();
	let result: PhrasingContent = {
		type: node.marks?.some((m) => m.type === "code") ? "inlineCode" : "text",
		value: node.text,
	};
	for (const mark of node.marks ?? []) {
		switch (mark.type) {
			case "code":
				break;
			case "strong":
			case "em":
				result = {
					children: [result],
					type: mark.type === "em" ? "emphasis" : "strong",
				};
				break;
			case "link": {
				if (!mark.attrs || !safeLink(mark.attrs.href)) return unsupported();
				result = {
					children: [result],
					title: mark.attrs.title,
					type: "link",
					url: mark.attrs.href,
				};
				break;
			}
			default:
				return unsupported();
		}
	}
	return result;
}

function markdownBlock(node: Node): BlockContent {
	const content = node.content ?? [];
	switch (node.type) {
		case "paragraph":
			return { children: content.map(markdownInline), type: "paragraph" };
		case "heading": {
			const level = node.attrs?.level;
			if (
				level !== 1 &&
				level !== 2 &&
				level !== 3 &&
				level !== 4 &&
				level !== 5 &&
				level !== 6
			)
				return unsupported();
			return {
				children: content.map(markdownInline),
				depth: level,
				type: "heading",
			};
		}
		case "codeBlock":
			return {
				lang:
					typeof node.attrs?.language === "string"
						? node.attrs.language
						: undefined,
				type: "code",
				value: content
					.map((child) => (child.type === "text" ? child.text : unsupported()))
					.join(""),
			};
		case "rule":
			return { type: "thematicBreak" };
		case "blockquote":
			return { children: content.map(markdownBlock), type: "blockquote" };
		case "orderedList":
		case "bulletList":
			return {
				children: content.map((child) => {
					if (child.type !== "listItem") return unsupported();
					return {
						children: (child.content ?? []).map(markdownBlock),
						type: "listItem",
					};
				}),
				ordered: node.type === "orderedList",
				start: typeof node.attrs?.order === "number" ? node.attrs.order : 1,
				type: "list",
			};
		default:
			return unsupported();
	}
}

function toBody(nodes: Node[]) {
	return toMarkdown(
		{ children: nodes.map(markdownBlock), type: "root" },
		{ bullet: "-", listItemIndent: "one" },
	).trimEnd();
}

export function readJiraDescription(
	value: unknown,
	planId: string | undefined,
	previous?: Snapshot,
	desired?: Snapshot,
	allowLegacy = false,
): { body: string; legacy?: true } {
	const actual = value ?? {
		content: [{ type: "paragraph" }],
		type: "doc",
		version: 1,
	};
	const sources = [
		...new Set(
			[desired?.body, previous?.body].filter(
				(body): body is string => body !== undefined,
			),
		),
	];
	const normalized = comparable(actual);
	const candidates = sources.map((body) => ({
		body,
		document: jiraDocument(body, planId),
	}));
	for (const candidate of candidates) {
		if (isDeepStrictEqual(normalized, comparable(candidate.document)))
			return { body: candidate.body };
	}

	if (allowLegacy && planId) {
		if (typeof actual === "string") return { body: actual, legacy: true };
		const doc = actual as { content?: Node[] };
		if (Array.isArray(doc.content)) {
			const lines = doc.content.map((p) =>
				(p.content ?? []).map((n) => n.text).join(""),
			);
			const old = {
				content: lines.map((line) => ({
					type: "paragraph",
					...(line && { content: [textNode(line)] }),
				})),
				type: "doc",
				version: 1,
			};
			const body = lines.join("\n");
			if (
				isDeepStrictEqual(normalized, comparable(old)) &&
				(body.includes(planningHeading) || previous?.body === body)
			)
				return { body, legacy: true };
		}
	}

	const doc = actual as { type?: string; version?: number; content?: Node[] };
	if (doc.type !== "doc" || doc.version !== 1 || !Array.isArray(doc.content))
		return unsupported();
	// Preserve the exact managed plan when only the author's prose changed in Jira.
	for (const candidate of candidates) {
		const start = candidate.document.content.findIndex(
			(node) => planId && node.attrs?.localId === planId,
		);
		if (start < 0) continue;
		const tail = candidate.document.content.slice(start);
		if (
			!isDeepStrictEqual(
				comparable(doc.content.slice(-tail.length)),
				comparable(tail),
			)
		)
			continue;
		const prefix = toBody(doc.content.slice(0, -tail.length));
		const body = [
			prefix,
			candidate.body.slice(candidate.body.lastIndexOf(planningHeading)),
		]
			.filter(Boolean)
			.join("\n\n");
		if (isDeepStrictEqual(comparable(jiraDocument(body, planId)), normalized))
			return { body };
	}
	const blocks = doc.content;
	let start = planId
		? blocks.findIndex(
				(n) => n.type === "heading" && n.attrs?.localId === planId,
			)
		: -1;
	// A Jira editor can replace the heading ID while editing the managed list.
	if (
		start < 0 &&
		candidates.some(
			(c) =>
				planId && c.document.content.some((n) => n.attrs?.localId === planId),
		) &&
		blocks.at(-1)?.type === "bulletList"
	) {
		const heading = blocks.at(-2);
		if (
			heading?.type === "heading" &&
			heading.attrs?.level === 2 &&
			toBody([heading]) === planningTitle
		)
			start = blocks.length - 2;
	}
	const body =
		start >= 0
			? [
					toBody(blocks.slice(0, start)),
					planningHeading,
					toBody(blocks.slice(start + 1)),
				]
					.filter(Boolean)
					.join("\n\n")
			: toBody(blocks);
	// Reject structures that Markdown cannot represent without losing provider edits.
	if (!isDeepStrictEqual(comparable(jiraDocument(body, planId)), normalized))
		return unsupported();
	return { body };
}
