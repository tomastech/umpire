#!/usr/bin/env node
// Requires Node 24+, @playwright/test with Chromium installed, and ffmpeg (libx264 and AAC).
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, rename, rm, writeFile } from "node:fs/promises";
import { dirname, extname, join, resolve } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { pathToFileURL } from "node:url";

const width = 1920;
const height = 1080;
const fps = 60;
const outputs = {
	score: "score.wav",
	sheet: "contact-sheet.png",
	storyboard: "storyboard.png",
	video: "umpire-voting-board.mp4",
};
const help = `Usage: node export.mjs <sheet|storyboard|score|video> [source.html] [output]

  node export.mjs sheet    Create contact-sheet.png with one frame per second.
  node export.mjs storyboard  Create storyboard.png from the film's selected shots.
  node export.mjs score    Save the original stereo WAV for use in an editor.
  node export.mjs video    Render umpire-voting-board.mp4 with the embedded score when available.

All commands default to walkthrough.html beside this script and write beside
the selected HTML file. Edit the HTML, regenerate the sheet, then the video.
Install @playwright/test and its Chromium browser, and put ffmpeg on PATH.`;

async function writeSheet(page, target, seconds, storyboard) {
	const png = await page.evaluate(
		async ({ duration, storyboard }) => {
			const samples = storyboard
				? window.walkthroughStoryboard
				: Array.from({ length: duration }, (_, time) => ({
						label: `00:${String(time).padStart(2, "0")}`,
						time,
					}));
			if (!samples?.length)
				throw new Error("The HTML has no storyboard samples.");
			const film = document.querySelector("#film");
			const sheet = document.createElement("canvas");
			const tileWidth = 640;
			const tileHeight = 360;
			const gutter = 16;
			const caption = 36;
			const columns = 3;
			sheet.width = columns * (tileWidth + gutter) + gutter;
			sheet.height =
				Math.ceil(samples.length / columns) * (tileHeight + caption + gutter) +
				gutter;
			const ctx = sheet.getContext("2d");
			ctx.fillStyle = "#110f0c";
			ctx.fillRect(0, 0, sheet.width, sheet.height);
			ctx.font = "bold 20px monospace";
			ctx.fillStyle = "#fef6eb";
			ctx.imageSmoothingQuality = "high";
			for (const [index, sample] of samples.entries()) {
				await window.renderAt(sample.time);
				const x = gutter + (index % columns) * (tileWidth + gutter);
				const y =
					gutter +
					Math.floor(index / columns) * (tileHeight + caption + gutter);
				ctx.drawImage(film, x, y, tileWidth, tileHeight);
				ctx.fillText(sample.label, x, y + tileHeight + 25);
			}
			return sheet.toDataURL("image/png").split(",")[1];
		},
		{ duration: seconds, storyboard },
	);
	// A palette sampled from the complete sheet keeps the textured print artwork compact.
	execFileSync(
		"ffmpeg",
		[
			"-v",
			"error",
			"-i",
			"pipe:0",
			"-vf",
			"split[a][b];[a]palettegen[p];[b][p]paletteuse=dither=bayer:bayer_scale=3",
			"-frames:v",
			"1",
			"-compression_level",
			"9",
			target,
		],
		{ input: Buffer.from(png, "base64") },
	);
}

async function* frames(page, seconds) {
	for (let frame = 0; frame < fps * seconds; frame++) {
		const png = await page.evaluate(async (time) => {
			await window.renderAt(time);
			return document
				.querySelector("#film")
				.toDataURL("image/png")
				.split(",")[1];
		}, frame / fps);
		yield Buffer.from(png, "base64");
	}
}

async function writeScore(page, target) {
	const audio = await page.evaluate(() => window.walkthroughAudio?.());
	if (audio) await writeFile(target, Buffer.from(audio, "base64"));
	return Boolean(audio);
}

async function writeVideo(page, target, seconds) {
	const score = join(dirname(target), "score.wav");
	const audio = await writeScore(page, score);
	const encoder = spawn(
		"ffmpeg",
		[
			"-hide_banner",
			"-loglevel",
			"error",
			"-nostdin",
			"-f",
			"image2pipe",
			"-framerate",
			String(fps),
			"-c:v",
			"png",
			"-i",
			"pipe:0",
			...(audio
				? [
						"-i",
						score,
						"-map",
						"0:v:0",
						"-map",
						"1:a:0",
						"-c:a",
						"aac",
						"-b:a",
						"256k",
					]
				: ["-an"]),
			"-c:v",
			"libx264",
			"-preset",
			"fast",
			"-crf",
			"15",
			"-vf",
			"scale=out_color_matrix=bt709:out_range=tv",
			"-pix_fmt",
			"yuv420p",
			"-color_primaries",
			"bt709",
			"-color_trc",
			"bt709",
			"-colorspace",
			"bt709",
			"-movflags",
			"+faststart",
			target,
		],
		{ stdio: ["pipe", "ignore", "inherit"] },
	);
	const finished = once(encoder, "close");
	try {
		const [[code, signal]] = await Promise.all([
			finished,
			pipeline(Readable.from(frames(page, seconds)), encoder.stdin),
		]);
		if (code !== 0) throw new Error(`ffmpeg stopped (${signal ?? code})`);
	} finally {
		if (encoder.exitCode === null && encoder.signalCode === null)
			encoder.kill();
		await finished.catch(() => {});
	}
}

async function main(args) {
	const [mode, input, output] = args;
	if (args.length === 1 && ["-h", "--help"].includes(mode))
		return console.log(help);
	if (!Object.hasOwn(outputs, mode) || args.length > 3) throw new Error(help);
	const source = resolve(
		input ?? join(import.meta.dirname, "walkthrough.html"),
	);
	const filename = outputs[mode];
	const target = resolve(
		output ?? join(dirname(source), mode === "score" ? "assets" : "", filename),
	);
	if (
		extname(target).toLowerCase() !== extname(filename) ||
		target === source
	) {
		throw new Error(`Choose a distinct ${extname(filename)} output file.`);
	}
	const { chromium } = await import("@playwright/test");
	const browser = await chromium.launch();
	try {
		const page = await browser.newPage({
			deviceScaleFactor: 1,
			viewport: { height, width },
		});
		let scriptError;
		page.on("pageerror", (error) => {
			scriptError ??= error;
		});
		await page.goto(pathToFileURL(source).href);
		const seconds = await page.evaluate(
			async ({ width, height, fps }) => {
				await window.walkthroughReady;
				const film = document.querySelector("#film");
				const format = window.walkthroughFormat;
				if (
					format?.fps !== fps ||
					!Number.isSafeInteger(format.seconds) ||
					format.seconds <= 0
				)
					throw new Error(
						`Expected a positive whole-second timeline at ${fps} fps.`,
					);
				if (
					typeof window.renderAt !== "function" ||
					film?.width !== width ||
					film.height !== height
				) {
					throw new Error(
						`Expected window.renderAt(seconds) and a ${width}×${height} #film canvas.`,
					);
				}
				return format.seconds;
			},
			{ fps, height, width },
		);
		const scratch = await mkdtemp(join(dirname(target), ".walkthrough-"));
		try {
			const temporary = join(scratch, filename);
			if (mode === "video") await writeVideo(page, temporary, seconds);
			else if (mode === "score") {
				if (!(await writeScore(page, temporary)))
					throw new Error("The HTML has no score.");
			} else await writeSheet(page, temporary, seconds, mode === "storyboard");
			if (scriptError) throw scriptError;
			await rename(temporary, target);
			console.log(target);
		} finally {
			await rm(scratch, { force: true, recursive: true });
		}
	} finally {
		await browser.close();
	}
}

main(process.argv.slice(2)).catch((error) => {
	console.error(error.message);
	process.exitCode = 1;
});
