import { hostUsage, runCLI, verifyUsage } from "@umpire/runtime/cli";
import project from "../../package.json" with { type: "json" };

const [command, option] = process.argv.slice(2);
const dashboard =
	"umpire dashboard [--project DIR | --projects | --root DIR] [--port PORT]";

if (command === "--version") console.log(project.version);
else if (command === "dashboard" && option === "--help")
	console.log(`${dashboard}

Open the current project by default. Use --projects for the picker,
--project to start elsewhere or --root to lock the session to one project.
Use --port 0 for a free port. Press Ctrl+C to stop.`);
else if (!command || command === "--help")
	console.log(`Umpire ${project.version}

${dashboard}
umpire sync --help
${hostUsage}
${verifyUsage}
umpire setup delivery --root DIR [--remote NAME] [--base-branch BRANCH] [--config FILE] [--install-workflow] [--apply]
umpire flow pr --template
umpire flow pr FILE [--watch NUMBER [--once|--wait-all] | --apply --through draft|checks|ready|merge]
umpire flow release --template
umpire flow release FILE [--apply --through draft|publish] [--publish DIGEST]
umpire claim --help
umpire migrate-claims --help
umpire snapshot --help
umpire project-update-plan --help
umpire delivery-proof --help
umpire worktree --help
umpire merge-queue --plan FILE
umpire rollout --plan FILE
umpire pilot --plan FILE
umpire setup-ui --root DIR
umpire doctor [--root DIR]
umpire track list --root DIR`);
else void runCLI();
