// biome-ignore-all assist/source/useSortedKeys: The checked-in TLA+ module uses the state, guard, and effect key order.
// One prepared project-update receipt for run A. B may acquire the lease after expiry.
// Each row is an atomic step. Guards name the state it needs and effects replace named fields.
// The guard and write in Runtime.execute are separate tasks in the real system as well.
export const initial = {
	owner: "A",
	receipt: "prepared",
	preflight: false,
	dispatches: 0,
	pending: false,
	applied: false,
	matched: false,
	successorSent: false,
};
export const rules = [
	[
		"Preflight",
		{ owner: "A", receipt: "prepared", preflight: false },
		{ preflight: true },
	],
	[
		"Dispatch",
		{ receipt: "prepared", preflight: true, dispatches: 0 },
		{ receipt: "running", preflight: false, dispatches: 1, pending: true },
	],
	["LoseResponse", { receipt: "running" }, { receipt: "uncertain" }],
	["ApplyRemote", { pending: true }, { pending: false, applied: true }],
	[
		"ObserveEffect",
		{ applied: true, receipt: ["running", "uncertain"] },
		{ matched: true, receipt: "succeeded" },
	],
	["Expire", { owner: "A" }, { owner: "expired" }],
	["Takeover", { owner: "expired" }, { owner: "B" }],
	// B has its own receipt. It can see the original remote value while A's write is in flight.
	[
		"SuccessorDispatch",
		{ owner: "B", applied: false, successorSent: false },
		{ successorSent: true },
	],
];
// Broken variant: retry the same receipt after the response was lost.
export const replay = [
	"Redispatch",
	{ owner: "A", receipt: "uncertain", dispatches: 1 },
	{ receipt: "running", dispatches: 2, pending: true },
];
