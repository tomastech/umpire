export type AssetKind =
	| "screenshot"
	| "attempt"
	| "finding"
	| "regression"
	| "session"
	| "evidence";

export type LibraryAsset = {
	id: string;
	kind: AssetKind;
	name: string;
	bytes: number;
	recordedAt: string;
};

export type LibraryResult = {
	id: number;
	fixBuild?: string;
	replay?: boolean;
	scope: "background" | "suite";
	build: string;
	outcome: "passed" | "failed" | "blocked";
	message: string;
	recordedAt: string;
};

export type LibraryEntry = {
	task: string;
	title: string;
	guideId: string;
	fixture: string;
	head: string;
	prerelease: boolean;
	latest: boolean;
	recordedAt: string;
	assets: LibraryAsset[];
	result?: LibraryResult;
};
