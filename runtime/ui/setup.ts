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
function checkRow(check: SetupCheck) {
	const row = text("div", "");
	row.className = "check";
	const title = text("div", "");
	title.className = "row";
	const badge = text(
		"strong",
		{
			blocked: "Waiting",
			"needs-attention": "Needs attention",
			ready: "Ready",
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
	if (action && /^[a-z0-9-]+$/.test(check.id)) {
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

function populate(v: SetupView) {
	const c = v.choices;
	for (const radio of radios) {
		radio.checked = radio.value === (c.tracker ?? "local");
		radio.disabled = v.configured;
	}
	select("review").value = c.review ?? "risk-based";
	select("review").disabled = v.configured;
	select("workflows").value = c.workflows ?? "none";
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
	const jira = tracker === "jira";
	const workflows = select("workflows");
	const supports = !!view?.checkout && !jira;
	byId("workflow-field").hidden = !supports;
	for (const option of workflows.options)
		option.hidden = !github && ["intake", "both"].includes(option.value);
	byId("github").hidden = !github;
	byId("jira").hidden = !jira;
	if (jira) jiraSuggestions();
	byId("personal").hidden =
		tracker === "local" &&
		!view?.destinations.length &&
		select("sync").value === "off";
	byId("description").textContent =
		tracker === "local"
			? "Keep tasks here. No provider account is needed for local planning."
			: github
				? "Connect a repository. Select intake or delivery to work with a GitHub Project."
				: input("jiraProject").value
					? "Sign in through Atlassian to verify your Jira Cloud site and project."
					: "To choose a project later, leave both fields blank and keep sync Off. Sign in through Atlassian to link a project.";
	const sync = select("sync").value as SetupChoices["sync"];
	byId("target").hidden = sync === "off";
	const workflow = supports
		? (workflows.value as SetupChoices["workflows"])
		: "none";
	const author = !!view?.checkout;
	byId("author").hidden = !author;
	const edit = author && input("editIdentity").checked;
	byId("identity").hidden = !edit;
	return {
		review: select("review").value as SetupChoices["review"],
		startup: input("startup").checked ? "on" : "off",
		sync,
		tracker,
		workflows: workflow,
		...(github && {
			githubProject: input("githubProject").value.trim(),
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
		...(workflow !== "none" &&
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
	button("dashboard").hidden = true;
	button("resume").hidden = true;
	button("reload").hidden = false;
	status.textContent = message;
	byId("outcome").textContent =
		"Review the current settings before continuing.";
}
function show(v: SetupView, reset: boolean) {
	if (v.stale || (!reset && view?.baseRevision !== v.baseRevision)) {
		freeze(
			"Project settings changed while this preview was open. Reload to review the changes.",
		);
		return;
	}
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
	button("reload").hidden = true;
	byId("project").textContent = v.root;
	byId("team").hidden = !v.configured;
	if (reset) populate(v);
	if (v.choices.tracker === "github" && !input("githubRepo").value)
		input("githubRepo").placeholder =
			v.destinations.find((d) => d.key.startsWith("github:"))?.key.slice(7) ??
			"owner/repository";
	byId("projects").replaceChildren(
		...v.projects.map((p) => new Option(p.title, p.url)),
	);
	const destination = select("destination");
	const selected = reset
		? v.choices.destination
		: destination.value || v.choices.destination;
	destination.replaceChildren(
		new Option("Choose a destination", ""),
		...v.destinations.map((d) => new Option(d.label, d.key)),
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
		byId("checks").replaceChildren(...[...pending, ...ready].map(checkRow));
	}
	byId("optional").hidden = !optional.length;
	if (checksChanged) byId("extras").replaceChildren(...optional.map(checkRow));
	byId("approval").hidden =
		!c.approveWorkflows &&
		!pending.some((check) => check.id === "clone-approval");
	byId("files").textContent = v.files.length
		? `Shared files · ${v.files.join(", ")}`
		: "No shared file changes.";
	byId("private").textContent =
		"This machine · sync " +
		c.sync +
		(c.destination ? ` to ${c.destination}` : "") +
		(c.identity ? " · set the repository commit author" : "") +
		(c.approveWorkflows ? ` · approve ${c.workflows} for this clone` : "");
	status.textContent =
		v.error ??
		(saved
			? v.ready
				? startupPending
					? "Project ready. Open a new trusted chat to verify automatic startup."
					: "Setup verified."
				: "Settings saved. Finish the remaining checks below."
			: "Review the choices below. Nothing changes until you apply.");
	apply.hidden = saved;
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
					projectRoot: view?.root,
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
	if (target.id === "jiraChoice" && target.value) {
		input("jiraSite").value =
			view?.checks.find((check) => check.id === "jira-auth")?.detail ?? "";
		input("jiraProject").value = target.value;
		select("destination").value = "";
	}
	if (target.name === "tracker") {
		select("workflows").value = "none";
		select("sync").value = "off";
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
button("reload").onclick = () => void request("reload");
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
