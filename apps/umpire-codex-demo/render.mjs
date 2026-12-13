import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
	copyFile,
	mkdir,
	mkdtemp,
	readFile,
	rename,
	rm,
	writeFile,
} from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = fileURLToPath(new URL(".", import.meta.url));
const build = join(root, "build");
const width = 1920;
const height = 1080;
const fps = 30;
const sampleRate = 48000;
const draftDuration = 300;
const narration = join(root, "narration-brodie.flac");
const subtitles = join(root, "subtitles-brodie.srt");
const voiceCredit = "AI narration by Brodie (HeyGen)";
const chapters = [
	[0, "What Umpire does"],
	[28, "Set up the project"],
	[63, "Capture and shape the work"],
	[106, "Coordinate the Codex chats"],
	[149, "Prove the fix in the browser"],
	[200, "Review and get a human decision"],
	[255, "Confirm delivery and close the loop"],
];

function ffmpeg(options, cwd = root) {
	execFileSync(
		"ffmpeg",
		["-hide_banner", "-loglevel", "error", "-nostdin", "-y", ...options],
		{
			cwd,
			stdio: "inherit",
		},
	);
}

function probe(path) {
	return JSON.parse(
		execFileSync(
			"ffprobe",
			[
				"-v",
				"error",
				"-show_format",
				"-show_streams",
				"-show_chapters",
				"-of",
				"json",
				path,
			],
			{ encoding: "utf8" },
		),
	);
}

function parseCaptions(track) {
	function milliseconds(time) {
		const [hour, minute, second, millis] = time.split(/[:,]/).map(Number);
		assert(minute < 60 && second < 60, `Invalid caption time: ${time}`);
		return ((hour * 60 + minute) * 60 + second) * 1000 + millis;
	}

	let previousEnd = 0;
	return track
		.trim()
		.replaceAll("\r\n", "\n")
		.split(/\n[ \t]*\n/)
		.map((block, index) => {
			const [number, range, ...lines] = block.split("\n");
			const match = range?.match(
				/^(\d\d:\d\d:\d\d,\d{3})\s+-->\s+(\d\d:\d\d:\d\d,\d{3})$/,
			);
			assert(
				match && Number(number) === index + 1 && lines.length,
				`Invalid cue ${index + 1}`,
			);
			const start = milliseconds(match[1]);
			const end = milliseconds(match[2]);
			assert(
				start >= previousEnd && end > start,
				`Invalid interval on cue ${number}`,
			);
			previousEnd = end;
			return { end, start, text: lines.join("\n") };
		});
}

function frameTime(frame) {
	return Math.round((frame * 1000) / fps);
}

export function planEdit(draftTrack, alignedTrack, samples) {
	const draft = parseCaptions(draftTrack);
	const aligned = parseCaptions(alignedTrack);
	assert(draft.length > 1, "The draft must have multiple cues");
	assert.deepEqual(
		aligned.map(({ text }) => text),
		draft.map(({ text }) => text),
		"Brodie captions must preserve the draft cue text and order",
	);
	assert(
		Number.isSafeInteger(samples) &&
			samples > 0 &&
			samples % (sampleRate / fps) === 0,
		"Narration must end on a whole video frame",
	);
	const totalFrames = samples / (sampleRate / fps);
	const speechEnd = aligned.at(-1).end;
	const endCardFrame = Math.ceil((speechEnd * fps) / 1000);
	assert(
		endCardFrame < totalFrames,
		"Narration must include a final hold after the spoken captions",
	);

	const draftStarts = [...draft.map(({ start }) => start), draft.at(-1).end];
	const alignedStarts = [...aligned.map(({ start }) => start), speechEnd];
	function frameAt(seconds) {
		if (seconds === 0) return 0;
		const time = Math.round(seconds * 1000);
		const close = draftStarts.findIndex(
			(start) => Math.abs(start - time) <= 120,
		);
		if (close >= 0) return Math.round((alignedStarts[close] * fps) / 1000);
		const next = draftStarts.findIndex((start) => start > time);
		assert(next > 0, `Shot ${seconds}s lies beyond the draft captions`);
		const previous = next - 1;
		const ratio =
			(time - draftStarts[previous]) /
			(draftStarts[next] - draftStarts[previous]);
		const retimed =
			alignedStarts[previous] +
			ratio * (alignedStarts[next] - alignedStarts[previous]);
		return Math.round((retimed * fps) / 1000 + 1e-9);
	}

	return {
		chapters: chapters.map(([start, title]) => [
			frameTime(frameAt(start)),
			title,
		]),
		endCardFrame,
		frameAt,
		totalFrames,
	};
}

async function loadEdit() {
	const [draft, aligned] = await Promise.all(
		[join(root, "subtitles.srt"), subtitles].map((path) =>
			readFile(path, "utf8"),
		),
	);
	const [audio] = probe(narration).streams;
	assert.equal(audio.codec_type, "audio");
	assert.equal(Number(audio.sample_rate), sampleRate);
	assert.equal(audio.time_base, `1/${sampleRate}`);
	const samples = Number(audio.duration_ts);
	return planEdit(draft, aligned, samples);
}

async function renderPicture(edit, scratch, encode) {
	const { chromium } = await import("@playwright/test");
	const browser = await chromium.launch({ headless: true });
	try {
		const page = await browser.newPage({
			deviceScaleFactor: 1,
			offline: true,
			viewport: { height, width },
		});
		const pageErrors = [];
		const brokenImages = new Set();
		page.on("pageerror", (error) => pageErrors.push(error.message));
		page.on("requestfailed", (request) => {
			if (request.resourceType() === "image") brokenImages.add(request.url());
		});
		await page.goto(pathToFileURL(join(root, "stage.html")).href);
		await page.evaluate(() => window.capturesReady());
		const shots = await page.evaluate(() => window.shotTimes);
		assert(
			Array.isArray(shots) && shots.length >= 24,
			"Expected the complete shot list",
		);
		assert.equal(shots[0], 0);
		assert(
			shots.every(
				(time, index) =>
					Number.isFinite(time) &&
					time < draftDuration &&
					(!index || time > shots[index - 1]),
			),
		);
		assert(
			chapters.every(([time]) => shots.includes(time)),
			"Every chapter must start on a shot",
		);
		assert(shots.at(-1) >= 297, "Expected an end card");
		const cuts = shots.map((time, index) =>
			index === shots.length - 1 ? edit.endCardFrame : edit.frameAt(time),
		);
		assert(
			cuts.every((frame, index) => !index || frame > cuts[index - 1]),
			"Retimed shots must advance by at least one frame each",
		);
		const timeline = ["ffconcat version 1.0"];
		const contactSheet = [];
		for (const [index, time] of shots.entries()) {
			await page.evaluate(async (time) => {
				await window.renderAt(time + 0.0001);
				await document.fonts.ready;
				await Promise.all(
					[...document.images]
						.filter((image) => image.getClientRects().length)
						.map((image) => image.decode()),
				);
			}, time);
			const filename = `shot-${String(index).padStart(3, "0")}.png`;
			await page.screenshot({
				animations: "disabled",
				path: join(scratch, filename),
			});
			const frames = (cuts[index + 1] ?? edit.totalFrames) - cuts[index];
			assert(frames > 0);
			timeline.push(
				`file '${filename}'`,
				`option framerate ${fps}`,
				`duration ${(frames / fps).toFixed(9)}`,
			);
			if (index === shots.length - 1)
				timeline.push(`file '${filename}'`, `option framerate ${fps}`);
			const cut = cuts[index] / fps;
			const clock = `${Math.floor(cut / 60)}:${String(Math.floor(cut % 60)).padStart(2, "0")}`;
			contactSheet.push(
				`<figure><img src="${filename}" alt=""><figcaption>${clock}</figcaption></figure>`,
			);
		}
		assert.deepEqual(
			pageErrors,
			[],
			"The presentation must render without browser errors",
		);
		assert.deepEqual(
			[...brokenImages],
			[],
			"All presentation artwork must load locally",
		);
		await writeFile(
			join(scratch, "timeline.ffconcat"),
			`${timeline.join("\n")}\n`,
		);
		await writeFile(
			join(scratch, "sheet.html"),
			`<!doctype html><meta charset="utf-8"><style>body{margin:0;padding:16px;background:#110f0c;color:#fef6eb;display:grid;grid-template-columns:repeat(4,1fr);gap:14px;font:18px monospace}figure{margin:0}img{display:block;width:100%}figcaption{padding:5px 0}</style>${contactSheet.join("")}`,
		);
		await page.goto(pathToFileURL(join(scratch, "sheet.html")).href);
		await page.screenshot({
			fullPage: true,
			path: join(build, "contact-sheet.jpg"),
			quality: 87,
			type: "jpeg",
		});
		console.log(`Captured ${shots.length} shots`);
	} finally {
		await browser.close();
	}
	if (!encode) return;
	const picture = join(scratch, "picture.mp4");
	ffmpeg(
		[
			"-f",
			"concat",
			"-safe",
			"0",
			"-i",
			"timeline.ffconcat",
			"-vf",
			`fps=${fps},scale=out_color_matrix=bt709:out_range=tv`,
			"-frames:v",
			String(edit.totalFrames),
			"-c:v",
			"libx264",
			"-preset",
			"veryfast",
			"-tune",
			"stillimage",
			"-crf",
			"16",
			"-pix_fmt",
			"yuv420p",
			"-color_primaries",
			"bt709",
			"-color_trc",
			"bt709",
			"-colorspace",
			"bt709",
			picture,
		],
		scratch,
	);
	verifyPicture(probe(picture).streams[0], edit.totalFrames);
	console.log(
		`Picture verified at ${width}×${height}, ${fps} fps, ${(edit.totalFrames / fps).toFixed(3)} seconds`,
	);
}

function verifyPicture(video, frames) {
	assert.equal(video.width, width);
	assert.equal(video.height, height);
	assert.equal(video.avg_frame_rate, `${fps}/1`);
	assert.equal(Number(video.nb_frames), frames);
	assert(
		Math.abs(Number(video.duration) - frames / fps) < 0.000001,
		"Picture duration must match the narration frame count",
	);
}

async function renderMaster(edit, scratch) {
	const picture = join(scratch, "picture.mp4");
	const captions = probe(subtitles).streams;
	assert.equal(captions[0]?.codec_name, "subrip");
	const metadata = join(scratch, "chapters.ffmeta");
	const duration = frameTime(edit.totalFrames);
	await writeFile(
		metadata,
		[
			";FFMETADATA1",
			`title=Umpire in Codex - ${voiceCredit}`,
			`comment=${voiceCredit}`,
			...edit.chapters.flatMap(([start, title], index) => [
				"[CHAPTER]",
				"TIMEBASE=1/1000",
				`START=${start}`,
				`END=${edit.chapters[index + 1]?.[0] ?? duration}`,
				`title=${title}`,
			]),
		].join("\n"),
	);
	const staging = join(scratch, "master.mp4");
	ffmpeg([
		"-i",
		picture,
		"-i",
		narration,
		"-i",
		subtitles,
		"-i",
		metadata,
		"-map",
		"0:v:0",
		"-map",
		"1:a:0",
		"-map",
		"2:s:0",
		"-map_metadata",
		"3",
		"-map_chapters",
		"3",
		"-c:v",
		"copy",
		"-c:a",
		"aac",
		"-b:a",
		"192k",
		"-metadata:s:a:0",
		`handler_name=${voiceCredit}`,
		"-c:s",
		"mov_text",
		"-metadata:s:s:0",
		"language=eng",
		"-metadata:s:s:0",
		"handler_name=English captions",
		"-disposition:s:0",
		"0",
		"-movflags",
		"+faststart",
		"-movie_timescale",
		"1000",
		staging,
	]);
	const master = probe(staging);
	assert(Math.abs(Number(master.format.duration) * 1000 - duration) <= 1);
	assert.equal(master.format.tags.comment, voiceCredit);
	assert.deepEqual(
		master.chapters.map(({ start_time, end_time }) => [
			Math.round(Number(start_time) * 1000),
			Math.round(Number(end_time) * 1000),
		]),
		edit.chapters.map(([start], index) => [
			start,
			edit.chapters[index + 1]?.[0] ?? duration,
		]),
	);
	assert.deepEqual(
		master.streams.slice(0, 3).map((stream) => stream.codec_name),
		["h264", "aac", "mov_text"],
	);
	verifyPicture(master.streams[0], edit.totalFrames);
	assert.equal(Number(master.streams[1].sample_rate), sampleRate);
	assert(Math.abs(Number(master.streams[1].duration) * 1000 - duration) <= 1);
	const stagingSubtitles = join(scratch, "master.srt");
	await copyFile(subtitles, stagingSubtitles);
	await rename(staging, join(build, "umpire-in-codex.mp4"));
	await rename(stagingSubtitles, join(build, "umpire-in-codex.srt"));
	console.log(
		`Master verified with ${voiceCredit}, English captions and seven chapters`,
	);
}

if (
	process.argv[1] &&
	import.meta.url === pathToFileURL(process.argv[1]).href
) {
	const mode = process.argv[2] ?? "video";
	assert(["sheet", "video"].includes(mode), "Choose sheet or video");
	const edit = await loadEdit();
	await mkdir(build, { recursive: true });
	const scratch = await mkdtemp(join(build, ".render-"));
	try {
		await renderPicture(edit, scratch, mode === "video");
		if (mode === "video") await renderMaster(edit, scratch);
	} finally {
		await rm(scratch, { force: true, recursive: true });
	}
}
