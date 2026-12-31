// biome-ignore-all assist/source/useSortedKeys: The checked-in TLA+ module uses the state, guard, and effect key order.
// One prepared project-update receipt for run A. B may acquire the lease after expiry.
// Each row is an atomic step. Guards name the state it needs and effects replace named fields.
// Expire is the end of the bounded dispatch window. Takeover may occur later.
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
		"RecordRunning",
		{ owner: "A", receipt: "prepared", preflight: true },
		{ receipt: "running" },
	],
	[
		"Dispatch",
		{ owner: "A", receipt: "running", preflight: true, dispatches: 0 },
		{ preflight: false, dispatches: 1, pending: true },
	],
	[
		"RejectExpired",
		{ owner: ["expired", "B"], receipt: "running", dispatches: 0 },
		{ receipt: "failed" },
	],
	[
		"CrashBeforeSend",
		{ receipt: "running", dispatches: 0 },
		{ receipt: "uncertain", preflight: false },
	],
	[
		"LoseResponse",
		{ receipt: "running", dispatches: 1 },
		{ receipt: "uncertain" },
	],
	["ApplyRemote", { pending: true }, { pending: false, applied: true }],
	[
		"ObserveEffect",
		{ applied: true, receipt: "running", dispatches: 1 },
		{ matched: true, receipt: "succeeded" },
	],
	[
		"RecoverEffect",
		{ applied: true, receipt: "uncertain" },
		{ matched: true, receipt: "succeeded" },
	],
	["Expire", { owner: "A" }, { owner: "expired", preflight: false }],
	["Takeover", { owner: "expired" }, { owner: "B" }],
	// B has its own receipt. It can see the original remote value while A's write is in flight.
	[
		"SuccessorDispatch",
		{ owner: "B", applied: false, successorSent: false },
		{ successorSent: true },
	],
	// B may produce the expected field value after A's crash. Readback proves the outcome only.
	[
		"ApplySuccessor",
		{ successorSent: true, applied: false },
		{ applied: true },
	],
];
// Broken variant: retry the same receipt after the response was lost.
export const replay = [
	"Redispatch",
	{ owner: "A", receipt: "uncertain", dispatches: 1 },
	{ receipt: "running", dispatches: 2, pending: true },
];
