import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type TestContext, test } from "node:test";
import { checkCommits, checkStaged } from "../publication-git.ts";

const fixtureValue = `ghp_${"A".repeat(36)}`;
const blocked = (error: unknown) =>
	error instanceof Error &&
	error.message.includes("Publication blocked") &&
	!error.message.includes(fixtureValue);

async function fixture(t: TestContext) {
	const root = await mkdtemp(join(tmpdir(), "umpire-publication-"));
	t.after(() => rm(root, { force: true, recursive: true }));
	const git = (...args: string[]) =>
		execFileSync("git", args, {
			cwd: root,
			encoding: "utf8",
			stdio: "pipe",
		}).trim();
	git("init", "-b", "main");
	git("config", "user.name", "Example");
	git("config", "user.email", "example@example.test");
	git("commit", "--allow-empty", "-m", "Initial");
	const base = git("rev-parse", "HEAD");
	const stage = async (value: string | Buffer, path = "sample") => {
		await writeFile(join(root, path), value);
		git("add", path);
	};
	return { base, git, root, stage };
}

test("staged checks read index bytes and the proposed message without echoing credentials", async (t) => {
	const { root, stage } = await fixture(t);
	await stage("safe");
	await writeFile(join(root, "sample"), fixtureValue);
	await checkStaged(root, "docs: update sample");
	await assert.rejects(checkStaged(root, fixtureValue), blocked);
	await stage(fixtureValue);
	await writeFile(join(root, "sample"), "safe");
	await assert.rejects(
		checkStaged(root, "docs: update sample", "0".repeat(64)),
		blocked,
	);
});

const workflow = ".github/workflows/pages.yml";
const oidc = ["id", "token"].join("-");
const deploy = [
	"name: Pages",
	"on: workflow_dispatch",
	"jobs:",
	"  deploy:",
	"    runs-on: ubuntu-latest",
	"    permissions:",
	"      pages: write",
	`      '${oidc}': write`,
	"    steps:",
	"      - uses: actions/deploy-pages@v4",
].join("\n");

test("GitHub Actions OIDC grants pass staged and outgoing publication checks", async (t) => {
	const { root, git, base, stage } = await fixture(t);
	await mkdir(join(root, ".github/workflows"), { recursive: true });
	await stage(deploy.replaceAll("\n", "\r\n"), workflow);
	await stage(
		`permissions: { ${oidc}: write }\n${deploy.replace(`'${oidc}'`, `"${oidc}"`)}`,
		".github/workflows/release.yaml",
	);
	await checkStaged(root, "ci: deploy Pages");
	git("commit", "-m", "Deploy Pages");
	await checkCommits(root, base, git("rev-parse", "HEAD"));
	await assert.rejects(checkStaged(root, deploy), blocked);
	await stage(deploy);
	await assert.rejects(checkStaged(root, "copy"), blocked);
});

test("only actual OIDC permission keys are exempt, even with review approval", async (t) => {
	const { root, git, base, stage } = await fixture(t);
	await mkdir(join(root, ".github/workflows"), { recursive: true });
	const grant = `'${oidc}': write`;
	const secret = ["DEPLOY", "TOKEN"].join("_");
	for (const text of [
		deploy.replace(grant, `${oidc}: unexpected`),
		deploy.replace(grant, `${oidc}: "wr\\x69te"`),
		deploy.replace(grant, `${grant}\n      ${grant}`),
		deploy.replace("permissions:", "permissions: {}\n    permissions:"),
		`${deploy.replace("permissions:", "permissions: &grant")}\n    env: *grant`,
		deploy.replace("permissions:", "env:"),
		`${deploy}\n    env: { ${grant} }`,
		`${deploy}\n      - run: |\n          permissions:\n            ${grant}`,
		`${deploy}\n# ${grant}`,
		`${deploy}\ninvalid: [`,
		deploy.replace(grant, `${grant} # ${fixtureValue}`),
		deploy.replace(grant, `${grant} # ${fixtureValue.replace("_", "%5F")}`),
		`${deploy}\n    env:\n      ${secret}: synthetic-value`,
	]) {
		await stage(text, workflow);
		await assert.rejects(checkStaged(root, "deploy", "0".repeat(64)), blocked);
	}
	git("commit", "-m", "Add fixture");
	await stage(deploy, workflow);
	git("commit", "-m", "Remove fixture");
	await assert.rejects(
		checkCommits(root, base, git("rev-parse", "HEAD")),
		blocked,
	);
});

test("binary review is bound to the exact staged object and cannot approve embedded credentials", async (t) => {
	const { root, stage } = await fixture(t);
	await stage(Buffer.from([0, 255]));
	let digest = "";
	await assert.rejects(checkStaged(root, "sample"), (error: Error) => {
		digest = /review digest ([a-f0-9]{64})/.exec(error.message)?.[1] ?? "";
		return Boolean(digest);
	});
	await checkStaged(root, "sample", digest);
	await assert.rejects(checkStaged(root, "changed", digest), /review digest/);
	await stage(Buffer.from([0, 254]));
	await assert.rejects(checkStaged(root, "sample", digest), /review digest/);
	await stage(Buffer.from(`\0${fixtureValue}`));
	await assert.rejects(checkStaged(root, "sample", digest), blocked);
});

test("outgoing history includes reverted blobs and commit messages", async (t) => {
	const { root, git, base, stage } = await fixture(t);
	await stage(fixtureValue);
	git("commit", "-m", "Add sample");
	git("revert", "--no-edit", "HEAD");
	const reverted = git("rev-parse", "HEAD");
	await assert.rejects(checkCommits(root, base, reverted), blocked);
	git("commit", "--allow-empty", "-m", fixtureValue);
	await assert.rejects(
		checkCommits(root, reverted, git("rev-parse", "HEAD")),
		blocked,
	);
});

test("merge resolutions are checked even when both parents are safe", async (t) => {
	const { root, git, base, stage } = await fixture(t);
	git("switch", "-c", "topic");
	git("commit", "--allow-empty", "-m", "Topic");
	git("switch", "main");
	git("commit", "--allow-empty", "-m", "Main");
	await checkCommits(root, base, git("rev-parse", "HEAD"));
	git("merge", "--no-commit", "topic");
	await stage(fixtureValue);
	git("commit", "-m", "Merge");
	await assert.rejects(
		checkCommits(root, base, git("rev-parse", "HEAD")),
		blocked,
	);
});

test("incomplete Git reads fail closed without printing the input", async (t) => {
	const { root, base } = await fixture(t);
	await assert.rejects(
		checkCommits(root, base, fixtureValue),
		(error: Error) =>
			error.message.includes("Cannot inspect") &&
			!error.message.includes(fixtureValue),
	);
});

test("modified files retain credential checks on inherited lines", async (t) => {
	const { root, git, stage } = await fixture(t);
	await stage(`${fixtureValue}\nold\n`);
	git("commit", "-m", "Existing fixture");
	const base = git("rev-parse", "HEAD");
	await stage(`${fixtureValue}\nnew\n`);
	await assert.rejects(checkStaged(root, "update"), blocked);
	git("commit", "-m", "Update");
	await assert.rejects(
		checkCommits(root, base, git("rev-parse", "HEAD")),
		blocked,
	);
	await stage("safe");
	await checkStaged(root, "remove");
});

test("oversized staged content fails closed", async (t) => {
	const { root, stage } = await fixture(t);
	await stage(Buffer.alloc(16 * 1024 * 1024, 65));
	await assert.rejects(checkStaged(root, "sample"), /Cannot inspect/);
});

test("large publications inspect every blob, including the root and content after a hold", async (t) => {
	const { root, git, stage } = await fixture(t);
	const empty = git("rev-parse", "HEAD^{tree}");
	const content = Buffer.alloc(9 * 1024 * 1024, 32);
	await stage(content, "one");
	await stage(content, "two");
	await checkStaged(root, "large");
	git("commit", "--amend", "-m", "Large publication");
	await checkCommits(root, empty, git("rev-parse", "HEAD"));
	await stage("attachment: sample", "one");
	await stage(fixtureValue, "two");
	await assert.rejects(checkStaged(root, "sample"), blocked);
	git("commit", "--amend", "-m", "Conflict");
	assert.equal(git("rev-list", "--count", "HEAD"), "1");
	await assert.rejects(
		checkCommits(root, empty, git("rev-parse", "HEAD")),
		blocked,
	);
});

test("scoped package versions in npm locks leave credential checks intact", async (t) => {
	const { root, stage } = await fixture(t);
	const name = "@example/" + "password";
	const lock = (value: string) =>
		JSON.stringify(
			{
				lockfileVersion: 3,
				packages: {
					"": { dependencies: { [name]: value } },
					[`node_modules/${name}`]: { version: "1.2.3" },
				},
			},
			null,
			2,
		);
	await stage(lock("^1.2.3"), "package-lock.json");
	await checkStaged(root, "dependencies");
	const unrelated = {
		...JSON.parse(lock("^1.2.3")),
		metadata: { [name]: "1.2.3" },
	};
	await stage(JSON.stringify(unrelated, null, 2), "package-lock.json");
	await assert.rejects(checkStaged(root, "dependencies"), blocked);
	await stage(
		lock("^1.2.3").replaceAll("@example", `@${fixtureValue}`),
		"package-lock.json",
	);
	await assert.rejects(checkStaged(root, "dependencies"), blocked);
	await stage(lock(fixtureValue), "package-lock.json");
	await assert.rejects(checkStaged(root, "dependencies"), blocked);
	await stage(lock("synthetic-value"), "package-lock.json");
	await assert.rejects(checkStaged(root, "dependencies"), blocked);
	await stage(`${lock("^1.2.3")}\ninvalid`, "package-lock.json");
	await assert.rejects(checkStaged(root, "dependencies"), blocked);
	await stage(lock("^1.2.3"), "package-lock.json");
	await stage(lock("^1.2.3"), "other.json");
	await assert.rejects(checkStaged(root, "dependencies"), blocked);
});

test("outgoing review covers attribution and the selected repository", async (t) => {
	const { root, git, base } = await fixture(t);
	git(
		"commit",
		"--allow-empty",
		"--author",
		"Example <private@sample.invalid>",
		"-m",
		"Change",
	);
	const head = git("rev-parse", "HEAD");
	let digest = "";
	await assert.rejects(
		checkCommits(root, base, head, undefined, "org/first"),
		(error: Error) => {
			digest = /review digest ([a-f0-9]{64})/.exec(error.message)?.[1] ?? "";
			return (
				Boolean(digest) && !error.message.includes("private@sample.invalid")
			);
		},
	);
	await checkCommits(root, base, head, digest, "org/first");
	await assert.rejects(
		checkCommits(root, base, head, digest, "org/second"),
		/review digest/,
	);
});
