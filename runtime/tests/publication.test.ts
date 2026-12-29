import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { assertPublishable, PublicationError } from "../publication.ts";
import { publicationCheck } from "../publication-cli.ts";

function hold(value: unknown) {
	let digest = "";
	assert.throws(
		() => assertPublishable(value),
		(error) => {
			assert(error instanceof PublicationError);
			assert(!error.message.includes("private-person"));
			digest = /review digest ([a-f0-9]{64})/.exec(error.message)?.[1] ?? "";
			return Boolean(digest);
		},
	);
	return digest;
}

test("review is specific to the exact content and destination", () => {
	for (const body of [
		"/Users/private-person/project",
		"private-person@company.invalid",
		"![capture](report)",
		"attachment: report",
		"https://host.internal/path",
		"session ID: private-person",
		"Traceback (most recent call last)",
	]) {
		const value = { body, target: "github:org/project" };
		const digest = hold(value);
		assertPublishable(value, digest);
		assert.throws(
			() => assertPublishable({ ...value, body: body + " changed" }, digest),
			PublicationError,
		);
		assert.throws(
			() => assertPublishable({ ...value, target: "jira:other" }, digest),
			PublicationError,
		);
	}
	assertPublishable({
		author: "contributor@users.noreply.github.com",
		body: "Chromium passed. Firefox is pending.",
		title: "Fix sign-in",
	});
});

test("private thread links require review without holding ordinary tracker IDs", () => {
	const task = "00000000-0000-4000-8000-000000000001";
	assertPublishable({ body: `Fixes #123 and PROJ-42, task ${task}` });
	assertPublishable("User-Agent:Mozilla");
	hold("_agent:studio.private-person_");
	hold(["_codex://", "threads/private-person_"].join(""));
	for (const scheme of [
		"codex://",
		"CODEX%3A%2F%2F",
		"codex&#58;&#47;&#47;",
		"codex&colon;&sol;&sol;",
		"codex&amp;colon;&amp;sol;&amp;sol;",
	]) {
		const body = `Task ${task}\n[context](${scheme}threads/private-person)`;
		assert.throws(
			() => assertPublishable({ body }),
			(error: Error) =>
				error.message.includes("Codex thread") &&
				error.message.includes("line 2") &&
				!error.message.includes(task) &&
				!error.message.includes("private-person"),
		);
		assertPublishable({ body }, hold({ body }));
	}
});

test("credentials block even alongside reviewed material and never appear in diagnostics", () => {
	const sample = `ghp_${"A".repeat(36)}`;
	const reviewed = hold("attachment: report");
	assert.throws(
		() => assertPublishable({ ["pass" + "word"]: "fixture" }, reviewed),
		/blocked/,
	);
	for (const value of [
		sample,
		"attachment: report " + sample.replace("_", "&#95;"),
		"https://host/path?" + "sig=" + sample.slice(4),
		"https://person:" + sample.slice(4) + "@host/path",
		"Authorization: Bearer " + sample.slice(4),
		"-----BEGIN " + "PRIVATE KEY-----",
	]) {
		assert.throws(
			() => assertPublishable({ nested: [value] }, reviewed),
			(error) => {
				assert(error instanceof PublicationError);
				assert.match(error.message, /blocked/);
				assert(!error.message.includes(sample.slice(4)));
				assert(!error.message.includes("review digest"));
				return true;
			},
		);
	}
});
test("attachment approval follows bytes and destination", async (t) => {
	const root = await mkdtemp(join(tmpdir(), "umpire-publication-"));
	t.after(() => rm(root, { force: true, recursive: true }));
	const message = join(root, "message");
	const image = join(root, "capture.png");
	await writeFile(message, "Dashboard example");
	await writeFile(image, Buffer.from([255, 0, 1]));
	const args = [
		"--target",
		"team/project",
		"--message-file",
		message,
		"--attachment",
		image,
	];
	let digest = "";
	await assert.rejects(publicationCheck(args), (error: Error) => {
		digest = /review digest ([a-f0-9]{64})/.exec(error.message)?.[1] ?? "";
		return Boolean(digest);
	});
	const approved = [...args, "--reviewed", digest];
	await publicationCheck(approved);
	await writeFile(image, Buffer.from([254, 0, 1]));
	await assert.rejects(publicationCheck(approved), /held/);
	await writeFile(
		image,
		["codex://", "threads/private-person\n"].join("").repeat(12),
	);
	await assert.rejects(publicationCheck(approved), (error: Error) => {
		assert(!error.message.includes("private-person"));
		assert(!error.message.includes("capture.png"));
		assert(error.message.includes("attachment 1 line 8"));
		return error.message.match(/attachment 1 line /g)?.length === 8;
	});
	await writeFile(image, "ghp_" + "A".repeat(36));
	await assert.rejects(publicationCheck(approved), /blocked/);
});

test("multiple large attachments preserve review and check the last file", async (t) => {
	const root = await mkdtemp(join(tmpdir(), "umpire-attachments-"));
	t.after(() => rm(root, { force: true, recursive: true }));
	const message = join(root, "message");
	const a = join(root, "first");
	const b = join(root, "second");
	const bytes = Buffer.alloc(9 * 1024 * 1024, 32);
	await writeFile(message, "Downloads");
	await writeFile(a, bytes);
	await writeFile(b, bytes);
	const args = [
		"--target",
		"org/repo",
		"--message-file",
		message,
		"--attachment",
		a,
		"--attachment",
		b,
	];
	let digest = "";
	await assert.rejects(publicationCheck(args), (error: Error) => {
		digest = /review digest ([a-f0-9]{64})/.exec(error.message)?.[1] ?? "";
		return Boolean(digest);
	});
	await publicationCheck([...args, "--reviewed", digest]);
	await writeFile(b, `ghp_${"A".repeat(36)}`);
	await assert.rejects(
		publicationCheck([...args, "--reviewed", digest]),
		/blocked/,
	);
});

test("environment assignments and encoded credentials block while code references remain usable", () => {
	for (const name of ["DATABASE_PASSWORD", "OPENAI_API_KEY", "NPM_TOKEN"]) {
		assert.throws(
			() => assertPublishable(name + "=" + "synthetic-value"),
			/blocked/,
		);
	}
	for (const separator of ["&lowbar;", "&amp;lowbar;", "\\_", "%5F"]) {
		assert.throws(
			() => assertPublishable("ghp" + separator + "A".repeat(36)),
			/blocked/,
		);
	}
	assertPublishable("const apiKey = process.env.KEY");
	assertPublishable("password: z.string()");
	assertPublishable("ssh://git@github.com/example/project.git");
});

test("claim revisions need review and ordinary credential assignments stay blocked", () => {
	const revision = "a".repeat(40);
	const checkpoint = ["Claim", "token"].join(" ") + ":" + " " + revision;
	assertPublishable(checkpoint, hold(checkpoint));
	assert.throws(() => assertPublishable("token" + "=" + revision), /blocked/);
	assert.throws(
		() =>
			assertPublishable(
				"password" +
					"=" +
					String.fromCharCode(96) +
					"fixture" +
					String.fromCharCode(96),
			),
		/blocked/,
	);
});
