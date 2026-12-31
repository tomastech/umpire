const runtime = (names) =>
	names.split(" ").map((name) => `runtime/tests/${name}.test.ts`);
const node = (names) =>
	names.split(" ").map((name) => `tests/${name}.test.mjs`);
const python = (names) =>
	names.split(" ").map((name) => `tests/test_${name}.py`);
const browser = (names) =>
	names.split(" ").map((name) => `tests/e2e/${name}.spec.ts`);

const suites = {
	appearance: browser("native-dashboard-appearance"),
	assistance: [...runtime("readiness"), ...node("assistance workflow")],
	auth: runtime("verify-auth"),
	benchmarks: [
		...node("snapshot-port"),
		...node(
			"benchmark-quality benchmark-release benchmark-report compare-routes hotfix-budget",
		),
		...python(
			"benchmark_agents benchmark_budgets benchmark_handoff benchmark_readme benchmark_replays",
		),
		...python(
			"eval_export pilot_report rollout_evidence skill_evals time_codeql",
		),
	],
	claims: [
		...python("claim gh_snapshot project_update_plan worktree_cleanup"),
		...node("claim-port snapshot-port proof-port minimal-runtime"),
	],
	core: runtime(
		"claim-compat core daily-workflows delivery-readiness dispatch-lease inspector inspector-redaction plugin renewal-recovery scoped-server upgrade",
	),
	dashboard: [
		...runtime("calendar dashboard dashboard-proxy user-actions"),
		"runtime/tests/dashboard-preview.test.mjs",
		...browser("dashboard standalone"),
	],
	delivery: [
		...runtime("pr-verification pull-request-action"),
		...node(
			"flow-cli flow-project integration-plan pr-flow pr-flow-integration project-checks",
		),
		...node("github_actions_report github_actions_step"),
		...python("delivery_proof merge_queue"),
		...node("proof-port"),
	],
	distribution: [
		"runtime/tests/directories.test.js",
		...node(
			"bootstrap-bun browser_helpers distribution marketplace minimal-runtime portable-hosts",
		),
		...python("plugin_apply plugin_smoke"),
	],
	guide: [
		...runtime(
			"web-guide web-guide-findings web-guide-input web-guide-live web-guide-recheck",
		),
		...runtime(
			"web-guide-regression web-guide-reviewers web-guide-session web-guide-source",
		),
		...node("playwright_recipe web-guide-live-recorder web-guide-record"),
		...browser("web-guide web-guide-replay"),
	],
	library: [
		...runtime("verification-library"),
		...browser("verification-library"),
	],
	lifecycle: ["runtime/tests/reference-links.test.js", ...browser("lifecycle")],
	publication: runtime("publication publication-git"),
	pullRequest: browser("pull-request"),
	release: node("project-release release release-flow release-progress"),
	sandbox: browser("sandbox"),
	selection: node("affected-checks verification-scope"),
	setup: [
		...runtime(
			"guided-setup onboarding project-profile setup-http setup-transport",
		),
		...node("project_starter"),
	],
	setupUI: browser("setup"),
	sync: [
		...runtime("paired peer-review replica sync-host webrtc webrtc-forward"),
		...browser("peer-review sync-review"),
	],
	tracking: runtime(
		"jira-description sync-policy task-discovery tracking tracking-github-project tracking-invariants",
	),
	verification: [
		...runtime(
			"check-comparison check-decisions fast-path formal-results native-checks",
		),
		...runtime(
			"verification verification-plan verification-tools verify-local",
		),
	],
};

const sources = new Map();
function register(folder, files, domains) {
	for (const file of files.split(" "))
		sources.set(`${folder}/${file}`, domains.split(" "));
}

register(
	"scripts",
	"claim.py gh_snapshot.py claim.mjs claim-store.mjs gh_snapshot.mjs snapshot-common.mjs json.mjs",
	"claims core delivery publication release tracking",
);
register(
	"scripts",
	"migrate_claims.py migrate_claims.mjs",
	"claims setup core delivery",
);
register(
	"scripts",
	"worktree_cleanup.py project_update_plan.py worktree_cleanup.mjs project_update_plan.mjs",
	"claims delivery",
);
register(
	"scripts",
	"delivery_proof.py merge_queue.py delivery_proof.mjs merge_queue.mjs pr-flow.mjs templates/pr.json templates/version-pr.json",
	"delivery claims publication",
);
register(
	"scripts",
	"release.mjs release-flow.mjs release-flow/compare.py release-flow/distribution.mjs templates/release.json",
	"release publication distribution benchmarks",
);
register(
	"scripts",
	"marketplace.mjs check-plugin-candidate.py verify-directories.mjs",
	"distribution",
);
register(
	"scripts",
	"pilot_report.py rollout_evidence.py pilot_report.mjs rollout_evidence.mjs compare-routes.mjs hotfix-budget.mjs",
	"benchmarks",
);
register(
	"benchmarks",
	"agents.py budgets.py delivery.py eval_export.py handoff.py model.mjs readme.py release.py replays.py report.mjs run.mjs runtime.py skill_evals.py workflows.mjs",
	"benchmarks",
);
register(
	"runtime/delivery",
	"flow-cli.mjs flow-project.mjs integration-plan.mjs pr-checks.mjs pr-flow.mjs project-release.mjs verification-workflow.mjs",
	"delivery release publication claims",
);
register(
	"runtime",
	"publication-cli.ts publication-git.ts",
	"publication delivery release tracking",
);
register(
	"runtime",
	"direct-publish.ts pr-verification.ts pull-request-action.ts",
	"delivery tracking publication verification pullRequest",
);
register(
	"runtime",
	"assistance.ts assistance-contract.ts readiness.ts readiness-view.ts readiness-agent.ts readiness-source.ts",
	"assistance core",
);
register(
	"runtime",
	"portable-hosts.ts host-setup.ts session-start.ts",
	"distribution setup setupUI core",
);
register(
	"runtime",
	"setup-app.ts setup-http.ts setup-checks.ts guided-setup.ts project-setup.ts project-starter.ts jira-project-setup.ts dashboard-setup.ts",
	"setup setupUI dashboard tracking verification",
);
register(
	"runtime",
	"jira-description.ts tracking-github.ts tracking-github-project.ts tracking-jira.ts tracking-sync.ts sync-policy.ts",
	"tracking claims delivery publication setup setupUI dashboard",
);
register(
	"runtime",
	"task-discovery.ts tracking-cli.ts tracking-attachments.ts tracking-review.ts",
	"tracking dashboard library verification delivery",
);
register(
	"runtime",
	"dashboard.ts dashboard-http.ts dashboard-projects.ts dashboard-proxy.ts workload-summary.ts",
	"dashboard setup setupUI library sync tracking verification",
);
register(
	"runtime",
	"verify-login.ts verify-auth.ts",
	"auth guide library sandbox",
);
register(
	"runtime",
	"verification-library.ts web-guide-dashboard.ts web-guide-library.ts web-guide-bug.ts",
	"library guide dashboard sync tracking",
);
register(
	"runtime",
	"web-guide.ts web-guide-action.ts web-guide-background.ts web-guide-failure.ts web-guide-feedback.ts web-guide-findings.ts web-guide-history.ts web-guide-import.ts web-guide-input.ts web-guide-live.ts web-guide-native-snapshot.ts web-guide-preview.ts web-guide-project.ts web-guide-recheck.ts web-guide-regression.ts web-guide-reviewers.ts web-guide-session.ts web-guide-source.ts web-guide-spotlight.ts web-guide-targets.ts",
	"guide auth library sandbox sync publication",
);
register(
	"runtime",
	"verify-local.ts check-decisions.ts verification-plan.ts verification-tools.ts verification-workflows.ts native-checks.ts",
	"verification core setup setupUI",
);
register("runtime", "fast-path.ts", "verification core setup setupUI guide");
register(
	"runtime/peer-sync",
	"author.ts command.ts helper.ts host.ts limits.ts paired-transport.ts paired.ts private-config.ts replica-document.ts replica-envelope.ts replica-relay.ts replica-store.ts replica-stream.ts replica.ts review.ts webrtc-discovery.ts webrtc-forward-host.ts webrtc-forward-volunteer.ts webrtc-forward-wire.ts webrtc-forward.ts webrtc-host.ts webrtc-native.ts webrtc-policy.ts webrtc.ts",
	"sync library dashboard publication",
);
register(
	"runtime/ui",
	"dashboard.ts dashboard.html dashboard.css dashboard-archive.ts dashboard-board.ts dashboard-bug.css dashboard-bug.ts dashboard-commands.ts dashboard-dates.ts dashboard-drag.ts dashboard-resize.ts dashboard-review.ts dashboard-review.css dashboard-window.ts task-description.ts task-editor.ts workload-summary.css workload-summary.html workload-summary.ts",
	"dashboard appearance library tracking pullRequest",
);
register(
	"runtime/ui",
	"dashboard-sync.ts sync-options.ts sync-review-fields.ts sync-review.css sync-review.ts",
	"sync dashboard setup setupUI publication",
);
register(
	"runtime/ui",
	"inline-card.ts action-cards.ts widget-catalog.ts workload-groups.ts workload-groups.css",
	"dashboard delivery pullRequest",
);
register("runtime", "user-actions.ts", "dashboard guide library release");
register(
	"libs/shared/contracts",
	"widgets.ts",
	"dashboard guide library release",
);
register(
	"runtime/ui",
	"setup.ts setup.html setup.css",
	"setup setupUI dashboard",
);
register(
	"runtime/ui",
	"web-guide.ts web-guide.html web-guide.css web-guide-capture.ts web-guide-history.ts web-guide-input.ts web-guide-inspect.css web-guide-inspect.ts web-guide-interactions.ts web-guide-live-recorder.ts web-guide-native.ts web-guide-people.ts web-guide-project.ts web-guide-recorder.ts web-guide-replay.ts web-guide-test.ts web-guide-track.css web-guide-track.ts",
	"guide auth library publication sandbox",
);
register(
	"runtime/ui",
	"web-guide-library.css web-guide-library.ts web-guide-replay.css",
	"guide auth library publication sandbox dashboard appearance pullRequest",
);
register(
	"apps/dashboard",
	"main.ts host.mjs",
	"dashboard appearance library sync setup setupUI",
);
register(
	"libs/domains/workload/dashboard-server",
	"index.ts",
	"dashboard library sync setup setupUI",
);
register(
	"apps/sandbox",
	"main.ts check.mjs editor.json guide.ts lake.svg profile.ts reader.json site.ts styles.css views.ts",
	"sandbox",
);
register(
	"docs/lifecycle",
	"brand.mjs diagram.css index.html umpire-map.html umpire-map.json umpire.html umpire.json",
	"lifecycle",
);
register(
	"skills/verify/assets",
	"playwright-recipe.mjs verify-record.mjs",
	"guide verification",
);
register(
	"skills/umpire/assets",
	"github-actions-artifact.mjs github-actions-report.mjs github-actions-step.mjs",
	"delivery",
);

export function testPlan(paths) {
	if (!paths.length) return;
	const domains = new Set();
	const tests = new Set();
	for (const path of paths) {
		const selected = sources.get(path);
		if (!selected) {
			const domain = Object.keys(suites).find((key) =>
				suites[key].includes(path),
			);
			if (!domain) return;
			domains.add(domain);
			tests.add(path);
			continue;
		}
		for (const domain of selected) {
			domains.add(domain);
			for (const file of suites[domain]) tests.add(file);
		}
	}
	const files = [...tests].sort();
	const specs = files.filter((path) => path.endsWith(".spec.ts"));
	return {
		chromium: specs.filter(
			(path) => !path.endsWith("/native-dashboard-appearance.spec.ts"),
		),
		domains: [...domains].sort(),
		node: files.filter(
			(path) => path.startsWith("tests/") && path.endsWith(".test.mjs"),
		),
		python: files.filter((path) => path.endsWith(".py")),
		runtime: files.filter((path) => path.startsWith("runtime/")),
		webkit: specs.filter((path) =>
			/\/(native-dashboard-appearance|sandbox)\.spec\.ts$/.test(path),
		),
	};
}

export function unitBrowsers(plan) {
	if (
		process.env.UMPIRE_WEBRTC_TEST_ARCHIVE &&
		plan.runtime.includes("runtime/tests/webrtc.test.ts")
	)
		return ["chromium", "webkit"];
	if (
		plan.runtime.some((path) =>
			/\/(verify-auth|web-guide-(input|live|regression|session)|verification-library|webrtc-forward|sync-host)\.test\.ts$/.test(
				path,
			),
		) ||
		plan.node.some((path) => path.startsWith("tests/web-guide-"))
	)
		return ["chromium"];
	return [];
}
