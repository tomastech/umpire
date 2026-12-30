const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { fileURLToPath, pathToFileURL } = require("node:url");
const { chromium, webkit } = require(
	require.resolve("@playwright/test", { paths: [process.cwd(), __dirname] }),
);

function seconds(clock) {
	return clock.split(":").reduce((n, v) => n * 60 + Number(v), 0);
}

function localFile(directory, url) {
	const file = fs.realpathSync(fileURLToPath(url));
	const rel = path.relative(directory, file);
	assert(
		!rel.startsWith("..") && !path.isAbsolute(rel),
		"Resource escapes bundle",
	);
	const stat = fs.statSync(file);
	assert(stat.isFile() && stat.size > 0, `Missing or empty ${rel}`);
	return file;
}

async function layout(page, width, height) {
	await page.setViewportSize({ height, width });
	const ok = await page.evaluate(async () => {
		await document.fonts.ready;
		const fits = Array.from(
			document.querySelectorAll("h1, video, select, a"),
		).every((el) => {
			const box = el.getBoundingClientRect();
			return (
				box.width > 0 &&
				box.height > 0 &&
				box.left >= -1 &&
				box.right <= innerWidth + 1
			);
		});
		const video = document.querySelector("video");
		return (
			fits &&
			document.documentElement.scrollWidth <= innerWidth &&
			getComputedStyle(video).objectFit === "contain" &&
			Math.abs(
				video.clientHeight -
					(video.clientWidth * video.videoHeight) / video.videoWidth,
			) < 3
		);
	});
	assert(ok, `Layout failed at ${width}×${height}`);
}

async function subtitles(page, directory, links, duration) {
	const vtt = links.find((url) => url.endsWith(".vtt"));
	const inline = await page.evaluate(() =>
		typeof captions === "string" ? captions : "",
	);
	if (vtt)
		assert.equal(
			inline.trim(),
			fs.readFileSync(localFile(directory, vtt), "utf8").trim(),
			"Caption download differs from player",
		);
	const tracks = await page.evaluate(
		() =>
			Array.from(document.querySelector("video").textTracks).filter((t) =>
				["captions", "subtitles"].includes(t.kind),
			).length,
	);
	if (!inline && !tracks && !links.some((url) => /\.(srt|vtt)$/i.test(url)))
		return 0;
	if (!inline)
		await page.waitForFunction(() =>
			Array.from(document.querySelector("video").textTracks).some(
				(t) => t.mode === "showing" && t.cues?.length,
			),
		);
	const cues = inline
		? Array.from(
				inline
					.replaceAll("\r", "")
					.matchAll(/^([\d:.]+) --> ([\d:.]+)\n([^\n]+(?:\n[^\n]+)*)/gm),
				(m) => [seconds(m[1]), seconds(m[2]), m[3]],
			)
		: await page.evaluate(() =>
				Array.from(
					Array.from(document.querySelector("video").textTracks).find(
						(t) => t.mode === "showing",
					).cues,
					(c) => [c.startTime, c.endTime, c.text],
				),
			);
	assert(cues.length, "No caption cues");
	if (inline)
		assert.equal(
			cues.length,
			inline.split("-->").length - 1,
			"Invalid VTT timings",
		);
	for (const [start, end, text] of cues)
		assert(
			start >= 0 && start < end && end <= duration + 0.05 && text.trim(),
			"Invalid caption",
		);
	for (const idx of new Set([
		0,
		Math.floor(cues.length / 2),
		cues.length - 1,
	])) {
		const [start, end, text] = cues[idx];
		await page.locator("video").evaluate(
			(v, t) => {
				v.currentTime = t;
			},
			(start + end) / 2,
		);
		await page.waitForFunction(
			(expected) => {
				const v = document.querySelector("video");
				return (
					!v.seeking &&
					Array.from(v.textTracks).some(
						(t) =>
							t.mode === "showing" &&
							Array.from(t.activeCues ?? []).some((c) =>
								c.text?.replace(/\s+/g, " ").includes(expected),
							),
					)
				);
			},
			text.trim().replace(/\s+/g, " "),
		);
	}
	return cues.length;
}

async function check(engine, directory, index) {
	const browser = await engine.launch();
	try {
		const page = await browser.newPage({
			viewport: { height: 900, width: 1440 },
		});
		await page.context().setOffline(true);
		page.setDefaultTimeout(15000);
		const issues = [];
		page.on("pageerror", (error) => issues.push(error.message));
		page.on("request", (request) => {
			if (/^(data|blob):/.test(request.url())) return;
			try {
				localFile(directory, request.url());
			} catch (error) {
				issues.push(error.message);
			}
		});
		await page.goto(index, { waitUntil: "domcontentloaded" });
		const movie = page.locator("video");
		assert.equal(await movie.count(), 1);
		await page.waitForFunction(() => {
			const v = document.querySelector("video");
			return v.readyState >= 3 || Boolean(v.error);
		});
		const info = await movie.evaluate(async (v) => {
			const poster = new Image();
			poster.src = v.poster;
			await Promise.all([
				poster.decode(),
				document.querySelector(".logo img").decode(),
			]);
			return {
				chapterTimes: Array.from(
					document.querySelector("#chapters").options,
					(o) => Number(o.value),
				),
				clock: document
					.querySelector("footer span")
					.textContent.trim()
					.split(/\s/)[0],
				controls: v.controls && v.playsInline,
				duration: v.duration,
				error: v.error?.message,
				height: v.videoHeight,
				links: Array.from(document.links, (a) => a.href),
				logo: document.querySelector(".logo img").naturalWidth,
				paths: Array.from(
					document.querySelectorAll("a, video"),
					(e) => e.getAttribute("href") || e.getAttribute("src"),
				).concat(v.getAttribute("poster")),
				src: v.currentSrc,
				title: document
					.querySelector("h1")
					.textContent.trim()
					.replace(/\s+/g, " "),
				width: v.videoWidth,
			};
		});
		assert(!info.error, info.error);
		assert(
			info.title && !info.title.includes("{{") && info.logo && info.controls,
			"Missing title, logo or controls",
		);
		assert.equal(await page.title(), `${info.title} · Umpire`);
		assert(
			info.width > 0 &&
				info.height > 0 &&
				info.duration > 0 &&
				Math.abs(seconds(info.clock) - info.duration) < 1.01,
			"Incorrect dimensions or duration",
		);
		for (const p of info.paths)
			assert(
				p && !/^(?:[./\\]|\w+:)/.test(p),
				"Use relative paths in the player",
			);
		for (const url of [...info.links, info.src]) localFile(directory, url);
		assert.equal(
			await page.locator(".tools a[download]").evaluate((a) => a.href),
			info.src,
		);
		await layout(page, 1440, 900);
		await layout(page, 390, 844);
		await movie.evaluate((v) => {
			v.muted = true;
			void v.play();
		});
		await page.waitForFunction(() => {
			const v = document.querySelector("video");
			return v.currentTime >= Math.min(v.duration / 2, 1) && v.readyState >= 2;
		});
		await movie.evaluate((v) => v.pause());
		const times = info.chapterTimes;
		assert.equal(times[0], 0);
		for (const [i, t] of times.entries()) {
			assert(
				t < info.duration && (!i || t > times[i - 1]),
				"Invalid chapter order or timing",
			);
			await page.selectOption("#chapters", { index: i });
			await page.waitForFunction((time) => {
				const v = document.querySelector("video");
				return (
					!v.seeking &&
					Math.abs(v.currentTime - time) < 0.05 &&
					Number(document.querySelector("#chapters").value) === time
				);
			}, t);
		}
		await movie.evaluate((v) => {
			v.currentTime = 0;
		});
		await page.waitForFunction(
			() =>
				!document.querySelector("video").seeking &&
				document.querySelector("#chapters").selectedIndex === 0,
		);
		const count = await subtitles(page, directory, info.links, info.duration);
		assert.deepEqual(issues, []);
		console.log(
			`${engine.name()} passed offline • ${info.width}×${info.height} • ${info.duration.toFixed(2)}s • ${times.length} chapters • ${count} captions • ${info.links.length} links`,
		);
	} finally {
		await browser.close();
	}
}

async function main() {
	assert(
		process.argv.length === 3,
		"Usage: node check-player.cjs <directory-of-index.html>",
	);
	const directory = fs.realpathSync(process.argv[2]);
	const index = pathToFileURL(path.join(directory, "index.html")).href;
	localFile(directory, index);
	await check(chromium, directory, index);
	if (fs.existsSync(webkit.executablePath()))
		await check(webkit, directory, index);
	else console.warn("WebKit is not installed. Only Chromium was tested.");
}
main().catch((error) => {
	console.error(error);
	process.exitCode = 1;
});
