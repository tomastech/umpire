const { chromium } = require("@playwright/test");
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { spawn, execFileSync } = require("node:child_process");
const { once } = require("node:events");
const { pipeline } = require("node:stream/promises");

const presets = { draft: [960, 540], hd: [1920, 1080], uhd: [3840, 2160] };
const [folder, preset = "hd"] = process.argv.slice(2);
const skill = path.resolve(__dirname, "..");
const art = path.join(skill, "assets", "motion");
const fps = 30;
const seconds = { intro: 3.6, outro: 3 };
const names = Object.keys(seconds);

function score(name) {
	const part =
		name === "intro"
			? "[1:a]atrim=start=26.4:end=30,asetpts=PTS-STARTPTS[a]"
			: "[1:a]atrim=start=1.9:end=4,asetpts=PTS-STARTPTS[a1];[1:a]atrim=start=29.055:end=30,asetpts=PTS-STARTPTS[a2];[a1][a2]acrossfade=d=0.045:c1=tri:c2=tri[a]";
	return (
		part +
		";[a]afade=t=in:d=0.045,afade=t=out:st=" +
		(seconds[name] - 0.08) +
		":d=0.08,volume=-1.5dB,aresample=48000[master]"
	);
}

async function render(page, name, dest) {
	const total = Math.round(seconds[name] * fps);
	const ff = spawn(
		"ffmpeg",
		[
			"-v",
			"error",
			"-n",
			"-f",
			"image2pipe",
			"-c:v",
			"png",
			"-r",
			String(fps),
			"-i",
			"pipe:0",
			"-i",
			path.join(art, "score.wav"),
			"-filter_complex",
			score(name),
			"-map",
			"0:v:0",
			"-map",
			"[master]",
			"-vf",
			"scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,setsar=1",
			"-colorspace",
			"bt709",
			"-color_primaries",
			"bt709",
			"-color_trc",
			"bt709",
			"-c:v",
			"libx264",
			"-preset",
			preset === "draft" ? "veryfast" : "fast",
			"-crf",
			preset === "draft" ? "17" : "15",
			"-threads",
			"6",
			"-g",
			String(fps),
			"-bf",
			"0",
			"-video_track_timescale",
			"30000",
			"-c:a",
			"aac",
			"-b:a",
			"256k",
			"-ac",
			"2",
			"-ar",
			"48000",
			"-metadata",
			"title=Umpire • " + name,
			"-movflags",
			"+faststart",
			dest,
		],
		{ stdio: ["pipe", "ignore", "inherit"] },
	);
	async function* frames() {
		for (let i = 0; i < total; i++) {
			const png = await page.evaluate(
				([which, t]) => {
					draw(which, t);
					return canvas.toDataURL("image/png").split(",")[1];
				},
				[name, i / fps],
			);
			yield Buffer.from(png, "base64");
		}
	}
	const [[code]] = await Promise.all([
		once(ff, "close"),
		pipeline(frames(), ff.stdin),
	]);
	assert.equal(code, 0);
	const [v, a] = JSON.parse(
		execFileSync("ffprobe", [
			"-v",
			"error",
			"-show_streams",
			"-of",
			"json",
			dest,
		]),
	).streams;
	assert.deepEqual(
		[
			v.width,
			v.height,
			+v.nb_frames,
			v.avg_frame_rate,
			v.time_base,
			v.has_b_frames,
			v.codec_name,
			v.pix_fmt,
		],
		[...presets[preset], total, "30/1", "1/30000", 0, "h264", "yuv420p"],
	);
	assert.deepEqual(
		[a.codec_name, +a.sample_rate, a.channels],
		["aac", 48000, 2],
	);
	assert(
		Math.abs(+v.duration - seconds[name]) < 0.001 &&
			Math.abs(+a.duration - seconds[name]) < 0.025,
	);
	console.log("Verified", preset, name, total, "frames");
}

async function main() {
	if (!folder || !Object.hasOwn(presets, preset) || process.argv.length > 4)
		throw Error(
			"Usage: node scripts/titles.cjs <output-directory> [draft|hd|uhd]",
		);
	const out = path.resolve(folder);
	let ancestor = out;
	while (!fs.existsSync(ancestor)) ancestor = path.dirname(ancestor);
	const parent = fs.realpathSync(ancestor);
	assert(
		parent !== skill && !parent.startsWith(skill + path.sep),
		"Choose a directory outside the skill.",
	);
	fs.mkdirSync(out, { recursive: true });
	for (const name of names)
		assert(
			!fs.existsSync(path.join(out, name + ".mp4")),
			"Use a new folder. " + name + ".mp4 already exists.",
		);
	const browser = await chromium.launch();
	try {
		const page = await browser.newPage({ offline: true });
		const home = "http://umpire.invalid/";
		await page.route("**/*", (r) => {
			const url = r.request().url();
			if (url === home)
				return r.fulfill({
					body: '<!doctype html><canvas></canvas><script src="/motion.js"></script>',
					contentType: "text/html",
				});
			if (!url.startsWith(home)) return r.abort();
			const file = url.slice(home.length);
			if (file === "motion.js" || /^[a-z-]+\.png$/.test(file))
				return r.fulfill({ path: path.join(art, file) });
			return r.abort();
		});
		await page.goto(home);
		await page.evaluate(([w, h]) => load(w, h), presets[preset]);
		const temp = fs.mkdtempSync(path.join(out, ".titles-"));
		try {
			for (const name of names)
				await render(page, name, path.join(temp, name + ".mp4"));
			for (const name of names)
				fs.linkSync(
					path.join(temp, name + ".mp4"),
					path.join(out, name + ".mp4"),
				);
		} finally {
			fs.rmSync(temp, { force: true, recursive: true });
		}
	} finally {
		await browser.close();
	}
}
main().catch((err) => {
	console.error(err.message);
	process.exitCode = 1;
});
