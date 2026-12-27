import type { GuideTarget } from "@umpire/contracts/web-guide";
import type { Interaction } from "@umpire/contracts/web-guide-regression";
import type { eventWithTime } from "rrweb";
import { privateSelector, start } from "./web-guide-recorder.ts";

export { privateSelector };

const controls =
	"[data-testid],button,input,select,textarea,a,[role],[aria-label]";
const keys = new Set([
	"Escape",
	"Enter",
	" ",
	"Tab",
	"ArrowDown",
	"ArrowUp",
	"ArrowLeft",
	"ArrowRight",
]);

export function connectLiveRecorder(
	port: MessagePort,
	url: string,
	synthetic: boolean,
) {
	const session = new AbortController();
	const { signal } = session;
	let searches: { name: string; value: string }[] = [];
	let targets: GuideTarget[] = [];
	let recorder: ReturnType<typeof start> | undefined;
	let timer = 0;
	let actions = 0;
	let picker: CSSStyleSheet | undefined;
	let events: eventWithTime[] = [];

	function flush() {
		if (!events.length) return;
		port.postMessage({ events });
		events = [];
	}
	function stop(gap?: string) {
		clearInterval(timer);
		recorder?.finish();
		recorder = undefined;
		flush();
		port.postMessage(gap ? { gap } : { stopped: true });
	}
	function check() {
		if (
			location.href !== url ||
			document.hidden ||
			(recorder && recorder.elapsed() > 86_400_000)
		) {
			if (recorder)
				stop(
					document.hidden
						? "Preview hidden."
						: location.href !== url
							? "Preview route changed."
							: "Recording exceeded the segment limit.",
				);
			return false;
		}
		return true;
	}
	function send(interaction: Interaction) {
		if (++actions > 500)
			return stop("Recording exceeded the interaction limit.");
		port.postMessage({ interaction });
	}
	function cancel() {
		if (!picker) return;
		document.adoptedStyleSheets = document.adoptedStyleSheets.filter(
			(s) => s !== picker,
		);
		picker = undefined;
	}
	function locate(control: Element): GuideTarget | undefined {
		const name = control.getAttribute("aria-label");
		if (
			name &&
			control.matches("input[type=search]") &&
			searches.some((s) => s.name === name)
		)
			return { by: "role", name, role: "searchbox" };
		const id = control.closest("[data-testid]")?.getAttribute("data-testid");
		if (
			id &&
			(targets.some((t) => t.by === "testId" && t.name === id) ||
				(synthetic && /^[\w:#.-]{1,120}$/.test(id)))
		)
			return { by: "testId", name: id };
		return targets.find(
			(t) =>
				t.by !== "testId" &&
				(t.name === name ||
					(t.by === "role" &&
						control.matches(
							t.role === "button" ? "button" : `[role="${CSS.escape(t.role)}"]`,
						) &&
						control.textContent?.trim() === t.name)),
		);
	}
	function interaction(event: Event) {
		if (
			!event.isTrusted ||
			(!recorder && !picker) ||
			!(event.target instanceof Element) ||
			!check()
		)
			return;
		const node = event.target;
		const control = node.closest(controls) ?? node;
		const blocked = node.closest(privateSelector);
		const keyboard = event instanceof KeyboardEvent;
		if (picker) {
			if (event.type === "pointerover" || (keyboard && event.key === "Tab"))
				return;
			event.preventDefault();
			event.stopImmediatePropagation();
			if (keyboard && event.key === "Escape") {
				cancel();
				port.postMessage({ cancelled: true });
			} else if (
				event.type === "click" ||
				(keyboard && (event.key === "Enter" || event.key === " "))
			) {
				cancel();
				const target = blocked ? undefined : locate(control);
				const { x, y, width, height } = control.getBoundingClientRect();
				port.postMessage({
					picked: {
						label:
							target?.name ?? (blocked ? "Private element" : control.localName),
						rect: { height, width, x, y },
						target,
					},
				});
			}
			return;
		}
		if (!recorder || blocked) return;
		const time = recorder.elapsed();
		if (keyboard) {
			if (
				!event.repeat &&
				!event.isComposing &&
				!event.metaKey &&
				!event.ctrlKey &&
				!event.altKey &&
				!event.shiftKey &&
				keys.has(event.key)
			)
				send({
					key: event.key === " " ? "Space" : event.key,
					kind: "press",
					time,
				});
			return;
		}
		const target = locate(control);
		if (!target) return;
		if (
			event.type === "input" &&
			node instanceof HTMLInputElement &&
			target.by === "role" &&
			target.role === "searchbox" &&
			searches.some(
				(s) => s.name === target.name && s.value.startsWith(node.value),
			)
		) {
			send({ kind: "fill", target, time, value: node.value });
		} else if (
			event.type === "click" &&
			event instanceof MouseEvent &&
			event.detail > 0
		) {
			send({ kind: "click", target, time });
		} else if (
			event.type === "pointerover" &&
			event instanceof PointerEvent &&
			(!(event.relatedTarget instanceof Node) ||
				!control.contains(event.relatedTarget))
		) {
			send({ kind: "hover", target, time });
		}
	}
	for (const type of [
		"click",
		"pointerover",
		"pointerdown",
		"mousedown",
		"pointerup",
		"mouseup",
		"keydown",
		"input",
	]) {
		window.addEventListener(type, interaction, { capture: true, signal });
	}
	window.addEventListener(
		"resize",
		() => {
			if (recorder) stop("Preview resized.");
		},
		{ signal },
	);
	document.addEventListener("visibilitychange", check, { signal });
	port.onmessage = ({ data }) => {
		if (data?.action === "cancel") return cancel();
		if (data?.action === "stop") return stop();
		if (data?.action === "flush") return flush();
		if (data?.action !== "pick" && data?.action !== "start") return;
		if (!check()) return port.postMessage({ gap: "Preview unavailable." });
		if (Array.isArray(data.targets)) targets = data.targets;
		if (Array.isArray(data.searches)) searches = data.searches;
		if (data.action === "pick") {
			cancel();
			picker = new CSSStyleSheet();
			picker.replaceSync(
				"* {cursor: crosshair !important} :hover:not(:has(:hover)), :focus-visible {outline:3px solid #ffca07 !important;outline-offset:2px !important}",
			);
			document.adoptedStyleSheets.push(picker);
			return;
		}
		if (recorder) return;
		if (document.querySelector("iframe,frame,object,embed,portal,fencedframe"))
			return stop("Nested content cannot be recorded.");
		try {
			actions = 0;
			recorder = start(searches, {
				emit(event) {
					if (location.href === url && !document.hidden) events.push(event);
				},
				failed: stop,
				synthetic,
			});
			timer = window.setInterval(() => {
				if (check()) flush();
			}, 250);
			flush();
		} catch {
			events = [];
			stop("Recording could not start.");
		}
	};
	return () => {
		if (recorder) stop("Preview navigated.");
		cancel();
		session.abort();
		port.onmessage = null;
	};
}
