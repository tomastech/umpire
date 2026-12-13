import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { planEdit } from "./render.mjs";

const [draft, aligned] = await Promise.all(
	["subtitles.srt", "subtitles-brodie.srt"].map((name) =>
		readFile(new URL(name, import.meta.url), "utf8"),
	),
);
const samples = 300 * 48000;

test("the approved cues place chapter cuts and the end card at whole frames", () => {
	const edit = planEdit(draft, aligned, samples);
	assert.equal(edit.totalFrames, 9000);
	assert.equal(edit.endCardFrame, 8940);
	assert.deepEqual(
		edit.chapters.map(([start]) => start),
		[0, 29_667, 66_667, 110_000, 153_433, 203_067, 256_667],
	);
	const lateCaption = aligned.replace("00:04:58,000", "00:04:58,001");
	assert.equal(planEdit(draft, lateCaption, samples).endCardFrame, 8941);
});

test("the edit rejects unsynchronized caption text and incomplete audio", () => {
	assert.throws(
		() => planEdit(draft, aligned.replace("tester", "engineer"), samples),
		/preserve the draft cue text/,
	);
	assert.throws(
		() => planEdit(draft, aligned, samples + 1),
		/whole video frame/,
	);
	assert.throws(() => planEdit(draft, aligned, 298 * 48000), /final hold/);
});
