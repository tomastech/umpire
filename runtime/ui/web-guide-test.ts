import { checkpoints, type WebGuide } from "@umpire/contracts/web-guide";
import type {
	ClipInfo,
	Mark,
	RegressionRecord,
} from "@umpire/contracts/web-guide-history";

function node<K extends keyof HTMLElementTagNameMap>(tag: K, text = "") {
	const element = document.createElement(tag);
	element.textContent = text;
	return element;
}
function row(...children: HTMLElement[]) {
	const container = node("div");
	container.className = "row";
	container.append(...children);
	return container;
}
function field(name: string, control: HTMLElement) {
	const label = node("label", name);
	label.style.cssText = "display:grid;min-width:0;gap:4px";
	control.style.minWidth = "0";
	label.append(control);
	return label;
}
export function editTest(
	guide: WebGuide,
	clip: ClipInfo,
	mark: Mark,
	prior: RegressionRecord | undefined,
	send: <T>(input: unknown) => Promise<T>,
	update: (value: RegressionRecord) => void,
) {
	const point = checkpoints(guide).find(
		(c) => c.observation.id === mark.observationId,
	);
	if (!point) return;
	const { observation, journey } = point;
	const dialog = node("dialog");
	dialog.setAttribute("aria-label", "Playwright regression test");
	dialog.style.gridTemplateColumns = "minmax(0, 1fr)";
	const close = node("button", "Close");
	close.onclick = () => dialog.close();
	dialog.onclose = () => dialog.remove();
	dialog.onkeydown = (event) => event.stopPropagation();
	const pin = mark.pin?.target;
	const target = node("select");
	if (pin) target.add(new Option(`Pin · ${pin.name}`, "pin"));
	target.add(new Option(`Guide · ${observation.target.name}`, "guide"));
	if (prior) target.value = prior.input.target ? "pin" : "guide";
	const check = node("select");
	for (const [id, title] of Object.entries({
		checked: "Is checked",
		focused: "Has focus",
		hidden: "Is hidden",
		hovered: "Is hovered",
		text: "Has text",
		unchecked: "Is unchecked",
		value: "Has value",
		visible: "Is visible",
	}))
		check.add(new Option(title, id));
	const expected = node("textarea");
	expected.rows = 1;
	expected.maxLength = 500;
	expected.spellcheck = false;
	const expectation = field("Expected result", expected);
	const generate = node("button", "Generate and run");
	generate.className = "primary-action";
	const status = node("p");
	status.setAttribute("role", "status");
	const results = node("section");
	const code = node("textarea");
	code.readOnly = true;
	code.rows = 9;
	code.spellcheck = false;
	code.wrap = "off";
	code.style.fontFamily = "monospace";
	const copy = node("button", "Copy test");
	const copied = node("span");
	copied.setAttribute("role", "status");
	copy.onclick = async () => {
		try {
			await navigator.clipboard.writeText(code.value);
			copied.textContent = "Copied";
		} catch {
			code.focus();
			code.select();
			copied.textContent = "Test selected. Use your keyboard to copy.";
		}
	};
	const fix = node("section");
	const sha = node("input");
	sha.placeholder = "Full commit SHA";
	sha.spellcheck = false;
	sha.autocomplete = "off";
	sha.required = true;
	sha.pattern = `[a-f0-9]{${guide.head.length}}`;
	const configured = document.getElementById("guide")?.dataset.fix;
	const retest = node("button", configured ? "Verify fix" : "Test fixed build");
	if (configured) {
		sha.value = configured;
		retest.className = "primary-action";
		fix.append(
			row(retest, node("span", `Fixed build · ${configured.slice(0, 10)}`)),
		);
	} else
		fix.append(
			node(
				"p",
				`Serve the fix at ${guide.preview.origin} and rerun the same test.`,
			),
			field("Fixed build", sha),
			row(retest),
		);
	results.append(
		fix,
		field("Playwright test · .spec.mjs", code),
		row(copy, copied),
	);

	function display(test: RegressionRecord) {
		const { result, original } = test;
		const label = {
			intermittent: "Intermittent",
			manual: "Manual review",
			"not-reproduced": "Not reproduced",
			protected: "Regression protected",
			reproduced: "Reproduced",
		}[result.status];
		status.textContent = `${label} · ${result.build.slice(0, 10)} — ${result.message}`;
		code.value = result.source || original?.source || "";
		results.hidden = !code.value;
		copied.textContent = "";
		fix.hidden = !original;
	}
	function change() {
		const value = check.value === "value" || check.value === "text";
		expectation.hidden = !value;
		expectation.style.display = value ? "grid" : "none";
		results.hidden = true;
		status.textContent = clip.complete
			? ""
			: "Pause recording to finish the clip before running a test.";
	}
	function defaults() {
		const search =
			target.value === "pin" && pin?.by === "role" && pin.role === "searchbox";
		const action = search
			? journey.steps
					.map((s) => s.action)
					.find((a) => a.kind === "fill" && a.target.name === pin.name)
			: undefined;
		check.value = search
			? "value"
			: target.value === "pin" && pin?.name !== observation.target.name
				? "visible"
				: observation.check;
		expected.value =
			action?.kind === "fill" ? action.value : (observation.expected ?? "");
	}
	target.onchange = () => {
		defaults();
		change();
	};
	check.onchange = change;
	expected.oninput = change;
	defaults();
	if (prior) {
		check.value = prior.input.check ?? observation.check;
		expected.value = prior.input.expected ?? observation.expected ?? "";
	}
	change();
	if (prior) display(prior);
	generate.disabled = !clip.complete;
	async function run(build?: string) {
		const controls = [generate, target, check, expected, retest, sha];
		for (const control of controls) control.disabled = true;
		status.textContent = "Running Playwright in fresh browser sessions…";
		try {
			const test = await send<RegressionRecord>({
				action: "regression",
				build,
				check: check.value,
				expected: expectation.hidden ? undefined : expected.value,
				id: clip.id,
				mark: mark.id,
				pinned: target.value === "pin",
			});
			display(test);
			update(test);
		} catch {
			status.textContent =
				"Could not save this run. Check the preview and try again.";
		} finally {
			for (const control of controls) control.disabled = false;
		}
	}
	generate.onclick = () => void run();
	retest.onclick = () => {
		sha.value = sha.value.trim().toLowerCase();
		sha.setCustomValidity(
			sha.value === guide.head
				? "Select a different build from the original."
				: "",
		);
		if (sha.reportValidity()) void run(sha.value);
	};
	dialog.append(
		row(node("h2", "Playwright regression test"), close),
		node("p", mark.note || observation.question),
		field("Target", target),
		field("Assertion", check),
		expectation,
		row(generate),
		status,
		results,
	);
	document.body.append(dialog);
	dialog.showModal();
}
