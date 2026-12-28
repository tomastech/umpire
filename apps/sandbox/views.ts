import { readFileSync } from "node:fs";

const css = readFileSync(new URL("./styles.css", import.meta.url), "utf8");

const scene = readFileSync(new URL("./lake.svg", import.meta.url), "utf8");

const mark = `<svg aria-hidden="true" viewBox="0 0 42 38" width="42" height="38">
<path fill="#de5434" d="M2 20a19 19 0 1 1 38 0z"/>
<path fill="currentColor" d="M0 22h42c-3 5-10 2-17 4-9 2-18 1-25-4Zm4 7c14 3 19-4 34-1-12 1-19 9-34 1Zm10 6q6 0 17-3-7 7-17 3Z"/></svg>`;
const icons = {
	article: "M12 6C8 3 5 4 2 4v15c4-1 7-1 10 1 3-2 6-2 10-1V4c-4-1-7 0-10 2v14",
	client: "M3 21h18M5 21V4h10v17m0-12h5v12M9 8h2m-2 4h2m-2 4h2",
	comment: "M21 11a9 8.5 0 0 1-12 8l-6 2 1.5-5A9 8.5 0 1 1 21 11Z",
	lock: "M7 10V7a5 5 0 0 1 10 0v3M5 10h14v11H5zM12 14v3",
};
function icon(name: keyof typeof icons) {
	return `<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[name]}"/></svg>`;
}

export type Role = "Reader" | "Editor";
export type Change = "preference" | "client";
export function view(
	screen: string,
	opts: {
		role?: Role;
		prod: boolean;
		comment: boolean;
		preference: boolean;
		client: boolean;
		change?: Change;
		ticket?: string;
		guest?: boolean;
	},
) {
	const { prod, role } = opts;
	const changes = {
		client: {
			action: "Edit client",
			current: opts.client ? "Paused" : "Active",
			impact: "Change the status of this fictional client.",
			name: "Juniper Studio",
			next: opts.client ? "Active" : "Paused",
		},
		preference: {
			action: "Change preference",
			current: opts.preference ? "Compact" : "Comfortable",
			impact: "Adjust the spacing in this demo account.",
			name: "Reading preference",
			next: opts.preference ? "Comfortable" : "Compact",
		},
	};
	const post = (path: string, label: string, id = "", disabled = false) =>
		`<form method="post" action="/${path}">
			${opts.ticket ? `<input type="hidden" name="ticket" value="${opts.ticket}">` : ""}
			<button ${id ? `id="${id}"` : ""} ${disabled ? "disabled" : ""}>${disabled ? icon("lock") : id === "post" || id === "comment" ? icon("comment") : ""}${label}</button>
		</form>`;
	function comment() {
		if (role === "Reader")
			return `<p class="locked">${icon("lock")}Read-only access</p>`;
		if (role === "Editor")
			return opts.comment
				? '<p role="status" class="good">Sample comment posted</p>'
				: post("comment", "Post sample comment", "post");
		return opts.guest
			? post("enter", "Sign in to comment", "comment")
			: `<a id="comment" class="btn" href="/staged">${icon("comment")}Sign in to comment</a>`;
	}
	function card(key: Change) {
		const item = changes[key];
		const details = `<button type="button" class="link disclosure" aria-controls="details" aria-expanded="false"
			onclick="const panel=document.getElementById('details');
				panel.hidden=!panel.hidden;
				this.setAttribute('aria-expanded',!panel.hidden);
				this.textContent=panel.hidden?'Show client details':'Hide client details'">Show client details</button>
			<div id="details" hidden>
				<h3>Juniper Studio details</h3>
				<dl><dt>Publication</dt><dd>Travel journal</dd><dt>Edition</dt><dd>Monthly</dd></dl>
			</div>`;
		return `<section class="card">
			<small>${icon(key === "client" ? "client" : "article")}${key === "client" ? "Client 042" : "My account"}</small>
			<h2>${item.name}</h2><p class="value ${key}" data-state="${item.current}">${item.current}</p>
			${post((prod ? "request/" : "") + key, item.action, key, role !== "Editor")}
			${key === "client" ? details : ""}
		</section>`;
	}
	function navigation() {
		if (!role) return screen === "article" ? "<strong>Guest</strong>" : "";
		if (prod)
			return '<form action="/logout" method="post"><button class="link">Sign out</button></form>';
		return screen === "admin"
			? '<a href="/article">Read article</a>'
			: '<a href="/admin">Admin dashboard</a>';
	}
	let body: string;
	if (screen === "article") {
		body = `<article>
			<div class="story">
				<small>Travel journal <span>№ 06</span></small>
				<h1>A lake before <em>the last light</em></h1>
				<p>We reached the shore just as the wind dropped. The water held the last long stripe of sunlight between the pines.</p>
				<div class="discussion">${comment()}</div>
			</div>
			<figure>${scene}</figure>
		</article>`;
	} else if (screen === "login" || screen === "staged") {
		const staged = screen === "staged";
		const next = `<button id="next" type="button"
			onclick="this.hidden=true;document.getElementById('secret').hidden=false;document.getElementById('password').focus()">Next</button>`;
		body = `<section class="panel">
			<small>Pilot account</small><h1>Sign in</h1>
			<p>Use the Fieldnotes sandbox launcher for this form. Never enter real credentials.</p>
			<form method="post" action="/session" autocomplete="off">
				<label>Email<input id="email" name="user" type="email" required></label>
				${staged ? next : ""}
				<div id="secret" ${staged ? "hidden" : ""}>
					<label>Password<input id="password" type="password" name="pass" required></label>
					<button id="submit">Sign in</button>
				</div>
			</form>
		</section>`;
	} else if (screen === "admin") {
		const access =
			role === "Reader"
				? "Read-only access. You can inspect both records."
				: prod
					? "Each change opens its own confirmation. Nothing is saved until you confirm."
					: "Try changing a preference or editing a sample client.";
		body = `<small>Client workspace</small>
			<h1>Admin dashboard</h1><p class="access">${role === "Reader" ? icon("lock") : ""}${access}</p>
			<div class="grid">${card("preference")}${card("client")}</div>`;
	} else if (screen === "operator") {
		body = `<section class="panel">
			<small>Step 1 of 2 &nbsp; / &nbsp; Demo account</small>
			<h1>Sign in to Fieldnotes</h1>
			<p>This exercise uses a fictional account. You’ll approve a simulated second factor on the next screen.</p>
			${post("operator", "Sign in as demo editor")}
		</section>`;
	} else if (screen === "challenge") {
		body = `<section class="panel">
			<small>Step 2 of 2 &nbsp; / &nbsp; Simulated MFA</small>
			<h1>Was this you?</h1>
			<p>Approve this sign-in for the demo editor. No code or phone is needed.</p>
			<div class="row">${post("mfa", "Approve simulated MFA")}<a href="/operator">Deny</a></div>
		</section>`;
	} else if (screen === "confirm" && opts.change) {
		const item = changes[opts.change];
		body = `<section class="panel">
			<small>Confirm one change</small>
			<h1>${item.name}</h1><h2 class="change">${item.current} → ${item.next}</h2>
			<p>${item.impact} You can reverse it by making another confirmed change.</p>
			<div class="row">${post("confirm", "Confirm change")}<a href="/admin">Cancel</a></div>
		</section>`;
	} else {
		body = `<section class="panel">
			<h1>Access denied</h1><p>This action needs fresh permission.</p>
			<a href="${prod ? (role ? "/admin" : "/operator") : "/article"}">Return to Fieldnotes</a>
		</section>`;
	}
	const environment = prod ? "Simulated production" : "Local pilot";
	return `<!doctype html>
	<html lang="en"><head>
		<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
		<title>Fieldnotes · ${environment}</title><style>${css}</style>
	</head><body>
		<header>
			<span class="brand">${mark}Fieldnotes</span>
			<nav>
				<span class="environment ${prod ? "prod" : ""}">${environment}</span>
				${role ? `<strong id="${role}">${role}</strong>` : ""}
				${navigation()}
			</nav>
		</header>
		<main>${screen === "article" || screen === "admin" ? body : `<div class="spread">${body}<figure aria-hidden="true">${scene}</figure></div>`}</main>
		<footer><span>Fieldnotes &nbsp; / &nbsp; Local demo</span><span>Each launch starts fresh.</span></footer>
	</body></html>`;
}
