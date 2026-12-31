import { createRequire } from "node:module";
import { resolve } from "node:path";
import type { Browser, ElementHandle, Page } from "@playwright/test";
import {
	checkpoints,
	type GuideAttempt,
	type GuideJourney,
	type GuideObservation,
	type GuideTarget,
	type WebGuide,
} from "@umpire/contracts/web-guide";
import {
	type Interaction,
	type RegressionInput,
	type RegressionResult,
	regressionInput,
} from "@umpire/contracts/web-guide-regression";
import {
	guardedPreview,
	guardPreview,
	permission,
	privateSelector,
} from "./web-guide-action.ts";
import { failureFrames } from "./web-guide-failure.ts";
import { locate } from "./web-guide-live.ts";

type Playwright = typeof import("@playwright/test");
const localOrigin = /^http:\/\/(127\.0\.0\.1|localhost|\[::1\])(:[0-9]+)?$/;
type Action =
	| { kind: "press"; key: string }
	| { kind: "click" | "hover"; target: GuideTarget }
	| { kind: "fill" | "pressSequentially"; target: GuideTarget; value: string }
	| { kind: "wait"; ms: number };

function inspectActions(
	input: RegressionInput,
	point: ReturnType<typeof checkpoints>[number],
) {
	const { journey, step } = point;
	const steps: Action[] = [];
	const observations: GuideObservation[] = [];
	for (const current of journey.steps.slice(
		0,
		journey.steps.indexOf(step) + 1,
	)) {
		const { action } = current;
		if (action.kind === "observe") continue;
		const item = input.interactions[steps.length];
		const kind = action.kind === "move" ? "hover" : action.kind;
		if (
			!item ||
			item.kind !== kind ||
			item.key !== ("key" in action ? action.key : undefined) ||
			item.value !== ("value" in action ? action.value : undefined) ||
			("target" in action ? !same(item.target, action.target) : !!item.target)
		)
			return;
		steps.push(
			action.kind === "fill" || action.kind === "press"
				? action
				: {
						kind: action.kind === "move" ? "hover" : action.kind,
						target: action.target,
					},
		);
		observations.push(current.observations[0]);
	}
	if (steps.length !== input.interactions.length) return;
	return { observations, simple: steps, steps };
}

function same(a: GuideTarget | undefined, b: GuideTarget) {
	return (
		a?.by === b.by &&
		a.name === b.name &&
		(a.by !== "role" || (b.by === "role" && a.role === b.role))
	);
}
function actions(
	input: RegressionInput,
	point: ReturnType<typeof checkpoints>[number],
) {
	const { journey, step, observation } = point;
	const allowed = journey.steps.map((s) => s.action);
	const required = allowed
		.slice(
			0,
			journey.steps.indexOf(step) +
				(input.target && !same(input.target, observation.target) ? 0 : 1),
		)
		.filter((a) => a.kind !== "observe");
	const steps: Action[] = [];
	const simple: Action[] = [];
	let last: Interaction | undefined;
	let pause = 0;
	for (const item of input.interactions) {
		const { kind, target, key, value, time } = item;
		if (last && time < last.time) return;
		const action = allowed.find((a) => {
			if (a.kind === "press") return kind === "press" && a.key === key;
			if (!("target" in a) || !same(target, a.target)) return false;
			if (kind === "click") return a.kind === "click" || a.kind === "fill";
			if (kind === "hover") return true;
			return (
				kind === "fill" &&
				a.kind === "fill" &&
				value !== undefined &&
				a.value.startsWith(value)
			);
		});
		if (!action && kind === "hover") continue;
		if (!action) return;
		const next = required[0];
		if (
			next &&
			(next.kind === "press"
				? kind === "press" && key === next.key
				: same(target, next.target) &&
					(next.kind === "move" ? kind === "hover" : next.kind === kind) &&
					(next.kind !== "fill" || next.value === value))
		)
			required.shift();
		if (kind === "press" && key) {
			steps.push({ key, kind });
			simple.push({ key, kind });
		} else if (target && kind === "fill" && value !== undefined) {
			const prior =
				last?.kind === "fill" && same(last.target, target) ? last : undefined;
			const prefix = prior?.value ?? "";
			const ms = prior ? Math.round(time - prior.time) : 0;
			if (ms >= 80 && ms <= 2000 && pause + ms <= 4000) {
				pause += ms;
				steps.push({ kind: "wait", ms });
			}
			steps.push(
				value.startsWith(prefix) && value.length === prefix.length + 1
					? { kind: "pressSequentially", target, value: value.slice(-1) }
					: { kind, target, value },
			);
			if (prior) simple.pop();
			simple.push({ kind, target, value });
		} else if (target && (kind === "click" || kind === "hover")) {
			steps.push({ kind, target });
			if (
				action.kind !== "fill" &&
				(kind !== "hover" || action.kind === "hover" || action.kind === "move")
			)
				simple.push({ kind, target });
		} else return;
		last = item;
	}
	if (required.length || steps.length > 100) return;
	return { simple, steps };
}

const quote = (s: string) =>
	JSON.stringify(s).replace(
		/[<>\u2028\u2029]/g,
		(c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`,
	);
function locator(t: GuideTarget) {
	const name = quote(t.name);
	if (t.by === "testId") return `page.getByTestId(${name})`;
	if (t.by === "label") return `page.getByLabel(${name}, { exact: true })`;
	return `page.getByRole(${quote(t.role)}, { name: ${name}, exact: true })`;
}
function line(step: Action) {
	if (step.kind === "press")
		return `await page.keyboard.press(${quote(step.key)});`;
	if (step.kind === "wait") return `await page.waitForTimeout(${step.ms});`;
	return `await ${locator(step.target)}.${step.kind}(${"value" in step ? quote(step.value) : ""});`;
}
async function perform(page: Page, step: Action, guard?: () => boolean) {
	if (guard) {
		if (step.kind === "pressSequentially" || step.kind === "wait")
			throw new Error();
		const control: ElementHandle<Element> =
			step.kind === "press"
				? await page.evaluateHandle(
						() => document.activeElement ?? document.body,
					)
				: await locate(page.mainFrame(), step.target).elementHandle();
		try {
			const access = await control.evaluate(permission, {
				key: step.kind === "press" ? step.key : undefined,
				kind: step.kind,
				sensitive: privateSelector,
			});
			if (access !== "safe" || !guard()) throw new Error();
			if (step.kind === "press") return await page.keyboard.press(step.key);
			if (step.kind === "fill") return await control.fill(step.value);
			return await control[step.kind]();
		} finally {
			await control.dispose().catch(() => {});
		}
	}
	if (step.kind === "press") return page.keyboard.press(step.key);
	if (step.kind === "wait") return page.waitForTimeout(step.ms);
	const target = locate(page.mainFrame(), step.target);
	if ("value" in step) return target[step.kind](step.value);
	return target[step.kind]();
}
type Plan = {
	origin: string;
	path: string;
	viewport: { width: number; height: number };
	original: string;
	target: GuideTarget;
	check: NonNullable<RegressionInput["check"]>;
	expected: string;
	inspect?: { guide: WebGuide; observations: GuideObservation[] };
};
// Run this same self-contained assertion in the generated Playwright spec.
function visibleText(nodes: Element[]) {
	const [node] = nodes;
	if (nodes.length !== 1 || !(node instanceof HTMLElement)) return;
	const { x, y, width, height } = node.getBoundingClientRect();
	if (
		width > 0 &&
		height > 0 &&
		node.checkVisibility({ opacityProperty: true, visibilityProperty: true }) &&
		node.contains(document.elementFromPoint(x + width / 2, y + height / 2))
	)
		// biome-ignore lint/performance/useDomNodeTextContent: Live review compares rendered innerText, including preserved whitespace.
		return node.innerText;
}

function source(plan: Plan, steps: Action[]) {
	const { origin, path, viewport, original, target, check, expected } = plan;
	const assertion = {
		checked: "expect(result).toBeChecked()",
		focused: "expect(result).toBeFocused()",
		hidden: "expect(result).toBeHidden()",
		hovered:
			'expect.poll(() => result.evaluate(el => el.matches(":hover"))).toBe(true)',
		text: `expect.poll(() => result.evaluateAll(${visibleText})).toBe(${quote(expected)})`,
		unchecked: "expect(result).not.toBeChecked()",
		value: `expect(result).toHaveValue(${quote(expected)})`,
		visible: "expect(result).toBeVisible()",
	};
	return `import { test, expect as baseExpect } from "@playwright/test";
const expect = baseExpect.configure({ timeout: 1000 });

test.use({ viewport: ${JSON.stringify(viewport)}, serviceWorkers: "block", acceptDownloads: false, storageState: { cookies: [], origins: [] } });
test.afterEach(async ({ context }) => {
  await context.unrouteAll({ behavior: "wait" });
});
test("Review finding", async ({ page, context }) => {
  const origin = process.env.UMPIRE_PREVIEW_ORIGIN || ${quote(origin)};
  if (!/^http:\\/\\/(127\\.0\\.0\\.1|localhost|\\[::1\\])(:[0-9]+)?$/.test(origin)) throw Error("Use a disposable local preview.");
  const build = process.env.UMPIRE_TEST_BUILD || ${quote(original)};
  const url = new URL(${quote(path)}, origin).href;
  await context.routeWebSocket("**/*", socket => socket.close());
  await context.route("**/*", async route => {
    const req = route.request();
    if (req.method() !== "GET" || new URL(req.url()).origin !== origin ||
      (req.isNavigationRequest() && req.url() !== url)) return route.abort();
    const response = await route.fetch({ maxRedirects: 0, timeout: 4000 });
    if (response.status() >= 300 && response.status() < 400) return route.abort();
    return route.fulfill({ response });
  });
  const response = await page.goto(url);
  expect(response?.status()).toBe(200);
  expect(response?.headers()["x-umpire-build"]).toBe(build);
  ${steps.map(line).join("\n  ")}
  const result = ${locator(target)};
  await ${assertion[check]};
  expect(page.url()).toBe(url);
});
`;
}

async function trial(
	browser: Browser,
	expect: Playwright["expect"],
	plan: Plan,
	build: string,
	steps: Action[],
	replay?: { guideId: string; journey: GuideJourney; observationId: string },
) {
	const { origin, path, viewport, target, check, expected, inspect } = plan;
	const url = new URL(path, origin).href;
	const context = await browser.newContext({
		acceptDownloads: false,
		serviceWorkers: "block",
		viewport,
	});
	const page = await context.newPage();
	const snapshot =
		replay &&
		failureFrames(
			page,
			replay.guideId,
			replay.journey,
			{ build, origin },
			!!inspect,
		);
	let invalid = false;
	const timeout = 15000;
	const deadline = performance.now() + timeout;
	const timer = setTimeout(() => void context.close(), timeout);
	try {
		page.setDefaultTimeout(2500);
		let guard: (() => boolean) | undefined;
		if (inspect) {
			const approved = { ...inspect.guide, preview: { build, origin } };
			const denied = await guardPreview(page, approved);
			guard = () =>
				!denied() && page.url() === url && guardedPreview(page, approved);
		} else {
			await context.routeWebSocket("**/*", (socket) => socket.close());
			await context.route("**/*", async (route) => {
				const req = route.request();
				if (
					req.method() !== "GET" ||
					new URL(req.url()).origin !== origin ||
					(req.isNavigationRequest() && req.url() !== url)
				) {
					invalid = true;
					return route.abort();
				}
				try {
					const response = await route.fetch({
						maxRedirects: 0,
						timeout: 4000,
					});
					if (response.status() >= 300 && response.status() < 400) {
						invalid = true;
						return route.abort();
					}
					return await route.fulfill({ response });
				} catch {
					invalid = true;
					await route.abort().catch(() => {});
				}
			});
		}
		const response = await page.goto(url);
		if (
			response?.status() !== 200 ||
			response.headers()["x-umpire-build"] !== build
		)
			return;
		for (const [i, step] of steps.entries()) {
			if (guard && !guard()) return;
			await perform(page, step, guard);
			if (snapshot && inspect && i < steps.length - 1) {
				if (guard && !guard()) return;
				const observation = inspect.observations[i];
				const rect = await locate(page.mainFrame(), observation.target)
					.boundingBox({ timeout: 300 })
					.catch(() => null);
				await snapshot(observation.id, "pending", rect ?? undefined);
			}
		}
		if (guard && !guard()) return;
		const result = locate(page.mainFrame(), target);
		const count = await result.count();
		if (count > 1 || (!count && !["hidden", "visible"].includes(check))) return;
		const sensitive = () =>
			result.evaluateAll(
				(elements, selector) =>
					elements.some(
						(node) =>
							!!node.closest(selector) || !!node.querySelector(selector),
					),
				privateSelector,
			);
		if (inspect && (await sensitive())) return;
		if (check === "value") await result.inputValue();
		if (check === "checked" || check === "unchecked") await result.isChecked();
		let passed = true;
		const options = { timeout: 1000 };
		try {
			switch (check) {
				case "focused":
					await expect(result).toBeFocused(options);
					break;
				case "checked":
					await expect(result).toBeChecked(options);
					break;
				case "unchecked":
					await expect(result).not.toBeChecked(options);
					break;
				case "visible":
					await expect(result).toBeVisible(options);
					break;
				case "hidden":
					await expect(result).toBeHidden(options);
					break;
				case "text":
					await expect
						.poll(() => result.evaluateAll(visibleText), options)
						.toBe(expected);
					break;
				case "value":
					await expect(result).toHaveValue(expected, options);
					break;
				case "hovered":
					await expect
						.poll(() => result.evaluate((el) => el.matches(":hover")), options)
						.toBe(true);
					break;
			}
		} catch (error) {
			if (!(error instanceof Error) || !("matcherResult" in error)) return;
			passed = false;
		}
		let attempt: GuideAttempt | undefined;
		if (
			(!passed || inspect) &&
			(!guard || guard()) &&
			!invalid &&
			replay &&
			snapshot &&
			page.url() === url &&
			deadline - performance.now() > 2000
		) {
			const rect =
				count === 1
					? await result.boundingBox({ timeout: 250 }).catch(() => null)
					: null;
			attempt = await snapshot(
				replay.observationId,
				passed ? "pass" : "fail",
				rect ?? undefined,
			);
		}
		await context.unrouteAll({ behavior: "wait" });
		if (
			!invalid &&
			(!guard || guard()) &&
			(!inspect || !(await sensitive())) &&
			!page.isClosed() &&
			page.url() === url &&
			(await result.count()) <= 1
		)
			return { attempt, passed };
	} finally {
		clearTimeout(timer);
		await context.close();
	}
}
export async function runRegression(
	guide: WebGuide,
	root: string,
	raw: RegressionInput,
	previous?: RegressionResult,
	synthetic = false,
	fix?: WebGuide["preview"],
	captureFailure?: (attempt: GuideAttempt) => void,
): Promise<RegressionResult> {
	return run(
		guide,
		root,
		raw,
		previous,
		synthetic ? "synthetic" : "manual",
		fix,
		captureFailure,
	);
}

export async function runInspectRegression(
	guide: WebGuide,
	root: string,
	input: RegressionInput,
	previous?: RegressionResult,
	fix?: WebGuide["preview"],
) {
	let attempt: GuideAttempt | undefined;
	const result = await run(
		guide,
		root,
		input,
		previous,
		"inspect",
		fix,
		(frame) => {
			attempt = frame;
		},
	);
	return { attempt, result };
}

async function run(
	guide: WebGuide,
	root: string,
	raw: RegressionInput,
	previous: RegressionResult | undefined,
	mode: "manual" | "inspect" | "synthetic",
	fix?: WebGuide["preview"],
	captureFailure?: (attempt: GuideAttempt) => void,
): Promise<RegressionResult> {
	const input = regressionInput.parse(raw);
	const { origin, build: original } = guide.preview;
	const build = input.build ?? original;
	const manual = (message: string): RegressionResult => ({
		build,
		failures: 0,
		message,
		source: "",
		status: "manual",
		trials: 0,
	});
	if (
		mode === "manual" ||
		guide.environment !== "chromium" ||
		!localOrigin.test(origin)
	)
		return manual("Choose a disposable local Chromium fixture first.");
	if (
		mode === "inspect" &&
		(Boolean(input.build) !== Boolean(previous) || (input.build && !fix))
	)
		return manual("Use the configured fix with an original reproduction.");
	if (
		input.build &&
		(input.build === original ||
			input.build.length !== original.length ||
			previous?.build !== original ||
			previous.status !== "reproduced" ||
			previous.failures < 2 ||
			previous.failures !== previous.trials)
	)
		return manual(
			"Reproduce this finding on the original build before selecting a distinct fix.",
		);
	const point = checkpoints(guide).find(
		(c) => c.observation.id === input.observationId,
	);
	if (!point || point.journey.steps.some((s) => s.route))
		return manual("Choose a single-page journey and a matching observation.");
	const { journey, observation } = point;
	const check = input.check ?? observation.check;
	const expected =
		input.expected ??
		(check === observation.check ? observation.expected : undefined);
	if (["value", "text"].includes(check) && expected === undefined)
		return manual("Enter the expected text or value.");
	const approved =
		mode === "inspect" ? inspectActions(input, point) : undefined;
	const sequence = mode === "inspect" ? approved : actions(input, point);
	if (!sequence)
		return manual(
			"Record a complete path from the start using only guided controls. Unknown actions and missing prerequisites cannot be replayed safely.",
		);
	const plan: Plan = {
		check,
		expected: expected ?? "",
		inspect: approved
			? {
					guide: { ...guide, journeys: [journey] },
					observations: approved.observations,
				}
			: undefined,
		origin,
		original,
		path: journey.route,
		target: input.target ?? observation.target,
		viewport: input.viewport ?? { height: 960, width: 1440 },
	};
	if (
		previous &&
		fix &&
		(build !== fix.build ||
			!(mode === "inspect" ? localOrigin : /^http:\/\/127\.0\.0\.1:\d+$/).test(
				fix.origin,
			))
	)
		return manual("Select the configured local fix.");
	const execution = previous && fix ? { ...plan, origin: fix.origin } : plan;
	const simple = source(plan, sequence.simple);
	let steps = sequence.steps;
	let spec = source(plan, steps);
	if (previous?.source === simple) {
		steps = sequence.simple;
		spec = simple;
	}
	if (previous && previous.source !== spec)
		return manual(
			"The recorded test changed. Reproduce the original finding again.",
		);
	if (spec.length > 128 * 1024)
		return manual("Record a shorter interaction history.");
	let browser: Browser | undefined;
	try {
		const load = createRequire(resolve(root, "package.json"));
		const { chromium, expect } = load("@playwright/test") as Playwright;
		browser = await chromium.launch({ headless: true, timeout: 10000 });
		const replay = captureFailure
			? { guideId: guide.guideId, journey, observationId: observation.id }
			: undefined;
		const attempts = async (actions: Action[]) =>
			Promise.all(
				[1, 2].map((n) =>
					trial(
						browser as Browser,
						expect,
						execution,
						build,
						actions,
						mode === "inspect" && n === 2 ? undefined : replay,
					),
				),
			);
		let results = await attempts(steps);
		if (results.includes(undefined))
			return manual(
				"Playwright could not verify the build, replay the controls or evaluate a unique target. Check the preview and recording.",
			);
		const failures = results.filter((result) => !result?.passed).length;
		if (failures === 2 && !previous && spec !== simple) {
			const simplified = await attempts(sequence.simple);
			if (simplified.every((result) => result?.passed === false)) {
				spec = simple;
				results = simplified;
			}
		}
		const attempt = results.find((result) => result?.attempt)?.attempt;
		if (attempt) {
			try {
				captureFailure?.({ ...attempt, regression: { check, expected } });
			} catch {}
		}
		const status =
			failures === 2
				? "reproduced"
				: failures
					? "intermittent"
					: input.build
						? "protected"
						: "not-reproduced";
		const message = {
			intermittent: "The expectation failed in one of two isolated runs.",
			"not-reproduced":
				"The expectation passed twice. Keep the recording for investigation.",
			protected:
				"The same test failed twice on the original build and passed twice on the selected fix.",
			reproduced: "The expectation failed in both isolated runs.",
		}[status];
		return {
			build,
			failures,
			message,
			source: spec,
			status,
			trials: results.length,
		};
	} catch {
		return manual(
			"Playwright could not run the test. Check the local Chromium installation, preview and recorded prerequisites.",
		);
	} finally {
		await browser?.close();
	}
}
