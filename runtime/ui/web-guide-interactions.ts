import type { GuideAttempt } from "@umpire/contracts/web-guide";
import {
	EventType,
	type eventWithTime,
	IncrementalSource,
	Replayer,
} from "rrweb";

function inertAttributes(attributes: object) {
	return Object.entries(attributes).every(([key, value]) => {
		if (/^src$/i.test(key))
			return (
				typeof value === "string" &&
				/^data:image\/(?:png|jpeg|webp|gif|avif);base64,/i.test(value)
			);
		return !/^(?:on\w+|srcdoc|srcset|href|xlink:href|http-equiv|action|formaction|autofocus|poster)$/i.test(
			key,
		);
	});
}

function safeNode(node: unknown, depth = 0): boolean {
	if (!node || typeof node !== "object" || depth > 120 || !("type" in node))
		return false;
	if (node.type !== 0 && node.type !== 2)
		return (
			node.type === 1 || node.type === 3 || node.type === 4 || node.type === 5
		);
	if (
		node.type === 2 &&
		(!("tagName" in node) ||
			typeof node.tagName !== "string" ||
			/^(?:iframe|frame|base|object|embed|script|portal|fencedframe)$/i.test(
				node.tagName,
			) ||
			!("attributes" in node) ||
			!node.attributes ||
			typeof node.attributes !== "object" ||
			!inertAttributes(node.attributes))
	)
		return false;
	return (
		"childNodes" in node &&
		Array.isArray(node.childNodes) &&
		node.childNodes.every((child) => safeNode(child, depth + 1))
	);
}

export function interactions(
	root: HTMLElement,
	record: Pick<GuideAttempt, "rrweb" | "viewport">,
) {
	const screen = root.parentElement;
	if (!record.rrweb || !screen) return;
	const events = record.rrweb as eventWithTime[];
	let player: Replayer | undefined;
	try {
		for (const event of events) {
			if (
				event.type === EventType.FullSnapshot &&
				(event.data.node.type !== 0 || !safeNode(event.data.node))
			)
				return;
			if (event.type !== EventType.IncrementalSnapshot) continue;
			const data = event.data;
			if (
				data.source === IncrementalSource.Mutation &&
				(!data.adds.every((add) => safeNode(add.node)) ||
					!data.attributes.every((change) =>
						inertAttributes(change.attributes),
					) ||
					!Array.isArray(data.texts) ||
					!Array.isArray(data.removes))
			)
				return;
			if (data.source === IncrementalSource.MouseMove && !data.positions.length)
				return;
		}
		const replay = new Replayer(events, {
			insertStyleRules: [
				"@media (prefers-reduced-motion: reduce) { * { animation: none !important; transition: none !important } }",
			],
			mouseTail: false,
			root,
			showWarning: false,
			triggerFocus: false,
			useVirtualDom: false,
		});
		player = replay;
		replay.iframe.title = "Recorded page";
		replay.iframe.tabIndex = -1;
		const fit = () => {
			root.style.transform = `scale(${screen.clientWidth / record.viewport.width})`;
		};
		const resize = new ResizeObserver(fit);
		resize.observe(screen);
		fit();
		return {
			destroy() {
				resize.disconnect();
				replay.destroy();
			},
			render(ms: number, playing: boolean) {
				const at = Math.max(events[1].timestamp, ms) + 1;
				if (playing) replay.play(at);
				else replay.pause(at);
			},
		};
	} catch {
		player?.destroy();
		root.replaceChildren();
		return;
	}
}
