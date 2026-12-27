import assert from "node:assert/strict";
import {
	mkdtemp,
	readFile,
	rm,
	stat,
	symlink,
	writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { runPlaywrightRecipe } from "../skills/verify/assets/playwright-recipe.mjs";

test("selected E2E attempts retain separate private frames, pointer paths and traces", async () => {
	const cwd = await mkdtemp(join(tmpdir(), "umpire-recording-"));
	try {
		for (const [source, dest] of [
			["../node_modules", "node_modules"],
			["../skills/verify/assets/verify-record.mjs", "record.mjs"],
		])
			await symlink(
				fileURLToPath(new URL(source, import.meta.url)),
				join(cwd, dest),
			);
		await writeFile(
			join(cwd, "playwright.config.cjs"),
			"module.exports={workers:1,use:{viewport:{width:640,height:360},deviceScaleFactor:2}}",
		);
		await writeFile(
			join(cwd, "web.spec.mjs"),
			`
import {test,expect} from "@playwright/test";
import {recordWebJourney} from "./record.mjs";
const origin="https://studio.invalid";
const head="b".repeat(40);
const scene='<style>button{width:120px;height:60px;background:blue}button:hover{background:gold}body{margin:0;height:1000px}#row{margin-top:400px;display:flex;justify-content:space-between}</style><div id="row"><button id="day">Day</button><button id="center">Center</button><button id="night">Night</button></div><div id="front">Hills</div><div id="back">Sky</div><input data-umpire-private value="private-fixture-value">' +
 '<div data-umpire-private><span>private-fixture-value</span></div><input type="password" value="private-fixture-value"><input type="checkbox" value="private-fixture-value"><input type="search" aria-label="Search"><a href="?id=private-fixture-value">Details</a>';
test.describe("journey",()=>{
 test.describe.configure({retries:1});
 for(const name of ["pointer","retry","failure","reduced"]){
 test(name,async({page},testInfo)=>{
  await testInfo.attach("private-fixture-value",{body:"private-fixture-value",contentType:"text/plain"});
  await page.route("**/*",route=>route.fulfill({contentType:"text/html",body:scene}));
  await page.goto(origin+"/?id=private-fixture-value");
  await page.evaluate(()=>window.scrollTo(0,350));
  const day=page.locator("#day"),night=page.locator("#night"),center=page.locator("#center");
  await page.emulateMedia({reducedMotion:name==="reduced"?"reduce":"no-preference"});
  await page.evaluate(({reverse,stick})=>{
   window.clicks=0;
   document.addEventListener("click",()=>window.clicks++);
   document.addEventListener("pointermove",e=>{
    const x=matchMedia("(prefers-reduced-motion: reduce)").matches?0:e.clientX-innerWidth/2;
    if(!stick||x!==0)document.querySelector("#front").style.transform="translateX("+((reverse&&x>0)?-x:x)/10+"px)";
    document.querySelector("#back").style.transform="translateX("+x/20+"px)";
   });
  },{reverse:name==="failure",stick:name==="retry"&&testInfo.retry===0});
  const observations=["left","right","neutral"].map((id,i)=>({id,target:{by:"role",role:"button",name:["Day","Night","Center"][i]}}));
  const action={kind:"fill",target:{by:"role",role:"searchbox",name:"Search"},value:"colour"};
  const guide={head,guideId:"a".repeat(64),preview:{origin,build:head},journeys:[{id:"sweep",test:name,steps:[{action,observations}]}]};
  const before=await day.boundingBox();
  const position=()=>page.evaluate(()=>["#front","#back"].map(id=>new DOMMatrix(getComputedStyle(document.querySelector(id)).transform).m41));
  const mask=name==="reduced"?[page.locator("#front")]:[];
  await recordWebJourney({page,testInfo,guide,journeyId:"sweep",mask,rrweb:name==="pointer"||name==="reduced"},async({move,observe})=>{
   await move(day,{duration:100});
   await observe("left",day,async()=>{
    await expect(day).toHaveCSS("background-color","rgb(255, 215, 0)");
    expect(await position()).toEqual(name==="reduced"?[0,0]:[-26,-13]);
   });
   await new Promise(resolve=>setTimeout(resolve,80));
   await move(night,{duration:150});
   await observe("right",night,async()=>{
    await expect(night).toHaveCSS("background-color","rgb(255, 215, 0)",{timeout:500});
    await expect(day).toHaveCSS("background-color","rgb(0, 0, 255)");
    expect(await position()).toEqual(name==="reduced"?[0,0]:[26,13]);
   });
   await move(center,{duration:80});
   await observe("neutral",center,async()=>{
    await expect(night).toHaveCSS("background-color","rgb(0, 0, 255)");
    expect(await position()).toEqual([0,0]);
    expect(await day.boundingBox()).toEqual(before);
    expect(await page.evaluate(()=>window.clicks)).toBe(0);
    await page.keyboard.press("Tab");
    await expect(day).toBeFocused();
   });
   if(name==="pointer"){
    await page.locator("[data-umpire-private] span").evaluate((el)=>el.textContent="private-fixture-value updated");
    await page.getByRole("checkbox").evaluate((el)=>el.click());
    const search=page.getByRole("searchbox");
    await search.fill("private-fixture-value");
    await search.fill("col");
    await search.fill("colour");
    await page.locator("input[type=password]").fill("private-fixture-value");
   }
  });
 });
 }
});
test("journey bindings",async({page},testInfo)=>{
 await page.route("**/*",route=>route.fulfill({contentType:"text/html",body:'<button data-testid="card">Proof</button><button data-testid="card">Other</button><input aria-label="Search">'}));
 await page.goto(origin+"/");
 const field={by:"label",name:"Search"};
 const observations=[{id:"wrong",target:field},{id:"failed",target:field},{id:"duplicate",target:{by:"testId",name:"card"}},{id:"broad",target:{by:"role",role:"button",name:"Proof"}}];
 const guide={head,guideId:"a".repeat(64),preview:{origin,build:head},journeys:[{id:"proof",test:testInfo.title,steps:[{observations}]}]};
 await recordWebJourney({page,testInfo,guide,journeyId:"proof"},async({observe})=>{
  const buttons=page.getByRole("button"),card=buttons.first();
  for(const [id,locator] of [["wrong",card],["duplicate",card],["broad",buttons]]){
   await expect(observe(id,locator,async()=>{})).rejects.toThrow("unique target");
  }
  await expect(observe("failed",card,async()=>{throw new Error("Missing search value")})).rejects.toThrow("Missing search value");
 });
});
test("ordinary",async({page})=>{await page.setContent("<h1>Ordinary</h1>")});
`,
		);
		const result = await runPlaywrightRecipe({
			args: ["--grep", "journey"],
			cwd,
			env: {
				UMPIRE_PLUGIN_ROOT: fileURLToPath(
					new URL("../dist/plugin", import.meta.url),
				),
			},
			outputDirectory: cwd,
			record: true,
		});
		const report = await readFile(
			join(result.outputDirectory, "report.json"),
			"utf8",
		);
		assert.equal(result.passed, 3, report);
		assert.equal(result.total, 5);
		assert.equal(result.ok, false);
		assert.equal(result.recordings.length, 7);
		assert(!report.includes("private-fixture-value"));
		assert(
			!report.includes(Buffer.from("private-fixture-value").toString("base64")),
		);
		const attempts = [];
		for (const { file, trace } of result.recordings) {
			assert((await stat(trace)).size > 0);
			if (process.platform !== "win32")
				assert.equal((await stat(file)).mode & 0o777, 0o600);
			const data = await readFile(file, "utf8");
			const attempt = JSON.parse(data);
			attempts.push(attempt);
			assert(!data.includes("private-fixture-value"));
			if (attempt.test === "pointer") {
				const events = attempt.rrweb;
				assert.deepEqual(
					events.slice(0, 2).map((e) => e.type),
					[4, 2],
				);
				assert.equal(events[0].timestamp, 0);
				assert(
					events.every((e, i) => !i || e.timestamp >= events[i - 1].timestamp),
				);
				const inputs = events
					.filter((e) => e.type === 3 && e.data.source === 5)
					.map((e) => e.data.text);
				assert.deepEqual(inputs.slice(-2), ["col", "colour"]);
				assert(inputs.some((text) => /^\*+$/.test(text)));
			} else assert.equal(attempt.rrweb, undefined);
			if (attempt.test === "journey bindings") {
				assert.deepEqual(attempt.frames, []);
				continue;
			}
			const frame = attempt.frames[0];
			assert(!report.includes(frame.image.slice(0, 120)));
			assert.equal(frame.observationId, "left");
			assert.deepEqual(frame.rect, { height: 60, width: 120, x: 0, y: 50 });
			assert.equal(attempt.browser, "chromium");
			assert.ok(attempt.project);
			assert.deepEqual(attempt.viewport, { height: 360, width: 640 });
			assert(attempt.pointer.length >= 4);
			assert(
				attempt.pointer.every(
					({ time, kind }, i, p) =>
						kind === "move" && (!i || time >= p[i - 1].time),
				),
			);
			assert(
				attempt.pointer.some(
					({ time, x }, i, p) => i > 0 && time - p[i - 1].time >= 75 && x >= 60,
				),
			);
			assert.equal(
				attempt.frames.at(-1).outcome,
				attempt.status === "failed" ? "fail" : "pass",
			);
		}
		assert.equal(new Set(attempts.map((a) => a.attemptId)).size, 7);
		assert.deepEqual(JSON.parse(report), {
			attempts: attempts.map(({ attemptId, retry, status }) => ({
				attemptId,
				retry,
				status,
			})),
		});
		assert.equal(
			attempts.find((a) => a.test === "failure").frames.at(-1).observationId,
			"right",
		);
		assert.equal(
			attempts.find((a) => a.test === "retry").frames.at(-1).observationId,
			"neutral",
		);
		assert.deepEqual(
			attempts
				.filter((a) => a.test === "retry")
				.map((a) => [a.retry, a.status]),
			[
				[0, "failed"],
				[1, "passed"],
			],
		);
		const ordinary = await runPlaywrightRecipe({
			args: ["--grep", "ordinary"],
			cwd,
			outputDirectory: cwd,
		});
		assert.equal(ordinary.recordings, undefined);
		const raw = JSON.parse(
			await readFile(join(ordinary.outputDirectory, "report.json"), "utf8"),
		);
		assert.deepEqual(
			raw.suites[0].specs[0].tests[0].results[0].attachments,
			[],
		);
	} finally {
		await rm(cwd, { force: true, recursive: true });
	}
});
