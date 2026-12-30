import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { languages, prefixFor } from "./locales.mjs";
import { pagesFor } from "./pages.mjs";

const output = new URL("social/", import.meta.url);
mkdirSync(output, { recursive: true });
const browser = await chromium.launch();
try {
	const page = await browser.newPage({
		javaScriptEnabled: false,
		viewport: { height: 630, width: 1200 },
	});
	await page.goto(new URL("index.html", import.meta.url).href);
	for (const lang of Object.keys(languages)) {
		const folder = new URL(prefixFor(lang) || "./", output);
		mkdirSync(folder, { recursive: true });
		for (const { id, art, lines } of pagesFor(lang)) {
			await page.setContent(`<!doctype html>
			<link rel="stylesheet" href="../../runtime/ui/theme.css">
			<style>
				body {background:var(--paper);margin:0;color:var(--black);font-family:var(--sans);display:grid;grid-template-columns:58% 42%}
				main {height:630px;padding:52px;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between}
				.umpire-brand {--logo-size:56px;font-size:30px;font-weight:840;letter-spacing:-.04em}
				.umpire-brand img {width:185px;filter:brightness(0)}
				h1 {margin:0;font:400 79px/1.03 var(--display);letter-spacing:-.048em}
				h1 span {color:#cf3c09}
				aside {border-left:4px solid var(--black);overflow:hidden}
				aside img {width:100%;height:630px;object-fit:cover}
				footer {display:flex;align-items:center;gap:8px;font-size:24px;font-weight:790;text-transform:uppercase;letter-spacing:.04em}
				footer:before {content:"";flex:1;height:3px;background:var(--black);margin-right:12px}
				i {width:24px;height:24px;background:var(--cobalt)}
				i+i {background:var(--pink)} i+i+i{background:var(--yellow)} i+i+i+i{background:var(--black)}
			</style>
			<main>
				<div class="umpire-brand"><span class="umpire-logo"></span><img src="../../runtime/ui/assets/umpire-wordmark.webp" alt="Umpire"> / Docs</div>
				<h1 lang="${lang}">${lines[0]}<br>${lines[1].slice(0, -1)}<span>.</span></h1>
				<footer><i></i><i></i><i></i><i></i></footer>
			</main>
			<aside><img src="art/${art}.webp" alt=""></aside>`);
			await page.evaluate(async () => {
				await document.fonts.ready;
				const heading = document.querySelector("h1");
				for (
					let size = 78;
					heading.clientHeight >= 180 && size >= 52;
					size -= 2
				)
					heading.style.fontSize = size + "px";
			});
			assert(
				await page.evaluate(() =>
					[...document.images].every((img) => img.naturalWidth > 0),
				),
				id,
			);
			assert.equal(
				await page.locator("h1").evaluate((el) => el.clientHeight < 180),
				true,
				id,
			);
			const jpg = await page.screenshot({
				path: fileURLToPath(new URL(`${id}.jpg`, folder)),
				quality: 84,
				type: "jpeg",
			});
			assert(jpg.length < 250000, id);
			console.log(id, jpg.length);
		}
	}
} finally {
	await browser.close();
}
