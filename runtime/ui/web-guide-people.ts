import {
	checkpoints,
	type GuideSession,
	type WebGuide,
} from "@umpire/contracts/web-guide";
import type { ReviewSummary } from "@umpire/contracts/web-guide-reviewers";

function element<K extends keyof HTMLElementTagNameMap>(
	tag: K,
	text = "",
	className = "",
) {
	const item = document.createElement(tag);
	item.textContent = text;
	item.className = className;
	return item;
}

export function people(ctx: {
	guide: WebGuide;
	reviewer: ReviewSummary;
	send: <T>(input: unknown) => Promise<T>;
	state: () => GuideSession;
	stop: () => Promise<void>;
	watch: (reviewer: string) => void;
	capture: boolean;
	rerun: () => Promise<void>;
}) {
	const trigger = document.querySelector<HTMLButtonElement>("#people");
	if (!trigger) return;
	trigger.hidden = false;
	const key = `${location.pathname}/reviewer`;
	const previous = `${key}/previous`;
	const checks = checkpoints(ctx.guide);
	const dialog = element("dialog");
	const heading = element("div", "", "row");
	const title = element("h2", "Independent review");
	title.id = "people-title";
	dialog.setAttribute("aria-labelledby", title.id);
	trigger.setAttribute("aria-haspopup", "dialog");
	const close = element("button", "Close");
	close.onclick = () => dialog.close();
	heading.append(title, close);
	const body = element("section");
	const status = element("p");
	status.setAttribute("role", "status");
	dialog.append(heading, status, body);
	dialog.onkeydown = (e) => {
		if (e.key === "Escape") e.stopPropagation();
	};
	document.body.append(dialog);

	let busy = false;
	async function run(task: () => void | Promise<void>) {
		if (busy) return;
		busy = true;
		dialog.setAttribute("aria-busy", "true");
		status.textContent = "";
		try {
			await task();
		} catch {
			status.textContent =
				"The review may have changed. Reload to reconnect and check saved decisions.";
			const reload = element("button", "Reload");
			reload.onclick = () => location.reload();
			status.append(" ", reload);
		} finally {
			busy = false;
			dialog.removeAttribute("aria-busy");
		}
	}
	function action(label: string, task: () => void | Promise<void>) {
		const button = element("button", label);
		button.type = "button";
		button.onclick = () => void run(task);
		return button;
	}

	function compare(review: ReviewSummary) {
		const { reviews, required, approvals } = review;
		if (review.configured)
			body.append(
				element(
					"strong",
					`${approvals} of ${required} approvals · ${review.approved ? "Approved" : reviews.some((r) => !r.approved) ? "Changes requested" : "Awaiting review"}`,
				),
			);
		else
			body.append(
				element(
					"p",
					"Local reviews can be compared. They cannot establish two different identities.",
				),
			);
		for (const r of reviews) {
			const line = element("div", "", "row");
			line.dataset.verdict = r.approved ? "confirm" : "reject";
			line.append(
				element("strong", r.name),
				element("span", r.approved ? "Approved" : "Changes requested"),
				element("small", new Date(r.submittedAt).toLocaleString()),
			);
			if (r.shared && ctx.capture) {
				const watch = action("Watch", () => {
					dialog.close();
					ctx.watch(r.id);
				});
				watch.setAttribute("aria-label", `Watch ${r.name}’s review`);
				line.append(watch);
			}
			body.append(line);
		}
		const disagreements = element("section");
		const matches = element("details");
		const label = element("summary");
		matches.append(label);
		const responses = reviews.map(
			(r) => new Map(r.decisions.map((d) => [d.observationId, d.verdict])),
		);
		for (const { observation } of checks) {
			const verdicts = responses.map((response) =>
				response.get(observation.id),
			);
			const line = element("p");
			line.append(element("strong", observation.question), element("br"));
			if (new Set(verdicts).size > 1) {
				line.dataset.verdict = "reject";
				line.append(
					reviews
						.map(
							(r, i) =>
								`${r.name} · ${verdicts[i] === "confirm" ? "Confirmed" : "Rejected"}`,
						)
						.join(" / "),
				);
				disagreements.append(line);
			} else {
				line.append(verdicts[0] === "confirm" ? "Confirmed" : "Rejected");
				matches.append(line);
			}
		}
		const count = disagreements.childElementCount;
		if (count)
			body.append(
				element(
					"div",
					`${count} ${count === 1 ? "disagreement" : "disagreements"}`,
					"label",
				),
				disagreements,
			);
		label.textContent =
			reviews.length === 1
				? "Your decisions"
				: `Matching checks (${checks.length - count})`;
		if (count < checks.length) body.append(matches);
	}

	function individual(review: ReviewSummary) {
		const state = ctx.state();
		const live = state.decisions.filter(
			(d) => d.mode === "native" && d.verdict !== "pending",
		);
		const complete =
			checks.length > 0 &&
			checks.every((c) =>
				live.some((d) => d.observationId === c.observation.id),
			);
		const eligible =
			complete &&
			(!!state.approval || live.some((d) => d.verdict === "reject"));
		body.append(
			element(
				"strong",
				`${live.length} of ${checks.length} live checks reviewed`,
			),
		);
		if (review.configured)
			body.append(
				element(
					"p",
					`${review.required} named ${review.required === 1 ? "approval" : "approvals"} required.`,
				),
			);
		if (!eligible) {
			body.append(
				element(
					"p",
					complete
						? ctx.guide.manual.length
							? "Manual checks still require a separate review."
							: "Approve your review before submitting it for comparison."
						: "Finish the live checks to compare results. Other decisions stay hidden until you submit.",
				),
			);
			return;
		}
		body.append(
			element(
				"p",
				"Submitting locks your decisions on this build and reveals them to other reviewers after they submit.",
			),
		);
		const share = element("input");
		share.type = "checkbox";
		if (ctx.capture) {
			const consent = element("label", "", "row");
			consent.append(
				share,
				"Share completed recordings, including annotations, with these reviewers",
			);
			body.append(consent);
		}
		const submit = action("Submit for comparison", async () => {
			await ctx.send({
				action: "submit",
				generation: state.generation,
				share: share.checked,
			});
			location.reload();
		});
		submit.className = "primary-action";
		body.append(submit);
	}

	async function refresh() {
		const review = await ctx.send<ReviewSummary>({ action: "comparison" });
		if (
			review.id !== ctx.reviewer.id ||
			review.submitted !== ctx.reviewer.submitted
		)
			throw new Error();
		body.replaceChildren(
			element(
				"div",
				`${review.name} · ${ctx.guide.head.slice(0, 12)}`,
				"label",
			),
		);
		if (review.submitted) compare(review);
		else individual(review);
		const row = element("div", "", "row");
		function reset() {
			sessionStorage.removeItem(key);
			sessionStorage.removeItem(previous);
			location.reload();
		}
		if (review.configured) row.append(action("Switch reviewer", reset));
		else {
			const history =
				sessionStorage.getItem(previous)?.split(",").filter(Boolean) ?? [];
			row.append(
				action("Verify independently", async () => {
					const { token } = await ctx.send<{ token: string }>({
						action: "independent",
					});
					const current = sessionStorage.getItem(key);
					if (current)
						sessionStorage.setItem(
							previous,
							[...history, current].slice(-16).join(","),
						);
					sessionStorage.setItem(key, token);
					location.reload();
				}),
			);
			if (review.id !== "local" && history.length) {
				row.append(
					action("Return to previous review", () => {
						const last = history.at(-1);
						if (!last) return reset();
						sessionStorage.setItem(key, last);
						sessionStorage.setItem(previous, history.slice(0, -1).join(","));
						location.reload();
					}),
				);
			} else if (review.id !== "local")
				row.append(action("Return to local review", reset));
		}
		row.append(
			action("Re-run checks", async () => {
				await ctx.rerun();
				dialog.close();
			}),
		);
		if (review.submitted)
			row.append(
				action("Refresh comparisons", async () => {
					await refresh();
					status.textContent = "Comparisons updated.";
					close.focus();
				}),
			);
		body.append(row);
	}
	trigger.onclick = () =>
		void run(async () => {
			body.replaceChildren();
			try {
				await ctx.stop();
			} finally {
				dialog.showModal();
			}
			status.textContent = "Loading review…";
			await refresh();
			status.textContent = "";
		});
}
