import type {
	GuideObservation,
	GuideStep,
	GuideTarget,
	LiveInspection,
} from "@umpire/contracts/web-guide";
import { nativeSnapshot } from "./web-guide-native-snapshot.ts";
import { actionListener, spotlight } from "./web-guide-spotlight.ts";
import { exploration } from "./web-guide-targets.ts";

declare const privateSelector: string;
declare function connectLiveRecorder(
	port: MessagePort,
	url: string,
	synthetic: boolean,
): () => void;

const manual: LiveInspection = {
	message: "Perform this step in the preview.",
	status: "action",
};

function prepareAction(action: GuideStep["action"], node?: Element) {
	if (action.kind === "press" && action.key === "Escape") {
		const dialogs = document.querySelectorAll("dialog:modal");
		const dialog = dialogs[0];
		const focus =
			document.activeElement === document.body
				? dialog
				: document.activeElement;
		if (
			dialogs.length !== 1 ||
			!focus ||
			!(dialog instanceof HTMLDialogElement) ||
			!dialog.contains(focus) ||
			focus.closest(privateSelector)
		)
			return false;
		const event = new KeyboardEvent("keydown", {
			bubbles: true,
			cancelable: true,
			code: "Escape",
			key: "Escape",
		});
		if (focus.dispatchEvent(event) && dialog.open) {
			if (dialog.requestClose) dialog.requestClose();
			else if (dialog.dispatchEvent(new Event("cancel", { cancelable: true })))
				dialog.close();
		}
		return !dialog.open;
	}
	if (
		!(node instanceof HTMLElement) ||
		node.closest(privateSelector) ||
		node.closest(":disabled, [aria-disabled=true], [inert], a[href]")
	)
		return false;
	if (
		action.kind === "fill" &&
		(node instanceof HTMLTextAreaElement ||
			(node instanceof HTMLInputElement &&
				["text", "search"].includes(node.type))) &&
		!node.readOnly
	) {
		node.focus({ preventScroll: true });
		node.value = action.value;
		node.dispatchEvent(new Event("input", { bubbles: true }));
		return node.value === action.value;
	}
	if (
		action.kind !== "click" ||
		node.closest("form, [form], label, [download]")
	)
		return false;
	node.focus({ preventScroll: true });
	node.click();
	return true;
}

function matches(node: Element, observation: GuideObservation) {
	switch (observation.check) {
		case "focused":
			return document.activeElement === node || node.matches(":focus");
		case "checked":
			return node.matches(":checked,[aria-checked=true]");
		case "value":
			return "value" in node && node.value === observation.expected;
		case "text":
			return (
				// biome-ignore lint/performance/useDomNodeTextContent: Match Playwright's rendered text without hidden descendants.
				node instanceof HTMLElement && node.innerText === observation.expected
			);
		case "hovered":
		case "visible":
			return true;
	}
}

export function enableNativePreview({
	reviewOrigin,
	build,
	locate,
	synthetic = false,
}: {
	reviewOrigin: string;
	build: string;
	locate?: (target: GuideTarget) => Iterable<Element>;
	synthetic?: boolean;
}) {
	if (
		window === parent ||
		!/^http:\/\/127\.0\.0\.1:\d+$/.test(reviewOrigin) ||
		reviewOrigin === location.origin
	)
		return;
	let connection: MessagePort | undefined;
	let capture: MessagePort | undefined;
	let disconnect: (() => void) | undefined;
	let connected = false;
	const mask = spotlight({
		origin: location.origin,
		resize: async (rect) => {
			if (connected) connection?.postMessage({ resize: rect });
		},
	});
	let active: string | undefined;
	function hide() {
		active = undefined;
		mask.hide();
	}
	function inspect(
		port: MessagePort,
		id: string,
		action: GuideStep["action"],
		observation?: GuideObservation,
		prepare = false,
	): LiveInspection {
		const target =
			observation?.target ?? ("target" in action ? action.target : undefined);
		const listener =
			!prepare && !observation && action.kind !== "observe"
				? actionListener(
						action,
						async () => port.postMessage({ performed: true }),
						id,
					)
				: undefined;
		if (!target) {
			hide();
			if (prepare && !prepareAction(action)) return manual;
			if (listener) mask.arm(window, listener);
			return { message: "Perform the highlighted action.", status: "ready" };
		}
		const nodes =
			target.by === "testId"
				? document.querySelectorAll(
						`[data-testid="${CSS.escape(target.name)}"]`,
					)
				: Array.from(locate?.(target) ?? []);
		if (nodes.length !== 1) {
			hide();
			return nodes.length
				? {
						message: "More than one target matches. Refine the guide.",
						status: "ambiguous",
					}
				: {
						message: "No matching target. Retry or leave this check pending.",
						status: "missing",
					};
		}
		const node = nodes[0];
		if (prepare)
			node.scrollIntoView({
				behavior: "instant",
				block: "nearest",
				inline: "nearest",
			});
		const hover =
			observation?.check === "hovered"
				? "check"
				: !observation && (action.kind === "hover" || action.kind === "move")
					? "track"
					: undefined;
		const result = mask.show(node, active !== id, hover, listener);
		active = id;
		if (prepare && result.status === "ready") {
			hide();
			if (!prepareAction(action, node)) return manual;
		}
		if (result.status === "ready" && observation && !matches(node, observation))
			return {
				message: "The highlighted result differs from the expected state.",
				rect: result.rect,
				status: "mismatch",
			};
		return result;
	}
	let trail: ReturnType<typeof exploration> | undefined;
	function stopExplore() {
		trail?.stop();
		trail = undefined;
	}
	window.addEventListener("pagehide", () => {
		stopExplore();
		disconnect?.();
		capture?.close();
		capture = undefined;
		hide();
		connection?.close();
		connection = undefined;
	});
	window.addEventListener("message", async (event) => {
		if (
			event.origin === reviewOrigin &&
			event.source === parent &&
			event.data?.type === "umpire-explore" &&
			event.data.build === build
		) {
			stopExplore();
			if (event.data.enabled === true) trail = exploration(privateSelector);
			return;
		}
		const recording = event.data === "umpire-capture";
		const snapshot = event.data === "umpire-inspect";
		if (
			event.origin !== reviewOrigin ||
			event.source !== parent ||
			(!recording && !snapshot && event.data !== "umpire-preview") ||
			event.ports.length !== 1
		)
			return;
		const port = event.ports[0];
		if (recording) {
			disconnect?.();
			capture?.close();
			capture = port;
		} else {
			connection?.close();
			connected = false;
			connection = port;
		}
		const url = location.href;
		try {
			const response = await fetch(url, {
				cache: "no-store",
				credentials: "omit",
				mode: "same-origin",
				redirect: "error",
				signal: AbortSignal.timeout(3000),
			});
			void response.body?.cancel();
			if ((recording ? capture : connection) !== port) return;
			if (
				response.status !== 200 ||
				response.headers.get("X-Umpire-Build") !== build ||
				url !== location.href
			)
				throw new Error();
			if (recording) {
				disconnect = connectLiveRecorder(port, url, synthetic);
				port.postMessage({ build, path: location.pathname, ready: true });
				return;
			}
			const canPrepare =
				synthetic && /^http:\/\/127\.0\.0\.1:\d+$/.test(location.origin);
			let used = false;
			port.onmessage = async ({ data }) => {
				if (connection !== port) return;
				if (data === "hide") {
					connection = undefined;
					return hide();
				}
				const deadline = performance.now() + 1500;
				try {
					if (snapshot) {
						if (used || location.href !== url || !Array.isArray(data.searches))
							throw new Error();
						used = true;
						hide();
						const frame = await nativeSnapshot(privateSelector, data.searches);
						frame.recent = trail?.recent;
						if (connection !== port || location.href !== url) throw new Error();
						port.postMessage({ frame });
						return;
					}
					const prepare = data.prepare === true;
					if (prepare && (!canPrepare || used || data.observation))
						throw new Error();
					if (prepare) used = true;
					while (connection === port) {
						if (location.href !== url) throw new Error();
						const result = inspect(
							port,
							data.id,
							data.action,
							data.observation,
							prepare,
						);
						if (result.status !== "missing" || performance.now() >= deadline) {
							port.postMessage({
								prepared: prepare && result.status === "ready",
								result,
							});
							return;
						}
						await new Promise((resolve) => setTimeout(resolve, 50));
					}
				} catch {
					hide();
					port.postMessage({ changed: true });
				}
			};
			port.postMessage({ build, canPrepare, path: location.pathname });
			connected = true;
		} catch {
			if (capture === port)
				port.postMessage({ gap: "The preview build or route changed." });
			if (connection === port) {
				hide();
				port.postMessage({ changed: true });
			}
		}
	});
}
