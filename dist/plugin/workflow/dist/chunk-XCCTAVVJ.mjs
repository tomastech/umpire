import {createRequire as umpireBundleRequire} from "node:module"; var require=umpireBundleRequire(import.meta.url);
import {
  __commonJS,
  __require
} from "./chunk-BEEX3Q4J.mjs";

// node_modules/.bun/@vercel+cli-exec@1.0.1/node_modules/@vercel/cli-exec/dist/errors.js
var require_errors = __commonJS({
  "node_modules/.bun/@vercel+cli-exec@1.0.1/node_modules/@vercel/cli-exec/dist/errors.js"(exports, module) {
    "use strict";
    var __defProp = Object.defineProperty;
    var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
    var __getOwnPropNames = Object.getOwnPropertyNames;
    var __hasOwnProp = Object.prototype.hasOwnProperty;
    var __export = (target, all) => {
      for (var name in all)
        __defProp(target, name, { get: all[name], enumerable: true });
    };
    var __copyProps = (to, from, except, desc) => {
      if (from && typeof from === "object" || typeof from === "function") {
        for (let key of __getOwnPropNames(from))
          if (!__hasOwnProp.call(to, key) && key !== except)
            __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
      }
      return to;
    };
    var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);
    var errors_exports = {};
    __export(errors_exports, {
      VercelCliError: () => VercelCliError2,
      assertValidCwd: () => assertValidCwd,
      getCliNotFoundMessage: () => getCliNotFoundMessage,
      toVercelCliError: () => toVercelCliError
    });
    module.exports = __toCommonJS(errors_exports);
    var import_promises = __require("node:fs/promises");
    var VercelCliError2 = class extends Error {
      constructor(options) {
        super(options.message);
        this.name = "VercelCliError";
        this.code = options.code;
        this.invocation = options.invocation;
        this.stdout = options.stdout;
        this.stderr = options.stderr;
        this.exitCode = options.exitCode;
        if (options.cause !== void 0) {
          this.cause = options.cause;
        }
      }
    };
    function getCliNotFoundMessage(diagnostics) {
      const details = [];
      const { localBinSearch } = diagnostics;
      if (localBinSearch.stopReason === "project-root-marker") {
        details.push(
          `Local bin lookup stopped at ${JSON.stringify(localBinSearch.stoppedAt)} (${JSON.stringify(localBinSearch.markerPath)}).`
        );
      } else if (localBinSearch.stopReason === "filesystem-root") {
        details.push(
          `No project root marker was found from ${JSON.stringify(localBinSearch.searchRoot)}; local bin lookup reached the filesystem root.`
        );
      }
      for (const skippedNodeModules of localBinSearch.skippedNodeModules) {
        details.push(
          `Skipped ${JSON.stringify(skippedNodeModules.directory)}: ${skippedNodeModules.reason}.`
        );
      }
      for (const skippedLocalBin of diagnostics.skippedLocalBins) {
        details.push(
          `Skipped ${JSON.stringify(skippedLocalBin.candidate)}: ${skippedLocalBin.reason}.`
        );
      }
      if (details.length === 0) {
        return "Unable to find a usable Vercel CLI installation.";
      }
      return ["Unable to find a usable Vercel CLI installation.", ...details].join(
        "\n"
      );
    }
    async function assertValidCwd(cwd) {
      try {
        if (!(await (0, import_promises.stat)(cwd)).isDirectory()) {
          throw new Error("not a directory");
        }
      } catch {
        throw new VercelCliError2({
          code: "VERCEL_CLI_INVALID_CWD",
          message: `Working directory ${JSON.stringify(cwd)} does not exist or is not a directory.`
        });
      }
    }
    function toVercelCliError(invocation, error) {
      if (typeof error === "object" && error !== null) {
        const execaError = error;
        if (execaError.code === "ENOENT") {
          return new VercelCliError2({
            code: "VERCEL_CLI_NOT_FOUND",
            message: `Unable to find Vercel CLI command ${JSON.stringify(invocation.command)}.`,
            invocation,
            cause: error
          });
        }
        if (execaError.code === "EACCES" || execaError.code === "EPERM") {
          return new VercelCliError2({
            code: "VERCEL_CLI_PERMISSION_DENIED",
            message: `Permission denied while executing Vercel CLI command ${JSON.stringify(invocation.command)}.`,
            invocation,
            cause: error
          });
        }
        if (execaError.timedOut) {
          return new VercelCliError2({
            code: "VERCEL_CLI_TIMED_OUT",
            message: `Timed out while executing Vercel CLI command ${JSON.stringify(invocation.command)}.`,
            invocation,
            stdout: execaError.stdout,
            stderr: execaError.stderr,
            cause: error
          });
        }
        if (execaError.isCanceled) {
          return new VercelCliError2({
            code: "VERCEL_CLI_CANCELED",
            message: `Canceled while executing Vercel CLI command ${JSON.stringify(invocation.command)}.`,
            invocation,
            stdout: execaError.stdout,
            stderr: execaError.stderr,
            cause: error
          });
        }
        if (execaError.signal) {
          return new VercelCliError2({
            code: "VERCEL_CLI_SIGNALED",
            message: `Vercel CLI command ${JSON.stringify(invocation.command)} exited due to signal ${execaError.signal}.`,
            invocation,
            stdout: execaError.stdout,
            stderr: execaError.stderr,
            cause: error
          });
        }
        if (typeof execaError.exitCode === "number") {
          return new VercelCliError2({
            code: "VERCEL_CLI_ERRORED",
            message: execaError.shortMessage ?? execaError.message ?? `Vercel CLI command ${JSON.stringify(invocation.command)} exited with code ${execaError.exitCode}.`,
            invocation,
            stdout: execaError.stdout,
            stderr: execaError.stderr,
            exitCode: execaError.exitCode,
            cause: error
          });
        }
      }
      return new VercelCliError2({
        code: "VERCEL_CLI_EXEC_FAILED",
        message: `Could not execute Vercel CLI command ${JSON.stringify(invocation.command)}.`,
        invocation,
        cause: error
      });
    }
  }
});

// node_modules/.bun/isexe@2.0.0/node_modules/isexe/windows.js
var require_windows = __commonJS({
  "node_modules/.bun/isexe@2.0.0/node_modules/isexe/windows.js"(exports, module) {
    module.exports = isexe;
    isexe.sync = sync;
    var fs = __require("fs");
    function checkPathExt(path, options) {
      var pathext = options.pathExt !== void 0 ? options.pathExt : process.env.PATHEXT;
      if (!pathext) {
        return true;
      }
      pathext = pathext.split(";");
      if (pathext.indexOf("") !== -1) {
        return true;
      }
      for (var i = 0; i < pathext.length; i++) {
        var p = pathext[i].toLowerCase();
        if (p && path.substr(-p.length).toLowerCase() === p) {
          return true;
        }
      }
      return false;
    }
    function checkStat(stat, path, options) {
      if (!stat.isSymbolicLink() && !stat.isFile()) {
        return false;
      }
      return checkPathExt(path, options);
    }
    function isexe(path, options, cb) {
      fs.stat(path, function(er, stat) {
        cb(er, er ? false : checkStat(stat, path, options));
      });
    }
    function sync(path, options) {
      return checkStat(fs.statSync(path), path, options);
    }
  }
});

// node_modules/.bun/isexe@2.0.0/node_modules/isexe/mode.js
var require_mode = __commonJS({
  "node_modules/.bun/isexe@2.0.0/node_modules/isexe/mode.js"(exports, module) {
    module.exports = isexe;
    isexe.sync = sync;
    var fs = __require("fs");
    function isexe(path, options, cb) {
      fs.stat(path, function(er, stat) {
        cb(er, er ? false : checkStat(stat, options));
      });
    }
    function sync(path, options) {
      return checkStat(fs.statSync(path), options);
    }
    function checkStat(stat, options) {
      return stat.isFile() && checkMode(stat, options);
    }
    function checkMode(stat, options) {
      var mod = stat.mode;
      var uid = stat.uid;
      var gid = stat.gid;
      var myUid = options.uid !== void 0 ? options.uid : process.getuid && process.getuid();
      var myGid = options.gid !== void 0 ? options.gid : process.getgid && process.getgid();
      var u = parseInt("100", 8);
      var g = parseInt("010", 8);
      var o = parseInt("001", 8);
      var ug = u | g;
      var ret = mod & o || mod & g && gid === myGid || mod & u && uid === myUid || mod & ug && myUid === 0;
      return ret;
    }
  }
});

// node_modules/.bun/isexe@2.0.0/node_modules/isexe/index.js
var require_isexe = __commonJS({
  "node_modules/.bun/isexe@2.0.0/node_modules/isexe/index.js"(exports, module) {
    var fs = __require("fs");
    var core;
    if (process.platform === "win32" || global.TESTING_WINDOWS) {
      core = require_windows();
    } else {
      core = require_mode();
    }
    module.exports = isexe;
    isexe.sync = sync;
    function isexe(path, options, cb) {
      if (typeof options === "function") {
        cb = options;
        options = {};
      }
      if (!cb) {
        if (typeof Promise !== "function") {
          throw new TypeError("callback not provided");
        }
        return new Promise(function(resolve, reject) {
          isexe(path, options || {}, function(er, is) {
            if (er) {
              reject(er);
            } else {
              resolve(is);
            }
          });
        });
      }
      core(path, options || {}, function(er, is) {
        if (er) {
          if (er.code === "EACCES" || options && options.ignoreErrors) {
            er = null;
            is = false;
          }
        }
        cb(er, is);
      });
    }
    function sync(path, options) {
      try {
        return core.sync(path, options || {});
      } catch (er) {
        if (options && options.ignoreErrors || er.code === "EACCES") {
          return false;
        } else {
          throw er;
        }
      }
    }
  }
});

// node_modules/.bun/which@2.0.2/node_modules/which/which.js
var require_which = __commonJS({
  "node_modules/.bun/which@2.0.2/node_modules/which/which.js"(exports, module) {
    var isWindows = process.platform === "win32" || process.env.OSTYPE === "cygwin" || process.env.OSTYPE === "msys";
    var path = __require("path");
    var COLON = isWindows ? ";" : ":";
    var isexe = require_isexe();
    var getNotFoundError = (cmd) => Object.assign(new Error(`not found: ${cmd}`), { code: "ENOENT" });
    var getPathInfo = (cmd, opt) => {
      const colon = opt.colon || COLON;
      const pathEnv = cmd.match(/\//) || isWindows && cmd.match(/\\/) ? [""] : [
        // windows always checks the cwd first
        ...isWindows ? [process.cwd()] : [],
        ...(opt.path || process.env.PATH || /* istanbul ignore next: very unusual */
        "").split(colon)
      ];
      const pathExtExe = isWindows ? opt.pathExt || process.env.PATHEXT || ".EXE;.CMD;.BAT;.COM" : "";
      const pathExt = isWindows ? pathExtExe.split(colon) : [""];
      if (isWindows) {
        if (cmd.indexOf(".") !== -1 && pathExt[0] !== "")
          pathExt.unshift("");
      }
      return {
        pathEnv,
        pathExt,
        pathExtExe
      };
    };
    var which = (cmd, opt, cb) => {
      if (typeof opt === "function") {
        cb = opt;
        opt = {};
      }
      if (!opt)
        opt = {};
      const { pathEnv, pathExt, pathExtExe } = getPathInfo(cmd, opt);
      const found = [];
      const step = (i) => new Promise((resolve, reject) => {
        if (i === pathEnv.length)
          return opt.all && found.length ? resolve(found) : reject(getNotFoundError(cmd));
        const ppRaw = pathEnv[i];
        const pathPart = /^".*"$/.test(ppRaw) ? ppRaw.slice(1, -1) : ppRaw;
        const pCmd = path.join(pathPart, cmd);
        const p = !pathPart && /^\.[\\\/]/.test(cmd) ? cmd.slice(0, 2) + pCmd : pCmd;
        resolve(subStep(p, i, 0));
      });
      const subStep = (p, i, ii) => new Promise((resolve, reject) => {
        if (ii === pathExt.length)
          return resolve(step(i + 1));
        const ext = pathExt[ii];
        isexe(p + ext, { pathExt: pathExtExe }, (er, is) => {
          if (!er && is) {
            if (opt.all)
              found.push(p + ext);
            else
              return resolve(p + ext);
          }
          return resolve(subStep(p, i, ii + 1));
        });
      });
      return cb ? step(0).then((res) => cb(null, res), cb) : step(0);
    };
    var whichSync = (cmd, opt) => {
      opt = opt || {};
      const { pathEnv, pathExt, pathExtExe } = getPathInfo(cmd, opt);
      const found = [];
      for (let i = 0; i < pathEnv.length; i++) {
        const ppRaw = pathEnv[i];
        const pathPart = /^".*"$/.test(ppRaw) ? ppRaw.slice(1, -1) : ppRaw;
        const pCmd = path.join(pathPart, cmd);
        const p = !pathPart && /^\.[\\\/]/.test(cmd) ? cmd.slice(0, 2) + pCmd : pCmd;
        for (let j = 0; j < pathExt.length; j++) {
          const cur = p + pathExt[j];
          try {
            const is = isexe.sync(cur, { pathExt: pathExtExe });
            if (is) {
              if (opt.all)
                found.push(cur);
              else
                return cur;
            }
          } catch (ex) {
          }
        }
      }
      if (opt.all && found.length)
        return found;
      if (opt.nothrow)
        return null;
      throw getNotFoundError(cmd);
    };
    module.exports = which;
    which.sync = whichSync;
  }
});

// node_modules/.bun/path-key@3.1.1/node_modules/path-key/index.js
var require_path_key = __commonJS({
  "node_modules/.bun/path-key@3.1.1/node_modules/path-key/index.js"(exports, module) {
    "use strict";
    var pathKey = (options = {}) => {
      const environment = options.env || process.env;
      const platform = options.platform || process.platform;
      if (platform !== "win32") {
        return "PATH";
      }
      return Object.keys(environment).reverse().find((key) => key.toUpperCase() === "PATH") || "Path";
    };
    module.exports = pathKey;
    module.exports.default = pathKey;
  }
});

// node_modules/.bun/cross-spawn@7.1.1/node_modules/cross-spawn/lib/util/resolveCommand.js
var require_resolveCommand = __commonJS({
  "node_modules/.bun/cross-spawn@7.1.1/node_modules/cross-spawn/lib/util/resolveCommand.js"(exports, module) {
    "use strict";
    var path = __require("path");
    var which = require_which();
    var getPathKey = require_path_key();
    function getPathExt(env) {
      const key = Object.keys(env).find((name) => name.toUpperCase() === "PATHEXT");
      return key ? env[key] : void 0;
    }
    function resolveCommandAttempt(parsed, withoutPathExt) {
      const env = parsed.options.env || process.env;
      const cwd = process.cwd();
      const hasCustomCwd = parsed.options.cwd != null;
      const shouldSwitchCwd = hasCustomCwd && process.chdir !== void 0 && !process.chdir.disabled;
      if (shouldSwitchCwd) {
        try {
          process.chdir(parsed.options.cwd);
        } catch (err) {
        }
      }
      let resolved;
      try {
        resolved = which.sync(parsed.command, {
          path: env[getPathKey({ env })],
          pathExt: withoutPathExt ? path.delimiter : getPathExt(env)
        });
      } catch (e) {
      } finally {
        if (shouldSwitchCwd) {
          process.chdir(cwd);
        }
      }
      if (resolved) {
        resolved = path.resolve(hasCustomCwd ? parsed.options.cwd : "", resolved);
      }
      return resolved;
    }
    function resolveCommand(parsed) {
      return resolveCommandAttempt(parsed) || resolveCommandAttempt(parsed, true);
    }
    module.exports = resolveCommand;
  }
});

// node_modules/.bun/cross-spawn@7.1.1/node_modules/cross-spawn/lib/util/escape.js
var require_escape = __commonJS({
  "node_modules/.bun/cross-spawn@7.1.1/node_modules/cross-spawn/lib/util/escape.js"(exports, module) {
    "use strict";
    var metaCharsRegExp = /([()\][!^"`<>&|;, *?])/g;
    var lineBreakRegExp = /[\r\n]/;
    function assertNoLineBreaks(arg) {
      if (lineBreakRegExp.test(arg)) {
        throw new TypeError("The command and its arguments cannot contain line breaks when executed through cmd.exe");
      }
    }
    function escapePercent(arg) {
      return arg.replace(/%/g, "%%cd:~,%");
    }
    function quoteArgument(arg, escapedQuote) {
      let quoted = '"';
      let backslashes = 0;
      for (const char of arg) {
        if (char === "\\") {
          backslashes += 1;
          continue;
        }
        if (char === '"') {
          quoted += "\\".repeat(backslashes * 2) + escapedQuote;
        } else {
          quoted += "\\".repeat(backslashes) + char;
        }
        backslashes = 0;
      }
      return `${quoted}${"\\".repeat(backslashes * 2)}"`;
    }
    function escapeCommand(arg) {
      assertNoLineBreaks(arg);
      return `"${escapePercent(arg)}"`;
    }
    function escapeArgument(arg) {
      arg = `${arg}`;
      assertNoLineBreaks(arg);
      arg = quoteArgument(arg, '\\"');
      arg = escapePercent(arg.replace(metaCharsRegExp, "^$1"));
      return arg;
    }
    function escapeBatchCommand(arg) {
      assertNoLineBreaks(arg);
      return `"${escapePercent(arg)}"`;
    }
    function escapeBatchArgument(arg) {
      arg = `${arg}`;
      assertNoLineBreaks(arg);
      return escapePercent(quoteArgument(arg, '""'));
    }
    module.exports.command = escapeCommand;
    module.exports.argument = escapeArgument;
    module.exports.batchCommand = escapeBatchCommand;
    module.exports.batchArgument = escapeBatchArgument;
  }
});

// node_modules/.bun/shebang-regex@3.0.0/node_modules/shebang-regex/index.js
var require_shebang_regex = __commonJS({
  "node_modules/.bun/shebang-regex@3.0.0/node_modules/shebang-regex/index.js"(exports, module) {
    "use strict";
    module.exports = /^#!(.*)/;
  }
});

// node_modules/.bun/shebang-command@2.0.0/node_modules/shebang-command/index.js
var require_shebang_command = __commonJS({
  "node_modules/.bun/shebang-command@2.0.0/node_modules/shebang-command/index.js"(exports, module) {
    "use strict";
    var shebangRegex = require_shebang_regex();
    module.exports = (string = "") => {
      const match = string.match(shebangRegex);
      if (!match) {
        return null;
      }
      const [path, argument] = match[0].replace(/#! ?/, "").split(" ");
      const binary = path.split("/").pop();
      if (binary === "env") {
        return argument;
      }
      return argument ? `${binary} ${argument}` : binary;
    };
  }
});

// node_modules/.bun/cross-spawn@7.1.1/node_modules/cross-spawn/lib/util/readShebang.js
var require_readShebang = __commonJS({
  "node_modules/.bun/cross-spawn@7.1.1/node_modules/cross-spawn/lib/util/readShebang.js"(exports, module) {
    "use strict";
    var fs = __require("fs");
    var shebangCommand = require_shebang_command();
    function readShebang(command) {
      const size = 150;
      const buffer = Buffer.alloc(size);
      let fd;
      try {
        fd = fs.openSync(command, "r");
        fs.readSync(fd, buffer, 0, size, 0);
      } catch (e) {
      } finally {
        if (fd !== void 0) {
          try {
            fs.closeSync(fd);
          } catch (e) {
          }
        }
      }
      return shebangCommand(buffer.toString());
    }
    module.exports = readShebang;
  }
});

// node_modules/.bun/cross-spawn@7.1.1/node_modules/cross-spawn/lib/parse.js
var require_parse = __commonJS({
  "node_modules/.bun/cross-spawn@7.1.1/node_modules/cross-spawn/lib/parse.js"(exports, module) {
    "use strict";
    var path = __require("path");
    var resolveCommand = require_resolveCommand();
    var escape = require_escape();
    var readShebang = require_readShebang();
    var isWin = process.platform === "win32";
    var isExecutableRegExp = /\.(?:com|exe)$/i;
    var isBatchFileRegExp = /\.(?:bat|cmd)$/i;
    var trailingDotsAndSpacesRegExp = /[.\s]+$/;
    function detectShebang(parsed) {
      parsed.file = resolveCommand(parsed);
      const shebang = parsed.file && readShebang(parsed.file);
      if (shebang) {
        parsed.args.unshift(parsed.file);
        parsed.command = shebang;
        return resolveCommand(parsed);
      }
      return parsed.file;
    }
    function isBatchFile(parsed, commandFile) {
      if (commandFile) {
        return isBatchFileRegExp.test(commandFile.replace(trailingDotsAndSpacesRegExp, ""));
      }
      const command = parsed.command.replace(trailingDotsAndSpacesRegExp, "");
      const file = command !== parsed.command ? resolveCommand(Object.assign({}, parsed, { command })) : null;
      return isBatchFileRegExp.test(file || command);
    }
    function parseNonShell(parsed) {
      if (!isWin) {
        return parsed;
      }
      parsed.command = parsed.command.replace(/"/g, "");
      const commandFile = detectShebang(parsed);
      const needsShell = !isExecutableRegExp.test(commandFile);
      if (parsed.options.forceShell || needsShell) {
        parsed.command = path.normalize(parsed.command);
        if (isBatchFile(parsed, commandFile)) {
          parsed.command = escape.batchCommand(parsed.command);
          parsed.args = parsed.args.map((arg) => escape.batchArgument(arg));
        } else {
          parsed.command = escape.command(parsed.command);
          parsed.args = parsed.args.map((arg) => escape.argument(arg));
        }
        const shellCommand = [parsed.command].concat(parsed.args).join(" ");
        parsed.args = ["/d", "/e:on", "/v:off", "/s", "/c", `"${shellCommand}"`];
        parsed.command = process.env.comspec || "cmd.exe";
        parsed.options.windowsVerbatimArguments = true;
      }
      return parsed;
    }
    function parse(command, args, options) {
      if (args && !Array.isArray(args)) {
        options = args;
        args = null;
      }
      args = args ? args.slice(0) : [];
      options = Object.assign({}, options);
      const parsed = {
        command,
        args,
        options,
        file: void 0,
        original: {
          command,
          args
        }
      };
      return options.shell ? parsed : parseNonShell(parsed);
    }
    module.exports = parse;
  }
});

// node_modules/.bun/cross-spawn@7.1.1/node_modules/cross-spawn/lib/enoent.js
var require_enoent = __commonJS({
  "node_modules/.bun/cross-spawn@7.1.1/node_modules/cross-spawn/lib/enoent.js"(exports, module) {
    "use strict";
    var isWin = process.platform === "win32";
    function notFoundError(original, syscall) {
      return Object.assign(new Error(`${syscall} ${original.command} ENOENT`), {
        code: "ENOENT",
        errno: "ENOENT",
        syscall: `${syscall} ${original.command}`,
        path: original.command,
        spawnargs: original.args
      });
    }
    function hookChildProcess(cp, parsed) {
      if (!isWin) {
        return;
      }
      const originalEmit = cp.emit;
      cp.emit = function(name, arg1) {
        if (name === "exit") {
          const err = verifyENOENT(arg1, parsed);
          if (err) {
            return originalEmit.call(cp, "error", err);
          }
        }
        return originalEmit.apply(cp, arguments);
      };
    }
    function verifyENOENT(status, parsed) {
      if (isWin && status === 1 && !parsed.file) {
        return notFoundError(parsed.original, "spawn");
      }
      return null;
    }
    function verifyENOENTSync(status, parsed) {
      if (isWin && status === 1 && !parsed.file) {
        return notFoundError(parsed.original, "spawnSync");
      }
      return null;
    }
    module.exports = {
      hookChildProcess,
      verifyENOENT,
      verifyENOENTSync,
      notFoundError
    };
  }
});

// node_modules/.bun/cross-spawn@7.1.1/node_modules/cross-spawn/index.js
var require_cross_spawn = __commonJS({
  "node_modules/.bun/cross-spawn@7.1.1/node_modules/cross-spawn/index.js"(exports, module) {
    "use strict";
    var cp = __require("child_process");
    var parse = require_parse();
    var enoent = require_enoent();
    function spawn(command, args, options) {
      const parsed = parse(command, args, options);
      const spawned = cp.spawn(parsed.command, parsed.args, parsed.options);
      enoent.hookChildProcess(spawned, parsed);
      return spawned;
    }
    function spawnSync(command, args, options) {
      const parsed = parse(command, args, options);
      const result = cp.spawnSync(parsed.command, parsed.args, parsed.options);
      result.error = result.error || enoent.verifyENOENTSync(result.status, parsed);
      return result;
    }
    module.exports = spawn;
    module.exports.spawn = spawn;
    module.exports.sync = spawnSync;
    module.exports._parse = parse;
    module.exports._enoent = enoent;
  }
});

// node_modules/.bun/strip-final-newline@2.0.0/node_modules/strip-final-newline/index.js
var require_strip_final_newline = __commonJS({
  "node_modules/.bun/strip-final-newline@2.0.0/node_modules/strip-final-newline/index.js"(exports, module) {
    "use strict";
    module.exports = (input) => {
      const LF = typeof input === "string" ? "\n" : "\n".charCodeAt();
      const CR = typeof input === "string" ? "\r" : "\r".charCodeAt();
      if (input[input.length - 1] === LF) {
        input = input.slice(0, input.length - 1);
      }
      if (input[input.length - 1] === CR) {
        input = input.slice(0, input.length - 1);
      }
      return input;
    };
  }
});

// node_modules/.bun/npm-run-path@4.0.1/node_modules/npm-run-path/index.js
var require_npm_run_path = __commonJS({
  "node_modules/.bun/npm-run-path@4.0.1/node_modules/npm-run-path/index.js"(exports, module) {
    "use strict";
    var path = __require("path");
    var pathKey = require_path_key();
    var npmRunPath = (options) => {
      options = {
        cwd: process.cwd(),
        path: process.env[pathKey()],
        execPath: process.execPath,
        ...options
      };
      let previous;
      let cwdPath = path.resolve(options.cwd);
      const result = [];
      while (previous !== cwdPath) {
        result.push(path.join(cwdPath, "node_modules/.bin"));
        previous = cwdPath;
        cwdPath = path.resolve(cwdPath, "..");
      }
      const execPathDir = path.resolve(options.cwd, options.execPath, "..");
      result.push(execPathDir);
      return result.concat(options.path).join(path.delimiter);
    };
    module.exports = npmRunPath;
    module.exports.default = npmRunPath;
    module.exports.env = (options) => {
      options = {
        env: process.env,
        ...options
      };
      const env = { ...options.env };
      const path2 = pathKey({ env });
      options.path = env[path2];
      env[path2] = module.exports(options);
      return env;
    };
  }
});

// node_modules/.bun/mimic-fn@2.1.0/node_modules/mimic-fn/index.js
var require_mimic_fn = __commonJS({
  "node_modules/.bun/mimic-fn@2.1.0/node_modules/mimic-fn/index.js"(exports, module) {
    "use strict";
    var mimicFn = (to, from) => {
      for (const prop of Reflect.ownKeys(from)) {
        Object.defineProperty(to, prop, Object.getOwnPropertyDescriptor(from, prop));
      }
      return to;
    };
    module.exports = mimicFn;
    module.exports.default = mimicFn;
  }
});

// node_modules/.bun/onetime@5.1.2/node_modules/onetime/index.js
var require_onetime = __commonJS({
  "node_modules/.bun/onetime@5.1.2/node_modules/onetime/index.js"(exports, module) {
    "use strict";
    var mimicFn = require_mimic_fn();
    var calledFunctions = /* @__PURE__ */ new WeakMap();
    var onetime = (function_, options = {}) => {
      if (typeof function_ !== "function") {
        throw new TypeError("Expected a function");
      }
      let returnValue;
      let callCount = 0;
      const functionName = function_.displayName || function_.name || "<anonymous>";
      const onetime2 = function(...arguments_) {
        calledFunctions.set(onetime2, ++callCount);
        if (callCount === 1) {
          returnValue = function_.apply(this, arguments_);
          function_ = null;
        } else if (options.throw === true) {
          throw new Error(`Function \`${functionName}\` can only be called once`);
        }
        return returnValue;
      };
      mimicFn(onetime2, function_);
      calledFunctions.set(onetime2, callCount);
      return onetime2;
    };
    module.exports = onetime;
    module.exports.default = onetime;
    module.exports.callCount = (function_) => {
      if (!calledFunctions.has(function_)) {
        throw new Error(`The given function \`${function_.name}\` is not wrapped by the \`onetime\` package`);
      }
      return calledFunctions.get(function_);
    };
  }
});

// node_modules/.bun/human-signals@2.1.0/node_modules/human-signals/build/src/core.js
var require_core = __commonJS({
  "node_modules/.bun/human-signals@2.1.0/node_modules/human-signals/build/src/core.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.SIGNALS = void 0;
    var SIGNALS = [
      {
        name: "SIGHUP",
        number: 1,
        action: "terminate",
        description: "Terminal closed",
        standard: "posix"
      },
      {
        name: "SIGINT",
        number: 2,
        action: "terminate",
        description: "User interruption with CTRL-C",
        standard: "ansi"
      },
      {
        name: "SIGQUIT",
        number: 3,
        action: "core",
        description: "User interruption with CTRL-\\",
        standard: "posix"
      },
      {
        name: "SIGILL",
        number: 4,
        action: "core",
        description: "Invalid machine instruction",
        standard: "ansi"
      },
      {
        name: "SIGTRAP",
        number: 5,
        action: "core",
        description: "Debugger breakpoint",
        standard: "posix"
      },
      {
        name: "SIGABRT",
        number: 6,
        action: "core",
        description: "Aborted",
        standard: "ansi"
      },
      {
        name: "SIGIOT",
        number: 6,
        action: "core",
        description: "Aborted",
        standard: "bsd"
      },
      {
        name: "SIGBUS",
        number: 7,
        action: "core",
        description: "Bus error due to misaligned, non-existing address or paging error",
        standard: "bsd"
      },
      {
        name: "SIGEMT",
        number: 7,
        action: "terminate",
        description: "Command should be emulated but is not implemented",
        standard: "other"
      },
      {
        name: "SIGFPE",
        number: 8,
        action: "core",
        description: "Floating point arithmetic error",
        standard: "ansi"
      },
      {
        name: "SIGKILL",
        number: 9,
        action: "terminate",
        description: "Forced termination",
        standard: "posix",
        forced: true
      },
      {
        name: "SIGUSR1",
        number: 10,
        action: "terminate",
        description: "Application-specific signal",
        standard: "posix"
      },
      {
        name: "SIGSEGV",
        number: 11,
        action: "core",
        description: "Segmentation fault",
        standard: "ansi"
      },
      {
        name: "SIGUSR2",
        number: 12,
        action: "terminate",
        description: "Application-specific signal",
        standard: "posix"
      },
      {
        name: "SIGPIPE",
        number: 13,
        action: "terminate",
        description: "Broken pipe or socket",
        standard: "posix"
      },
      {
        name: "SIGALRM",
        number: 14,
        action: "terminate",
        description: "Timeout or timer",
        standard: "posix"
      },
      {
        name: "SIGTERM",
        number: 15,
        action: "terminate",
        description: "Termination",
        standard: "ansi"
      },
      {
        name: "SIGSTKFLT",
        number: 16,
        action: "terminate",
        description: "Stack is empty or overflowed",
        standard: "other"
      },
      {
        name: "SIGCHLD",
        number: 17,
        action: "ignore",
        description: "Child process terminated, paused or unpaused",
        standard: "posix"
      },
      {
        name: "SIGCLD",
        number: 17,
        action: "ignore",
        description: "Child process terminated, paused or unpaused",
        standard: "other"
      },
      {
        name: "SIGCONT",
        number: 18,
        action: "unpause",
        description: "Unpaused",
        standard: "posix",
        forced: true
      },
      {
        name: "SIGSTOP",
        number: 19,
        action: "pause",
        description: "Paused",
        standard: "posix",
        forced: true
      },
      {
        name: "SIGTSTP",
        number: 20,
        action: "pause",
        description: 'Paused using CTRL-Z or "suspend"',
        standard: "posix"
      },
      {
        name: "SIGTTIN",
        number: 21,
        action: "pause",
        description: "Background process cannot read terminal input",
        standard: "posix"
      },
      {
        name: "SIGBREAK",
        number: 21,
        action: "terminate",
        description: "User interruption with CTRL-BREAK",
        standard: "other"
      },
      {
        name: "SIGTTOU",
        number: 22,
        action: "pause",
        description: "Background process cannot write to terminal output",
        standard: "posix"
      },
      {
        name: "SIGURG",
        number: 23,
        action: "ignore",
        description: "Socket received out-of-band data",
        standard: "bsd"
      },
      {
        name: "SIGXCPU",
        number: 24,
        action: "core",
        description: "Process timed out",
        standard: "bsd"
      },
      {
        name: "SIGXFSZ",
        number: 25,
        action: "core",
        description: "File too big",
        standard: "bsd"
      },
      {
        name: "SIGVTALRM",
        number: 26,
        action: "terminate",
        description: "Timeout or timer",
        standard: "bsd"
      },
      {
        name: "SIGPROF",
        number: 27,
        action: "terminate",
        description: "Timeout or timer",
        standard: "bsd"
      },
      {
        name: "SIGWINCH",
        number: 28,
        action: "ignore",
        description: "Terminal window size changed",
        standard: "bsd"
      },
      {
        name: "SIGIO",
        number: 29,
        action: "terminate",
        description: "I/O is available",
        standard: "other"
      },
      {
        name: "SIGPOLL",
        number: 29,
        action: "terminate",
        description: "Watched event",
        standard: "other"
      },
      {
        name: "SIGINFO",
        number: 29,
        action: "ignore",
        description: "Request for process information",
        standard: "other"
      },
      {
        name: "SIGPWR",
        number: 30,
        action: "terminate",
        description: "Device running out of power",
        standard: "systemv"
      },
      {
        name: "SIGSYS",
        number: 31,
        action: "core",
        description: "Invalid system call",
        standard: "other"
      },
      {
        name: "SIGUNUSED",
        number: 31,
        action: "terminate",
        description: "Invalid system call",
        standard: "other"
      }
    ];
    exports.SIGNALS = SIGNALS;
  }
});

// node_modules/.bun/human-signals@2.1.0/node_modules/human-signals/build/src/realtime.js
var require_realtime = __commonJS({
  "node_modules/.bun/human-signals@2.1.0/node_modules/human-signals/build/src/realtime.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.SIGRTMAX = exports.getRealtimeSignals = void 0;
    var getRealtimeSignals = function() {
      const length = SIGRTMAX - SIGRTMIN + 1;
      return Array.from({ length }, getRealtimeSignal);
    };
    exports.getRealtimeSignals = getRealtimeSignals;
    var getRealtimeSignal = function(value, index) {
      return {
        name: `SIGRT${index + 1}`,
        number: SIGRTMIN + index,
        action: "terminate",
        description: "Application-specific signal (realtime)",
        standard: "posix"
      };
    };
    var SIGRTMIN = 34;
    var SIGRTMAX = 64;
    exports.SIGRTMAX = SIGRTMAX;
  }
});

// node_modules/.bun/human-signals@2.1.0/node_modules/human-signals/build/src/signals.js
var require_signals = __commonJS({
  "node_modules/.bun/human-signals@2.1.0/node_modules/human-signals/build/src/signals.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.getSignals = void 0;
    var _os = __require("os");
    var _core = require_core();
    var _realtime = require_realtime();
    var getSignals = function() {
      const realtimeSignals = (0, _realtime.getRealtimeSignals)();
      const signals = [..._core.SIGNALS, ...realtimeSignals].map(normalizeSignal);
      return signals;
    };
    exports.getSignals = getSignals;
    var normalizeSignal = function({
      name,
      number: defaultNumber,
      description,
      action,
      forced = false,
      standard
    }) {
      const {
        signals: { [name]: constantSignal }
      } = _os.constants;
      const supported = constantSignal !== void 0;
      const number = supported ? constantSignal : defaultNumber;
      return { name, number, description, supported, action, forced, standard };
    };
  }
});

// node_modules/.bun/human-signals@2.1.0/node_modules/human-signals/build/src/main.js
var require_main = __commonJS({
  "node_modules/.bun/human-signals@2.1.0/node_modules/human-signals/build/src/main.js"(exports) {
    "use strict";
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.signalsByNumber = exports.signalsByName = void 0;
    var _os = __require("os");
    var _signals = require_signals();
    var _realtime = require_realtime();
    var getSignalsByName = function() {
      const signals = (0, _signals.getSignals)();
      return signals.reduce(getSignalByName, {});
    };
    var getSignalByName = function(signalByNameMemo, { name, number, description, supported, action, forced, standard }) {
      return {
        ...signalByNameMemo,
        [name]: { name, number, description, supported, action, forced, standard }
      };
    };
    var signalsByName = getSignalsByName();
    exports.signalsByName = signalsByName;
    var getSignalsByNumber = function() {
      const signals = (0, _signals.getSignals)();
      const length = _realtime.SIGRTMAX + 1;
      const signalsA = Array.from({ length }, (value, number) => getSignalByNumber(number, signals));
      return Object.assign({}, ...signalsA);
    };
    var getSignalByNumber = function(number, signals) {
      const signal = findSignalByNumber(number, signals);
      if (signal === void 0) {
        return {};
      }
      const { name, description, supported, action, forced, standard } = signal;
      return {
        [number]: {
          name,
          number,
          description,
          supported,
          action,
          forced,
          standard
        }
      };
    };
    var findSignalByNumber = function(number, signals) {
      const signal = signals.find(({ name }) => _os.constants.signals[name] === number);
      if (signal !== void 0) {
        return signal;
      }
      return signals.find((signalA) => signalA.number === number);
    };
    var signalsByNumber = getSignalsByNumber();
    exports.signalsByNumber = signalsByNumber;
  }
});

// node_modules/.bun/execa@5.1.1/node_modules/execa/lib/error.js
var require_error = __commonJS({
  "node_modules/.bun/execa@5.1.1/node_modules/execa/lib/error.js"(exports, module) {
    "use strict";
    var { signalsByName } = require_main();
    var getErrorPrefix = ({ timedOut, timeout, errorCode, signal, signalDescription, exitCode, isCanceled }) => {
      if (timedOut) {
        return `timed out after ${timeout} milliseconds`;
      }
      if (isCanceled) {
        return "was canceled";
      }
      if (errorCode !== void 0) {
        return `failed with ${errorCode}`;
      }
      if (signal !== void 0) {
        return `was killed with ${signal} (${signalDescription})`;
      }
      if (exitCode !== void 0) {
        return `failed with exit code ${exitCode}`;
      }
      return "failed";
    };
    var makeError = ({
      stdout,
      stderr,
      all,
      error,
      signal,
      exitCode,
      command,
      escapedCommand,
      timedOut,
      isCanceled,
      killed,
      parsed: { options: { timeout } }
    }) => {
      exitCode = exitCode === null ? void 0 : exitCode;
      signal = signal === null ? void 0 : signal;
      const signalDescription = signal === void 0 ? void 0 : signalsByName[signal].description;
      const errorCode = error && error.code;
      const prefix = getErrorPrefix({ timedOut, timeout, errorCode, signal, signalDescription, exitCode, isCanceled });
      const execaMessage = `Command ${prefix}: ${command}`;
      const isError = Object.prototype.toString.call(error) === "[object Error]";
      const shortMessage = isError ? `${execaMessage}
${error.message}` : execaMessage;
      const message = [shortMessage, stderr, stdout].filter(Boolean).join("\n");
      if (isError) {
        error.originalMessage = error.message;
        error.message = message;
      } else {
        error = new Error(message);
      }
      error.shortMessage = shortMessage;
      error.command = command;
      error.escapedCommand = escapedCommand;
      error.exitCode = exitCode;
      error.signal = signal;
      error.signalDescription = signalDescription;
      error.stdout = stdout;
      error.stderr = stderr;
      if (all !== void 0) {
        error.all = all;
      }
      if ("bufferedData" in error) {
        delete error.bufferedData;
      }
      error.failed = true;
      error.timedOut = Boolean(timedOut);
      error.isCanceled = isCanceled;
      error.killed = killed && !timedOut;
      return error;
    };
    module.exports = makeError;
  }
});

// node_modules/.bun/execa@5.1.1/node_modules/execa/lib/stdio.js
var require_stdio = __commonJS({
  "node_modules/.bun/execa@5.1.1/node_modules/execa/lib/stdio.js"(exports, module) {
    "use strict";
    var aliases = ["stdin", "stdout", "stderr"];
    var hasAlias = (options) => aliases.some((alias) => options[alias] !== void 0);
    var normalizeStdio = (options) => {
      if (!options) {
        return;
      }
      const { stdio } = options;
      if (stdio === void 0) {
        return aliases.map((alias) => options[alias]);
      }
      if (hasAlias(options)) {
        throw new Error(`It's not possible to provide \`stdio\` in combination with one of ${aliases.map((alias) => `\`${alias}\``).join(", ")}`);
      }
      if (typeof stdio === "string") {
        return stdio;
      }
      if (!Array.isArray(stdio)) {
        throw new TypeError(`Expected \`stdio\` to be of type \`string\` or \`Array\`, got \`${typeof stdio}\``);
      }
      const length = Math.max(stdio.length, aliases.length);
      return Array.from({ length }, (value, index) => stdio[index]);
    };
    module.exports = normalizeStdio;
    module.exports.node = (options) => {
      const stdio = normalizeStdio(options);
      if (stdio === "ipc") {
        return "ipc";
      }
      if (stdio === void 0 || typeof stdio === "string") {
        return [stdio, stdio, stdio, "ipc"];
      }
      if (stdio.includes("ipc")) {
        return stdio;
      }
      return [...stdio, "ipc"];
    };
  }
});

// node_modules/.bun/signal-exit@3.0.7/node_modules/signal-exit/signals.js
var require_signals2 = __commonJS({
  "node_modules/.bun/signal-exit@3.0.7/node_modules/signal-exit/signals.js"(exports, module) {
    module.exports = [
      "SIGABRT",
      "SIGALRM",
      "SIGHUP",
      "SIGINT",
      "SIGTERM"
    ];
    if (process.platform !== "win32") {
      module.exports.push(
        "SIGVTALRM",
        "SIGXCPU",
        "SIGXFSZ",
        "SIGUSR2",
        "SIGTRAP",
        "SIGSYS",
        "SIGQUIT",
        "SIGIOT"
        // should detect profiler and enable/disable accordingly.
        // see #21
        // 'SIGPROF'
      );
    }
    if (process.platform === "linux") {
      module.exports.push(
        "SIGIO",
        "SIGPOLL",
        "SIGPWR",
        "SIGSTKFLT",
        "SIGUNUSED"
      );
    }
  }
});

// node_modules/.bun/signal-exit@3.0.7/node_modules/signal-exit/index.js
var require_signal_exit = __commonJS({
  "node_modules/.bun/signal-exit@3.0.7/node_modules/signal-exit/index.js"(exports, module) {
    var process2 = global.process;
    var processOk = function(process3) {
      return process3 && typeof process3 === "object" && typeof process3.removeListener === "function" && typeof process3.emit === "function" && typeof process3.reallyExit === "function" && typeof process3.listeners === "function" && typeof process3.kill === "function" && typeof process3.pid === "number" && typeof process3.on === "function";
    };
    if (!processOk(process2)) {
      module.exports = function() {
        return function() {
        };
      };
    } else {
      assert = __require("assert");
      signals = require_signals2();
      isWin = /^win/i.test(process2.platform);
      EE = __require("events");
      if (typeof EE !== "function") {
        EE = EE.EventEmitter;
      }
      if (process2.__signal_exit_emitter__) {
        emitter = process2.__signal_exit_emitter__;
      } else {
        emitter = process2.__signal_exit_emitter__ = new EE();
        emitter.count = 0;
        emitter.emitted = {};
      }
      if (!emitter.infinite) {
        emitter.setMaxListeners(Infinity);
        emitter.infinite = true;
      }
      module.exports = function(cb, opts) {
        if (!processOk(global.process)) {
          return function() {
          };
        }
        assert.equal(typeof cb, "function", "a callback must be provided for exit handler");
        if (loaded === false) {
          load();
        }
        var ev = "exit";
        if (opts && opts.alwaysLast) {
          ev = "afterexit";
        }
        var remove = function() {
          emitter.removeListener(ev, cb);
          if (emitter.listeners("exit").length === 0 && emitter.listeners("afterexit").length === 0) {
            unload();
          }
        };
        emitter.on(ev, cb);
        return remove;
      };
      unload = function unload2() {
        if (!loaded || !processOk(global.process)) {
          return;
        }
        loaded = false;
        signals.forEach(function(sig) {
          try {
            process2.removeListener(sig, sigListeners[sig]);
          } catch (er) {
          }
        });
        process2.emit = originalProcessEmit;
        process2.reallyExit = originalProcessReallyExit;
        emitter.count -= 1;
      };
      module.exports.unload = unload;
      emit = function emit2(event, code, signal) {
        if (emitter.emitted[event]) {
          return;
        }
        emitter.emitted[event] = true;
        emitter.emit(event, code, signal);
      };
      sigListeners = {};
      signals.forEach(function(sig) {
        sigListeners[sig] = function listener() {
          if (!processOk(global.process)) {
            return;
          }
          var listeners = process2.listeners(sig);
          if (listeners.length === emitter.count) {
            unload();
            emit("exit", null, sig);
            emit("afterexit", null, sig);
            if (isWin && sig === "SIGHUP") {
              sig = "SIGINT";
            }
            process2.kill(process2.pid, sig);
          }
        };
      });
      module.exports.signals = function() {
        return signals;
      };
      loaded = false;
      load = function load2() {
        if (loaded || !processOk(global.process)) {
          return;
        }
        loaded = true;
        emitter.count += 1;
        signals = signals.filter(function(sig) {
          try {
            process2.on(sig, sigListeners[sig]);
            return true;
          } catch (er) {
            return false;
          }
        });
        process2.emit = processEmit;
        process2.reallyExit = processReallyExit;
      };
      module.exports.load = load;
      originalProcessReallyExit = process2.reallyExit;
      processReallyExit = function processReallyExit2(code) {
        if (!processOk(global.process)) {
          return;
        }
        process2.exitCode = code || /* istanbul ignore next */
        0;
        emit("exit", process2.exitCode, null);
        emit("afterexit", process2.exitCode, null);
        originalProcessReallyExit.call(process2, process2.exitCode);
      };
      originalProcessEmit = process2.emit;
      processEmit = function processEmit2(ev, arg) {
        if (ev === "exit" && processOk(global.process)) {
          if (arg !== void 0) {
            process2.exitCode = arg;
          }
          var ret = originalProcessEmit.apply(this, arguments);
          emit("exit", process2.exitCode, null);
          emit("afterexit", process2.exitCode, null);
          return ret;
        } else {
          return originalProcessEmit.apply(this, arguments);
        }
      };
    }
    var assert;
    var signals;
    var isWin;
    var EE;
    var emitter;
    var unload;
    var emit;
    var sigListeners;
    var loaded;
    var load;
    var originalProcessReallyExit;
    var processReallyExit;
    var originalProcessEmit;
    var processEmit;
  }
});

// node_modules/.bun/execa@5.1.1/node_modules/execa/lib/kill.js
var require_kill = __commonJS({
  "node_modules/.bun/execa@5.1.1/node_modules/execa/lib/kill.js"(exports, module) {
    "use strict";
    var os = __require("os");
    var onExit = require_signal_exit();
    var DEFAULT_FORCE_KILL_TIMEOUT = 1e3 * 5;
    var spawnedKill = (kill, signal = "SIGTERM", options = {}) => {
      const killResult = kill(signal);
      setKillTimeout(kill, signal, options, killResult);
      return killResult;
    };
    var setKillTimeout = (kill, signal, options, killResult) => {
      if (!shouldForceKill(signal, options, killResult)) {
        return;
      }
      const timeout = getForceKillAfterTimeout(options);
      const t = setTimeout(() => {
        kill("SIGKILL");
      }, timeout);
      if (t.unref) {
        t.unref();
      }
    };
    var shouldForceKill = (signal, { forceKillAfterTimeout }, killResult) => {
      return isSigterm(signal) && forceKillAfterTimeout !== false && killResult;
    };
    var isSigterm = (signal) => {
      return signal === os.constants.signals.SIGTERM || typeof signal === "string" && signal.toUpperCase() === "SIGTERM";
    };
    var getForceKillAfterTimeout = ({ forceKillAfterTimeout = true }) => {
      if (forceKillAfterTimeout === true) {
        return DEFAULT_FORCE_KILL_TIMEOUT;
      }
      if (!Number.isFinite(forceKillAfterTimeout) || forceKillAfterTimeout < 0) {
        throw new TypeError(`Expected the \`forceKillAfterTimeout\` option to be a non-negative integer, got \`${forceKillAfterTimeout}\` (${typeof forceKillAfterTimeout})`);
      }
      return forceKillAfterTimeout;
    };
    var spawnedCancel = (spawned, context) => {
      const killResult = spawned.kill();
      if (killResult) {
        context.isCanceled = true;
      }
    };
    var timeoutKill = (spawned, signal, reject) => {
      spawned.kill(signal);
      reject(Object.assign(new Error("Timed out"), { timedOut: true, signal }));
    };
    var setupTimeout = (spawned, { timeout, killSignal = "SIGTERM" }, spawnedPromise) => {
      if (timeout === 0 || timeout === void 0) {
        return spawnedPromise;
      }
      let timeoutId;
      const timeoutPromise = new Promise((resolve, reject) => {
        timeoutId = setTimeout(() => {
          timeoutKill(spawned, killSignal, reject);
        }, timeout);
      });
      const safeSpawnedPromise = spawnedPromise.finally(() => {
        clearTimeout(timeoutId);
      });
      return Promise.race([timeoutPromise, safeSpawnedPromise]);
    };
    var validateTimeout = ({ timeout }) => {
      if (timeout !== void 0 && (!Number.isFinite(timeout) || timeout < 0)) {
        throw new TypeError(`Expected the \`timeout\` option to be a non-negative integer, got \`${timeout}\` (${typeof timeout})`);
      }
    };
    var setExitHandler = async (spawned, { cleanup, detached }, timedPromise) => {
      if (!cleanup || detached) {
        return timedPromise;
      }
      const removeExitHandler = onExit(() => {
        spawned.kill();
      });
      return timedPromise.finally(() => {
        removeExitHandler();
      });
    };
    module.exports = {
      spawnedKill,
      spawnedCancel,
      setupTimeout,
      validateTimeout,
      setExitHandler
    };
  }
});

// node_modules/.bun/is-stream@2.0.1/node_modules/is-stream/index.js
var require_is_stream = __commonJS({
  "node_modules/.bun/is-stream@2.0.1/node_modules/is-stream/index.js"(exports, module) {
    "use strict";
    var isStream = (stream) => stream !== null && typeof stream === "object" && typeof stream.pipe === "function";
    isStream.writable = (stream) => isStream(stream) && stream.writable !== false && typeof stream._write === "function" && typeof stream._writableState === "object";
    isStream.readable = (stream) => isStream(stream) && stream.readable !== false && typeof stream._read === "function" && typeof stream._readableState === "object";
    isStream.duplex = (stream) => isStream.writable(stream) && isStream.readable(stream);
    isStream.transform = (stream) => isStream.duplex(stream) && typeof stream._transform === "function";
    module.exports = isStream;
  }
});

// node_modules/.bun/get-stream@6.0.1/node_modules/get-stream/buffer-stream.js
var require_buffer_stream = __commonJS({
  "node_modules/.bun/get-stream@6.0.1/node_modules/get-stream/buffer-stream.js"(exports, module) {
    "use strict";
    var { PassThrough: PassThroughStream } = __require("stream");
    module.exports = (options) => {
      options = { ...options };
      const { array } = options;
      let { encoding } = options;
      const isBuffer = encoding === "buffer";
      let objectMode = false;
      if (array) {
        objectMode = !(encoding || isBuffer);
      } else {
        encoding = encoding || "utf8";
      }
      if (isBuffer) {
        encoding = null;
      }
      const stream = new PassThroughStream({ objectMode });
      if (encoding) {
        stream.setEncoding(encoding);
      }
      let length = 0;
      const chunks = [];
      stream.on("data", (chunk) => {
        chunks.push(chunk);
        if (objectMode) {
          length = chunks.length;
        } else {
          length += chunk.length;
        }
      });
      stream.getBufferedValue = () => {
        if (array) {
          return chunks;
        }
        return isBuffer ? Buffer.concat(chunks, length) : chunks.join("");
      };
      stream.getBufferedLength = () => length;
      return stream;
    };
  }
});

// node_modules/.bun/get-stream@6.0.1/node_modules/get-stream/index.js
var require_get_stream = __commonJS({
  "node_modules/.bun/get-stream@6.0.1/node_modules/get-stream/index.js"(exports, module) {
    "use strict";
    var { constants: BufferConstants } = __require("buffer");
    var stream = __require("stream");
    var { promisify } = __require("util");
    var bufferStream = require_buffer_stream();
    var streamPipelinePromisified = promisify(stream.pipeline);
    var MaxBufferError = class extends Error {
      constructor() {
        super("maxBuffer exceeded");
        this.name = "MaxBufferError";
      }
    };
    async function getStream(inputStream, options) {
      if (!inputStream) {
        throw new Error("Expected a stream");
      }
      options = {
        maxBuffer: Infinity,
        ...options
      };
      const { maxBuffer } = options;
      const stream2 = bufferStream(options);
      await new Promise((resolve, reject) => {
        const rejectPromise = (error) => {
          if (error && stream2.getBufferedLength() <= BufferConstants.MAX_LENGTH) {
            error.bufferedData = stream2.getBufferedValue();
          }
          reject(error);
        };
        (async () => {
          try {
            await streamPipelinePromisified(inputStream, stream2);
            resolve();
          } catch (error) {
            rejectPromise(error);
          }
        })();
        stream2.on("data", () => {
          if (stream2.getBufferedLength() > maxBuffer) {
            rejectPromise(new MaxBufferError());
          }
        });
      });
      return stream2.getBufferedValue();
    }
    module.exports = getStream;
    module.exports.buffer = (stream2, options) => getStream(stream2, { ...options, encoding: "buffer" });
    module.exports.array = (stream2, options) => getStream(stream2, { ...options, array: true });
    module.exports.MaxBufferError = MaxBufferError;
  }
});

// node_modules/.bun/merge-stream@2.0.0/node_modules/merge-stream/index.js
var require_merge_stream = __commonJS({
  "node_modules/.bun/merge-stream@2.0.0/node_modules/merge-stream/index.js"(exports, module) {
    "use strict";
    var { PassThrough } = __require("stream");
    module.exports = function() {
      var sources = [];
      var output = new PassThrough({ objectMode: true });
      output.setMaxListeners(0);
      output.add = add;
      output.isEmpty = isEmpty;
      output.on("unpipe", remove);
      Array.prototype.slice.call(arguments).forEach(add);
      return output;
      function add(source) {
        if (Array.isArray(source)) {
          source.forEach(add);
          return this;
        }
        sources.push(source);
        source.once("end", remove.bind(null, source));
        source.once("error", output.emit.bind(output, "error"));
        source.pipe(output, { end: false });
        return this;
      }
      function isEmpty() {
        return sources.length == 0;
      }
      function remove(source) {
        sources = sources.filter(function(it) {
          return it !== source;
        });
        if (!sources.length && output.readable) {
          output.end();
        }
      }
    };
  }
});

// node_modules/.bun/execa@5.1.1/node_modules/execa/lib/stream.js
var require_stream = __commonJS({
  "node_modules/.bun/execa@5.1.1/node_modules/execa/lib/stream.js"(exports, module) {
    "use strict";
    var isStream = require_is_stream();
    var getStream = require_get_stream();
    var mergeStream = require_merge_stream();
    var handleInput = (spawned, input) => {
      if (input === void 0 || spawned.stdin === void 0) {
        return;
      }
      if (isStream(input)) {
        input.pipe(spawned.stdin);
      } else {
        spawned.stdin.end(input);
      }
    };
    var makeAllStream = (spawned, { all }) => {
      if (!all || !spawned.stdout && !spawned.stderr) {
        return;
      }
      const mixed = mergeStream();
      if (spawned.stdout) {
        mixed.add(spawned.stdout);
      }
      if (spawned.stderr) {
        mixed.add(spawned.stderr);
      }
      return mixed;
    };
    var getBufferedData = async (stream, streamPromise) => {
      if (!stream) {
        return;
      }
      stream.destroy();
      try {
        return await streamPromise;
      } catch (error) {
        return error.bufferedData;
      }
    };
    var getStreamPromise = (stream, { encoding, buffer, maxBuffer }) => {
      if (!stream || !buffer) {
        return;
      }
      if (encoding) {
        return getStream(stream, { encoding, maxBuffer });
      }
      return getStream.buffer(stream, { maxBuffer });
    };
    var getSpawnedResult = async ({ stdout, stderr, all }, { encoding, buffer, maxBuffer }, processDone) => {
      const stdoutPromise = getStreamPromise(stdout, { encoding, buffer, maxBuffer });
      const stderrPromise = getStreamPromise(stderr, { encoding, buffer, maxBuffer });
      const allPromise = getStreamPromise(all, { encoding, buffer, maxBuffer: maxBuffer * 2 });
      try {
        return await Promise.all([processDone, stdoutPromise, stderrPromise, allPromise]);
      } catch (error) {
        return Promise.all([
          { error, signal: error.signal, timedOut: error.timedOut },
          getBufferedData(stdout, stdoutPromise),
          getBufferedData(stderr, stderrPromise),
          getBufferedData(all, allPromise)
        ]);
      }
    };
    var validateInputSync = ({ input }) => {
      if (isStream(input)) {
        throw new TypeError("The `input` option cannot be a stream in sync mode");
      }
    };
    module.exports = {
      handleInput,
      makeAllStream,
      getSpawnedResult,
      validateInputSync
    };
  }
});

// node_modules/.bun/execa@5.1.1/node_modules/execa/lib/promise.js
var require_promise = __commonJS({
  "node_modules/.bun/execa@5.1.1/node_modules/execa/lib/promise.js"(exports, module) {
    "use strict";
    var nativePromisePrototype = (async () => {
    })().constructor.prototype;
    var descriptors = ["then", "catch", "finally"].map((property) => [
      property,
      Reflect.getOwnPropertyDescriptor(nativePromisePrototype, property)
    ]);
    var mergePromise = (spawned, promise) => {
      for (const [property, descriptor] of descriptors) {
        const value = typeof promise === "function" ? (...args) => Reflect.apply(descriptor.value, promise(), args) : descriptor.value.bind(promise);
        Reflect.defineProperty(spawned, property, { ...descriptor, value });
      }
      return spawned;
    };
    var getSpawnedPromise = (spawned) => {
      return new Promise((resolve, reject) => {
        spawned.on("exit", (exitCode, signal) => {
          resolve({ exitCode, signal });
        });
        spawned.on("error", (error) => {
          reject(error);
        });
        if (spawned.stdin) {
          spawned.stdin.on("error", (error) => {
            reject(error);
          });
        }
      });
    };
    module.exports = {
      mergePromise,
      getSpawnedPromise
    };
  }
});

// node_modules/.bun/execa@5.1.1/node_modules/execa/lib/command.js
var require_command = __commonJS({
  "node_modules/.bun/execa@5.1.1/node_modules/execa/lib/command.js"(exports, module) {
    "use strict";
    var normalizeArgs = (file, args = []) => {
      if (!Array.isArray(args)) {
        return [file];
      }
      return [file, ...args];
    };
    var NO_ESCAPE_REGEXP = /^[\w.-]+$/;
    var DOUBLE_QUOTES_REGEXP = /"/g;
    var escapeArg = (arg) => {
      if (typeof arg !== "string" || NO_ESCAPE_REGEXP.test(arg)) {
        return arg;
      }
      return `"${arg.replace(DOUBLE_QUOTES_REGEXP, '\\"')}"`;
    };
    var joinCommand = (file, args) => {
      return normalizeArgs(file, args).join(" ");
    };
    var getEscapedCommand = (file, args) => {
      return normalizeArgs(file, args).map((arg) => escapeArg(arg)).join(" ");
    };
    var SPACES_REGEXP = / +/g;
    var parseCommand = (command) => {
      const tokens = [];
      for (const token of command.trim().split(SPACES_REGEXP)) {
        const previousToken = tokens[tokens.length - 1];
        if (previousToken && previousToken.endsWith("\\")) {
          tokens[tokens.length - 1] = `${previousToken.slice(0, -1)} ${token}`;
        } else {
          tokens.push(token);
        }
      }
      return tokens;
    };
    module.exports = {
      joinCommand,
      getEscapedCommand,
      parseCommand
    };
  }
});

// node_modules/.bun/execa@5.1.1/node_modules/execa/index.js
var require_execa = __commonJS({
  "node_modules/.bun/execa@5.1.1/node_modules/execa/index.js"(exports, module) {
    "use strict";
    var path = __require("path");
    var childProcess = __require("child_process");
    var crossSpawn = require_cross_spawn();
    var stripFinalNewline = require_strip_final_newline();
    var npmRunPath = require_npm_run_path();
    var onetime = require_onetime();
    var makeError = require_error();
    var normalizeStdio = require_stdio();
    var { spawnedKill, spawnedCancel, setupTimeout, validateTimeout, setExitHandler } = require_kill();
    var { handleInput, getSpawnedResult, makeAllStream, validateInputSync } = require_stream();
    var { mergePromise, getSpawnedPromise } = require_promise();
    var { joinCommand, parseCommand, getEscapedCommand } = require_command();
    var DEFAULT_MAX_BUFFER = 1e3 * 1e3 * 100;
    var getEnv = ({ env: envOption, extendEnv, preferLocal, localDir, execPath }) => {
      const env = extendEnv ? { ...process.env, ...envOption } : envOption;
      if (preferLocal) {
        return npmRunPath.env({ env, cwd: localDir, execPath });
      }
      return env;
    };
    var handleArguments = (file, args, options = {}) => {
      const parsed = crossSpawn._parse(file, args, options);
      file = parsed.command;
      args = parsed.args;
      options = parsed.options;
      options = {
        maxBuffer: DEFAULT_MAX_BUFFER,
        buffer: true,
        stripFinalNewline: true,
        extendEnv: true,
        preferLocal: false,
        localDir: options.cwd || process.cwd(),
        execPath: process.execPath,
        encoding: "utf8",
        reject: true,
        cleanup: true,
        all: false,
        windowsHide: true,
        ...options
      };
      options.env = getEnv(options);
      options.stdio = normalizeStdio(options);
      if (process.platform === "win32" && path.basename(file, ".exe") === "cmd") {
        args.unshift("/q");
      }
      return { file, args, options, parsed };
    };
    var handleOutput = (options, value, error) => {
      if (typeof value !== "string" && !Buffer.isBuffer(value)) {
        return error === void 0 ? void 0 : "";
      }
      if (options.stripFinalNewline) {
        return stripFinalNewline(value);
      }
      return value;
    };
    var execa = (file, args, options) => {
      const parsed = handleArguments(file, args, options);
      const command = joinCommand(file, args);
      const escapedCommand = getEscapedCommand(file, args);
      validateTimeout(parsed.options);
      let spawned;
      try {
        spawned = childProcess.spawn(parsed.file, parsed.args, parsed.options);
      } catch (error) {
        const dummySpawned = new childProcess.ChildProcess();
        const errorPromise = Promise.reject(makeError({
          error,
          stdout: "",
          stderr: "",
          all: "",
          command,
          escapedCommand,
          parsed,
          timedOut: false,
          isCanceled: false,
          killed: false
        }));
        return mergePromise(dummySpawned, errorPromise);
      }
      const spawnedPromise = getSpawnedPromise(spawned);
      const timedPromise = setupTimeout(spawned, parsed.options, spawnedPromise);
      const processDone = setExitHandler(spawned, parsed.options, timedPromise);
      const context = { isCanceled: false };
      spawned.kill = spawnedKill.bind(null, spawned.kill.bind(spawned));
      spawned.cancel = spawnedCancel.bind(null, spawned, context);
      const handlePromise = async () => {
        const [{ error, exitCode, signal, timedOut }, stdoutResult, stderrResult, allResult] = await getSpawnedResult(spawned, parsed.options, processDone);
        const stdout = handleOutput(parsed.options, stdoutResult);
        const stderr = handleOutput(parsed.options, stderrResult);
        const all = handleOutput(parsed.options, allResult);
        if (error || exitCode !== 0 || signal !== null) {
          const returnedError = makeError({
            error,
            exitCode,
            signal,
            stdout,
            stderr,
            all,
            command,
            escapedCommand,
            parsed,
            timedOut,
            isCanceled: context.isCanceled,
            killed: spawned.killed
          });
          if (!parsed.options.reject) {
            return returnedError;
          }
          throw returnedError;
        }
        return {
          command,
          escapedCommand,
          exitCode: 0,
          stdout,
          stderr,
          all,
          failed: false,
          timedOut: false,
          isCanceled: false,
          killed: false
        };
      };
      const handlePromiseOnce = onetime(handlePromise);
      handleInput(spawned, parsed.options.input);
      spawned.all = makeAllStream(spawned, parsed.options);
      return mergePromise(spawned, handlePromiseOnce);
    };
    module.exports = execa;
    module.exports.sync = (file, args, options) => {
      const parsed = handleArguments(file, args, options);
      const command = joinCommand(file, args);
      const escapedCommand = getEscapedCommand(file, args);
      validateInputSync(parsed.options);
      let result;
      try {
        result = childProcess.spawnSync(parsed.file, parsed.args, parsed.options);
      } catch (error) {
        throw makeError({
          error,
          stdout: "",
          stderr: "",
          all: "",
          command,
          escapedCommand,
          parsed,
          timedOut: false,
          isCanceled: false,
          killed: false
        });
      }
      const stdout = handleOutput(parsed.options, result.stdout, result.error);
      const stderr = handleOutput(parsed.options, result.stderr, result.error);
      if (result.error || result.status !== 0 || result.signal !== null) {
        const error = makeError({
          stdout,
          stderr,
          error: result.error,
          signal: result.signal,
          exitCode: result.status,
          command,
          escapedCommand,
          parsed,
          timedOut: result.error && result.error.code === "ETIMEDOUT",
          isCanceled: false,
          killed: result.signal !== null
        });
        if (!parsed.options.reject) {
          return error;
        }
        throw error;
      }
      return {
        command,
        escapedCommand,
        exitCode: 0,
        stdout,
        stderr,
        failed: false,
        timedOut: false,
        isCanceled: false,
        killed: false
      };
    };
    module.exports.command = (command, options) => {
      const [file, ...args] = parseCommand(command);
      return execa(file, args, options);
    };
    module.exports.commandSync = (command, options) => {
      const [file, ...args] = parseCommand(command);
      return execa.sync(file, args, options);
    };
    module.exports.node = (scriptPath, args, options = {}) => {
      if (args && !Array.isArray(args) && typeof args === "object") {
        options = args;
        args = [];
      }
      const stdio = normalizeStdio.node(options);
      const defaultExecArgv = process.execArgv.filter((arg) => !arg.startsWith("--inspect"));
      const {
        nodePath = process.execPath,
        nodeOptions = defaultExecArgv
      } = options;
      return execa(
        nodePath,
        [
          ...nodeOptions,
          scriptPath,
          ...Array.isArray(args) ? args : []
        ],
        {
          ...options,
          stdin: void 0,
          stdout: void 0,
          stderr: void 0,
          stdio,
          shell: false
        }
      );
    };
  }
});

// node_modules/.bun/@vercel+cli-exec@1.0.1/node_modules/@vercel/cli-exec/dist/envpath.js
var require_envpath = __commonJS({
  "node_modules/.bun/@vercel+cli-exec@1.0.1/node_modules/@vercel/cli-exec/dist/envpath.js"(exports, module) {
    "use strict";
    var __create = Object.create;
    var __defProp = Object.defineProperty;
    var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
    var __getOwnPropNames = Object.getOwnPropertyNames;
    var __getProtoOf = Object.getPrototypeOf;
    var __hasOwnProp = Object.prototype.hasOwnProperty;
    var __export = (target, all) => {
      for (var name in all)
        __defProp(target, name, { get: all[name], enumerable: true });
    };
    var __copyProps = (to, from, except, desc) => {
      if (from && typeof from === "object" || typeof from === "function") {
        for (let key of __getOwnPropNames(from))
          if (!__hasOwnProp.call(to, key) && key !== except)
            __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
      }
      return to;
    };
    var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
      // If the importer is in node compatibility mode or this is not an ESM
      // file that has been converted to a CommonJS file using a Babel-
      // compatible transform (i.e. "__esModule" has not been set), then set
      // "default" to the CommonJS "module.exports" for node compatibility.
      isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
      mod
    ));
    var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);
    var envpath_exports = {};
    __export(envpath_exports, {
      getEnvPath: () => getEnvPath,
      prependPathEntries: () => prependPathEntries,
      setEnvPath: () => setEnvPath,
      splitPath: () => splitPath
    });
    module.exports = __toCommonJS(envpath_exports);
    var import_node_path = __toESM(__require("node:path"));
    function prependPathEntries(pathValue, directories) {
      const pathParts = pathValue.split(import_node_path.default.delimiter).filter(Boolean);
      const prepended = [];
      for (const directory of directories) {
        if (!pathParts.includes(directory) && !prepended.includes(directory)) {
          prepended.push(directory);
        }
      }
      if (prepended.length === 0) {
        return pathValue;
      }
      return pathValue === "" || pathValue === import_node_path.default.delimiter ? `${prepended.join(import_node_path.default.delimiter)}${pathValue}` : [...prepended, pathValue].join(import_node_path.default.delimiter);
    }
    function splitPath(pathValue) {
      return pathValue.split(import_node_path.default.delimiter).filter(Boolean);
    }
    function getEnvPath(env = process.env) {
      if (process.platform !== "win32") {
        return env.PATH ?? "";
      }
      const pathKeys = Object.keys(env).filter((key) => key.toLowerCase() === "path");
      for (let index = pathKeys.length - 1; index >= 0; index--) {
        const value = env[pathKeys[index]];
        if (value !== void 0) {
          return value;
        }
      }
      return "";
    }
    function setEnvPath(env = process.env, pathValue) {
      if (process.platform !== "win32") {
        return {
          ...env,
          PATH: pathValue
        };
      }
      const normalizedEnv = { ...env };
      for (const key of Object.keys(normalizedEnv)) {
        if (key !== "PATH" && key.toLowerCase() === "path") {
          delete normalizedEnv[key];
        }
      }
      normalizedEnv.PATH = pathValue;
      return normalizedEnv;
    }
  }
});

// node_modules/.bun/@vercel+cli-exec@1.0.1/node_modules/@vercel/cli-exec/dist/errutils.js
var require_errutils = __commonJS({
  "node_modules/.bun/@vercel+cli-exec@1.0.1/node_modules/@vercel/cli-exec/dist/errutils.js"(exports, module) {
    "use strict";
    var __defProp = Object.defineProperty;
    var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
    var __getOwnPropNames = Object.getOwnPropertyNames;
    var __hasOwnProp = Object.prototype.hasOwnProperty;
    var __export = (target, all) => {
      for (var name in all)
        __defProp(target, name, { get: all[name], enumerable: true });
    };
    var __copyProps = (to, from, except, desc) => {
      if (from && typeof from === "object" || typeof from === "function") {
        for (let key of __getOwnPropNames(from))
          if (!__hasOwnProp.call(to, key) && key !== except)
            __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
      }
      return to;
    };
    var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);
    var errutils_exports = {};
    __export(errutils_exports, {
      getErrorMessage: () => getErrorMessage,
      isMissingPathError: () => isMissingPathError
    });
    module.exports = __toCommonJS(errutils_exports);
    function getErrorMessage(error) {
      if (error instanceof Error) {
        return error.message;
      }
      return String(error);
    }
    function isMissingPathError(error) {
      return typeof error === "object" && error !== null && "code" in error && (error.code === "ENOENT" || error.code === "ENOTDIR");
    }
  }
});

// node_modules/.bun/@vercel+cli-exec@1.0.1/node_modules/@vercel/cli-exec/dist/fsutils.js
var require_fsutils = __commonJS({
  "node_modules/.bun/@vercel+cli-exec@1.0.1/node_modules/@vercel/cli-exec/dist/fsutils.js"(exports, module) {
    "use strict";
    var __create = Object.create;
    var __defProp = Object.defineProperty;
    var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
    var __getOwnPropNames = Object.getOwnPropertyNames;
    var __getProtoOf = Object.getPrototypeOf;
    var __hasOwnProp = Object.prototype.hasOwnProperty;
    var __export = (target, all) => {
      for (var name in all)
        __defProp(target, name, { get: all[name], enumerable: true });
    };
    var __copyProps = (to, from, except, desc) => {
      if (from && typeof from === "object" || typeof from === "function") {
        for (let key of __getOwnPropNames(from))
          if (!__hasOwnProp.call(to, key) && key !== except)
            __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
      }
      return to;
    };
    var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
      // If the importer is in node compatibility mode or this is not an ESM
      // file that has been converted to a CommonJS file using a Babel-
      // compatible transform (i.e. "__esModule" has not been set), then set
      // "default" to the CommonJS "module.exports" for node compatibility.
      isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
      mod
    ));
    var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);
    var fsutils_exports = {};
    __export(fsutils_exports, {
      getCanonicalPath: () => getCanonicalPath,
      getCommandBase: () => getCommandBase,
      getDirectoriesBetween: () => getDirectoriesBetween,
      isNodeScript: () => isNodeScript,
      isSubpath: () => isSubpath,
      statIfExists: () => statIfExists
    });
    module.exports = __toCommonJS(fsutils_exports);
    var import_promises = __require("node:fs/promises");
    var import_node_path = __toESM(__require("node:path"));
    var import_errutils = require_errutils();
    async function getCanonicalPath(filePath) {
      try {
        return await (0, import_promises.realpath)(filePath);
      } catch {
        return filePath;
      }
    }
    function getDirectoriesBetween(parent, child) {
      const directories = [];
      let current = import_node_path.default.resolve(child);
      const resolvedParent = import_node_path.default.resolve(parent);
      while (true) {
        directories.push(current);
        if (current === resolvedParent) {
          return directories.reverse();
        }
        const next = import_node_path.default.dirname(current);
        if (next === current) {
          return [];
        }
        current = next;
      }
    }
    async function statIfExists(filePath) {
      try {
        return { stats: await (0, import_promises.stat)(filePath) };
      } catch (error) {
        if ((0, import_errutils.isMissingPathError)(error)) {
          return { missing: true };
        }
        return { reason: `could not inspect: ${(0, import_errutils.getErrorMessage)(error)}` };
      }
    }
    function isNodeScript(filePath) {
      return [".js", ".cjs", ".mjs"].includes(import_node_path.default.extname(filePath));
    }
    function isSubpath(parent, child) {
      const relativePath = import_node_path.default.relative(parent, child);
      return relativePath === "" || relativePath !== "" && !relativePath.startsWith("..") && !import_node_path.default.isAbsolute(relativePath);
    }
    function getCommandBase(command) {
      const extension = import_node_path.default.extname(command).toLowerCase();
      if (process.platform === "win32" && [".cmd", ".exe"].includes(extension)) {
        return import_node_path.default.basename(command, extension);
      }
      return import_node_path.default.basename(command);
    }
  }
});

// node_modules/.bun/@vercel+cli-exec@1.0.1/node_modules/@vercel/cli-exec/dist/safety.js
var require_safety = __commonJS({
  "node_modules/.bun/@vercel+cli-exec@1.0.1/node_modules/@vercel/cli-exec/dist/safety.js"(exports, module) {
    "use strict";
    var __create = Object.create;
    var __defProp = Object.defineProperty;
    var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
    var __getOwnPropNames = Object.getOwnPropertyNames;
    var __getProtoOf = Object.getPrototypeOf;
    var __hasOwnProp = Object.prototype.hasOwnProperty;
    var __export = (target, all) => {
      for (var name in all)
        __defProp(target, name, { get: all[name], enumerable: true });
    };
    var __copyProps = (to, from, except, desc) => {
      if (from && typeof from === "object" || typeof from === "function") {
        for (let key of __getOwnPropNames(from))
          if (!__hasOwnProp.call(to, key) && key !== except)
            __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
      }
      return to;
    };
    var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
      // If the importer is in node compatibility mode or this is not an ESM
      // file that has been converted to a CommonJS file using a Babel-
      // compatible transform (i.e. "__esModule" has not been set), then set
      // "default" to the CommonJS "module.exports" for node compatibility.
      isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
      mod
    ));
    var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);
    var safety_exports = {};
    __export(safety_exports, {
      getSkippedNodeModulesReason: () => getSkippedNodeModulesReason,
      getUnsafeDirectoryReason: () => getUnsafeDirectoryReason,
      getUnsafePackageBinReason: () => getUnsafePackageBinReason,
      getUnsafePackageDirectoryReason: () => getUnsafePackageDirectoryReason,
      getUnsafePackageFileReason: () => getUnsafePackageFileReason,
      getUnsafeStatsReason: () => getUnsafeStatsReason
    });
    module.exports = __toCommonJS(safety_exports);
    var import_promises = __require("node:fs/promises");
    var import_node_path = __toESM(__require("node:path"));
    var import_errutils = require_errutils();
    var import_fsutils = require_fsutils();
    async function getSkippedNodeModulesReason(nodeModulesDirectory, parentDirectories) {
      const parentDirectory = import_node_path.default.dirname(nodeModulesDirectory);
      parentDirectories ??= [parentDirectory];
      for (const directory of parentDirectories) {
        let unsafeParentReason;
        try {
          unsafeParentReason = await getUnsafeDirectoryReason(directory);
        } catch (error) {
          unsafeParentReason = `could not inspect: ${(0, import_errutils.getErrorMessage)(error)}`;
        }
        if (unsafeParentReason) {
          return `${directory} is ${unsafeParentReason}`;
        }
      }
      const result = await (0, import_fsutils.statIfExists)(nodeModulesDirectory);
      if ("missing" in result) {
        return null;
      }
      if ("reason" in result) {
        return result.reason;
      }
      if (!result.stats.isDirectory()) {
        return "not a directory";
      }
      const unsafeNodeModulesReason = getUnsafeStatsReason(result.stats);
      if (unsafeNodeModulesReason) {
        return unsafeNodeModulesReason;
      }
      return await getSkippedLocalBinDirectoryReason(
        import_node_path.default.join(nodeModulesDirectory, ".bin")
      );
    }
    async function getSkippedLocalBinDirectoryReason(localBinDirectory) {
      const result = await (0, import_fsutils.statIfExists)(localBinDirectory);
      if ("missing" in result) {
        return null;
      }
      if ("reason" in result) {
        return `${localBinDirectory} ${result.reason}`;
      }
      if (!result.stats.isDirectory()) {
        return `${localBinDirectory} is not a directory`;
      }
      const unsafeLocalBinReason = getUnsafeStatsReason(result.stats);
      return unsafeLocalBinReason ? `${localBinDirectory} is ${unsafeLocalBinReason}` : null;
    }
    async function getUnsafePackageBinReason(nodeModulesDirectory, packageDirectory, binPath) {
      const unsafePackageDirectoryReason = await getUnsafePackageDirectoryReason(
        nodeModulesDirectory,
        packageDirectory
      );
      if (unsafePackageDirectoryReason) {
        return unsafePackageDirectoryReason;
      }
      return await getUnsafePackageFileReason(packageDirectory, binPath);
    }
    async function getUnsafePackageDirectoryReason(nodeModulesDirectory, packageDirectory) {
      const directoriesToCheck = (0, import_fsutils.getDirectoriesBetween)(
        nodeModulesDirectory,
        packageDirectory
      );
      if (directoriesToCheck.length === 0) {
        return `${packageDirectory} resolves outside local node_modules`;
      }
      for (const directory of directoriesToCheck) {
        const reason = await getUnsafeDirectoryReason(directory);
        if (reason) {
          return `${directory} is ${reason}`;
        }
      }
      return null;
    }
    async function getUnsafePackageFileReason(packageDirectory, filePath) {
      const directoriesToCheck = (0, import_fsutils.getDirectoriesBetween)(
        packageDirectory,
        import_node_path.default.dirname(filePath)
      );
      if (directoriesToCheck.length === 0) {
        return `${filePath} resolves outside package`;
      }
      for (const directory of directoriesToCheck) {
        const reason2 = await getUnsafeDirectoryReason(directory);
        if (reason2) {
          return `${directory} is ${reason2}`;
        }
      }
      const reason = await getUnsafeFileReason(filePath);
      return reason ? `${filePath} is ${reason}` : null;
    }
    async function getUnsafeDirectoryReason(directory) {
      const stats = await (0, import_promises.stat)(directory);
      if (!stats.isDirectory()) {
        return "not a directory";
      }
      return getUnsafeStatsReason(stats);
    }
    async function getUnsafeFileReason(filePath) {
      const stats = await (0, import_promises.stat)(filePath);
      if (!stats.isFile()) {
        return "not a file";
      }
      return getUnsafeStatsReason(stats);
    }
    function getUnsafeStatsReason(stats) {
      const getuid = process.geteuid ?? process.getuid;
      if (typeof getuid !== "function") {
        return null;
      }
      const uid = getuid();
      if ((stats.mode & 18) !== 0) {
        if ((stats.mode & 2) !== 0) {
          return "world-writable";
        }
        return "group-writable";
      }
      if (stats.uid !== uid) {
        return `owned by uid ${stats.uid}, current uid is ${uid}`;
      }
      return null;
    }
  }
});

// node_modules/.bun/@vercel+cli-exec@1.0.1/node_modules/@vercel/cli-exec/dist/lookup.js
var require_lookup = __commonJS({
  "node_modules/.bun/@vercel+cli-exec@1.0.1/node_modules/@vercel/cli-exec/dist/lookup.js"(exports, module) {
    "use strict";
    var __create = Object.create;
    var __defProp = Object.defineProperty;
    var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
    var __getOwnPropNames = Object.getOwnPropertyNames;
    var __getProtoOf = Object.getPrototypeOf;
    var __hasOwnProp = Object.prototype.hasOwnProperty;
    var __export = (target, all) => {
      for (var name in all)
        __defProp(target, name, { get: all[name], enumerable: true });
    };
    var __copyProps = (to, from, except, desc) => {
      if (from && typeof from === "object" || typeof from === "function") {
        for (let key of __getOwnPropNames(from))
          if (!__hasOwnProp.call(to, key) && key !== except)
            __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
      }
      return to;
    };
    var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
      // If the importer is in node compatibility mode or this is not an ESM
      // file that has been converted to a CommonJS file using a Babel-
      // compatible transform (i.e. "__esModule" has not been set), then set
      // "default" to the CommonJS "module.exports" for node compatibility.
      isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
      mod
    ));
    var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);
    var lookup_exports = {};
    __export(lookup_exports, {
      clearCachedCliInvocation: () => clearCachedCliInvocation,
      clearVercelCliLookupCache: () => clearVercelCliLookupCache2,
      findVercelCli: () => findVercelCli2,
      getLocalBinSearch: () => getLocalBinSearch,
      resolveCachedCliInvocation: () => resolveCachedCliInvocation,
      toVercelCliInvocation: () => toVercelCliInvocation
    });
    module.exports = __toCommonJS(lookup_exports);
    var import_promises = __require("node:fs/promises");
    var import_node_path = __toESM(__require("node:path"));
    var import_envpath = require_envpath();
    var import_errutils = require_errutils();
    var import_fsutils = require_fsutils();
    var import_safety = require_safety();
    var cliInvocationCache = /* @__PURE__ */ new Map();
    async function findVercelCli2(options = {}) {
      const cwd = import_node_path.default.resolve(options.cwd ?? process.cwd());
      const pathValue = options.path ?? (0, import_envpath.getEnvPath)(process.env);
      const resolution = await resolveCachedCliInvocation(cwd, pathValue);
      return resolution.found ? toVercelCliInvocation(resolution) : null;
    }
    function resolveCachedCliInvocation(cwd, pathValue) {
      const cacheKey = getCliInvocationCacheKey(cwd, pathValue);
      if (cliInvocationCache.has(cacheKey)) {
        return cliInvocationCache.get(cacheKey);
      }
      const resolution = resolveCliInvocation(cwd, pathValue).catch((error) => {
        cliInvocationCache.delete(cacheKey);
        throw error;
      });
      cliInvocationCache.set(cacheKey, resolution);
      return resolution;
    }
    function toVercelCliInvocation(resolution) {
      return {
        command: resolution.command,
        commandArgs: resolution.commandArgs,
        source: resolution.source
      };
    }
    function clearVercelCliLookupCache2() {
      cliInvocationCache.clear();
    }
    function clearCachedCliInvocation(cwd, pathValue) {
      cliInvocationCache.delete(getCliInvocationCacheKey(cwd, pathValue));
    }
    async function resolveCliInvocation(cwd, pathValue) {
      const localBinSearch = await getLocalBinSearch(cwd);
      const diagnostics = {
        localBinSearch: localBinSearch.diagnostics,
        skippedLocalBins: []
      };
      const resolvedPath = (0, import_envpath.prependPathEntries)(
        pathValue,
        localBinSearch.directories
      );
      for (const command of getVercelCommandNames()) {
        const resolvedCommand = await findCommandInPath(
          command,
          resolvedPath,
          cwd,
          localBinSearch,
          diagnostics
        );
        if (!resolvedCommand) {
          continue;
        }
        if ((0, import_fsutils.isNodeScript)(resolvedCommand.realPath)) {
          return {
            found: true,
            command: process.execPath,
            commandArgs: [resolvedCommand.realPath],
            source: resolvedCommand.source,
            diagnostics
          };
        }
        return {
          found: true,
          command: resolvedCommand.realPath,
          commandArgs: [],
          source: resolvedCommand.source,
          diagnostics
        };
      }
      return { found: false, diagnostics };
    }
    async function findCommandInPath(command, pathValue, cwd, localBinSearch, diagnostics) {
      for (const directory of (0, import_envpath.splitPath)(pathValue)) {
        const candidate = getPathCommandCandidate(directory, command, cwd);
        try {
          const canAccess = await canAccessCommandCandidate(
            candidate,
            localBinSearch,
            diagnostics
          );
          if (canAccess) {
            const resolvedCommand = await resolveCommandCandidate(
              command,
              candidate,
              localBinSearch,
              diagnostics
            );
            if (resolvedCommand) {
              return resolvedCommand;
            }
          }
        } catch {
        }
      }
      return null;
    }
    function getPathCommandCandidate(directory, command, cwd) {
      const candidateDirectory = import_node_path.default.isAbsolute(directory) ? directory : import_node_path.default.resolve(cwd, directory);
      return import_node_path.default.join(candidateDirectory, command);
    }
    async function canAccessCommandCandidate(candidate, localBinSearch, diagnostics) {
      try {
        await (0, import_promises.access)(
          candidate,
          process.platform === "win32" ? import_promises.constants.F_OK : import_promises.constants.F_OK | import_promises.constants.X_OK
        );
        return true;
      } catch (error) {
        if (!(0, import_errutils.isMissingPathError)(error)) {
          await recordInaccessibleLocalBinCandidate(
            candidate,
            error,
            localBinSearch,
            diagnostics
          );
        }
        return false;
      }
    }
    async function recordInaccessibleLocalBinCandidate(candidate, error, localBinSearch, diagnostics) {
      const localBinCandidate = await classifyPathLocalBinCandidate(
        candidate,
        localBinSearch.directories
      );
      if (!localBinCandidate) {
        return;
      }
      recordSkippedLocalBin(
        diagnostics,
        candidate,
        "reason" in localBinCandidate ? localBinCandidate.reason : `local bin is not accessible: ${(0, import_errutils.getErrorMessage)(error)}`
      );
    }
    async function resolveCommandCandidate(command, candidate, localBinSearch, diagnostics) {
      if (!(await (0, import_promises.stat)(candidate)).isFile()) {
        return null;
      }
      const realPath = await (0, import_promises.realpath)(candidate);
      const localBinCandidate = await classifyPathLocalBinCandidate(
        candidate,
        localBinSearch.directories
      );
      if (!localBinCandidate) {
        return { realPath, source: "path" };
      }
      if ("reason" in localBinCandidate) {
        recordSkippedLocalBin(diagnostics, candidate, localBinCandidate.reason);
        return null;
      }
      const localPackageBinResult = await getLocalVercelPackageBin(
        command,
        localBinCandidate.directory
      );
      if ("reason" in localPackageBinResult) {
        recordSkippedLocalBin(diagnostics, candidate, localPackageBinResult.reason);
        return null;
      }
      return { realPath: localPackageBinResult.binPath, source: "local-bin" };
    }
    function recordSkippedLocalBin(diagnostics, candidate, reason) {
      diagnostics.skippedLocalBins.push({ candidate, reason });
    }
    function getVercelCommandNames() {
      const commandBases = ["vercel"];
      if (process.platform !== "win32") {
        return commandBases;
      }
      const extensions = [".cmd", ".exe", ""];
      return commandBases.flatMap(
        (command) => extensions.map((extension) => `${command}${extension}`)
      );
    }
    async function getLocalBinSearch(cwd) {
      const searchRoot = await (0, import_fsutils.getCanonicalPath)(import_node_path.default.resolve(cwd));
      const ancestorSearch = await getAncestorDirectorySearch(searchRoot);
      const skippedNodeModules = [];
      const directories = [];
      for (const directory of ancestorSearch.directories) {
        const nodeModulesDirectory = import_node_path.default.join(directory, "node_modules");
        const parentDirectories = ancestorSearch.stopReason === "project-root-marker" ? (0, import_fsutils.getDirectoriesBetween)(ancestorSearch.stoppedAt, directory) : (0, import_fsutils.getDirectoriesBetween)(directory, searchRoot);
        const skippedReason = await (0, import_safety.getSkippedNodeModulesReason)(
          nodeModulesDirectory,
          parentDirectories
        );
        if (skippedReason) {
          skippedNodeModules.push({
            directory: nodeModulesDirectory,
            reason: skippedReason
          });
          continue;
        }
        directories.push(import_node_path.default.join(nodeModulesDirectory, ".bin"));
      }
      return {
        directories,
        diagnostics: {
          searchRoot,
          stoppedAt: ancestorSearch.stoppedAt,
          stopReason: ancestorSearch.stopReason,
          markerPath: ancestorSearch.markerPath,
          skippedNodeModules
        }
      };
    }
    async function getAncestorDirectorySearch(cwd) {
      const directories = [];
      let current = import_node_path.default.resolve(cwd);
      while (true) {
        directories.push(current);
        const marker = await getProjectRootMarker(current);
        if (marker) {
          return {
            directories,
            stoppedAt: current,
            stopReason: "project-root-marker",
            markerPath: marker.path
          };
        }
        const parent = import_node_path.default.dirname(current);
        if (parent === current) {
          return {
            directories,
            stoppedAt: current,
            stopReason: "filesystem-root"
          };
        }
        current = parent;
      }
    }
    async function getProjectRootMarker(directory) {
      const gitPath = import_node_path.default.join(directory, ".git");
      try {
        await (0, import_promises.stat)(gitPath);
        return { path: gitPath };
      } catch {
      }
      return null;
    }
    async function getLocalBinDirectory(filePath, localBinDirectories) {
      const resolvedFilePath = import_node_path.default.resolve(filePath);
      let canonicalFilePath = resolvedFilePath;
      try {
        canonicalFilePath = import_node_path.default.join(
          await (0, import_promises.realpath)(import_node_path.default.dirname(resolvedFilePath)),
          import_node_path.default.basename(resolvedFilePath)
        );
      } catch {
      }
      for (let localBinDirectory of localBinDirectories) {
        try {
          localBinDirectory = await (0, import_promises.realpath)(localBinDirectory);
        } catch {
        }
        if (canonicalFilePath.startsWith(`${localBinDirectory}${import_node_path.default.sep}`)) {
          return localBinDirectory;
        }
      }
      return null;
    }
    async function getNodeModulesBinDirectory(filePath) {
      const candidateDirectory = import_node_path.default.resolve(import_node_path.default.dirname(filePath));
      const directories = [candidateDirectory];
      try {
        const canonicalDirectory = await (0, import_promises.realpath)(candidateDirectory);
        if (!directories.includes(canonicalDirectory)) {
          directories.push(canonicalDirectory);
        }
      } catch {
      }
      for (const directory of directories) {
        if (import_node_path.default.basename(directory) === ".bin" && import_node_path.default.basename(import_node_path.default.dirname(directory)) === "node_modules") {
          return directory;
        }
      }
      return null;
    }
    async function classifyPathLocalBinCandidate(filePath, localBinDirectories) {
      const localBinDirectory = await getLocalBinDirectory(
        filePath,
        localBinDirectories
      );
      if (localBinDirectory) {
        return { directory: localBinDirectory };
      }
      const nodeModulesBinDirectory = await getNodeModulesBinDirectory(filePath);
      if (!nodeModulesBinDirectory) {
        return null;
      }
      const nodeModulesDirectory = import_node_path.default.dirname(nodeModulesBinDirectory);
      const skippedReason = await (0, import_safety.getSkippedNodeModulesReason)(nodeModulesDirectory);
      if (skippedReason) {
        return { reason: `local node_modules is ${skippedReason}` };
      }
      return { reason: "local bin is outside project lookup boundary" };
    }
    async function getLocalVercelPackageBin(command, localBinDirectory) {
      const commandBase = (0, import_fsutils.getCommandBase)(command);
      const nodeModulesDirectory = import_node_path.default.dirname(localBinDirectory);
      if (commandBase !== "vercel" || import_node_path.default.basename(nodeModulesDirectory) !== "node_modules") {
        return { reason: "not a local vercel bin" };
      }
      try {
        const localPackage = await getLocalVercelPackage(nodeModulesDirectory);
        if ("reason" in localPackage) {
          return localPackage;
        }
        const packageJsonResult = await readLocalVercelPackageJson(
          localPackage.realPackageDirectory
        );
        if ("reason" in packageJsonResult) {
          return packageJsonResult;
        }
        localPackage.packageJson = packageJsonResult.packageJson;
        return await getDeclaredLocalVercelPackageBin(localPackage, commandBase);
      } catch (error) {
        return {
          reason: `could not validate local vercel package: ${(0, import_errutils.getErrorMessage)(error)}`
        };
      }
    }
    async function getLocalVercelPackage(nodeModulesDirectory) {
      const packageDirectory = import_node_path.default.join(nodeModulesDirectory, "vercel");
      const realNodeModulesDirectory = await (0, import_promises.realpath)(nodeModulesDirectory);
      const realPackageDirectory = await (0, import_promises.realpath)(packageDirectory);
      if (!(0, import_fsutils.isSubpath)(realNodeModulesDirectory, realPackageDirectory)) {
        return {
          reason: "local vercel package resolves outside local node_modules"
        };
      }
      const unsafePackageDirectoryReason = await (0, import_safety.getUnsafePackageDirectoryReason)(
        realNodeModulesDirectory,
        realPackageDirectory
      );
      if (unsafePackageDirectoryReason) {
        return {
          reason: `local vercel package is unsafe: ${unsafePackageDirectoryReason}`
        };
      }
      return {
        realNodeModulesDirectory,
        realPackageDirectory,
        packageJson: {}
      };
    }
    async function readLocalVercelPackageJson(realPackageDirectory) {
      const packageJsonPath = import_node_path.default.join(realPackageDirectory, "package.json");
      const realPackageJsonPath = await (0, import_promises.realpath)(packageJsonPath);
      if (!(0, import_fsutils.isSubpath)(realPackageDirectory, realPackageJsonPath)) {
        return { reason: "local vercel package.json resolves outside package" };
      }
      const unsafePackageJsonReason = await (0, import_safety.getUnsafePackageFileReason)(
        realPackageDirectory,
        realPackageJsonPath
      );
      if (unsafePackageJsonReason) {
        return {
          reason: `local vercel package.json is unsafe: ${unsafePackageJsonReason}`
        };
      }
      const packageJson = JSON.parse(
        await (0, import_promises.readFile)(realPackageJsonPath, "utf8")
      );
      if (packageJson.name !== "vercel") {
        return {
          reason: 'local vercel package.json does not have name "vercel"'
        };
      }
      return { packageJson };
    }
    async function getDeclaredLocalVercelPackageBin(localPackage, commandBase) {
      const { packageJson, realNodeModulesDirectory, realPackageDirectory } = localPackage;
      const binTarget = getPackageBinTarget(packageJson, commandBase);
      if (!binTarget) {
        return { reason: "local vercel package does not declare bin.vercel" };
      }
      const declaredBinPath = import_node_path.default.resolve(realPackageDirectory, binTarget);
      const realDeclaredBinPath = await (0, import_promises.realpath)(declaredBinPath);
      if (!(0, import_fsutils.isSubpath)(realPackageDirectory, realDeclaredBinPath)) {
        return { reason: "local vercel package bin resolves outside package" };
      }
      const unsafePackageBinReason = await (0, import_safety.getUnsafePackageBinReason)(
        realNodeModulesDirectory,
        realPackageDirectory,
        realDeclaredBinPath
      );
      if (unsafePackageBinReason) {
        return {
          reason: `local vercel package bin is unsafe: ${unsafePackageBinReason}`
        };
      }
      if (process.platform !== "win32" && !(0, import_fsutils.isNodeScript)(realDeclaredBinPath)) {
        try {
          await (0, import_promises.access)(realDeclaredBinPath, import_promises.constants.F_OK | import_promises.constants.X_OK);
        } catch (error) {
          return {
            reason: `local vercel package bin is not executable: ${(0, import_errutils.getErrorMessage)(error)}`
          };
        }
      }
      return { binPath: realDeclaredBinPath };
    }
    function getPackageBinTarget(packageJson, command) {
      const bin = packageJson.bin;
      if (typeof bin === "string") {
        return command === "vercel" ? bin : null;
      }
      if (bin && typeof bin === "object") {
        const target = bin[command];
        if (typeof target === "string") {
          return target;
        }
      }
      return null;
    }
    function getCliInvocationCacheKey(cwd, pathValue) {
      return `${cwd}\0${pathValue}`;
    }
  }
});

// node_modules/.bun/@vercel+cli-exec@1.0.1/node_modules/@vercel/cli-exec/dist/exec.js
var require_exec = __commonJS({
  "node_modules/.bun/@vercel+cli-exec@1.0.1/node_modules/@vercel/cli-exec/dist/exec.js"(exports, module) {
    "use strict";
    var __create = Object.create;
    var __defProp = Object.defineProperty;
    var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
    var __getOwnPropNames = Object.getOwnPropertyNames;
    var __getProtoOf = Object.getPrototypeOf;
    var __hasOwnProp = Object.prototype.hasOwnProperty;
    var __export = (target, all) => {
      for (var name in all)
        __defProp(target, name, { get: all[name], enumerable: true });
    };
    var __copyProps = (to, from, except, desc) => {
      if (from && typeof from === "object" || typeof from === "function") {
        for (let key of __getOwnPropNames(from))
          if (!__hasOwnProp.call(to, key) && key !== except)
            __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
      }
      return to;
    };
    var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
      // If the importer is in node compatibility mode or this is not an ESM
      // file that has been converted to a CommonJS file using a Babel-
      // compatible transform (i.e. "__esModule" has not been set), then set
      // "default" to the CommonJS "module.exports" for node compatibility.
      isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
      mod
    ));
    var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);
    var exec_exports = {};
    __export(exec_exports, {
      execVercelCli: () => execVercelCli2
    });
    module.exports = __toCommonJS(exec_exports);
    var import_node_path = __toESM(__require("node:path"));
    var import_execa = __toESM(require_execa());
    var import_envpath = require_envpath();
    var import_errors = require_errors();
    var import_lookup = require_lookup();
    async function execVercelCli2(args, options = {}) {
      const cwd = import_node_path.default.resolve(options.cwd ?? process.cwd());
      await (0, import_errors.assertValidCwd)(cwd);
      const env = mergeExecEnv(options.env);
      const pathValue = (0, import_envpath.getEnvPath)(env);
      try {
        return await execResolvedVercelCli(args, options, cwd, env, pathValue);
      } catch (error) {
        if (error instanceof import_errors.VercelCliError && error.code === "VERCEL_CLI_NOT_FOUND") {
          (0, import_lookup.clearCachedCliInvocation)(cwd, pathValue);
          return await execResolvedVercelCli(args, options, cwd, env, pathValue);
        }
        throw error;
      }
    }
    async function execResolvedVercelCli(args, options, cwd, env, pathValue) {
      const invocation = await resolveInvocationOrThrow(cwd, pathValue);
      try {
        const execaOptions = {
          input: options.input,
          stdio: options.stdio,
          stdin: options.stdin,
          stdout: options.stdout,
          stderr: options.stderr,
          timeout: options.timeout,
          cwd,
          env: await prependLocalBinsToEnvPath(cwd, env),
          windowsHide: true
        };
        if (options.signal) {
          execaOptions.signal = options.signal;
        }
        const { stdout, stderr } = await (0, import_execa.default)(
          invocation.command,
          [...invocation.commandArgs, ...args],
          execaOptions
        );
        return { stdout, stderr, invocation };
      } catch (error) {
        throw (0, import_errors.toVercelCliError)(invocation, error);
      }
    }
    async function resolveInvocationOrThrow(cwd, pathValue) {
      const resolution = await (0, import_lookup.resolveCachedCliInvocation)(cwd, pathValue);
      if (!resolution.found) {
        throw new import_errors.VercelCliError({
          code: "VERCEL_CLI_NOT_FOUND",
          message: (0, import_errors.getCliNotFoundMessage)(resolution.diagnostics)
        });
      }
      return (0, import_lookup.toVercelCliInvocation)(resolution);
    }
    function mergeExecEnv(env) {
      if (!env) {
        return process.env;
      }
      return { ...process.env, ...env };
    }
    async function prependLocalBinsToEnvPath(cwd, env = process.env) {
      const localPath = await prependLocalBinsToPath(cwd, (0, import_envpath.getEnvPath)(env));
      return (0, import_envpath.setEnvPath)(
        env,
        (0, import_envpath.prependPathEntries)(localPath, [import_node_path.default.dirname(process.execPath)])
      );
    }
    async function prependLocalBinsToPath(cwd, pathValue = "") {
      return (0, import_envpath.prependPathEntries)(
        pathValue,
        (await (0, import_lookup.getLocalBinSearch)(cwd)).directories
      );
    }
  }
});

// node_modules/.bun/@vercel+cli-exec@1.0.1/node_modules/@vercel/cli-exec/dist/index.js
var require_dist = __commonJS({
  "node_modules/.bun/@vercel+cli-exec@1.0.1/node_modules/@vercel/cli-exec/dist/index.js"(exports, module) {
    "use strict";
    var __defProp = Object.defineProperty;
    var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
    var __getOwnPropNames = Object.getOwnPropertyNames;
    var __hasOwnProp = Object.prototype.hasOwnProperty;
    var __export = (target, all) => {
      for (var name in all)
        __defProp(target, name, { get: all[name], enumerable: true });
    };
    var __copyProps = (to, from, except, desc) => {
      if (from && typeof from === "object" || typeof from === "function") {
        for (let key of __getOwnPropNames(from))
          if (!__hasOwnProp.call(to, key) && key !== except)
            __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
      }
      return to;
    };
    var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);
    var src_exports = {};
    __export(src_exports, {
      VercelCliError: () => import_errors.VercelCliError,
      clearVercelCliLookupCache: () => import_lookup.clearVercelCliLookupCache,
      execVercelCli: () => import_exec.execVercelCli,
      findVercelCli: () => import_lookup.findVercelCli
    });
    module.exports = __toCommonJS(src_exports);
    var import_errors = require_errors();
    var import_exec = require_exec();
    var import_lookup = require_lookup();
  }
});

// node_modules/.bun/@vercel+cli-config@0.4.0/node_modules/@vercel/cli-config/dist/index.js
var require_dist2 = __commonJS({
  "node_modules/.bun/@vercel+cli-config@0.4.0/node_modules/@vercel/cli-config/dist/index.js"(exports, module) {
    "use strict";
    var __create = Object.create;
    var __defProp = Object.defineProperty;
    var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
    var __getOwnPropNames = Object.getOwnPropertyNames;
    var __getProtoOf = Object.getPrototypeOf;
    var __hasOwnProp = Object.prototype.hasOwnProperty;
    var __commonJS2 = (cb, mod) => function() {
      return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
    };
    var __export = (target, all) => {
      for (var name in all) __defProp(target, name, { get: all[name], enumerable: true });
    };
    var __copyProps = (to, from, except, desc) => {
      if (from && typeof from == "object" || typeof from == "function") for (let key of __getOwnPropNames(from)) !__hasOwnProp.call(to, key) && key !== except && __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
      return to;
    };
    var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target, mod));
    var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);
    var require_lib = __commonJS2({ "../../node_modules/.pnpm/os-paths@4.4.0/node_modules/os-paths/src/lib/index.js"(exports2, module2) {
      "use strict";
      var os = __require("os"), paths = __require("path"), isWinOS = /^win/i.test(process.platform);
      function normalize_path(path3) {
        return paths.normalize(paths.join(path3, "."));
      }
      var base = () => {
        let { env } = process, object2 = {};
        return object2.home = () => normalize_path(os.homedir ? os.homedir() : env.HOME), object2.temp = () => normalize_path(os.tmpdir ? os.tmpdir() : env.TMPDIR || env.TEMP || env.TMP), object2;
      }, windows = () => {
        let { env } = process, object2 = {};
        return object2.home = () => normalize_path(os.homedir ? os.homedir() : env.USERPROFILE || paths.join(env.HOMEDRIVE, env.HOMEPATH) || env.HOME), object2.temp = () => normalize_path(os.tmpdir ? os.tmpdir() : env.TEMP || env.TMP || paths.join(env.LOCALAPPDATA || env.SystemRoot || env.windir, "Temp")), object2;
      }, _OSPaths = class __OSPaths {
        constructor() {
          let OSPaths = function() {
            return new __OSPaths();
          };
          this._fn = OSPaths;
          let extension = isWinOS ? windows() : base();
          return Object.keys(extension).forEach((key) => {
            this._fn[key] = extension[key];
          }), this._fn;
        }
      };
      module2.exports = new _OSPaths();
    } });
    var require_lib2 = __commonJS2({ "../../node_modules/.pnpm/xdg-portable@7.3.0/node_modules/xdg-portable/src/lib/index.js"(exports2, module2) {
      "use strict";
      var path3 = __require("path"), osPaths = require_lib(), linux = () => {
        let object2 = {};
        return object2.cache = () => process.env.XDG_CACHE_HOME || path3.join(osPaths.home() || osPaths.temp(), ".cache"), object2.config = () => process.env.XDG_CONFIG_HOME || path3.join(osPaths.home() || osPaths.temp(), ".config"), object2.data = () => process.env.XDG_DATA_HOME || path3.join(osPaths.home() || osPaths.temp(), ".local", "share"), object2.runtime = () => process.env.XDG_RUNTIME_DIR || void 0, object2.state = () => process.env.XDG_STATE_HOME || path3.join(osPaths.home() || osPaths.temp(), ".local", "state"), object2;
      }, macos = () => {
        let object2 = {};
        return object2.cache = () => process.env.XDG_CACHE_HOME || path3.join(path3.join(osPaths.home() || osPaths.temp(), "Library"), "Caches"), object2.config = () => process.env.XDG_CONFIG_HOME || path3.join(path3.join(osPaths.home() || osPaths.temp(), "Library"), "Preferences"), object2.data = () => process.env.XDG_DATA_HOME || path3.join(path3.join(osPaths.home() || osPaths.temp(), "Library"), "Application Support"), object2.runtime = () => process.env.XDG_RUNTIME_DIR || void 0, object2.state = () => process.env.XDG_STATE_HOME || path3.join(path3.join(osPaths.home() || osPaths.temp(), "Library"), "State"), object2;
      }, windows = () => {
        let object2 = {};
        return object2.cache = () => {
          let localAppData = process.env.LOCALAPPDATA || path3.join(osPaths.home() || osPaths.temp(), "AppData", "Local");
          return process.env.XDG_CACHE_HOME || path3.join(localAppData, "xdg.cache");
        }, object2.config = () => {
          let appData = process.env.APPDATA || path3.join(osPaths.home() || osPaths.temp(), "AppData", "Roaming");
          return process.env.XDG_CONFIG_HOME || path3.join(appData, "xdg.config");
        }, object2.data = () => {
          let appData = process.env.APPDATA || path3.join(osPaths.home() || osPaths.temp(), "AppData", "Roaming");
          return process.env.XDG_DATA_HOME || path3.join(appData, "xdg.data");
        }, object2.runtime = () => process.env.XDG_RUNTIME_DIR || void 0, object2.state = () => {
          let localAppData = process.env.LOCALAPPDATA || path3.join(osPaths.home() || osPaths.temp(), "AppData", "Local");
          return process.env.XDG_STATE_HOME || path3.join(localAppData, "xdg.state");
        }, object2;
      }, _XDGPortable = () => {
        let XDGPortable = function() {
          return _XDGPortable();
        }, extension = {};
        return /^darwin$/i.test(process.platform) ? extension = macos() : /^win/i.test(process.platform) ? extension = windows() : extension = linux(), extension.configDirs = () => {
          let dirs = [];
          return dirs.push(extension.config()), process.env.XDG_CONFIG_DIRS && dirs.push(...process.env.XDG_CONFIG_DIRS.split(path3.delimiter)), dirs;
        }, extension.dataDirs = () => {
          let dirs = [];
          return dirs.push(extension.data()), process.env.XDG_DATA_DIRS && dirs.push(...process.env.XDG_DATA_DIRS.split(path3.delimiter)), dirs;
        }, Object.keys(extension).forEach((key) => {
          XDGPortable[key] = extension[key];
        }), XDGPortable;
      };
      module2.exports = _XDGPortable();
    } });
    var require_xdg_app_paths = __commonJS2({ "../../node_modules/.pnpm/xdg-app-paths@5.1.0/node_modules/xdg-app-paths/index.js"(exports2, module2) {
      "use strict";
      var path3 = __require("path"), os = __require("os"), xdg = require_lib2(), isWinOS = /^win/i.test(process.platform);
      function _normalizeOptions(options, isolated) {
        if (options = options || {}, typeof options != "object" && (options = { isolated: options }), options.isolated = options.isolated === void 0 || options.isolated === null ? isolated : options.isolated, typeof options.isolated != "boolean") throw new TypeError(`Expected boolean for "isolated" argument, got ${typeof options.isolated}`);
        return options;
      }
      var base = (name, isolated) => {
        let object2 = {};
        return object2.cache = (options = { isolated: null }) => (options = _normalizeOptions(options, isolated), path3.join(xdg.cache(), options.isolated ? name : "")), object2.config = (options = { isolated: null }) => (options = _normalizeOptions(options, isolated), path3.join(xdg.config(), options.isolated ? name : "")), object2.data = (options = { isolated: null }) => (options = _normalizeOptions(options, isolated), path3.join(xdg.data(), options.isolated ? name : "")), object2.runtime = (options = { isolated: null }) => (options = _normalizeOptions(options, isolated), xdg.runtime() ? path3.join(xdg.runtime(), options.isolated ? name : "") : void 0), object2.state = (options = { isolated: null }) => (options = _normalizeOptions(options, isolated), path3.join(xdg.state(), options.isolated ? name : "")), object2.configDirs = (options = { isolated: null }) => (options = _normalizeOptions(options, isolated), xdg.configDirs().map((s) => path3.join(s, options.isolated ? name : ""))), object2.dataDirs = (options = { isolated: null }) => (options = _normalizeOptions(options, isolated), xdg.dataDirs().map((s) => path3.join(s, options.isolated ? name : ""))), object2;
      }, windows = (name, isolated) => {
        let { env } = process, homedir2 = os.homedir(), tmpdir = os.tmpdir(), appData = env.APPDATA || path3.join(homedir2 || tmpdir, "AppData", "Roaming"), localAppData = env.LOCALAPPDATA || path3.join(homedir2 || tmpdir, "AppData", "Local"), object2 = {};
        return object2.cache = (options = { isolated: null }) => (options = _normalizeOptions(options, isolated), !options.isolated || env.XDG_CACHE_HOME ? path3.join(xdg.cache(), options.isolated ? name : "") : path3.join(localAppData, options.isolated ? name : "", "Cache")), object2.config = (options = { isolated: null }) => (options = _normalizeOptions(options, isolated), !options.isolated || env.XDG_CONFIG_HOME ? path3.join(xdg.config(), options.isolated ? name : "") : path3.join(appData, options.isolated ? name : "", "Config")), object2.data = (options = { isolated: null }) => (options = _normalizeOptions(options, isolated), !options.isolated || env.XDG_DATA_HOME ? path3.join(xdg.data(), options.isolated ? name : "") : path3.join(appData, options.isolated ? name : "", "Data")), object2.runtime = (options = { isolated: null }) => (options = _normalizeOptions(options, isolated), xdg.runtime() ? path3.join(xdg.runtime(), options.isolated ? name : "") : void 0), object2.state = (options = { isolated: null }) => (options = _normalizeOptions(options, isolated), !options.isolated || env.XDG_STATE_HOME ? path3.join(xdg.state(), options.isolated ? name : "") : path3.join(localAppData, options.isolated ? name : "", "State")), object2.configDirs = (options = { isolated: null }) => {
          options = _normalizeOptions(options, isolated);
          let dirs = [object2.config(options)];
          return env.XDG_CONFIG_DIRS && dirs.push(...env.XDG_CONFIG_DIRS.split(path3.delimiter).map((s) => path3.join(s, options.isolated ? name : ""))), dirs;
        }, object2.dataDirs = (options = { isolated: null }) => {
          options = _normalizeOptions(options, isolated);
          let dirs = [object2.data(options)];
          return env.XDG_DATA_DIRS && dirs.push(...env.XDG_DATA_DIRS.split(path3.delimiter).map((s) => path3.join(s, options.isolated ? name : ""))), dirs;
        }, object2;
      }, _XDGAppPaths = class __XDGAppPaths {
        constructor(options = { name: null, suffix: null, isolated: true }) {
          let XDGAppPaths = function(options2 = { name: null, suffix: null, isolated: true }) {
            return new __XDGAppPaths(options2);
          };
          this._fn = XDGAppPaths, options = options || {}, typeof options != "object" && (options = { name: options });
          let name = options.name || "";
          if (typeof name != "string") throw new TypeError(`Expected string for "name" argument, got ${typeof name}`);
          let suffix = options.suffix || "";
          if (typeof suffix != "string") throw new TypeError(`Expected string for "suffix" argument, got ${typeof suffix}`);
          let isolated = options.isolated === void 0 || options.isolated === null ? true : options.isolated;
          if (typeof isolated != "boolean") throw new TypeError(`Expected boolean for "isolated" argument, got ${typeof isolated}`);
          name || (name = path3.parse(process.pkg ? process.execPath : __require.main ? __require.main.filename : process.argv[0]).name), suffix && (name += suffix), this._fn.$name = () => name, this._fn.$isolated = () => isolated;
          let extension = isWinOS ? windows(name, isolated) : base(name, isolated);
          return Object.keys(extension).forEach((key) => {
            this._fn[key] = extension[key];
          }), this._fn;
        }
      };
      module2.exports = new _XDGAppPaths();
    } });
    var src_exports = {};
    __export(src_exports, { CRED_STORAGE_CONFIG_VALUES: () => CRED_STORAGE_CONFIG_VALUES, CRED_STORAGE_VALUES: () => CRED_STORAGE_VALUES, DEFAULT_CRED_STORAGE: () => DEFAULT_CRED_STORAGE, authConfigHasUsableTokenData: () => authConfigHasUsableTokenData, authConfigSchema: () => authConfigSchema2, credStorageSchema: () => credStorageSchema2, defaultAuthConfig: () => defaultAuthConfig, defaultGlobalConfig: () => defaultGlobalConfig, deleteAuthConfig: () => deleteAuthConfig, deleteAuthConfigFile: () => deleteAuthConfigFile, getAuthConfigFilePath: () => getAuthConfigFilePath, getCachePath: () => getCachePath, getConfigFilePath: () => getConfigFilePath, getDataPath: () => getDataPath, getDefaultAuthConfig: () => getDefaultAuthConfig, getDpopAuthConfigFilePath: () => getDpopAuthConfigFilePath, getGlobalPathConfig: () => getGlobalPathConfig, getLikelyEffectiveCredStorage: () => getLikelyEffectiveCredStorage, globalConfigSchema: () => globalConfigSchema2, guidanceConfigSchema: () => guidanceConfigSchema2, parseAuthConfig: () => parseAuthConfig, parseAuthFileConfig: () => parseAuthFileConfig, parseGlobalConfig: () => parseGlobalConfig, readAuthConfig: () => readAuthConfig, readAuthConfigFile: () => readAuthConfigFile, readAuthFileConfig: () => readAuthFileConfig, readConfigFile: () => readConfigFile, readGlobalConfigFile: () => readGlobalConfigFile, telemetryConfigSchema: () => telemetryConfigSchema2, tryReadAuthConfig: () => tryReadAuthConfig, updatesConfigSchema: () => updatesConfigSchema2, writeAuthConfig: () => writeAuthConfig, writeAuthConfigFile: () => writeAuthConfigFile, writeConfigFile: () => writeConfigFile, writeGlobalConfigFile: () => writeGlobalConfigFile });
    module.exports = __toCommonJS(src_exports);
    var CRED_STORAGE_CONFIG_VALUES = ["auto", "file", "keyring"];
    var CRED_STORAGE_VALUES = CRED_STORAGE_CONFIG_VALUES.filter((storage) => storage !== "auto");
    var DEFAULT_CRED_STORAGE = "file";
    var util_exports = {};
    __export(util_exports, { BIGINT_FORMAT_RANGES: () => BIGINT_FORMAT_RANGES, CONSTANT_CATCH: () => CONSTANT_CATCH, Class: () => Class, NUMBER_FORMAT_RANGES: () => NUMBER_FORMAT_RANGES, aborted: () => aborted, allowsEval: () => allowsEval, assert: () => assert, assertEqual: () => assertEqual, assertIs: () => assertIs, assertNever: () => assertNever, assertNotEqual: () => assertNotEqual, assignProp: () => assignProp, attachSchema: () => attachSchema, base64ToUint8Array: () => base64ToUint8Array, base64urlToUint8Array: () => base64urlToUint8Array, cached: () => cached, captureStackTrace: () => captureStackTrace, cleanEnum: () => cleanEnum, cleanRegex: () => cleanRegex, clone: () => clone, cloneDef: () => cloneDef, codePointLength: () => codePointLength, constantCatch: () => constantCatch, createTransparentProxy: () => createTransparentProxy, defineLazy: () => defineLazy, defineLazyInternal: () => defineLazyInternal, derived: () => derived, esc: () => esc, escapeRegex: () => escapeRegex, explicitlyAborted: () => explicitlyAborted, extend: () => extend, finalizeIssue: () => finalizeIssue, floatSafeRemainder: () => floatSafeRemainder, getElementAtPath: () => getElementAtPath, getEnumValues: () => getEnumValues, getLengthableOrigin: () => getLengthableOrigin, getParsedType: () => getParsedType, getSizableOrigin: () => getSizableOrigin, hexToUint8Array: () => hexToUint8Array, hide: () => hide, installLazyProp: () => installLazyProp, isObject: () => isObject, isPlainObject: () => isPlainObject, issue: () => issue, joinValues: () => joinValues, jsonStringifyReplacer: () => jsonStringifyReplacer, members: () => members, merge: () => merge, mergeDefs: () => mergeDefs, normalizeParams: () => normalizeParams, nullish: () => nullish, numKeys: () => numKeys, objectClone: () => objectClone, omit: () => omit, optionalKeys: () => optionalKeys, own: () => own, parsedType: () => parsedType, partial: () => partial, pick: () => pick, prefixIssues: () => prefixIssues, primitiveTypes: () => primitiveTypes, promiseAllObject: () => promiseAllObject, propertyKeyTypes: () => propertyKeyTypes, randomString: () => randomString, rawShape: () => rawShape, required: () => required, safeExtend: () => safeExtend, shallowClone: () => shallowClone, sizeCaps: () => sizeCaps, slugify: () => slugify, stringifyPrimitive: () => stringifyPrimitive, toZod: () => toZod, uint8ArrayToBase64: () => uint8ArrayToBase64, uint8ArrayToBase64url: () => uint8ArrayToBase64url, uint8ArrayToHex: () => uint8ArrayToHex, unwrapMessage: () => unwrapMessage });
    function assertEqual(val) {
      return val;
    }
    function assertNotEqual(val) {
      return val;
    }
    function toZod() {
      return (schema) => schema;
    }
    function assertIs(_arg) {
    }
    function assertNever(_x) {
      throw new Error("Unexpected value in exhaustive check");
    }
    function assert(_) {
    }
    function getEnumValues(entries) {
      let numericValues = Object.values(entries).filter((v) => typeof v == "number");
      return Object.entries(entries).filter(([k, _]) => numericValues.indexOf(+k) === -1).map(([_, v]) => v);
    }
    function joinValues(array2, separator = "|") {
      return array2.map((val) => stringifyPrimitive(val)).join(separator);
    }
    function jsonStringifyReplacer(_, value) {
      return typeof value == "bigint" ? value.toString() : value;
    }
    var Cached = class {
      constructor(getter) {
        this._getter = getter, this._value = void 0;
      }
      get value() {
        let getter = this._getter;
        return getter !== void 0 && (this._value = getter(), this._getter = void 0), this._value;
      }
    };
    function cached(getter) {
      return new Cached(getter);
    }
    function nullish(input) {
      return input == null;
    }
    function cleanRegex(source) {
      let start = source.startsWith("^") ? 1 : 0, end = source.endsWith("$") ? source.length - 1 : source.length;
      return source.slice(start, end);
    }
    function floatSafeRemainder(val, step) {
      let ratio = val / step, roundedRatio = Math.round(ratio), tolerance = 4 * Number.EPSILON * Math.max(Math.abs(ratio), 1);
      return Math.abs(ratio - roundedRatio) < tolerance ? 0 : ratio - roundedRatio;
    }
    var EVALUATING = /* @__PURE__ */ Symbol("evaluating");
    function defineLazy(object2, key, getter) {
      let value;
      Object.defineProperty(object2, key, { get() {
        if (value !== EVALUATING) return value === void 0 && (value = EVALUATING, value = getter()), value;
      }, set(v) {
        Object.defineProperty(object2, key, { value: v });
      }, configurable: true });
    }
    function objectClone(obj) {
      return Object.create(Object.getPrototypeOf(obj), Object.getOwnPropertyDescriptors(obj));
    }
    function assignProp(target, prop, value) {
      Object.defineProperty(target, prop, { value, writable: true, enumerable: true, configurable: true });
    }
    function rawShape(def) {
      let desc = Object.getOwnPropertyDescriptor(def, "shape");
      return desc?.get ? desc.get.raw : desc?.value;
    }
    function sourceShape(schema) {
      return rawShape(schema._zod.def) ?? schema._zod.def.shape;
    }
    function deferProp(target, key, getter) {
      Object.defineProperty(target, key, { get() {
        let value = getter();
        return assignProp(this, key, value), value;
      }, enumerable: true, configurable: true });
    }
    function putProp(target, key, value) {
      key in target ? assignProp(target, key, value) : target[key] = value;
    }
    function mirrorShape(target, source, keys, wrap) {
      let raw = sourceShape(source);
      for (let key of keys) {
        let desc = Object.getOwnPropertyDescriptor(raw, key);
        desc.enumerable && (desc.get ? deferProp(target, key, () => {
          let value = source._zod.def.shape[key];
          return wrap ? wrap(value, key) : value;
        }) : putProp(target, key, wrap ? wrap(desc.value, key) : desc.value));
      }
    }
    function mirrorProps(target, source) {
      for (let key of Reflect.ownKeys(source)) {
        let desc = Object.getOwnPropertyDescriptor(source, key);
        desc.enumerable && (desc.get ? deferProp(target, key, () => source[key]) : putProp(target, key, desc.value));
      }
    }
    function mergeDefs(...defs) {
      let mergedDescriptors = {};
      for (let def of defs) {
        let descriptors = Object.getOwnPropertyDescriptors(def);
        Object.assign(mergedDescriptors, descriptors);
      }
      return Object.defineProperties({}, mergedDescriptors);
    }
    function cloneDef(schema) {
      return mergeDefs(schema._zod.def);
    }
    function getElementAtPath(obj, path3) {
      return path3 ? path3.reduce((acc, key) => acc?.[key], obj) : obj;
    }
    function promiseAllObject(promisesObj) {
      let keys = Object.keys(promisesObj), promises = keys.map((key) => promisesObj[key]);
      return Promise.all(promises).then((results) => {
        let resolvedObj = {};
        for (let i = 0; i < keys.length; i++) resolvedObj[keys[i]] = results[i];
        return resolvedObj;
      });
    }
    function randomString(length = 10) {
      let chars = "abcdefghijklmnopqrstuvwxyz", str = "";
      for (let i = 0; i < length; i++) str += chars[Math.floor(Math.random() * chars.length)];
      return str;
    }
    function esc(str) {
      return JSON.stringify(str);
    }
    function slugify(input) {
      return input.toLowerCase().trim().replace(/[^\w\s-]/g, "").replace(/[\s_-]+/g, "-").replace(/^-+|-+$/g, "");
    }
    var captureStackTrace = "captureStackTrace" in Error ? Error.captureStackTrace : (..._args) => {
    };
    function isObject(data) {
      return typeof data == "object" && data !== null && !Array.isArray(data);
    }
    var allowsEval = cached(() => {
      if (globalConfig.jitless || typeof navigator < "u" && navigator?.userAgent?.includes("Cloudflare")) return false;
      try {
        let F = Function;
        return new F(""), true;
      } catch {
        return false;
      }
    });
    function isPlainObject(o) {
      if (isObject(o) === false) return false;
      let ctor = o.constructor;
      if (ctor === void 0 || typeof ctor != "function") return true;
      let prot = ctor.prototype;
      return !(isObject(prot) === false || Object.prototype.hasOwnProperty.call(prot, "isPrototypeOf") === false);
    }
    function shallowClone(o) {
      return isPlainObject(o) ? { ...o } : Array.isArray(o) ? [...o] : o instanceof Map ? new Map(o) : o instanceof Set ? new Set(o) : o;
    }
    function numKeys(data) {
      let keyCount = 0;
      for (let key in data) Object.prototype.hasOwnProperty.call(data, key) && keyCount++;
      return keyCount;
    }
    var getParsedType = (data) => {
      let t = typeof data;
      switch (t) {
        case "undefined":
          return "undefined";
        case "string":
          return "string";
        case "number":
          return Number.isNaN(data) ? "nan" : "number";
        case "boolean":
          return "boolean";
        case "function":
          return "function";
        case "bigint":
          return "bigint";
        case "symbol":
          return "symbol";
        case "object":
          return Array.isArray(data) ? "array" : data === null ? "null" : data.then && typeof data.then == "function" && data.catch && typeof data.catch == "function" ? "promise" : typeof Map < "u" && data instanceof Map ? "map" : typeof Set < "u" && data instanceof Set ? "set" : typeof Date < "u" && data instanceof Date ? "date" : typeof File < "u" && data instanceof File ? "file" : "object";
        default:
          throw new Error(`Unknown data type: ${t}`);
      }
    };
    var propertyKeyTypes = /* @__PURE__ */ new Set(["string", "number", "symbol"]);
    var primitiveTypes = /* @__PURE__ */ new Set(["string", "number", "bigint", "boolean", "symbol", "undefined"]);
    function escapeRegex(str) {
      return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    }
    function clone(inst, def, params) {
      let cl = new inst._zod.constr(def ?? inst._zod.def);
      return (!def || params?.parent) && (cl._zod.parent = inst), cl;
    }
    function normalizeParams(_params) {
      let params = _params;
      if (!params) return {};
      if (typeof params == "string") return { error: () => params };
      if (params?.message !== void 0) {
        if (params?.error !== void 0) throw new Error("Cannot specify both `message` and `error` params");
        params.error = params.message;
      }
      return delete params.message, typeof params.error == "string" ? { ...params, error: () => params.error } : params;
    }
    function createTransparentProxy(getter) {
      let target;
      return new Proxy({}, { get(_, prop, receiver) {
        return target ?? (target = getter()), Reflect.get(target, prop, receiver);
      }, set(_, prop, value, receiver) {
        return target ?? (target = getter()), Reflect.set(target, prop, value, receiver);
      }, has(_, prop) {
        return target ?? (target = getter()), Reflect.has(target, prop);
      }, deleteProperty(_, prop) {
        return target ?? (target = getter()), Reflect.deleteProperty(target, prop);
      }, ownKeys(_) {
        return target ?? (target = getter()), Reflect.ownKeys(target);
      }, getOwnPropertyDescriptor(_, prop) {
        return target ?? (target = getter()), Reflect.getOwnPropertyDescriptor(target, prop);
      }, defineProperty(_, prop, descriptor) {
        return target ?? (target = getter()), Reflect.defineProperty(target, prop, descriptor);
      } });
    }
    function stringifyPrimitive(value) {
      return typeof value == "bigint" ? value.toString() + "n" : typeof value == "string" ? `"${value}"` : `${value}`;
    }
    function optionalKeys(shape) {
      return Object.keys(shape).filter((k) => shape[k]._zod.optin !== void 0 && shape[k]._zod.optout === "optional");
    }
    var NUMBER_FORMAT_RANGES = (() => ({ safeint: [Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER], int32: [-2147483648, 2147483647], uint32: [0, 4294967295], float32: [-34028234663852886e22, 34028234663852886e22], float64: [-Number.MAX_VALUE, Number.MAX_VALUE] }))();
    var BIGINT_FORMAT_RANGES = { int64: [BigInt("-9223372036854775808"), BigInt("9223372036854775807")], uint64: [BigInt(0), BigInt("18446744073709551615")] };
    function pick(schema, mask) {
      let currDef = schema._zod.def, checks = currDef.checks;
      if (checks && checks.length > 0) throw new Error(".pick() cannot be used on object schemas containing refinements");
      let newShape = {};
      return mirrorShape(newShape, schema, maskedKeys(schema, mask)), clone(schema, mergeDefs(currDef, { shape: newShape, checks: [] }));
    }
    function maskedKeys(schema, mask) {
      let raw = sourceShape(schema), keys = [];
      for (let key of Reflect.ownKeys(mask)) {
        if (!Object.getOwnPropertyDescriptor(raw, key)?.enumerable) throw new Error(`Unrecognized key: "${String(key)}"`);
        mask[key] && keys.push(key);
      }
      return keys;
    }
    function omit(schema, mask) {
      let currDef = schema._zod.def, checks = currDef.checks;
      if (checks && checks.length > 0) throw new Error(".omit() cannot be used on object schemas containing refinements");
      let omitted = new Set(maskedKeys(schema, mask)), newShape = {};
      return mirrorShape(newShape, schema, Reflect.ownKeys(sourceShape(schema)).filter((key) => !omitted.has(key))), clone(schema, mergeDefs(currDef, { shape: newShape, checks: [] }));
    }
    function extend(schema, shape) {
      if (!isPlainObject(shape)) throw new Error("Invalid input to extend: expected a plain object");
      let checks = schema._zod.def.checks;
      if (checks && checks.length > 0) {
        let existingShape = sourceShape(schema);
        for (let key of Reflect.ownKeys(shape)) if (Object.getOwnPropertyDescriptor(existingShape, key) !== void 0) throw new Error("Cannot overwrite keys on object schemas containing refinements. Use `.safeExtend()` instead.");
      }
      return clone(schema, mergeDefs(schema._zod.def, { shape: extended(schema, shape) }));
    }
    function extended(schema, shape) {
      let newShape = {};
      return mirrorShape(newShape, schema, Reflect.ownKeys(sourceShape(schema))), mirrorProps(newShape, shape), newShape;
    }
    function safeExtend(schema, shape) {
      if (!isPlainObject(shape)) throw new Error("Invalid input to safeExtend: expected a plain object");
      return clone(schema, mergeDefs(schema._zod.def, { shape: extended(schema, shape) }));
    }
    function merge(a, b) {
      if (!b?._zod?.def) throw new Error("Invalid input to merge: expected an object schema. To merge a plain shape, use `.extend()`.");
      if (a._zod.def.checks?.length) throw new Error(".merge() cannot be used on object schemas containing refinements. Use .safeExtend() instead.");
      let newShape = {};
      mirrorShape(newShape, a, Reflect.ownKeys(sourceShape(a))), mirrorShape(newShape, b, Reflect.ownKeys(sourceShape(b)));
      let def = mergeDefs(a._zod.def, { shape: newShape, get catchall() {
        return b._zod.def.catchall;
      }, checks: b._zod.def.checks ?? [] });
      return clone(a, def);
    }
    function partial(Class2, schema, mask, name = "partial") {
      let checks = schema._zod.def.checks;
      if (checks && checks.length > 0) throw new Error(`.${name}() cannot be used on object schemas containing refinements`);
      let selected = mask ? new Set(maskedKeys(schema, mask)) : void 0, newShape = {};
      return mirrorShape(newShape, schema, Reflect.ownKeys(sourceShape(schema)), Class2 && ((value, key) => selected && !selected.has(key) ? value : new Class2({ type: "optional", innerType: value }))), clone(schema, mergeDefs(schema._zod.def, { shape: newShape, checks: [] }));
    }
    function required(Class2, schema, mask) {
      let selected = mask ? new Set(maskedKeys(schema, mask)) : void 0, newShape = {};
      return mirrorShape(newShape, schema, Reflect.ownKeys(sourceShape(schema)), (value, key) => selected && !selected.has(key) ? value : new Class2({ type: "nonoptional", innerType: value })), clone(schema, mergeDefs(schema._zod.def, { shape: newShape }));
    }
    function aborted(x, startIndex = 0) {
      if (x.aborted === true) return true;
      for (let i = startIndex; i < x.issues.length; i++) if (x.issues[i]?.continue !== true) return true;
      return false;
    }
    function explicitlyAborted(x, startIndex = 0) {
      if (x.aborted === true) return true;
      for (let i = startIndex; i < x.issues.length; i++) if (x.issues[i]?.continue === false) return true;
      return false;
    }
    function prefixIssues(path3, issues) {
      return issues.map((iss) => {
        var _a3;
        return (_a3 = iss).path ?? (_a3.path = []), iss.path.unshift(path3), iss;
      });
    }
    function unwrapMessage(message) {
      return typeof message == "string" ? message : message?.message;
    }
    function sizeCaps(defChecks) {
      let caps = [];
      for (let ch of defChecks ?? []) {
        let d = ch._zod.def;
        if (!/_(length|size)$|_equals$/.test(d.check)) break;
        let max = d.maximum ?? d.length ?? d.size;
        max >= 0 && caps.push([max, ch]);
      }
      return caps;
    }
    function attachSchema(issues, start, inst) {
      var _a3;
      for (let i = start; i < issues.length; i++) (_a3 = issues[i]).schema ?? (_a3.schema = inst);
    }
    function finalizeIssue(iss, ctx, config2) {
      var _a3;
      let traits = iss.inst?._zod?.traits;
      traits?.has("$ZodType") && (traits.has("$ZodCheck") ? (_a3 = iss).schema ?? (_a3.schema = iss.inst) : iss.schema = iss.inst);
      let schemaError = iss.schema !== iss.inst ? iss.schema?._zod.def?.error : void 0, message = iss.message ? iss.message : unwrapMessage(iss.inst?._zod.def?.error?.(iss)) ?? unwrapMessage(schemaError?.(iss)) ?? unwrapMessage(ctx?.error?.(iss)) ?? unwrapMessage(config2.customError?.(iss)) ?? unwrapMessage(config2.localeError?.(iss)) ?? "Invalid input", full = {};
      for (let k of Object.keys(iss)) k === "inst" || k === "schema" || k === "continue" || k === "input" || k === "__proto__" || (full[k] = iss[k]);
      return full.path ?? (full.path = []), full.message = message, ctx?.reportInput && (full.input = iss.input), full;
    }
    function getSizableOrigin(input) {
      return input instanceof Set ? "set" : input instanceof Map ? "map" : input instanceof File ? "file" : "unknown";
    }
    var highSurrogate = /[\uD800-\uDBFF]/;
    function codePointLength(str) {
      let units = str.length;
      if (!highSurrogate.test(str)) return units;
      let count = units;
      for (let i = 0; i < units - 1; i++) (str.charCodeAt(i) & 64512) === 55296 && (str.charCodeAt(i + 1) & 64512) === 56320 && (count--, i++);
      return count;
    }
    function getLengthableOrigin(input) {
      return Array.isArray(input) ? "array" : typeof input == "string" ? "string" : "unknown";
    }
    function parsedType(data) {
      let t = typeof data;
      switch (t) {
        case "number":
          return Number.isNaN(data) ? "nan" : "number";
        case "object": {
          if (data === null) return "null";
          if (Array.isArray(data)) return "array";
          let obj = data;
          if (obj && Object.getPrototypeOf(obj) !== Object.prototype && "constructor" in obj && obj.constructor) return obj.constructor.name;
        }
      }
      return t;
    }
    function issue(...args) {
      let [iss, input, inst] = args;
      return typeof iss == "string" ? { message: iss, code: "custom", input, inst } : { ...iss };
    }
    function cleanEnum(obj) {
      return Object.entries(obj).filter(([k, _]) => Number.isNaN(Number.parseInt(k, 10))).map((el) => el[1]);
    }
    function base64ToUint8Array(base642) {
      let binaryString = atob(base642), bytes = new Uint8Array(binaryString.length);
      for (let i = 0; i < binaryString.length; i++) bytes[i] = binaryString.charCodeAt(i);
      return bytes;
    }
    function uint8ArrayToBase64(bytes) {
      let binaryString = "";
      for (let i = 0; i < bytes.length; i++) binaryString += String.fromCharCode(bytes[i]);
      return btoa(binaryString);
    }
    function base64urlToUint8Array(base64url2) {
      let base642 = base64url2.replace(/-/g, "+").replace(/_/g, "/"), padding = "=".repeat((4 - base642.length % 4) % 4);
      return base64ToUint8Array(base642 + padding);
    }
    function uint8ArrayToBase64url(bytes) {
      return uint8ArrayToBase64(bytes).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
    }
    function hexToUint8Array(hex) {
      let cleanHex = hex.replace(/^0x/, "");
      if (cleanHex.length % 2 !== 0) throw new Error("Invalid hex string length");
      let bytes = new Uint8Array(cleanHex.length / 2);
      for (let i = 0; i < cleanHex.length; i += 2) bytes[i / 2] = Number.parseInt(cleanHex.slice(i, i + 2), 16);
      return bytes;
    }
    function uint8ArrayToHex(bytes) {
      return Array.from(bytes).map((b) => b.toString(16).padStart(2, "0")).join("");
    }
    var Class = class {
      constructor(..._args) {
      }
    };
    function members(proto, table) {
      for (let key in table) {
        let desc = Object.getOwnPropertyDescriptor(table, key);
        desc.get ? Object.defineProperty(proto, key, { ...desc, enumerable: false }) : defineBound(proto, key, desc.value);
      }
    }
    function own(inst, key, value, enumerable = true) {
      return Object.defineProperty(inst, key, { configurable: true, writable: true, enumerable, value }), value;
    }
    function hide(inst, key, value) {
      return own(inst, key, value, false);
    }
    function derived(computes, table) {
      for (let key in computes) {
        let compute = computes[key];
        Object.defineProperty(table, key, { configurable: true, enumerable: true, get() {
          return own(this, key, compute(this));
        }, set(value) {
          own(this, key, value);
        } });
      }
      return table;
    }
    function defineBound(proto, key, fn) {
      Object.defineProperty(proto, key, { configurable: true, get() {
        return this == null ? fn : own(this, key, fn.bind(this));
      }, set(value) {
        own(this, key, value);
      } });
    }
    function claim(inst, sentinel) {
      let proto = Object.getPrototypeOf(inst);
      return sentinel in proto ? void 0 : proto;
    }
    var installing;
    var broke = false;
    var breaker = { configurable: true, get() {
      broke = true;
    } };
    function defineLazyInternal(inst, key, compute) {
      let proto = Object.getPrototypeOf(inst._zod);
      if (key in proto && installing !== inst._zod) {
        installing = void 0;
        return;
      }
      installing = inst._zod, Object.defineProperty(proto, key, { configurable: true, get() {
        Object.defineProperty(this, key, breaker);
        let outer = broke;
        broke = false;
        try {
          let value = compute(this);
          return broke ? delete this[key] : Object.defineProperty(this, key, { configurable: true, writable: true, value }), broke = broke || outer, value;
        } catch (err) {
          throw delete this[key], broke = broke || outer, err;
        }
      }, set(value) {
        Object.defineProperty(this, key, { configurable: true, writable: true, value });
      } });
    }
    function installLazyProp(inst, key, make, enumerable) {
      let proto = claim(inst, key);
      proto && Object.defineProperty(proto, key, { configurable: true, get() {
        let desc = { configurable: true, writable: true, enumerable, value: void 0 };
        return Object.defineProperty(this, key, desc), desc.value = make(this), Object.defineProperty(this, key, desc), desc.value;
      }, set(value) {
        Object.defineProperty(this, key, { configurable: true, writable: true, enumerable, value });
      } });
    }
    var CONSTANT_CATCH = "~constantCatch";
    function constantCatch(value) {
      let fn = () => value;
      return fn[CONSTANT_CATCH] = true, fn;
    }
    var _a;
    var _zodDesc = { value: void 0, enumerable: false };
    var _E = "captureStackTrace" in Error ? Error : null;
    function newError(Definition) {
      let E = _E;
      if (E) {
        let saved = E.stackTraceLimit;
        if (typeof saved == "number") {
          try {
            E.stackTraceLimit = 0;
          } catch {
            return _E = null, new Definition();
          }
          try {
            return new Definition();
          } finally {
            E.stackTraceLimit = saved;
          }
        }
      }
      return new Definition();
    }
    function $constructor(name, initializer3, proto, params) {
      let zodProto = {};
      function Internals(def) {
        this.def = def, this.constr = _, this.traits = /* @__PURE__ */ new Set();
      }
      Internals.prototype = zodProto;
      let protoMembers = proto, initialized = protoMembers && /* @__PURE__ */ new WeakSet();
      function init(inst, def) {
        if (inst._zod) {
          if (inst._zod.traits.has(name)) return;
        } else {
          _zodDesc.value = new Internals(def);
          try {
            Object.defineProperty(inst, "_zod", _zodDesc);
          } finally {
            _zodDesc.value = void 0;
          }
        }
        if (inst._zod.traits.add(name), initializer3(inst, def), initialized) {
          let own2 = Object.getPrototypeOf(inst), ctorProto = inst._zod.constr.prototype, up = own2;
          for (; up && up !== ctorProto; ) up = Object.getPrototypeOf(up);
          let target = up ?? own2;
          initialized.has(target) || (initialized.add(target), members(target, protoMembers));
        }
        let proto2 = _.prototype;
        for (let k in proto2) Object.prototype.hasOwnProperty.call(proto2, k) && (k in inst || (inst[k] = proto2[k].bind(inst)));
      }
      let Parent = params?.Parent ?? Object;
      class Definition extends Parent {
      }
      Object.defineProperty(Definition, "name", { value: name });
      function _(def) {
        let inst = params?.Parent ? newError(Definition) : this;
        init(inst, def);
        let deferred = inst._zod.deferred;
        if (deferred) {
          for (let fn of deferred) fn();
          inst._zod.deferred = void 0;
        }
        let pp = globalThis.__zod_globalConfig?.postProcessor;
        return pp && pp(inst), inst;
      }
      return Object.defineProperty(_, "init", { value: init }), Object.defineProperty(_, Symbol.hasInstance, { value: (inst) => params?.Parent && inst instanceof params.Parent ? true : inst?._zod?.traits?.has(name) }), Object.defineProperty(_, "name", { value: name }), _;
    }
    var $ZodAsyncError = class extends Error {
      constructor() {
        super("Encountered Promise during synchronous parse. Use .parseAsync() instead.");
      }
    };
    var $ZodEncodeError = class extends Error {
      constructor(name) {
        super(`Encountered unidirectional transform during encode: ${name}`), this.name = "ZodEncodeError";
      }
    };
    (_a = globalThis).__zod_globalConfig ?? (_a.__zod_globalConfig = {});
    var globalConfig = globalThis.__zod_globalConfig;
    function config(newConfig) {
      return newConfig && Object.assign(globalConfig, newConfig), globalConfig;
    }
    function _getMessage() {
      let internals = this._zod;
      return internals.message ?? (internals.message = JSON.stringify(internals.def, jsonStringifyReplacer, 2)), internals.message;
    }
    function _setMessage(value) {
      this._zod.message = value;
    }
    var _messageDesc = { get: _getMessage, set: _setMessage, enumerable: true, configurable: true };
    var _issuesDesc = { value: void 0, enumerable: false };
    var _installedToString = new WeakSet([Object.prototype, Error.prototype]);
    var initializer = (inst, def) => {
      inst.name = "$ZodError", _issuesDesc.value = def, Object.defineProperty(inst, "issues", _issuesDesc), _issuesDesc.value = void 0, Object.defineProperty(inst, "message", _messageDesc);
      let proto = Object.getPrototypeOf(inst);
      _installedToString.has(proto) || (_installedToString.add(proto), Object.defineProperty(proto, "toString", { configurable: true, enumerable: false, get() {
        let value = () => this.message;
        return Object.defineProperty(this, "toString", { value, configurable: true, writable: true }), value;
      }, set(value) {
        Object.defineProperty(this, "toString", { value, configurable: true, writable: true });
      } }));
    };
    var $ZodError = $constructor("$ZodError", initializer);
    var $ZodRealError = $constructor("$ZodError", initializer, void 0, { Parent: Error });
    function node(obj, key, make) {
      return Object.prototype.hasOwnProperty.call(obj, key) || (key === "__proto__" ? Object.defineProperty(obj, key, { value: make(), writable: true, enumerable: true, configurable: true }) : obj[key] = make()), obj[key];
    }
    function flattenError(error2, mapper = (issue2) => issue2.message) {
      let fieldErrors = {}, formErrors = [];
      for (let sub of error2.issues) sub.path.length > 0 ? node(fieldErrors, sub.path[0], () => []).push(mapper(sub)) : formErrors.push(mapper(sub));
      return { formErrors, fieldErrors };
    }
    function formatError(error2, mapper = (issue2) => issue2.message) {
      let fieldErrors = { _errors: [] }, processError = (error3, path3 = []) => {
        for (let issue2 of error3.issues) if (issue2.code === "invalid_union" && issue2.errors.length) issue2.errors.map((issues) => processError({ issues }, [...path3, ...issue2.path]));
        else if (issue2.code === "invalid_key") processError({ issues: issue2.issues }, [...path3, ...issue2.path]);
        else if (issue2.code === "invalid_element") processError({ issues: issue2.issues }, [...path3, ...issue2.path]);
        else {
          let fullpath = [...path3, ...issue2.path];
          if (fullpath.length === 0) fieldErrors._errors.push(mapper(issue2));
          else {
            let curr = fieldErrors, i = 0;
            for (; i < fullpath.length; ) {
              let el = fullpath[i], terminal = i === fullpath.length - 1;
              if (el === "_errors") {
                terminal && curr._errors.push(mapper(issue2)), i++;
                continue;
              }
              Object.prototype.hasOwnProperty.call(curr, el) || Object.defineProperty(curr, el, { value: { _errors: [] }, enumerable: true, writable: true, configurable: true });
              let node2 = curr[el];
              terminal && node2._errors.push(mapper(issue2)), curr = node2, i++;
            }
          }
        }
      };
      return processError(error2), fieldErrors;
    }
    function finalizeParams(callee, params) {
      return { callee: params?.callee ?? callee, Err: params?.Err };
    }
    var _parse = (_Err) => {
      let fn = (schema, value, _ctx, _params) => {
        let ctx = _ctx ? { ..._ctx, async: false } : { async: false }, result = schema._zod.run({ value, issues: [] }, ctx);
        if (result instanceof Promise) throw new $ZodAsyncError();
        if (result.issues.length) {
          let e = new (_params?.Err ?? _Err)(result.issues.map((iss) => finalizeIssue(iss, ctx, config())));
          throw captureStackTrace(e, _params?.callee ?? fn), e;
        }
        return result.value;
      };
      return fn;
    };
    var _parseAsync = (_Err) => {
      let fn = async (schema, value, _ctx, params) => {
        let ctx = _ctx ? { ..._ctx, async: true } : { async: true }, result = schema._zod.run({ value, issues: [] }, ctx);
        if (result instanceof Promise && (result = await result), result.issues.length) {
          let e = new (params?.Err ?? _Err)(result.issues.map((iss) => finalizeIssue(iss, ctx, config())));
          throw captureStackTrace(e, params?.callee ?? fn), e;
        }
        return result.value;
      };
      return fn;
    };
    var _safeParse = (_Err) => (schema, value, _ctx) => {
      let ctx = _ctx ? { ..._ctx, async: false } : { async: false }, result = schema._zod.run({ value, issues: [] }, ctx);
      if (result instanceof Promise) throw new $ZodAsyncError();
      return result.issues.length ? failure(_Err, result.issues, ctx) : { success: true, data: result.value };
    };
    function failure(Err, issues, ctx) {
      let error2;
      return { success: false, get error() {
        return error2 || (error2 = new Err(issues.map((iss) => finalizeIssue(iss, ctx, config()))), issues = void 0, ctx = void 0), error2;
      }, set error(e) {
        error2 = e, issues = void 0, ctx = void 0;
      } };
    }
    var _safeParseAsync = (_Err) => async (schema, value, _ctx) => {
      let ctx = _ctx ? { ..._ctx, async: true } : { async: true }, result = schema._zod.run({ value, issues: [] }, ctx);
      return result instanceof Promise && (result = await result), result.issues.length ? failure(_Err, result.issues, ctx) : { success: true, data: result.value };
    };
    var COMPILE_INVALID = /* @__PURE__ */ Symbol.for("zod.compile.invalid");
    var COMPILE_FALLBACK = /* @__PURE__ */ Symbol.for("zod.compile.fallback");
    var validate = (schema, value, _ctx) => {
      let validator = schema._zod.bag.validator;
      if (validator !== void 0) {
        if (validator(value) !== COMPILE_INVALID) return true;
        if (validator.definite === true && _ctx === void 0) return false;
      }
      return validateFallback(schema, value, _ctx);
    };
    function validateFallback(schema, value, _ctx) {
      let ctx = _ctx ? { ..._ctx, async: false, abortEarly: true } : { async: false, abortEarly: true }, fallbackRun = schema._zod.bag.fallbackRun, result;
      if (fallbackRun ? (ctx[COMPILE_FALLBACK] = true, result = fallbackRun({ value, issues: [] }, ctx)) : result = schema._zod.run({ value, issues: [] }, ctx), result instanceof Promise) throw new $ZodAsyncError();
      return result.issues.length === 0;
    }
    var validateAsync = async (schema, value, _ctx) => {
      let ctx = _ctx ? { ..._ctx, async: true, abortEarly: true } : { async: true, abortEarly: true }, result = schema._zod.run({ value, issues: [] }, ctx);
      return result instanceof Promise && (result = await result), result.issues.length === 0;
    };
    var _encode = (_Err) => {
      let parse2 = _parse(_Err), fn = (schema, value, _ctx, _params) => {
        let ctx = _ctx ? { ..._ctx, direction: "backward" } : { direction: "backward" };
        return parse2(schema, value, ctx, finalizeParams(fn, _params));
      };
      return fn;
    };
    var _decode = (_Err) => {
      let parse2 = _parse(_Err), fn = (schema, value, _ctx, _params) => parse2(schema, value, _ctx, finalizeParams(fn, _params));
      return fn;
    };
    var _encodeAsync = (_Err) => {
      let parseAsync2 = _parseAsync(_Err), fn = async (schema, value, _ctx, _params) => {
        let ctx = _ctx ? { ..._ctx, direction: "backward" } : { direction: "backward" };
        return await parseAsync2(schema, value, ctx, finalizeParams(fn, _params));
      };
      return fn;
    };
    var _decodeAsync = (_Err) => {
      let parseAsync2 = _parseAsync(_Err), fn = async (schema, value, _ctx, _params) => await parseAsync2(schema, value, _ctx, finalizeParams(fn, _params));
      return fn;
    };
    var _safeEncode = (_Err) => (schema, value, _ctx) => {
      let ctx = _ctx ? { ..._ctx, direction: "backward" } : { direction: "backward" };
      return _safeParse(_Err)(schema, value, ctx);
    };
    var _safeDecode = (_Err) => (schema, value, _ctx) => _safeParse(_Err)(schema, value, _ctx);
    var _safeEncodeAsync = (_Err) => async (schema, value, _ctx) => {
      let ctx = _ctx ? { ..._ctx, direction: "backward" } : { direction: "backward" };
      return _safeParseAsync(_Err)(schema, value, ctx);
    };
    var _safeDecodeAsync = (_Err) => async (schema, value, _ctx) => _safeParseAsync(_Err)(schema, value, _ctx);
    var cuid = /^[cC][0-9a-z]{6,}$/;
    var cuid2 = /^[0-9a-z]+$/;
    var ulid = /^[0-7][0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{25}$/;
    var xid = /^[0-9a-vA-V]{20}$/;
    var ksuid = /^[A-Za-z0-9]{27}$/;
    var nanoid = /^[a-zA-Z0-9_-]{21}$/;
    function nanoidOfLength(length) {
      return new RegExp(`^[a-zA-Z0-9_-]{${length}}$`);
    }
    var duration = /^P(?:(\d+W)|(?!.*W)(?=\d|T\d)(\d+Y)?(\d+M)?(\d+D)?(T(?=\d)(\d+H)?(\d+M)?(\d+([.,]\d+)?S)?)?)$/;
    var guid = /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$/;
    var uuid = (version2) => version2 ? new RegExp(`^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-${version2}[0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12})$`) : /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$/;
    var email = /^(?:[A-Za-z0-9_'+\-]+\.)*[A-Za-z0-9_'+\-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$/;
    var _emoji = "^(?=[\\s\\S]*[\\p{Extended_Pictographic}\\p{Regional_Indicator}\\u20E3])[\\p{Extended_Pictographic}\\p{Emoji_Component}]+$";
    function emoji() {
      return new RegExp(_emoji, "u");
    }
    var ipv4 = /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])$/;
    var ipv6 = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))$/;
    var cidrv4 = /^((25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\/([0-9]|[1-2][0-9]|3[0-2])$/;
    var cidrv6 = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))\/(12[0-8]|1[01][0-9]|[1-9]?[0-9])$/;
    var base64 = /^$|^(?:[0-9a-zA-Z+/]{4})*(?:(?:[0-9a-zA-Z+/]{2}==)|(?:[0-9a-zA-Z+/]{3}=))?$/;
    var base64url = /^(?:[A-Za-z0-9_-]{4})*(?:[A-Za-z0-9_-]{2,3})?$/;
    var httpProtocol = /^https?$/;
    var e164 = /^\+[1-9]\d{6,14}$/;
    var dateSource = "(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))";
    function anchor(source) {
      return new RegExp(`^${source}$`);
    }
    var date = anchor(dateSource);
    function timeSource(args) {
      let hhmm = "(?:[01]\\d|2[0-3]):[0-5]\\d";
      return typeof args.precision == "number" ? args.precision === -1 ? `${hhmm}` : args.precision === 0 ? `${hhmm}:[0-5]\\d` : `${hhmm}:[0-5]\\d\\.\\d{${args.precision}}` : args.seconds ? `${hhmm}:[0-5]\\d(?:\\.\\d+)?` : `${hhmm}(?::[0-5]\\d(?:\\.\\d+)?)?`;
    }
    function time(args) {
      return new RegExp(`^${timeSource(args)}$`);
    }
    function datetime(args) {
      let opts = ["Z"];
      args.offset && opts.push("([+-](?:[01]\\d|2[0-3]):[0-5]\\d)");
      let qualified = `${timeSource({ precision: args.precision, seconds: true })}(?:${opts.join("|")})`, timeRegex = args.local ? `${qualified}|${timeSource({ precision: args.precision })}` : qualified;
      return new RegExp(`^${dateSource}T(?:${timeRegex})$`);
    }
    var anyString = /^[\s\S]{0,}$/;
    var number = /^-?\d+(?:\.\d+)?$/;
    var boolean = /^(?:true|false)$/i;
    var lowercase = /^[^A-Z]*$/;
    var uppercase = /^[^a-z]*$/;
    var $ZodCheck = $constructor("$ZodCheck", (inst, def) => {
      var _a3;
      inst._zod ?? (inst._zod = {}), inst._zod.def = def, (_a3 = inst._zod).onattach ?? (_a3.onattach = []);
    });
    var _whenHasLength = (payload) => {
      let val = payload.value;
      return !nullish(val) && val.length !== void 0;
    };
    var numericOriginMap = { number: "number", bigint: "bigint", object: "date" };
    var $ZodCheckLessThan = $constructor("$ZodCheckLessThan", (inst, def) => {
      $ZodCheck.init(inst, def);
      let origin = numericOriginMap[typeof def.value];
      inst._zod.check = (payload) => {
        (def.inclusive ? payload.value <= def.value : payload.value < def.value) || payload.issues.push({ origin: numericOriginMap[typeof payload.value] ?? origin, code: "too_big", maximum: typeof def.value == "object" ? def.value.getTime() : def.value, input: payload.value, inclusive: def.inclusive, inst, continue: !def.abort });
      };
    });
    var $ZodCheckGreaterThan = $constructor("$ZodCheckGreaterThan", (inst, def) => {
      $ZodCheck.init(inst, def);
      let origin = numericOriginMap[typeof def.value];
      inst._zod.check = (payload) => {
        (def.inclusive ? payload.value >= def.value : payload.value > def.value) || payload.issues.push({ origin: numericOriginMap[typeof payload.value] ?? origin, code: "too_small", minimum: typeof def.value == "object" ? def.value.getTime() : def.value, input: payload.value, inclusive: def.inclusive, inst, continue: !def.abort });
      };
    });
    var $ZodCheckMultipleOf = $constructor("$ZodCheckMultipleOf", (inst, def) => {
      $ZodCheck.init(inst, def), inst._zod.check = (payload) => {
        if (typeof payload.value != typeof def.value) throw new Error("Cannot mix number and bigint in multiple_of check.");
        (typeof payload.value == "bigint" ? def.value !== BigInt(0) && payload.value % def.value === BigInt(0) : floatSafeRemainder(payload.value, def.value) === 0) || payload.issues.push({ origin: typeof payload.value, code: "not_multiple_of", divisor: def.value, input: payload.value, inst, continue: !def.abort });
      };
    });
    var $ZodCheckNumberFormat = $constructor("$ZodCheckNumberFormat", (inst, def) => {
      $ZodCheck.init(inst, def), def.format = def.format || "float64";
      let isInt = def.format?.includes("int"), origin = isInt ? "int" : "number", [minimum, maximum] = NUMBER_FORMAT_RANGES[def.format];
      inst._zod.check = (payload) => {
        let input = payload.value;
        if (isInt) {
          if (!Number.isInteger(input)) {
            payload.issues.push({ expected: origin, format: def.format, code: "invalid_type", continue: false, input, inst });
            return;
          }
          if (!Number.isSafeInteger(input)) {
            input > 0 ? payload.issues.push({ input, code: "too_big", maximum: Number.MAX_SAFE_INTEGER, note: "Integers must be within the safe integer range.", inst, origin, inclusive: true, continue: !def.abort }) : payload.issues.push({ input, code: "too_small", minimum: Number.MIN_SAFE_INTEGER, note: "Integers must be within the safe integer range.", inst, origin, inclusive: true, continue: !def.abort });
            return;
          }
        }
        input < minimum && payload.issues.push({ origin: "number", input, code: "too_small", minimum, inclusive: true, inst, continue: !def.abort }), input > maximum && payload.issues.push({ origin: "number", input, code: "too_big", maximum, inclusive: true, inst, continue: !def.abort });
      };
    });
    var $ZodCheckMaxLength = $constructor("$ZodCheckMaxLength", (inst, def) => {
      var _a3;
      $ZodCheck.init(inst, def), (_a3 = inst._zod.def).when ?? (_a3.when = _whenHasLength), inst._zod.check = (payload) => {
        let input = payload.value, units = input.length;
        if ((typeof input == "string" && units > def.maximum ? codePointLength(input) : units) <= def.maximum) return;
        let origin = getLengthableOrigin(input);
        payload.issues.push({ origin, code: "too_big", maximum: def.maximum, inclusive: true, input, inst, continue: !def.abort });
      };
    });
    var $ZodCheckMinLength = $constructor("$ZodCheckMinLength", (inst, def) => {
      var _a3;
      $ZodCheck.init(inst, def), (_a3 = inst._zod.def).when ?? (_a3.when = _whenHasLength), inst._zod.check = (payload) => {
        let input = payload.value, units = input.length;
        if ((typeof input == "string" && units >= def.minimum && units < def.minimum * 2 ? codePointLength(input) : units) >= def.minimum) return;
        let origin = getLengthableOrigin(input);
        payload.issues.push({ origin, code: "too_small", minimum: def.minimum, inclusive: true, input, inst, continue: !def.abort });
      };
    });
    var $ZodCheckLengthEquals = $constructor("$ZodCheckLengthEquals", (inst, def) => {
      var _a3;
      $ZodCheck.init(inst, def), (_a3 = inst._zod.def).when ?? (_a3.when = _whenHasLength), inst._zod.check = (payload) => {
        let input = payload.value, units = input.length, length = typeof input == "string" && units >= def.length && units <= def.length * 2 ? codePointLength(input) : units;
        if (length === def.length) return;
        let origin = getLengthableOrigin(input), tooBig = length > def.length;
        payload.issues.push({ origin, ...tooBig ? { code: "too_big", maximum: def.length } : { code: "too_small", minimum: def.length }, inclusive: true, exact: true, input: payload.value, inst, continue: !def.abort });
      };
    });
    var $ZodCheckStringFormat = $constructor("$ZodCheckStringFormat", (inst, def) => {
      var _a3, _b;
      $ZodCheck.init(inst, def), def.pattern ? (_a3 = inst._zod).check ?? (_a3.check = (payload) => {
        def.pattern.lastIndex = 0, !def.pattern.test(payload.value) && payload.issues.push({ origin: "string", code: "invalid_format", format: def.format, input: payload.value, ...def.pattern ? { pattern: def.pattern.toString() } : {}, inst, continue: !def.abort });
      }) : (_b = inst._zod).check ?? (_b.check = () => {
      });
    });
    var $ZodCheckRegex = $constructor("$ZodCheckRegex", (inst, def) => {
      $ZodCheckStringFormat.init(inst, def), inst._zod.check = (payload) => {
        def.pattern.lastIndex = 0, !def.pattern.test(payload.value) && payload.issues.push({ origin: "string", code: "invalid_format", format: "regex", input: payload.value, pattern: def.pattern.toString(), inst, continue: !def.abort });
      };
    });
    var $ZodCheckLowerCase = $constructor("$ZodCheckLowerCase", (inst, def) => {
      def.pattern ?? (def.pattern = lowercase), $ZodCheckStringFormat.init(inst, def);
    });
    var $ZodCheckUpperCase = $constructor("$ZodCheckUpperCase", (inst, def) => {
      def.pattern ?? (def.pattern = uppercase), $ZodCheckStringFormat.init(inst, def);
    });
    var $ZodCheckIncludes = $constructor("$ZodCheckIncludes", (inst, def) => {
      $ZodCheck.init(inst, def);
      let escapedRegex = escapeRegex(def.includes), pattern = new RegExp(typeof def.position == "number" ? `^.{${def.position},}${escapedRegex}` : escapedRegex);
      def.pattern = pattern, inst._zod.check = (payload) => {
        payload.value.includes(def.includes, def.position) || payload.issues.push({ origin: "string", code: "invalid_format", format: "includes", includes: def.includes, input: payload.value, inst, continue: !def.abort });
      };
    });
    var $ZodCheckStartsWith = $constructor("$ZodCheckStartsWith", (inst, def) => {
      $ZodCheck.init(inst, def);
      let pattern = new RegExp(`^${escapeRegex(def.prefix)}.*`);
      def.pattern ?? (def.pattern = pattern), inst._zod.check = (payload) => {
        payload.value.startsWith(def.prefix) || payload.issues.push({ origin: "string", code: "invalid_format", format: "starts_with", prefix: def.prefix, input: payload.value, inst, continue: !def.abort });
      };
    });
    var $ZodCheckEndsWith = $constructor("$ZodCheckEndsWith", (inst, def) => {
      $ZodCheck.init(inst, def);
      let pattern = new RegExp(`.*${escapeRegex(def.suffix)}$`);
      def.pattern ?? (def.pattern = pattern), inst._zod.check = (payload) => {
        payload.value.endsWith(def.suffix) || payload.issues.push({ origin: "string", code: "invalid_format", format: "ends_with", suffix: def.suffix, input: payload.value, inst, continue: !def.abort });
      };
    });
    var $ZodCheckOverwrite = $constructor("$ZodCheckOverwrite", (inst, def) => {
      $ZodCheck.init(inst, def), inst._zod.check = (payload) => {
        payload.value = def.tx(payload.value);
      };
    });
    var Doc = class {
      constructor(args = [], closed = {}) {
        this.content = [], this.indent = 0, this.args = args, this.closed = closed;
      }
      indented(fn) {
        this.indent += 1;
        try {
          fn(this);
        } finally {
          this.indent -= 1;
        }
      }
      write(arg) {
        if (typeof arg == "function") {
          arg(this, { execution: "sync" }), arg(this, { execution: "async" });
          return;
        }
        let lines = arg.split(`
`).filter((x) => x), minIndent = Math.min(...lines.map((x) => x.length - x.trimStart().length)), dedented = lines.map((x) => x.slice(minIndent)).map((x) => " ".repeat(this.indent * 2) + x);
        for (let line of dedented) this.content.push(line);
      }
      compile() {
        let F = Function, content = this?.content ?? [""];
        return new F(...Object.keys(this.closed), `return function (${this.args.join(", ")}) {
${content.join(`
`)}
};`)(...Object.values(this.closed));
      }
    };
    var version = { major: 4, minor: 6, patch: 7 };
    var $ZodType = $constructor("$ZodType", (inst, def) => {
      var _a3;
      inst ?? (inst = {}), inst._zod.def = def, inst._zod.bag = inst._zod.bag || {}, inst._zod.version = version;
      let defChecks = inst._zod.def.checks, checks = inst._zod.traits.has("$ZodCheck") ? [inst, ...defChecks ?? []] : defChecks?.length ? [...defChecks] : [];
      for (let ch of checks) for (let fn of ch._zod.onattach) fn(inst);
      if (checks.length === 0) (_a3 = inst._zod).deferred ?? (_a3.deferred = []), inst._zod.deferred?.push(() => {
        inst._zod.run = inst._zod.parse;
      });
      else {
        let runChecks = (payload, checks2, ctx) => {
          if (payload.memo) return payload;
          let isAborted = aborted(payload), asyncResult;
          for (let ch of checks2) {
            if (ch._zod.def.when) {
              if (explicitlyAborted(payload) || !ch._zod.def.when(payload)) continue;
            } else if (isAborted) continue;
            let currLen = payload.issues.length, _ = ch._zod.check(payload);
            if (_ instanceof Promise && ctx?.async === false) throw new $ZodAsyncError();
            if (asyncResult || _ instanceof Promise) asyncResult = (asyncResult ?? Promise.resolve()).then(async () => {
              await _, payload.issues.length !== currLen && (attachSchema(payload.issues, currLen, inst), isAborted || (isAborted = aborted(payload, currLen)));
            });
            else {
              if (payload.issues.length === currLen) continue;
              attachSchema(payload.issues, currLen, inst), isAborted || (isAborted = aborted(payload, currLen));
            }
          }
          return asyncResult ? asyncResult.then(() => payload) : payload;
        }, handleCanaryResult = (canary, payload, ctx) => {
          if (aborted(canary)) return canary.aborted = true, canary;
          let checkResult = runChecks(payload, checks, ctx);
          if (checkResult instanceof Promise) {
            if (ctx.async === false) throw new $ZodAsyncError();
            return checkResult.then((checkResult2) => inst._zod.parse(checkResult2, ctx));
          }
          return inst._zod.parse(checkResult, ctx);
        };
        inst._zod.run = (payload, ctx) => {
          if (ctx.skipChecks) return inst._zod.parse(payload, ctx);
          if (ctx.direction === "backward") {
            let canary = inst._zod.parse({ value: payload.value, issues: [] }, { ...ctx, skipChecks: true });
            return canary instanceof Promise ? canary.then((canary2) => handleCanaryResult(canary2, payload, ctx)) : handleCanaryResult(canary, payload, ctx);
          }
          let result = inst._zod.parse(payload, ctx);
          if (result instanceof Promise) {
            if (ctx.async === false) throw new $ZodAsyncError();
            return result.then((result2) => runChecks(result2, checks, ctx));
          }
          return runChecks(result, checks, ctx);
        };
      }
    }, { get "~standard"() {
      return hide(this, "~standard", standardProps(this));
    }, set "~standard"(value) {
      own(this, "~standard", value);
    } });
    var toStandardResult = (r, ctx) => r.issues.length ? { issues: r.issues.map((iss) => finalizeIssue(iss, ctx, config())) } : { value: r.value };
    async function validateAsync2(inst, value) {
      let ctx = { async: true };
      return toStandardResult(await inst._zod.run({ value, issues: [] }, ctx), ctx);
    }
    function standardProps(inst) {
      return { validate: (value) => {
        let ctx = { async: false };
        try {
          let r = inst._zod.run({ value, issues: [] }, ctx);
          if (!(r instanceof Promise)) return toStandardResult(r, ctx);
        } catch {
        }
        return validateAsync2(inst, value);
      }, vendor: "zod", version: 1 };
    }
    var $ZodString = $constructor("$ZodString", (inst, def) => {
      $ZodType.init(inst, def), inst._zod.pattern = def.pattern ?? anyString, inst._zod.parse = (payload, _) => {
        if (def.coerce) try {
          payload.value = String(payload.value);
        } catch {
        }
        return typeof payload.value == "string" || payload.issues.push({ expected: "string", code: "invalid_type", input: payload.value, inst }), payload;
      };
    });
    var $ZodStringFormat = $constructor("$ZodStringFormat", (inst, def) => {
      $ZodCheckStringFormat.init(inst, def), $ZodString.init(inst, def);
    });
    var $ZodGUID = $constructor("$ZodGUID", (inst, def) => {
      def.pattern ?? (def.pattern = guid), $ZodStringFormat.init(inst, def);
    });
    var $ZodUUID = $constructor("$ZodUUID", (inst, def) => {
      if (def.version) {
        let v = { v1: 1, v2: 2, v3: 3, v4: 4, v5: 5, v6: 6, v7: 7, v8: 8 }[def.version];
        if (v === void 0) throw new Error(`Invalid UUID version: "${def.version}"`);
        def.pattern ?? (def.pattern = uuid(v));
      } else def.pattern ?? (def.pattern = uuid());
      $ZodStringFormat.init(inst, def);
    });
    var $ZodEmail = $constructor("$ZodEmail", (inst, def) => {
      def.pattern ?? (def.pattern = email), $ZodStringFormat.init(inst, def);
    });
    var URL_BAD_FORMAT = 1;
    var URL_UNPARSEABLE = 2;
    function canParseURL(input) {
      try {
        return typeof URL < "u" && typeof URL.canParse == "function" ? URL.canParse(input) : (new URL(input), true);
      } catch {
        return false;
      }
    }
    function validateURL(trimmed, def) {
      return !("normalize" in def) && !("hostname" in def) && !("protocol" in def) ? canParseURL(trimmed) || URL_UNPARSEABLE : parseURLObject(trimmed, def);
    }
    function parseURLObject(trimmed, def) {
      if (!def.normalize && def.protocol?.source === httpProtocol.source && !/^https?:\/\//i.test(trimmed)) return URL_BAD_FORMAT;
      try {
        if (typeof URL < "u") {
          let URLStatic = URL;
          if (typeof URLStatic.parse == "function") return URLStatic.parse(trimmed) ?? URL_UNPARSEABLE;
        }
        return new URL(trimmed);
      } catch {
        return URL_UNPARSEABLE;
      }
    }
    var asciiTabOrNewline = /[\t\n\r]/g;
    function stripTabAndNewline(value) {
      return value.replace(asciiTabOrNewline, "");
    }
    function urlHostnameOk(url, hostname) {
      return hostname.lastIndex = 0, hostname.test(url.hostname);
    }
    function urlProtocolOk(url, protocol) {
      return protocol.lastIndex = 0, protocol.test(url.protocol.endsWith(":") ? url.protocol.slice(0, -1) : url.protocol);
    }
    var $ZodURL = $constructor("$ZodURL", (inst, def) => {
      $ZodStringFormat.init(inst, def), inst._zod.check = (payload) => {
        try {
          let trimmed = payload.value.trim(), url = validateURL(trimmed, def);
          if (url === URL_BAD_FORMAT) {
            payload.issues.push({ code: "invalid_format", format: "url", note: "Invalid URL format", input: payload.value, inst, continue: !def.abort });
            return;
          }
          if (url === URL_UNPARSEABLE) {
            payload.issues.push({ code: "invalid_format", format: "url", input: payload.value, inst, continue: !def.abort });
            return;
          }
          if (url === true) {
            payload.value = stripTabAndNewline(trimmed);
            return;
          }
          def.hostname && !urlHostnameOk(url, def.hostname) && payload.issues.push({ code: "invalid_format", format: "url", note: "Invalid hostname", pattern: def.hostname.source, input: payload.value, inst, continue: !def.abort }), def.protocol && !urlProtocolOk(url, def.protocol) && payload.issues.push({ code: "invalid_format", format: "url", note: "Invalid protocol", pattern: def.protocol.source, input: payload.value, inst, continue: !def.abort }), payload.value = def.normalize ? url.href : stripTabAndNewline(trimmed);
          return;
        } catch {
          payload.issues.push({ code: "invalid_format", format: "url", input: payload.value, inst, continue: !def.abort });
        }
      };
    });
    var $ZodEmoji = $constructor("$ZodEmoji", (inst, def) => {
      def.pattern ?? (def.pattern = emoji()), $ZodStringFormat.init(inst, def);
    });
    var $ZodNanoID = $constructor("$ZodNanoID", (inst, def) => {
      if (def.length !== void 0 && (!Number.isInteger(def.length) || def.length < 1)) throw new Error(`Invalid nanoid length: ${def.length}`);
      def.pattern ?? (def.pattern = def.length === void 0 ? nanoid : nanoidOfLength(def.length)), $ZodStringFormat.init(inst, def);
    });
    var $ZodCUID = $constructor("$ZodCUID", (inst, def) => {
      def.pattern ?? (def.pattern = cuid), $ZodStringFormat.init(inst, def);
    });
    var $ZodCUID2 = $constructor("$ZodCUID2", (inst, def) => {
      def.pattern ?? (def.pattern = cuid2), $ZodStringFormat.init(inst, def);
    });
    var $ZodULID = $constructor("$ZodULID", (inst, def) => {
      def.pattern ?? (def.pattern = ulid), $ZodStringFormat.init(inst, def);
    });
    var $ZodXID = $constructor("$ZodXID", (inst, def) => {
      def.pattern ?? (def.pattern = xid), $ZodStringFormat.init(inst, def);
    });
    var $ZodKSUID = $constructor("$ZodKSUID", (inst, def) => {
      def.pattern ?? (def.pattern = ksuid), $ZodStringFormat.init(inst, def);
    });
    var $ZodISODateTime = $constructor("$ZodISODateTime", (inst, def) => {
      def.pattern ?? (def.pattern = datetime(def)), $ZodStringFormat.init(inst, def);
    });
    var $ZodISODate = $constructor("$ZodISODate", (inst, def) => {
      def.pattern ?? (def.pattern = date), $ZodStringFormat.init(inst, def);
    });
    var $ZodISOTime = $constructor("$ZodISOTime", (inst, def) => {
      def.pattern ?? (def.pattern = time(def)), $ZodStringFormat.init(inst, def);
    });
    var $ZodISODuration = $constructor("$ZodISODuration", (inst, def) => {
      def.pattern ?? (def.pattern = duration), $ZodStringFormat.init(inst, def);
    });
    var $ZodIPv4 = $constructor("$ZodIPv4", (inst, def) => {
      def.pattern ?? (def.pattern = ipv4), $ZodStringFormat.init(inst, def);
    });
    var ipv6Alphabet = /^[0-9a-fA-F:.]+$/;
    function isValidIPv6(value) {
      return ipv6Alphabet.test(value) ? canParseURL(`http://[${value}]`) : false;
    }
    var $ZodIPv6 = $constructor("$ZodIPv6", (inst, def) => {
      def.pattern ?? (def.pattern = ipv6), $ZodStringFormat.init(inst, def), inst._zod.check = (payload) => {
        isValidIPv6(payload.value) || payload.issues.push({ code: "invalid_format", format: "ipv6", input: payload.value, inst, continue: !def.abort });
      };
    });
    var $ZodCIDRv4 = $constructor("$ZodCIDRv4", (inst, def) => {
      def.pattern ?? (def.pattern = cidrv4), $ZodStringFormat.init(inst, def);
    });
    function isValidCIDRv6(value) {
      let parts = value.split("/");
      if (parts.length !== 2) return false;
      let [address, prefix] = parts;
      if (!prefix) return false;
      let prefixNum = Number(prefix);
      return `${prefixNum}` !== prefix || prefixNum < 0 || prefixNum > 128 ? false : isValidIPv6(address);
    }
    var $ZodCIDRv6 = $constructor("$ZodCIDRv6", (inst, def) => {
      def.pattern ?? (def.pattern = cidrv6), $ZodStringFormat.init(inst, def), inst._zod.check = (payload) => {
        isValidCIDRv6(payload.value) || payload.issues.push({ code: "invalid_format", format: "cidrv6", input: payload.value, inst, continue: !def.abort });
      };
    });
    function isValidBase64(data) {
      if (data === "") return true;
      if (/\s/.test(data) || data.length % 4 !== 0) return false;
      try {
        return atob(data), true;
      } catch {
        return false;
      }
    }
    var base64Charset = /^[0-9a-zA-Z+/]*={0,2}$/;
    var $ZodBase64 = $constructor("$ZodBase64", (inst, def) => {
      def.pattern ?? (def.pattern = base64Charset), $ZodStringFormat.init(inst, def), inst._zod.check = (payload) => {
        isValidBase64(payload.value) || payload.issues.push({ code: "invalid_format", format: "base64", input: payload.value, inst, continue: !def.abort });
      };
    });
    var base64urlCharset = /^[A-Za-z0-9_-]*$/;
    function isValidBase64URL(data) {
      if (!base64urlCharset.test(data)) return false;
      let base642 = data.replace(/[-_]/g, (c) => c === "-" ? "+" : "/"), padded = base642.padEnd(Math.ceil(base642.length / 4) * 4, "=");
      return isValidBase64(padded);
    }
    var $ZodBase64URL = $constructor("$ZodBase64URL", (inst, def) => {
      def.pattern ?? (def.pattern = base64urlCharset), $ZodStringFormat.init(inst, def), inst._zod.check = (payload) => {
        isValidBase64URL(payload.value) || payload.issues.push({ code: "invalid_format", format: "base64url", input: payload.value, inst, continue: !def.abort });
      };
    });
    var $ZodE164 = $constructor("$ZodE164", (inst, def) => {
      def.pattern ?? (def.pattern = e164), $ZodStringFormat.init(inst, def);
    });
    function isValidJWT(token, algorithm = null) {
      try {
        let tokensParts = token.split(".");
        if (tokensParts.length !== 3) return false;
        let [header] = tokensParts;
        if (!header) return false;
        let parsedHeader = JSON.parse(atob(header));
        return !("typ" in parsedHeader && parsedHeader?.typ !== "JWT" || !parsedHeader.alg || algorithm && (!("alg" in parsedHeader) || parsedHeader.alg !== algorithm));
      } catch {
        return false;
      }
    }
    var $ZodJWT = $constructor("$ZodJWT", (inst, def) => {
      $ZodStringFormat.init(inst, def), inst._zod.check = (payload) => {
        isValidJWT(payload.value, def.alg) || payload.issues.push({ code: "invalid_format", format: "jwt", input: payload.value, inst, continue: !def.abort });
      };
    });
    var $ZodNumber = $constructor("$ZodNumber", (inst, def) => {
      $ZodType.init(inst, def), inst._zod.pattern = number, inst._zod.parse = (payload, _ctx) => {
        if (def.coerce) try {
          payload.value = Number(payload.value);
        } catch {
        }
        let input = payload.value;
        if (typeof input == "number" && !Number.isNaN(input) && Number.isFinite(input)) return payload;
        let received = typeof input == "number" ? Number.isNaN(input) ? "NaN" : Number.isFinite(input) ? void 0 : String(input) : void 0;
        return payload.issues.push({ expected: "number", code: "invalid_type", input, inst, ...received ? { received } : {} }), payload;
      };
    });
    var $ZodNumberFormat = $constructor("$ZodNumberFormat", (inst, def) => {
      $ZodCheckNumberFormat.init(inst, def), $ZodNumber.init(inst, def);
    });
    var $ZodBoolean = $constructor("$ZodBoolean", (inst, def) => {
      $ZodType.init(inst, def), inst._zod.pattern = boolean, inst._zod.parse = (payload, _ctx) => {
        if (def.coerce) try {
          payload.value = !!payload.value;
        } catch {
        }
        let input = payload.value;
        return typeof input == "boolean" || payload.issues.push({ expected: "boolean", code: "invalid_type", input, inst }), payload;
      };
    });
    var $ZodUnknown = $constructor("$ZodUnknown", (inst, def) => {
      $ZodType.init(inst, def), inst._zod.parse = (payload) => payload;
    });
    var $ZodNever = $constructor("$ZodNever", (inst, def) => {
      $ZodType.init(inst, def), inst._zod.parse = (payload, _ctx) => (payload.issues.push({ expected: "never", code: "invalid_type", input: payload.value, inst }), payload);
    });
    function capSize(inst, size) {
      let caps = sizeCaps(inst._zod.def.checks);
      if (!caps.length) return;
      let cap = Math.min(...caps.map((c) => c[0])), parse2 = inst._zod.parse;
      inst._zod.parse = (payload, ctx) => {
        let n = size(payload.value);
        if (n > cap && !ctx?.skipChecks && ctx?.direction !== "backward") {
          for (let [max, ch] of sizeCaps(inst._zod.def.checks)) if (n > max && ch._zod.def.when(payload)) {
            let start = payload.issues.length;
            return ch._zod.check(payload), payload.issues[start].continue = false, attachSchema(payload.issues, start, inst), payload;
          }
        }
        return parse2(payload, ctx);
      };
    }
    var arraySize = (input) => Array.isArray(input) ? input.length : -1;
    function handleArrayResult(result, final, index) {
      result.issues.length && final.issues.push(...prefixIssues(index, result.issues)), final.value[index] = result.value;
    }
    var $ZodArray = $constructor("$ZodArray", (inst, def) => {
      $ZodType.init(inst, def);
      let memo2 = globalConfig.memoizer;
      memo2?.attach(inst), inst._zod.parse = (payload, ctx) => {
        let input = payload.value;
        if (!Array.isArray(input)) return payload.issues.push({ expected: "array", code: "invalid_type", input, inst }), payload;
        payload.value = memo2 ? memo2.alloc(inst, payload, Array(input.length), ctx) : Array(input.length);
        let proms = [], abortEarly = ctx?.abortEarly;
        for (let i = 0; i < input.length; i++) {
          let item = input[i], result = def.element._zod.run({ value: item, issues: [] }, ctx);
          if (result instanceof Promise) proms.push(result.then((result2) => handleArrayResult(result2, payload, i)));
          else if (handleArrayResult(result, payload, i), abortEarly && result.issues.length !== 0 && aborted(result)) break;
        }
        return proms.length ? Promise.all(proms).then(() => payload) : payload;
      }, capSize(inst, arraySize);
    });
    function handlePropertyResult(result, final, key, input, optin, optout) {
      let isPresent = key in input, isOptionalOut = optout === "optional";
      if (!(!isPresent && isOptionalOut && optin === "optional")) {
        if (result.issues.length) {
          if (optin !== void 0 && isOptionalOut && !isPresent) return;
          final.issues.push(...prefixIssues(key, result.issues));
        }
        if (!isPresent && optin === void 0) {
          result.issues.length || final.issues.push({ code: "invalid_type", expected: "nonoptional", input: void 0, path: [key] });
          return;
        }
        result.value === void 0 ? (isPresent || optin === "defaulted" && !isOptionalOut) && (final.value[key] = void 0) : final.value[key] = result.value;
      }
    }
    var NO_SYMBOL_KEYS = [];
    function normalizeDef(def) {
      let keys = Object.keys(def.shape), ownSymbols = Object.getOwnPropertySymbols(def.shape), symbolKeys = ownSymbols.length ? ownSymbols : NO_SYMBOL_KEYS, allKeys = symbolKeys.length ? [...keys, ...symbolKeys] : keys;
      for (let k of allKeys) if (!def.shape?.[k]?._zod?.traits?.has("$ZodType")) throw new Error(`Invalid element at key "${String(k)}": expected a Zod schema`);
      let okeys = optionalKeys(def.shape);
      return { ...def, allKeys, symbolKeys, keySet: new Set(keys), numKeys: keys.length, optionalKeys: new Set(okeys) };
    }
    function handleCatchall(proms, input, payload, ctx, def, inst, abortEarly) {
      let unrecognized = [], keySet = def.keySet, _catchall = def.catchall._zod, t = _catchall.def.type, optin = _catchall.optin, optout = _catchall.optout, seen = 0;
      for (let key in input) {
        if (abortEarly && payload.issues.length !== seen) {
          if (aborted(payload, seen)) break;
          seen = payload.issues.length;
        }
        if (keySet.has(key)) continue;
        if (key === "__proto__") {
          t === "never" && unrecognized.push(key);
          continue;
        }
        if (t === "never") {
          unrecognized.push(key);
          continue;
        }
        let r = _catchall.run({ value: input[key], issues: [] }, ctx);
        r instanceof Promise ? proms.push(r.then((r2) => handlePropertyResult(r2, payload, key, input, optin, optout))) : handlePropertyResult(r, payload, key, input, optin, optout);
      }
      return unrecognized.length && payload.issues.push({ code: "unrecognized_keys", keys: unrecognized, input, inst, continue: true }), proms.length ? Promise.all(proms).then(() => payload) : payload;
    }
    var $ZodObject = $constructor("$ZodObject", (inst, def) => {
      $ZodType.init(inst, def);
      let desc = Object.getOwnPropertyDescriptor(def, "shape"), sh = desc?.get ? desc.get.raw : def.shape ?? {};
      if (sh) {
        let get = () => {
          let newSh = { ...sh };
          return Object.defineProperty(def, "shape", { value: newSh }), get.raw = newSh, newSh;
        };
        get.raw = sh, Object.defineProperty(def, "shape", { get });
      }
      let _normalized = cached(() => normalizeDef(def));
      defineLazyInternal(inst, "propValues", (zod) => {
        let shape = zod.def.shape, propValues = {};
        for (let key in shape) {
          let field = shape[key]._zod;
          if (field.values) {
            Object.prototype.hasOwnProperty.call(propValues, key) || assignProp(propValues, key, /* @__PURE__ */ new Set());
            for (let v of field.values) propValues[key].add(v);
            field.optin !== void 0 && propValues[key].add(void 0);
          }
        }
        return propValues;
      });
      let isObject2 = isObject, catchall = def.catchall, value, memo2 = globalConfig.memoizer;
      memo2?.attach(inst), inst._zod.parse = (payload, ctx) => {
        value ?? (value = _normalized.value);
        let input = payload.value;
        if (!isObject2(input)) return payload.issues.push({ expected: "object", code: "invalid_type", input, inst }), payload;
        payload.value = memo2 ? memo2.alloc(inst, payload, {}, ctx) : {};
        let proms = [], shape = value.shape, abortEarly = ctx?.abortEarly, seen = payload.issues.length;
        for (let key of value.allKeys) {
          if (abortEarly && payload.issues.length !== seen) {
            if (aborted(payload, seen)) break;
            seen = payload.issues.length;
          }
          if (key === "__proto__") continue;
          let el = shape[key], optin = el._zod.optin, optout = el._zod.optout, r = el._zod.run({ value: input[key], issues: [] }, ctx);
          r instanceof Promise ? proms.push(r.then((r2) => handlePropertyResult(r2, payload, key, input, optin, optout))) : handlePropertyResult(r, payload, key, input, optin, optout);
        }
        return catchall ? handleCatchall(proms, input, payload, ctx, _normalized.value, inst, abortEarly === true) : proms.length ? Promise.all(proms).then(() => payload) : payload;
      };
    });
    var $ZodObjectJIT = $constructor("$ZodObjectJIT", (inst, def) => {
      $ZodObject.init(inst, def);
      let superParse = inst._zod.parse, _normalized = cached(() => normalizeDef(def)), memo2 = globalConfig.memoizer, generateFastpass = (shape) => {
        let normalized = _normalized.value, syms = normalized.symbolKeys, doc = new Doc(["payload", "ctx"], { shape, inst, memo: memo2, syms }), parseStr = (k) => `shape[${k}]._zod.run({ value: input[${k}], issues: [] }, ctx)`, prefixStr = (id, k) => `
          let ${id}_ab = false;
          for (let i = 0; i < ${id}.issues.length; i++) {
            const iss = ${id}.issues[i];
            iss.path = iss.path ? [${k}, ...iss.path] : [${k}];
            payload.issues.push(iss);
            if (iss.continue !== true) ${id}_ab = true;
          }
          if (${id}_ab && ctx && ctx.abortEarly) {
            payload.value = newResult;
            return payload;
          }`;
        doc.write("const input = payload.value;");
        let ids = /* @__PURE__ */ Object.create(null), counter = 0;
        for (let key of normalized.allKeys) ids[key] = `key_${counter++}`;
        doc.write(memo2 ? "const newResult = memo.alloc(inst, payload, {}, ctx);" : "const newResult = {};");
        for (let key of normalized.allKeys) {
          if (key === "__proto__") continue;
          let id = ids[key], k = typeof key == "symbol" ? `syms[${syms.indexOf(key)}]` : esc(key), isPresent = `${k} in input`, schema = shape[key], optin = schema?._zod?.optin, isOptionalIn = optin !== void 0, isOptionalOut = schema?._zod?.optout === "optional";
          if (doc.write(`const ${id} = ${parseStr(k)};`), isOptionalIn && isOptionalOut) {
            let assign = optin === "optional" ? `${id}_present` : `${id}.value !== undefined || ${id}_present`;
            doc.write(`
        const ${id}_present = ${isPresent};
        if (!${id}.issues.length || ${id}_present) {
          if (${id}.issues.length) {${prefixStr(id, k)}
          }

          if (${assign}) {
            newResult[${k}] = ${id}.value;
          }
        }

      `);
          } else isOptionalIn ? (doc.write(`
        if (${id}.issues.length) {${prefixStr(id, k)}
        }
      `), optin === "defaulted" ? doc.write(`newResult[${k}] = ${id}.value;`) : doc.write(`
        if (${id}.value !== undefined || ${isPresent}) {
          newResult[${k}] = ${id}.value;
        }
      `)) : doc.write(`
        const ${id}_present = ${isPresent};
        if (${id}.issues.length) {${prefixStr(id, k)}
        }
        if (!${id}_present && !${id}.issues.length) {
          payload.issues.push({
            code: "invalid_type",
            expected: "nonoptional",
            input: undefined,
            path: [${k}]
          });
          if (ctx && ctx.abortEarly) {
            payload.value = newResult;
            return payload;
          }
        }

        if (${id}_present) {
          newResult[${k}] = ${id}.value;
        }

      `);
        }
        return doc.write("payload.value = newResult;"), doc.write("return payload;"), doc.compile();
      }, fastpass, isObject2 = isObject, jit = !globalConfig.jitless, fastEnabled = jit && allowsEval.value, catchall = def.catchall, value;
      inst._zod.parse = (payload, ctx) => {
        value ?? (value = _normalized.value);
        let input = payload.value;
        return isObject2(input) ? jit && fastEnabled && ctx?.async === false && ctx.jitless !== true ? (fastpass || (fastpass = generateFastpass(def.shape)), payload = fastpass(payload, ctx), catchall ? handleCatchall([], input, payload, ctx, value, inst, ctx?.abortEarly === true) : payload) : superParse(payload, ctx) : (payload.issues.push({ expected: "object", code: "invalid_type", input, inst }), payload);
      };
    });
    function handleUnionResults(results, final, inst, ctx) {
      for (let result of results) if (result.issues.length === 0) return final.value = result.value, final;
      let nonaborted = results.filter((r) => !aborted(r));
      return nonaborted.length === 1 ? (final.value = nonaborted[0].value, nonaborted[0]) : (final.issues.push({ code: "invalid_union", input: final.value, inst, errors: results.map((result) => result.issues.map((iss) => finalizeIssue(iss, ctx, config()))) }), final);
    }
    var $ZodUnion = $constructor("$ZodUnion", (inst, def) => {
      $ZodType.init(inst, def), defineLazyInternal(inst, "optin", (zod) => zod.def.options.some((o) => o._zod.optin === "defaulted") ? "defaulted" : zod.def.options.some((o) => o._zod.optin !== void 0) ? "optional" : void 0), defineLazyInternal(inst, "optout", (zod) => zod.def.options.some((o) => o._zod.optout === "optional") ? "optional" : void 0), defineLazyInternal(inst, "values", (zod) => {
        if (zod.def.options.every((o) => o._zod.values)) return new Set(zod.def.options.flatMap((option) => Array.from(option._zod.values)));
      }), defineLazyInternal(inst, "pattern", (zod) => {
        if (zod.def.options.every((o) => o._zod.pattern)) {
          let patterns = zod.def.options.map((o) => o._zod.pattern);
          return new RegExp(`^(${patterns.map((p) => cleanRegex(p.source)).join("|")})$`);
        }
      });
      let first = def.options.length === 1 ? def.options[0]._zod.run : null;
      inst._zod.parse = (payload, ctx) => {
        if (first) return first(payload, ctx);
        let async = false, results = [];
        for (let option of def.options) {
          let result = option._zod.run({ value: payload.value, issues: [] }, ctx);
          if (result instanceof Promise) results.push(result), async = true;
          else {
            if (result.issues.length === 0) return result;
            results.push(result);
          }
        }
        return async ? Promise.all(results).then((results2) => handleUnionResults(results2, payload, inst, ctx)) : handleUnionResults(results, payload, inst, ctx);
      };
    });
    var $ZodIntersection = $constructor("$ZodIntersection", (inst, def) => {
      $ZodType.init(inst, def), inst._zod.parse = (payload, ctx) => {
        let input = payload.value, left = def.left._zod.run({ value: input, issues: [] }, ctx), right = def.right._zod.run({ value: input, issues: [] }, ctx);
        return left instanceof Promise || right instanceof Promise ? Promise.all([left, right]).then(([left2, right2]) => handleIntersectionResults(payload, left2, right2)) : handleIntersectionResults(payload, left, right);
      };
    });
    function mergeValues(a, b) {
      if (a === b) return { valid: true, data: a };
      if (a instanceof Date && b instanceof Date && +a == +b) return { valid: true, data: a };
      if (isPlainObject(a) && isPlainObject(b)) {
        let bKeys = Object.keys(b), sharedKeys = Object.keys(a).filter((key) => bKeys.indexOf(key) !== -1), newObj = { ...a, ...b };
        Object.prototype.hasOwnProperty.call(newObj, "__proto__") && delete newObj.__proto__;
        for (let key of sharedKeys) {
          if (key === "__proto__") continue;
          let sharedValue = mergeValues(a[key], b[key]);
          if (!sharedValue.valid) return { valid: false, mergeErrorPath: [key, ...sharedValue.mergeErrorPath] };
          newObj[key] = sharedValue.data;
        }
        return { valid: true, data: newObj };
      }
      if (Array.isArray(a) && Array.isArray(b)) {
        if (a.length !== b.length) return { valid: false, mergeErrorPath: [] };
        let newArray = [];
        for (let index = 0; index < a.length; index++) {
          let itemA = a[index], itemB = b[index], sharedValue = mergeValues(itemA, itemB);
          if (!sharedValue.valid) return { valid: false, mergeErrorPath: [index, ...sharedValue.mergeErrorPath] };
          newArray.push(sharedValue.data);
        }
        return { valid: true, data: newArray };
      }
      return { valid: false, mergeErrorPath: [] };
    }
    function handleIntersectionResults(result, left, right) {
      let unrecKeys = /* @__PURE__ */ new Map(), unrecIssue, keyIssues = /* @__PURE__ */ new Map(), collect = (iss, side) => {
        let keys;
        if (iss.code === "unrecognized_keys" && !iss.path?.length) unrecIssue ?? (unrecIssue = iss), keys = iss.keys;
        else if (iss.code === "invalid_key" && iss.origin === "record" && iss.path?.length === 1) {
          let k = String(iss.path[0]);
          keyIssues.has(k) || keyIssues.set(k, iss), keys = [k];
        } else return false;
        for (let k of keys) unrecKeys.has(k) || unrecKeys.set(k, {}), unrecKeys.get(k)[side] = true;
        return true;
      };
      for (let iss of left.issues) collect(iss, "l") || result.issues.push(iss);
      for (let iss of right.issues) collect(iss, "r") || result.issues.push(iss);
      let bothKeys = [...unrecKeys].filter(([, f]) => f.l && f.r).map(([k]) => k);
      if (bothKeys.length) {
        let aggregated = unrecIssue ? bothKeys.filter((k) => unrecIssue.keys.includes(k)) : [];
        aggregated.length && result.issues.push({ ...unrecIssue, keys: aggregated });
        for (let k of bothKeys) !aggregated.includes(k) && keyIssues.has(k) && result.issues.push(keyIssues.get(k));
      }
      let merged = mergeValues(left.value, right.value);
      if (!merged.valid) {
        if (aborted(result)) return result;
        throw new Error(`Unmergable intersection. Error path: ${JSON.stringify(merged.mergeErrorPath)}`);
      }
      return result.value = merged.data, result;
    }
    var $ZodEnum = $constructor("$ZodEnum", (inst, def) => {
      $ZodType.init(inst, def);
      let values = getEnumValues(def.entries), valuesSet = new Set(values);
      inst._zod.values = valuesSet, defineLazyInternal(inst, "pattern", (zod) => {
        let patternValues = getEnumValues(zod.def.entries).filter((k) => propertyKeyTypes.has(typeof k));
        return new RegExp(patternValues.length ? `^(${patternValues.map((o) => escapeRegex(o.toString())).join("|")})$` : "^[^\\s\\S]$");
      }), inst._zod.parse = (payload, _ctx) => {
        let input = payload.value;
        return valuesSet.has(input) || payload.issues.push({ code: "invalid_value", values, input, inst }), payload;
      };
    });
    var $ZodLiteral = $constructor("$ZodLiteral", (inst, def) => {
      $ZodType.init(inst, def);
      let values = new Set(def.values);
      inst._zod.values = values, defineLazyInternal(inst, "pattern", (zod) => {
        let vals = zod.def.values;
        return new RegExp(vals.length ? `^(${vals.map((o) => typeof o == "string" ? escapeRegex(o) : o ? escapeRegex(o.toString()) : String(o)).join("|")})$` : "^[^\\s\\S]$");
      }), inst._zod.parse = (payload, _ctx) => {
        let input = payload.value;
        return values.has(input) || payload.issues.push({ code: "invalid_value", values: def.values, input, inst }), payload;
      };
    });
    var $ZodTransform = $constructor("$ZodTransform", (inst, def) => {
      $ZodType.init(inst, def), inst._zod.optin = "optional", globalConfig.memoizer?.guard(inst), inst._zod.parse = (payload, ctx) => {
        if (ctx.direction === "backward") throw new $ZodEncodeError(inst.constructor.name);
        let _out = def.transform(payload.value, payload);
        if (ctx.async) return (_out instanceof Promise ? _out : Promise.resolve(_out)).then((output2) => (payload.value = output2, payload));
        if (_out instanceof Promise) throw new $ZodAsyncError();
        return payload.value = _out, payload;
      };
    });
    function handleOptionalResult(payload, result) {
      return payload.value = result.issues.length ? void 0 : result.value, payload;
    }
    var $ZodOptional = $constructor("$ZodOptional", (inst, def) => {
      $ZodType.init(inst, def), defineLazyInternal(inst, "optin", (zod) => zod.def.innerType._zod.optin === "defaulted" ? "defaulted" : "optional"), inst._zod.optout = "optional", defineLazyInternal(inst, "values", (zod) => {
        let values = zod.def.innerType._zod.values;
        return values ? /* @__PURE__ */ new Set([...values, void 0]) : void 0;
      }), defineLazyInternal(inst, "pattern", (zod) => {
        let pattern = zod.def.innerType._zod.pattern;
        return pattern ? new RegExp(`^(${cleanRegex(pattern.source)})?$`) : void 0;
      }), inst._zod.parse = (payload, ctx) => {
        if (payload.value === void 0) {
          if (def.innerType._zod.optin !== "defaulted") return payload;
          let result = def.innerType._zod.run({ value: payload.value, issues: [] }, ctx);
          return result instanceof Promise ? result.then((result2) => handleOptionalResult(payload, result2)) : handleOptionalResult(payload, result);
        }
        return def.innerType._zod.run(payload, ctx);
      };
    });
    var $ZodExactOptional = $constructor("$ZodExactOptional", (inst, def) => {
      $ZodOptional.init(inst, def), defineLazyInternal(inst, "values", (zod) => zod.def.innerType._zod.values), defineLazyInternal(inst, "pattern", (zod) => zod.def.innerType._zod.pattern), inst._zod.parse = (payload, ctx) => def.innerType._zod.run(payload, ctx);
    });
    var $ZodNullable = $constructor("$ZodNullable", (inst, def) => {
      $ZodType.init(inst, def), defineLazyInternal(inst, "optin", (zod) => zod.def.innerType._zod.optin), defineLazyInternal(inst, "optout", (zod) => zod.def.innerType._zod.optout), defineLazyInternal(inst, "pattern", (zod) => {
        let pattern = zod.def.innerType._zod.pattern;
        return pattern ? new RegExp(`^(${cleanRegex(pattern.source)}|null)$`) : void 0;
      }), defineLazyInternal(inst, "values", (zod) => zod.def.innerType._zod.values ? /* @__PURE__ */ new Set([...zod.def.innerType._zod.values, null]) : void 0), inst._zod.parse = (payload, ctx) => payload.value === null ? payload : def.innerType._zod.run(payload, ctx);
    });
    var $ZodDefault = $constructor("$ZodDefault", (inst, def) => {
      $ZodType.init(inst, def), inst._zod.optin = "defaulted", defineLazyInternal(inst, "values", (zod) => zod.def.innerType._zod.values), inst._zod.parse = (payload, ctx) => {
        if (ctx.direction === "backward") return def.innerType._zod.run(payload, ctx);
        if (payload.value === void 0) return payload.value = def.defaultValue, payload;
        let result = def.innerType._zod.run(payload, ctx);
        return result instanceof Promise ? result.then((result2) => handleDefaultResult(result2, def)) : handleDefaultResult(result, def);
      };
    });
    function handleDefaultResult(payload, def) {
      return payload.value === void 0 && (payload.value = def.defaultValue), payload;
    }
    var $ZodPrefault = $constructor("$ZodPrefault", (inst, def) => {
      $ZodType.init(inst, def), inst._zod.optin = "defaulted", defineLazyInternal(inst, "values", (zod) => zod.def.innerType._zod.values), inst._zod.parse = (payload, ctx) => (ctx.direction === "backward" || payload.value === void 0 && (payload.value = def.defaultValue), def.innerType._zod.run(payload, ctx));
    });
    var $ZodNonOptional = $constructor("$ZodNonOptional", (inst, def) => {
      $ZodType.init(inst, def), defineLazyInternal(inst, "values", (zod) => {
        let v = zod.def.innerType._zod.values;
        return v ? new Set([...v].filter((x) => x !== void 0)) : void 0;
      }), inst._zod.parse = (payload, ctx) => {
        let result = def.innerType._zod.run(payload, ctx);
        return result instanceof Promise ? result.then((result2) => handleNonOptionalResult(result2, inst)) : handleNonOptionalResult(result, inst);
      };
    });
    function handleNonOptionalResult(payload, inst) {
      return !payload.issues.length && payload.value === void 0 && payload.issues.push({ code: "invalid_type", expected: "nonoptional", input: payload.value, inst }), payload;
    }
    function handleCatchResult(payload, result, def, ctx) {
      return result.issues.length ? (payload.value = def.catchValue({ ...result, value: payload.value, error: { issues: result.issues.map((iss) => finalizeIssue(iss, ctx, config())) }, input: payload.value }), payload) : (payload.value = result.value, result.memo && (payload.memo = true), payload);
    }
    var $ZodCatch = $constructor("$ZodCatch", (inst, def) => {
      $ZodType.init(inst, def), defineLazyInternal(inst, "optin", (zod) => zod.def.innerType._zod.optin === "defaulted" ? "defaulted" : "optional"), defineLazyInternal(inst, "optout", (zod) => zod.def.innerType._zod.optout), defineLazyInternal(inst, "values", (zod) => zod.def.innerType._zod.values), inst._zod.parse = (payload, ctx) => {
        if (ctx.direction === "backward") return def.innerType._zod.run(payload, ctx);
        let result = def.innerType._zod.run({ value: payload.value, issues: [] }, ctx);
        return result instanceof Promise ? result.then((result2) => handleCatchResult(payload, result2, def, ctx)) : handleCatchResult(payload, result, def, ctx);
      };
    });
    var $ZodPipe = $constructor("$ZodPipe", (inst, def) => {
      $ZodType.init(inst, def), defineLazyInternal(inst, "values", (zod) => zod.def.in._zod.values), defineLazyInternal(inst, "optin", (zod) => zod.def.in._zod.optin), defineLazyInternal(inst, "optout", (zod) => zod.def.out._zod.optout), defineLazyInternal(inst, "propValues", (zod) => zod.def.in._zod.propValues), inst._zod.parse = (payload, ctx) => {
        if (ctx.direction === "backward") {
          let right = def.out._zod.run(payload, ctx);
          return right instanceof Promise ? right.then((right2) => handlePipeResult(right2, def.in, ctx)) : handlePipeResult(right, def.in, ctx);
        }
        let left = def.in._zod.run(payload, ctx);
        return left instanceof Promise ? left.then((left2) => handlePipeResult(left2, def.out, ctx)) : handlePipeResult(left, def.out, ctx);
      };
    });
    function handlePipeResult(left, next, ctx) {
      return left.issues.some((iss) => iss.code !== "unrecognized_keys") ? (left.aborted = true, left) : next._zod.run({ value: left.value, issues: left.issues }, ctx);
    }
    var $ZodReadonly = $constructor("$ZodReadonly", (inst, def) => {
      $ZodType.init(inst, def), defineLazyInternal(inst, "propValues", (zod) => zod.def.innerType._zod.propValues), defineLazyInternal(inst, "values", (zod) => zod.def.innerType._zod.values), defineLazyInternal(inst, "optin", (zod) => zod.def.innerType?._zod?.optin), defineLazyInternal(inst, "optout", (zod) => zod.def.innerType?._zod?.optout), inst._zod.parse = (payload, ctx) => {
        if (ctx.direction === "backward") return def.innerType._zod.run(payload, ctx);
        let result = def.innerType._zod.run(payload, ctx);
        return result instanceof Promise ? result.then(handleReadonlyResult) : handleReadonlyResult(result);
      };
    });
    function handleReadonlyResult(payload) {
      return payload.memo || (payload.value = Object.freeze(payload.value)), payload;
    }
    var $ZodCustom = $constructor("$ZodCustom", (inst, def) => {
      $ZodCheck.init(inst, def), $ZodType.init(inst, def), inst._zod.parse = (payload, _) => payload, inst._zod.check = (payload) => {
        let input = payload.value, r = def.fn(input);
        if (r instanceof Promise) return r.then((r2) => handleRefineResult(r2, payload, input, inst));
        handleRefineResult(r, payload, input, inst);
      };
    });
    function handleRefineResult(result, payload, input, inst) {
      if (!result) {
        let _iss = { code: "custom", input, inst, path: [...inst._zod.def.path ?? []], continue: !inst._zod.def.abort };
        inst._zod.def.params && (_iss.params = inst._zod.def.params), payload.issues.push(issue(_iss));
      }
    }
    var $ZodCyclicError = class extends Error {
      constructor() {
        super("Cannot parse a reference cycle that closes through a transform"), this.name = "ZodCyclicError";
      }
    };
    var STATE = "~memo";
    var NO_ISSUES = [];
    function isRef(value) {
      return value !== null && typeof value == "object";
    }
    function cloneIssues(issues) {
      return issues.map((iss) => iss.path ? { ...iss, path: iss.path.slice() } : { ...iss });
    }
    var recursive = /* @__PURE__ */ new WeakMap();
    var NONE = 0;
    var ASSUMED = 1;
    var PROVEN = 2;
    function isRecursive(inst, stack, resolve) {
      let cached2 = recursive.get(inst);
      if (cached2 !== void 0) return cached2 ? PROVEN : NONE;
      if (stack.has(inst)) return PROVEN;
      stack.add(inst);
      let result = NONE, check = (child) => {
        if (result !== PROVEN && child?._zod) {
          let answer = isRecursive(child, stack, resolve);
          answer > result && (result = answer);
        }
      }, shape = (sh, spread) => {
        let answer = NONE;
        for (let key of Reflect.ownKeys(sh)) {
          let desc = Object.getOwnPropertyDescriptor(sh, key);
          if (spread && !desc.enumerable) continue;
          let child = desc.get ? ASSUMED : desc.value?._zod ? isRecursive(desc.value, stack, resolve) : NONE;
          child > answer && (answer = child);
        }
        return answer;
      }, merge2 = (answer) => {
        answer > result && (result = answer);
      }, def = inst._zod.def, kind = def.type;
      switch (kind) {
        case "object": {
          let raw = rawShape(def);
          merge2(raw ? shape(raw, true) : ASSUMED), check(def.catchall);
          break;
        }
        case "array":
          check(def.element);
          break;
        case "tuple":
          for (let el of def.items) check(el);
          check(def.rest);
          break;
        case "record":
        case "map":
          check(def.keyType), check(def.valueType);
          break;
        case "set":
          check(def.valueType);
          break;
        case "union":
          for (let el of def.options) check(el);
          break;
        case "intersection":
          check(def.left), check(def.right);
          break;
        case "optional":
        case "nullable":
        case "default":
        case "prefault":
        case "catch":
        case "readonly":
        case "nonoptional":
        case "promise":
        case "success":
          check(def.innerType);
          break;
        case "pipe":
          check(def.in), check(def.out);
          break;
        case "function":
          check(def.input), check(def.output);
          break;
        case "lazy": {
          let inner = def._cachedInner ?? (resolve ? inst._zod.innerType : void 0);
          merge2(inner ? isRecursive(inner, stack, false) : ASSUMED);
          break;
        }
        case "template_literal":
        case "string":
        case "number":
        case "int":
        case "boolean":
        case "bigint":
        case "symbol":
        case "undefined":
        case "null":
        case "void":
        case "never":
        case "any":
        case "unknown":
        case "date":
        case "nan":
        case "enum":
        case "literal":
        case "file":
        case "transform":
        case "custom":
          break;
        default:
          for (let key in def) {
            let desc = Object.getOwnPropertyDescriptor(def, key);
            if (!desc || desc.get) continue;
            let value = desc.value;
            if (!(!value || typeof value != "object")) {
              if (value._zod) check(value);
              else if (Array.isArray(value)) for (let el of value) check(el);
            }
          }
      }
      return stack.delete(inst), settle(inst, result);
    }
    function settle(inst, answer) {
      return answer !== ASSUMED && recursive.set(inst, answer === PROVEN), answer;
    }
    function bucketFor(state, inst) {
      let bucket = state.buckets.get(inst);
      return bucket || (bucket = /* @__PURE__ */ new WeakMap(), state.buckets.set(inst, bucket)), bucket;
    }
    var handoff;
    var open = [];
    var memo = { alloc(_inst, payload, empty) {
      let bucket = handoff;
      if (!bucket) return empty;
      handoff = void 0;
      let entry = { value: empty, issues: null };
      return bucket.set(payload.value, entry), open.push(entry), empty;
    }, guard(inst) {
      var _a3;
      (_a3 = inst._zod).deferred ?? (_a3.deferred = []), inst._zod.deferred.push(() => {
        let base = inst._zod.parse, wrapped = (payload, ctx) => {
          if (ctx.direction !== "backward" && isBackEdge(ctx, payload.value)) throw new $ZodCyclicError();
          return base(payload, ctx);
        };
        inst._zod.parse = wrapped, inst._zod.run === base && (inst._zod.run = wrapped);
      });
    }, attach(inst) {
      var _a3;
      let isRecursiveInst, rechecked = false, lastCtx, lastBucket;
      (_a3 = inst._zod).deferred ?? (_a3.deferred = []), inst._zod.deferred.push(() => {
        let base = inst._zod.parse, wrapped = (payload, ctx) => {
          if (isRecursiveInst === void 0) {
            let walked = isRecursive(inst, /* @__PURE__ */ new Set(), false);
            if (walked === NONE) return inst._zod.parse = base, inst._zod.run === wrapped && (inst._zod.run = base), base(payload, ctx);
            walked === PROVEN || rechecked ? isRecursiveInst = true : rechecked = true;
          }
          let input = payload.value;
          if (!isRef(input)) return base(payload, ctx);
          let state = ctx[STATE];
          state || (state = { buckets: /* @__PURE__ */ new WeakMap(), backEdges: void 0 }, ctx[STATE] = state);
          let bucket;
          lastCtx === ctx ? bucket = lastBucket : (bucket = bucketFor(state, inst), lastCtx = ctx, lastBucket = bucket);
          let hit = bucket.get(input);
          if (hit) return payload.value = hit.value, hit.issues ? hit.issues.length && payload.issues.push(...cloneIssues(hit.issues)) : (payload.memo = true, state.backEdges ?? (state.backEdges = /* @__PURE__ */ new WeakSet()), state.backEdges.add(hit.value)), payload;
          handoff = bucket;
          let depth = open.length, result = base(payload, ctx);
          handoff = void 0;
          let entry = open.length > depth ? open.pop() : void 0;
          return result instanceof Promise ? result.then((r) => (entry && (entry.issues = r.issues.length ? cloneIssues(r.issues) : NO_ISSUES), r)) : (entry && (entry.issues = result.issues.length ? cloneIssues(result.issues) : NO_ISSUES), result);
        };
        inst._zod.parse = wrapped, inst._zod.run === base && (inst._zod.run = wrapped);
      });
    } };
    function memoizer() {
      return memo;
    }
    function isBackEdge(ctx, value) {
      let backEdges = ctx[STATE]?.backEdges;
      return backEdges !== void 0 && isRef(value) && backEdges.has(value);
    }
    var error = () => {
      let Sizable = { string: { unit: "characters", verb: "to have" }, file: { unit: "bytes", verb: "to have" }, array: { unit: "items", verb: "to have" }, set: { unit: "items", verb: "to have" }, map: { unit: "entries", verb: "to have" } };
      function getSizing(origin) {
        return Sizable[origin] ?? null;
      }
      let FormatDictionary = { regex: "input", email: "email address", url: "URL", emoji: "emoji", uuid: "UUID", uuidv4: "UUIDv4", uuidv6: "UUIDv6", nanoid: "nanoid", guid: "GUID", cuid: "cuid", cuid2: "cuid2", ulid: "ULID", xid: "XID", ksuid: "KSUID", datetime: "ISO datetime", date: "ISO date", time: "ISO time", duration: "ISO duration", ipv4: "IPv4 address", ipv6: "IPv6 address", mac: "MAC address", cidrv4: "IPv4 range", cidrv6: "IPv6 range", base64: "base64-encoded string", base64url: "base64url-encoded string", json_string: "JSON string", e164: "E.164 number", currency_code: "currency code", credit_card: "credit card number", iban: "IBAN", jwt: "JWT", template_literal: "input" }, TypeDictionary = { nan: "NaN" };
      function getTypeName(type, input) {
        return type === "number" && typeof input == "number" && !Number.isFinite(input) ? String(input) : TypeDictionary[type] ?? type;
      }
      return (issue2) => {
        switch (issue2.code) {
          case "invalid_type": {
            let expected = getTypeName(issue2.expected), receivedType = parsedType(issue2.input), received = getTypeName(receivedType, issue2.input);
            return `Invalid input: expected ${expected}, received ${received}`;
          }
          case "invalid_value":
            return issue2.values.length === 1 ? `Invalid input: expected ${stringifyPrimitive(issue2.values[0])}` : `Invalid option: expected one of ${joinValues(issue2.values, "|")}`;
          case "too_big": {
            let adj = issue2.exact ? "exactly " : issue2.inclusive ? "<=" : "<", sizing = getSizing(issue2.origin);
            return sizing ? `Too big: expected ${issue2.origin ?? "value"} to have ${adj}${issue2.maximum.toString()} ${sizing.unit ?? "elements"}` : `Too big: expected ${issue2.origin ?? "value"} to be ${adj}${issue2.maximum.toString()}`;
          }
          case "too_small": {
            let adj = issue2.exact ? "exactly " : issue2.inclusive ? ">=" : ">", sizing = getSizing(issue2.origin);
            return sizing ? `Too small: expected ${issue2.origin} to have ${adj}${issue2.minimum.toString()} ${sizing.unit}` : `Too small: expected ${issue2.origin} to be ${adj}${issue2.minimum.toString()}`;
          }
          case "invalid_format": {
            let _issue = issue2;
            return _issue.format === "starts_with" ? `Invalid string: must start with "${_issue.prefix}"` : _issue.format === "ends_with" ? `Invalid string: must end with "${_issue.suffix}"` : _issue.format === "includes" ? `Invalid string: must include "${_issue.includes}"` : _issue.format === "regex" ? `Invalid string: must match pattern ${_issue.pattern}` : `Invalid ${FormatDictionary[_issue.format] ?? issue2.format}`;
          }
          case "not_multiple_of":
            return `Invalid number: must be a multiple of ${issue2.divisor}`;
          case "unrecognized_keys":
            return `Unrecognized key${issue2.keys.length > 1 ? "s" : ""}: ${joinValues(issue2.keys, ", ")}`;
          case "invalid_key":
            return `Invalid key in ${issue2.origin}`;
          case "invalid_union":
            return issue2.options && Array.isArray(issue2.options) && issue2.options.length > 0 ? `Invalid discriminator value. Expected ${issue2.options.map((o) => `'${o}'`).join(" | ")}` : issue2.inclusive === false ? "Invalid input: more than one option matched" : "Invalid input";
          case "invalid_element":
            return `Invalid value in ${issue2.origin}`;
          default:
            return "Invalid input";
        }
      };
    };
    function en_default() {
      return { localeError: error() };
    }
    var _a2;
    var $ZodRegistry = class {
      constructor() {
        this._map = /* @__PURE__ */ new WeakMap(), this._idmap = /* @__PURE__ */ new Map();
      }
      add(schema, ..._meta) {
        let meta2 = _meta[0];
        return this._map.set(schema, meta2), meta2 && typeof meta2 == "object" && "id" in meta2 && this._idmap.set(meta2.id, schema), this;
      }
      clear() {
        return this._map = /* @__PURE__ */ new WeakMap(), this._idmap = /* @__PURE__ */ new Map(), this;
      }
      remove(schema) {
        let meta2 = this._map.get(schema);
        return meta2 && typeof meta2 == "object" && "id" in meta2 && this._idmap.delete(meta2.id), this._map.delete(schema), this;
      }
      get(schema) {
        let p = schema._zod.parent;
        if (p) {
          let pm = { ...this.get(p) ?? {} };
          delete pm.id;
          let f = { ...pm, ...this._map.get(schema) };
          return Object.keys(f).length ? f : void 0;
        }
        return this._map.get(schema);
      }
      has(schema) {
        return this._map.has(schema);
      }
    };
    function registry() {
      return new $ZodRegistry();
    }
    (_a2 = globalThis).__zod_globalRegistry ?? (_a2.__zod_globalRegistry = registry());
    var globalRegistry = globalThis.__zod_globalRegistry;
    function snapshotChecks(def) {
      return def.checks && (def.checks = [...def.checks]), def;
    }
    function _string(Class2, params) {
      return new Class2(snapshotChecks({ type: "string", ...normalizeParams(params) }));
    }
    function _email(Class2, params) {
      return new Class2({ type: "string", format: "email", check: "string_format", abort: false, ...normalizeParams(params) });
    }
    function _guid(Class2, params) {
      return new Class2({ type: "string", format: "guid", check: "string_format", abort: false, ...normalizeParams(params) });
    }
    function _uuid(Class2, params) {
      return new Class2({ type: "string", format: "uuid", check: "string_format", abort: false, ...normalizeParams(params) });
    }
    function _uuidv4(Class2, params) {
      return new Class2({ type: "string", format: "uuid", check: "string_format", abort: false, version: "v4", ...normalizeParams(params) });
    }
    function _uuidv6(Class2, params) {
      return new Class2({ type: "string", format: "uuid", check: "string_format", abort: false, version: "v6", ...normalizeParams(params) });
    }
    function _uuidv7(Class2, params) {
      return new Class2({ type: "string", format: "uuid", check: "string_format", abort: false, version: "v7", ...normalizeParams(params) });
    }
    function _url(Class2, params) {
      return new Class2({ type: "string", format: "url", check: "string_format", abort: false, ...normalizeParams(params) });
    }
    function _emoji2(Class2, params) {
      return new Class2({ type: "string", format: "emoji", check: "string_format", abort: false, ...normalizeParams(params) });
    }
    function _nanoid(Class2, params) {
      return new Class2({ type: "string", format: "nanoid", check: "string_format", abort: false, ...normalizeParams(params) });
    }
    function _cuid(Class2, params) {
      return new Class2({ type: "string", format: "cuid", check: "string_format", abort: false, ...normalizeParams(params) });
    }
    function _cuid2(Class2, params) {
      return new Class2({ type: "string", format: "cuid2", check: "string_format", abort: false, ...normalizeParams(params) });
    }
    function _ulid(Class2, params) {
      return new Class2({ type: "string", format: "ulid", check: "string_format", abort: false, ...normalizeParams(params) });
    }
    function _xid(Class2, params) {
      return new Class2({ type: "string", format: "xid", check: "string_format", abort: false, ...normalizeParams(params) });
    }
    function _ksuid(Class2, params) {
      return new Class2({ type: "string", format: "ksuid", check: "string_format", abort: false, ...normalizeParams(params) });
    }
    function _ipv4(Class2, params) {
      return new Class2({ type: "string", format: "ipv4", check: "string_format", abort: false, ...normalizeParams(params) });
    }
    function _ipv6(Class2, params) {
      return new Class2({ type: "string", format: "ipv6", check: "string_format", abort: false, ...normalizeParams(params) });
    }
    function _cidrv4(Class2, params) {
      return new Class2({ type: "string", format: "cidrv4", check: "string_format", abort: false, ...normalizeParams(params) });
    }
    function _cidrv6(Class2, params) {
      return new Class2({ type: "string", format: "cidrv6", check: "string_format", abort: false, ...normalizeParams(params) });
    }
    function _base64(Class2, params) {
      return new Class2({ type: "string", format: "base64", check: "string_format", abort: false, ...normalizeParams(params) });
    }
    function _base64url(Class2, params) {
      return new Class2({ type: "string", format: "base64url", check: "string_format", abort: false, ...normalizeParams(params) });
    }
    function _e164(Class2, params) {
      return new Class2({ type: "string", format: "e164", check: "string_format", abort: false, ...normalizeParams(params) });
    }
    function _jwt(Class2, params) {
      return new Class2({ type: "string", format: "jwt", check: "string_format", abort: false, ...normalizeParams(params) });
    }
    function _isoDateTime(Class2, params) {
      return new Class2({ type: "string", format: "datetime", check: "string_format", offset: false, local: false, precision: null, ...normalizeParams(params) });
    }
    function _isoDate(Class2, params) {
      return new Class2({ type: "string", format: "date", check: "string_format", ...normalizeParams(params) });
    }
    function _isoTime(Class2, params) {
      return new Class2({ type: "string", format: "time", check: "string_format", precision: null, ...normalizeParams(params) });
    }
    function _isoDuration(Class2, params) {
      return new Class2({ type: "string", format: "duration", check: "string_format", ...normalizeParams(params) });
    }
    function _number(Class2, params) {
      return new Class2(snapshotChecks({ type: "number", checks: [], ...normalizeParams(params) }));
    }
    function _int(Class2, params) {
      return new Class2({ type: "number", check: "number_format", abort: false, format: "safeint", ...normalizeParams(params) });
    }
    function _boolean(Class2, params) {
      return new Class2({ type: "boolean", ...normalizeParams(params) });
    }
    function _unknown(Class2) {
      return new Class2({ type: "unknown" });
    }
    function _never(Class2, params) {
      return new Class2({ type: "never", ...normalizeParams(params) });
    }
    function _lt(value, params) {
      return new $ZodCheckLessThan({ check: "less_than", ...normalizeParams(params), value, inclusive: false });
    }
    function _lte(value, params) {
      return new $ZodCheckLessThan({ check: "less_than", ...normalizeParams(params), value, inclusive: true });
    }
    function _gt(value, params) {
      return new $ZodCheckGreaterThan({ check: "greater_than", ...normalizeParams(params), value, inclusive: false });
    }
    function _gte(value, params) {
      return new $ZodCheckGreaterThan({ check: "greater_than", ...normalizeParams(params), value, inclusive: true });
    }
    function _multipleOf(value, params) {
      return new $ZodCheckMultipleOf({ check: "multiple_of", ...normalizeParams(params), value });
    }
    function _maxLength(maximum, params) {
      return new $ZodCheckMaxLength({ check: "max_length", ...normalizeParams(params), maximum });
    }
    function _minLength(minimum, params) {
      return new $ZodCheckMinLength({ check: "min_length", ...normalizeParams(params), minimum });
    }
    function _length(length, params) {
      return new $ZodCheckLengthEquals({ check: "length_equals", ...normalizeParams(params), length });
    }
    function _regex(pattern, params) {
      return new $ZodCheckRegex({ check: "string_format", format: "regex", ...normalizeParams(params), pattern });
    }
    function _lowercase(params) {
      return new $ZodCheckLowerCase({ check: "string_format", format: "lowercase", ...normalizeParams(params) });
    }
    function _uppercase(params) {
      return new $ZodCheckUpperCase({ check: "string_format", format: "uppercase", ...normalizeParams(params) });
    }
    function _includes(includes, params) {
      return new $ZodCheckIncludes({ check: "string_format", format: "includes", ...normalizeParams(params), includes });
    }
    function _startsWith(prefix, params) {
      return new $ZodCheckStartsWith({ check: "string_format", format: "starts_with", ...normalizeParams(params), prefix });
    }
    function _endsWith(suffix, params) {
      return new $ZodCheckEndsWith({ check: "string_format", format: "ends_with", ...normalizeParams(params), suffix });
    }
    function _overwrite(tx) {
      return new $ZodCheckOverwrite({ check: "overwrite", tx });
    }
    function _normalize(form) {
      return _overwrite((input) => input.normalize(form));
    }
    function _trim() {
      return _overwrite((input) => input.trim());
    }
    function _toLowerCase() {
      return _overwrite((input) => input.toLowerCase());
    }
    function _toUpperCase() {
      return _overwrite((input) => input.toUpperCase());
    }
    function _slugify() {
      return _overwrite((input) => slugify(input));
    }
    function _array(Class2, element, params) {
      return new Class2({ type: "array", element, ...normalizeParams(params) });
    }
    function _refine(Class2, fn, _params) {
      return new Class2({ type: "custom", check: "custom", fn, ...normalizeParams(_params) });
    }
    function _superRefine(fn, params) {
      let ch = _check((payload) => (payload.addIssue = (issue2) => {
        if (typeof issue2 == "string") payload.issues.push(issue(issue2, payload.value, ch._zod.def));
        else {
          let _issue = issue2;
          _issue.fatal && (_issue.continue = false), _issue.code ?? (_issue.code = "custom"), "input" in _issue || (_issue.input = payload.value), _issue.inst ?? (_issue.inst = ch), _issue.continue ?? (_issue.continue = !ch._zod.def.abort), payload.issues.push(issue(_issue));
        }
      }, fn(payload.value, payload)), params);
      return ch;
    }
    function _check(fn, params) {
      let ch = new $ZodCheck({ check: "custom", ...normalizeParams(params) });
      return ch._zod.check = fn, ch;
    }
    function assignProps(target, ...sources) {
      for (let source of sources) for (let key of Reflect.ownKeys(source)) Object.prototype.propertyIsEnumerable.call(source, key) && assignProp(target, key, source[key]);
      return target;
    }
    function initializeContext(params) {
      let target = params?.target ?? "draft-2020-12";
      return target === "draft-4" && (target = "draft-04"), target === "draft-7" && (target = "draft-07"), { processors: params.processors ?? {}, metadataRegistry: params?.metadata ?? globalRegistry, target, unrepresentable: params?.unrepresentable ?? "throw", override: params?.override ?? (() => {
      }), io: params?.io ?? "output", counter: 0, seen: /* @__PURE__ */ new Map(), sharedDefsExtractedFor: void 0, sharedEmitDoneFor: void 0, cycles: params?.cycles ?? "ref", reused: params?.reused ?? "inline", intersections: [], deferred: [], external: params?.external ?? void 0 };
    }
    function handleUnrepresentable(schema, ctx, json, params, message) {
      let result = typeof ctx.unrepresentable == "function" ? ctx.unrepresentable({ zodSchema: schema, path: params.path, message }) : ctx.unrepresentable;
      if (result === "any") return false;
      if (result === void 0 || result === "throw") throw new Error(message);
      return Object.assign(json, result), true;
    }
    function processSchema(schema, ctx, _params = { path: [], schemaPath: [] }) {
      var _a3;
      let def = schema._zod.def, seen = ctx.seen.get(schema);
      if (seen) return seen.count++, _params.schemaPath.includes(schema) && (seen.cycle = _params.path), seen.schema;
      let result = { schema: {}, count: 1, cycle: void 0, path: _params.path };
      ctx.seen.set(schema, result), ctx.sharedDefsExtractedFor = void 0, ctx.sharedEmitDoneFor = void 0;
      let overrideSchema = schema._zod.toJSONSchema?.();
      if (overrideSchema) result.schema = overrideSchema;
      else {
        let params = { ..._params, schemaPath: [..._params.schemaPath, schema], path: _params.path };
        if (schema._zod.processJSONSchema) schema._zod.processJSONSchema(ctx, result.schema, params);
        else {
          let _json = result.schema, processor = ctx.processors[def.type];
          if (!processor) throw new Error(`[toJSONSchema]: Non-representable type encountered: ${def.type}`);
          processor(schema, ctx, _json, params);
        }
        let parent = schema._zod.parent;
        parent && (result.ref || (result.ref = parent), processSchema(parent, ctx, params), ctx.seen.get(parent).isParent = true);
      }
      let meta2 = ctx.metadataRegistry.get(schema);
      return meta2 && assignProps(result.schema, meta2), ctx.io === "input" && isTransforming(schema) && (delete result.schema.examples, delete result.schema.default), ctx.io === "input" && "_prefault" in result.schema && ((_a3 = result.schema).default ?? (_a3.default = result.schema._prefault)), delete result.schema._prefault, ctx.seen.get(schema).schema;
    }
    function encodeJSONPointerSegment(segment) {
      return segment.replace(/~/g, "~0").replace(/\//g, "~1");
    }
    function extractDefs(ctx, schema) {
      let root = ctx.seen.get(schema);
      if (!root) throw new Error("Unprocessed schema. This is a bug in Zod.");
      if (ctx.external && ctx.sharedDefsExtractedFor === ctx.external) return;
      let idToSchema = /* @__PURE__ */ new Map();
      for (let entry of ctx.seen.entries()) {
        let id = ctx.metadataRegistry.get(entry[0])?.id;
        if (id) {
          let existing = idToSchema.get(id);
          if (existing && existing !== entry[0]) throw new Error(`Duplicate schema id "${id}" detected during JSON Schema conversion. Two different schemas cannot share the same id when converted together.`);
          idToSchema.set(id, entry[0]);
        }
      }
      let makeURI = (entry) => {
        let defsSegment = ctx.target === "draft-2020-12" ? "$defs" : "definitions";
        if (ctx.external) {
          let externalId = ctx.external.registry.get(entry[0])?.id, uriGenerator = ctx.external.uri ?? ((id2) => id2);
          if (externalId) return { ref: uriGenerator(externalId) };
          let id = entry[1].defId ?? entry[1].schema.id ?? `schema${ctx.counter++}`;
          return entry[1].defId = id, { defId: id, ref: `${uriGenerator("__shared")}#/${defsSegment}/${encodeJSONPointerSegment(id)}` };
        }
        let uriPrefix = "#", defUriPrefix = `${uriPrefix}/${defsSegment}/`;
        if (entry[1] === root && !entry[1].schema.id) return { ref: uriPrefix };
        let defId = entry[1].schema.id ?? `__schema${ctx.counter++}`;
        return { defId, ref: defUriPrefix + encodeJSONPointerSegment(defId) };
      }, extractToDef = (entry) => {
        if (entry[1].schema.$ref) return;
        let seen = entry[1], { ref, defId } = makeURI(entry);
        seen.def = { ...seen.schema }, defId && (seen.defId = defId);
        let schema2 = seen.schema;
        for (let key in schema2) delete schema2[key];
        schema2.$ref = ref;
      };
      if (ctx.cycles === "throw") for (let entry of ctx.seen.entries()) {
        let seen = entry[1];
        if (seen.cycle) throw new Error(`Cycle detected: #/${seen.cycle?.join("/")}/<root>

Set the \`cycles\` parameter to \`"ref"\` to resolve cyclical schemas with defs.`);
      }
      for (let entry of ctx.seen.entries()) {
        let seen = entry[1];
        if (schema === entry[0]) {
          extractToDef(entry);
          continue;
        }
        if (ctx.external) {
          let ext = ctx.external.registry.get(entry[0])?.id;
          if (schema !== entry[0] && ext) {
            extractToDef(entry);
            continue;
          }
        }
        if (ctx.metadataRegistry.get(entry[0])?.id) {
          extractToDef(entry);
          continue;
        }
        if (seen.cycle) {
          extractToDef(entry);
          continue;
        }
        seen.count > 1 && ctx.reused === "ref" && extractToDef(entry);
      }
      ctx.external && (ctx.sharedDefsExtractedFor = ctx.external);
    }
    function compactTypeUnion(schema) {
      let options = schema.anyOf;
      if (!Array.isArray(options) || options.length === 0 || schema.type !== void 0) return;
      let types = [];
      for (let option of options) {
        if (!option || typeof option != "object") return;
        compactTypeUnion(option);
        let keys = Object.keys(option);
        if (keys.length !== 1 || keys[0] !== "type") return;
        let type = option.type;
        for (let member of Array.isArray(type) ? type : [type]) {
          if (typeof member != "string") return;
          types.includes(member) || types.push(member);
        }
      }
      delete schema.anyOf, schema.type = types.length === 1 ? types[0] : types;
    }
    var FOLDABLE_KEYS = /* @__PURE__ */ new Set(["type", "properties", "required", "additionalProperties"]);
    var UNION_KEYS = ["oneOf", "anyOf"];
    function undeclaredConstraint(member) {
      let extra = member.additionalProperties;
      return extra === void 0 || extra === false || typeof extra != "object" || extra === null ? null : Object.keys(extra).length ? extra : null;
    }
    function foldObjects(members2) {
      let objects = [];
      for (let member of members2) {
        if (typeof member != "object" || member.type !== "object") return null;
        for (let key in member) if (!FOLDABLE_KEYS.has(key)) return null;
        objects.push(member);
      }
      let properties = {}, required2 = /* @__PURE__ */ new Set();
      for (let object2 of objects) {
        for (let key in object2.properties) {
          if (Object.prototype.hasOwnProperty.call(properties, key)) continue;
          let parts = [];
          for (let other of objects) {
            let part = other.properties?.[key] ?? undeclaredConstraint(other);
            part != null && (parts.some((seen) => JSON.stringify(seen) === JSON.stringify(part)) || parts.push(part));
          }
          let merged = parts.length === 1 ? parts[0] : foldObjects(parts) ?? { allOf: parts };
          assignProp(properties, key, merged);
        }
        for (let key of object2.required ?? []) required2.add(key);
      }
      let folded = { type: "object", properties };
      if (required2.size && (folded.required = [...required2]), objects.every((object2) => object2.additionalProperties === false)) folded.additionalProperties = false;
      else {
        let constraints = [];
        for (let object2 of objects) {
          let constraint = undeclaredConstraint(object2);
          constraint && !constraints.some((seen) => JSON.stringify(seen) === JSON.stringify(constraint)) && constraints.push(constraint);
        }
        constraints.length === 1 ? folded.additionalProperties = constraints[0] : constraints.length > 1 && (folded.additionalProperties = { allOf: constraints });
      }
      return folded;
    }
    function foldIntersection(json) {
      let allOf = json.allOf;
      if (!Array.isArray(allOf) || allOf.length < 2) return;
      for (let key of FOLDABLE_KEYS) if (key in json) return;
      let unions = allOf.filter((m) => UNION_KEYS.some((k) => Array.isArray(m[k]))), folded = null;
      if (!unions.length) folded = foldObjects(allOf);
      else {
        let union2 = unions[0], keyword = UNION_KEYS.find((k) => Array.isArray(union2[k]));
        if (Object.keys(union2).length !== 1) return;
        let rest = allOf.filter((m) => m !== union2), branches = union2[keyword].map((branch) => foldObjects([...rest, branch]));
        if (branches.some((b) => !b)) return;
        folded = { [keyword]: branches };
      }
      folded && (delete json.allOf, assignProps(json, folded));
    }
    function finalize(ctx, schema) {
      let root = ctx.seen.get(schema);
      if (!root) throw new Error("Unprocessed schema. This is a bug in Zod.");
      let flattenRef = (zodSchema) => {
        let seen = ctx.seen.get(zodSchema);
        if (seen.ref === null) return;
        let schema2 = seen.def ?? seen.schema, _cached = { ...schema2 }, ref = seen.ref;
        if (seen.ref = null, ref) {
          flattenRef(ref);
          let refSeen = ctx.seen.get(ref), refSchema = refSeen.schema;
          if (refSchema.$ref && (ctx.target === "draft-07" || ctx.target === "draft-04" || ctx.target === "openapi-3.0") ? (schema2.allOf = schema2.allOf ?? [], schema2.allOf.push(refSchema)) : assignProps(schema2, refSchema), assignProps(schema2, _cached), zodSchema._zod.parent === ref) for (let key in schema2) key === "$ref" || key === "allOf" || key in _cached || delete schema2[key];
          if (refSchema.$ref && refSeen.def) for (let key in schema2) key === "$ref" || key === "allOf" || key in refSeen.def && JSON.stringify(schema2[key]) === JSON.stringify(refSeen.def[key]) && delete schema2[key];
        }
        let parent = zodSchema._zod.parent;
        if (parent && parent !== ref) {
          flattenRef(parent);
          let parentSeen = ctx.seen.get(parent);
          if (parentSeen?.schema.$ref && (schema2.$ref = parentSeen.schema.$ref, parentSeen.def)) for (let key in schema2) key === "$ref" || key === "allOf" || key in parentSeen.def && JSON.stringify(schema2[key]) === JSON.stringify(parentSeen.def[key]) && delete schema2[key];
        }
        ctx.override({ zodSchema, jsonSchema: schema2, path: seen.path ?? [] });
      };
      if (!ctx.external || ctx.sharedEmitDoneFor !== ctx.external) {
        for (let entry of [...ctx.seen.entries()].reverse()) flattenRef(entry[0]);
        if (ctx.target !== "openapi-3.0") for (let entry of ctx.seen.entries()) compactTypeUnion(entry[1].def ?? entry[1].schema);
        for (let rewrite of ctx.deferred) rewrite();
        if (ctx.intersections.length) {
          let carriers = /* @__PURE__ */ new Map();
          for (let seen of ctx.seen.values()) for (let json of [seen.schema, seen.def]) {
            let allOf = json?.allOf;
            if (!Array.isArray(allOf)) continue;
            let existing = carriers.get(allOf);
            existing ? existing.push(json) : carriers.set(allOf, [json]);
          }
          for (let allOf of ctx.intersections) for (let json of carriers.get(allOf) ?? []) foldIntersection(json);
        }
      }
      let result = {};
      if (ctx.target === "draft-2020-12" ? result.$schema = "https://json-schema.org/draft/2020-12/schema" : ctx.target === "draft-07" ? result.$schema = "http://json-schema.org/draft-07/schema#" : ctx.target === "draft-04" ? result.$schema = "http://json-schema.org/draft-04/schema#" : ctx.target, ctx.external?.uri) {
        let id = ctx.external.registry.get(schema)?.id;
        if (!id) throw new Error("Schema is missing an `id` property");
        result.$id = ctx.external.uri(id);
      }
      assignProps(result, root.defId ? root.schema : root.def ?? root.schema);
      let rootMetaId = ctx.metadataRegistry.get(schema)?.id;
      rootMetaId !== void 0 && result.id === rootMetaId && delete result.id;
      let defs = ctx.external?.defs ?? {};
      if (!ctx.external || ctx.sharedEmitDoneFor !== ctx.external) for (let entry of ctx.seen.entries()) {
        let seen = entry[1];
        seen.def && seen.defId && (seen.def.id === seen.defId && delete seen.def.id, assignProp(defs, seen.defId, seen.def));
      }
      ctx.external && (ctx.sharedEmitDoneFor = ctx.external), ctx.external || Object.keys(defs).length > 0 && (ctx.target === "draft-2020-12" ? result.$defs = defs : result.definitions = defs);
      try {
        let finalized = JSON.parse(JSON.stringify(result));
        return Object.defineProperty(finalized, "~standard", { value: { ...schema["~standard"], jsonSchema: { input: createStandardJSONSchemaMethod(schema, "input", ctx.processors), output: createStandardJSONSchemaMethod(schema, "output", ctx.processors) } }, enumerable: false, writable: false }), finalized;
      } catch {
        throw new Error("Error converting schema to JSON.");
      }
    }
    function isTransforming(_schema, _ctx) {
      let ctx = _ctx ?? { seen: /* @__PURE__ */ new Set() };
      if (ctx.seen.has(_schema)) return false;
      ctx.seen.add(_schema);
      let def = _schema._zod.def;
      if (def.type === "transform") return true;
      if (def.type === "array") return isTransforming(def.element, ctx);
      if (def.type === "set") return isTransforming(def.valueType, ctx);
      if (def.type === "lazy") return isTransforming(def.getter(), ctx);
      if (def.type === "promise" || def.type === "optional" || def.type === "nonoptional" || def.type === "nullable" || def.type === "readonly" || def.type === "default" || def.type === "prefault" || def.type === "catch") return isTransforming(def.innerType, ctx);
      if (def.type === "intersection") return isTransforming(def.left, ctx) || isTransforming(def.right, ctx);
      if (def.type === "record" || def.type === "map") return isTransforming(def.keyType, ctx) || isTransforming(def.valueType, ctx);
      if (def.type === "pipe") return _schema._zod.traits.has("$ZodCodec") ? true : isTransforming(def.in, ctx) || isTransforming(def.out, ctx);
      if (def.type === "object") {
        for (let key in def.shape) if (isTransforming(def.shape[key], ctx)) return true;
        return false;
      }
      if (def.type === "union") {
        for (let option of def.options) if (isTransforming(option, ctx)) return true;
        return false;
      }
      if (def.type === "tuple") {
        for (let item of def.items) if (isTransforming(item, ctx)) return true;
        return !!(def.rest && isTransforming(def.rest, ctx));
      }
      return false;
    }
    var createToJSONSchemaMethod = (schema, processors = {}) => (params) => {
      let ctx = initializeContext({ ...params, processors });
      return processSchema(schema, ctx), extractDefs(ctx, schema), finalize(ctx, schema);
    };
    var createStandardJSONSchemaMethod = (schema, io, processors = {}) => (params) => {
      let { libraryOptions, target } = params ?? {}, ctx = initializeContext({ ...libraryOptions ?? {}, target, io, processors });
      return processSchema(schema, ctx), extractDefs(ctx, schema), finalize(ctx, schema);
    };
    var narrowMin = (agg, key, value) => {
      (agg[key] === void 0 || value > agg[key]) && (agg[key] = value);
    };
    var narrowMax = (agg, key, value) => {
      (agg[key] === void 0 || value < agg[key]) && (agg[key] = value);
    };
    var narrowBoth = (agg, value) => {
      narrowMin(agg, "minimum", value), narrowMax(agg, "maximum", value);
    };
    var addDivisor = (agg, value) => {
      agg.multipleOf ?? (agg.multipleOf = []), agg.multipleOf.includes(value) || agg.multipleOf.push(value);
    };
    var addPattern = (agg, pattern) => {
      agg.patterns ?? (agg.patterns = /* @__PURE__ */ new Set()), agg.patterns.add(pattern);
    };
    var intersectMime = (agg, mime) => {
      agg.mime = agg.mime ? agg.mime.filter((m) => mime.includes(m)) : [...mime];
    };
    var setFormat = (agg, format) => {
      agg.format = format, format.includes("int") && (agg.isInt = true);
    };
    var minContributor = (agg, def) => narrowMin(agg, "minimum", def.minimum);
    var maxContributor = (agg, def) => narrowMax(agg, "maximum", def.maximum);
    var formatContributor = (ranges) => (agg, def) => {
      setFormat(agg, def.format);
      let [minimum, maximum] = ranges[def.format];
      narrowMin(agg, "minimum", minimum), narrowMax(agg, "maximum", maximum);
    };
    var contributors = { greater_than: (agg, def) => narrowMin(agg, def.inclusive ? "minimum" : "exclusiveMinimum", def.value), less_than: (agg, def) => narrowMax(agg, def.inclusive ? "maximum" : "exclusiveMaximum", def.value), multiple_of: (agg, def) => addDivisor(agg, def.value), number_format: formatContributor(NUMBER_FORMAT_RANGES), bigint_format: formatContributor(BIGINT_FORMAT_RANGES), min_length: minContributor, max_length: maxContributor, length_equals: (agg, def) => narrowBoth(agg, def.length), min_size: minContributor, max_size: maxContributor, size_equals: (agg, def) => narrowBoth(agg, def.size), string_format: (agg, def) => {
      setFormat(agg, def.format), def.pattern && addPattern(agg, def.pattern), (def.format === "base64" || def.format === "base64url") && (agg.contentEncoding = def.format), (def.local || def.precision === -1) && (agg.laxFormat = true);
    }, mime_type: (agg, def) => intersectMime(agg, def.mime) };
    function aggregateChecks(schema) {
      let agg = {}, def = schema._zod.def, list = schema._zod.traits.has("$ZodCheck") ? [schema, ...def.checks ?? []] : def.checks ?? [];
      for (let ch of list) contributors[ch._zod.def.check]?.(agg, ch._zod.def);
      let bag = schema._zod.bag;
      bag.minimum !== void 0 && narrowMin(agg, "minimum", bag.minimum), bag.exclusiveMinimum !== void 0 && narrowMin(agg, "exclusiveMinimum", bag.exclusiveMinimum), bag.maximum !== void 0 && narrowMax(agg, "maximum", bag.maximum), bag.exclusiveMaximum !== void 0 && narrowMax(agg, "exclusiveMaximum", bag.exclusiveMaximum), bag.multipleOf !== void 0 && addDivisor(agg, bag.multipleOf), bag.format !== void 0 && (agg.format ?? (agg.format = bag.format), bag.format.includes("int") && (agg.isInt = true)), bag.mime && intersectMime(agg, bag.mime);
      for (let pattern of bag.patterns ?? []) addPattern(agg, pattern);
      return agg;
    }
    var formatMap = { guid: "uuid", url: "uri", datetime: "date-time", json_string: "json-string", regex: "" };
    var exactPatterns = /* @__PURE__ */ new Map([[base64Charset, base64], [base64urlCharset, base64url]]);
    var exactPattern = (p) => exactPatterns.get(p) ?? p;
    var stringProcessor = (schema, ctx, _json, _params) => {
      let json = _json;
      json.type = "string";
      let { minimum, maximum, format, patterns, contentEncoding, laxFormat } = aggregateChecks(schema);
      if (typeof minimum == "number" && (json.minLength = minimum), typeof maximum == "number" && (json.maxLength = maximum), format && (json.format = formatMap[format] ?? format, json.format === "" && delete json.format, (format === "time" || laxFormat) && delete json.format), contentEncoding && (json.contentEncoding = contentEncoding), patterns && patterns.size > 0) {
        let patternList = [...patterns].map(exactPattern);
        patternList.length === 1 ? json.pattern = patternList[0].source : patternList.length > 1 && (json.allOf = [...patternList.map((regex) => ({ ...ctx.target === "draft-07" || ctx.target === "draft-04" || ctx.target === "openapi-3.0" ? { type: "string" } : {}, pattern: regex.source }))]);
      }
    };
    var numberProcessor = (schema, ctx, _json, params) => {
      let json = _json, { minimum, maximum, multipleOf, exclusiveMaximum, exclusiveMinimum, isInt } = aggregateChecks(schema);
      json.type = isInt ? "integer" : "number";
      let exMin = typeof exclusiveMinimum == "number" && exclusiveMinimum >= (minimum ?? Number.NEGATIVE_INFINITY), exMax = typeof exclusiveMaximum == "number" && exclusiveMaximum <= (maximum ?? Number.POSITIVE_INFINITY), legacy = ctx.target === "draft-04" || ctx.target === "openapi-3.0";
      if (exMin ? legacy ? (json.minimum = exclusiveMinimum, json.exclusiveMinimum = true) : json.exclusiveMinimum = exclusiveMinimum : typeof minimum == "number" && (json.minimum = minimum), exMax ? legacy ? (json.maximum = exclusiveMaximum, json.exclusiveMaximum = true) : json.exclusiveMaximum = exclusiveMaximum : typeof maximum == "number" && (json.maximum = maximum), multipleOf) {
        let divisors = /* @__PURE__ */ new Set();
        for (let divisor of multipleOf) Number.isFinite(divisor) && divisor !== 0 ? divisors.add(Math.abs(divisor)) : handleUnrepresentable(schema, ctx, json, params, `A multipleOf divisor of ${divisor} cannot be represented in JSON Schema`);
        let [first, ...rest] = divisors;
        first !== void 0 && (json.multipleOf = first), rest.length && (json.allOf = [...json.allOf ?? [], ...rest.map((m) => ({ multipleOf: m }))]);
      }
    };
    var booleanProcessor = (_schema, _ctx, json, _params) => {
      json.type = "boolean";
    };
    var neverProcessor = (_schema, _ctx, json, _params) => {
      json.not = {};
    };
    var unknownProcessor = (_schema, _ctx, _json, _params) => {
    };
    var enumProcessor = (schema, _ctx, json, _params) => {
      let def = schema._zod.def, values = getEnumValues(def.entries);
      if (values.length === 0) {
        json.not = {};
        return;
      }
      values.every((v) => typeof v == "number") && (json.type = "number"), values.every((v) => typeof v == "string") && (json.type = "string"), json.enum = values;
    };
    var literalProcessor = (schema, ctx, json, params) => {
      let def = schema._zod.def;
      if (def.values.length === 0) {
        json.not = {};
        return;
      }
      let vals = [];
      for (let val of def.values) if (val === void 0) {
        if (handleUnrepresentable(schema, ctx, json, params, "Literal `undefined` cannot be represented in JSON Schema")) return;
      } else if (typeof val == "bigint") {
        if (handleUnrepresentable(schema, ctx, json, params, "BigInt literals cannot be represented in JSON Schema")) return;
        vals.push(Number(val));
      } else vals.push(val);
      if (vals.length !== 0) if (vals.length === 1) {
        let val = vals[0];
        json.type = val === null ? "null" : typeof val, ctx.target === "draft-04" || ctx.target === "openapi-3.0" ? json.enum = [val] : json.const = val;
      } else vals.every((v) => typeof v == "number") && (json.type = "number"), vals.every((v) => typeof v == "string") && (json.type = "string"), vals.every((v) => typeof v == "boolean") && (json.type = "boolean"), vals.every((v) => v === null) && (json.type = "null"), json.enum = vals;
    };
    var customProcessor = (schema, ctx, json, params) => {
      handleUnrepresentable(schema, ctx, json, params, "Custom types cannot be represented in JSON Schema");
    };
    var transformProcessor = (schema, ctx, json, params) => {
      handleUnrepresentable(schema, ctx, json, params, "Transforms cannot be represented in JSON Schema");
    };
    var arrayProcessor = (schema, ctx, _json, params) => {
      let json = _json, def = schema._zod.def, { minimum, maximum } = aggregateChecks(schema);
      typeof minimum == "number" && (json.minItems = minimum), typeof maximum == "number" && (json.maxItems = maximum), json.type = "array", json.items = processSchema(def.element, ctx, { ...params, path: [...params.path, "items"] });
    };
    function inputOptin(schema) {
      let def = schema._zod.def;
      return def.type === "pipe" && def.in._zod.traits.has("$ZodTransform") ? inputOptin(def.out) : def.type === "catch" ? inputOptin(def.innerType) : schema._zod.optin;
    }
    var objectProcessor = (schema, ctx, _json, params) => {
      let json = _json, def = schema._zod.def, shape = def.shape;
      if (Object.getOwnPropertySymbols(shape).length && handleUnrepresentable(schema, ctx, json, params, "Symbol keys cannot be represented in JSON Schema")) return;
      json.type = "object", json.properties = {};
      for (let key in shape) assignProp(json.properties, key, processSchema(shape[key], ctx, { ...params, path: [...params.path, "properties", key] }));
      let requiredKeys = [];
      for (let key of Object.keys(shape)) {
        let field = def.shape[key];
        (ctx.io === "input" ? inputOptin(field) === void 0 : field._zod.optout === void 0) && requiredKeys.push(key);
      }
      requiredKeys.length > 0 && (json.required = requiredKeys), def.catchall?._zod.def.type === "never" ? json.additionalProperties = false : def.catchall ? def.catchall && (json.additionalProperties = processSchema(def.catchall, ctx, { ...params, path: [...params.path, "additionalProperties"] })) : ctx.io === "output" && (json.additionalProperties = false);
    };
    var unionProcessor = (schema, ctx, json, params) => {
      let def = schema._zod.def, isExclusive = def.inclusive === false, options = def.options.map((x, i) => processSchema(x, ctx, { ...params, path: [...params.path, isExclusive ? "oneOf" : "anyOf", i] }));
      isExclusive ? json.oneOf = options : json.anyOf = options;
    };
    var intersectionProcessor = (schema, ctx, json, params) => {
      let def = schema._zod.def, a = processSchema(def.left, ctx, { ...params, path: [...params.path, "allOf", 0] }), b = processSchema(def.right, ctx, { ...params, path: [...params.path, "allOf", 1] }), isSimpleIntersection = (val) => "allOf" in val && Object.keys(val).length === 1, allOf = [...isSimpleIntersection(a) ? a.allOf : [a], ...isSimpleIntersection(b) ? b.allOf : [b]];
      json.allOf = allOf, ctx.intersections.push(allOf);
    };
    var nullableProcessor = (schema, ctx, json, params) => {
      let def = schema._zod.def, inner = processSchema(def.innerType, ctx, params), seen = ctx.seen.get(schema);
      ctx.target === "openapi-3.0" ? (seen.ref = def.innerType, json.nullable = true) : json.anyOf = [inner, { type: "null" }];
    };
    var nonoptionalProcessor = (schema, ctx, _json, params) => {
      let def = schema._zod.def;
      processSchema(def.innerType, ctx, params);
      let seen = ctx.seen.get(schema);
      seen.ref = def.innerType;
    };
    var UNREPRESENTABLE_DEFAULT = /* @__PURE__ */ Symbol();
    function serializeDefaultValue(value, schema, ctx, json, params) {
      let unrepresentable = false, serialized = JSON.stringify(value, (_, val) => typeof val != "bigint" ? val : (unrepresentable = true, null));
      return unrepresentable ? (handleUnrepresentable(schema, ctx, json, params, "BigInt defaults cannot be represented in JSON Schema"), UNREPRESENTABLE_DEFAULT) : JSON.parse(serialized);
    }
    var defaultProcessor = (schema, ctx, json, params) => {
      let def = schema._zod.def;
      processSchema(def.innerType, ctx, params);
      let seen = ctx.seen.get(schema);
      seen.ref = def.innerType;
      let value = serializeDefaultValue(def.defaultValue, schema, ctx, json, params);
      value !== UNREPRESENTABLE_DEFAULT && (json.default = value);
    };
    var prefaultProcessor = (schema, ctx, json, params) => {
      let def = schema._zod.def;
      processSchema(def.innerType, ctx, params);
      let seen = ctx.seen.get(schema);
      if (seen.ref = def.innerType, ctx.io !== "input") return;
      let value = serializeDefaultValue(def.defaultValue, schema, ctx, json, params);
      value !== UNREPRESENTABLE_DEFAULT && (json._prefault = value);
    };
    var catchProcessor = (schema, ctx, json, params) => {
      let def = schema._zod.def;
      processSchema(def.innerType, ctx, params);
      let seen = ctx.seen.get(schema);
      seen.ref = def.innerType;
      let catchValue;
      try {
        catchValue = def.catchValue(void 0);
      } catch {
        handleUnrepresentable(schema, ctx, json, params, "Dynamic catch values are not supported in JSON Schema");
        return;
      }
      json.default = catchValue;
    };
    var pipeProcessor = (schema, ctx, _json, params) => {
      let def = schema._zod.def, inIsTransform = def.in._zod.traits.has("$ZodTransform"), innerType = ctx.io === "input" ? inIsTransform ? def.out : def.in : def.out;
      processSchema(innerType, ctx, params);
      let seen = ctx.seen.get(schema);
      seen.ref = innerType;
    };
    var readonlyProcessor = (schema, ctx, json, params) => {
      let def = schema._zod.def;
      processSchema(def.innerType, ctx, params);
      let seen = ctx.seen.get(schema);
      seen.ref = def.innerType, json.readOnly = true;
    };
    var optionalProcessor = (schema, ctx, _json, params) => {
      let def = schema._zod.def;
      processSchema(def.innerType, ctx, params);
      let seen = ctx.seen.get(schema);
      seen.ref = def.innerType;
    };
    var _installedErrorProtos = new WeakSet([Object.prototype, Error.prototype]);
    function _lazyMethod(proto, key, make) {
      Object.defineProperty(proto, key, { configurable: true, enumerable: false, get() {
        let value = make(this);
        return Object.defineProperty(this, key, { value, configurable: true, writable: true }), value;
      }, set(value) {
        Object.defineProperty(this, key, { value, configurable: true, writable: true });
      } });
    }
    var initializer2 = (inst, issues) => {
      $ZodError.init(inst, issues), inst.name = "ZodError";
      let proto = Object.getPrototypeOf(inst);
      _installedErrorProtos.has(proto) || (_installedErrorProtos.add(proto), _lazyMethod(proto, "format", (self) => (mapper) => formatError(self, mapper)), _lazyMethod(proto, "flatten", (self) => (mapper) => flattenError(self, mapper)), _lazyMethod(proto, "addIssue", (self) => (issue2) => {
        self.issues.push(issue2), self.message = JSON.stringify(self.issues, jsonStringifyReplacer, 2);
      }), _lazyMethod(proto, "addIssues", (self) => (issues2) => {
        self.issues.push(...issues2), self.message = JSON.stringify(self.issues, jsonStringifyReplacer, 2);
      }), Object.defineProperty(proto, "isEmpty", { configurable: true, enumerable: false, get() {
        return this.issues.length === 0;
      } }));
    };
    var ZodError = $constructor("ZodError", initializer2);
    var ZodRealError = $constructor("ZodError", initializer2, void 0, { Parent: Error });
    var parse = _parse(ZodRealError);
    var parseAsync = _parseAsync(ZodRealError);
    var safeParse = _safeParse(ZodRealError);
    var safeParseAsync = _safeParseAsync(ZodRealError);
    var encode = _encode(ZodRealError);
    var decode = _decode(ZodRealError);
    var encodeAsync = _encodeAsync(ZodRealError);
    var decodeAsync = _decodeAsync(ZodRealError);
    var safeEncode = _safeEncode(ZodRealError);
    var safeDecode = _safeDecode(ZodRealError);
    var safeEncodeAsync = _safeEncodeAsync(ZodRealError);
    var safeDecodeAsync = _safeDecodeAsync(ZodRealError);
    function _ensureDefaultLocale() {
      globalConfig.localeError || config(en_default());
    }
    function _ensureDefaultMemoizer() {
      globalConfig.memoizer || config({ memoizer: memoizer() });
    }
    var ZodType = $constructor("ZodType", (inst, def) => (_ensureDefaultLocale(), $ZodType.init(inst, def), inst.def = def, inst.type = def.type, inst), { check(...chks) {
      let def = this.def;
      return this.clone(util_exports.mergeDefs(def, { checks: [...def.checks ?? [], ...chks.map((ch) => typeof ch == "function" ? { _zod: { check: ch, def: { check: "custom" }, onattach: [] } } : ch)] }), { parent: true });
    }, with(...chks) {
      return this.check(...chks);
    }, clone(def, params) {
      return clone(this, def, params);
    }, brand() {
      return this;
    }, register(reg, meta2) {
      return reg.add(this, meta2), this;
    }, refine(check, params) {
      return this.check(refine(check, params));
    }, superRefine(refinement, params) {
      return this.check(superRefine(refinement, params));
    }, overwrite(fn) {
      return this.check(_overwrite(fn));
    }, optional() {
      return optional(this);
    }, exactOptional() {
      return exactOptional(this);
    }, nullable() {
      return nullable(this);
    }, nullish() {
      return optional(nullable(this));
    }, nonoptional(params) {
      return nonoptional(this, params);
    }, array() {
      return array(this);
    }, or(arg) {
      return union([this, arg]);
    }, and(arg) {
      return intersection(this, arg);
    }, transform(tx) {
      return pipe(this, transform(tx));
    }, default(d) {
      return _default(this, d);
    }, prefault(d) {
      return prefault(this, d);
    }, catch(params) {
      return _catch(this, params);
    }, pipe(target) {
      return pipe(this, target);
    }, readonly() {
      return readonly(this);
    }, describe(description) {
      let cl = this.clone();
      return globalRegistry.add(cl, { description }), cl;
    }, meta(...args) {
      if (args.length === 0) return globalRegistry.get(this);
      let cl = this.clone();
      return globalRegistry.add(cl, args[0]), cl;
    }, isOptional() {
      return this.safeParse(void 0).success;
    }, isNullable() {
      return this.safeParse(null).success;
    }, apply(fn, ...args) {
      return args.length === 0 ? fn(this) : fn(this, ...args);
    }, get "~standard"() {
      return util_exports.hide(this, "~standard", { ...standardProps(this), jsonSchema: { input: createStandardJSONSchemaMethod(this, "input"), output: createStandardJSONSchemaMethod(this, "output") } });
    }, set "~standard"(value) {
      util_exports.own(this, "~standard", value);
    }, parse: function _parse2(data, params) {
      return parse(this, data, params, { callee: _parse2 });
    }, parseAsync: async function _parseAsync2(data, params) {
      return await parseAsync(this, data, params, { callee: _parseAsync2 });
    }, safeParse(data, params) {
      return safeParse(this, data, params);
    }, async safeParseAsync(data, params) {
      return safeParseAsync(this, data, params);
    }, get spa() {
      return this?.safeParseAsync;
    }, set spa(value) {
      util_exports.own(this, "spa", value);
    }, validate(data, params) {
      return validate(this, data, params);
    }, validateAsync(data, params) {
      return validateAsync(this, data, params);
    }, encode: function _encode2(data, params) {
      return encode(this, data, params, { callee: _encode2 });
    }, decode: function _decode2(data, params) {
      return decode(this, data, params, { callee: _decode2 });
    }, encodeAsync: async function _encodeAsync2(data, params) {
      return await encodeAsync(this, data, params, { callee: _encodeAsync2 });
    }, decodeAsync: async function _decodeAsync2(data, params) {
      return await decodeAsync(this, data, params, { callee: _decodeAsync2 });
    }, safeEncode(data, params) {
      return safeEncode(this, data, params);
    }, safeDecode(data, params) {
      return safeDecode(this, data, params);
    }, async safeEncodeAsync(data, params) {
      return safeEncodeAsync(this, data, params);
    }, async safeDecodeAsync(data, params) {
      return safeDecodeAsync(this, data, params);
    }, toJSONSchema(params) {
      return createToJSONSchemaMethod(this, {})(params);
    }, get description() {
      return globalRegistry.get(this)?.description;
    }, get _def() {
      return this._zod.def;
    } });
    var _ZodString = $constructor("_ZodString", (inst, def) => {
      $ZodString.init(inst, def), ZodType.init(inst, def), inst._zod.processJSONSchema = (ctx, json, params) => stringProcessor(inst, ctx, json, params);
    }, util_exports.derived({ format: (inst) => aggregateChecks(inst).format ?? null, minLength: (inst) => aggregateChecks(inst).minimum ?? null, maxLength: (inst) => aggregateChecks(inst).maximum ?? null }, { regex(...args) {
      return this.check(_regex(...args));
    }, includes(...args) {
      return this.check(_includes(...args));
    }, startsWith(...args) {
      return this.check(_startsWith(...args));
    }, endsWith(...args) {
      return this.check(_endsWith(...args));
    }, min(...args) {
      return this.check(_minLength(...args));
    }, max(...args) {
      return this.check(_maxLength(...args));
    }, length(...args) {
      return this.check(_length(...args));
    }, nonempty(...args) {
      return this.check(_minLength(1, ...args));
    }, lowercase(params) {
      return this.check(_lowercase(params));
    }, uppercase(params) {
      return this.check(_uppercase(params));
    }, trim() {
      return this.check(_trim());
    }, normalize(...args) {
      return this.check(_normalize(...args));
    }, toLowerCase() {
      return this.check(_toLowerCase());
    }, toUpperCase() {
      return this.check(_toUpperCase());
    }, slugify() {
      return this.check(_slugify());
    } }));
    var ZodString = $constructor("ZodString", (inst, def) => {
      $ZodString.init(inst, def), _ZodString.init(inst, def);
    }, { email(params) {
      return this.check(_email(ZodEmail, params));
    }, url(params) {
      return this.check(_url(ZodURL, params));
    }, jwt(params) {
      return this.check(_jwt(ZodJWT, params));
    }, emoji(params) {
      return this.check(_emoji2(ZodEmoji, params));
    }, guid(params) {
      return this.check(_guid(ZodGUID, params));
    }, uuid(params) {
      return this.check(_uuid(ZodUUID, params));
    }, uuidv4(params) {
      return this.check(_uuidv4(ZodUUID, params));
    }, uuidv6(params) {
      return this.check(_uuidv6(ZodUUID, params));
    }, uuidv7(params) {
      return this.check(_uuidv7(ZodUUID, params));
    }, nanoid(params) {
      return this.check(_nanoid(ZodNanoID, params));
    }, cuid(params) {
      return this.check(_cuid(ZodCUID, params));
    }, cuid2(params) {
      return this.check(_cuid2(ZodCUID2, params));
    }, ulid(params) {
      return this.check(_ulid(ZodULID, params));
    }, base64(params) {
      return this.check(_base64(ZodBase64, params));
    }, base64url(params) {
      return this.check(_base64url(ZodBase64URL, params));
    }, xid(params) {
      return this.check(_xid(ZodXID, params));
    }, ksuid(params) {
      return this.check(_ksuid(ZodKSUID, params));
    }, ipv4(params) {
      return this.check(_ipv4(ZodIPv4, params));
    }, ipv6(params) {
      return this.check(_ipv6(ZodIPv6, params));
    }, cidrv4(params) {
      return this.check(_cidrv4(ZodCIDRv4, params));
    }, cidrv6(params) {
      return this.check(_cidrv6(ZodCIDRv6, params));
    }, e164(params) {
      return this.check(_e164(ZodE164, params));
    }, datetime(params) {
      return this.check(_isoDateTime(ZodISODateTime, params));
    }, date(params) {
      return this.check(_isoDate(ZodISODate, params));
    }, time(params) {
      return this.check(_isoTime(ZodISOTime, params));
    }, duration(params) {
      return this.check(_isoDuration(ZodISODuration, params));
    } });
    function string2(params) {
      return _string(ZodString, params);
    }
    var ZodStringFormat = $constructor("ZodStringFormat", (inst, def) => {
      $ZodStringFormat.init(inst, def), _ZodString.init(inst, def);
    });
    var ZodISODateTime = $constructor("ZodISODateTime", (inst, def) => {
      $ZodISODateTime.init(inst, def), ZodStringFormat.init(inst, def);
    });
    var ZodISODate = $constructor("ZodISODate", (inst, def) => {
      $ZodISODate.init(inst, def), ZodStringFormat.init(inst, def);
    });
    var ZodISOTime = $constructor("ZodISOTime", (inst, def) => {
      $ZodISOTime.init(inst, def), ZodStringFormat.init(inst, def);
    });
    var ZodISODuration = $constructor("ZodISODuration", (inst, def) => {
      $ZodISODuration.init(inst, def), ZodStringFormat.init(inst, def);
    });
    var ZodEmail = $constructor("ZodEmail", (inst, def) => {
      $ZodEmail.init(inst, def), ZodStringFormat.init(inst, def);
    });
    var ZodGUID = $constructor("ZodGUID", (inst, def) => {
      $ZodGUID.init(inst, def), ZodStringFormat.init(inst, def);
    });
    var ZodUUID = $constructor("ZodUUID", (inst, def) => {
      $ZodUUID.init(inst, def), ZodStringFormat.init(inst, def);
    });
    var ZodURL = $constructor("ZodURL", (inst, def) => {
      $ZodURL.init(inst, def), ZodStringFormat.init(inst, def);
    });
    var ZodEmoji = $constructor("ZodEmoji", (inst, def) => {
      $ZodEmoji.init(inst, def), ZodStringFormat.init(inst, def);
    });
    var ZodNanoID = $constructor("ZodNanoID", (inst, def) => {
      $ZodNanoID.init(inst, def), ZodStringFormat.init(inst, def);
    });
    var ZodCUID = $constructor("ZodCUID", (inst, def) => {
      $ZodCUID.init(inst, def), ZodStringFormat.init(inst, def);
    });
    var ZodCUID2 = $constructor("ZodCUID2", (inst, def) => {
      $ZodCUID2.init(inst, def), ZodStringFormat.init(inst, def);
    });
    var ZodULID = $constructor("ZodULID", (inst, def) => {
      $ZodULID.init(inst, def), ZodStringFormat.init(inst, def);
    });
    var ZodXID = $constructor("ZodXID", (inst, def) => {
      $ZodXID.init(inst, def), ZodStringFormat.init(inst, def);
    });
    var ZodKSUID = $constructor("ZodKSUID", (inst, def) => {
      $ZodKSUID.init(inst, def), ZodStringFormat.init(inst, def);
    });
    var ZodIPv4 = $constructor("ZodIPv4", (inst, def) => {
      $ZodIPv4.init(inst, def), ZodStringFormat.init(inst, def);
    });
    var ZodIPv6 = $constructor("ZodIPv6", (inst, def) => {
      $ZodIPv6.init(inst, def), ZodStringFormat.init(inst, def);
    });
    var ZodCIDRv4 = $constructor("ZodCIDRv4", (inst, def) => {
      $ZodCIDRv4.init(inst, def), ZodStringFormat.init(inst, def);
    });
    var ZodCIDRv6 = $constructor("ZodCIDRv6", (inst, def) => {
      $ZodCIDRv6.init(inst, def), ZodStringFormat.init(inst, def);
    });
    var ZodBase64 = $constructor("ZodBase64", (inst, def) => {
      $ZodBase64.init(inst, def), ZodStringFormat.init(inst, def);
    });
    var ZodBase64URL = $constructor("ZodBase64URL", (inst, def) => {
      $ZodBase64URL.init(inst, def), ZodStringFormat.init(inst, def);
    });
    var ZodE164 = $constructor("ZodE164", (inst, def) => {
      $ZodE164.init(inst, def), ZodStringFormat.init(inst, def);
    });
    var ZodJWT = $constructor("ZodJWT", (inst, def) => {
      $ZodJWT.init(inst, def), ZodStringFormat.init(inst, def);
    });
    var ZodNumber = $constructor("ZodNumber", (inst, def) => {
      $ZodNumber.init(inst, def), ZodType.init(inst, def), inst._zod.processJSONSchema = (ctx, json, params) => numberProcessor(inst, ctx, json, params), inst.isFinite = true;
    }, util_exports.derived({ minValue: (inst) => {
      let { minimum, exclusiveMinimum } = aggregateChecks(inst);
      return Math.max(minimum ?? Number.NEGATIVE_INFINITY, exclusiveMinimum ?? Number.NEGATIVE_INFINITY);
    }, maxValue: (inst) => {
      let { maximum, exclusiveMaximum } = aggregateChecks(inst);
      return Math.min(maximum ?? Number.POSITIVE_INFINITY, exclusiveMaximum ?? Number.POSITIVE_INFINITY);
    }, isInt: (inst) => {
      let { isInt, multipleOf } = aggregateChecks(inst);
      return !!isInt || !!multipleOf?.some(Number.isSafeInteger);
    }, format: (inst) => aggregateChecks(inst).format ?? null }, { gt(value, params) {
      return this.check(_gt(value, params));
    }, gte(value, params) {
      return this.check(_gte(value, params));
    }, min(value, params) {
      return this.check(_gte(value, params));
    }, lt(value, params) {
      return this.check(_lt(value, params));
    }, lte(value, params) {
      return this.check(_lte(value, params));
    }, max(value, params) {
      return this.check(_lte(value, params));
    }, int(params) {
      return this.check(int(params));
    }, safe(params) {
      return this.check(int(params));
    }, positive(params) {
      return this.check(_gt(0, params));
    }, nonnegative(params) {
      return this.check(_gte(0, params));
    }, negative(params) {
      return this.check(_lt(0, params));
    }, nonpositive(params) {
      return this.check(_lte(0, params));
    }, multipleOf(value, params) {
      return this.check(_multipleOf(value, params));
    }, step(value, params) {
      return this.check(_multipleOf(value, params));
    }, finite() {
      return this;
    } }));
    function number2(params) {
      return _number(ZodNumber, params);
    }
    var ZodNumberFormat = $constructor("ZodNumberFormat", (inst, def) => {
      $ZodNumberFormat.init(inst, def), ZodNumber.init(inst, def);
    });
    function int(params) {
      return _int(ZodNumberFormat, params);
    }
    var ZodBoolean = $constructor("ZodBoolean", (inst, def) => {
      $ZodBoolean.init(inst, def), ZodType.init(inst, def), inst._zod.processJSONSchema = (ctx, json, params) => booleanProcessor(inst, ctx, json, params);
    });
    function boolean2(params) {
      return _boolean(ZodBoolean, params);
    }
    var ZodUnknown = $constructor("ZodUnknown", (inst, def) => {
      $ZodUnknown.init(inst, def), ZodType.init(inst, def), inst._zod.processJSONSchema = (ctx, json, params) => unknownProcessor(inst, ctx, json, params);
    });
    function unknown() {
      return _unknown(ZodUnknown);
    }
    var ZodNever = $constructor("ZodNever", (inst, def) => {
      $ZodNever.init(inst, def), ZodType.init(inst, def), inst._zod.processJSONSchema = (ctx, json, params) => neverProcessor(inst, ctx, json, params);
    });
    function never(params) {
      return _never(ZodNever, params);
    }
    var ZodArray = $constructor("ZodArray", (inst, def) => {
      _ensureDefaultMemoizer(), $ZodArray.init(inst, def), ZodType.init(inst, def), inst._zod.processJSONSchema = (ctx, json, params) => arrayProcessor(inst, ctx, json, params), inst.element = def.element;
    }, { min(n, params) {
      return this.check(_minLength(n, params));
    }, nonempty(params) {
      return this.check(_minLength(1, params));
    }, max(n, params) {
      return this.check(_maxLength(n, params));
    }, length(n, params) {
      return this.check(_length(n, params));
    }, unwrap() {
      return this.element;
    } });
    function array(element, params) {
      return _array(ZodArray, element, params);
    }
    var ZodObject = $constructor("ZodObject", (inst, def) => {
      _ensureDefaultMemoizer(), $ZodObjectJIT.init(inst, def), ZodType.init(inst, def), inst._zod.processJSONSchema = (ctx, json, params) => objectProcessor(inst, ctx, json, params), util_exports.installLazyProp(inst, "shape", (self) => self._zod.def.shape, false);
    }, { keyof() {
      return _enum(Object.keys(this._zod.def.shape));
    }, catchall(catchall) {
      return this.clone(util_exports.mergeDefs(this._zod.def, { catchall }));
    }, passthrough() {
      return this.clone(util_exports.mergeDefs(this._zod.def, { catchall: unknown() }));
    }, loose() {
      return this.clone(util_exports.mergeDefs(this._zod.def, { catchall: unknown() }));
    }, strict() {
      return this.clone(util_exports.mergeDefs(this._zod.def, { catchall: never() }));
    }, strip() {
      return this.clone(util_exports.mergeDefs(this._zod.def, { catchall: void 0 }));
    }, extend(incoming) {
      return util_exports.extend(this, incoming);
    }, safeExtend(incoming) {
      return util_exports.safeExtend(this, incoming);
    }, merge(other) {
      return util_exports.merge(this, other);
    }, pick(mask) {
      return util_exports.pick(this, mask);
    }, omit(mask) {
      return util_exports.omit(this, mask);
    }, partial(...args) {
      return util_exports.partial(ZodOptional, this, args[0]);
    }, exactPartial(...args) {
      return util_exports.partial(ZodExactOptional, this, args[0], "exactPartial");
    }, required(...args) {
      return util_exports.required(ZodNonOptional, this, args[0]);
    } });
    function object(shape, params) {
      let def = { type: "object", shape: shape ?? {}, ...util_exports.normalizeParams(params) };
      return new ZodObject(def);
    }
    var ZodUnion = $constructor("ZodUnion", (inst, def) => {
      $ZodUnion.init(inst, def), ZodType.init(inst, def), inst._zod.processJSONSchema = (ctx, json, params) => unionProcessor(inst, ctx, json, params), inst.options = def.options;
    });
    function union(options, params) {
      return new ZodUnion({ type: "union", options, ...util_exports.normalizeParams(params) });
    }
    var ZodIntersection = $constructor("ZodIntersection", (inst, def) => {
      $ZodIntersection.init(inst, def), ZodType.init(inst, def), inst._zod.processJSONSchema = (ctx, json, params) => intersectionProcessor(inst, ctx, json, params);
    });
    function intersection(left, right) {
      return new ZodIntersection({ type: "intersection", left, right });
    }
    var ZodEnum = $constructor("ZodEnum", (inst, def) => {
      $ZodEnum.init(inst, def), ZodType.init(inst, def), inst._zod.processJSONSchema = (ctx, json, params) => enumProcessor(inst, ctx, json, params), inst.enum = def.entries, inst.options = [...inst._zod.values];
      let keys = new Set(Object.keys(def.entries));
      inst.extract = (values, params) => {
        let newEntries = {};
        for (let value of values) if (keys.has(value)) newEntries[value] = def.entries[value];
        else throw new Error(`Key ${value} not found in enum`);
        return new ZodEnum({ ...def, checks: [], ...util_exports.normalizeParams(params), entries: newEntries });
      }, inst.exclude = (values, params) => {
        let newEntries = { ...def.entries };
        for (let value of values) if (keys.has(value)) delete newEntries[value];
        else throw new Error(`Key ${value} not found in enum`);
        return new ZodEnum({ ...def, checks: [], ...util_exports.normalizeParams(params), entries: newEntries });
      };
    });
    function _enum(values, params) {
      let entries = Array.isArray(values) ? Object.fromEntries(values.map((v) => [v, v])) : values;
      return new ZodEnum({ type: "enum", entries, ...util_exports.normalizeParams(params) });
    }
    var ZodLiteral = $constructor("ZodLiteral", (inst, def) => {
      $ZodLiteral.init(inst, def), ZodType.init(inst, def), inst._zod.processJSONSchema = (ctx, json, params) => literalProcessor(inst, ctx, json, params), inst.values = new Set(def.values), Object.defineProperty(inst, "value", { get() {
        if (def.values.length > 1) throw new Error("This schema contains multiple valid literal values. Use `.values` instead.");
        return def.values[0];
      } });
    });
    function literal(value, params) {
      return new ZodLiteral({ type: "literal", values: Array.isArray(value) ? value : [value], ...util_exports.normalizeParams(params) });
    }
    var ZodTransform = $constructor("ZodTransform", (inst, def) => {
      _ensureDefaultMemoizer(), $ZodTransform.init(inst, def), ZodType.init(inst, def), inst._zod.processJSONSchema = (ctx, json, params) => transformProcessor(inst, ctx, json, params), inst._zod.parse = (payload, _ctx) => {
        if (_ctx.direction === "backward") throw new $ZodEncodeError(inst.constructor.name);
        payload.addIssue = (issue2) => {
          if (typeof issue2 == "string") payload.issues.push(util_exports.issue(issue2, payload.value, def));
          else {
            let _issue = issue2;
            _issue.fatal && (_issue.continue = false), _issue.code ?? (_issue.code = "custom"), "input" in _issue || (_issue.input = payload.value), _issue.inst ?? (_issue.inst = inst), payload.issues.push(util_exports.issue(_issue));
          }
        };
        let output = def.transform(payload.value, payload);
        return output instanceof Promise ? output.then((output2) => (payload.value = output2, payload)) : (payload.value = output, payload);
      };
    });
    function transform(fn) {
      return new ZodTransform({ type: "transform", transform: fn });
    }
    var ZodOptional = $constructor("ZodOptional", (inst, def) => {
      $ZodOptional.init(inst, def), ZodType.init(inst, def), inst._zod.processJSONSchema = (ctx, json, params) => optionalProcessor(inst, ctx, json, params), inst.unwrap = () => inst._zod.def.innerType;
    });
    function optional(innerType) {
      return new ZodOptional({ type: "optional", innerType });
    }
    var ZodExactOptional = $constructor("ZodExactOptional", (inst, def) => {
      $ZodExactOptional.init(inst, def), ZodType.init(inst, def), inst._zod.processJSONSchema = (ctx, json, params) => optionalProcessor(inst, ctx, json, params), inst.unwrap = () => inst._zod.def.innerType;
    });
    function exactOptional(innerType) {
      return new ZodExactOptional({ type: "optional", innerType });
    }
    var ZodNullable = $constructor("ZodNullable", (inst, def) => {
      $ZodNullable.init(inst, def), ZodType.init(inst, def), inst._zod.processJSONSchema = (ctx, json, params) => nullableProcessor(inst, ctx, json, params), inst.unwrap = () => inst._zod.def.innerType;
    });
    function nullable(innerType) {
      return new ZodNullable({ type: "nullable", innerType });
    }
    var ZodDefault = $constructor("ZodDefault", (inst, def) => {
      $ZodDefault.init(inst, def), ZodType.init(inst, def), inst._zod.processJSONSchema = (ctx, json, params) => defaultProcessor(inst, ctx, json, params), inst.unwrap = () => inst._zod.def.innerType, inst.removeDefault = inst.unwrap;
    });
    function _default(innerType, defaultValue) {
      return new ZodDefault({ type: "default", innerType, get defaultValue() {
        return typeof defaultValue == "function" ? defaultValue() : util_exports.shallowClone(defaultValue);
      } });
    }
    var ZodPrefault = $constructor("ZodPrefault", (inst, def) => {
      $ZodPrefault.init(inst, def), ZodType.init(inst, def), inst._zod.processJSONSchema = (ctx, json, params) => prefaultProcessor(inst, ctx, json, params), inst.unwrap = () => inst._zod.def.innerType;
    });
    function prefault(innerType, defaultValue) {
      return new ZodPrefault({ type: "prefault", innerType, get defaultValue() {
        return typeof defaultValue == "function" ? defaultValue() : util_exports.shallowClone(defaultValue);
      } });
    }
    var ZodNonOptional = $constructor("ZodNonOptional", (inst, def) => {
      $ZodNonOptional.init(inst, def), ZodType.init(inst, def), inst._zod.processJSONSchema = (ctx, json, params) => nonoptionalProcessor(inst, ctx, json, params), inst.unwrap = () => inst._zod.def.innerType;
    });
    function nonoptional(innerType, params) {
      return new ZodNonOptional({ type: "nonoptional", innerType, ...util_exports.normalizeParams(params) });
    }
    var ZodCatch = $constructor("ZodCatch", (inst, def) => {
      $ZodCatch.init(inst, def), ZodType.init(inst, def), inst._zod.processJSONSchema = (ctx, json, params) => catchProcessor(inst, ctx, json, params), inst.unwrap = () => inst._zod.def.innerType, inst.removeCatch = inst.unwrap;
    });
    function _catch(innerType, catchValue) {
      return new ZodCatch({ type: "catch", innerType, catchValue: typeof catchValue == "function" ? catchValue : util_exports.constantCatch(catchValue) });
    }
    var ZodPipe = $constructor("ZodPipe", (inst, def) => {
      $ZodPipe.init(inst, def), ZodType.init(inst, def), inst._zod.processJSONSchema = (ctx, json, params) => pipeProcessor(inst, ctx, json, params), inst.in = def.in, inst.out = def.out;
    });
    function pipe(in_, out) {
      return new ZodPipe({ type: "pipe", in: in_, out });
    }
    var ZodReadonly = $constructor("ZodReadonly", (inst, def) => {
      $ZodReadonly.init(inst, def), ZodType.init(inst, def), inst._zod.processJSONSchema = (ctx, json, params) => readonlyProcessor(inst, ctx, json, params), inst.unwrap = () => inst._zod.def.innerType;
    });
    function readonly(innerType) {
      return new ZodReadonly({ type: "readonly", innerType });
    }
    var ZodCustom = $constructor("ZodCustom", (inst, def) => {
      $ZodCustom.init(inst, def), ZodType.init(inst, def), inst._zod.processJSONSchema = (ctx, json, params) => customProcessor(inst, ctx, json, params);
    });
    function refine(fn, _params = {}) {
      return _refine(ZodCustom, fn, _params);
    }
    function superRefine(fn, params) {
      return _superRefine(fn, params);
    }
    var telemetryConfigSchema = object({ enabled: boolean2().optional() });
    var guidanceConfigSchema = object({ enabled: boolean2().optional() });
    var updatesConfigSchema = object({ auto: boolean2().optional(), bypassMinReleaseAge: boolean2().optional() });
    var credStorageSchema = union([literal("auto"), literal("file"), literal("keyring")]);
    var dpopPublicKeySchema = object({ kty: literal("EC"), crv: literal("P-256"), x: string2(), y: string2() });
    var dpopPrivateKeySchema = dpopPublicKeySchema.and(union([object({ d: string2() }), object({ secureEnclave: string2(), sealed: string2() }), object({ tpm: string2(), sealed: string2() }), object({ tpmPublic: string2(), sealed: string2() })]));
    var authConfigSchema = object({ "// Note": string2().optional(), "// Docs": string2().optional(), skipWrite: boolean2().optional(), token: string2().optional(), userId: string2().optional(), cachedUser: object({ id: string2(), username: string2() }).optional(), refreshToken: string2().optional(), expiresAt: number2().optional(), tokenSource: union([literal("flag"), literal("env")]).optional(), dpop: object({ key: dpopPrivateKeySchema }).optional() });
    var authFileConfigSchema = authConfigSchema.omit({ tokenSource: true });
    var globalConfigSchema = object({ "// Note": string2().optional(), "// Docs": string2().optional(), credStorage: credStorageSchema.optional(), currentTeam: string2().optional(), api: string2().optional(), telemetry: telemetryConfigSchema.optional(), guidance: guidanceConfigSchema.optional(), updates: updatesConfigSchema.optional(), useNativeBinary: boolean2().optional(), nativeBinaryAutoOptIn: boolean2().optional(), usedBefore: boolean2().optional(), loginWelcomeSeen: boolean2().optional(), loginIntroductionSeen: boolean2().optional(), mfaReminderCheckedAt: number2().optional() });
    function formatCredStorageError(value) {
      return `Invalid value for \`credStorage\`: ${JSON.stringify(value)}. Expected one of: ${CRED_STORAGE_CONFIG_VALUES.map((storage) => JSON.stringify(storage)).join(", ")}.`;
    }
    var telemetryConfigSchema2 = telemetryConfigSchema.passthrough();
    var guidanceConfigSchema2 = guidanceConfigSchema.passthrough();
    var updatesConfigSchema2 = updatesConfigSchema.passthrough();
    var credStorageSchema2 = _enum(CRED_STORAGE_CONFIG_VALUES, { error: (issue2) => formatCredStorageError(issue2.input) }).optional();
    var globalConfigSchema2 = globalConfigSchema.extend({ credStorage: credStorageSchema2, telemetry: telemetryConfigSchema2.optional(), guidance: guidanceConfigSchema2.optional(), updates: updatesConfigSchema2.optional() }).passthrough();
    var authConfigSchema2 = authConfigSchema.passthrough();
    var import_node_fs2 = __toESM(__require("fs"));
    var import_node_path2 = __toESM(__require("path"));
    var import_node_fs = __toESM(__require("fs"));
    var import_node_path = __toESM(__require("path"));
    var import_node_os = __require("os");
    function isReadableDirectory(targetPath) {
      try {
        return import_node_fs.default.lstatSync(targetPath).isDirectory();
      } catch {
        return false;
      }
    }
    function getAppPaths(appName) {
      return require_xdg_app_paths()(appName);
    }
    function getDataDirectories(appName) {
      return getAppPaths(appName).dataDirs();
    }
    function getDataPath() {
      return getDataDirectories("com.vercel.cli")[0];
    }
    function getCachePath() {
      let xdgCacheHome = process.env.XDG_CACHE_HOME;
      return xdgCacheHome ? import_node_path.default.join(xdgCacheHome, "com.vercel.cli") : getAppPaths("com.vercel.cli").cache();
    }
    function getLegacyWindowsDataDirectory() {
      if (process.platform !== "win32" || process.env.XDG_DATA_HOME) return;
      let appData = process.env.APPDATA || import_node_path.default.join((0, import_node_os.homedir)(), "AppData", "Roaming");
      return import_node_path.default.join(appData, "xdg.data", "com.vercel.cli");
    }
    function getGlobalPathConfig() {
      let vercelDirectories = getDataDirectories("com.vercel.cli"), legacyWindowsDirectory = getLegacyWindowsDataDirectory();
      return [...vercelDirectories, ...legacyWindowsDirectory ? [legacyWindowsDirectory] : [], import_node_path.default.join((0, import_node_os.homedir)(), ".now"), ...getDataDirectories("now")].find((configPath) => isReadableDirectory(configPath)) || vercelDirectories[0];
    }
    function getConfigFilePath(configDir) {
      return import_node_path.default.join(configDir, "config.json");
    }
    function getAuthConfigFilePath(configDir) {
      return import_node_path.default.join(configDir, "auth.json");
    }
    function getDpopAuthConfigFilePath(configDir) {
      return import_node_path.default.join(configDir, "credentials.json");
    }
    var DOCS_URL = "https://vercel.com/docs/projects/project-configuration/global-configuration";
    var defaultGlobalConfig = { "// Note": "This is your Vercel config file. For more information see the global configuration documentation.", "// Docs": `${DOCS_URL}#config.json`, usedBefore: false };
    function getDefaultAuthConfig() {
      return { "// Note": "This is your Vercel credentials file. DO NOT SHARE!", "// Docs": `${DOCS_URL}#auth.json` };
    }
    var defaultAuthConfig = getDefaultAuthConfig();
    function normalizeConfigError(error2) {
      if (error2 instanceof ZodError) {
        let credStorageIssue = error2.issues.find((issue2) => issue2.path[0] === "credStorage");
        if (credStorageIssue) throw new Error(credStorageIssue.message);
      }
      throw error2;
    }
    function parseGlobalConfig(value) {
      try {
        return globalConfigSchema2.parse(value);
      } catch (error2) {
        normalizeConfigError(error2);
      }
    }
    function parseAuthConfig(value) {
      return authConfigSchema2.parse(value);
    }
    function parseAuthFileConfig(value) {
      let { tokenSource, ...authConfig } = parseAuthConfig(value);
      return authConfig;
    }
    function readJsonFileSync(filePath) {
      let content = import_node_fs2.default.readFileSync(filePath, "utf8").replace(/^\uFEFF/, "");
      return JSON.parse(content);
    }
    function writeJsonFileSync(filePath, value, options = {}) {
      let directory = import_node_path2.default.dirname(filePath), tempFilePath = import_node_path2.default.join(directory, `.${import_node_path2.default.basename(filePath)}.${process.pid}.${Date.now()}.tmp`), content = `${JSON.stringify(value, null, options.indent ?? 2)}
`;
      import_node_fs2.default.mkdirSync(directory, { recursive: true });
      try {
        import_node_fs2.default.writeFileSync(tempFilePath, content, { encoding: "utf8", mode: options.mode }), import_node_fs2.default.renameSync(tempFilePath, filePath);
      } catch (error2) {
        try {
          import_node_fs2.default.rmSync(tempFilePath, { force: true });
        } catch {
        }
        throw error2;
      }
    }
    function readConfigFile(configPath, schema) {
      return schema.parse(readJsonFileSync(configPath));
    }
    function writeConfigFile(configPath, schema, config2, options) {
      let normalizedConfig = encode(schema, config2);
      writeJsonFileSync(configPath, normalizedConfig, { indent: 2, ...options });
    }
    function readGlobalConfigFile(configPath) {
      try {
        return readConfigFile(configPath, globalConfigSchema2);
      } catch (error2) {
        normalizeConfigError(error2);
      }
    }
    function writeGlobalConfigFile(configPath, config2) {
      writeConfigFile(configPath, globalConfigSchema2, config2);
    }
    function readAuthConfigFile(configPath) {
      return readConfigFile(configPath, authConfigSchema2);
    }
    function readAuthFileConfig(configPath) {
      return parseAuthFileConfig(readJsonFileSync(configPath));
    }
    function readAuthConfig(configDir) {
      return readAuthConfigFile(getAuthConfigFilePath(configDir));
    }
    function tryReadAuthConfig(configDir) {
      try {
        return readAuthConfig(configDir);
      } catch {
        return null;
      }
    }
    function writeAuthConfigFile(configPath, authConfig) {
      authConfig.skipWrite || writeConfigFile(configPath, authConfigSchema2, authConfig, { mode: 384 });
    }
    function writeAuthConfig(configDir, authConfig) {
      writeAuthConfigFile(getAuthConfigFilePath(configDir), authConfig);
    }
    function deleteAuthConfigFile(configPath) {
      import_node_fs2.default.rmSync(configPath, { force: true });
    }
    function deleteAuthConfig(configDir) {
      deleteAuthConfigFile(getAuthConfigFilePath(configDir));
    }
    var TOKEN_STORAGE_ENV = "VERCEL_TOKEN_STORAGE";
    function isErrnoException(error2) {
      return typeof error2 == "object" && error2 !== null && "code" in error2;
    }
    function isCredStorage(value) {
      return CRED_STORAGE_CONFIG_VALUES.includes(value);
    }
    function formatCredStorageError2(value, source) {
      return `Invalid value for \`${source}\`: ${JSON.stringify(value)}. Expected one of: ${CRED_STORAGE_CONFIG_VALUES.map((storage) => JSON.stringify(storage)).join(", ")}.`;
    }
    function parseCredStorage(value, source = "credStorage") {
      if (!(typeof value > "u")) {
        if (isCredStorage(value)) return value;
        throw new Error(formatCredStorageError2(value, source));
      }
    }
    function authConfigHasUsableTokenData(value) {
      if (!value || typeof value != "object") return false;
      let authConfig = value;
      return typeof authConfig.token == "string" && authConfig.token.length > 0 || typeof authConfig.refreshToken == "string" && authConfig.refreshToken.length > 0;
    }
    function getLikelyAutoCredStorage(configDir) {
      try {
        return authConfigHasUsableTokenData(readAuthConfigFile(getAuthConfigFilePath(configDir))) ? "file" : "keyring";
      } catch {
        return "keyring";
      }
    }
    function getLikelyConfiguredCredStorage(configDir, credStorage) {
      return credStorage === "keyring" ? "keyring" : credStorage !== "auto" ? DEFAULT_CRED_STORAGE : getLikelyAutoCredStorage(configDir);
    }
    function getLikelyEffectiveCredStorage(configDir) {
      let config2 = {}, credStorageOverride = process.env[TOKEN_STORAGE_ENV];
      if (typeof credStorageOverride < "u") return getLikelyConfiguredCredStorage(configDir, parseCredStorage(credStorageOverride, TOKEN_STORAGE_ENV));
      try {
        let parsed = readGlobalConfigFile(getConfigFilePath(configDir));
        config2 = { ...parsed, credStorage: parseCredStorage(parsed.credStorage) };
      } catch (error2) {
        if (!(isErrnoException(error2) && error2.code === "ENOENT")) throw error2;
      }
      return getLikelyConfiguredCredStorage(configDir, config2.credStorage);
    }
  }
});

// node_modules/.bun/@vercel+oidc@4.0.9/node_modules/@vercel/oidc/dist/token-error.js
var require_token_error = __commonJS({
  "node_modules/.bun/@vercel+oidc@4.0.9/node_modules/@vercel/oidc/dist/token-error.js"(exports, module) {
    "use strict";
    var __defProp = Object.defineProperty;
    var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
    var __getOwnPropNames = Object.getOwnPropertyNames;
    var __hasOwnProp = Object.prototype.hasOwnProperty;
    var __export = (target, all) => {
      for (var name in all)
        __defProp(target, name, { get: all[name], enumerable: true });
    };
    var __copyProps = (to, from, except, desc) => {
      if (from && typeof from === "object" || typeof from === "function") {
        for (let key of __getOwnPropNames(from))
          if (!__hasOwnProp.call(to, key) && key !== except)
            __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
      }
      return to;
    };
    var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);
    var token_error_exports = {};
    __export(token_error_exports, {
      VercelOidcTokenError: () => VercelOidcTokenError
    });
    module.exports = __toCommonJS(token_error_exports);
    var VercelOidcTokenError = class extends Error {
      constructor(message, cause) {
        super(message);
        this.name = "VercelOidcTokenError";
        this.cause = cause;
      }
      toString() {
        if (this.cause) {
          return `${this.name}: ${this.message}: ${this.cause}`;
        }
        return `${this.name}: ${this.message}`;
      }
    };
  }
});

// node_modules/.bun/@vercel+oidc@4.0.9/node_modules/@vercel/oidc/dist/token-io.js
var require_token_io = __commonJS({
  "node_modules/.bun/@vercel+oidc@4.0.9/node_modules/@vercel/oidc/dist/token-io.js"(exports, module) {
    "use strict";
    var __create = Object.create;
    var __defProp = Object.defineProperty;
    var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
    var __getOwnPropNames = Object.getOwnPropertyNames;
    var __getProtoOf = Object.getPrototypeOf;
    var __hasOwnProp = Object.prototype.hasOwnProperty;
    var __export = (target, all) => {
      for (var name in all)
        __defProp(target, name, { get: all[name], enumerable: true });
    };
    var __copyProps = (to, from, except, desc) => {
      if (from && typeof from === "object" || typeof from === "function") {
        for (let key of __getOwnPropNames(from))
          if (!__hasOwnProp.call(to, key) && key !== except)
            __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
      }
      return to;
    };
    var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
      // If the importer is in node compatibility mode or this is not an ESM
      // file that has been converted to a CommonJS file using a Babel-
      // compatible transform (i.e. "__esModule" has not been set), then set
      // "default" to the CommonJS "module.exports" for node compatibility.
      isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
      mod
    ));
    var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);
    var token_io_exports = {};
    __export(token_io_exports, {
      findRootDir: () => findRootDir,
      getUserDataDir: () => getUserDataDir
    });
    module.exports = __toCommonJS(token_io_exports);
    var import_path = __toESM(__require("path"));
    var import_fs = __toESM(__require("fs"));
    var import_os = __toESM(__require("os"));
    var import_token_error = require_token_error();
    function findRootDir() {
      try {
        let dir = process.cwd();
        while (dir !== import_path.default.dirname(dir)) {
          const pkgPath = import_path.default.join(dir, ".vercel");
          if (import_fs.default.existsSync(pkgPath)) {
            return dir;
          }
          dir = import_path.default.dirname(dir);
        }
      } catch (_e) {
        throw new import_token_error.VercelOidcTokenError(
          "Token refresh only supported in node server environments"
        );
      }
      return null;
    }
    function getUserDataDir() {
      if (process.env.XDG_DATA_HOME) {
        return process.env.XDG_DATA_HOME;
      }
      switch (import_os.default.platform()) {
        case "darwin":
          return import_path.default.join(import_os.default.homedir(), "Library/Application Support");
        case "linux":
          return import_path.default.join(import_os.default.homedir(), ".local/share");
        case "win32":
          if (process.env.LOCALAPPDATA) {
            return process.env.LOCALAPPDATA;
          }
          return null;
        default:
          return null;
      }
    }
  }
});

// node_modules/.bun/@vercel+oidc@4.0.9/node_modules/@vercel/oidc/dist/oauth.js
var require_oauth = __commonJS({
  "node_modules/.bun/@vercel+oidc@4.0.9/node_modules/@vercel/oidc/dist/oauth.js"(exports, module) {
    "use strict";
    var __defProp = Object.defineProperty;
    var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
    var __getOwnPropNames = Object.getOwnPropertyNames;
    var __hasOwnProp = Object.prototype.hasOwnProperty;
    var __export = (target, all) => {
      for (var name in all)
        __defProp(target, name, { get: all[name], enumerable: true });
    };
    var __copyProps = (to, from, except, desc) => {
      if (from && typeof from === "object" || typeof from === "function") {
        for (let key of __getOwnPropNames(from))
          if (!__hasOwnProp.call(to, key) && key !== except)
            __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
      }
      return to;
    };
    var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);
    var oauth_exports = {};
    __export(oauth_exports, {
      processTokenResponse: () => processTokenResponse,
      refreshTokenRequest: () => refreshTokenRequest
    });
    module.exports = __toCommonJS(oauth_exports);
    var import_os = __require("os");
    var VERCEL_ISSUER = "https://vercel.com";
    var VERCEL_CLI_CLIENT_ID = "cl_HYyOPBNtFMfHhaUn9L4QPfTZz6TP47bp";
    var userAgent = `@vercel/oidc node-${process.version} ${(0, import_os.platform)()} (${(0, import_os.arch)()}) ${(0, import_os.hostname)()}`;
    var _tokenEndpoint = null;
    async function getTokenEndpoint() {
      if (_tokenEndpoint) {
        return _tokenEndpoint;
      }
      const discoveryUrl = `${VERCEL_ISSUER}/.well-known/openid-configuration`;
      const response = await fetch(discoveryUrl, {
        headers: { "user-agent": userAgent }
      });
      if (!response.ok) {
        throw new Error("Failed to discover OAuth endpoints");
      }
      const metadata = await response.json();
      if (!metadata || typeof metadata.token_endpoint !== "string") {
        throw new Error("Invalid OAuth discovery response");
      }
      const endpoint = metadata.token_endpoint;
      _tokenEndpoint = endpoint;
      return endpoint;
    }
    async function refreshTokenRequest(options) {
      const tokenEndpoint = await getTokenEndpoint();
      return await fetch(tokenEndpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          "user-agent": userAgent
        },
        body: new URLSearchParams({
          client_id: VERCEL_CLI_CLIENT_ID,
          grant_type: "refresh_token",
          ...options
        })
      });
    }
    async function processTokenResponse(response) {
      const json = await response.json();
      if (!response.ok) {
        const errorMsg = typeof json === "object" && json && "error" in json ? String(json.error) : "Token refresh failed";
        return [new Error(errorMsg)];
      }
      if (typeof json !== "object" || json === null) {
        return [new Error("Invalid token response")];
      }
      if (typeof json.access_token !== "string") {
        return [new Error("Missing access_token in response")];
      }
      if (json.token_type !== "Bearer") {
        return [new Error("Invalid token_type in response")];
      }
      if (typeof json.expires_in !== "number") {
        return [new Error("Missing expires_in in response")];
      }
      return [null, json];
    }
  }
});

// node_modules/.bun/@vercel+oidc@4.0.9/node_modules/@vercel/oidc/dist/auth-errors.js
var require_auth_errors = __commonJS({
  "node_modules/.bun/@vercel+oidc@4.0.9/node_modules/@vercel/oidc/dist/auth-errors.js"(exports, module) {
    "use strict";
    var __defProp = Object.defineProperty;
    var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
    var __getOwnPropNames = Object.getOwnPropertyNames;
    var __hasOwnProp = Object.prototype.hasOwnProperty;
    var __export = (target, all) => {
      for (var name in all)
        __defProp(target, name, { get: all[name], enumerable: true });
    };
    var __copyProps = (to, from, except, desc) => {
      if (from && typeof from === "object" || typeof from === "function") {
        for (let key of __getOwnPropNames(from))
          if (!__hasOwnProp.call(to, key) && key !== except)
            __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
      }
      return to;
    };
    var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);
    var auth_errors_exports = {};
    __export(auth_errors_exports, {
      AccessTokenMissingError: () => AccessTokenMissingError,
      RefreshAccessTokenFailedError: () => RefreshAccessTokenFailedError
    });
    module.exports = __toCommonJS(auth_errors_exports);
    var AccessTokenMissingError = class extends Error {
      constructor() {
        super(
          "No authentication found. Please log in with the Vercel CLI (vercel login)."
        );
        this.name = "AccessTokenMissingError";
      }
    };
    var RefreshAccessTokenFailedError = class extends Error {
      constructor(cause) {
        super("Failed to refresh authentication token.");
        this.name = "RefreshAccessTokenFailedError";
        if (cause !== void 0) {
          this.cause = cause;
        }
      }
    };
  }
});

// node_modules/.bun/@vercel+oidc@4.0.9/node_modules/@vercel/oidc/dist/token-util.js
var require_token_util = __commonJS({
  "node_modules/.bun/@vercel+oidc@4.0.9/node_modules/@vercel/oidc/dist/token-util.js"(exports, module) {
    var __create = Object.create;
    var __defProp = Object.defineProperty;
    var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
    var __getOwnPropNames = Object.getOwnPropertyNames;
    var __getProtoOf = Object.getPrototypeOf;
    var __hasOwnProp = Object.prototype.hasOwnProperty;
    var __export = (target, all) => {
      for (var name in all)
        __defProp(target, name, { get: all[name], enumerable: true });
    };
    var __copyProps = (to, from, except, desc) => {
      if (from && typeof from === "object" || typeof from === "function") {
        for (let key of __getOwnPropNames(from))
          if (!__hasOwnProp.call(to, key) && key !== except)
            __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
      }
      return to;
    };
    var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
      // If the importer is in node compatibility mode or this is not an ESM
      // file that has been converted to a CommonJS file using a Babel-
      // compatible transform (i.e. "__esModule" has not been set), then set
      // "default" to the CommonJS "module.exports" for node compatibility.
      isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
      mod
    ));
    var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);
    var token_util_exports = {};
    __export(token_util_exports, {
      assertVercelOidcTokenResponse: () => assertVercelOidcTokenResponse,
      findProjectInfo: () => findProjectInfo,
      getTokenPayload: () => getTokenPayload,
      getVercelOidcToken: () => getVercelOidcToken,
      getVercelOidcTokenFromCli: () => getVercelOidcTokenFromCli,
      getVercelToken: () => getVercelToken,
      isExpired: () => isExpired,
      loadToken: () => loadToken,
      saveToken: () => saveToken
    });
    module.exports = __toCommonJS(token_util_exports);
    var path = __toESM(__require("path"));
    var fs = __toESM(__require("fs"));
    var import_cli_exec = require_dist();
    var import_cli_config = require_dist2();
    var import_token_error = require_token_error();
    var import_token_io = require_token_io();
    var import_oauth = require_oauth();
    var import_auth_errors = require_auth_errors();
    async function getVercelToken(options) {
      const configDir = (0, import_cli_config.getGlobalPathConfig)();
      const authConfig = (0, import_cli_config.tryReadAuthConfig)(configDir);
      if (!authConfig || !authConfig.token && !authConfig.refreshToken) {
        throw new import_auth_errors.AccessTokenMissingError();
      }
      if (isValidAccessToken(authConfig, options?.expirationBufferMs)) {
        return authConfig.token;
      }
      if (!authConfig.refreshToken) {
        (0, import_cli_config.writeAuthConfig)(configDir, {});
        throw new import_auth_errors.RefreshAccessTokenFailedError("No refresh token available");
      }
      try {
        const tokenResponse = await (0, import_oauth.refreshTokenRequest)({
          refresh_token: authConfig.refreshToken
        });
        const [tokensError, tokens] = await (0, import_oauth.processTokenResponse)(tokenResponse);
        if (tokensError || !tokens) {
          (0, import_cli_config.writeAuthConfig)(configDir, {});
          throw new import_auth_errors.RefreshAccessTokenFailedError(tokensError);
        }
        const updatedConfig = {
          token: tokens.access_token,
          expiresAt: Math.floor(Date.now() / 1e3) + tokens.expires_in,
          refreshToken: tokens.refresh_token
        };
        (0, import_cli_config.writeAuthConfig)(configDir, updatedConfig);
        return updatedConfig.token;
      } catch (error) {
        (0, import_cli_config.writeAuthConfig)(configDir, {});
        if (error instanceof import_auth_errors.AccessTokenMissingError || error instanceof import_auth_errors.RefreshAccessTokenFailedError) {
          throw error;
        }
        throw new import_auth_errors.RefreshAccessTokenFailedError(error);
      }
    }
    function isValidAccessToken(authConfig, expirationBufferMs = 0) {
      if (!authConfig.token)
        return false;
      if (typeof authConfig.expiresAt !== "number")
        return true;
      const nowInSeconds = Math.floor(Date.now() / 1e3);
      const bufferInSeconds = expirationBufferMs / 1e3;
      return authConfig.expiresAt >= nowInSeconds + bufferInSeconds;
    }
    var CLI_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
    function assertCliId(value, kind) {
      if (!CLI_ID_PATTERN.test(value)) {
        throw new import_token_error.VercelOidcTokenError(
          `Failed to refresh OIDC token: ${JSON.stringify(value)} is not a valid ${kind} ID or name. Try re-linking your project with \`vc link\``
        );
      }
    }
    async function getVercelOidcTokenFromCli(projectId, teamId) {
      assertCliId(projectId, "project");
      if (teamId) {
        assertCliId(teamId, "team");
      }
      const args = ["project", "token", projectId, "--format=json"];
      if (teamId) {
        args.push("--scope", teamId);
      }
      try {
        const { stdout } = await (0, import_cli_exec.execVercelCli)(args);
        let parsedOutput;
        if (typeof stdout !== "string") {
          throw new import_token_error.VercelOidcTokenError(
            "Failed to refresh OIDC token: `vercel project token` did not return stdout"
          );
        }
        try {
          parsedOutput = JSON.parse(stdout);
        } catch {
          throw new import_token_error.VercelOidcTokenError(
            "Failed to refresh OIDC token: `vercel project token` returned invalid JSON: " + stdout
          );
        }
        assertVercelOidcTokenResponse(parsedOutput);
        return parsedOutput;
      } catch (error) {
        if (error instanceof import_token_error.VercelOidcTokenError) {
          throw error;
        }
        let message = error instanceof Error ? error.message : "";
        const stderr = error instanceof import_cli_exec.VercelCliError ? error.stderr?.trim() : void 0;
        if (stderr && !message.includes(stderr)) {
          message = `${message}
${stderr}`.trim();
        }
        throw new import_token_error.VercelOidcTokenError(
          message ? `Failed to refresh OIDC token with the Vercel CLI: ${message}` : "Failed to refresh OIDC token with the Vercel CLI"
        );
      }
    }
    async function getVercelOidcToken(authToken, projectId, teamId) {
      const url = `https://api.vercel.com/v1/projects/${projectId}/token?source=vercel-oidc-refresh${teamId ? `&teamId=${teamId}` : ""}`;
      const res = await fetch(url, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${authToken}`
        }
      });
      if (!res.ok) {
        throw new import_token_error.VercelOidcTokenError(
          `Failed to refresh OIDC token: ${res.statusText}`
        );
      }
      const tokenRes = await res.json();
      assertVercelOidcTokenResponse(tokenRes);
      return tokenRes;
    }
    function assertVercelOidcTokenResponse(res) {
      if (!res || typeof res !== "object") {
        throw new TypeError("Vercel OIDC token is malformed. Expected an object.");
      }
      if (!("token" in res) || typeof res.token !== "string") {
        throw new TypeError(
          "Vercel OIDC token is malformed. Expected a string-valued token property."
        );
      }
    }
    function findProjectInfo() {
      const dir = (0, import_token_io.findRootDir)();
      if (!dir) {
        throw new import_token_error.VercelOidcTokenError(
          "Unable to find project root directory. Have you linked your project with `vc link?`"
        );
      }
      const prjPath = path.join(dir, ".vercel", "project.json");
      if (!fs.existsSync(prjPath)) {
        throw new import_token_error.VercelOidcTokenError(
          "project.json not found, have you linked your project with `vc link?`"
        );
      }
      const prj = JSON.parse(fs.readFileSync(prjPath, "utf8"));
      if (typeof prj.projectId !== "string" && typeof prj.orgId !== "string") {
        throw new TypeError(
          "Expected a string-valued projectId property. Try running `vc link` to re-link your project."
        );
      }
      return { projectId: prj.projectId, teamId: prj.orgId };
    }
    function saveToken(token, projectId) {
      const dir = (0, import_token_io.getUserDataDir)();
      if (!dir) {
        throw new import_token_error.VercelOidcTokenError(
          "Unable to find user data directory. Please reach out to Vercel support."
        );
      }
      const tokenPath = path.join(dir, "com.vercel.token", `${projectId}.json`);
      const tokenJson = JSON.stringify(token);
      fs.mkdirSync(path.dirname(tokenPath), { mode: 504, recursive: true });
      fs.writeFileSync(tokenPath, tokenJson);
      fs.chmodSync(tokenPath, 432);
      return;
    }
    function loadToken(projectId) {
      const dir = (0, import_token_io.getUserDataDir)();
      if (!dir) {
        throw new import_token_error.VercelOidcTokenError(
          "Unable to find user data directory. Please reach out to Vercel support."
        );
      }
      const tokenPath = path.join(dir, "com.vercel.token", `${projectId}.json`);
      if (!fs.existsSync(tokenPath)) {
        return null;
      }
      const token = JSON.parse(fs.readFileSync(tokenPath, "utf8"));
      assertVercelOidcTokenResponse(token);
      return token;
    }
    function getTokenPayload(token) {
      const tokenParts = token.split(".");
      if (tokenParts.length !== 3) {
        throw new import_token_error.VercelOidcTokenError("Invalid token.");
      }
      const base64 = tokenParts[1].replace(/-/g, "+").replace(/_/g, "/");
      const padded = base64.padEnd(
        base64.length + (4 - base64.length % 4) % 4,
        "="
      );
      return JSON.parse(Buffer.from(padded, "base64").toString("utf8"));
    }
    function isExpired(token, bufferMs = 0) {
      return token.exp * 1e3 < Date.now() + bufferMs;
    }
  }
});

export {
  require_token_error,
  require_dist2 as require_dist,
  require_auth_errors,
  require_token_util
};
