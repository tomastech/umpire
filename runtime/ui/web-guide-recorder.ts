import {
	EventType,
	type eventWithTime,
	IncrementalSource,
	record,
} from "rrweb";

export const privateSelector =
	"[data-umpire-private], [data-umpire-private] *, input[type=password], input[type=hidden], input[type=file], input[autocomplete~=one-time-code], [contenteditable], [contenteditable] *, iframe, object, embed";

const sources = new Set([
	IncrementalSource.Mutation,
	IncrementalSource.MouseMove,
	IncrementalSource.MouseInteraction,
	IncrementalSource.Scroll,
	IncrementalSource.Input,
]);

export function start(
	searches: { name: string; value: string }[],
	live?: {
		synthetic: boolean;
		emit(event: eventWithTime): void;
		failed(reason: string): void;
	},
) {
	const events: string[] = [];
	const strict = live && !live.synthetic;
	let epoch = 0;
	let count = 0;
	let last = 0;
	let size = 0;
	let invalid = false;
	const encoder = new TextEncoder();
	function maskInput(value: string, element: Element | null) {
		if (
			element?.matches("input[type=search]") &&
			!element.closest(privateSelector) &&
			searches.some(
				(s) =>
					s.name === element.getAttribute("aria-label") &&
					s.value.startsWith(value),
			)
		)
			return value;
		return "*".repeat(value.length);
	}
	function fail(reason: string) {
		if (!invalid && live && count >= 2)
			queueMicrotask(() => live.failed(reason));
		invalid = true;
	}
	const stop = record({
		blockSelector: privateSelector,
		emit(event) {
			if (invalid) return;
			if (event.type === EventType.Meta) {
				epoch = event.timestamp;
				event.data.href = "about:blank";
			} else if (
				event.type !== EventType.FullSnapshot &&
				(event.type !== EventType.IncrementalSnapshot ||
					!sources.has(event.data.source))
			)
				return;
			last =
				event.type === EventType.FullSnapshot && live
					? 0
					: Math.max(last, event.timestamp - epoch);
			if (
				live &&
				event.type === EventType.IncrementalSnapshot &&
				event.data.source === IncrementalSource.Input
			) {
				const input = record.mirror.getNode(event.data.id);
				event.data.text = maskInput(
					event.data.text,
					input instanceof Element ? input : null,
				);
			}
			const serialized = JSON.stringify(
				{
					data: event.data,
					timestamp: last,
					type: event.type,
				},
				function (key, value) {
					if (
						live &&
						key === "tagName" &&
						/^(?:iframe|frame|object|embed|portal|fencedframe)$/i.test(value)
					)
						fail("Nested content cannot be recorded.");
					if (live && key === "attributes" && value && !Array.isArray(value)) {
						const input =
							this.tagName === "input" ? record.mirror.getNode(this.id) : null;
						const field =
							input instanceof HTMLInputElement &&
							input.type === "search" &&
							!input.closest(privateSelector)
								? { type: "search", value: maskInput(input.value, input) }
								: {};
						if (strict)
							return {
								...field,
								...Object.fromEntries(
									Object.entries(value).filter(
										([attr]) =>
											/^(?:width|height|checked|disabled|hidden|open|rr_width|rr_height|rr_scrollLeft|rr_scrollTop)$/.test(
												attr,
											) &&
											/^(?:true|false|[0-9.]+(?:px|%)?|)$/.test(
												String(value[attr]),
											),
									),
								),
							};
						value = Object.fromEntries(
							Object.entries(value).filter(
								([attr, v]) =>
									(/^data-(?:theme|view|kind|state|color|lane)$/i.test(attr) &&
										(v == null || /^[\w-]{0,40}$/.test(String(v)))) ||
									!/^(?:value|data-.*|name|title|autocomplete|aria-valuetext|aria-description|aria-label|alt|placeholder)$/i.test(
										attr,
									),
							),
						);
						if (input) return { ...value, ...field };
					}
					if (strict && key === "textContent" && typeof value === "string")
						return value.replace(/\S/g, "*");
					if (
						key === "attributes" &&
						this.tagName === "style" &&
						/:\s*;/.test(value?._cssText)
					) {
						const style = record.mirror.getNode(this.id);
						if (
							style instanceof HTMLStyleElement &&
							style.textContent &&
							!style.closest("[data-umpire-private]")
						)
							return { ...value, _cssText: style.textContent };
					}
					if (key === "href" && value === "about:blank") return value;
					if (key === "attributes" && value && Object.hasOwn(value, "value"))
						return { ...value, value: undefined };
					if (
						key === "src" &&
						!strict &&
						typeof value === "string" &&
						/^data:image\/(?:png|jpeg|webp|gif|avif);base64,/i.test(value)
					)
						return value;
					if (
						/^(?:href|xlink:href|src|srcset|srcdoc|action|formaction|poster|nonce|integrity|autofocus|on\w+)$/i.test(
							key,
						)
					)
						return;
					return value;
				},
			);
			if (invalid) return;
			size += encoder.encode(serialized).length;
			if (count >= 10000 || size > 8 * 1024 * 1024 || last > 86_400_000)
				return fail("Recording exceeded the segment limit.");
			count++;
			if (live) live.emit(JSON.parse(serialized));
			else events.push(serialized);
		},
		ignoreSelector: "input[type=radio], input[type=checkbox]",
		maskAllInputs: true,
		maskInputFn: maskInput,
		maskTextSelector: strict ? "*" : "textarea",
		slimDOMOptions: true,
	});
	if (live && (!stop || !epoch || count < 2)) {
		stop?.();
		throw new Error("Missing snapshot.");
	}
	return {
		elapsed() {
			last = Math.max(last, Date.now() - epoch);
			return last;
		},
		finish() {
			const complete = !invalid;
			invalid = true;
			stop?.();
			if (stop && epoch && complete && events.length >= 3)
				return `[${events.join(",")}]`;
		},
	};
}
