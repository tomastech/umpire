import type { DashboardGuide } from "@umpire/contracts/dashboard-model";
import { z } from "zod";
import { node } from "./dashboard-board.ts";
import {
	expected,
	receipt,
	result,
	reviewFields,
	reviewTime,
} from "./sync-review-fields.ts";

const preview = z.strictObject({
	...reviewFields,
	digest: z.string().regex(/^[a-f0-9]{64}$/),
	origin: z.url(),
	volunteer: z
		.object({ endpoint: z.url(), expires: z.number().int() })
		.optional(),
});
const grant = z.strictObject({
	expires: reviewFields.expires,
	review: z.uuid(),
});
const issued = grant.extend({ url: z.url() });
const inbox = z.strictObject({
	invitations: z.array(
		grant.extend({
			feedback: z.array(
				receipt.extend({
					answers: z.array(z.strictObject({ expected, result })).max(64),
				}),
			),
			revoked: z.boolean(),
			snapshot: reviewFields.snapshot,
		}),
	),
});

export function reviewDialog(
	guide: DashboardGuide,
	send: (input: Record<string, unknown>) => Promise<unknown>,
) {
	const dialog = node("dialog");
	dialog.id = "share-review";
	dialog.setAttribute("aria-label", "Share review");
	const header = node("header");
	const close = node("button", "Close");
	close.onclick = () => dialog.close();
	header.append(node("h2", "Share review"), close);
	const label = node("label", "Summary for the guest (optional)", "form-field");
	const summary = node("input");
	summary.maxLength = 800;
	summary.spellcheck = false;
	summary.autocomplete = "off";
	label.append(summary);
	const inspect = node("button", "Preview invitation");
	const contents = node("section");
	const status = node("p", "", "status");
	status.setAttribute("role", "status");
	status.tabIndex = -1;
	const inboxHeading = node("header");
	const refresh = node("button", "Refresh inbox");
	const invitations = node("div");
	inboxHeading.append(node("h3", "Guest feedback"), refresh);
	dialog.append(
		header,
		node("strong", `${guide.name} · ${guide.head.slice(0, 10)}`),
		label,
		inspect,
		contents,
		status,
		inboxHeading,
		node(
			"p",
			"Guests can report observations. Their feedback never approves work.",
			"muted",
		),
		invitations,
	);
	dialog.onkeydown = (event) => event.stopPropagation();
	dialog.onclose = () => dialog.remove();
	document.body.append(dialog);
	dialog.showModal();

	function announce(message: string, error = false) {
		status.textContent = message;
		status.dataset.error = String(error);
	}
	async function run(
		progress: string,
		failure: string,
		operation: () => Promise<void>,
	) {
		if (!dialog.open || dialog.ariaBusy === "true") return;
		dialog.ariaBusy = "true";
		const pending = Array.from(dialog.querySelectorAll("button")).filter(
			(button) => button !== close,
		);
		for (const action of pending) action.setAttribute("aria-disabled", "true");
		summary.readOnly = true;
		announce(progress);
		try {
			await operation();
		} catch {
			announce(failure, true);
			if (dialog.open) status.focus();
		} finally {
			for (const action of pending) action.removeAttribute("aria-disabled");
			dialog.ariaBusy = "false";
			// The copy button and manual link both refer to the issued summary.
			summary.readOnly =
				!!contents.dataset.review && contents.childElementCount > 0;
		}
	}
	function revoke(review: string) {
		const button = node("button", "Revoke link");
		button.onclick = () =>
			run(
				"Revoking link…",
				"Revocation could not be confirmed. Refresh the inbox before retrying.",
				async () => {
					z.strictObject({ revoked: z.literal(true) }).parse(
						await send({ action: "revoke", review }),
					);
					if (contents.dataset.review === review) contents.replaceChildren();
					await loadInbox();
					announce("Link revoked. Previously received feedback is preserved.");
					refresh.focus();
				},
			);
		return button;
	}
	async function loadInbox() {
		const { invitations: list } = inbox.parse(await send({ action: "inbox" }));
		invitations.replaceChildren();
		if (!list.length)
			invitations.append(node("p", "No invitations for this guide."));
		for (const { review, expires, revoked, feedback, snapshot } of list) {
			const row = node("article");
			const expired = Date.parse(expires) <= Date.now();
			const state = revoked ? "Revoked" : expired ? "Expired" : "Expires";
			row.append(
				node("strong", `Guest · ${review.slice(0, 8)} · Revision ${snapshot}`),
				node("p", revoked ? state : `${state} ${reviewTime(expires)}`, "muted"),
			);
			if (revoked || expired) {
				if (contents.dataset.review === review) contents.replaceChildren();
			} else if (contents.dataset.review !== review) row.append(revoke(review));
			for (const reply of feedback) {
				const heading =
					reply.status === "historical"
						? "Received · Historical build"
						: "Received";
				row.append(node("h4", heading), node("code", reply.receipt));
				const results = node("ol");
				for (const answer of reply.answers) {
					const item = node("li", answer.expected);
					item.prepend(node("strong", `${answer.result} · `));
					results.append(item);
				}
				row.append(results);
			}
			invitations.append(row);
		}
	}
	refresh.onclick = () =>
		run(
			"Loading feedback…",
			"Sharing unavailable. Start umpire sync serve and select a shareable guide.",
			async () => {
				await loadInbox();
				announce("");
			},
		);
	refresh.click();

	summary.oninput = () => {
		contents.replaceChildren();
		announce("");
	};
	inspect.onclick = () =>
		run(
			"Preparing local preview…",
			"Preview unavailable. Start umpire sync serve, select a current shareable guide and remove any private details.",
			async () => {
				contents.replaceChildren();
				delete contents.dataset.review;
				const review = preview.parse(
					await send({ action: "preview", summary: summary.value }),
				);
				const { origin, expires } = review;
				const local = /^http:\/\/127\.0\.0\.1:[1-9]\d{0,4}$/.test(origin);
				const endpoint = new URL(origin);
				if (
					origin !== endpoint.origin ||
					(!local && endpoint.protocol !== "https:") ||
					Date.parse(expires) <= Date.now()
				)
					throw new Error();
				const issue = node("button", "Create review link", "primary-action");
				const observations = node("ol");
				for (const { expected } of review.criteria)
					observations.append(node("li", expected));
				const heading = node("h3", "Guest preview");
				heading.tabIndex = -1;
				contents.append(
					heading,
					node("strong", review.title),
					node(
						"p",
						`Revision ${review.snapshot} · Build ${review.build} · Expires ${reviewTime(expires)}`,
					),
				);
				if (review.summary) contents.append(node("p", review.summary));
				if (review.volunteer)
					contents.append(
						node(
							"p",
							`If direct WebRTC fails, the guest may connect to ${review.volunteer.endpoint} until ${reviewTime(new Date(review.volunteer.expires).toISOString())}. This volunteer sees network addresses and traffic size. Only one invitation can use this reservation.`,
						),
					);
				contents.append(
					observations,
					node(
						"p",
						"One guest can read this review and mark each observation as passed, failed, blocked or uncertain. Anyone with the link can claim it first.",
					),
					node(
						"p",
						`The link discloses ${origin}. ${local ? "This address works only on this device." : "Check that the guest can reach this address."}`,
					),
					issue,
				);
				announce(
					"Nothing has been shared. Check the preview for private information.",
				);
				heading.focus();
				issue.onclick = () =>
					run(
						"Creating link…",
						"Link creation could not be confirmed. Check the inbox and preview again.",
						() => createLink(review),
					);
			},
		);
	async function createLink(review: z.infer<typeof preview>) {
		const { origin, digest, expires } = review;
		contents.replaceChildren();
		if (Date.parse(expires) <= Date.now()) throw new Error();
		const invitation = issued.parse(
			await send({
				action: "issue",
				digest,
				expires,
				summary: review.summary,
			}),
		);
		const url = new URL(invitation.url);
		if (
			invitation.url !== `${origin}/${url.hash}` ||
			!/^#[a-f0-9]{64}(?:~[a-zA-Z0-9_-]{1,1400})?(?:\.[a-f0-9]{24}\.[a-f0-9]{64}\.[a-f0-9]{64}\.\d{13})?$/.test(
				url.hash,
			) ||
			invitation.expires !== expires
		)
			throw new Error();
		const copy = node("button", "Copy review link", "primary-action");
		copy.onclick = async () => {
			if (dialog.ariaBusy === "true") return;
			if (Date.parse(expires) <= Date.now()) {
				contents.replaceChildren();
				summary.readOnly = false;
				announce(
					"Link expired. Preview again to create a new invitation.",
					true,
				);
				return;
			}
			try {
				await navigator.clipboard.writeText(invitation.url);
				announce("Review link copied. Share it privately with one guest.");
			} catch {
				announce(
					"Clipboard access denied. Select and copy the link manually.",
					true,
				);
				const manual = node("input");
				manual.setAttribute("aria-label", "Review link");
				manual.autocomplete = "off";
				manual.readOnly = true;
				manual.value = invitation.url;
				copy.replaceWith(manual);
				manual.focus();
				manual.select();
			}
		};
		contents.dataset.review = invitation.review;
		contents.append(
			node("strong", `Link ready · Expires ${reviewTime(expires)}`),
			copy,
			revoke(invitation.review),
		);
		announce("Copy the link now. It cannot be retrieved after closing.");
		copy.focus();
	}
}
