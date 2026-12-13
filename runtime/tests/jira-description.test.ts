import assert from "node:assert/strict";
import { test } from "node:test";
import { jiraDocument, readJiraDescription } from "../jira-description.ts";

test("Jira external prose keeps literal Markdown and paragraph boundaries when edited locally", () => {
	const paragraphs = ["**policy**", "Second paragraph"].map((text) => ({
		content: [{ text, type: "text" }],
		type: "paragraph",
	}));
	const { body } = readJiraDescription(
		{ content: paragraphs, type: "doc", version: 1 },
		undefined,
	);
	assert.deepEqual(
		jiraDocument(`${body}\n\nMore`).content.slice(0, 2),
		paragraphs,
	);
});

test("Jira linked code and ordered lists retain their targets and numbering", () => {
	const source = "[`setup`](https://example.com)\n\n0. start here";
	const doc = jiraDocument(source);
	assert.deepEqual(doc.content[0].content?.[0].marks, [
		{ type: "code" },
		{ attrs: { href: "https://example.com" }, type: "link" },
	]);
	assert.equal(doc.content[1].attrs?.order, 0);
	assert.deepEqual(jiraDocument(readJiraDescription(doc, undefined).body), doc);
});
