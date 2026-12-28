import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

function listen({ name, origin }) {
	if (window !== window.top || location.origin !== origin) return;
	const controller = new AbortController();
	globalThis[`${name}Stop`] = () => controller.abort();
	for (const kind of ["move", "down", "up"]) {
		window.addEventListener(
			`pointer${kind}`,
			(event) => {
				if (event.isTrusted && event.pointerType === "mouse")
					globalThis[name](kind, event.clientX, event.clientY).catch(() => {});
			},
			{ capture: true, passive: true, signal: controller.signal },
		);
	}
}

async function startReplay(page, origin, journey) {
	const root = process.env.UMPIRE_PLUGIN_ROOT;
	const script = await readFile(
		root
			? join(root, "runtime/verify-recorder.js")
			: new URL("../../../runtime/verify-recorder.js", import.meta.url),
		"utf8",
	);
	const searches = journey.steps.flatMap(({ action }) =>
		action?.kind === "fill" &&
		action.target.by === "role" &&
		action.target.role === "searchbox"
			? [{ name: action.target.name, value: action.value }]
			: [],
	);
	return page.evaluateHandle(`(() => {
		if (window !== window.top || location.origin !== ${JSON.stringify(origin)}) return;
		${script}
		return UmpireRecorder.start(${JSON.stringify(searches)});
	})()`);
}

export async function recordWebJourney(
	{ page, testInfo, guide, journeyId, mask = [], rrweb = false },
	run,
) {
	const journey = guide.journeys.find((j) => j.id === journeyId);
	const viewport = page.viewportSize();
	const origin = guide.preview.origin;
	const onPreview = () => new URL(page.url()).origin === origin;
	if (
		guide.authentication ||
		!journey ||
		journey.test !== testInfo.title ||
		!viewport ||
		viewport.width > 32768 ||
		viewport.height > 32768 ||
		!onPreview() ||
		!/^[a-f0-9]{64}$/.test(guide.guideId) ||
		guide.head !== guide.preview.build
	)
		throw new Error(
			"Recording requires a matching web guide, test, viewport and preview.",
		);
	const attemptId = randomUUID();
	const directory = process.env.UMPIRE_E2E_ATTEMPTS;
	const file = directory
		? join(directory, attemptId, "attempt.json")
		: testInfo.outputPath("attempt.json");
	if (directory) await mkdir(join(directory, attemptId), { mode: 0o700 });
	const pointer = [];
	const frames = [];
	const attempt = {
		attemptId,
		browser:
			page.context().browser()?.browserType().name() ?? testInfo.project.name,
		frames,
		guideId: guide.guideId,
		journeyId,
		pointer,
		project: testInfo.project.name || "default",
		recordedAt: new Date().toISOString(),
		retry: testInfo.retry,
		schemaVersion: 1,
		status: "failed",
		test: testInfo.title,
		viewport,
	};
	let started = performance.now();
	const time = () => Math.round(performance.now() - started);
	const name = `umpire${attemptId.replaceAll("-", "")}`;
	const observations = new Map(
		journey.steps.flatMap((step) =>
			step.observations.map((o) => [o.id, o.target]),
		),
	);
	let bytes = 0;
	let overflow = false;
	const binding = await page.exposeBinding(name, ({ frame }, kind, x, y) => {
		if (
			frame !== page.mainFrame() ||
			!onPreview() ||
			!["move", "down", "up"].includes(kind) ||
			!Number.isFinite(x) ||
			!Number.isFinite(y) ||
			x < 0 ||
			y < 0 ||
			x > viewport.width ||
			y > viewport.height
		)
			return;
		if (pointer.length >= 10000) {
			overflow = true;
			return;
		}
		pointer.push({ kind, time: time(), x, y });
	});
	let script;
	let replay;
	function requirePreview() {
		const size = page.viewportSize();
		if (
			!onPreview() ||
			size?.width !== viewport.width ||
			size.height !== viewport.height
		)
			throw new Error("Recording stopped after a preview or viewport change.");
	}
	async function capture(observationId, target, locator, outcome) {
		requirePreview();
		const declared =
			target.by === "testId"
				? page.getByTestId(target.name)
				: target.by === "label"
					? page.getByLabel(target.name, { exact: true })
					: page.getByRole(target.role, { exact: true, name: target.name });
		const match = declared.and(locator);
		if (
			(await declared.count()) !== 1 ||
			(await locator.count()) !== 1 ||
			(await match.count()) !== 1
		)
			throw new Error(
				"Recording requires the unique target declared for this observation.",
			);
		const box = await match.boundingBox({ timeout: 500 }).catch(() => null);
		const rect =
			box &&
			box.width > 0 &&
			box.height > 0 &&
			box.x + box.width > 0 &&
			box.y + box.height > 0 &&
			box.x < viewport.width &&
			box.y < viewport.height &&
			box.width <= 32768 &&
			box.height <= 32768
				? box
				: null;
		const at = time();
		const image = await page.screenshot({
			mask: [
				page.locator('input[type="password"], [data-umpire-private]'),
				...mask,
			],
			quality: 76,
			scale: "css",
			type: "jpeg",
		});
		requirePreview();
		bytes += image.length;
		if (
			frames.length >= 100 ||
			image.length > 3 * 1024 * 1024 ||
			bytes > 11 * 1024 * 1024
		)
			throw new Error("Recording too large. Split this journey.");
		frames.push({
			image: image.toString("base64"),
			observationId,
			outcome: rect || outcome === "fail" ? outcome : "pending",
			time: at,
			...(rect ? { rect } : {}),
		});
	}
	async function observe(observationId, locator, assertion) {
		const target = observations.get(observationId);
		if (!target || !observations.delete(observationId))
			throw new Error("Unknown or repeated observation.");
		requirePreview();
		try {
			await assertion();
		} catch (error) {
			await capture(observationId, target, locator, "fail").catch(() => {});
			throw error;
		}
		await capture(observationId, target, locator, "pass");
	}
	async function move(locator, { duration = 350 } = {}) {
		requirePreview();
		const box = await locator.boundingBox();
		if (
			!box ||
			box.x + box.width / 2 < 0 ||
			box.x + box.width / 2 >= viewport.width ||
			box.y + box.height / 2 < 0 ||
			box.y + box.height / 2 >= viewport.height ||
			!Number.isFinite(duration) ||
			duration < 0 ||
			duration > 30000
		)
			throw new Error("Choose a visible target and a bounded duration.");
		const start = pointer.at(-1) ?? { x: 0, y: 0 };
		const from = performance.now();
		for (;;) {
			requirePreview();
			const ratio = duration
				? Math.min(1, (performance.now() - from) / duration)
				: 1;
			await page.mouse.move(
				start.x + (box.x + box.width / 2 - start.x) * ratio,
				start.y + (box.y + box.height / 2 - start.y) * ratio,
			);
			if (ratio === 1) break;
			await delay(12);
		}
	}
	async function save() {
		if (replay) {
			const events = await replay
				.evaluate((r) => r?.finish())
				.then(JSON.parse)
				.catch(() => undefined);
			await replay.dispose().catch(() => {});
			if (Array.isArray(events) && onPreview()) attempt.rrweb = events;
		}
		let data = JSON.stringify(attempt);
		if (attempt.rrweb && Buffer.byteLength(data) > 16 * 1024 * 1024) {
			delete attempt.rrweb;
			data = JSON.stringify(attempt);
		}
		if (Buffer.byteLength(data) > 16 * 1024 * 1024)
			throw new Error("Recording exceeds 16 MiB.");
		await writeFile(file, data, { flag: "wx", mode: 0o600 });
		testInfo.annotations.push({
			description: attemptId,
			type: "umpire-attempt",
		});
	}
	try {
		script = await page.addInitScript(listen, { name, origin });
		await page.evaluate(listen, { name, origin });
		if (rrweb === true && !mask.length) {
			replay = await startReplay(page, origin, journey).catch(() => undefined);
			const elapsed = await replay
				?.evaluate((r) => r?.elapsed())
				.catch(() => undefined);
			if (Number.isFinite(elapsed) && elapsed >= 0 && elapsed < 30000)
				started = performance.now() - elapsed;
		}
		await run({ move, observe });
		if (overflow)
			throw new Error("Too many pointer samples. Split this journey.");
		attempt.status = testInfo.status ?? "passed";
	} finally {
		await page
			.evaluate((key) => {
				globalThis[key]?.();
				delete globalThis[key];
			}, `${name}Stop`)
			.catch(() => {});
		await script?.dispose();
		await binding?.dispose();
		await save();
	}
	return file;
}
