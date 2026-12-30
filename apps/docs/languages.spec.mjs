import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { checkMessages, languages, messages, prefixFor } from "./locales.mjs";

const origin = process.env.DOCS_PREVIEW;
const root = origin || new URL("../../dist/pages/", import.meta.url);
const url = (lang, path) =>
	new URL(prefixFor(lang) + path + (origin ? "" : "index.html"), root).href;
const features = [
	"hosts",
	"intake",
	"dashboard",
	"sync",
	"verification",
	"profiles",
	"reviews",
	"delivery",
	"guest",
];
const paths = [
	"",
	"watch/",
	"approval/",
	"offline/",
	"replay/",
	"quickstart/",
	"quickstart/claude/",
	"quickstart/terminal/",
	"quickstart/installation/",
	"quickstart/setup/",
	"quickstart/first-task/",
	"examples/",
	"examples/verify/",
	"examples/review/",
	"features/",
	...features.map((name) => "features/" + name + "/"),
	"architecture/",
	"architecture/lifecycle/",
	"privacy/",
	"terms/",
	"license/",
];
const navigation = {
	en: [
		"Feature index",
		"Coding agents",
		"Intake",
		"Dashboard",
		"Sync",
		"Verification",
		"Test profiles",
		"Review",
		"Delivery",
		"Guest reviews",
	],
	fr: [
		"Index des fonctionnalités",
		"Agents de programmation",
		"Demandes",
		"Tableau de bord",
		"Synchronisation",
		"Vérification",
		"Profils de test",
		"Revue",
		"Livraison",
		"Revues externes",
	],
	lt: [
		"Funkcijų rodyklė",
		"Programavimo agentai",
		"Užklausos",
		"Valdymo skydas",
		"Sinchronizavimas",
		"Patikra",
		"Bandymų profiliai",
		"Peržiūra",
		"Pateikimas",
		"Svečių peržiūros",
	],
};
test("reject incomplete, empty or incompatible catalog entries", () => {
	const copy = { ...messages.fr };
	delete copy.navIntake;
	expect(() => checkMessages(messages.en, copy)).toThrow(/navIntake/);
	expect(() =>
		checkMessages(messages.en, { ...messages.lt, navSync: " " }),
	).toThrow(/navSync/);
	expect(() =>
		checkMessages(messages.en, { ...messages.fr, brief: "{target}" }),
	).toThrow(/brief/);
});
async function choose(page, lang) {
	await page.locator("#language").click();
	await page
		.locator("#languages")
		.getByRole("link", { exact: true, name: languages[lang] })
		.click();
	await expect(page.locator("html")).toHaveAttribute("lang", lang);
}
async function sidebar(page, lang, path) {
	const [name, ...labels] = navigation[lang];
	const nav = page.getByRole("navigation", { exact: true, name });
	await expect(nav).toBeVisible();
	const links = nav.getByRole("link");
	await expect(links).toHaveText(labels);
	expect(
		await links.evaluateAll((items) => items.map((link) => link.href)),
	).toEqual(
		features.map((id) =>
			path === "features/"
				? url(lang, path) + "#" + id
				: url(lang, "features/" + id + "/"),
		),
	);
	if (path !== "features/") {
		const current = nav.locator("[aria-current]");
		await expect(current).toHaveText(
			labels[features.indexOf(path.split("/")[1])],
		);
		await expect(current).toHaveCSS("font-weight", "820");
	}
}
async function checkPage(page, lang, path) {
	const text = messages[lang];
	await expect(page).toHaveURL(url(lang, path));
	await expect(page.locator(".skip")).toHaveText(text.skip);
	await expect(
		page.getByRole("button", { exact: true, name: text.language }),
	).toBeVisible();
	await expect(page.locator("#languages [aria-current]")).toHaveAttribute(
		"lang",
		lang,
	);
	await expect(page.locator("header nav a")).toHaveText([
		text.start,
		text.examples,
		text.features,
		text.architecture,
	]);
	await expect(page.locator("main h1")).toHaveCount(1);
	await expect(page.locator("meta[property='og:title']")).toHaveAttribute(
		"content",
		await page.title(),
	);
	const canonical = path.match(/^(approval|replay|offline)\//)
		? ""
		: path.startsWith("quickstart/")
			? "quickstart/"
			: path;
	const base = new URL(
		await page.locator("link[hreflang=en]").getAttribute("href"),
	);
	expect(await page.locator("link[rel=canonical]").getAttribute("href")).toBe(
		base.href.slice(0, base.href.length - path.length) +
			prefixFor(lang) +
			canonical,
	);
	if (path.startsWith("features/")) {
		await page.locator("#find").click();
		const q = page.getByRole("searchbox");
		await q.fill({ en: "task", fr: "tâche", lt: "užduotį" }[lang]);
		const result = page
			.getByRole("dialog")
			.getByRole("link", { exact: true, name: text.plan });
		await expect(result).toBeVisible();
		expect(await result.evaluate((a) => a.href)).toBe(url(lang, "examples/"));
		await q.press("Escape");
		await expect(page.locator("#find")).toBeFocused();
		await sidebar(page, lang, path);
	}
	expect(
		await page.evaluate(
			() => document.documentElement.scrollWidth - innerWidth,
		),
		lang + path,
	).toBeLessThanOrEqual(0);
}
for (const [lang, next] of [
	["en", "fr"],
	["fr", "lt"],
	["lt", "en"],
]) {
	test(
		lang + " direct routes and " + next + " language links at 320px",
		async ({ page }) => {
			test.setTimeout(120000);
			await page.setViewportSize({ height: 800, width: 320 });
			await page.emulateMedia({ reducedMotion: "reduce" });
			for (const path of paths) {
				await page.goto(url(lang, path));
				await checkPage(page, lang, path);
				const title = await page.title();
				await choose(page, next);
				await checkPage(page, next, path);
				expect(await page.title()).not.toBe(title);
			}
		},
	);
}
test("French search handles accents and recovers after no results", async ({
	page,
}) => {
	await page.goto(url("fr", "features/verification/"));
	await page.keyboard.press("/");
	const query = page.getByRole("searchbox", { name: "Rechercher" });
	await query.fill("zz-unknown-zz");
	await expect(page.getByText(/^Aucun résultat/)).toBeVisible();
	for (const term of [
		"verification",
		"vérification",
		"tâche",
		"Rédiger une demande vérifiable",
	]) {
		await query.fill(term);
		await expect(
			page.getByRole("dialog").getByRole("link", {
				exact: true,
				name: term.endsWith("tion")
					? "Vérification guidée"
					: "Planifier une tâche",
			}),
		).toBeVisible();
	}
	await query.press("Escape");
	await expect(page.locator("#find")).toBeFocused();
	await sidebar(page, "fr", "features/verification/");
});
test("focus, regional suggestion, forgetting and a deep link", async ({
	browserName,
	page,
}) => {
	await page.addInitScript(() =>
		Object.defineProperty(navigator, "languages", {
			value: ["malformed!", "it", "fr-CA", "lt"],
		}),
	);
	await page.goto(url("en", "features/") + "#delivery");
	const button = page.getByRole("button", { exact: true, name: "Language" });
	await button.press("Space");
	await expect(page.locator("#languages [data-hint]")).toHaveText("Français");
	// WebKit on macOS uses Option-Tab to include links in keyboard traversal.
	await page.keyboard.press(
		browserName === "webkit" && process.platform === "darwin"
			? "Alt+Tab"
			: "Tab",
	);
	await expect(page.locator("#languages a").first()).toBeFocused();
	await page.keyboard.press("Escape");
	await expect(button).toBeFocused();
	await button.press("Enter");
	await page.getByRole("link", { exact: true, name: "Lietuvių" }).click();
	await expect(page).toHaveURL(url("lt", "features/") + "#delivery");
	await expect(page.locator(".index [aria-current]")).toHaveText("Pateikimas");
	if (origin) {
		await page.locator(".skip").press("Enter");
		await expect(page.locator("main")).toBeFocused();
		await expect(page).toHaveURL(url("lt", "features/") + "#delivery");
	}
	await page.goto(url("fr", "privacy/"));
	await expect(page.locator("html")).toHaveAttribute("lang", "fr");
	if (origin) {
		await expect(page.locator("#languages [data-hint]")).toHaveText("Lietuvių");
		await page.locator("#forget").click();
		await expect(page.locator("#forget")).toBeDisabled();
		await expect(page.locator("#languages [data-hint]")).toHaveCount(0);
	}
});
test("touch picker works without storage and keeps the selected installer", async ({
	browser,
}) => {
	const page = await browser.newPage({
		hasTouch: true,
		viewport: { height: 800, width: 320 },
	});
	await page.addInitScript(() => {
		Object.defineProperty(window, "localStorage", {
			get() {
				throw Error("blocked");
			},
		});
	});
	await page.goto(url("fr", "quickstart/claude/"));
	await page.locator("#language").tap();
	await page.locator("#languages [lang=lt]").tap();
	await expect(page).toHaveURL(url("lt", "quickstart/claude/"));
	await expect(page.locator("#claude")).toBeVisible();
	await page.close();
});
if (origin) {
	test("an edited verification example keeps its selections and reports in the new language", async ({
		page,
	}) => {
		await page.goto(url("en", "examples/verify/"));
		await page.locator("#sample-board summary").click();
		await page.locator("[name=build]").selectOption("Fixed");
		await page.locator("[name=owner]").selectOption("Mira");
		await choose(page, "lt");
		await expect(page.locator("[name=build]")).toHaveValue(messages.lt.fixed);
		await expect(page.locator("[data-owner=Leo]")).toBeHidden();
		await page.locator("[data-owner=Mira]").click();
		await page.keyboard.press("Escape");
		await expect(page.locator("output")).toHaveText(
			messages.lt.stayed.replaceAll("{owner}", "Mira"),
		);
	});
	test("only edited fields travel between languages, never to the recipient", async ({
		page,
		browser,
	}) => {
		const draft = "Keep Café 42 selected";
		const requests = [];
		page.on("request", (r) => requests.push([r.url(), r.postData()]));
		await page.goto(url("en", "examples/"));
		await page.locator("#theme").click();
		const theme = await page.locator("html").getAttribute("data-theme");
		const task = page.locator("[name=task]"),
			result = page.locator("[name=result]");
		await task.fill(draft);
		await choose(page, "fr");
		await expect(page).toHaveURL(url("fr", "examples/"));
		await expect(
			page.getByRole("textbox", { exact: true, name: "Tâche" }),
		).toHaveValue(draft);
		await expect(result).toHaveValue(messages.fr.resultDefault);
		await expect(page.locator("#prompt")).toContainText("Tâche: " + draft);
		await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
		const recipient = await browser.newPage({ locale: "lt-LT" });
		await recipient.goto(page.url());
		await expect(recipient.locator("[name=task]")).toHaveValue(
			messages.fr.taskDefault,
		);
		await expect(recipient.locator("#prompt")).not.toContainText(draft);
		await recipient.close();
		await page.goBack();
		await expect(task).toHaveValue(draft);
		await expect(result).toHaveValue(messages.en.resultDefault);
		await page.goForward();
		await expect(result).toHaveValue(messages.fr.resultDefault);
		await result.fill("");
		await choose(page, "lt");
		await expect(task).toHaveValue(draft);
		await expect(result).toHaveValue("");
		await expect(page.locator("#prompt")).toHaveText(messages.lt.required);
		await expect(page.locator(".copy")).toBeDisabled();
		const storage = await page.evaluate(() =>
			JSON.stringify([
				history.state,
				sessionStorage,
				localStorage,
				location.href,
			]),
		);
		expect(
			decodeURIComponent(JSON.stringify([storage, requests])),
		).not.toContain("Café");
		await page.locator("#plan [type=reset]").click();
		await expect(task).toHaveValue(messages.lt.taskDefault);
		await expect(result).toHaveValue(messages.lt.resultDefault);
		await choose(page, "en");
		await expect(task).toHaveValue(messages.en.taskDefault);
		await task.fill(draft);
		await page.reload();
		await expect(task).toHaveValue(messages.en.taskDefault);
	});
	test("a failed language fetch offers to keep a draft", async ({ page }) => {
		await page.goto(url("en", "examples/"));
		await page.locator("[name=task]").fill("Private draft");
		await page.route(url("fr", "examples/"), (r) =>
			r.request().resourceType() === "fetch" ? r.abort() : r.continue(),
		);
		for (const leave of [false, true]) {
			await page.locator("#language").click();
			const dialog = page.waitForEvent("dialog");
			const select = page.locator("#languages [lang=fr]").click();
			const prompt = await dialog;
			expect(prompt.message()).toBe(messages.en.leave);
			if (leave) await prompt.accept();
			else await prompt.dismiss();
			await select;
			if (!leave) {
				await expect(page.locator("#language")).toBeFocused();
				expect(
					await page.evaluate(() =>
						localStorage.getItem("umpire-docs-language"),
					),
				).toBeNull();
				await expect(page.locator("[name=task]")).toHaveValue("Private draft");
				await page.goBack();
				await page.evaluate(async () => {
					await window.navigation.transition?.finished;
				});
			}
			await expect(page).toHaveURL(url(leave ? "fr" : "en", "examples/"));
			await expect(page.locator("[name=task]")).toHaveValue(
				leave ? messages.fr.taskDefault : "Private draft",
			);
		}
	});
	test("regression and review preserve input in localized downloads", async ({
		page,
	}) => {
		for (const [path, field, expected] of [
			["verify", "steps", "Test de non-régression"],
			["review", "notes", "Liste de contrôle de la revue"],
		]) {
			await page.goto(url("en", "examples/" + path + "/"));
			await page.locator("[name=" + field + "]").fill("Café <42> {target}");
			if (path === "review") {
				await page.locator("[name=check]").selectOption("Passed");
				await page.locator("[name=accepted]").check();
			}
			await choose(page, "fr");
			if (path === "review")
				await expect(page.locator("output")).toHaveText(messages.fr.stopMerge);
			await expect(page.locator("article pre")).toContainText(
				"Café <42> {target}",
			);
			const pending = page.waitForEvent("download");
			await page.getByRole("button", { name: messages.fr.download }).click();
			const markdown = readFileSync(await (await pending).path(), "utf8");
			expect(markdown).toContain(expected);
			expect(markdown).toContain("Café <42> {target}");
			if (path === "review") expect(markdown).toContain("[x] Test réussi");
		}
	});
}
