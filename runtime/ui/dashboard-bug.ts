import type { GuideAttempt } from "@umpire/contracts/web-guide";
import type {
	BugAssertion,
	BugCommand,
	BugView,
} from "@umpire/contracts/web-guide-bug";
import { node } from "./dashboard-board.ts";
import { playAttempt } from "./web-guide-library.ts";

const expectations: Record<BugAssertion["check"], string> = {
	checked: "Checked",
	focused: "Focused",
	hidden: "Hidden",
	hovered: "Hovered",
	text: "Text equals",
	unchecked: "Unchecked",
	value: "Value equals",
	visible: "Visible",
};
function button(title: string, click: () => void, primary = false) {
	const el = node("button", title, primary ? "bug-primary" : "");
	el.type = "button";
	el.onclick = click;
	return el;
}
function testFile(source: string, build: string) {
	const details = node("details");
	const code = node("pre", source);
	code.tabIndex = 0;
	const save = button("Download .spec.mjs", () => {
		const file = node("a");
		file.download = `inspect-${build.slice(0, 10)}.spec.mjs`;
		file.href = URL.createObjectURL(
			new Blob([source], { type: "text/javascript" }),
		);
		file.click();
		setTimeout(() => URL.revokeObjectURL(file.href), 1000);
	});
	details.append(node("summary", "Playwright test"), save, code);
	return details;
}

export function bugPanel(send: <T>(command: BugCommand) => Promise<T>) {
	const panel = node("section", undefined, "task-regression");
	panel.setAttribute("aria-label", "Playwright regression");
	const content = node("div");
	const status = node("p", "", "muted");
	status.setAttribute("role", "status");
	panel.append(content, status);
	async function request(cmd: BugCommand) {
		if (content.inert) return;
		content.inert = true;
		status.hidden = false;
		status.replaceChildren(
			{
				load: "Opening regression…",
				replay: "Opening replay…",
				reproduce: "Replaying the original build twice…",
				verify: "Checking the same test twice on the fix…",
			}[cmd.action],
		);
		try {
			if (cmd.action === "replay") {
				const { attempt, head, cues } = await send<{
					attempt: GuideAttempt;
					head: string;
					cues: Parameters<typeof playAttempt>[2];
				}>(cmd);
				if (panel.isConnected) playAttempt(attempt, head, cues);
			} else {
				const data = await send<BugView>(cmd);
				if (!panel.isConnected) return;
				render(data);
			}
			status.hidden = true;
		} catch {
			status.replaceChildren(
				"Couldn’t open this result. Check the preview and refresh the task. ",
				button("Refresh", () => request({ action: "load" })),
			);
		} finally {
			content.inert = false;
		}
	}

	function render(data: BugView) {
		const { recipe, original, fix, assertion, revision, reason, fixBuild } =
			data;
		const reproduced = original?.result.status === "reproduced";
		const protectedFix = fix?.result.status === "protected";
		const title = node("div", undefined, "bug-head");
		title.append(
			node("strong", "Playwright regression"),
			node("small", `${recipe.width} × ${recipe.height}`, "muted"),
		);
		content.replaceChildren(title);
		const config = node("details");
		config.append(node("summary", "Test steps and expectation"));
		const stage = node("select");
		stage.setAttribute("aria-label", "Run through");
		for (const [i, s] of data.steps.entries())
			stage.add(new Option(`${i + 1}. ${s.instruction}`, s.id));
		stage.value = assertion?.observationId ?? recipe.check;
		const controls = node("div", undefined, "bug-fields");
		const target = node("select");
		target.setAttribute("aria-label", "Test target");
		if (!assertion) target.add(new Option("Choose a guide control", ""));
		for (const [i, t] of data.targets.entries())
			target.add(
				new Option(`${t.by === "role" ? t.role : t.by} · ${t.name}`, String(i)),
			);
		target.value = assertion ? String(assertion.target) : "";
		const check = node("select");
		check.setAttribute("aria-label", "Expected state");
		for (const [key, value] of Object.entries(expectations))
			check.add(new Option(value, key));
		check.value = assertion?.check ?? "visible";
		const expected = node("input");
		expected.setAttribute("aria-label", "Expected value");
		expected.placeholder = "Expected value";
		expected.maxLength = 500;
		expected.value = assertion?.expected ?? "";
		const list = node("ol");
		const description = node("p", undefined, "bug-assertion");
		const run = button(
			"Reproduce & generate test",
			() =>
				request({
					action: "reproduce",
					assertion: {
						check: check.value as BugAssertion["check"],
						expected: expected.hidden ? undefined : expected.value,
						observationId: stage.value,
						target: Number(target.value),
					},
					revision,
				}),
			true,
		);
		function update() {
			expected.hidden = !["text", "value"].includes(check.value);
			run.disabled = !target.value || !!reason;
			const selected = data.targets[Number(target.value)];
			const label = expectations[check.value as BugAssertion["check"]];
			description.textContent = target.value
				? `${selected.name} · ${label}${expected.hidden ? "" : ` “${expected.value}”`}`
				: "Select the control to check in the test steps.";
			list.replaceChildren(
				...data.steps
					.slice(0, stage.selectedIndex + 1)
					.map((s) => node("li", s.instruction)),
			);
		}
		stage.onchange =
			target.onchange =
			check.onchange =
			expected.oninput =
				update;
		update();
		controls.append(
			node("span", "Run through"),
			stage,
			node("span", "Test target"),
			target,
			check,
			expected,
		);
		if (!reproduced) config.append(controls);
		config.append(list);
		config.open =
			!reproduced &&
			(!assertion || recipe.exploring || recipe.separate || !recipe.atResult);
		content.append(description, config);

		for (const side of ["original", "fix"] as const) {
			const saved = data[side];
			const head =
				side === "original" ? recipe.build : (saved?.result.build ?? fixBuild);
			if (!head || (!saved && side === "fix" && !reproduced)) continue;
			const row = node("div", undefined, "bug-run");
			const name = side === "original" ? "Original" : "Fix";
			const build = node("code", head.slice(0, 10));
			build.title = head;
			row.append(node("strong", name), build);
			if (saved) {
				const { result } = saved;
				const label = {
					intermittent: "Intermittent",
					manual: "Blocked",
					"not-reproduced": "Not reproduced",
					protected: "Fix verified",
					reproduced: side === "original" ? "Reproduced" : "Still failing",
				}[result.status];
				const outcome = node("strong", label);
				outcome.dataset.outcome = result.status;
				outcome.title = new Date(saved.created).toLocaleString();
				row.append(outcome);
				if (saved.replay)
					row.append(
						button(side === "original" ? "Replay original" : "Replay fix", () =>
							request({ action: "replay", revision, side }),
						),
					);
			}
			content.append(row);
		}
		const last = fix ?? original;
		if (last) {
			content.append(
				node(
					"p",
					last.result.status === "not-reproduced"
						? "The expectation passed twice. Check the target and expected state before trying again."
						: last.result.message,
					"muted",
				),
			);
			if (last.result.trials && !last.replay)
				content.append(
					node("p", "No replay frames were available for this run.", "muted"),
				);
		}
		if (reason) content.append(node("p", reason, "muted"));
		else if (!reproduced) {
			content.append(
				node(
					"p",
					"Runs the guide steps twice and saves masked frames locally. Check any extra steps manually.",
					"muted",
				),
				run,
			);
		} else if (!fixBuild)
			content.append(
				node(
					"p",
					"Connect a distinct build with --fix-guide to verify this test.",
					"muted",
				),
			);
		else if (!protectedFix || fix?.result.build !== fixBuild)
			content.append(
				button(
					"Verify fix",
					() => request({ action: "verify", revision }),
					true,
				),
			);
		if (original?.result.source)
			content.append(testFile(original.result.source, recipe.build));
	}
	void request({ action: "load" });
	return panel;
}
