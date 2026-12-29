import { z } from "zod";
import {
	receipt,
	result,
	reviewFields,
	reviewTime,
} from "./sync-review-fields.ts";

const snapshot = z.strictObject({
	...reviewFields,
	review: z.uuid(),
});

function node<K extends keyof HTMLElementTagNameMap>(
	tag: K,
	text = "",
	style = "",
) {
	const element = document.createElement(tag);
	element.textContent = text;
	element.className = style;
	return element;
}

async function reviewerSession(token: string) {
	const session = crypto.randomUUID();
	try {
		const hash = await crypto.subtle.digest(
			"SHA-256",
			new TextEncoder().encode(token),
		);
		const key = `umpire.review.${btoa(String.fromCharCode(...new Uint8Array(hash)))}`;
		const saved = z.uuid().safeParse(sessionStorage.getItem(key));
		if (saved.success) return saved.data;
		sessionStorage.setItem(key, session);
	} catch {
		// Private windows may only allow this page to retain the session.
	}
	return session;
}

export function mountReview(
	root: HTMLElement,
	exchange: (request: unknown) => Promise<unknown>,
	token: string,
	volunteer = false,
) {
	const brand = node("header", "", "umpire-brand");
	brand.append(
		node("span", "", "umpire-logo"),
		node("b", "Umpire"),
		node("span", "Guest review"),
	);
	const content = node("section", "", "invitation");
	const title = node("h1", "Review invitation");
	title.tabIndex = -1;
	const action = node("button", "Open review");
	action.type = "button";
	const status = node("p");
	status.setAttribute("role", "status");
	content.append(
		title,
		node(
			"p",
			"Select Open review to reserve the invitation for this browser tab. Keep it open until you receive a receipt.",
		),
		action,
		status,
	);
	if (volunteer)
		action.before(
			node(
				"p",
				"If a direct connection fails, an approved volunteer may forward the encrypted review and see your network address and message sizes.",
			),
		);
	root.replaceChildren(brand, content);

	let session: string;
	let busy = false;
	function pending(message: string) {
		busy = true;
		action.setAttribute("aria-disabled", "true");
		status.textContent = message;
	}
	function ready(label: string, message: string) {
		busy = false;
		action.removeAttribute("aria-disabled");
		action.textContent = label;
		status.textContent = message;
	}
	action.onclick = async () => {
		if (busy) return;
		pending("Opening review…");
		try {
			session ??= await reviewerSession(token);
			const response = await exchange({
				kind: "review.open",
				session,
				token,
				v: 1,
			});
			const parsed = snapshot.safeParse(response);
			if (!parsed.success) {
				ready(
					"Retry opening",
					"This review is incompatible. Ask the author for a new link.",
				);
				return;
			}
			show(parsed.data);
		} catch (error) {
			ready(
				"Retry opening",
				error instanceof Error && error.name === "Error"
					? error.message
					: "Couldn’t open this review. Check your connection or ask for a new link.",
			);
		}
	};

	function show(review: z.infer<typeof snapshot>) {
		const { criteria, expires } = review;
		const remaining = () => Date.parse(expires) - Date.now();
		function expire() {
			title.textContent = "Review expired";
			content.replaceChildren(
				title,
				node("p", "Ask the author for a new invitation."),
			);
			title.focus();
		}
		if (remaining() <= 0) return expire();
		const timeout = setTimeout(expire, Math.min(remaining(), 2_147_483_647));
		title.textContent = review.title;
		content.className = "observations";
		const build = node("p", `Revision ${review.snapshot} · Build `, "build");
		build.append(
			node("code", review.build),
			` · Expires ${reviewTime(expires)}`,
		);
		const progress = node("p", "", "progress");
		progress.setAttribute("role", "status");
		content.replaceChildren(title, build);
		if (review.summary) content.append(node("p", review.summary, "summary"));
		content.append(progress);
		const choices = criteria.map(({ expected }, index) => {
			const group = node("fieldset");
			group.append(node("legend", `${index + 1}. ${expected}`));
			const options = node("div");
			for (const value of result.options) {
				const input = node("input");
				input.type = "radio";
				input.name = `observation-${index}`;
				input.value = value;
				input.onchange = update;
				const label = node("label", value[0].toUpperCase() + value.slice(1));
				label.prepend(input);
				options.append(label);
			}
			group.append(options);
			content.append(group);
			return group;
		});
		function answers() {
			return choices.flatMap((group, index) => {
				const selected = group.querySelector<HTMLInputElement>("input:checked");
				return selected
					? [{ criterion: criteria[index].criterion, result: selected.value }]
					: [];
			});
		}
		function update() {
			const count = answers().length;
			action.disabled = count !== criteria.length;
			progress.textContent = `${count} of ${criteria.length} reviewed`;
		}
		ready("Send feedback", "");
		content.append(
			node(
				"p",
				"Your answers go to the author as guest feedback. Approval stays with the local reviewer.",
			),
			action,
			status,
		);
		update();
		title.focus();

		const submission = crypto.randomUUID();
		action.onclick = async () => {
			if (busy || action.disabled) return;
			if (remaining() <= 0) return expire();
			pending("Sending feedback…");
			for (const group of choices) group.disabled = true;
			try {
				const response = await exchange({
					answers: answers(),
					kind: "review.feedback",
					review: review.review,
					session,
					snapshot: review.snapshot,
					submission,
					token,
					v: 1,
				});
				const parsed = receipt.safeParse(response);
				if (!parsed.success) throw new Error("No valid receipt yet.");
				clearTimeout(timeout);
				title.textContent = "Feedback received";
				const historical = parsed.data.status === "historical";
				const id = node("p", "Receipt ", "build");
				id.append(node("code", parsed.data.receipt));
				content.replaceChildren(
					title,
					node(
						"p",
						historical
							? "The build changed. Your feedback was saved as historical and won’t count toward the current build."
							: "The author received your observations. You can close this tab.",
					),
					id,
				);
				title.focus();
			} catch (error) {
				ready(
					"Retry sending",
					`Pending. ${error instanceof Error && error.name === "Error" ? error.message : "Check your connection."} Retry to confirm delivery of these same answers.`,
				);
			}
		};
	}
}
