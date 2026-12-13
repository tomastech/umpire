import {
	type dashboardInlineCard,
	taskIssueAction,
} from "@umpire/contracts/dashboard-model";
import type { z } from "zod";
import { element, issueKey, node, recordKind } from "./dashboard-board.ts";
import { stageLabels } from "./widget-metadata.ts";

export type InlineItem = z.infer<typeof dashboardInlineCard>["data"];

export function cardState(entry: InlineItem) {
	if ("pullRequest" in entry && entry.pullRequest) {
		if (entry.pullRequest.merged) return "merged";
		if (entry.state === "open" && entry.pullRequest.draft) return "draft";
	}
	return entry.state;
}

export function stateBadge(state: InlineItem["state"]) {
	const badge = node(
		"span",
		state.charAt(0).toUpperCase() + state.slice(1),
		"state-badge",
	);
	badge.dataset.state = state;
	return badge;
}

export function inlineStage(entry: InlineItem) {
	return "planning" in entry && entry.kind === "issue" && entry.state === "open"
		? entry.planning?.stage
		: undefined;
}

export function cardAction(entry: InlineItem) {
	if (!("githubPullRequest" in entry)) return taskIssueAction(entry);
	const { number, repo } = entry.githubPullRequest;
	return {
		label: `PR #${number}`,
		url: `https://github.com/${repo}/pull/${number}`,
	};
}

export function createCardPanel(
	openLink: (link: HTMLAnchorElement, preferReview: boolean) => void,
) {
	const template = element<HTMLTemplateElement>("inline-template");
	const panel = template.content.firstElementChild?.cloneNode(true);
	if (!(panel instanceof HTMLElement))
		throw new Error("Missing inline card template.");
	const part = <T extends HTMLElement>(selector: string) => {
		const child = panel.querySelector<T>(selector);
		if (!child) throw new Error(`Missing card element ${selector}.`);
		return child;
	};
	const heading = part(".inline-heading");
	const reference = part(".inline-reference");
	const badge = part(".inline-state");
	const request = part(".inline-request");
	const actions = part(".inline-actions");
	const button = part<HTMLButtonElement>(".inline-toggle");
	const content = part(".inline-content");
	let explicit: boolean | undefined;
	function expand(expanded: boolean) {
		if (!expanded && content.contains(document.activeElement)) button.focus();
		content.inert = !expanded;
		content.hidden = !expanded;
		button.setAttribute("aria-expanded", String(expanded));
	}
	button.addEventListener("click", () => {
		explicit = content.hidden === true;
		expand(explicit);
	});
	return {
		button,
		content,
		localId: undefined as string | undefined,
		panel,
		update(
			entry: InlineItem,
			index: number,
			batch: boolean,
			action: ReturnType<typeof cardAction>,
			blockerTitles: string[],
		) {
			const suffix = batch ? `-${index + 1}` : "";
			heading.id = `inline-heading${suffix}`;
			content.id = `inline-content${suffix}`;
			badge.id = `inline-state${suffix}`;
			panel.setAttribute("aria-labelledby", heading.id);
			button.setAttribute("aria-controls", content.id);
			const state = cardState(entry);
			const terminal = state === "closed" || state === "merged";
			button.hidden = !content.textContent?.trim();
			expand(!button.hidden && (explicit ?? (!batch && !terminal)));
			const stage = inlineStage(entry);
			const status = stateBadge(state);
			status.classList.add("widget-badge");
			if (stage) {
				status.dataset.state = stage;
				status.textContent = stageLabels[stage];
			}
			if (badge.textContent !== status.textContent)
				badge.replaceChildren(status);
			heading.textContent = entry.title;
			const kind = recordKind(entry.kind);
			content.setAttribute("aria-label", `${kind} details`);
			const pr = entry.kind === "pull_request";
			const key =
				action?.label.replace(/^(ISSUE|JIRA|PR) /, "") ??
				("id" in entry ? issueKey(entry) : "");
			reference.textContent = `${pr ? "PR" : kind} ${key}`;
			button.setAttribute("aria-label", `Details for ${reference.textContent}`);
			request.replaceChildren();
			if ("action" in entry && entry.action) {
				request.append(node("p", entry.action.label));
				if (entry.action.contacts?.length)
					request.append(
						node("p", entry.action.contacts.join(" · "), "inline-contact"),
					);
			}
			const blockers =
				"planning" in entry && !terminal
					? entry.planning?.blockedBy
					: undefined;
			if (blockers?.length) {
				const first = blockerTitles[0];
				const more =
					blockers.length > 1 ? ` and ${blockers.length - 1} more` : "";
				request.append(
					node(
						"p",
						first
							? `Blocked by ${first}${more}`
							: `Blocked by ${blockers.length} ${blockers.length === 1 ? "item" : "items"}`,
					),
				);
			}
			request.hidden = !request.childElementCount;
			const existing = actions.querySelector("a");
			if (!action) {
				existing?.remove();
				return;
			}
			const review = pr && !terminal;
			const label = review ? "Review changes" : pr ? "View PR" : "View task";
			if (existing?.href === action.url && existing.textContent === label)
				return;
			const link = node("a", label, "primary-link");
			link.href = action.url;
			if (batch)
				link.setAttribute(
					"aria-label",
					`${label} for ${reference.textContent}`,
				);
			openLink(link, review);
			existing?.remove();
			actions.prepend(link);
		},
		url: undefined as string | undefined,
	};
}
