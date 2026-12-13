import type { dashboardItem } from "@umpire/contracts/dashboard-model";
import type { z } from "zod";
import { element, issueKey, node } from "./dashboard-board.ts";

type Item = z.infer<typeof dashboardItem>;

export function commandPalette(
	items: () => Item[],
	openItem: (entry: Item) => void,
	showBoard: () => void,
) {
	const dialog = element<HTMLDialogElement>("commands");
	const input = element<HTMLInputElement>("command-search");
	const results = element("command-results");
	const trigger = element<HTMLButtonElement>("command-open");
	element("command-shortcut").textContent = /^(Mac|iP)/.test(navigator.platform)
		? "⌘K"
		: "Ctrl+K";
	function close() {
		if (dialog.open) dialog.close();
	}
	function render() {
		const query = input.value.trim().toLowerCase();
		const choices = [
			...(
				[
					["Refresh workload", "refresh"],
					["Open board", "active"],
					["Open overdue", "overdue"],
					["Open upcoming", "upcoming"],
					["Open archive", "archive"],
				] as const
			).map(([label, id]) => ({
				key: "Command",
				label,
				run: () => {
					showBoard();
					element(id).click();
					element(id === "refresh" ? "settings-open" : id).focus();
				},
				search: label,
			})),
			...items().map((item) => ({
				key: issueKey(item),
				label: item.title,
				run: () => openItem(item),
				search: [
					item.title,
					issueKey(item),
					item.owner,
					...(item.labels ?? []),
				].join(" "),
			})),
		].filter((choice) => choice.search.toLowerCase().includes(query));
		const fragment = document.createDocumentFragment();
		for (const choice of choices.slice(0, 50)) {
			const button = node("button");
			button.type = "button";
			button.append(
				node("span", choice.label),
				node("span", choice.key, "command-key"),
			);
			button.addEventListener("click", () => {
				close();
				choice.run();
			});
			fragment.append(button);
		}
		if (choices.length > 50)
			fragment.append(
				node(
					"p",
					`Showing 50 of ${choices.length}. Refine your search.`,
					"muted",
				),
			);
		if (!choices.length)
			fragment.append(node("p", "No matching items or commands.", "muted"));
		results.replaceChildren(fragment);
	}
	function show() {
		if (dialog.open || trigger.disabled) return;
		for (const button of document.querySelectorAll<HTMLButtonElement>(
			".menu-trigger",
		)) {
			const panel = button.popoverTargetElement;
			if (panel instanceof HTMLElement && panel.matches(":popover-open")) {
				panel.hidePopover();
				button.focus();
			}
		}
		input.value = "";
		render();
		dialog.showModal();
		input.focus();
	}
	trigger.addEventListener("click", show);
	element("command-close").addEventListener("click", close);
	dialog.addEventListener("click", (event) => {
		if (event.target === dialog) close();
	});
	document.addEventListener("keydown", (event) => {
		if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
			event.preventDefault();
			if (dialog.open) close();
			else show();
		}
	});
	input.addEventListener("input", render);
	dialog.addEventListener("keydown", (event) => {
		const buttons = Array.from(results.querySelectorAll("button"));
		const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
		if (event.key === "Enter" && document.activeElement === input) {
			event.preventDefault();
			buttons[0]?.click();
		} else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
			event.preventDefault();
			const next = index + (event.key === "ArrowDown" ? 1 : -1);
			if (next < 0) input.focus();
			else buttons[Math.min(next, buttons.length - 1)]?.focus();
		}
	});
	return {
		close,
		update: () => {
			if (dialog.open) render();
		},
	};
}
