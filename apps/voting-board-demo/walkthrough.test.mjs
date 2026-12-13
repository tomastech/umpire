import assert from "node:assert/strict";
import test from "node:test";
import { chromium, expect } from "@playwright/test";

test("the offline film reopens its evidence and reproduces both voting revisions", async () => {
	const browser = await chromium.launch();
	try {
		const page = await browser.newPage({ offline: true });
		await page.goto(new URL("./walkthrough.html", import.meta.url).href);
		await page.evaluate(() => window.walkthroughReady);
		const panels = await page.evaluate(() => window.walkthroughStoryboard);
		assert.equal(panels.length, 6);
		assert.deepEqual(
			panels.map(({ label }) => label.slice(0, 5)),
			["00:00", "00:04", "00:09", "00:14", "00:19", "00:25"],
		);
		assert.deepEqual(await page.evaluate(() => window.walkthroughFormat), {
			fps: 60,
			height: 1080,
			seconds: 30,
			width: 1920,
		});
		await page.getByRole("button", { name: "Task history" }).click();
		await page.getByRole("button", { name: /Failed replay/ }).click();
		await expect(page.getByRole("img")).toHaveAccessibleName(/revision 1/i);
		await expect(page.locator("#readout")).toHaveText("9.00 / 30 s");

		await page.getByRole("button", { name: "Try voting" }).click();
		const board = page.getByRole("dialog");
		const vote = board.getByRole("button", { exact: true, name: "Vote" });
		const total = board.getByLabel("Vote count");
		await board.getByLabel("Revision").selectOption("1");
		await vote.click();
		await vote.click();
		await expect(total).toHaveText("2");
		await board.getByLabel("Revision").selectOption("2");
		await vote.click();
		await vote.click();
		await expect(total).toHaveText("1");
		await board.getByLabel("Demo voter").selectOption("Ben");
		await vote.click();
		await expect(total).toHaveText("2");
		await board.getByRole("button", { name: "Back to walkthrough" }).click();

		const wav = await page.evaluate(() => window.walkthroughAudio());
		const bytes = Buffer.from(wav, "base64");
		assert.equal(bytes.toString("ascii", 0, 4), "RIFF");
		assert.equal(bytes.readUInt16LE(22), 2);
		assert.equal(bytes.readUInt32LE(40) / bytes.readUInt32LE(28), 30);
	} finally {
		await browser.close();
	}
});

test("rollout pulses stay centered on the painted nodes as the globe moves", async () => {
	const browser = await chromium.launch();
	try {
		const page = await browser.newPage({ offline: true });
		await page.goto(new URL("./walkthrough.html", import.meta.url).href);
		await page.evaluate(() => window.walkthroughReady);
		const frames = await page.evaluate(() => {
			const ctx = document.querySelector("#film").getContext("2d");
			const drawImage = ctx.drawImage.bind(ctx);
			let toArtwork;
			let pulses;
			ctx.drawImage = (image, ...rect) => {
				if (rect.length === 8 && !toArtwork) {
					const [sx, sy, sw, sh, dx, dy, dw, dh] = rect;
					const inverse = ctx.getTransform().inverse();
					toArtwork = (point) => {
						const { x, y } = inverse.transformPoint(point);
						return [
							Math.round(sx + ((x - dx) * sw) / dw),
							Math.round(sy + ((y - dy) * sh) / dh),
						];
					};
				}
				drawImage(image, ...rect);
			};
			for (const shape of ["arc", "ellipse"]) {
				const draw = ctx[shape].bind(ctx);
				ctx[shape] = (x, y, radius, ...rest) => {
					const center = ctx.getTransform().transformPoint({ x, y });
					pulses.push({ center: toArtwork(center), radius });
					draw(x, y, radius, ...rest);
				};
			}
			return [22.7, 23.45, 24.55].map((time) => {
				toArtwork = undefined;
				pulses = [];
				window.renderAt(time);
				return pulses;
			});
		});
		for (const pulses of frames) {
			assert.deepEqual(
				pulses.map(({ center }) => center),
				[
					[979, 373],
					[1074, 536],
					[1284, 393],
					[1463, 322],
				],
			);
		}
		assert.ok(frames[1][0].radius > frames[0][0].radius);
	} finally {
		await browser.close();
	}
});
