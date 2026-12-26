import { App } from "@modelcontextprotocol/ext-apps";
import {
	type SetupCheck,
	type SetupChoices,
	type SetupInput,
	type SetupView,
	setupView,
} from "@umpire/contracts/setup-model";
import { populateSyncModes } from "./sync-options.ts";

const byId = <T extends HTMLElement = HTMLElement>(id: string) =>
	document.getElementById(id) as T;
const input = (id: string) => byId<HTMLInputElement>(id);
const select = (id: string) => byId<HTMLSelectElement>(id);
const button = (id: string) => byId<HTMLButtonElement>(id);
const settings = byId<HTMLFieldSetElement>("settings");
const status = byId("status");
const apply = button("apply");
populateSyncModes(select("sync"));
const localToken = document.querySelector<HTMLMetaElement>(
	'meta[name="umpire-setup-token"]',
)?.content;
const app = new App(
	{ name: "Umpire setup", version: "1.0.0" },
	{},
	{ autoResize: true, strict: true },
);
let view: SetupView | undefined;
let projectEdited = false;
let token: string | undefined;
let preview: SetupInput = {};
let timer: number | undefined;
let generation = 0;

let writing = false;
const radios = Array.from(
	document.querySelectorAll<HTMLInputElement>('input[name="tracker"]'),
);

function text<K extends keyof HTMLElementTagNameMap>(tag: K, value: string) {
	const node = document.createElement(tag);
	node.textContent = value;
	return node;
}

async function ask(message: string) {
	const help = byId("help");
	try {
		if (
			!app.getHostCapabilities()?.message?.text ||
			(
				await app.sendMessage({
					content: [{ text: message, type: "text" }],
					role: "user",
				})
			).isError
		)
			throw new Error();
		help.textContent = "Continue in chat. Return here to check progress.";
	} catch {
		help.textContent = `Paste this in your project chat — ${message}`;
		help.scrollIntoView({ block: "nearest" });
	}
}
function checkRow(check: SetupCheck, tool = false) {
	const row = text(tool ? "details" : "div", "");
	row.className = "check";
	const title = text(tool ? "summary" : "div", "");
	if (!tool) title.className = "row";
	const badge = text(
		"strong",
		{
			blocked: "Waiting",
			"needs-attention": tool ? "Check setup" : "Needs attention",
			ready: tool ? "Detected" : "Ready",
			unavailable: "Unavailable",
		}[check.status],
	);
	badge.className =
		check.status === "ready" ? "widget-badge ready" : "widget-badge pending";
	title.append(text("strong", check.use), badge);
	row.append(title);
	for (const line of [
		check.detail,
		check.status === "ready" ? undefined : check.remedy,
	])
		if (line) row.append(text("p", line));
	const action = check.action;
	if (action?.command) {
		const command = text("code", action.command);
		const copy = text("button", "Copy command");
		copy.onclick = async () => {
			try {
				await navigator.clipboard.writeText(command.textContent ?? "");
				byId("help").textContent =
					"Command copied. Run it in your terminal, then return to setup.";
			} catch {
				const range = document.createRange();
				range.selectNodeContents(command);
				const selection = window.getSelection();
				selection?.removeAllRanges();
				selection?.addRange(range);
				byId("help").textContent =
					"Copy the selected command and run it in your terminal.";
			}
		};
		row.append(text("p", `${action.label} in your terminal`), command, copy);
	}
	if (action?.url) {
		const link = text("a", action.label);
		link.href = action.url;
		link.target = "_blank";
		link.rel = "noopener noreferrer";
		if (!localToken)
			link.onclick = async (event) => {
				event.preventDefault();
				const opened = await app.openLink({ url: link.href }).catch(() => null);
				if (!opened || opened.isError)
					byId("help").textContent = `Open in your browser — ${link.href}`;
			};
		row.append(link);
	}
	if (!tool && action && /^[a-z0-9-]+$/.test(check.id)) {
		const guide = text(
			"button",
			localToken ? "Show chat prompt" : "Ask for help",
		);
		guide.onclick = () =>
			void ask(
				"Help me resolve the Umpire " +
					check.id +
					" check for the project in this chat. Verify the target and explain any changes before applying them. Keep credentials in the provider.",
			);
		row.append(guide);
	}
	return row;
}
function showVerification(v: SetupView) {
	const plan = v.verification;
	byId("verification").hidden = !plan;
	if (!plan) return;
	byId("tools").replaceChildren(
		...plan.tools.map((tool) => checkRow(tool, true)),
	);
	const { registered, proposals, workflows } = plan;
	byId("discovery").textContent =
		(plan.incomplete ? "Partial discovery · " : "") +
		`${registered.length} recipes · ${proposals.length} proposed checks · ${workflows.length} workflow files`;
	const recipes = byId("recipes");
	recipes.replaceChildren(
		text(
			"p",
			`Review project scripts and dependencies before running checks in ${v.component ?? v.root}.`,
		),
	);
	if (plan.incomplete)
		recipes.append(
			text(
				"p",
				"Review the project profile and check for missing or conflicting runner configuration.",
			),
		);
	if (!registered.length && !proposals.length)
		recipes.append(
			text(
				"p",
				"Choose a project command and its expected result. Ask Umpire to register a recipe in .umpire/project.md.",
			),
		);
	for (const [label, items] of [
		["Registered recipes", registered],
		["Proposed checks", proposals],
		["Workflow files", workflows],
	] as const) {
		if (!items.length) continue;
		recipes.append(
			text("strong", label),
			...items.map((item) => text("p", item)),
		);
	}
}

function populate(v: SetupView) {
	const c = v.choices;
	projectEdited = false;
	for (const radio of radios)
		radio.checked = radio.value === (c.tracker ?? "local");
	select("provider").value =
		c.syncProvider ??
		(c.sync !== "off" ? c.destination?.split(":")[0] : "") ??
		"";
	select("review").value = c.review ?? "risk-based";
	select("workflows").value =
		c.workflows ?? (v.savedChoices?.tracker === "github" ? "" : "none");
	select("sync").value = c.sync ?? "off";
	input("startup").checked = c.startup === "on";
	for (const field of [
		"githubRepo",
		"githubProject",
		"jiraSite",
		"jiraProject",
	] as const)
		input(field).value = c[field] ?? "";
	input("approveWorkflows").checked = false;
	input("editIdentity").checked = false;
	input("authorName").value = v.identity?.name ?? "";
	input("authorEmail").value = v.identity?.email ?? "";
}
function jiraSuggestions() {
	const site = view?.checks.find(
		(check) => check.id === "jira-auth" && check.status === "ready",
	)?.detail;
	byId("sites").replaceChildren(...(site ? [new Option(site, site)] : []));
	const typed = input("jiraSite").value.trim().toLowerCase();
	const projects =
		site && (!typed || typed === site) ? (view?.jiraProjects ?? []) : [];
	byId("discovered").hidden = !projects.length;
	const list = select("jiraChoice");
	list.replaceChildren(
		new Option("Choose a project or enter its key below", ""),
		...projects.map(
			(project) => new Option(`${project.title} (${project.key})`, project.key),
		),
	);
	list.value = projects.some(
		(project) => project.key === input("jiraProject").value,
	)
		? input("jiraProject").value
		: "";
}
function fields() {
	const tracker = radios.find((r) => r.checked)
		?.value as SetupChoices["tracker"];
	const github = tracker === "github";
	const local = tracker === "local";
	const provider = local ? select("provider").value : tracker;
	const jira = provider === "jira";
	const workflows = select("workflows");
	const supports = !!view?.checkout;
	byId("workflow-field").hidden = !supports && workflows.value === "none";
	workflows.disabled = !supports;
	for (const option of workflows.options)
		option.disabled = option.hidden = !option.value
			? !github ||
				view?.savedChoices?.tracker !== "github" ||
				view.savedChoices.workflows !== undefined
			: !github && ["intake", "both"].includes(option.value);
	byId("provider-field").hidden = !local;
	byId("github").hidden = provider !== "github";
	byId("board").hidden = !github;
	byId("jira").hidden = !jira;
	if (jira) jiraSuggestions();
	byId("personal").hidden = !provider;
	byId("description").textContent = local
		? "Start locally. Manual sync sends only the task you choose. GitHub pull requests work independently."
		: github
			? "Tasks start locally. GitHub Project intake and pull request delivery are separate choices."
			: input("jiraProject").value
				? "Tasks start locally. Sign in through Atlassian to verify your Jira Cloud site and project."
				: "To choose a project later, leave both fields blank and keep sync Off. Sign in through Atlassian to link a project.";
	const sync = provider
		? (select("sync").value as SetupChoices["sync"])
		: "off";
	byId("target").hidden = sync === "off";
	byId("automatic-pr").hidden =
		sync !== "automatic" ||
		!(select("destination").value
			? select("destination").value.startsWith("github:")
			: provider === "github");
	const workflow = workflows.value as SetupChoices["workflows"];
	const author = !!view?.checkout;
	byId("author").hidden = !author;
	const edit = author && input("editIdentity").checked;
	byId("identity").hidden = !edit;
	return {
		review: select("review").value as SetupChoices["review"],
		startup: input("startup").checked ? "on" : "off",
		sync,
		tracker,
		...(workflow && { workflows: workflow }),
		...(local &&
			(provider === "jira" || provider === "github") && {
				syncProvider: provider,
			}),
		...(github &&
			(projectEdited || input("githubProject").value) && {
				githubProject: input("githubProject").value.trim(),
			}),
		...(provider === "github" && {
			githubRepo: input("githubRepo").value.trim(),
		}),
		...(jira && {
			jiraProject: input("jiraProject").value.trim(),
			jiraSite: input("jiraSite").value.trim(),
		}),
		...(sync !== "off" &&
			select("destination").value && {
				destination: select("destination").value,
			}),
		...(supports &&
			workflow &&
			workflow !== "none" &&
			input("approveWorkflows").checked && { approveWorkflows: true }),
		...(edit && {
			identity: {
				email: input("authorEmail").value.trim(),
				name: input("authorName").value.trim(),
			},
		}),
	} satisfies SetupChoices;
}

function freeze(message: string) {
	clearTimeout(timer);
	generation++;
	writing = false;
	settings.disabled = true;
	apply.hidden = true;
	button("keep").hidden = true;
	button("dashboard").hidden = true;
	button("resume").hidden = true;
	button("reload").hidden = false;
	status.textContent = message;
	byId("outcome").textContent =
		"Review the current settings before continuing.";
}
function compareSettings({ savedChoices, choices }: SetupView) {
	const changes = byId("changes");
	changes.replaceChildren();
	if (savedChoices) {
		const fields = [
			["tracker", "Team tracker"],
			["review", "Review policy"],
			["workflows", "GitHub workflows"],
			["githubRepo", "GitHub repository"],
			["githubProject", "GitHub Project"],
			["jiraSite", "Jira site"],
			["jiraProject", "Jira project"],
			["startup", "Automatic startup"],
			["sync", "Sync on this machine"],
			["destination", "Sync destination"],
		] as const;
		for (const [key, label] of fields) {
			const value = (c: SetupChoices) => {
				if (key === "tracker")
					return c.tracker === "github"
						? "GitHub"
						: c.tracker === "jira"
							? "Jira"
							: "Local";
				if (key === "review")
					return c.review === "independent" ? "Every change" : "Risk-based";
				if (key === "workflows")
					return (
						[...select("workflows").options].find(
							(o) => o.value === (c.workflows ?? ""),
						)?.text ?? "Off"
					);
				if (key === "destination" && c.sync === "off") return "Off";
				const value = c[key] || "None";
				return key === "sync" || key === "startup"
					? value[0].toUpperCase() + value.slice(1)
					: value;
			};
			const before = value(savedChoices);
			const after = value(choices);
			if (before === after) continue;
			const row = document.createElement("tr");
			const header = text("th", label);
			header.scope = "row";
			row.append(header, text("td", before), text("td", after));
			changes.append(row);
		}
	}
	const changed = changes.childElementCount > 0;
	byId("comparison").hidden = !changed;
	button("keep").hidden = !changed;
	apply.textContent = changed ? "Override and apply" : "Apply and verify";
}
function show(v: SetupView, reset: boolean) {
	if (v.stale || (!reset && view?.baseRevision !== v.baseRevision)) {
		freeze(
			"Project settings changed while this preview was open. Reload to review the changes.",
		);
		return;
	}
	if (JSON.stringify(view?.verification) !== JSON.stringify(v.verification))
		showVerification(v);
	const checksChanged =
		JSON.stringify(view?.checks) !== JSON.stringify(v.checks);
	view = v;
	const saved =
		v.configured &&
		!v.error &&
		(v.ready ||
			v.applied ||
			v.checks.some((check) => check.id === "local-tasks"));
	settings.hidden = false;
	settings.disabled = false;
	button("keep").disabled = false;
	button("reload").hidden = true;
	byId("project").textContent = v.root;
	byId("team").hidden = !v.configured;
	compareSettings(v);
	if (reset) populate(v);
	if (
		v.choices.tracker === "github" &&
		v.choices.githubProject &&
		!input("githubProject").value
	)
		input("githubProject").value = v.choices.githubProject;
	if (v.choices.tracker === "github" && !input("githubRepo").value)
		input("githubRepo").placeholder =
			v.destinations.find((d) => d.key.startsWith("github:"))?.key.slice(7) ??
			"owner/repository";
	byId("projects").replaceChildren(
		...v.projects.map((p) => new Option(p.title, p.url)),
	);
	const destination = select("destination");
	const selected = v.choices.destination;
	destination.replaceChildren(
		new Option("Choose a destination", ""),
		...v.destinations
			.filter(
				(d) =>
					!v.choices.syncProvider ||
					d.key.startsWith(`${v.choices.syncProvider}:`),
			)
			.map((d) => new Option(d.label, d.key)),
	);
	destination.value = selected ?? "";
	const c = fields();
	byId("advanced-label").textContent =
		`${c.review === "independent" ? "Review every change" : "Risk-based review"} · automatic startup ${c.startup}`;
	const startupPending = v.checks.some(
		(check) => check.id === "startup" && check.status !== "ready",
	);
	const required = v.checks.filter(
		(check) => check.required || check.id === "startup",
	);
	const optional = v.checks.filter(
		(check) => !check.required && check.id !== "startup",
	);
	const pending = required.filter((check) => check.status !== "ready");
	if (checksChanged) {
		const ready = required.filter((check) => check.status === "ready");
		byId("checks").replaceChildren(
			...[...pending, ...ready].map((check) => checkRow(check)),
		);
	}
	byId("optional").hidden = !optional.length;
	if (checksChanged)
		byId("extras").replaceChildren(...optional.map((check) => checkRow(check)));
	const retryClaims =
		saved &&
		v.checks.some((check) => check.id === "claim-storage") &&
		v.checks.some(
			(check) => check.id === "clone-approval" && check.status === "ready",
		);
	byId("approval-label").textContent = retryClaims
		? "Check claim storage and migrate released claims"
		: "Allow the selected GitHub workflows to write for this clone";
	byId("approval").hidden =
		!v.checkout ||
		(!retryClaims &&
			!c.approveWorkflows &&
			!pending.some((check) => check.id === "clone-approval"));
	byId("files").textContent = v.files.length
		? `Shared files · ${v.files.join(", ")}`
		: "No shared file changes.";
	byId("private").textContent =
		"This machine · sync " +
		c.sync +
		(c.destination ? ` to ${c.destination}` : "") +
		(c.identity ? " · set the repository commit author" : "") +
		(c.approveWorkflows && !retryClaims
			? ` · approve ${c.workflows} for this clone`
			: "");
	status.textContent =
		v.error ??
		(saved
			? v.ready
				? startupPending
					? "Project ready. Open a new trusted chat to verify automatic startup."
					: "Setup verified."
				: "Settings saved. Finish the remaining checks below."
			: "Review the choices below. Nothing changes until you apply.");
	apply.hidden = saved && !(retryClaims && c.approveWorkflows);
	if (retryClaims && c.approveWorkflows)
		apply.textContent = "Apply claim storage check";
	apply.disabled =
		!v.revision ||
		(!localToken && !token) ||
		(!!c.identity &&
			(!c.identity.name ||
				!c.identity.email ||
				!input("authorEmail").validity.valid));
	button("dashboard").hidden = !saved || !!localToken || !v.ready;
	button("resume").hidden = !saved || v.ready;
	byId("outcome").textContent = saved
		? v.ready
			? c.tracker === "jira" && !c.jiraProject
				? "Local tasks are ready. Reopen setup to link a Jira project later."
				: "Continue your task or run $umpire dashboard in your project chat."
			: "Finish the checks above. Use Check again after a fix, or resume setup from your project chat."
		: pending.length
			? `${pending.length === 1 ? "One check needs attention." : `${pending.length} checks need attention.`} Saving settings alone does not grant access.`
			: "Verify the selected workflow in this project.";
	if (v.error)
		byId("outcome").textContent = `Resolve before applying — ${v.error}`;
	status.classList.toggle("pending", Boolean(v.error));
	clearTimeout(timer);
	byId("watch").hidden = !pending.some((check) => check.id !== "startup");
	if (!byId("watch").hidden)
		timer = window.setTimeout(() => {
			if (!document.hidden) void request("poll");
		}, 7000);
}
function receive(value: unknown, meta: unknown, reset: boolean) {
	const next = setupView.parse(value);
	if (view && next.root !== view.root) throw new Error();
	token = typeof meta === "string" ? meta : undefined;
	show(next, reset);
}
async function request(
	mode: "preview" | "reload" | "apply" | "poll" = "preview",
) {
	if (writing) return;
	clearTimeout(timer);
	const id = ++generation;
	writing = mode === "apply";
	settings.disabled = writing || mode === "reload";
	button("keep").disabled = settings.disabled;
	apply.disabled = true;
	const payload: SetupInput =
		mode === "reload"
			? {}
			: writing
				? { ...preview, apply: view?.revision }
				: { choices: fields() };
	if (mode !== "poll")
		status.textContent = writing
			? "Applying and verifying…"
			: "Checking this project…";
	try {
		if (localToken) {
			const response = await fetch("/setup", {
				body: JSON.stringify(payload),
				credentials: "omit",
				headers: {
					"Content-Type": "application/json",
					"X-Umpire-Setup": localToken,
				},
				method: "POST",
				redirect: "error",
			});
			if (!response.ok) throw new Error();
			const value = await response.json();
			if (id === generation) {
				preview = writing ? {} : payload;
				receive(value, undefined, mode === "apply" || mode === "reload");
			}
		} else {
			const result = await app.callServerTool({
				arguments: {
					input: payload,
					projectRoot: view?.component ?? view?.root,
					...(writing && { setupToken: token }),
				},
				name: writing ? "umpire_apply_setup" : "umpire_setup",
			});
			if (id !== generation) return;
			if (result.isError) throw new Error();
			if (
				!result._meta?.setupToken &&
				setupView.parse(result.structuredContent).revision
			) {
				freeze(
					"This host did not pass the confirmation token. Ask Umpire to open setup in your local browser.",
				);
				return;
			}
			preview = writing ? {} : payload;
			receive(
				result.structuredContent,
				result._meta?.setupToken,
				mode === "apply" || mode === "reload",
			);
		}
	} catch {
		if (id === generation)
			freeze(
				"Could not verify the current setup. Reload to check what was saved. If the connection expired, reopen setup in the project chat.",
			);
	} finally {
		if (id === generation) writing = false;
	}
}
settings.oninput = (event) => {
	if (writing) return;
	generation++;
	clearTimeout(timer);

	token = undefined;
	apply.hidden = false;
	apply.disabled = true;
	button("dashboard").hidden = true;
	button("resume").hidden = true;
	const target = event.target as HTMLInputElement;
	if (target.id === "githubProject") projectEdited = true;
	if (target.id === "jiraChoice" && target.value) {
		input("jiraSite").value =
			view?.checks.find((check) => check.id === "jira-auth")?.detail ?? "";
		input("jiraProject").value = target.value;
		select("destination").value = "";
	}
	if (target.name === "tracker" || target.id === "provider") {
		select("destination").value = "";
		select("sync").value = "off";
	}
	if (target.name === "tracker") {
		select("workflows").value = "none";
		select("provider").value = "";
	}
	if (target.id !== "approveWorkflows")
		input("approveWorkflows").checked = false;
	if (
		["githubRepo", "githubProject", "jiraSite", "jiraProject", "sync"].includes(
			target.id,
		)
	)
		select("destination").value = "";
	fields();
	status.textContent = "Updating preview…";
	timer = window.setTimeout(() => void request(), 350);
};
button("refresh").onclick = () => void request();
button("guide").onclick = () =>
	void ask(
		"Help me set up verification for the selected project. Review its contributor setup, native checks and recipes, browser testing, Lean and TLA+ tools. Explain which tools are needed and show installation steps. Ask before installing or running project code, then recheck readiness and report actual check results separately.",
	);
button("reload").onclick = () => void request("reload");
button("keep").onclick = () => void request("reload");
apply.onclick = () => void request("apply");
button("resume").onclick = () =>
	void ask(
		"Resume Umpire setup for this project. Check the saved settings and help me finish the outstanding checks without reapplying unchanged settings.",
	);
button("dashboard").onclick = () =>
	void ask("Open the Umpire dashboard for this project.");
document.addEventListener("visibilitychange", () => {
	if (!document.hidden && view && button("reload").hidden) void request();
});
if (localToken) {
	document.body.classList.add("standalone");
	void request("reload");
} else if (window.parent !== window) {
	const theme = () => {
		const value = app.getHostContext()?.theme;
		if (value) document.documentElement.dataset.theme = value;
	};
	app.ontoolresult = (result) => {
		if (view || writing) return;
		try {
			receive(result.structuredContent, undefined, true);
			if (view && button("reload").hidden) void request();
		} catch {
			freeze("Open setup again from your project chat.");
		}
	};
	app.addEventListener("hostcontextchanged", theme);
	app.addEventListener("toolcancelled", () =>
		freeze(
			"Setup was interrupted. Check the current settings before continuing.",
		),
	);
	window.addEventListener(
		"pagehide",
		() => {
			clearTimeout(timer);
			void app.close();
		},
		{ once: true },
	);
	void app
		.connect()
		.then(theme, () => freeze("Reconnect Umpire in your project chat."));
} else
	status.textContent =
		"Open setup in your project chat or use the local setup address.";
