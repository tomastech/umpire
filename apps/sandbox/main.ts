import { parseArgs } from "node:util";
import { chromium, expect } from "@playwright/test";
import { authCommand } from "@umpire/runtime/verify-auth";
import { browserEnvironment } from "@umpire/runtime/verify-login";
import { review } from "./guide.ts";
import { withProfile } from "./profile.ts";
import { website } from "./site.ts";

const { positionals, values } = parseArgs({
	allowPositionals: true,
	options: {
		check: { type: "boolean" },
		external: { type: "boolean" },
		help: { type: "boolean" },
		keychain: { type: "boolean" },
	},
});
if (values.help) {
	console.log(`bun run sandbox [guest|reader|editor|guide|production] [--check | --external] [--keychain]

Open the printed private link in the integrated browser. The default is guest.
Use --check for a headless smoke test or --external for separate Chromium.
Only reader, editor and guide accept --keychain on a local Mac.
Production is a local simulation with manual sign-in and confirmations.`);
	process.exit(0);
}
const mode = positionals[0] ?? "guest";
const { check, external, keychain = false } = values;
if (
	positionals.length > 1 ||
	!["guest", "editor", "reader", "guide", "production"].includes(mode) ||
	(check && external) ||
	(keychain &&
		(mode === "guest" ||
			mode === "production" ||
			process.platform !== "darwin" ||
			process.env.CI))
)
	throw new Error(
		"Choose guest, editor, reader, guide or production with optional --check or --external. Only local macOS editor, reader and guide runs accept --keychain.",
	);
if (process.env.DEBUG || process.env.PWDEBUG || process.env.UMPIRE_E2E_ATTEMPTS)
	throw new Error(
		"Disable browser debug logs and recording before starting the sandbox.",
	);

const role = mode === "reader" || mode === "guide" ? "Reader" : "Editor";
const site = website(mode === "production" ? mode : role);
let stop!: () => void;
const stopped = new Promise<void>((resolve) => {
	stop = resolve;
});
const timer = setTimeout(stop, 30 * 60_000);
process.once("SIGINT", stop);
process.once("SIGTERM", stop);

async function show(url: string) {
	if (!external && !check) {
		console.log(url);
		return stopped;
	}
	const browser = await chromium.launch({
		env: browserEnvironment(),
		headless: !!check,
	});
	try {
		const page = await browser.newPage({
			acceptDownloads: false,
			serviceWorkers: "block",
		});
		await page.goto(url);
		if (mode === "guide") {
			await expect(page.locator("#native-feedback")).toHaveText(
				"Playwright passed",
				{ timeout: 15000 },
			);
			await expect(page.locator("#progress")).toHaveText("0 of 2 reviewed");
		} else if (mode === "production")
			await expect(
				page.getByRole("button", { name: "Sign in as demo editor" }),
			).toBeVisible();
		else if (mode === "guest") {
			await expect(page.locator("#comment")).toBeVisible();
			await expect(page.locator("#post")).toHaveCount(0);
			if (check) {
				await page.locator("#comment").click();
				await expect(page.locator("#post")).toBeEnabled();
			}
		} else await expect(page.locator(`#${role}`)).toBeVisible();
		console.log(`Fieldnotes ${mode} ready.`);
		if (external) {
			page.once("close", stop);
			await stopped;
		}
	} finally {
		await browser.close();
	}
}

function prepare() {
	return withProfile(site, role, keychain, (_profile, args, vault) =>
		authCommand(["check", ...args, "--script", "check.mjs"], vault),
	);
}

try {
	if (mode === "production") await show(`${site.origin}/operator`);
	else if (mode === "guide") await review(site, keychain, show);
	else if (mode === "guest") await show(site.invite(prepare));
	else {
		await prepare();
		await show(site.invite());
	}
} finally {
	clearTimeout(timer);
	await site.stop();
}
