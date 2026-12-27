import type {
	GuideJourney,
	GuideObservation,
	GuideStep,
	LiveInspection,
	WebGuide,
} from "@umpire/contracts/web-guide";
import { liveInspection, targetRect } from "@umpire/contracts/web-guide";
import {
	type InspectFrame,
	inspectFrame,
} from "@umpire/contracts/web-guide-inspect";

const unavailable: LiveInspection = {
	message:
		"Check the preview integration, framing permission and X-Umpire-Build. Restart the journey to retry.",
	status: "paused",
};

export function nativePreview(
	frame: HTMLIFrameElement,
	guide: WebGuide,
	invalidate: () => void,
) {
	const { origin, build } = guide.preview;
	let channel: MessagePort | undefined;
	let journeyId: string | undefined;
	let performed: string | undefined;
	let navigating = false;
	function hide() {
		channel?.postMessage("hide");
		channel?.close();
		channel = undefined;
	}
	frame.addEventListener("load", () => {
		if (!navigating) performed = undefined;
		navigating = false;
		hide();
		invalidate();
	});
	function loadedWithin(ms: number) {
		return new Promise<boolean>((resolve) => {
			function loaded() {
				clearTimeout(timer);
				resolve(true);
			}
			const timer = setTimeout(() => {
				frame.removeEventListener("load", loaded);
				resolve(false);
			}, ms);
			frame.addEventListener("load", loaded, { once: true });
		});
	}
	async function inspect(
		{
			journey,
			step,
			observation,
		}: {
			journey: GuideJourney;
			step: GuideStep;
			observation: GuideObservation;
		},
		result: boolean,
		restart: boolean,
		mode?: "retry" | "prepare",
	): Promise<LiveInspection> {
		const prepare = mode === "prepare";
		const manual: LiveInspection = {
			message: step.instruction,
			status: "action",
		};
		if (restart || journeyId !== journey.id) {
			hide();
			performed = undefined;
			journeyId = journey.id;
			const loaded = loadedWithin(10000);
			frame.src = new URL(journey.route, origin).href;
			if (!(await loaded)) {
				journeyId = undefined;
				return unavailable;
			}
		}
		if (
			prepare &&
			(step.route ||
				step.action.kind === "move" ||
				step.action.kind === "hover")
		)
			return manual;
		if (result && step.action.kind !== "observe" && performed !== step.id)
			return manual;
		if (!result) {
			performed = undefined;
			navigating = false;
		}
		const pending = navigating && performed === step.id;
		const route =
			journey.steps
				.slice(0, journey.steps.indexOf(step) + Number(result))
				.findLast((s) => s.route)?.route ?? journey.route;
		channel?.close();
		const { port1, port2 } = new MessageChannel();
		channel = port1;
		const inspection = await new Promise<LiveInspection>((resolve) => {
			let connected = false;
			const fill =
				mode === "retry" && result && !step.route && step.action.kind === "fill"
					? step.action
					: undefined;
			let checkingValue = !!fill;
			let timer = setTimeout(() => finish(unavailable), 4000);
			const changed = () => finish(unavailable);
			frame.addEventListener("load", changed);
			function finish(info: LiveInspection) {
				clearTimeout(timer);
				frame.removeEventListener("load", changed);
				if (info === unavailable && channel === port1) hide();
				resolve(info);
			}
			port1.onmessage = ({ data }) => {
				if (channel !== port1 || !data) return finish(unavailable);
				if (!connected) {
					if (
						data.build !== build ||
						data.path !== new URL(route, origin).pathname
					)
						return finish(unavailable);
					connected = true;
					if (prepare && data.canPrepare !== true) return finish(manual);
					if (prepare && document.activeElement !== frame)
						frame.focus({ preventScroll: true });
					clearTimeout(timer);
					timer = setTimeout(() => finish(unavailable), 2000);
					port1.postMessage({
						action: step.action,
						id: step.id,
						observation: fill
							? { check: "value", expected: fill.value, target: fill.target }
							: result
								? observation
								: undefined,
						prepare,
					});
					return;
				}
				if (data.performed === true && !result && !prepare) {
					if (performed === step.id) return;
					performed = step.id;
					navigating = !!step.route && step.route !== route;
					window.dispatchEvent(
						new CustomEvent("umpire-performed", { detail: step.id }),
					);
					return;
				}
				if (data.resize && targetRect.safeParse(data.resize).success) {
					window.dispatchEvent(
						new CustomEvent("umpire-target", { detail: data.resize }),
					);
					return;
				}
				const info = liveInspection.safeParse(data.result).data;
				if (prepare) {
					if (!data.prepared || info?.status !== "ready") return finish(manual);
					performed = step.id;
					return finish(info);
				}
				if (
					!info ||
					info.status === "action" ||
					(info.status === "ready" && result && !info.rect)
				)
					return finish(unavailable);
				if (checkingValue) {
					checkingValue = false;
					if (info.status === "mismatch")
						return finish({ message: step.instruction, status: "action" });
					if (info.status === "ready") {
						port1.postMessage({
							action: step.action,
							id: step.id,
							observation,
						});
						return;
					}
				}
				finish(info);
			};
			frame.contentWindow?.postMessage("umpire-preview", origin, [port2]);
		});
		if (pending && inspection === unavailable) {
			if (navigating) await loadedWithin(6000);
			if (!navigating && performed === step.id)
				return inspect({ journey, observation, step }, true, false);
		}
		if (pending) navigating = false;
		return inspection;
	}
	async function snapshot(): Promise<InspectFrame> {
		const journey = guide.journeys.find((j) => j.id === journeyId);
		if (!journey || !frame.contentWindow) throw new Error();
		const paths = [journey.route, ...journey.steps.map((s) => s.route)].flatMap(
			(route) => (route ? [new URL(route, origin).pathname] : []),
		);
		hide();
		const { port1, port2 } = new MessageChannel();
		channel = port1;
		try {
			return await new Promise<InspectFrame>((resolve, reject) => {
				let path: string | undefined;
				const timeout = setTimeout(fail, 7000);
				function fail() {
					clearTimeout(timeout);
					reject(new Error("Could not inspect the current preview."));
				}
				port1.onmessage = ({ data }) => {
					if (channel !== port1 || !data) return fail();
					if (!path) {
						if (data.build !== build || !paths.includes(data.path))
							return fail();
						path = data.path;
						port1.postMessage({
							searches: journey.steps.flatMap(({ action }) =>
								action.kind === "fill" &&
								action.target.by === "role" &&
								action.target.role === "searchbox"
									? [{ name: action.target.name, value: action.value }]
									: [],
							),
						});
						return;
					}
					const result = inspectFrame.safeParse(data.frame);
					if (
						!result.success ||
						result.data.pathname !== path ||
						result.data.width !== frame.clientWidth ||
						result.data.height !== frame.clientHeight
					)
						return fail();
					clearTimeout(timeout);
					resolve(result.data);
				};
				frame.contentWindow?.postMessage("umpire-inspect", origin, [port2]);
			});
		} finally {
			if (channel === port1) hide();
		}
	}
	function explore(enabled: boolean) {
		frame.contentWindow?.postMessage(
			{ build, enabled, type: "umpire-explore" },
			origin,
		);
	}
	return { explore, hide, inspect, performed: () => performed, snapshot };
}
