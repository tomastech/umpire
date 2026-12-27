import { runCLI } from "@umpire/runtime/cli";
import project from "../../package.json" with { type: "json" };

const [command, option] = process.argv.slice(2);
const dashboard =
	"umpire dashboard [--project DIR | --projects | --root DIR] [--port PORT]";
const guide = `umpire web-guide plan --input FILE [--root DIR]
umpire web-guide review --guide FILE --session DIR [--attempt FILE] [--root DIR --preview ORIGIN --build HEAD]
umpire web-guide import --guide FILE --feedback FILE
umpire web-guide recheck --previous FILE --guide FILE --feedback FILE`;

if (command === "--version") console.log(project.version);
else if (command === "dashboard" && option === "--help")
	console.log(`${dashboard}

Open the current project by default. Use --projects for the picker,
--project to start elsewhere or --root to lock the session to one project.
Use --port 0 for a free port. Press Ctrl+C to stop.`);
else if (command === "web-guide" && option === "--help") console.log(guide);
else if (!command || command === "--help")
	console.log(`Umpire ${project.version}

${dashboard}
${guide}
umpire setup --root DIR
umpire setup-ui --root DIR
umpire doctor [--root DIR]
umpire track list --root DIR`);
else void runCLI();
