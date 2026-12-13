import { App } from "@modelcontextprotocol/ext-apps";
import { sameRevision } from "@umpire/contracts/contracts";
import {
	type InspectorSnapshot,
	inspectorSchema,
} from "@umpire/contracts/inspector-model";
import { metadataList } from "./widget-metadata.ts";

function element<T extends HTMLElement>(id: string): T {
	const node = document.getElementById(id);
	if (!node) throw new Error("Inspector template is incomplete");
	return node as T;
}
const app = new App(
	{ name: "Umpire inspector", version: "0.1.0" },
	{},
	{ autoResize: true, strict: true },
);
const root = element("inspector");
const refresh = element<HTMLButtonElement>("refresh");
const connection = element("connection");
let snapshot: InspectorSnapshot | undefined;
let requestedRun: string | undefined;
let connected = false;
let refreshing = false;
let disposed = false;
let epoch = 0;
let staleTimer: ReturnType<typeof setTimeout> | undefined;

function status(
	message: string,
	state: "ready" | "error" | "stale" | "connecting",
) {
	connection.textContent = message;
	connection.dataset.state = state;
}
function settleRefresh() {
	refreshing = false;
	refresh.removeAttribute("aria-disabled");
	refresh.disabled = !connected || !requestedRun;
	root.setAttribute("aria-busy", "false");
}
function node<K extends keyof HTMLElementTagNameMap>(
	tag: K,
	text?: string,
	className?: string,
) {
	const created = document.createElement(tag);
	if (text !== undefined) created.textContent = text;
	if (className) created.className = className;
	return created;
}
function link(label: string, url: string, key: string) {
	const anchor = node("a", label);
	anchor.href = url;
	anchor.target = "_blank";
	anchor.rel = "noopener noreferrer";
	anchor.dataset.focusKey = key;
	anchor.addEventListener("click", (event) => {
		if (!connected || !app.getHostCapabilities()?.openLinks) return;
		event.preventDefault();
		app
			.openLink({ url })
			.catch(() =>
				status(
					"The host could not open this link. Use its conversation link instead.",
					"error",
				),
			);
	});
	return anchor;
}
function replace(id: string, children: Node[], emptyText: string) {
	element(id).replaceChildren(
		...(children.length ? children : [node("li", emptyText, "muted")]),
	);
}
function theme() {
	const value = app.getHostContext()?.theme;
	if (value === "light" || value === "dark")
		document.documentElement.dataset.theme = value;
}
function freshness() {
	if (staleTimer) clearTimeout(staleTimer);
	if (disposed || !snapshot || document.hidden) return;
	const remaining = Date.parse(snapshot.observedAt) + 60000 - Date.now();
	if (remaining <= 0) {
		status(
			"This view is at least one minute old. Refresh it for the latest stored observations.",
			"stale",
		);
		return;
	}
	staleTimer = setTimeout(freshness, remaining + 1);
}
function render(value: InspectorSnapshot) {
	const focusKey =
		document.activeElement instanceof HTMLElement
			? document.activeElement.dataset.focusKey
			: undefined;
	snapshot = value;
	requestedRun = value.runId;
	element("view").hidden = false;
	element("empty").hidden = true;
	element("phase").textContent = value.phase;
	element("scope").textContent = value.scope;
	element("gate-title").textContent = value.gate.ready
		? "Technical gate has recorded evidence"
		: "Next gate is blocked";
	replace(
		"blockers",
		value.gate.blockers.map((v) => node("li", v)),
		"No blockers in these stored observations.",
	);
	element("gate-notice").textContent =
		"A recorded pass does not authorize an action. Recheck live scope, ownership and acceptance.";
	replace(
		"criteria",
		value.criteria.map((criterion) => {
			const row = node("li");
			const id = node("code", criterion.id);
			const detail = node("div");
			detail.append(node("p", criterion.description, "description"));
			const entries = value.evidence
				.filter(
					(e) =>
						e.criterionId === criterion.id &&
						sameRevision(e.revision, value.revision),
				)
				.sort((a, b) => Date.parse(b.observedAt) - Date.parse(a.observedAt));
			const latest = entries[0];
			const context = node(
				"p",
				criterion.authority === "human"
					? "Human-in-the-loop (HITL) acceptance"
					: "Agent-verifiable",
				"detail",
			);
			if (latest)
				context.append(
					document.createTextNode(" · "),
					link("Evidence", latest.source, `criterion-${criterion.id}`),
				);
			detail.append(context);
			if (criterion.freshness)
				detail.append(node("p", criterion.freshness, "detail"));
			if (criterion.changesURL)
				detail.append(
					link(
						"Changes since this check",
						criterion.changesURL,
						`changes-${criterion.id}`,
					),
				);
			const result = node(
				"span",
				criterion.status === "satisfied"
					? "Satisfied"
					: criterion.status === "optional"
						? "Optional"
						: "Needs evidence",
				"result",
			);
			result.dataset.state = criterion.status;
			row.append(id, detail, result);
			return row;
		}),
		"No criteria recorded.",
	);
	replace(
		"history",
		[...value.evidence].reverse().map((e) => {
			const row = node("li");
			const title = node(
				"p",
				`${e.criterionId} · ${e.result} · ${e.actor === "human" ? "HITL reviewer" : e.actor}`,
				"row-heading",
			);
			row.append(
				title,
				...(e.receipt
					? [
							node(
								"p",
								`Recipe ${e.receipt.recipe} · Receipt ${e.receipt.id}`,
								"detail",
							),
						]
					: []),
				node("p", e.conditions),
				node(
					"p",
					`${new Date(e.observedAt).toLocaleString()} · head ${e.revision.head.slice(0, 12)}`,
					"detail",
				),
				link("Open source", e.source, `history-${e.id}`),
			);
			return row;
		}),
		"No evidence has been recorded. Missing evidence remains pending.",
	);
	replace(
		"assignments",
		value.assignments.map((a) => {
			const row = node("li");
			const title = node("div", undefined, "row-heading");
			title.append(
				node("span", a.role, "role"),
				node("span", a.status, "result"),
			);
			row.append(title, node("p", a.question));
			if (a.decision) {
				const decision = a.decision;
				row.append(
					node(
						"p",
						[
							decision.id,
							decision.criterionId,
							decision.required
								? `Required before ${decision.before}`
								: "Optional",
							decision.interaction,
						]
							.filter(Boolean)
							.join(" · "),
						"detail",
					),
				);
			}
			if (a.review)
				row.append(
					node(
						"p",
						`${a.review.reviewer} reviewed this change: ${a.review.verdict}`,
						"detail",
					),
				);
			if (a.summary) row.append(node("p", a.summary, "detail"));
			for (const gap of a.gaps) row.append(node("p", gap, "detail"));
			return row;
		}),
		"No assignments recorded. The lead can prepare a bounded assignment in chat.",
	);
	element("run-context").replaceChildren(
		metadataList([
			[
				"Repository",
				link(value.repo, `https://github.com/${value.repo}`, "repository"),
			],
			[
				"Project",
				value.projectURL
					? link("Open project", value.projectURL, "project")
					: "Repository-only delivery",
			],
			[
				"Parent merge",
				value.parentMerge === "human"
					? "HITL merge to main"
					: "Explicit protected authority recorded",
			],
			["Run", node("code", value.runId)],
		]),
	);
	element("source-revision").replaceChildren(
		metadataList([
			["Head", node("code", value.revision.head)],
			["Base", node("code", value.revision.base)],
			["Criteria fingerprint", node("code", value.revision.criteriaHash)],
		]),
	);
	replace(
		"ownership",
		value.ownership.map((claim) => {
			const row = node("li");
			const expired = Date.parse(claim.expiresAt) <= Date.now();
			row.append(
				node("code", claim.resource),
				node(
					"p",
					claim.state +
						(expired
							? " · expired"
							: ` · expires ${new Date(claim.expiresAt).toLocaleTimeString()}`),
					"detail",
				),
			);
			return row;
		}),
		"No ownership observations recorded.",
	);
	replace(
		"dependencies",
		value.dependencies.map((dependency, index) => {
			const row = node("li");
			row.append(
				link(
					`Prerequisite ${index + 1}`,
					dependency.issue,
					`dependency-${index}`,
				),
				node(
					"p",
					dependency.accepted
						? "Accepted evidence recorded"
						: "Acceptance pending",
					"detail",
				),
			);
			return row;
		}),
		"No prerequisites recorded.",
	);
	replace(
		"operations",
		value.operations.map((operation) => {
			const row = node("li");
			row.append(
				node("span", `${operation.kind} · ${operation.status}`),
				node(
					"p",
					`${operation.attempts} dispatched attempt${operation.attempts === 1 ? "" : "s"}`,
					"detail",
				),
			);
			return row;
		}),
		"No operation receipts recorded.",
	);
	const delivery = element("delivery");
	delivery.replaceChildren();
	if (value.mainDelivery)
		delivery.append(
			link(
				`Delivery to ${value.mainDelivery.targetBranch ?? "main"}`,
				value.mainDelivery.parentURL,
				"delivery",
			),
			document.createTextNode(
				` · ${value.mainDelivery.mergeCommit.slice(0, 12)}`,
			),
		);
	else delivery.textContent = "Integration branch delivery is pending.";
	element("observed").textContent =
		`Stored view read ${new Date(value.observedAt).toLocaleString()} · generation ${value.generation}`;
	element("notice").textContent = value.notice;
	root.setAttribute("aria-busy", "false");
	refresh.disabled = !connected;
	status(
		"The inspector shows the stored run. A refresh reads the journal only.",
		"ready",
	);
	if (focusKey)
		document
			.querySelector<HTMLElement>(`[data-focus-key="${CSS.escape(focusKey)}"]`)
			?.focus();
	freshness();
}
function receive(result: { structuredContent?: unknown; isError?: boolean }) {
	if (disposed) return;
	const content = result.structuredContent;
	const parsed = inspectorSchema.safeParse(
		content && typeof content === "object" && "data" in content
			? content.data
			: null,
	);
	if (!parsed.success || result.isError) {
		settleRefresh();
		status(
			"The inspector could not read the run. Your previous observations are still visible. Retry from the selected run.",
			"error",
		);
		return;
	}
	if (requestedRun && parsed.data.runId !== requestedRun) return;
	render(parsed.data);
}
refresh.addEventListener("click", async () => {
	if (!connected || !requestedRun || disposed || refreshing) return;
	const current = ++epoch;
	refreshing = true;
	refresh.setAttribute("aria-disabled", "true");
	root.setAttribute("aria-busy", "true");
	status("Reading the selected stored run…", "connecting");
	try {
		const result = await app.callServerTool({
			arguments: { runId: requestedRun },
			name: "umpire_inspect",
		});
		if (current === epoch) receive(result);
	} catch {
		if (current === epoch && !disposed)
			status(
				"The refresh failed. Your previous observations are still visible. Select Refresh view to try again.",
				"error",
			);
	} finally {
		if (current === epoch && !disposed) {
			settleRefresh();
		}
	}
});
app.ontoolresult = receive;
app.addEventListener("toolinput", (input) => {
	const id = input.arguments?.runId;
	if (typeof id === "string") {
		requestedRun = id;
		epoch++;
		settleRefresh();
	}
});
app.addEventListener("hostcontextchanged", theme);
app.addEventListener("toolcancelled", () => {
	epoch++;
	settleRefresh();
	status(
		"The update was cancelled. Previous observations remain visible.",
		"error",
	);
});
document.addEventListener("visibilitychange", freshness);
window.addEventListener(
	"pagehide",
	() => {
		disposed = true;
		epoch++;
		if (staleTimer) clearTimeout(staleTimer);
		void app.close();
	},
	{ once: true },
);
async function connect() {
	if (window.parent === window) {
		root.setAttribute("aria-busy", "false");
		status(
			"No MCP Apps host is connected. Open this inspector through Umpire in a compatible client.",
			"error",
		);
		element("empty").hidden = false;
		return;
	}
	let timeout: ReturnType<typeof setTimeout> | undefined;
	try {
		await Promise.race([
			app.connect(),
			new Promise<never>((_, reject) => {
				timeout = setTimeout(
					() => reject(new Error("Host connection timeout")),
					10000,
				);
			}),
		]);
		if (disposed) return;
		connected = true;
		theme();
		refresh.disabled = !requestedRun;
		if (!snapshot) {
			root.setAttribute("aria-busy", "false");
			element("empty").hidden = false;
			status("Connected. Waiting for the selected run.", "ready");
		}
	} catch {
		connected = false;
		settleRefresh();
		root.setAttribute("aria-busy", "false");
		element("empty").hidden = !snapshot;
		status(
			"Host connection failed. Reopen the inspector from the selected Umpire run.",
			"error",
		);
		await app.close().catch(() => {});
	} finally {
		if (timeout) clearTimeout(timeout);
	}
}
void connect();
