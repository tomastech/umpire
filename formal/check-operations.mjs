import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { initial, replay, rules } from "./operation-model.mjs";

const matches = (s, guards) =>
	Object.entries(guards).every(([k, v]) =>
		Array.isArray(v) ? v.includes(s[k]) : s[k] === v,
	);
function explore(actions) {
	const queue = [{ state: initial, trace: [] }];
	const seen = new Set([JSON.stringify(initial)]);
	let replayTrace,
		lateEffect,
		crossRunTrace,
		staleTrace,
		refusedTrace,
		externalTrace;
	for (let i = 0; i < queue.length; i++) {
		const { state, trace } = queue[i];
		assert.ok(
			state.receipt !== "succeeded" || (state.matched && state.applied),
		);
		assert.ok(!state.preflight || state.owner === "A");
		if (state.receipt === "failed") {
			assert.equal(state.dispatches, 0);
			refusedTrace ??= trace;
		}
		if (state.receipt === "succeeded" && !state.dispatches)
			externalTrace ??= trace;
		if (state.successorSent && state.dispatches > 0) crossRunTrace ??= trace;
		if (state.dispatches > 1) replayTrace ??= trace;
		for (const [action, guards, effects] of actions) {
			if (!matches(state, guards)) continue;
			const next = { ...state, ...effects };
			const path = [...trace, action];
			if (
				state.dispatches === 0 &&
				next.dispatches > 0 &&
				(state.owner !== "A" || !state.preflight)
			)
				staleTrace ??= path;
			if (action === "ApplyRemote" && state.owner === "B") lateEffect ??= path;
			const key = JSON.stringify(next);
			if (!seen.has(key)) {
				seen.add(key);
				queue.push({ state: next, trace: path });
			}
		}
	}
	return {
		crossRunTrace,
		externalTrace,
		lateEffect,
		refusedTrace,
		replayTrace,
		staleTrace,
		states: seen.size,
	};
}

// Emit the same guards and effects for the standard TLA+ checker.
function literal(v) {
	if (typeof v === "boolean") return v ? "TRUE" : "FALSE";
	return JSON.stringify(v);
}
const vars = Object.keys(initial);
function action([name, guards, effects]) {
	const terms = Object.entries(guards).map(([k, v]) =>
		Array.isArray(v)
			? `${k} \\in {${v.map(literal).join(", ")}}`
			: `${k} = ${literal(v)}`,
	);
	if (name === replay[0]) terms.unshift("AllowReplay");
	terms.push(
		...Object.entries(effects).map(([k, v]) => `${k}' = ${literal(v)}`),
	);
	const unchanged = vars.filter((k) => !(k in effects));
	if (unchanged.length) terms.push(`UNCHANGED <<${unchanged.join(", ")}>>`);
	return `${name} ==\n  /\\ ${terms.join("\n  /\\ ")}`;
}
const spec = [
	"---- MODULE OperationRecovery ----",
	"EXTENDS Naturals",
	"CONSTANT AllowReplay",
	`VARIABLES ${vars.join(", ")}`,
	`vars == <<${vars.join(", ")}>>`,
	`Init == ${Object.entries(initial)
		.map(([k, v]) => `${k} = ${literal(v)}`)
		.join(" /\\ ")}`,
	...[...rules, replay].map(action),
	`Next == ${[...rules, replay].map(([name]) => name).join(" \\/ ")}`,
	"Spec == Init /\\ [][Next]_vars",
	"AtMostOnce == dispatches <= 1",
	'Confirmed == receipt = "succeeded" => (matched /\\ applied)',
	'FreshPreflight == preflight => owner = "A"',
	'NoSendFailure == receipt = "failed" => dispatches = 0',
	'FirstDispatchAuthorized == [][(dispatches = 0 /\\ dispatches\' > 0) => (owner = "A" /\\ preflight)]_vars',
	"====",
	"",
].join("\n\n");
const file = new URL("./OperationRecovery.tla", import.meta.url);
if (process.argv.includes("--generate")) writeFileSync(file, spec);
assert.equal(
	readFileSync(file, "utf8"),
	spec,
	"Regenerate the TLA+ file with --generate",
);
const normal = explore(rules);
const broken = explore([...rules, replay]);
// Negative control for trusting a running receipt after the dispatch window closes.
const unguarded = explore(
	rules.map(([name, guards, effects]) => {
		if (name !== "Dispatch") return [name, guards, effects];
		const { owner: _owner, preflight: _preflight, ...rest } = guards;
		return [name, rest, effects];
	}),
);
assert.equal(normal.replayTrace, undefined);
assert.equal(normal.staleTrace, undefined);
assert.ok(
	normal.refusedTrace,
	"Expiry during the journal write must permit a no-send refusal",
);
assert.ok(
	normal.externalTrace?.includes("CrashBeforeSend") &&
		normal.externalTrace.includes("ApplySuccessor"),
	"Recovery can observe a matching external effect without a local send",
);
assert.ok(
	unguarded.staleTrace?.includes("Expire"),
	"Removing the dispatch guard must admit a stale send",
);
assert.ok(
	normal.crossRunTrace,
	"Independent receipts need remote idempotency for a cross-run guarantee",
);
assert.ok(
	normal.lateEffect,
	"Expected a pending external effect to survive takeover",
);
assert.ok(broken.replayTrace, "Removed replay guard should admit a duplicate");
console.log(
	JSON.stringify(
		{
			broken,
			normal,
			staleControl: unguarded.staleTrace,
			umpireFormalTool: `Node ${process.versions.node}`,
		},
		null,
		2,
	),
);
