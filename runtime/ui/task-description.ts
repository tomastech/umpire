import {
	Editor,
	editorViewCtx,
	editorViewOptionsCtx,
	rootCtx,
} from "@milkdown/kit/core";
import { history } from "@milkdown/kit/plugin/history";
import {
	commonmark,
	linkSchema,
	toggleEmphasisCommand,
	toggleStrongCommand,
	updateLinkCommand,
	wrapInBulletListCommand,
	wrapInHeadingCommand,
	wrapInOrderedListCommand,
} from "@milkdown/kit/preset/commonmark";
import { gfm } from "@milkdown/kit/preset/gfm";
import { callCommand, getMarkdown, replaceAll } from "@milkdown/kit/utils";
import { element } from "./dashboard-board.ts";

export function taskDescription() {
	const fields = element("task-description-fields");
	const toolbar = element("task-format");
	const source = element<HTMLTextAreaElement>("task-body");
	const rich = element("task-rich-body");
	const toggle = element<HTMLButtonElement>("task-markdown");
	const link = element<HTMLButtonElement>("task-link");
	const linkFields = element("task-link-fields");
	const url = element<HTMLInputElement>("task-link-url");
	let loading: Promise<Editor | undefined> | undefined;
	let editor: Editor | undefined;
	let original = "";
	let normalized = "";
	let version = 0;

	function focusEditor() {
		editor?.action((ctx) => ctx.get(editorViewCtx).focus());
	}

	function setMode(markdown: boolean) {
		source.hidden = !markdown;
		rich.hidden = markdown;
		toolbar.hidden = markdown;
		linkFields.hidden = true;
		link.setAttribute("aria-expanded", "false");
		toggle.setAttribute("aria-pressed", String(markdown));
	}

	function useRichText() {
		if (!editor) return false;
		try {
			editor.action(replaceAll("", true));
			editor.action(replaceAll(source.value, true));
			const markdown = editor.action(getMarkdown());
			if (source.value.trim() && !markdown.trim()) return false;
			original = source.value;
			normalized = markdown;
			setMode(false);
			return true;
		} catch {
			return false;
		}
	}

	function value() {
		if (rich.hidden || !editor) return source.value;
		const markdown = editor.action(getMarkdown());
		return markdown === normalized ? original : markdown;
	}

	function createEditor() {
		return Editor.make()
			.config((ctx) => {
				ctx.set(rootCtx, rich);
				ctx.set(editorViewOptionsCtx, {
					attributes: {
						"aria-labelledby": "task-description-label",
						"aria-multiline": "true",
						role: "textbox",
					},
					handleDOMEvents: {
						paste: (view, event) => {
							event.preventDefault();
							view.pasteText(
								event.clipboardData?.getData("text/plain") ?? "",
								event,
							);
							return true;
						},
					},
					markViews: {
						link: () => {
							const dom = document.createElement("span");
							dom.className = "task-link-reference";
							return { contentDOM: dom, dom };
						},
					},
					nodeViews: {
						image: (node) => {
							const dom = document.createElement("span");
							dom.className = "task-image-reference";
							dom.textContent = node.attrs.alt
								? `[Image: ${node.attrs.alt}]`
								: "[Image]";
							return { dom };
						},
					},
				});
			})
			.use(commonmark)
			.use(gfm)
			.use(history)
			.create()
			.catch(() => undefined);
	}

	async function open(markdown: string) {
		const current = ++version;
		source.value = markdown;
		setMode(true);
		loading ??= createEditor();
		editor = await loading;
		if (current !== version) return;
		toggle.hidden = !editor;
		if (document.activeElement !== source) useRichText();
	}

	toggle.addEventListener("click", () => {
		if (rich.hidden) {
			if (useRichText()) focusEditor();
			return;
		}
		source.value = value();
		setMode(true);
		source.focus();
	});

	const formats = [
		["task-heading", wrapInHeadingCommand, 2],
		["task-bold", toggleStrongCommand],
		["task-italic", toggleEmphasisCommand],
		["task-bullets", wrapInBulletListCommand],
		["task-numbered", wrapInOrderedListCommand],
	] as const;
	for (const [id, format, payload] of formats)
		element(id).addEventListener("click", () => {
			editor?.action(callCommand(format.key, payload));
			focusEditor();
		});

	link.addEventListener("click", () => {
		url.value = "";
		linkFields.hidden = !linkFields.hidden;
		link.setAttribute("aria-expanded", String(!linkFields.hidden));
		if (!linkFields.hidden) url.focus();
	});
	element("task-link-apply").addEventListener("click", () => {
		if (!url.reportValidity()) return;
		editor?.action((ctx) => {
			const view = ctx.get(editorViewCtx);
			const { state } = view;
			const { from, to } = state.selection;
			const attrs = { href: url.value };
			const mark = linkSchema.type(ctx).create(attrs);
			if (from !== to) view.dispatch(state.tr.addMark(from, to, mark));
			else if (!callCommand(updateLinkCommand.key, attrs)(ctx))
				view.dispatch(state.tr.addStoredMark(mark));
		});
		linkFields.hidden = true;
		link.setAttribute("aria-expanded", "false");
		focusEditor();
	});

	return {
		open,
		setBusy(busy: boolean) {
			fields.inert = busy;
		},
		value,
	};
}
