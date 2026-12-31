import {
	type ActionList,
	type ActionRecord,
	type ActionResponse,
	actionTitle,
	deploymentLink,
	isPending,
} from "@umpire/contracts/widgets";
import { element, node } from "./dashboard-board.ts";
import { metadataList } from "./widget-metadata.ts";

type Controls = {
	chat: boolean;
	openLink: (link: HTMLAnchorElement) => void;
	verify?: (
		task: string,
		guideId: string,
		observationId: string,
	) => Promise<void>;
	respond?: (action: ActionResponse) => Promise<void>;
	tickets: Record<string, string>;
};

function label(a: ActionRecord) {
	if (a.status === "pending")
		return {
			ChoiceRequest: "Needs a choice",
			ConfirmationRequest: "Needs confirmation",
			DeploymentReview: "Needs review",
			ManualStep: "Your turn",
			VerifyStep: "Needs verification",
		}[a.request.component];
	return {
		answered: "Answered",
		approved: "Approved",
		blocked: "Still blocked",
		completed: "Run succeeded",
		confirmed: "Confirmed",
		declined: "Declined",
		failed: "Run stopped",
		rejected: "Rejected",
		reported: "Reported",
		superseded: "Replaced",
		unknown: "Status unknown",
	}[a.status];
}

function card(a: ActionRecord, controls: Controls) {
	const { request: r } = a;
	const open = isPending(a);
	const template = element<HTMLTemplateElement>("inline-template");
	const panel = template.content.firstElementChild?.cloneNode(
		true,
	) as HTMLElement;
	panel.classList.add("user-action");
	panel.dataset.request = a.id;
	const part = <T extends HTMLElement = HTMLElement>(s: string) =>
		panel.querySelector<T>(`.${s}`) as T;
	const heading = part("inline-heading");
	heading.id = `request-${a.id}`;
	panel.setAttribute("aria-labelledby", heading.id);
	heading.textContent = actionTitle(a);
	const badge = node("span", label(a), "state-badge widget-badge");
	badge.dataset.state =
		open || ["failed", "rejected", "declined"].includes(a.status)
			? "blocked"
			: a.status === "superseded"
				? "backlog"
				: "closed";
	part("inline-state").append(badge);
	const body = part("inline-request");
	body.hidden = false;
	const actions = part("inline-actions");
	const more = part<HTMLButtonElement>("inline-toggle");
	const detail = part("inline-content");
	detail.id = `info-${a.id}`;
	more.setAttribute("aria-controls", detail.id);
	more.setAttribute("aria-expanded", "false");
	more.onclick = () => {
		detail.hidden = !detail.hidden;
		more.setAttribute("aria-expanded", String(!detail.hidden));
	};
	const notice = node("p", "", "widget-caption");
	notice.setAttribute("role", "status");
	notice.hidden = true;
	panel.append(notice);
	const ticket = controls.respond && controls.tickets[a.id];
	function button(
		text: string,
		doIt: () => Promise<void>,
		style = "primary-link",
	) {
		const control = node("button", text, style);
		control.type = "button";
		control.onclick = async () => {
			if (panel.ariaBusy === "true") return;
			panel.ariaBusy = "true";
			const replies =
				panel.parentElement?.querySelectorAll<HTMLButtonElement>(
					".inline-actions button:not(.inline-toggle)",
				) ?? [];
			for (const reply of replies) if (reply !== control) reply.disabled = true;
			notice.hidden = false;
			notice.textContent = "Checking…";
			try {
				await doIt();
				notice.textContent = "Request updated.";
			} catch {
				notice.textContent =
					"Could not confirm the change. Refresh and try again.";
			} finally {
				for (const reply of replies) reply.disabled = false;
				panel.ariaBusy = "false";
			}
		};
		actions.insertBefore(control, more);
	}
	function respond(
		text: string,
		response: ActionResponse["response"],
		style?: string,
		index?: number,
	) {
		const send = controls.respond;
		if (!open || !send || !ticket) return;
		button(
			text,
			() =>
				send({
					id: a.id,
					index,
					response,
					revision: a.revision,
					token: ticket,
				}),
			style,
		);
	}
	const reference = part("inline-reference");
	const fields: Parameters<typeof metadataList>[0] = [
		["Requested", new Date(a.createdAt).toLocaleString()],
		["Task", r.data.taskId && `U-${r.data.taskId.slice(0, 8).toUpperCase()}`],
		["Revision", a.head],
		["Request", a.id],
	];
	switch (r.component) {
		case "DeploymentReview": {
			const { environment, runId, attempt } = r.data;
			reference.textContent = `GitHub Actions · Run #${runId}`;
			body.append(
				node(
					"p",
					a.status === "unknown"
						? "GitHub could not confirm the review. The request remains open."
						: open
							? "GitHub is waiting for a reviewer before deployment can continue."
							: a.status === "approved"
								? "GitHub confirmed the review. Check the workflow for deployment progress."
								: "Check the run for its final outcome.",
				),
			);
			body.append(
				node(
					"p",
					[a.repo, environment, `Attempt ${attempt}`].join(" · "),
					"inline-contact",
				),
			);
			const url = deploymentLink(a);
			if (url) {
				const link = node(
					"a",
					open && a.status !== "unknown"
						? "Review on GitHub ↗"
						: "View run on GitHub ↗",
					"primary-link",
				);
				link.href = url;
				controls.openLink(link);
				actions.prepend(link);
			}
			respond("Check again", "check", "");
			break;
		}
		case "ChoiceRequest":
			reference.textContent = "Decision";
			for (const [i, v] of r.data.options.entries())
				respond(v, "choose", "secondary-action", i);
			if (a.answer) body.append(node("p", a.answer));
			if (!open || !ticket)
				fields.push(["Options", r.data.options.join(" · ")]);
			break;
		case "ConfirmationRequest":
			reference.textContent = "Confirmation";
			body.append(node("p", r.data.target));
			if (a.answer) body.append(node("p", a.answer, "inline-contact"));
			respond("Confirm", "confirm");
			respond("Decline", "decline", "secondary-action");
			break;
		case "VerifyStep": {
			const { guideId, taskId, observationId } = r.data;
			reference.textContent = `Verify · ${observationId}`;
			fields.push(["Guide", guideId]);
			const launch = controls.verify;
			if (open && launch)
				button("Resume in Verify", () =>
					launch(taskId, guideId, observationId),
				);
			body.append(
				node(
					"p",
					a.status === "superseded"
						? "A newer guide replaced this step."
						: open
							? launch
								? "Continue at the saved observation."
								: "Open Needs you in the local dashboard to resume this step."
							: `Step feedback · ${a.answer} · Final review is separate.`,
				),
			);
			break;
		}
		case "ManualStep":
			reference.textContent = "Manual step";
			respond("I’ve done this", "report");
			respond("Still blocked", "blocked", "secondary-action");
			if (!open)
				body.append(
					node("p", "Reported by you. Any required checks are still separate."),
				);
			break;
	}
	if (open && r.component !== "VerifyStep") {
		if (!ticket)
			body.append(
				node("p", "Open the local dashboard to respond.", "inline-contact"),
			);
		else if (r.component !== "DeploymentReview")
			body.append(
				node(
					"p",
					controls.chat
						? "Your reply will ask Umpire to follow up in chat."
						: "After replying, send “$umpire resume” in the project chat.",
					"inline-contact",
				),
			);
	}
	detail.append(metadataList(fields));
	return panel;
}
export function renderActions(
	target: HTMLElement,
	list: ActionList,
	controls: Controls,
	single = false,
) {
	const active = target.contains(document.activeElement)
		? document.activeElement
		: null;
	const current =
		active?.closest<HTMLElement>("[data-request]")?.dataset.request;
	const expanded = new Set(
		Array.from(
			target.querySelectorAll<HTMLElement>(
				"[data-request]:has([aria-expanded=true])",
			),
			(p) => p.dataset.request,
		),
	);
	const build = (a: ActionRecord) => {
		const item = card(a, controls);
		if (expanded.has(a.id))
			item.querySelector<HTMLButtonElement>(".inline-toggle")?.click();
		return item;
	};
	const items = list.actions.map(build);
	const empty = !single && !items.length;
	if (empty) {
		const panel = node("article", undefined, "widget-shell empty-inbox");
		const header = node("header", undefined, "inline-head");
		const title = node("div", undefined, "inline-label");
		title.append(node("span", "Umpire", "wordmark"), "Needs you");
		header.append(
			title,
			node("h2", "No requests waiting for you.", "widget-title"),
		);
		panel.append(header);
		items.push(panel);
	}
	if (list.recent.length) {
		if (single) items.push(...list.recent.map(build));
		else {
			const history = node("details", undefined, "action-history");
			history.open =
				(target.querySelector<HTMLDetailsElement>(".action-history")?.open ??
					!!target.closest("dialog")) ||
				list.recent.some((a) => a.id === current);
			history.append(
				node("summary", `Recent responses · ${list.recent.length}`),
				...list.recent.map(build),
			);
			if (empty) items[0].append(history);
			else items.push(history);
		}
	}
	target.replaceChildren(...items);
	if (active?.matches("summary"))
		target.querySelector("summary")?.focus({ preventScroll: true });
	if (current) {
		const panel = target.querySelector<HTMLElement>(
			`[data-request="${current}"]`,
		);
		const buttons = Array.from(
			panel?.querySelectorAll<HTMLElement>("button,a") ?? [],
		);
		(
			buttons.find((b) => b.textContent === active?.textContent) ??
			panel?.querySelector<HTMLButtonElement>(".inline-toggle")
		)?.focus({ preventScroll: true });
	}
}
