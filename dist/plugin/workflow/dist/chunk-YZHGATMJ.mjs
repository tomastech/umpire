import {createRequire as umpireBundleRequire} from "node:module"; var require=umpireBundleRequire(import.meta.url);
import {
  createNodeHttpAgents,
  destroyNodeHttpAgents,
  nodeHttpFetch,
  require_undici
} from "./chunk-NHJLXNSZ.mjs";
import {
  EntityConflictError,
  HookConflictError,
  HookForceClaimedError,
  HookNotFoundError,
  IN_BAND_SEQ_AT_RUN_CREATION,
  InBandSupersededError,
  MessageId,
  QUEUE_AUTH_HEADER,
  QueuePrefix,
  RETENTION_ATTRIBUTE,
  RunExpiredError,
  RunNotSupportedError,
  SPEC_VERSION_CURRENT,
  SPEC_VERSION_LEGACY,
  SPEC_VERSION_MAX_SUPPORTED,
  SPEC_VERSION_SINGLE_ORCHESTRATOR,
  SPEC_VERSION_SUPPORTS_HOOK_FORCE_CLAIM,
  START_HOOK_ADMISSION_REJECTED,
  START_HOOK_CANDIDATE_MAX_AGE_MS,
  TooEarlyError,
  ValidQueueName,
  WORKFLOW_FLOW_ROUTE,
  WORKFLOW_ROUTE_BASE,
  WorkflowRunNotFoundError,
  WorkflowWorldError,
  applyAttributeChanges,
  createAppRouteUrl,
  createLogLimiter,
  createWorkflowBaseUrl,
  createWorkflowHealthEndpoint,
  createWorkflowUrl,
  debugLog,
  decodeSnapshotEnvelope,
  encodeSnapshotEnvelope,
  eventIdToSlot,
  external_exports,
  generateQueueAuthKey,
  getEventDataRefFields,
  getMaxEventsForRun,
  getMaxEventsPerRun,
  getQueueAuthKey,
  globalSingleton,
  isChildEntityCreationEvent,
  isHookEventRequiringExistence,
  isNodeHttpEnabled,
  isQueueAuthRefusal,
  isSingleOrchestratorMessage,
  isStartHookId,
  isStepEventType,
  isTerminalRunEventType,
  isTerminalStepStatus,
  isTerminalWorkflowRunStatus,
  isWellFormedQueueAuthKey,
  messageRunSpecVersion,
  mintedSpecVersion,
  monotonicFactory,
  orchestratorRunIdOf,
  parseQueueName,
  parseQueueRoute,
  readRunRetention,
  reenqueueActiveRuns,
  requiresNewerWorld,
  setQueueAuthKeySource,
  singleOrchestratorRunIdOf,
  slotToEventId,
  startHookId,
  stripEventDataRefs,
  ulidToDate,
  validateAttributeChanges,
  validateUlidTimestamp
} from "./chunk-QBANBNIP.mjs";
import {
  __commonJS,
  __require,
  __toESM
} from "./chunk-BEEX3Q4J.mjs";

// node_modules/.bun/async-sema@3.1.1/node_modules/async-sema/lib/index.js
var require_lib = __commonJS({
  "node_modules/.bun/async-sema@3.1.1/node_modules/async-sema/lib/index.js"(exports) {
    "use strict";
    var __importDefault = exports && exports.__importDefault || function(mod) {
      return mod && mod.__esModule ? mod : { "default": mod };
    };
    Object.defineProperty(exports, "__esModule", { value: true });
    exports.RateLimit = exports.Sema = void 0;
    var events_1 = __importDefault(__require("events"));
    function arrayMove(src, srcIndex, dst, dstIndex, len) {
      for (let j = 0; j < len; ++j) {
        dst[j + dstIndex] = src[j + srcIndex];
        src[j + srcIndex] = void 0;
      }
    }
    function pow2AtLeast(n) {
      n = n >>> 0;
      n = n - 1;
      n = n | n >> 1;
      n = n | n >> 2;
      n = n | n >> 4;
      n = n | n >> 8;
      n = n | n >> 16;
      return n + 1;
    }
    function getCapacity(capacity) {
      return pow2AtLeast(Math.min(Math.max(16, capacity), 1073741824));
    }
    var Deque = class {
      constructor(capacity) {
        this._capacity = getCapacity(capacity);
        this._length = 0;
        this._front = 0;
        this.arr = [];
      }
      push(item) {
        const length = this._length;
        this.checkCapacity(length + 1);
        const i = this._front + length & this._capacity - 1;
        this.arr[i] = item;
        this._length = length + 1;
        return length + 1;
      }
      pop() {
        const length = this._length;
        if (length === 0) {
          return void 0;
        }
        const i = this._front + length - 1 & this._capacity - 1;
        const ret = this.arr[i];
        this.arr[i] = void 0;
        this._length = length - 1;
        return ret;
      }
      shift() {
        const length = this._length;
        if (length === 0) {
          return void 0;
        }
        const front = this._front;
        const ret = this.arr[front];
        this.arr[front] = void 0;
        this._front = front + 1 & this._capacity - 1;
        this._length = length - 1;
        return ret;
      }
      get length() {
        return this._length;
      }
      checkCapacity(size) {
        if (this._capacity < size) {
          this.resizeTo(getCapacity(this._capacity * 1.5 + 16));
        }
      }
      resizeTo(capacity) {
        const oldCapacity = this._capacity;
        this._capacity = capacity;
        const front = this._front;
        const length = this._length;
        if (front + length > oldCapacity) {
          const moveItemsCount = front + length & oldCapacity - 1;
          arrayMove(this.arr, 0, this.arr, oldCapacity, moveItemsCount);
        }
      }
    };
    var ReleaseEmitter = class extends events_1.default {
    };
    function isFn(x) {
      return typeof x === "function";
    }
    function defaultInit() {
      return "1";
    }
    var Sema2 = class {
      constructor(nr, { initFn = defaultInit, pauseFn, resumeFn, capacity = 10 } = {}) {
        if (isFn(pauseFn) !== isFn(resumeFn)) {
          throw new Error("pauseFn and resumeFn must be both set for pausing");
        }
        this.nrTokens = nr;
        this.free = new Deque(nr);
        this.waiting = new Deque(capacity);
        this.releaseEmitter = new ReleaseEmitter();
        this.noTokens = initFn === defaultInit;
        this.pauseFn = pauseFn;
        this.resumeFn = resumeFn;
        this.paused = false;
        this.releaseEmitter.on("release", (token) => {
          const p = this.waiting.shift();
          if (p) {
            p.resolve(token);
          } else {
            if (this.resumeFn && this.paused) {
              this.paused = false;
              this.resumeFn();
            }
            this.free.push(token);
          }
        });
        for (let i = 0; i < nr; i++) {
          this.free.push(initFn());
        }
      }
      tryAcquire() {
        return this.free.pop();
      }
      async acquire() {
        let token = this.tryAcquire();
        if (token !== void 0) {
          return token;
        }
        return new Promise((resolve, reject) => {
          if (this.pauseFn && !this.paused) {
            this.paused = true;
            this.pauseFn();
          }
          this.waiting.push({ resolve, reject });
        });
      }
      release(token) {
        this.releaseEmitter.emit("release", this.noTokens ? "1" : token);
      }
      drain() {
        const a = new Array(this.nrTokens);
        for (let i = 0; i < this.nrTokens; i++) {
          a[i] = this.acquire();
        }
        return Promise.all(a);
      }
      nrWaiting() {
        return this.waiting.length;
      }
    };
    exports.Sema = Sema2;
    function RateLimit(rps, { timeUnit = 1e3, uniformDistribution = false } = {}) {
      const sema = new Sema2(uniformDistribution ? 1 : rps);
      const delay = uniformDistribution ? timeUnit / rps : timeUnit;
      return async function rl() {
        await sema.acquire();
        setTimeout(() => sema.release(), delay);
      };
    }
    exports.RateLimit = RateLimit;
  }
});

// node_modules/.bun/@workflow+world-local@5.4.1+fd0131cfa2565288/node_modules/@workflow/world-local/dist/build-target-mismatch.js
import { tmpdir } from "node:os";
import path from "node:path";
var SELECT_VERCEL_WORLD_ADVICE = "The world is selected from the environment when the process starts: the Vercel world is used when VERCEL_DEPLOYMENT_ID is set, unless WORKFLOW_TARGET_WORLD says otherwise. Unset WORKFLOW_TARGET_WORLD in this deployment, or set WORKFLOW_TARGET_WORLD=vercel, to use the Vercel world.";
var warnings = globalSingleton("@workflow/world-local//buildTargetWarnings", 1, () => ({ warnedAboutVercelDeployment: false }));
function isSameOrInsideDir(child, dir) {
  return child === dir || child.startsWith(`${dir}${path.sep}`);
}
function warnIfRunningInVercelDeployment(dataDir) {
  if (warnings.warnedAboutVercelDeployment || !process.env.VERCEL_DEPLOYMENT_ID) {
    return;
  }
  const resolvedDataDir = path.resolve(dataDir);
  if (isSameOrInsideDir(resolvedDataDir, tmpdir())) {
    return;
  }
  warnings.warnedAboutVercelDeployment = true;
  console.warn(`[workflow] Warning: the local (filesystem) world is running inside a Vercel deployment, writing to ${resolvedDataDir}. That filesystem is read-only, so workflow runs will fail before their first step. ` + SELECT_VERCEL_WORLD_ADVICE);
}

// node_modules/.bun/@workflow+utils@5.1.1/node_modules/@workflow/utils/dist/get-port.js
import { execFile } from "node:child_process";
import { readdir, readFile, readlink } from "node:fs/promises";
import { promisify } from "node:util";

// node_modules/.bun/@workflow+utils@5.1.1/node_modules/@workflow/utils/dist/get-port-internals.js
function parsePort(value, radix = 10) {
  const port = parseInt(value, radix);
  if (!Number.isNaN(port) && port >= 0 && port <= 65535) {
    return port;
  }
  return void 0;
}
function parseWindowsNetstatPortsForPid(stdout, pid) {
  const ports = [];
  const lines = stdout.trim().split("\n");
  for (const line of lines) {
    const parts = line.trim().split(/\s+/);
    if (parts.length < 5 || parts[0]?.toUpperCase() !== "TCP") {
      continue;
    }
    const [, localAddress, , state2, rowPid] = parts;
    if (state2?.toUpperCase() !== "LISTENING" || rowPid !== pid.toString()) {
      continue;
    }
    const colonIndex = localAddress.lastIndexOf(":");
    if (colonIndex === -1) {
      continue;
    }
    const port = parsePort(localAddress.slice(colonIndex + 1));
    if (port !== void 0 && !ports.includes(port)) {
      ports.push(port);
    }
  }
  return ports;
}

// node_modules/.bun/@workflow+utils@5.1.1/node_modules/@workflow/utils/dist/get-port.js
var execFileAsync = promisify(execFile);
function parsePort2(value, radix = 10) {
  const port = parseInt(value, radix);
  if (!Number.isNaN(port) && port >= 0 && port <= 65535) {
    return port;
  }
  return void 0;
}
var join = (arr, sep) => arr.join(sep);
var PROC_ROOT = join(["", "proc"], "/");
async function getLinuxPorts(pid) {
  const listenState = "0A";
  const tcpFiles = [`${PROC_ROOT}/net/tcp`, `${PROC_ROOT}/net/tcp6`];
  const socketInodes = [];
  const socketInodesSet = /* @__PURE__ */ new Set();
  const fdPath = `${PROC_ROOT}/${pid}/fd`;
  try {
    const fds = await readdir(fdPath);
    const sortedFds = fds.sort((a, b) => {
      const numA = Number.parseInt(a, 10);
      const numB = Number.parseInt(b, 10);
      return numA - numB;
    });
    const results = await Promise.allSettled(sortedFds.map(async (fd) => {
      const link = await readlink(`${fdPath}/${fd}`);
      const match = link.match(/^socket:\[(\d+)\]$/);
      return match?.[1] ?? null;
    }));
    for (const result of results) {
      if (result.status === "fulfilled" && result.value) {
        socketInodes.push(result.value);
        socketInodesSet.add(result.value);
      }
    }
  } catch {
    return [];
  }
  if (socketInodes.length === 0) {
    return [];
  }
  const inodeToPort = /* @__PURE__ */ new Map();
  for (const tcpFile of tcpFiles) {
    try {
      const content = await readFile(
        /* turbopackIgnore: true */
        tcpFile,
        "utf8"
      );
      const lines = content.split("\n").slice(1);
      for (const line of lines) {
        if (!line.trim())
          continue;
        const parts = line.trim().split(/\s+/);
        if (parts.length < 10)
          continue;
        const localAddr = parts[1];
        const state2 = parts[3];
        const inode = parts[9];
        if (!localAddr || state2 !== listenState || !inode)
          continue;
        if (!socketInodesSet.has(inode))
          continue;
        const colonIndex = localAddr.indexOf(":");
        if (colonIndex === -1)
          continue;
        const portHex = localAddr.slice(colonIndex + 1);
        if (!portHex)
          continue;
        const port = parsePort2(portHex, 16);
        if (port !== void 0) {
          inodeToPort.set(inode, port);
        }
      }
    } catch {
    }
  }
  const ports = [];
  for (const inode of socketInodes) {
    const port = inodeToPort.get(inode);
    if (port !== void 0) {
      ports.push(port);
    }
  }
  return ports;
}
async function getDarwinPorts(pid) {
  try {
    const { stdout } = await execFileAsync("lsof", [
      "-a",
      "-i",
      "-P",
      "-n",
      "-p",
      pid.toString()
    ]);
    const ports = [];
    const lines = stdout.split("\n");
    for (const line of lines) {
      if (line.includes("LISTEN")) {
        const parts = line.trim().split(/\s+/);
        const addr = parts[8];
        if (addr) {
          const colonIndex = addr.lastIndexOf(":");
          if (colonIndex !== -1) {
            const port = parsePort2(addr.slice(colonIndex + 1));
            if (port !== void 0) {
              ports.push(port);
            }
          }
        }
      }
    }
    return ports;
  } catch {
    return [];
  }
}
async function getWindowsPorts(pid) {
  try {
    const { stdout } = await execFileAsync("cmd", [
      "/c",
      "netstat -ano | findstr LISTENING"
    ]);
    return parseWindowsNetstatPortsForPid(stdout, pid);
  } catch {
    return [];
  }
}
async function getAllPorts() {
  const { pid, platform } = process;
  try {
    switch (platform) {
      case "linux":
        return await getLinuxPorts(pid);
      case "darwin":
        return await getDarwinPorts(pid);
      case "win32":
        return await getWindowsPorts(pid);
      default:
        return [];
    }
  } catch (error) {
    debugLog("[getAllPorts] Detection failed:", error);
    return [];
  }
}
var PROBE_TIMEOUT_MS = 500;
var PROBE_ENDPOINT = `${WORKFLOW_ROUTE_BASE}/flow?__health`;
async function probePort(port, options = {}) {
  const { endpoint = PROBE_ENDPOINT, timeout = PROBE_TIMEOUT_MS } = options;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeout);
  try {
    const response = await fetch(`http://localhost:${port}${endpoint}`, {
      method: "HEAD",
      signal: controller.signal
    });
    return response.status === 200;
  } catch {
    return false;
  } finally {
    clearTimeout(timeoutId);
  }
}
async function getWorkflowPort(options) {
  const ports = await getAllPorts();
  if (ports.length === 0) {
    return void 0;
  }
  if (ports.length === 1) {
    return ports[0];
  }
  const probeResults = await Promise.all(ports.map(async (port) => ({
    port,
    isWorkflow: await probePort(port, options)
  })));
  const workflowPort = probeResults.find((r) => r.isWorkflow);
  if (workflowPort) {
    return workflowPort.port;
  }
  debugLog("[getWorkflowPort] Probing failed, falling back to first port:", ports[0]);
  return ports[0];
}

// node_modules/.bun/@workflow+world-local@5.4.1+fd0131cfa2565288/node_modules/@workflow/world-local/dist/util.js
function once(fn) {
  const result = {
    get value() {
      const value = fn();
      Object.defineProperty(result, "value", { value });
      return value;
    }
  };
  return result;
}

// node_modules/.bun/@workflow+world-local@5.4.1+fd0131cfa2565288/node_modules/@workflow/world-local/dist/config.js
var getDataDirFromEnv = () => {
  return process.env.WORKFLOW_LOCAL_DATA_DIR || ".workflow-data";
};
var DEFAULT_RESOLVE_DATA_OPTION = "all";
var getBaseUrlFromEnv = () => {
  return process.env.WORKFLOW_LOCAL_BASE_URL;
};
var config = once(() => {
  const dataDir = getDataDirFromEnv();
  const baseUrl = getBaseUrlFromEnv();
  return { dataDir, baseUrl };
});
function resolveRecoverActiveRuns(config2) {
  if (config2.recoverActiveRuns !== void 0) {
    return config2.recoverActiveRuns;
  }
  const raw = process.env.WORKFLOW_LOCAL_RECOVER_ACTIVE_RUNS?.toLowerCase();
  if (raw === "0" || raw === "false")
    return false;
  if (raw === "1" || raw === "true")
    return true;
  return true;
}
function resolveDirectBaseUrl(config2) {
  return config2.baseUrl || process.env.WORKFLOW_LOCAL_BASE_URL || createWorkflowBaseUrl("http://localhost");
}
async function resolveBaseUrl(config2) {
  if (config2.baseUrl) {
    return config2.baseUrl;
  }
  if (process.env.WORKFLOW_LOCAL_BASE_URL) {
    return process.env.WORKFLOW_LOCAL_BASE_URL;
  }
  if (typeof config2.port === "number") {
    return createWorkflowBaseUrl(`http://localhost:${config2.port}`);
  }
  if (process.env.PORT) {
    return createWorkflowBaseUrl(`http://localhost:${process.env.PORT}`);
  }
  const detectedPort = await getWorkflowPort({
    endpoint: createWorkflowHealthEndpoint()
  });
  if (detectedPort) {
    return createWorkflowBaseUrl(`http://localhost:${detectedPort}`);
  }
  throw new Error("Unable to resolve base URL for workflow queue.");
}

// node_modules/.bun/@workflow+world-local@5.4.1+fd0131cfa2565288/node_modules/@workflow/world-local/dist/db/codec.js
function replacer(key, value) {
  const raw = this[key];
  if (raw instanceof Date) {
    return { __type: "Date", value: raw.toISOString() };
  }
  if (value instanceof Uint8Array) {
    return {
      __type: "Uint8Array",
      data: Buffer.from(value.buffer, value.byteOffset, value.byteLength).toString("base64")
    };
  }
  return value;
}
function reviver(_key, value) {
  if (value !== null && typeof value === "object") {
    const tagged = value;
    if (tagged.__type === "Uint8Array" && typeof tagged.data === "string") {
      return new Uint8Array(Buffer.from(tagged.data, "base64"));
    }
    if (tagged.__type === "Date" && typeof tagged.value === "string") {
      return new Date(tagged.value);
    }
  }
  return value;
}
function encode(value) {
  return JSON.stringify(value, replacer);
}
function decode(text) {
  return JSON.parse(String(text), reviver);
}
function jsonReplacer(_key, value) {
  if (value instanceof Uint8Array) {
    return {
      __type: "Uint8Array",
      data: Buffer.from(value).toString("base64")
    };
  }
  return value;
}
function jsonReviver(_key, value) {
  if (value !== null && typeof value === "object" && value.__type === "Uint8Array" && typeof value.data === "string") {
    return new Uint8Array(Buffer.from(value.data, "base64"));
  }
  return value;
}

// node_modules/.bun/@workflow+world-local@5.4.1+fd0131cfa2565288/node_modules/@workflow/world-local/dist/db/index.js
import fs2 from "node:fs";
import path3 from "node:path";

// node_modules/.bun/@workflow+world-local@5.4.1+fd0131cfa2565288/node_modules/@workflow/world-local/dist/legacy-data.js
import fs from "node:fs";
import path2 from "node:path";
var LEGACY_ENTRIES = [
  "runs",
  "events",
  "steps",
  "hooks",
  "waits",
  "streams",
  "snapshots",
  ".locks"
];
function legacyEntriesIn(dataDir) {
  return LEGACY_ENTRIES.filter((entry) => {
    try {
      return fs.statSync(
        /* turbopackIgnore: true */
        path2.join(
          /* turbopackIgnore: true */
          dataDir,
          entry
        )
      ).isDirectory();
    } catch {
      return false;
    }
  });
}
function noticeLegacyData(dataDir) {
  const legacy = legacyEntriesIn(dataDir);
  if (legacy.length === 0)
    return;
  const dir = path2.resolve(dataDir);
  console.info(`[world-local] Runs recorded by an earlier version of @workflow/world-local are no longer read (this version keeps its data in ${path2.join(dir, "world.db")}), so the CLI and the web UI do not list them. Their files are still in ${legacy.map((entry) => path2.join(dir, entry)).join(", ")}, and can be deleted.`);
}

// node_modules/.bun/@workflow+world-local@5.4.1+fd0131cfa2565288/node_modules/@workflow/world-local/dist/db/driver.js
import { createRequire } from "node:module";
var SqliteUnavailableError = class extends Error {
  constructor(cause) {
    super(`@workflow/world-local needs a built-in SQLite driver: Node.js 22.13 or later (node:sqlite), or Bun (bun:sqlite). This runtime is ${describeRuntime()}.`, { cause });
    this.name = "SqliteUnavailableError";
  }
};
function describeRuntime() {
  const bun = process.versions.bun;
  return bun ? `Bun ${bun}` : `Node.js ${process.versions.node}`;
}
function isBun() {
  return typeof process.versions.bun === "string";
}
function loadModule(specifier) {
  const getBuiltinModule = process.getBuiltinModule;
  if (typeof getBuiltinModule === "function") {
    const loaded = getBuiltinModule.call(process, specifier);
    if (loaded)
      return loaded;
  }
  const base = typeof import.meta.url === "string" && import.meta.url ? import.meta.url : `file://${process.cwd()}/`;
  return createRequire(base)(specifier);
}
function withoutSqliteExperimentalWarning(fn) {
  const emitWarning = process.emitWarning;
  process.emitWarning = function(warning, ...rest) {
    const type = typeof rest[0] === "string" ? rest[0] : rest[0]?.type ?? (warning instanceof Error ? warning.name : void 0);
    const message = warning instanceof Error ? warning.message : warning;
    if (type === "ExperimentalWarning" && /sqlite/i.test(String(message))) {
      return;
    }
    return emitWarning.call(this, warning, ...rest);
  };
  try {
    return fn();
  } finally {
    process.emitWarning = emitWarning;
  }
}
function bind(params) {
  for (let i = 0; i < params.length; i++) {
    const value = params[i];
    if (value === void 0)
      params[i] = null;
    else if (typeof value === "boolean")
      params[i] = value ? 1 : 0;
  }
  return params;
}
function wrapStatement(statement) {
  return {
    run: (...params) => statement.run(...bind(params)),
    get: (...params) => statement.get(...bind(params)) ?? void 0,
    all: (...params) => statement.all(...bind(params))
  };
}
function openRawDatabase(filePath) {
  let db;
  try {
    if (isBun()) {
      const { Database: Database2 } = loadModule("bun:sqlite");
      db = new Database2(filePath, { create: true });
    } else {
      const { DatabaseSync } = withoutSqliteExperimentalWarning(() => loadModule("node:sqlite"));
      db = new DatabaseSync(filePath);
    }
  } catch (error) {
    if (error instanceof Error && /No such built-in module|Cannot find module|ERR_UNKNOWN_BUILTIN_MODULE/.test(`${error.code ?? ""} ${error.message}`)) {
      throw new SqliteUnavailableError(error);
    }
    throw error;
  }
  const statements = /* @__PURE__ */ new Map();
  return {
    exec: (sql) => db.exec(sql),
    prepare(sql) {
      let statement = statements.get(sql);
      if (!statement) {
        statement = wrapStatement(db.prepare(sql));
        statements.set(sql, statement);
      }
      return statement;
    },
    close() {
      statements.clear();
      db.close();
    }
  };
}

// node_modules/.bun/@workflow+world-local@5.4.1+fd0131cfa2565288/node_modules/@workflow/world-local/dist/db/schema.js
var MIGRATIONS = [
  `
  CREATE TABLE runs (
    run_id TEXT PRIMARY KEY,
    tag TEXT,
    workflow_name TEXT NOT NULL,
    status TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    -- The highest event position in the run's log.
    seq INTEGER NOT NULL DEFAULT 0,
    -- The in-band writer fence (spec 9): positions accepted from in-band
    -- writes, run_created included.
    seq_in_band INTEGER NOT NULL DEFAULT 1,
    doc TEXT NOT NULL
  );
  CREATE INDEX runs_by_created ON runs (created_at, run_id);
  CREATE INDEX runs_by_status ON runs (status, created_at);

  CREATE TABLE events (
    run_id TEXT NOT NULL,
    seq INTEGER NOT NULL,
    event_type TEXT NOT NULL,
    correlation_id TEXT,
    doc TEXT NOT NULL,
    PRIMARY KEY (run_id, seq)
  ) WITHOUT ROWID;
  -- Named by INDEXED BY in storage/store.ts: dropping or renaming it breaks correlation lookups.
  CREATE INDEX events_by_correlation ON events (run_id, correlation_id, seq);

  CREATE TABLE steps (
    run_id TEXT NOT NULL,
    step_id TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    doc TEXT NOT NULL,
    PRIMARY KEY (run_id, step_id)
  ) WITHOUT ROWID;

  CREATE TABLE waits (
    run_id TEXT NOT NULL,
    wait_id TEXT NOT NULL,
    doc TEXT NOT NULL,
    PRIMARY KEY (run_id, wait_id)
  ) WITHOUT ROWID;

  -- Live hooks, and hooks kept past their run's end by token retention.
  CREATE TABLE hooks (
    hook_id TEXT PRIMARY KEY,
    run_id TEXT NOT NULL,
    token TEXT NOT NULL,
    tag TEXT,
    created_at INTEGER NOT NULL,
    doc TEXT NOT NULL
  );
  CREATE INDEX hooks_by_run ON hooks (run_id);
  CREATE INDEX hooks_by_token ON hooks (token);
  CREATE INDEX hooks_by_created ON hooks (created_at, hook_id);

  -- Hooks whose disposal committed: disposal is permanent. A forced claim
  -- names the hook that took the token.
  CREATE TABLE hook_disposals (
    hook_id TEXT PRIMARY KEY,
    run_id TEXT NOT NULL,
    force_claimed_by TEXT
  );
  CREATE INDEX hook_disposals_by_run ON hook_disposals (run_id);

  -- Token ownership, unique across runs. A row outlives its hook's run while
  -- the hook's token retention lasts.
  CREATE TABLE hook_tokens (
    token TEXT PRIMARY KEY,
    hook_id TEXT NOT NULL,
    run_id TEXT NOT NULL,
    retention_until INTEGER
  );
  CREATE INDEX hook_tokens_by_run ON hook_tokens (run_id);

  -- hook_received deduplication on (runId, resumeId).
  CREATE TABLE hook_resumes (
    run_id TEXT NOT NULL,
    resume_id TEXT NOT NULL,
    hook_id TEXT NOT NULL,
    seq INTEGER NOT NULL,
    payload_digest TEXT,
    PRIMARY KEY (run_id, resume_id)
  ) WITHOUT ROWID;

  -- A refused start({ experimental_hook }) candidate: its decision is permanent.
  CREATE TABLE start_hook_rejections (
    run_id TEXT PRIMARY KEY,
    tag TEXT,
    token TEXT NOT NULL,
    conflicting_run_id TEXT NOT NULL
  );

  CREATE TABLE stream_chunks (
    name TEXT NOT NULL,
    idx INTEGER NOT NULL,
    run_id TEXT,
    tag TEXT,
    data BLOB,
    eof INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (name, idx)
  ) WITHOUT ROWID;
  CREATE INDEX stream_chunks_by_run ON stream_chunks (run_id);

  CREATE TABLE snapshots (
    run_id TEXT PRIMARY KEY,
    envelope BLOB NOT NULL
  );
  `
];
var SCHEMA_VERSION = MIGRATIONS.length;
var NewerSchemaError = class extends Error {
  schemaVersion;
  constructor(schemaVersion) {
    super(`[world-local] The workflow database was written by a newer version of @workflow/world-local (schema ${schemaVersion}; this version knows schema ${MIGRATIONS.length}). Upgrade @workflow/world-local, or delete the data directory to start over.`);
    this.name = "NewerSchemaError";
    this.schemaVersion = schemaVersion;
  }
};
function migrate(db) {
  const current = Number(db.prepare("PRAGMA user_version").get()?.user_version ?? 0);
  if (current > MIGRATIONS.length)
    throw new NewerSchemaError(current);
  if (current === MIGRATIONS.length)
    return;
  db.exec("BEGIN IMMEDIATE");
  try {
    const locked = Number(db.prepare("PRAGMA user_version").get()?.user_version ?? 0);
    if (locked > MIGRATIONS.length)
      throw new NewerSchemaError(locked);
    for (let i = locked; i < MIGRATIONS.length; i++) {
      db.exec(MIGRATIONS[i]);
    }
    db.exec(`PRAGMA user_version = ${MIGRATIONS.length}`);
    db.exec("COMMIT");
  } catch (error) {
    try {
      db.exec("ROLLBACK");
    } catch {
    }
    throw error;
  }
}

// node_modules/.bun/@workflow+world-local@5.4.1+fd0131cfa2565288/node_modules/@workflow/world-local/dist/db/index.js
var DATABASE_FILE_NAME = "world.db";
var IDLE_CLOSE_MS = 5e3;
var BUSY_TIMEOUT_MS = 3e4;
var state = globalSingleton("@workflow/world-local//sqlite", 1, () => ({
  connections: /* @__PURE__ */ new Map(),
  sweeper: null,
  /** See {@link emptyDatabase}. */
  empty: void 0
}));
function fileIdentity(file) {
  try {
    const stat = fs2.statSync(file);
    return `${stat.dev}:${stat.ino}`;
  } catch {
    return null;
  }
}
function closeConnection(connection) {
  if (connection.closeTimer)
    clearTimeout(connection.closeTimer);
  state.connections.delete(connection.file);
  try {
    connection.raw.close();
  } catch {
  }
}
function ensureSweeper() {
  if (state.sweeper)
    return;
  state.sweeper = setInterval(() => {
    const now = Date.now();
    for (const connection of [...state.connections.values()]) {
      if (connection.depth === 0 && now - connection.lastUsed > IDLE_CLOSE_MS) {
        closeConnection(connection);
      }
    }
    if (state.connections.size === 0 && state.sweeper) {
      clearInterval(state.sweeper);
      state.sweeper = null;
    }
  }, 1e3);
  state.sweeper.unref?.();
}
function isBusyError(error) {
  const message = error instanceof Error ? error.message : String(error);
  return /database is locked|SQLITE_BUSY|database table is locked/i.test(message);
}
var SLOW_LOCK_DEBUG_MS = 250;
var SLOW_LOCK_WARN_MS = 5e3;
function reportLockWait(file, waitedMs) {
  if (waitedMs >= SLOW_LOCK_WARN_MS) {
    console.warn(`[world-local] Waited ${waitedMs}ms for the write lock of ${file}: another process held it.`);
  } else if (waitedMs >= SLOW_LOCK_DEBUG_MS) {
    debugLog(`[world-local] waited ${waitedMs}ms for the write lock`, { file });
  }
}
function retryWhileBusy(fn) {
  const deadline = Date.now() + BUSY_TIMEOUT_MS;
  const pause = new Int32Array(new SharedArrayBuffer(4));
  for (let attempt = 0; ; attempt++) {
    try {
      return fn();
    } catch (error) {
      if (!isBusyError(error) || Date.now() >= deadline)
        throw error;
      Atomics.wait(pause, 0, 0, Math.min(50, 2 ** attempt));
    }
  }
}
function open(file, wait = true) {
  fs2.mkdirSync(path3.dirname(file), { recursive: true });
  const created = !fs2.existsSync(file);
  const raw = openRawDatabase(file);
  const whileBusy = wait ? retryWhileBusy : (fn) => fn();
  try {
    raw.exec(`PRAGMA busy_timeout = ${wait ? BUSY_TIMEOUT_MS : 0}`);
    const vacuumMode = raw.prepare("PRAGMA auto_vacuum").get();
    if (Number(vacuumMode?.auto_vacuum) !== 2) {
      raw.exec("PRAGMA auto_vacuum = INCREMENTAL");
    }
    raw.exec("PRAGMA journal_size_limit = 67108864");
    whileBusy(() => {
      const mode = raw.prepare("PRAGMA journal_mode").get();
      if (String(mode?.journal_mode).toLowerCase() !== "wal") {
        raw.exec("PRAGMA journal_mode = WAL");
      }
    });
    raw.exec("PRAGMA synchronous = NORMAL");
    raw.exec("PRAGMA secure_delete = ON");
    raw.exec("PRAGMA foreign_keys = ON");
    whileBusy(() => migrate(raw));
    if (!wait)
      raw.exec(`PRAGMA busy_timeout = ${BUSY_TIMEOUT_MS}`);
  } catch (error) {
    raw.close();
    throw error;
  }
  if (created)
    noticeLegacyData(path3.dirname(file));
  const connection = {
    file,
    raw,
    identity: fileIdentity(file),
    lastUsed: Date.now(),
    depth: 0
  };
  state.connections.set(file, connection);
  if (connectionMode() === "keep")
    ensureSweeper();
  return connection;
}
function emptyDatabase() {
  if (!state.empty) {
    const raw = openRawDatabase(":memory:");
    migrate(raw);
    state.empty = {
      file: ":memory:",
      raw,
      identity: null,
      lastUsed: Date.now(),
      depth: 0
    };
  }
  return state.empty;
}
function acquire(file, wait = true) {
  const existing = state.connections.get(file);
  if (existing) {
    if (existing.depth > 0) {
      existing.lastUsed = Date.now();
      return existing;
    }
    if (existing.identity !== null && fileIdentity(file) === existing.identity) {
      existing.lastUsed = Date.now();
      return existing;
    }
    closeConnection(existing);
  }
  return open(file, wait);
}
var LOCK_SPIN_ATTEMPTS = 32;
function yieldForLock(attempt) {
  return new Promise((resolve) => {
    if (attempt < LOCK_SPIN_ATTEMPTS)
      setImmediate(resolve);
    else
      setTimeout(resolve, 1 + Math.random());
  });
}
var Database = class {
  file;
  constructor(dataDir) {
    this.file = path3.resolve(dataDir, DATABASE_FILE_NAME);
  }
  connection() {
    return acquire(this.file);
  }
  /** The connection for a read: an empty database while there is no file. */
  readConnection() {
    if (!state.connections.has(this.file) && !fs2.existsSync(this.file)) {
      return emptyDatabase();
    }
    return this.connection();
  }
  prepare(sql) {
    return this.connection().raw.prepare(sql);
  }
  get(sql, ...params) {
    return this.released(() => this.readConnection().raw.prepare(sql).get(...params));
  }
  all(sql, ...params) {
    return this.released(() => this.readConnection().raw.prepare(sql).all(...params));
  }
  run(sql, ...params) {
    return this.released(() => Number(this.prepare(sql).run(...params).changes));
  }
  exec(sql) {
    this.released(() => this.connection().raw.exec(sql));
  }
  /**
   * Runs one top-level operation and, when connections are not kept (see
   * {@link connectionMode}), releases the connection after it.
   */
  released(fn) {
    try {
      return fn();
    } finally {
      this.afterOperation();
    }
  }
  /**
   * Runs `fn` in one write transaction (`BEGIN IMMEDIATE`), committing its
   * writes together or not at all. `fn` must be synchronous: nothing may
   * await inside a transaction. Nested calls run in a savepoint.
   *
   * `fn` may return a {@link CommitThenThrow} to commit what it wrote (a
   * recorded refusal, say) and then throw.
   */
  transact(fn) {
    const connection = this.connection();
    if (connection.depth > 0)
      return this.runInTransaction(connection, fn);
    const waitStarted = Date.now();
    retryWhileBusy(() => connection.raw.exec("BEGIN IMMEDIATE"));
    reportLockWait(this.file, Date.now() - waitStarted);
    return this.runInTransaction(connection, fn);
  }
  /**
   * {@link transact}, but waits for another process's write lock without
   * blocking the thread. `BEGIN IMMEDIATE` waits for the lock synchronously
   * (SQLite's busy handler sleeps), so under contention from other processes
   * on the data directory one write could freeze the event loop for hundreds
   * of milliseconds: no timers, no requests served. Here the lock is tried
   * without waiting (`busy_timeout = 0`), and retried after yielding to the
   * event loop. Once it is held, `fn` runs and commits in the same tick, as
   * in {@link transact}: nothing awaits while the lock is held.
   */
  async transactAsync(fn) {
    const started = Date.now();
    for (let attempt = 0; ; attempt++) {
      let connection;
      try {
        connection = acquire(this.file, false);
      } catch (error) {
        if (!isBusyError(error) || Date.now() - started >= BUSY_TIMEOUT_MS) {
          throw error;
        }
        await yieldForLock(attempt);
        continue;
      }
      if (connection.depth > 0)
        return this.runInTransaction(connection, fn);
      let busy;
      connection.raw.exec("PRAGMA busy_timeout = 0");
      try {
        connection.raw.exec("BEGIN IMMEDIATE");
      } catch (error) {
        if (!isBusyError(error)) {
          connection.raw.exec(`PRAGMA busy_timeout = ${BUSY_TIMEOUT_MS}`);
          this.afterOperation();
          throw error;
        }
        busy = error;
      }
      connection.raw.exec(`PRAGMA busy_timeout = ${BUSY_TIMEOUT_MS}`);
      if (busy === void 0) {
        reportLockWait(this.file, Date.now() - started);
        return this.runInTransaction(connection, fn);
      }
      this.afterOperation();
      if (Date.now() - started >= BUSY_TIMEOUT_MS)
        throw busy;
      await yieldForLock(attempt);
    }
  }
  /**
   * Runs `fn` on `connection`, which holds the write lock (or is inside a
   * transaction already, when `fn` runs in a savepoint), then commits.
   */
  runInTransaction(connection, fn) {
    const nested = connection.depth > 0;
    const savepoint = `sp_${connection.depth}`;
    if (nested)
      connection.raw.exec(`SAVEPOINT ${savepoint}`);
    connection.depth++;
    let result;
    try {
      result = fn();
      if (result instanceof Promise) {
        throw new Error("world-local: a transaction body must be synchronous");
      }
    } catch (error) {
      connection.depth--;
      try {
        connection.raw.exec(nested ? `ROLLBACK TO ${savepoint}; RELEASE ${savepoint}` : "ROLLBACK");
      } catch {
      }
      if (!nested)
        this.afterOperation();
      throw error;
    }
    connection.depth--;
    try {
      connection.raw.exec(nested ? `RELEASE ${savepoint}` : "COMMIT");
    } catch (error) {
      if (!nested) {
        try {
          connection.raw.exec("ROLLBACK");
        } catch {
        }
        closeConnection(connection);
      }
      throw error;
    }
    connection.lastUsed = Date.now();
    if (!nested)
      this.afterOperation();
    if (result instanceof CommitThenThrow) {
      throw result.error;
    }
    return result;
  }
  /**
   * Runs `fn`, a group of reads, against one consistent snapshot of the
   * database (a deferred read transaction), so a write another process
   * commits in between cannot be half seen. `fn` must be synchronous.
   */
  snapshot(fn) {
    const connection = this.readConnection();
    if (connection.depth > 0)
      return fn();
    retryWhileBusy(() => connection.raw.exec("BEGIN"));
    connection.depth++;
    try {
      return fn();
    } finally {
      connection.depth--;
      try {
        connection.raw.exec("COMMIT");
      } catch {
      }
      connection.lastUsed = Date.now();
      this.afterOperation();
    }
  }
  /** Releases the connection after a top-level operation, per {@link connectionMode}. */
  afterOperation() {
    const mode = connectionMode();
    if (mode === "keep")
      return;
    if (mode === "none") {
      this.close();
      return;
    }
    const connection = state.connections.get(this.file);
    if (!connection)
      return;
    if (connection.closeTimer)
      clearTimeout(connection.closeTimer);
    connection.closeTimer = setTimeout(() => {
      connection.closeTimer = void 0;
      if (state.connections.get(this.file) === connection)
        this.close();
    }, BRIEF_IDLE_MS);
    connection.closeTimer.unref?.();
  }
  /**
   * Copies the WAL into the database and truncates it, so pages a write
   * replaced are gone from both files. Best effort: a reader in another
   * process can keep part of the WAL alive until it finishes.
   */
  checkpoint() {
    if (!fs2.existsSync(this.file))
      return;
    try {
      this.released(() => {
        const { raw } = this.connection();
        raw.exec("PRAGMA busy_timeout = 0");
        try {
          raw.exec("PRAGMA wal_checkpoint(TRUNCATE)");
        } finally {
          raw.exec(`PRAGMA busy_timeout = ${BUSY_TIMEOUT_MS}`);
        }
      });
    } catch {
    }
  }
  /**
   * Returns the pages deletes freed to the file system, then checkpoints, so
   * the database and its WAL shrink instead of staying at their high-water
   * mark. For the rare large delete (`clear()`); the write lock is taken
   * without blocking the thread.
   */
  async reclaimFreePages() {
    if (!fs2.existsSync(this.file))
      return;
    await this.transactAsync(() => {
      this.all("PRAGMA incremental_vacuum");
    });
    this.checkpoint();
  }
  /** Closes this process's connection to the file, if one is open. */
  close() {
    const existing = state.connections.get(this.file);
    if (existing && existing.depth === 0)
      closeConnection(existing);
  }
};
var BRIEF_IDLE_MS = 25;
function connectionMode() {
  const raw = process.env.WORKFLOW_LOCAL_SQLITE_KEEP_CONNECTIONS;
  if (raw === "0")
    return "none";
  if (raw === "1")
    return "keep";
  if (raw === "brief")
    return "brief";
  return process.platform === "win32" ? "brief" : "keep";
}
var CommitThenThrow = class {
  error;
  constructor(error) {
    this.error = error;
  }
};
function databaseFor(dataDir) {
  return new Database(dataDir);
}

// node_modules/.bun/@workflow+world-local@5.4.1+fd0131cfa2565288/node_modules/@workflow/world-local/dist/init.js
import { randomBytes } from "node:crypto";
import { access, constants, mkdir, readFile as readFile2, unlink, writeFile } from "node:fs/promises";
import path4 from "node:path";
import { fileURLToPath } from "node:url";
var PACKAGE_NAME = "@workflow/world-local";
var packageInfo = globalSingleton("@workflow/world-local//packageInfo", 1, () => ({ cached: null }));
function getModuleDir() {
  if (typeof import.meta.url === "string" && import.meta.url) {
    return path4.dirname(fileURLToPath(import.meta.url));
  }
  return null;
}
async function getPackageInfo() {
  if (packageInfo.cached) {
    return packageInfo.cached;
  }
  const moduleDir = getModuleDir();
  if (moduleDir) {
    try {
      const content = await readFile2(path4.join(moduleDir, "../package.json"), "utf-8");
      packageInfo.cached = JSON.parse(content);
      return packageInfo.cached;
    } catch {
    }
  }
  packageInfo.cached = {
    name: PACKAGE_NAME,
    version: "bundled"
  };
  return packageInfo.cached;
}
var VERSION_FILENAME = "version.txt";
var DataDirAccessError = class extends Error {
  dataDir;
  code;
  constructor(message, dataDir, code) {
    super(message);
    this.name = "DataDirAccessError";
    this.dataDir = dataDir;
    this.code = code;
  }
};
var DataDirVersionError = class extends Error {
  oldVersion;
  newVersion;
  suggestedVersion;
  constructor(message, oldVersion, newVersion, suggestedVersion) {
    super(message);
    this.name = "DataDirVersionError";
    this.oldVersion = oldVersion;
    this.newVersion = newVersion;
    this.suggestedVersion = suggestedVersion;
  }
};
function parseVersion(versionString) {
  const match = versionString.match(/^(\d+)\.(\d+)\.(\d+)(?:-(.+))?$/);
  if (!match) {
    throw new Error(`Invalid version string: "${versionString}"`);
  }
  return {
    major: parseInt(match[1], 10),
    minor: parseInt(match[2], 10),
    patch: parseInt(match[3], 10),
    prerelease: match[4],
    raw: versionString
  };
}
function formatVersion(version) {
  const base = `${version.major}.${version.minor}.${version.patch}`;
  return version.prerelease ? `${base}-${version.prerelease}` : base;
}
function parseVersionFile(content) {
  const trimmed = content.trim();
  const lastAtIndex = trimmed.lastIndexOf("@");
  if (lastAtIndex <= 0) {
    throw new Error(`Invalid version file content: "${content}"`);
  }
  const packageName = trimmed.substring(0, lastAtIndex);
  const versionString = trimmed.substring(lastAtIndex + 1);
  return {
    packageName,
    version: parseVersion(versionString)
  };
}
function formatVersionFile(packageName, version) {
  return `${packageName}@${formatVersion(version)}`;
}
function upgradeVersion(oldVersion, newVersion) {
  console.warn(`[world-local] Upgrading from version ${formatVersion(oldVersion)} to ${formatVersion(newVersion)}`);
}
async function ensureDataDir(dataDir) {
  const absolutePath = path4.resolve(dataDir);
  try {
    await mkdir(absolutePath, { recursive: true });
  } catch (error) {
    const nodeError = error;
    if (nodeError.code !== "EEXIST") {
      throw new DataDirAccessError(`Failed to create data directory "${absolutePath}": ${nodeError.message}`, absolutePath, nodeError.code);
    }
  }
  try {
    await access(absolutePath, constants.R_OK);
  } catch (error) {
    const nodeError = error;
    throw new DataDirAccessError(`Data directory "${absolutePath}" is not readable: ${nodeError.message}`, absolutePath, nodeError.code);
  }
  const testFile = path4.join(absolutePath, `.workflow-write-test-${process.pid}-${randomBytes(6).toString("hex")}`);
  try {
    await writeFile(testFile, "");
    await unlink(testFile).catch((e) => {
      if (e.code !== "ENOENT")
        throw e;
    });
  } catch (error) {
    const nodeError = error;
    throw new DataDirAccessError(`Data directory "${absolutePath}" is not writable: ${nodeError.message}`, absolutePath, nodeError.code);
  }
  await writeFile(
    /* turbopackIgnore: true */
    path4.join(
      /* turbopackIgnore: true */
      absolutePath,
      ".gitignore"
    ),
    "*\n",
    { flag: "wx" }
  ).catch(() => {
  });
}
async function readVersionFile(dataDir) {
  const versionFilePath = path4.join(path4.resolve(dataDir), VERSION_FILENAME);
  try {
    const content = await readFile2(versionFilePath, "utf-8");
    return parseVersionFile(content);
  } catch (error) {
    const nodeError = error;
    if (nodeError.code === "ENOENT") {
      return null;
    }
    throw error;
  }
}
async function writeVersionFile(dataDir, version) {
  const versionFilePath = path4.join(path4.resolve(dataDir), VERSION_FILENAME);
  const packageInfo2 = await getPackageInfo();
  const content = formatVersionFile(packageInfo2.name, version);
  await writeFile(versionFilePath, content);
}
function getSuggestedDowngradeVersion(oldVersion, suggestedVersion) {
  if (suggestedVersion) {
    return suggestedVersion;
  }
  return formatVersion(oldVersion);
}
async function initDataDir(dataDir) {
  await ensureDataDir(dataDir);
  const legacy = legacyEntriesIn(dataDir);
  if (legacy.length > 0) {
    debugLog(`[world-local] ${path4.resolve(dataDir)} holds run data of an earlier release (${legacy.join(", ")}); it is left in place and not read`);
  }
  const packageInfo2 = await getPackageInfo();
  const currentVersion = parseVersion(packageInfo2.version);
  const existingVersionInfo = await readVersionFile(dataDir);
  if (existingVersionInfo === null) {
    await writeVersionFile(dataDir, currentVersion);
    return;
  }
  const { version: oldVersion } = existingVersionInfo;
  if (formatVersion(oldVersion) === formatVersion(currentVersion)) {
    return;
  }
  try {
    upgradeVersion(oldVersion, currentVersion);
    await writeVersionFile(dataDir, currentVersion);
  } catch (error) {
    const suggestedVersion = error instanceof DataDirVersionError ? error.suggestedVersion : void 0;
    const downgradeTarget = getSuggestedDowngradeVersion(oldVersion, suggestedVersion);
    console.error(`[world-local] Failed to upgrade data directory from version ${formatVersion(oldVersion)} to ${formatVersion(currentVersion)}:`, error instanceof Error ? error.message : error);
    console.error(`[world-local] Data is not compatible with the current version. Please downgrade to ${packageInfo2.name}@${downgradeTarget}`);
    throw error;
  }
}

// node_modules/.bun/@workflow+world-local@5.4.1+fd0131cfa2565288/node_modules/@workflow/world-local/dist/telemetry.js
var otel = globalSingleton("@workflow/world-local//telemetry", 1, () => ({
  apiPromise: null,
  tracerPromise: null
}));
async function getOtelApi() {
  if (!otel.apiPromise) {
    otel.apiPromise = import("./dist-MD27IV33.mjs").catch(() => null);
  }
  return otel.apiPromise;
}
async function getTracer() {
  if (!otel.tracerPromise) {
    otel.tracerPromise = getOtelApi().then((otelApi) => otelApi ? otelApi.trace.getTracer("workflow") : null);
  }
  return otel.tracerPromise;
}
async function trace(spanName, ...args) {
  const [tracer, otel2] = await Promise.all([getTracer(), getOtelApi()]);
  const { fn, opts } = typeof args[0] === "function" ? { fn: args[0], opts: {} } : { fn: args[1], opts: args[0] };
  if (!fn)
    throw new Error("Function to trace must be provided");
  if (!tracer || !otel2) {
    return await fn();
  }
  return tracer.startActiveSpan(spanName, opts, async (span) => {
    try {
      const result = await fn(span);
      span.setStatus({ code: otel2.SpanStatusCode.OK });
      return result;
    } catch (e) {
      span.setStatus({
        code: otel2.SpanStatusCode.ERROR,
        message: e.message
      });
      throw e;
    } finally {
      span.end();
    }
  });
}
async function getSpanKind(field) {
  const otel2 = await getOtelApi();
  if (!otel2)
    return void 0;
  return otel2.SpanKind[field];
}
function SemanticConvention(...names) {
  return (value) => Object.fromEntries(names.map((name) => [name, value]));
}
var PeerService = SemanticConvention("peer.service");
var RpcSystem = SemanticConvention("rpc.system");
var RpcService = SemanticConvention("rpc.service");
var RpcMethod = SemanticConvention("rpc.method");
var WorkflowRunId = SemanticConvention("workflow.run.id");
var StepId = SemanticConvention("step.id");

// node_modules/.bun/@workflow+world-local@5.4.1+fd0131cfa2565288/node_modules/@workflow/world-local/dist/instrumentObject.js
var WORLD_LOCAL_SERVICE = {
  peerService: "world-local",
  rpcSystem: "local",
  rpcService: "world-local"
};
var RUN_ID_ARG_INDEX_BY_METHOD = {
  "world.runs.get": 0,
  "world.runs.experimentalSetAttributes": 0,
  "world.steps.get": 0,
  "world.events.create": 0,
  "world.events.get": 0
};
var RUN_ID_PARAM_METHODS = /* @__PURE__ */ new Set([
  "world.steps.list",
  "world.events.list",
  "world.hooks.list"
]);
function extractEventType(args) {
  if (args.length >= 2 && typeof args[1] === "object" && args[1] !== null) {
    const data = args[1];
    if (typeof data.eventType === "string") {
      return data.eventType;
    }
  }
  return void 0;
}
function getStringArg(args, index) {
  return typeof args[index] === "string" ? args[index] : void 0;
}
function getRunIdFromParams(params) {
  if (typeof params !== "object" || params === null) {
    return void 0;
  }
  const runId = params.runId;
  return typeof runId === "string" ? runId : void 0;
}
function getRunIdFromResult(result) {
  if (typeof result !== "object" || result === null) {
    return void 0;
  }
  const record = result;
  if (typeof record.runId === "string") {
    return record.runId;
  }
  for (const key of ["run", "step", "hook", "wait"]) {
    const entity = record[key];
    if (typeof entity === "object" && entity !== null) {
      const runId = entity.runId;
      if (typeof runId === "string") {
        return runId;
      }
    }
  }
  return void 0;
}
function extractWorkflowAttributes(prefix, methodName, args) {
  const methodKey = `${prefix}.${methodName}`;
  const attributes = {};
  const runIdArgIndex = RUN_ID_ARG_INDEX_BY_METHOD[methodKey];
  const runId = runIdArgIndex === void 0 ? RUN_ID_PARAM_METHODS.has(methodKey) ? getRunIdFromParams(args[0]) : void 0 : getStringArg(args, runIdArgIndex);
  if (runId) {
    Object.assign(attributes, WorkflowRunId(runId));
  }
  if (methodKey === "world.steps.get") {
    const stepId = getStringArg(args, 1);
    if (stepId)
      Object.assign(attributes, StepId(stepId));
  }
  return attributes;
}
function instrumentObject(prefix, o) {
  const handlers = {};
  for (const key of Object.keys(o)) {
    if (typeof o[key] !== "function") {
      handlers[key] = o[key];
    } else {
      const f = o[key];
      const methodName = String(key);
      handlers[key] = async (...args) => {
        let spanName = `${prefix}.${methodName}`;
        if (prefix === "world.events" && methodName === "create") {
          const eventType = extractEventType(args);
          if (eventType) {
            spanName = `${prefix}.${methodName} ${eventType}`;
          }
        }
        return trace(spanName, { kind: await getSpanKind("INTERNAL") }, async (span) => {
          span?.setAttributes({
            ...PeerService(WORLD_LOCAL_SERVICE.peerService),
            ...RpcSystem(WORLD_LOCAL_SERVICE.rpcSystem),
            ...RpcService(WORLD_LOCAL_SERVICE.rpcService),
            ...RpcMethod(spanName),
            ...extractWorkflowAttributes(prefix, methodName, args)
          });
          const result = await f(...args);
          const resultRunId = getRunIdFromResult(result);
          if (resultRunId) {
            span?.setAttributes(WorkflowRunId(resultRunId));
          }
          return result;
        });
      };
    }
  }
  return handlers;
}

// node_modules/.bun/@workflow+world-local@5.4.1+fd0131cfa2565288/node_modules/@workflow/world-local/dist/orphaned-steps.js
var ORPHANED_STEP_ERROR_MESSAGE = "The process running this step exited before it finished.";
var realmBoot = globalSingleton("@workflow/world-local//realmBoot", 1, () => ({ bootedAt: Date.now() }));
async function releaseOrphanedSteps(storage, runId) {
  const running = await listRunningStepIds(storage.steps, runId);
  if (running.size === 0)
    return;
  const run = await storage.runs.get(runId, { resolveData: "none" });
  if (isTerminalWorkflowRunStatus(run.status))
    return;
  for (const [stepId, step] of await readStepOwnership(storage.events, runId)) {
    if (!running.has(stepId) || !isOrphaned(step))
      continue;
    try {
      await storage.events.create(runId, {
        eventType: "step_retrying",
        // The run's own version, so a reader of an older run never meets an
        // event stamped above what it supports.
        specVersion: Math.min(run.specVersion ?? SPEC_VERSION_CURRENT, SPEC_VERSION_MAX_SUPPORTED),
        correlationId: stepId,
        eventData: {
          ...step.stepName !== void 0 && { stepName: step.stepName },
          error: orphanedStepError()
        }
      });
    } catch (err) {
      if (!EntityConflictError.is(err))
        throw err;
    }
  }
}
var RELEASE_CONCURRENCY = 8;
function createReleasePipeline(storage, concurrency = RELEASE_CONCURRENCY) {
  const limit = createLimiter(concurrency);
  const releases = /* @__PURE__ */ new Map();
  const release = async (runId) => {
    try {
      await releaseOrphanedSteps(storage, runId);
    } catch (err) {
      console.warn(`[world-local] Failed to release orphaned steps of run ${runId}: ${err}`);
    }
  };
  return {
    prefetch(runIds) {
      for (const runId of runIds) {
        if (!releases.has(runId)) {
          releases.set(runId, limit(() => release(runId)));
        }
      }
    },
    async settle(runId) {
      const pending = releases.get(runId);
      releases.delete(runId);
      await (pending ?? release(runId));
    }
  };
}
function createLimiter(max) {
  let active = 0;
  const waiting = [];
  return async (task) => {
    if (active < max) {
      active++;
    } else {
      await new Promise((resolve) => waiting.push(resolve));
    }
    try {
      return await task();
    } finally {
      const next = waiting.shift();
      if (next)
        next();
      else
        active--;
    }
  };
}
function isOrphaned(step) {
  return step.owner !== void 0 && !step.retried && !step.finished && step.startedAt !== void 0 && step.startedAt < realmBoot.bootedAt;
}
async function listRunningStepIds(steps, runId) {
  const running = /* @__PURE__ */ new Set();
  let cursor;
  do {
    const page = await steps.list({
      runId,
      resolveData: "none",
      pagination: { cursor, limit: 1e3 }
    });
    for (const step of page.data) {
      if (step.status === "running")
        running.add(step.stepId);
    }
    cursor = page.hasMore ? page.cursor ?? void 0 : void 0;
  } while (cursor);
  return running;
}
async function readStepOwnership(events, runId) {
  const steps = /* @__PURE__ */ new Map();
  let cursor;
  do {
    const page = await events.list({
      runId,
      resolveData: "none",
      pagination: { sortOrder: "asc", cursor }
    });
    for (const event of page.data) {
      if (event.correlationId && isStepEventType(event.eventType)) {
        let step = steps.get(event.correlationId);
        if (!step) {
          step = { retried: false, finished: false };
          steps.set(event.correlationId, step);
        }
        applyStepEvent(step, event);
      }
    }
    cursor = page.hasMore ? page.cursor ?? void 0 : void 0;
  } while (cursor);
  return steps;
}
function applyStepEvent(step, event) {
  const data = "eventData" in event ? event.eventData : void 0;
  if (typeof data?.stepName === "string")
    step.stepName ??= data.stepName;
  switch (event.eventType) {
    case "step_started":
      step.owner = typeof data?.ownerMessageId === "string" ? data.ownerMessageId : void 0;
      step.startedAt = new Date(event.createdAt).getTime();
      break;
    case "step_retrying":
      step.retried = true;
      break;
    case "step_completed":
    case "step_failed":
      step.finished = true;
      break;
  }
}
function orphanedStepError() {
  const devalue = JSON.stringify([
    ["Error", 1],
    { name: 2, message: 3 },
    "Error",
    ORPHANED_STEP_ERROR_MESSAGE
  ]);
  return new TextEncoder().encode(`devl${devalue}`);
}

// node_modules/.bun/@workflow+world-local@5.4.1+fd0131cfa2565288/node_modules/@workflow/world-local/dist/queue.js
import { setTimeout as setTimeout2 } from "node:timers/promises";
var import_async_sema = __toESM(require_lib(), 1);
var import_undici = __toESM(require_undici(), 1);
var TypedJsonTransport = class {
  contentType = "application/json";
  serialize(value) {
    return Buffer.from(JSON.stringify(value, jsonReplacer));
  }
  async deserialize(stream) {
    const chunks = [];
    const reader = stream.getReader();
    while (true) {
      const { done, value } = await reader.read();
      if (done)
        break;
      if (value)
        chunks.push(value);
    }
    const text = Buffer.concat(chunks).toString();
    return JSON.parse(text, jsonReviver);
  }
};
var LOCAL_QUEUE_MAX_VISIBILITY = parseInt(process.env.WORKFLOW_LOCAL_QUEUE_MAX_VISIBILITY ?? "0", 10) || Infinity;
var MAX_SAFE_TIMEOUT_MS = 2147483647;
var CLOSE_FIRST_ATTEMPT_WAIT_MS = 1e3;
var CLOSE_RUN_MESSAGE_WAIT_MS = 1e4;
var CLOSE_POLL_MS = 50;
var MAX_LOCAL_SAFETY_LIMIT = 256;
var MAX_QUEUE_AUTH_REFUSALS = 5;
var MAX_UNCOUNTED_KEY_ROTATIONS = 16;
var LINEAR_RETRY_DELIVERIES = 32;
var LINEAR_RETRY_DELAY_MS = 5e3;
var MAX_RETRY_DELAY_MS = 6e4;
function localRetryDelayMs(failedDeliveries) {
  if (failedDeliveries <= LINEAR_RETRY_DELIVERIES)
    return LINEAR_RETRY_DELAY_MS;
  return Math.min(MAX_RETRY_DELAY_MS, LINEAR_RETRY_DELAY_MS * 2 ** (failedDeliveries - LINEAR_RETRY_DELIVERIES));
}
var DEFAULT_CONCURRENCY_LIMIT = 1e3;
var WORKFLOW_LOCAL_QUEUE_CONCURRENCY = parseInt(process.env.WORKFLOW_LOCAL_QUEUE_CONCURRENCY ?? "0", 10) || DEFAULT_CONCURRENCY_LIMIT;
var DEFAULT_HEADERS_TIMEOUT_MS = 0;
var DEFAULT_BODY_TIMEOUT_MS = 0;
function envTimeoutMs(name, fallback) {
  const raw = process.env[name];
  if (raw === void 0 || raw === "")
    return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}
function getQueueAgentOptions() {
  return {
    bodyTimeout: envTimeoutMs("WORKFLOW_LOCAL_BODY_TIMEOUT_MS", DEFAULT_BODY_TIMEOUT_MS),
    connections: 1e3,
    headersTimeout: envTimeoutMs("WORKFLOW_LOCAL_HEADERS_TIMEOUT_MS", DEFAULT_HEADERS_TIMEOUT_MS),
    keepAliveTimeout: 3e4
  };
}
var QUEUE_AUTH_REFUSAL_HINT = "A queue delivery is accepted only with the app's key, from the file queue-auth-key in the app's data directory. Run the sender on the same data directory as the app (WORKFLOW_LOCAL_DATA_DIR) and on the same release. On a trusted network, set WORKFLOW_QUEUE_AUTH=off on the app to accept other senders (refused while dynamic workflows are enabled).";
var DETACHED_ARRAYBUFFER_ERROR = "Cannot perform ArrayBuffer.prototype.slice on a detached ArrayBuffer";
var PROXY_HANDLER_DOCS_URL = "https://workflow-sdk.dev/docs/getting-started/next#configure-proxy-handler";
function isDetachedArrayBufferQueueError(error) {
  let current = error;
  const visited = /* @__PURE__ */ new Set();
  while (current && typeof current === "object" && !visited.has(current)) {
    visited.add(current);
    if ("message" in current && typeof current.message === "string" && current.message.includes(DETACHED_ARRAYBUFFER_ERROR)) {
      return true;
    }
    current = "cause" in current ? current.cause : void 0;
  }
  return false;
}
function createRunGate() {
  const tails = /* @__PURE__ */ new Map();
  return {
    async acquire(runId) {
      const previous = tails.get(runId) ?? Promise.resolve();
      let release;
      const held = new Promise((resolve) => {
        release = resolve;
      });
      const tail = previous.then(() => held);
      tails.set(runId, tail);
      await previous;
      let released = false;
      return () => {
        if (released)
          return;
        released = true;
        release();
        if (tails.get(runId) === tail)
          tails.delete(runId);
      };
    },
    /** Runs with a delivery in flight or waiting. For tests. */
    size() {
      return tails.size;
    }
  };
}
var MAX_LOCAL_COALESCED_RERUNS = 32;
var INVOCATION_STARTED_AT_HEADER = "x-workflow-local-invocation-started-at";
function createOrchestratorGate() {
  const runs = /* @__PURE__ */ new Map();
  const lease = (key) => {
    let released = false;
    return {
      release() {
        if (released)
          return;
        released = true;
        const waiters = runs.get(key);
        const next = waiters?.shift();
        if (!next) {
          runs.delete(key);
          return;
        }
        next.grant(lease(key));
      },
      takeWaiting() {
        const waiters = runs.get(key);
        if (released || !waiters)
          return { count: 0 };
        let count = 0;
        let resume;
        const kept = [];
        for (const waiter of waiters) {
          if (!waiter.coalescible) {
            kept.push(waiter);
            continue;
          }
          count++;
          resume ??= waiter.resume;
          waiter.grant(void 0);
        }
        runs.set(key, kept);
        return { count, ...resume && { resume } };
      }
    };
  };
  return {
    acquire(key, options = {}) {
      const waiters = runs.get(key);
      if (!waiters) {
        runs.set(key, []);
        return Promise.resolve(lease(key));
      }
      return new Promise((grant) => {
        const waiter = {
          coalescible: options.coalescible === true,
          ...options.resume && { resume: options.resume },
          grant
        };
        waiters.push(waiter);
      });
    },
    /** Runs whose gate is held. For tests. */
    size() {
      return runs.size;
    }
  };
}
function isAcknowledgement(text) {
  try {
    const parsed = JSON.parse(text);
    return parsed !== null && typeof parsed === "object" && !("timeoutSeconds" in parsed) && !("result" in parsed);
  } catch {
    return false;
  }
}
function isHandoff(text) {
  try {
    return Number(JSON.parse(text).timeoutSeconds) === 0;
  } catch {
    return false;
  }
}
function isCoalescible(message) {
  return !("runInput" in message || "hookInput" in message || Array.isArray(message.completeWaits) && message.completeWaits.length > 0 || message.recovery === true || message.invoke);
}
function resumeOf(message) {
  if (message.hookResumeTiming === void 0)
    return void 0;
  return {
    hookResumeTiming: message.hookResumeTiming,
    ...message.traceCarrier !== void 0 && {
      traceCarrier: message.traceCarrier
    }
  };
}
var inMemoryQueueAuthKey = {
  current: async () => getQueueAuthKey(),
  reload: async () => getQueueAuthKey(),
  restore: async () => {
  },
  written: async () => {
  }
};
function createQueue(config2, options = {}) {
  const queueAuthKey = options.queueAuthKey ?? inMemoryQueueAuthKey;
  const stampFromRun = async (message) => {
    if (!options.runSpecVersion)
      return message;
    if (messageRunSpecVersion(message) !== void 0)
      return message;
    const runId = orchestratorRunIdOf(message);
    if (runId === void 0)
      return message;
    const specVersion = await options.runSpecVersion(runId);
    return specVersion !== void 0 && specVersion >= SPEC_VERSION_SINGLE_ORCHESTRATOR ? { ...message, runSpecVersion: specVersion } : message;
  };
  const agentOptions = getQueueAgentOptions();
  const nodeHttpAgents = isNodeHttpEnabled() ? createNodeHttpAgents({
    maxSockets: agentOptions.connections,
    keepAliveMs: agentOptions.keepAliveTimeout
  }) : void 0;
  const httpAgent = nodeHttpAgents ? void 0 : new import_undici.Agent(agentOptions);
  const transport = new TypedJsonTransport();
  const generateId = monotonicFactory();
  const semaphore = new import_async_sema.Sema(WORKFLOW_LOCAL_QUEUE_CONCURRENCY);
  const runGate = createOrchestratorGate();
  const handlerRunGate = createRunGate();
  const logAuthRefusal = createLogLimiter();
  const closeController = new AbortController();
  const closeSignal = closeController.signal;
  const firstAttempts = /* @__PURE__ */ new Set();
  let closing;
  const runSeq = (runId) => {
    if (!config2.dataDir)
      return void 0;
    try {
      return databaseFor(config2.dataDir).get("SELECT seq FROM runs WHERE run_id = ?", runId)?.seq;
    } catch {
      return void 0;
    }
  };
  const inflightMessages = /* @__PURE__ */ new Map();
  const directHandlers = /* @__PURE__ */ new Map();
  const routes = /* @__PURE__ */ new Map();
  const deliveryUrl = (baseUrl, prefix) => {
    const route = routes.get(prefix);
    return route ? createAppRouteUrl(baseUrl, route) : createWorkflowUrl(baseUrl, { type: "flow" });
  };
  const rerunBody = (message, resume) => {
    const { hookResumeTiming: _consumed, ...rest } = message;
    return transport.serialize(resume ? {
      ...rest,
      hookResumeTiming: resume.hookResumeTiming,
      ...resume.traceCarrier !== void 0 && {
        traceCarrier: resume.traceCarrier
      }
    } : rest);
  };
  const queue = async (queueName, sentMessage, opts) => {
    const cleanup = [];
    const message = await stampFromRun(sentMessage);
    if (opts?.idempotencyKey) {
      const existing = inflightMessages.get(opts.idempotencyKey);
      if (existing) {
        return { messageId: existing };
      }
    }
    const body = transport.serialize(message);
    const { prefix } = parseQueueName(queueName);
    const callerHeaders = Object.fromEntries(Object.entries(opts?.headers ?? {}).filter(([name]) => {
      const lower = name.toLowerCase();
      return lower !== QUEUE_AUTH_HEADER && lower !== INVOCATION_STARTED_AT_HEADER;
    }));
    const messageId = MessageId.parse(`msg_${generateId()}`);
    const createdAt = (/* @__PURE__ */ new Date()).toISOString();
    const msg = message;
    const runId = msg.runId ?? void 0;
    const stepId = msg.stepId ?? void 0;
    const orchestratorRunKey = (() => {
      const id = singleOrchestratorRunIdOf(message);
      return id === void 0 ? void 0 : `${prefix}${id}`;
    })();
    const handsOff = isSingleOrchestratorMessage(message);
    const fields = message;
    const coalescible = orchestratorRunKey !== void 0 && isCoalescible(fields);
    const rerunsCoalesced = orchestratorRunKey !== void 0 && fields.invoke !== true;
    if (opts?.idempotencyKey) {
      const key = opts.idempotencyKey;
      inflightMessages.set(key, messageId);
      cleanup.push(() => {
        inflightMessages.delete(key);
      });
    }
    let firstAttemptDone = () => {
    };
    if (!(opts?.delaySeconds && opts.delaySeconds > 0)) {
      let resolve = () => {
      };
      const attempt = {
        done: new Promise((done) => {
          resolve = done;
        }),
        runId,
        seqAtSend: runId === void 0 ? void 0 : runSeq(runId)
      };
      firstAttempts.add(attempt);
      firstAttemptDone = () => {
        firstAttempts.delete(attempt);
        resolve();
      };
    }
    (async () => {
      if (opts?.delaySeconds && opts.delaySeconds > 0) {
        const delayMs = Math.min(opts.delaySeconds * 1e3, MAX_SAFE_TIMEOUT_MS);
        await setTimeout2(delayMs, void 0, { signal: closeSignal });
      }
      const acquireDelivery = async () => {
        let lease2;
        if (orchestratorRunKey) {
          lease2 = await runGate.acquire(orchestratorRunKey, {
            coalescible,
            resume: resumeOf(fields)
          });
          if (!lease2)
            return "coalesced";
        }
        if (!semaphore.tryAcquire()) {
          debugLog(`[world-local]: concurrency limit (${WORKFLOW_LOCAL_QUEUE_CONCURRENCY}) reached, waiting for queue to free up`);
          await semaphore.acquire();
        }
        return {
          release: () => {
            semaphore.release();
            lease2?.release();
          },
          ...lease2 && { lease: lease2 }
        };
      };
      const MAX_LOCAL_HANDOFFS = 1e4;
      let delivery = 0;
      let handoffs = 0;
      let failedDeliveries = 0;
      let authRefusals = 0;
      let keyRotations = 0;
      let reruns = 0;
      let rerunsThisHold = 0;
      let deliveryBody = body;
      let holdStartedAt = 0;
      let releaseDelivery;
      let lease;
      const endDelivery = () => {
        releaseDelivery?.();
        releaseDelivery = void 0;
        lease = void 0;
      };
      try {
        for (let loop = 0; loop - handoffs - reruns < MAX_LOCAL_SAFETY_LIMIT; loop++) {
          if (!releaseDelivery) {
            const acquired = await acquireDelivery();
            if (acquired === "coalesced")
              return;
            releaseDelivery = acquired.release;
            lease = acquired.lease;
            rerunsThisHold = 0;
            holdStartedAt = Date.now();
          }
          if (closeSignal.aborted)
            return;
          const sentKey = await queueAuthKey.current();
          const headers = {
            ...callerHeaders,
            "content-type": "application/json",
            ...sentKey !== void 0 && { [QUEUE_AUTH_HEADER]: sentKey },
            "x-vqs-queue-name": queueName,
            "x-vqs-message-id": messageId,
            "x-vqs-message-attempt": String(delivery + 1 - handoffs - reruns),
            "x-vqs-message-delivery-count": String(delivery + 1),
            "x-vqs-message-created-at": createdAt,
            ...orchestratorRunKey && {
              [INVOCATION_STARTED_AT_HEADER]: String(holdStartedAt)
            }
          };
          const directHandler = directHandlers.get(prefix);
          let response;
          let text;
          try {
            if (directHandler) {
              const req = new Request(deliveryUrl(resolveDirectBaseUrl(config2), prefix), { method: "POST", headers, body: deliveryBody });
              response = await directHandler(req);
            } else {
              const baseUrl = await resolveBaseUrl(config2);
              const url = deliveryUrl(baseUrl, prefix);
              response = nodeHttpAgents ? await nodeHttpFetch(url, {
                method: "POST",
                headers: new Headers(headers),
                body: deliveryBody,
                agents: nodeHttpAgents,
                signal: closeSignal,
                headersTimeoutMs: agentOptions.headersTimeout,
                bodyTimeoutMs: agentOptions.bodyTimeout
              }) : (
                // eslint-disable-next-line @typescript-eslint/no-explicit-any -- undici v7 dispatcher types don't match @types/node's RequestInit
                await fetch(url, {
                  method: "POST",
                  duplex: "half",
                  dispatcher: httpAgent,
                  headers,
                  body: deliveryBody,
                  signal: closeSignal
                })
              );
            }
            firstAttemptDone();
            delivery++;
            text = await response.text();
          } catch (err) {
            firstAttemptDone();
            endDelivery();
            const name = err?.name;
            if (closeSignal.aborted || name === "AbortError" || name === "ResponseAborted") {
              return;
            }
            if (isDetachedArrayBufferQueueError(err))
              throw err;
            console.error(`[world-local] Queue delivery failed at the transport (loop ${loop + 1}), retrying`, {
              queueName,
              messageId,
              ...runId && { runId },
              ...stepId && { stepId },
              error: String(err)
            });
            await setTimeout2(5e3, void 0, { signal: closeSignal });
            continue;
          }
          if (response.ok && lease && rerunsCoalesced && rerunsThisHold < MAX_LOCAL_COALESCED_RERUNS && isAcknowledgement(text)) {
            const taken = lease.takeWaiting();
            if (taken.count > 0) {
              reruns++;
              rerunsThisHold++;
              deliveryBody = rerunBody(message, taken.resume);
              continue;
            }
          }
          if (response.ok && handsOff && handoffs < MAX_LOCAL_HANDOFFS && isHandoff(text)) {
            handoffs++;
            if (lease) {
              holdStartedAt = Date.now();
              rerunsThisHold = 0;
              if (rerunsCoalesced) {
                const taken = lease.takeWaiting();
                if (taken.resume) {
                  deliveryBody = rerunBody(message, taken.resume);
                }
              }
            } else {
              endDelivery();
            }
            continue;
          }
          endDelivery();
          if (response.ok) {
            try {
              const timeoutSeconds = Number(JSON.parse(text).timeoutSeconds);
              if (Number.isFinite(timeoutSeconds) && timeoutSeconds >= 0) {
                if (timeoutSeconds > 0) {
                  const timeoutMs = Math.min(timeoutSeconds * 1e3, MAX_SAFE_TIMEOUT_MS);
                  await setTimeout2(timeoutMs, void 0, {
                    signal: closeSignal
                  });
                } else if (handsOff && handoffs < MAX_LOCAL_HANDOFFS) {
                  handoffs++;
                }
                continue;
              }
            } catch {
            }
            return;
          }
          if (isQueueAuthRefusal(response)) {
            delivery--;
            const reloadedKey = await queueAuthKey.reload();
            if (reloadedKey !== void 0 && reloadedKey !== sentKey && keyRotations < MAX_UNCOUNTED_KEY_ROTATIONS) {
              keyRotations++;
              debugLog("[world-local]: delivery refused as unauthenticated; the queue auth key changed, retrying with it");
              continue;
            }
            authRefusals++;
            if (authRefusals < MAX_QUEUE_AUTH_REFUSALS) {
              debugLog(`[world-local]: delivery refused as unauthenticated (${authRefusals}/${MAX_QUEUE_AUTH_REFUSALS}), retrying`);
              await setTimeout2(localRetryDelayMs(authRefusals), void 0, {
                signal: closeSignal
              });
              continue;
            }
            logAuthRefusal((refusedSinceLastLog) => {
              console.error(`[world-local] Queue delivery refused by the app as unauthenticated ${MAX_QUEUE_AUTH_REFUSALS} times; giving up the message`, {
                queueName,
                messageId,
                ...runId && { runId },
                ...stepId && { stepId },
                refusedSinceLastLog,
                hint: QUEUE_AUTH_REFUSAL_HINT
              });
            });
            return;
          }
          console.error(`[world-local] Queue message failed (attempt ${delivery}, HTTP ${response.status})`, {
            queueName,
            messageId,
            ...runId && { runId },
            ...stepId && { stepId },
            handlerError: text,
            ...response.status === 401 && {
              hint: "A 401 without the Workflow runtime\u2019s refusal marker, so not a queue auth refusal (perhaps a proxy or auth layer in front of the app). Retrying."
            },
            ...!directHandler && !routes.has(prefix) && (response.status === 400 || response.status === 404) && {
              hint: `No route or handler is registered for queue prefix "${prefix}", so its messages go to the Workflow SDK's flow route (${WORKFLOW_FLOW_ROUTE}). A queue consumer of its own registers one with world.registerRoute(prefix, path) or world.registerHandler(prefix, handler).`
            }
          });
          failedDeliveries++;
          await setTimeout2(localRetryDelayMs(failedDeliveries), void 0, {
            signal: closeSignal
          });
        }
        console.error(`[world-local] Queue message exhausted safety limit (${MAX_LOCAL_SAFETY_LIMIT} attempts)`, {
          queueName,
          messageId,
          ...runId && { runId },
          ...stepId && { stepId }
        });
      } finally {
        firstAttemptDone();
        endDelivery();
      }
    })().catch((err) => {
      const isAbortError = err?.name === "AbortError" || err?.name === "ResponseAborted";
      if (!isAbortError) {
        if (isDetachedArrayBufferQueueError(err)) {
          console.error(`[local world] Queue operation failed: detected "${DETACHED_ARRAYBUFFER_ERROR}". This usually means a Next.js proxy/middleware consumed Workflow's internal request before the executor could read it. Exclude \`/.well-known/workflow/*\` from your matcher. See ${PROXY_HANDLER_DOCS_URL}`, {
            queueName,
            messageId,
            ...runId && { runId },
            ...stepId && { stepId },
            originalError: err
          });
        } else {
          console.error("[local world] Queue operation failed:", err);
        }
      }
    }).finally(() => {
      for (const fn of cleanup) {
        fn();
      }
    });
    return { messageId };
  };
  const HeaderParser = external_exports.object({
    "x-vqs-queue-name": ValidQueueName,
    "x-vqs-message-id": MessageId,
    "x-vqs-message-attempt": external_exports.coerce.number(),
    // Sent by world-postgres, whose `attempt` restarts on a reschedule.
    "x-vqs-message-delivery-count": external_exports.coerce.number().int().positive().optional(),
    // Absent on a delivery from a sender that predates it.
    "x-vqs-message-created-at": external_exports.iso.datetime().optional(),
    // See `INVOCATION_STARTED_AT_HEADER`; absent from an older sender.
    [INVOCATION_STARTED_AT_HEADER]: external_exports.coerce.number().int().positive().optional()
  });
  const createQueueHandler = (prefix, handler) => {
    return async (req) => {
      const headers = HeaderParser.safeParse(Object.fromEntries(req.headers));
      if (!headers.success || !req.body) {
        return Response.json({
          error: !req.body ? "Missing request body" : "Missing required headers"
        }, { status: 400 });
      }
      const queueName = headers.data["x-vqs-queue-name"];
      const messageId = headers.data["x-vqs-message-id"];
      const attempt = headers.data["x-vqs-message-attempt"];
      const deliveryCountHeader = headers.data["x-vqs-message-delivery-count"];
      const createdAtHeader = headers.data["x-vqs-message-created-at"];
      if (!queueName.startsWith(prefix)) {
        return Response.json({
          error: "Unhandled queue",
          detail: `This route handles queue prefix "${prefix}", not "${queueName}".`
        }, { status: 400 });
      }
      const body = await stampFromRun(await new TypedJsonTransport().deserialize(req.body));
      const invocationStartedAt = headers.data[INVOCATION_STARTED_AT_HEADER];
      const orchestratorRunId = singleOrchestratorRunIdOf(body);
      const releaseRun = orchestratorRunId === void 0 ? void 0 : await handlerRunGate.acquire(`${prefix}${orchestratorRunId}`);
      try {
        const result = await handler(body, {
          attempt,
          // Counts every delivery of this message that reached a handler,
          // starting at 1, including `{ timeoutSeconds }` redeliveries.
          deliveryCount: deliveryCountHeader ?? attempt,
          ...createdAtHeader ? { createdAt: new Date(createdAtHeader) } : {},
          ...invocationStartedAt !== void 0 && { invocationStartedAt },
          queueName,
          messageId
        });
        if (typeof body === "object" && body !== null && "invoke" in body && body.invoke === true) {
          return Response.json({ result });
        }
        let timeoutSeconds = null;
        if (typeof result === "object" && result !== null && "timeoutSeconds" in result && typeof result.timeoutSeconds === "number") {
          timeoutSeconds = Math.min(result.timeoutSeconds, LOCAL_QUEUE_MAX_VISIBILITY);
        }
        if (timeoutSeconds != null) {
          return Response.json({ timeoutSeconds });
        }
        return Response.json({ ok: true });
      } catch (error) {
        return Response.json(String(error), { status: 500 });
      } finally {
        releaseRun?.();
      }
    };
  };
  const getDeploymentId = async () => {
    const packageInfo2 = await getPackageInfo();
    return `dpl_local@${packageInfo2.version}`;
  };
  return {
    // Every delivery carries the app's key from the data directory (see the
    // send loop), and the runtime refuses one that does not.
    queueAuthMode: "loopback",
    queue,
    createQueueHandler,
    getDeploymentId,
    registerHandler(prefix, handler) {
      directHandlers.set(prefix, handler);
    },
    registerRoute(prefix, path6) {
      routes.set(QueuePrefix.parse(prefix), parseQueueRoute(path6));
    },
    close() {
      closing ??= (async () => {
        const started = Date.now();
        const unreached = () => [...firstAttempts].filter((attempt) => {
          const elapsed = Date.now() - started;
          if (attempt.seqAtSend === void 0 || attempt.runId === void 0) {
            return elapsed < CLOSE_FIRST_ATTEMPT_WAIT_MS;
          }
          if (elapsed >= CLOSE_RUN_MESSAGE_WAIT_MS)
            return false;
          const seq = runSeq(attempt.runId);
          return seq === void 0 || seq <= attempt.seqAtSend;
        });
        for (let open2 = unreached(); open2.length > 0; open2 = unreached()) {
          let timer;
          await Promise.race([
            Promise.allSettled(open2.map((attempt) => attempt.done)),
            new Promise((resolve) => {
              timer = globalThis.setTimeout(resolve, CLOSE_POLL_MS);
              timer.unref?.();
            })
          ]);
          globalThis.clearTimeout(timer);
        }
        closeController.abort();
        if (nodeHttpAgents)
          destroyNodeHttpAgents(nodeHttpAgents);
        await httpAgent?.close();
      })();
      return closing;
    }
  };
}

// node_modules/.bun/@workflow+world-local@5.4.1+fd0131cfa2565288/node_modules/@workflow/world-local/dist/queue-auth-key.js
import { randomBytes as randomBytes2 } from "node:crypto";
import { chmod, readFile as readFile3, rename, rm, writeFile as writeFile2 } from "node:fs/promises";
import path5 from "node:path";
var QUEUE_AUTH_KEY_FILE = "queue-auth-key";
var RELOAD_INTERVAL_MS = 250;
var keyFiles = () => globalSingleton("@workflow/world-local//queueAuthKeyFiles", 1, () => ({
  byDir: /* @__PURE__ */ new Map()
}));
function stateFor(dir) {
  const { byDir } = keyFiles();
  let state2 = byDir.get(dir);
  if (!state2) {
    state2 = {
      key: void 0,
      regenerated: void 0,
      writer: false,
      reloading: void 0,
      lastReloadAt: Number.NEGATIVE_INFINITY,
      loggedWriteFailure: false
    };
    byDir.set(dir, state2);
  }
  return state2;
}
async function readQueueAuthKeyFile(dir) {
  try {
    const value = (await readFile3(path5.join(dir, QUEUE_AUTH_KEY_FILE), "utf8")).trim();
    return isWellFormedQueueAuthKey(value) ? value : void 0;
  } catch {
    return void 0;
  }
}
async function writeQueueAuthKeyFile(dir, key) {
  await ensureDataDir(dir);
  const tmp = path5.join(dir, `.${QUEUE_AUTH_KEY_FILE}.${process.pid}.${randomBytes2(6).toString("hex")}.tmp`);
  try {
    await writeFile2(tmp, `${key}
`, { mode: 384, flag: "wx" });
    await chmod(tmp, 384);
    await rename(tmp, path5.join(dir, QUEUE_AUTH_KEY_FILE));
  } catch (error) {
    await rm(tmp, { force: true }).catch(() => {
    });
    throw error;
  }
}
function logWriteFailure(state2, dir, error) {
  if (state2.loggedWriteFailure)
    return;
  state2.loggedWriteFailure = true;
  console.error(`[world-local] Could not write the queue auth key to ${path5.join(dir, QUEUE_AUTH_KEY_FILE)}; this app's own deliveries still authenticate, but the CLI, the web UI and other processes of the app cannot until it can be written.`, { error: String(error) });
}
function createQueueAuthKey(dataDir, mode) {
  const dir = path5.resolve(dataDir);
  const state2 = stateFor(dir);
  const reload = () => {
    if (state2.reloading)
      return state2.reloading;
    const promise = (async () => {
      if (state2.regenerated)
        await state2.regenerated;
      const fromFile = await readQueueAuthKeyFile(dir);
      if (fromFile) {
        state2.key = fromFile;
      } else if (state2.writer && state2.key) {
        await writeQueueAuthKeyFile(dir, state2.key).catch((error) => logWriteFailure(state2, dir, error));
      }
      return state2.key;
    })().finally(() => {
      state2.reloading = void 0;
    });
    state2.reloading = promise;
    return promise;
  };
  if (mode === "regenerate" && !state2.regenerated) {
    state2.writer = true;
    state2.key = generateQueueAuthKey();
    const key = state2.key;
    state2.regenerated = writeQueueAuthKeyFile(dir, key).catch((error) => logWriteFailure(state2, dir, error));
    setQueueAuthKeySource(dir, {
      current: () => state2.key,
      reload: async () => {
        const now = Date.now();
        if (!state2.reloading && now - state2.lastReloadAt < RELOAD_INTERVAL_MS) {
          return state2.key;
        }
        state2.lastReloadAt = now;
        return reload();
      }
    });
  }
  return {
    async current() {
      if (state2.regenerated)
        await state2.regenerated;
      if (state2.key === void 0 && !state2.writer)
        return reload();
      return state2.key;
    },
    reload,
    async restore() {
      if (!state2.writer || !state2.key)
        return;
      await writeQueueAuthKeyFile(dir, state2.key).catch((error) => logWriteFailure(state2, dir, error));
    },
    async written() {
      if (state2.regenerated)
        await state2.regenerated;
    }
  };
}

// node_modules/.bun/@workflow+world-local@5.4.1+fd0131cfa2565288/node_modules/@workflow/world-local/dist/recovery-wake.js
function backstopWakeDelaySeconds(resumeAt, now) {
  const delayMs = Math.max(0, resumeAt - now);
  if (delayMs > MAX_SAFE_TIMEOUT_MS)
    return void 0;
  return Math.ceil(delayMs / 1e3);
}

// node_modules/.bun/@workflow+world-local@5.4.1+fd0131cfa2565288/node_modules/@workflow/world-local/dist/ids.js
function truncateForError(value) {
  const s = typeof value === "string" ? value : String(value);
  const MAX = 48;
  return s.length > MAX ? `${s.slice(0, MAX)}\u2026` : s;
}
var UnsafeEntityIdError = class extends WorkflowWorldError {
  constructor(kind, value) {
    super(`Unsafe ${kind} "${truncateForError(value)}": must not be empty, contain ".", "/", "\\", or null bytes`);
    this.name = "UnsafeEntityIdError";
  }
  static is(value) {
    return value instanceof Error && value.name === "UnsafeEntityIdError";
  }
};
function assertSafeEntityId(kind, value) {
  if (value.length === 0 || value.includes(".") || value.includes("/") || value.includes("\\") || value.includes("\0")) {
    throw new UnsafeEntityIdError(kind, value);
  }
}

// node_modules/.bun/@workflow+world-local@5.4.1+fd0131cfa2565288/node_modules/@workflow/world-local/dist/storage/run-retention.js
function purgesUserDataOnFinish(attributes) {
  const retention = readRunRetention(attributes);
  if (retention.unsupported) {
    console.warn(`[world-local] Ignoring unrecognized ${RETENTION_ATTRIBUTE} value ${JSON.stringify(retention.raw)}; keeping the run's data.`);
  }
  return retention.mode === "none";
}
function purgeRunData(db, runId) {
  for (const row of db.all("SELECT step_id, doc FROM steps WHERE run_id = ?", runId)) {
    const step = decode(row.doc);
    step.input = void 0;
    step.output = void 0;
    step.error = void 0;
    db.run("UPDATE steps SET doc = ? WHERE run_id = ? AND step_id = ?", encode(step), runId, row.step_id);
  }
  for (const row of db.all("SELECT seq, doc FROM events WHERE run_id = ?", runId)) {
    const event = decode(row.doc);
    const eventData = event.eventData;
    if (!eventData || typeof eventData !== "object")
      continue;
    for (const field of getEventDataRefFields(String(event.eventType))) {
      delete eventData[field];
    }
    if (event.eventType === "run_created" || event.eventType === "run_started") {
      delete eventData.dynamicWorkflowCode;
      delete eventData.dynamicWorkflowCodeRef;
      const startHook = eventData.startHook;
      if (startHook && typeof startHook === "object")
        delete startHook.metadata;
    }
    db.run("UPDATE events SET doc = ? WHERE run_id = ? AND seq = ?", encode(event), runId, row.seq);
  }
  for (const row of db.all("SELECT hook_id, doc FROM hooks WHERE run_id = ?", runId)) {
    const hook = decode(row.doc);
    hook.metadata = void 0;
    db.run("UPDATE hooks SET doc = ? WHERE hook_id = ?", encode(hook), row.hook_id);
  }
  purgeRunStreams(db, runId);
}
function purgeRunStreams(db, runId) {
  const names = db.all("SELECT DISTINCT name, tag FROM stream_chunks WHERE run_id = ?", runId);
  db.run("DELETE FROM stream_chunks WHERE run_id = ?", runId);
  for (const { name, tag } of names) {
    db.run("INSERT INTO stream_chunks (name, idx, run_id, tag, data, eof) VALUES (?, 0, ?, ?, NULL, 1)", name, runId, tag);
  }
}

// node_modules/.bun/@workflow+world-local@5.4.1+fd0131cfa2565288/node_modules/@workflow/world-local/dist/storage/run-status-signal.js
import { EventEmitter } from "node:events";
var emitter = new EventEmitter();
emitter.setMaxListeners(0);
var RUN_STATUS_POLL_INTERVAL_MS = 100;
function signalRunTerminal(runId) {
  emitter.emit(`run:${runId}`);
}
function waitForRunTerminalSignal(runId, timeoutMs, signal) {
  if (timeoutMs <= 0 || signal?.aborted)
    return Promise.resolve();
  return new Promise((resolve) => {
    const key = `run:${runId}`;
    let settled = false;
    const settle = () => {
      if (settled)
        return;
      settled = true;
      clearTimeout(timer);
      emitter.off(key, settle);
      signal?.removeEventListener("abort", settle);
      resolve();
    };
    const timer = setTimeout(settle, timeoutMs);
    emitter.once(key, settle);
    signal?.addEventListener("abort", settle, { once: true });
  });
}

// node_modules/.bun/@workflow+world-local@5.4.1+fd0131cfa2565288/node_modules/@workflow/world-local/dist/storage/start-hook.js
function withStartHookId(startHook, runId) {
  return { ...startHook, hookId: startHookId(runId) };
}
function startHookRecord(run) {
  const startHook = run.startHook;
  if (!startHook)
    return null;
  return {
    runId: run.runId,
    hookId: startHookId(run.runId),
    token: startHook.token,
    metadata: startHook.metadata,
    ownerId: "local-owner",
    projectId: "local-project",
    environment: "local",
    createdAt: run.createdAt,
    specVersion: run.specVersion,
    isWebhook: false,
    isSystem: false,
    tokenRetentionUntil: startHook.tokenRetentionUntil
  };
}

// node_modules/.bun/@workflow+world-local@5.4.1+fd0131cfa2565288/node_modules/@workflow/world-local/dist/storage/store.js
var EVENT_READ_BATCH = 64;
var EVENTS_BY_CORRELATION = "events INDEXED BY events_by_correlation";
function tagClause(column, tag) {
  return tag === void 0 ? `${column} IS NULL` : `(${column} IS NULL OR ${column} = ?)`;
}
function tagParams(tag) {
  return tag === void 0 ? [] : [tag];
}
var Store = class {
  db;
  tag;
  constructor(db, tag) {
    this.db = db;
    this.tag = tag;
  }
  // ---------------------------------------------------------------- runs
  getRun(runId) {
    const row = this.db.get(`SELECT doc, tag, seq, seq_in_band FROM runs WHERE run_id = ? AND ${tagClause("tag", this.tag)}`, runId, ...tagParams(this.tag));
    if (!row)
      return null;
    return {
      run: decode(row.doc),
      tag: row.tag,
      seq: Number(row.seq),
      seqInBand: Number(row.seq_in_band)
    };
  }
  /** A run regardless of tag: the owner of a hook token can be any run. */
  getRunAnyTag(runId) {
    const row = this.db.get("SELECT doc, tag, seq, seq_in_band FROM runs WHERE run_id = ?", runId);
    if (!row)
      return null;
    return {
      run: decode(row.doc),
      tag: row.tag,
      seq: Number(row.seq),
      seqInBand: Number(row.seq_in_band)
    };
  }
  runExistsAnyTag(runId) {
    return this.db.get("SELECT 1 AS one FROM runs WHERE run_id = ?", runId) !== void 0;
  }
  insertRun(run) {
    this.db.run(`INSERT INTO runs (run_id, tag, workflow_name, status, created_at, seq, seq_in_band, doc)
       VALUES (?, ?, ?, ?, ?, 0, 1, ?)`, run.runId, this.tag ?? null, run.workflowName, run.status, run.createdAt.getTime(), encode(run));
  }
  updateRun(run) {
    this.db.run("UPDATE runs SET status = ?, doc = ? WHERE run_id = ?", run.status, encode(run), run.runId);
  }
  advanceInBand(runId) {
    this.db.run("UPDATE runs SET seq_in_band = seq_in_band + 1 WHERE run_id = ?", runId);
  }
  // -------------------------------------------------------------- events
  /** The highest position in `runId`'s log, 0 when it has none. */
  topSeq(runId) {
    const row = this.db.get("SELECT MAX(seq) AS seq FROM events WHERE run_id = ?", runId);
    return Number(row?.seq ?? 0);
  }
  /**
   * Appends `event` at the next position of its run's log and returns it with
   * its `eventId`. Positions are dense: nothing else writes this run's log
   * until the transaction commits.
   */
  appendEvent(event) {
    const seq = this.topSeq(event.runId) + 1;
    const stored = { ...event, eventId: slotToEventId(seq) };
    this.db.run(`INSERT INTO events (run_id, seq, event_type, correlation_id, doc)
       VALUES (?, ?, ?, ?, ?)`, stored.runId, seq, stored.eventType, stored.correlationId ?? null, encode(stored));
    this.db.run("UPDATE runs SET seq = ? WHERE run_id = ?", seq, stored.runId);
    return stored;
  }
  getEvent(runId, eventId) {
    const seq = eventIdToSlot(eventId);
    if (seq === null)
      return null;
    const row = this.db.get("SELECT doc FROM events WHERE run_id = ? AND seq = ?", runId, seq);
    return row ? decode(row.doc) : null;
  }
  getEventAt(runId, seq) {
    const row = this.db.get("SELECT doc FROM events WHERE run_id = ? AND seq = ?", runId, seq);
    return row ? decode(row.doc) : null;
  }
  findEvent(runId, correlationId, eventType) {
    const row = this.db.get(`SELECT doc FROM ${EVENTS_BY_CORRELATION}
       WHERE run_id = ? AND correlation_id = ? AND event_type = ?
       ORDER BY seq LIMIT 1`, runId, correlationId, eventType);
    return row ? decode(row.doc) : null;
  }
  /**
   * A page of `runId`'s log in position order. The cursor is
   * `key:<eventId>` (exclusive), the format earlier releases used for
   * slot-numbered runs, so cursors a runtime holds stay valid.
   */
  listEvents(runId, options) {
    const sortOrder = options.sortOrder ?? "asc";
    const limit = Math.max(1, options.limit ?? 20);
    const after = parseEventCursor(options.cursor);
    const source = options.correlationId === void 0 ? "events" : EVENTS_BY_CORRELATION;
    const query = (from, take) => {
      const clauses = ["run_id = ?"];
      const params = [runId];
      if (options.correlationId !== void 0) {
        clauses.push("correlation_id = ?");
        params.push(options.correlationId);
      }
      if (from !== null) {
        clauses.push(sortOrder === "asc" ? "seq > ?" : "seq < ?");
        params.push(from);
      }
      return this.db.all(`SELECT seq, doc FROM ${source} WHERE ${clauses.join(" AND ")}
         ORDER BY seq ${sortOrder === "asc" ? "ASC" : "DESC"} LIMIT ?`, ...params, take);
    };
    const page = (data, hasMore) => {
      const last = data.at(-1);
      return {
        data,
        cursor: last ? eventCursor(last.eventId) : null,
        hasMore
      };
    };
    const { maxBytes } = options;
    if (maxBytes === void 0) {
      const rows = query(after, limit + 1);
      const hasMore = rows.length > limit;
      return page((hasMore ? rows.slice(0, limit) : rows).map((row) => decode(row.doc)), hasMore);
    }
    return this.db.snapshot(() => {
      const data = [];
      let bytes = 0;
      let from = after;
      for (; ; ) {
        const take = Math.min(EVENT_READ_BATCH, limit - data.length + 1);
        const rows = query(from, take);
        for (const row of rows) {
          if (data.length === limit)
            return page(data, true);
          if (data.length > 0 && bytes + row.doc.length > maxBytes) {
            return page(data, true);
          }
          bytes += row.doc.length;
          data.push(decode(row.doc));
          from = Number(row.seq);
        }
        if (rows.length < take)
          return page(data, false);
      }
    });
  }
  /** Events strictly between two positions, in order. */
  eventsBetween(runId, afterSeq, beforeSeq) {
    return this.db.all("SELECT doc FROM events WHERE run_id = ? AND seq > ? AND seq < ? ORDER BY seq", runId, afterSeq, beforeSeq).map((row) => decode(row.doc));
  }
  rewriteEvent(event) {
    const seq = eventIdToSlot(event.eventId);
    if (seq === null)
      return;
    this.db.run("UPDATE events SET doc = ? WHERE run_id = ? AND seq = ?", encode(event), event.runId, seq);
  }
  // --------------------------------------------------------------- steps
  getStep(runId, stepId) {
    const row = this.db.get("SELECT doc FROM steps WHERE run_id = ? AND step_id = ?", runId, stepId);
    return row ? decode(row.doc) : null;
  }
  insertStep(step) {
    this.db.run("INSERT INTO steps (run_id, step_id, created_at, doc) VALUES (?, ?, ?, ?)", step.runId, step.stepId, step.createdAt.getTime(), encode(step));
  }
  updateStep(step) {
    this.db.run("UPDATE steps SET doc = ? WHERE run_id = ? AND step_id = ?", encode(step), step.runId, step.stepId);
  }
  // --------------------------------------------------------------- waits
  getWait(runId, correlationId) {
    const row = this.db.get("SELECT doc FROM waits WHERE run_id = ? AND wait_id = ?", runId, correlationId);
    return row ? decode(row.doc) : null;
  }
  insertWait(correlationId, wait) {
    this.db.run("INSERT INTO waits (run_id, wait_id, doc) VALUES (?, ?, ?)", wait.runId, correlationId, encode(wait));
  }
  updateWait(correlationId, wait) {
    this.db.run("UPDATE waits SET doc = ? WHERE run_id = ? AND wait_id = ?", encode(wait), wait.runId, correlationId);
  }
  // --------------------------------------------------------------- hooks
  getHook(hookId) {
    const row = this.db.get("SELECT doc FROM hooks WHERE hook_id = ?", hookId);
    return row ? decode(row.doc) : null;
  }
  upsertHook(hook) {
    this.db.run(`INSERT INTO hooks (hook_id, run_id, token, tag, created_at, doc) VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT (hook_id) DO UPDATE SET run_id = excluded.run_id, token = excluded.token,
         tag = excluded.tag, created_at = excluded.created_at, doc = excluded.doc`, hook.hookId, hook.runId, hook.token, this.tag ?? null, hook.createdAt.getTime(), encode(hook));
  }
  deleteHook(hookId) {
    this.db.run("DELETE FROM hooks WHERE hook_id = ?", hookId);
  }
  getDisposal(hookId) {
    const row = this.db.get("SELECT run_id, force_claimed_by FROM hook_disposals WHERE hook_id = ?", hookId);
    if (!row)
      return null;
    return {
      runId: row.run_id,
      ...row.force_claimed_by ? { forceClaimedBy: decode(row.force_claimed_by) } : {}
    };
  }
  insertDisposal(hookId, runId, forceClaimedBy) {
    return this.db.run(`INSERT INTO hook_disposals (hook_id, run_id, force_claimed_by) VALUES (?, ?, ?)
         ON CONFLICT (hook_id) DO NOTHING`, hookId, runId, forceClaimedBy ? encode(forceClaimedBy) : null) > 0;
  }
  getTokenOwner(token) {
    const row = this.db.get("SELECT hook_id, run_id, retention_until FROM hook_tokens WHERE token = ?", token);
    if (!row)
      return null;
    return {
      hookId: row.hook_id,
      runId: row.run_id,
      retentionUntil: row.retention_until === null ? null : Number(row.retention_until)
    };
  }
  setTokenOwner(token, hookId, runId, retentionUntil) {
    this.db.run(`INSERT INTO hook_tokens (token, hook_id, run_id, retention_until) VALUES (?, ?, ?, ?)
       ON CONFLICT (token) DO UPDATE SET hook_id = excluded.hook_id, run_id = excluded.run_id,
         retention_until = excluded.retention_until`, token, hookId, runId, retentionUntil ? retentionUntil.getTime() : null);
  }
  /** Releases `token` only if `hookId` still holds it. */
  releaseToken(token, hookId) {
    this.db.run("DELETE FROM hook_tokens WHERE token = ? AND hook_id = ?", token, hookId);
  }
};
var EVENT_CURSOR_PREFIX = "key:";
function eventCursor(eventId) {
  return `${EVENT_CURSOR_PREFIX}${eventId}`;
}
function parseEventCursor(cursor) {
  if (!cursor)
    return null;
  let id = cursor;
  if (id.startsWith(EVENT_CURSOR_PREFIX))
    id = id.slice(EVENT_CURSOR_PREFIX.length);
  else if (id.includes("|"))
    id = id.slice(id.indexOf("|") + 1);
  return eventIdToSlot(id);
}
function entityCursor(createdAt, id) {
  return `${createdAt.toISOString()}|${id}`;
}
function parseEntityCursor(cursor) {
  if (!cursor)
    return null;
  const [time, id] = cursor.split("|");
  const timeMs = new Date(time).getTime();
  if (!Number.isFinite(timeMs))
    return null;
  return { timeMs, id: id || null };
}
function entityCursorClause(cursor, sortOrder, timeColumn, idColumn) {
  const parsed = parseEntityCursor(cursor);
  if (!parsed)
    return null;
  const op = sortOrder === "asc" ? ">" : "<";
  if (parsed.id === null) {
    return { sql: `${timeColumn} ${op} ?`, params: [parsed.timeMs] };
  }
  return {
    sql: `(${timeColumn} ${op} ? OR (${timeColumn} = ? AND ${idColumn} ${op} ?))`,
    params: [parsed.timeMs, parsed.timeMs, parsed.id]
  };
}

// node_modules/.bun/@workflow+world-local@5.4.1+fd0131cfa2565288/node_modules/@workflow/world-local/dist/storage/events-storage.js
var DAY_MS = 24 * 60 * 60 * 1e3;
var monotonicUlid = monotonicFactory();
function getHookRetentionLimitMs() {
  const days = Number(process.env.WORKFLOW_LOCAL_HOOK_RETENTION_LIMIT_DAYS ?? 30);
  if (!Number.isFinite(days) || days <= 0) {
    throw new WorkflowWorldError("WORKFLOW_LOCAL_HOOK_RETENTION_LIMIT_DAYS must be a positive number", { status: 400 });
  }
  return days * DAY_MS;
}
function startHookLog(message, detail) {
  debugLog(`[world-local] start Hook: ${message}`, detail);
}
function startHookRejected(message, reason) {
  return new WorkflowWorldError(message, {
    status: 400,
    code: START_HOOK_ADMISSION_REJECTED,
    reason
  });
}
var MAX_EVENT_PAGE_BYTES = 8 * 1024 * 1024;
var RecordedRefusal = class extends Error {
  refusal;
  constructor(refusal) {
    super("recorded refusal");
    this.refusal = refusal;
  }
};
function createEventsStorage(db, tag) {
  const store = new Store(db, tag);
  const hookRetentionLimitMs = getHookRetentionLimitMs();
  function isTokenReleasable(owner) {
    if (store.getDisposal(owner.hookId))
      return true;
    const ownerRun = store.getRunAnyTag(owner.runId);
    if (!ownerRun)
      return true;
    if (!isTerminalWorkflowRunStatus(ownerRun.run.status))
      return false;
    return owner.retentionUntil === null || owner.retentionUntil <= Date.now();
  }
  function releaseOwner(token, owner) {
    store.releaseToken(token, owner.hookId);
    const hook = store.getHook(owner.hookId);
    if (hook && hook.token === token)
      store.deleteHook(owner.hookId);
  }
  function releaseRunResources(runId) {
    const now = Date.now();
    for (const row of db.all("SELECT hook_id FROM hooks WHERE run_id = ?", runId)) {
      const hook = store.getHook(row.hook_id);
      if (!hook)
        continue;
      if (hook.tokenRetentionUntil && new Date(hook.tokenRetentionUntil).getTime() > now) {
        continue;
      }
      store.releaseToken(hook.token, hook.hookId);
      store.deleteHook(hook.hookId);
    }
    db.run("DELETE FROM waits WHERE run_id = ?", runId);
  }
  function admitStartHook(runId, startHook, writeRun) {
    const rejection = db.get("SELECT token, conflicting_run_id FROM start_hook_rejections WHERE run_id = ?", runId);
    if (rejection) {
      if (rejection.token !== startHook.token) {
        throw startHookRejected(`Workflow run "${runId}" was already decided for a different start Hook token`, "token_mismatch");
      }
      throw new HookConflictError(rejection.token, rejection.conflicting_run_id);
    }
    const existing = store.getRun(runId);
    if (existing) {
      if (existing.run.startHook?.token !== startHook.token) {
        throw startHookRejected(`Workflow run "${runId}" already exists without this start Hook`, "ordinary_run");
      }
      return { status: "existing", run: existing };
    }
    const candidateTime = ulidToDate(runId.replace(/^wrun_/, ""));
    if (candidateTime && Date.now() - candidateTime.getTime() > START_HOOK_CANDIDATE_MAX_AGE_MS) {
      throw startHookRejected(`Workflow run "${runId}" is too old to be admitted with a start Hook`, "expired");
    }
    const owner = store.getTokenOwner(startHook.token);
    if (owner) {
      if (!isTokenReleasable(owner)) {
        db.run(`INSERT INTO start_hook_rejections (run_id, tag, token, conflicting_run_id)
           VALUES (?, ?, ?, ?) ON CONFLICT (run_id) DO NOTHING`, runId, tag ?? null, startHook.token, owner.runId);
        startHookLog("refused a candidate", {
          runId,
          conflictingRunId: owner.runId
        });
        throw new RecordedRefusal(new HookConflictError(startHook.token, owner.runId));
      }
      startHookLog("released an ended owner's token to a candidate", {
        runId,
        previousRunId: owner.runId
      });
      releaseOwner(startHook.token, owner);
    }
    writeRun();
    startHookLog("accepted a candidate", { runId });
    return { status: "created" };
  }
  function writeStartHook(run) {
    const hook = startHookRecord(run);
    if (!hook)
      return;
    store.setTokenOwner(hook.token, hook.hookId, run.runId, hook.tokenRetentionUntil);
    store.upsertHook(hook);
  }
  const resolveOf = (params) => params?.resolveData ?? DEFAULT_RESOLVE_DATA_OPTION;
  function page(runId, options, resolveData) {
    const result = store.listEvents(runId, { ...options, sortOrder: "asc" });
    return {
      events: resolveData === "all" ? result.data : result.data.map((event) => stripEventDataRefs(event, resolveData)),
      cursor: result.cursor,
      hasMore: result.hasMore
    };
  }
  function createInTransaction(runIdArg, data, params, effects) {
    const now = params?.inBand === true && params.occurredAt ? new Date(params.occurredAt) : /* @__PURE__ */ new Date();
    let runId;
    if (data.eventType === "run_created" && (!runIdArg || runIdArg === "")) {
      runId = `wrun_${monotonicUlid()}`;
    } else if (!runIdArg) {
      throw new Error("runId is required for non-run_created events");
    } else {
      runId = runIdArg;
    }
    if (data.eventType === "run_created" && runIdArg) {
      const validationError = validateUlidTimestamp(runId, "wrun_");
      if (validationError) {
        throw new WorkflowWorldError(validationError, {
          ...data.eventData.startHook ? {
            status: 400,
            code: START_HOOK_ADMISSION_REJECTED,
            reason: "expired"
          } : {}
        });
      }
    }
    const specVersion = data.specVersion ?? SPEC_VERSION_CURRENT;
    const resolveData = resolveOf(params);
    const skipsRunValidation = data.eventType === "step_completed" || data.eventType === "step_retrying";
    let current = data.eventType === "run_created" || skipsRunValidation ? null : store.getRun(runId);
    let stepCreatedLazily = false;
    if (data.eventType === "run_started" && !current && data.eventData) {
      const seed = data.eventData;
      if (seed.deploymentId && seed.workflowName && seed.input !== void 0) {
        validateAttributeChanges(Object.entries(seed.attributes ?? {}).map(([key, value]) => ({
          key,
          value
        })), { allowReservedAttributes: seed.allowReservedAttributes === true });
        const created = buildRun(runId, seed, specVersion, now);
        const writeRun = () => {
          store.insertRun(created);
          writeStartHook(created);
          store.appendEvent(runCreatedEvent(created, seed, now));
        };
        if (seed.startHook) {
          admitStartHook(runId, seed.startHook, writeRun);
        } else {
          writeRun();
        }
        current = store.getRun(runId);
      }
    }
    if (!current && (data.eventType === "run_failed" || data.eventType === "attr_set" || data.eventType === "run_started" || data.eventType === "run_cancelled")) {
      throw new WorkflowRunNotFoundError(runId);
    }
    const run = current?.run ?? null;
    if (run && requiresNewerWorld(run.specVersion)) {
      throw new RunNotSupportedError(run.specVersion, SPEC_VERSION_MAX_SUPPORTED);
    }
    const createsChildEntity = isChildEntityCreationEvent(data);
    const lazyStepStart = createsChildEntity && data.eventType === "step_started";
    const creationOnStart = () => lazyStepStart && (run?.specVersion ?? 0) >= SPEC_VERSION_SINGLE_ORCHESTRATOR;
    if (run && isTerminalWorkflowRunStatus(run.status)) {
      if (data.eventType === "run_cancelled" && run.status === "cancelled") {
        const stored2 = store.appendEvent({
          ...data,
          runId,
          createdAt: now,
          specVersion
        });
        return {
          event: stripEventDataRefs(stored2, resolveData),
          run,
          maxEvents: getMaxEventsForRun(run)
        };
      }
      if (data.eventType === "run_started") {
        throw new RunExpiredError(`Workflow run "${runId}" is already in terminal state "${run.status}"`);
      }
      if (isTerminalRunEventType(data.eventType)) {
        throw new EntityConflictError(`Cannot transition run from terminal state "${run.status}"`);
      }
      if (createsChildEntity) {
        throw new EntityConflictError(`Cannot create new entities on run in terminal state "${run.status}"`);
      }
      if (data.eventType === "attr_set") {
        throw new EntityConflictError(`Cannot set attributes on run in terminal state "${run.status}"`);
      }
    }
    let validatedStep = null;
    if (isStepEventType(data.eventType) && data.eventType !== "step_created" && data.correlationId) {
      validatedStep = store.getStep(runId, data.correlationId);
      if (!validatedStep && !lazyStepStart) {
        throw new WorkflowWorldError(`Step "${data.correlationId}" not found`);
      }
      if (lazyStepStart && validatedStep) {
        throw new EntityConflictError(`Step "${data.correlationId}" already created`);
      }
      if (validatedStep) {
        if (isTerminalStepStatus(validatedStep.status)) {
          throw new EntityConflictError(`Cannot modify step in terminal state "${validatedStep.status}"`);
        }
        if (run && isTerminalWorkflowRunStatus(run.status)) {
          if (validatedStep.status !== "running" || data.eventType === "step_started") {
            throw new RunExpiredError(`Cannot ${data.eventType === "step_started" ? "start" : "modify non-running"} step on run in terminal state "${run.status}"`);
          }
        }
      }
    }
    let existingHook = null;
    if (isHookEventRequiringExistence(data.eventType) && data.correlationId) {
      const hookId = data.correlationId;
      if (data.eventType === "hook_received" && params?.resumeId) {
        const committed = committedResume(runId, params.resumeId);
        if (committed) {
          if (committed.hookId !== hookId) {
            throw new EntityConflictError(`hook_received resumeId "${params.resumeId}" already recorded for a different hook`);
          }
          if (params.resumePayloadDigest && committed.payloadDigest && committed.payloadDigest !== params.resumePayloadDigest) {
            throw new EntityConflictError(`hook_received resumeId "${params.resumeId}" already recorded with a different payload`);
          }
          return { event: stripEventDataRefs(committed.event, resolveData) };
        }
      }
      if (data.eventType === "hook_received") {
        refuseDisposedHookDelivery(hookId, data.eventData?.token);
      }
      existingHook = store.getHook(hookId);
      if (!existingHook || existingHook.runId !== runId) {
        throw new HookNotFoundError(hookId);
      }
      if (data.eventType === "hook_received") {
        if (!run)
          throw new WorkflowRunNotFoundError(runId);
        if (isTerminalWorkflowRunStatus(run.status)) {
          throw new RunExpiredError(`Workflow run "${runId}" is already in a terminal state`);
        }
      }
    }
    let event = {
      ...data,
      runId,
      createdAt: now,
      specVersion,
      ...data.eventType === "hook_received" && params?.resumeId ? { resumeId: params.resumeId } : {}
    };
    if (data.eventType === "run_started" && "eventData" in event) {
      delete event.eventData;
    }
    if (event.eventType === "run_created" && event.eventData) {
      const { dynamicWorkflowCode: _code, dynamicWorkflowCodeRef: _ref, ...eventData } = event.eventData;
      if (eventData.startHook) {
        eventData.startHook = withStartHookId(eventData.startHook, runId);
      }
      event = { ...event, eventData };
    }
    if (lazyStepStart && !creationOnStart() && event.eventType === "step_started" && event.eventData) {
      const { input: _input, ...eventData } = event.eventData;
      event = { ...event, eventData };
    }
    let resultRun;
    let step;
    let hook;
    let wait;
    let runPurged = false;
    const lifecycle = (next) => {
      const fresh = store.getRun(runId)?.run ?? next;
      let updated = { ...next, attributes: fresh.attributes };
      if (isTerminalWorkflowRunStatus(updated.status) && purgesUserDataOnFinish(updated.attributes)) {
        updated = withRunPayloadsPurged(updated, /* @__PURE__ */ new Date());
        runPurged = true;
      }
      store.updateRun(updated);
      if (isTerminalWorkflowRunStatus(updated.status)) {
        effects.push(() => signalRunTerminal(runId));
      }
      return updated;
    };
    switch (data.eventType) {
      case "run_created": {
        const runData = data.eventData;
        validateAttributeChanges(Object.entries(runData.attributes ?? {}).map(([key, value]) => ({
          key,
          value
        })), { allowReservedAttributes: runData.allowReservedAttributes === true });
        const created = buildRun(runId, runData, specVersion, now);
        if (runData.startHook) {
          let committedEvent;
          const admission = admitStartHook(runId, runData.startHook, () => {
            store.insertRun(created);
            writeStartHook(created);
            committedEvent = store.appendEvent(event);
          });
          if (admission.status === "existing") {
            const first = store.getEventAt(runId, 1);
            if (first?.eventType !== "run_created") {
              throw new WorkflowWorldError(`Workflow run "${runId}" has no run_created at its first position`);
            }
            return {
              event: stripEventDataRefs(first, resolveData),
              run: admission.run.run,
              maxEvents: getMaxEventsForRun(admission.run.run)
            };
          }
          return finish(committedEvent, created);
        }
        if (store.runExistsAnyTag(runId)) {
          throw new EntityConflictError(`Workflow run "${runId}" already exists`);
        }
        store.insertRun(created);
        resultRun = created;
        break;
      }
      case "run_started": {
        if (run.status === "running") {
          if (params?.skipPreload) {
            return { run, maxEvents: getMaxEventsForRun(run) };
          }
          const preload = page(runId, { limit: getMaxEventsPerRun() }, resolveData);
          return {
            run,
            ...preload,
            maxEvents: getMaxEventsForRun(run)
          };
        }
        resultRun = lifecycle({
          ...run,
          status: "running",
          output: void 0,
          error: void 0,
          completedAt: void 0,
          startedAt: run.startedAt ?? now,
          updatedAt: now
        });
        break;
      }
      case "run_completed":
      case "run_failed":
      case "run_cancelled": {
        const terminalData = data.eventData;
        resultRun = lifecycle({
          ...run,
          status: data.eventType === "run_completed" ? "completed" : data.eventType === "run_failed" ? "failed" : "cancelled",
          output: data.eventType === "run_completed" ? terminalData?.output : void 0,
          error: data.eventType === "run_failed" ? terminalData?.error : void 0,
          ...data.eventType === "run_failed" ? { errorCode: terminalData?.errorCode } : {},
          completedAt: now,
          updatedAt: now
        });
        releaseRunResources(runId);
        break;
      }
      case "attr_set": {
        const fresh = store.getRun(runId).run;
        validateAttributeChanges(data.eventData.changes, {
          existingKeys: Object.keys(fresh.attributes ?? {}),
          allowReservedAttributes: data.eventData.allowReservedAttributes === true
        });
        if (data.correlationId && data.eventData.writer.type === "workflow") {
          if (store.findEvent(runId, data.correlationId, "attr_set")) {
            throw new EntityConflictError(`Attribute event "${data.correlationId}" already exists`);
          }
        }
        resultRun = {
          ...fresh,
          attributes: applyAttributeChanges(fresh.attributes, data.eventData.changes),
          updatedAt: now
        };
        store.updateRun(resultRun);
        break;
      }
      case "step_created": {
        if (store.getStep(runId, data.correlationId)) {
          throw new EntityConflictError(`Step "${data.correlationId}" already created`);
        }
        const stepData = data.eventData;
        step = {
          runId,
          stepId: data.correlationId,
          stepName: stepData.stepName,
          status: "pending",
          input: stepData.input,
          output: void 0,
          error: void 0,
          attempt: 0,
          startedAt: void 0,
          completedAt: void 0,
          createdAt: now,
          updatedAt: now,
          specVersion
        };
        store.insertStep(step);
        break;
      }
      case "step_started": {
        if (!validatedStep && lazyStepStart) {
          const lazyData = data.eventData;
          validatedStep = {
            runId,
            stepId: data.correlationId,
            stepName: lazyData.stepName,
            status: "pending",
            input: lazyData.input,
            output: void 0,
            error: void 0,
            attempt: 0,
            startedAt: void 0,
            completedAt: void 0,
            createdAt: now,
            updatedAt: now,
            specVersion
          };
          store.insertStep(validatedStep);
          if (!creationOnStart()) {
            store.appendEvent({
              eventType: "step_created",
              runId,
              createdAt: now,
              specVersion,
              correlationId: data.correlationId,
              eventData: {
                stepName: lazyData.stepName,
                input: lazyData.input
              }
            });
          }
          stepCreatedLazily = true;
        }
        if (validatedStep) {
          if (validatedStep.retryAfter && new Date(validatedStep.retryAfter).getTime() > Date.now()) {
            throw new TooEarlyError(`Cannot start step "${data.correlationId}": retryAfter timestamp has not been reached yet`, {
              retryAfter: Math.ceil((new Date(validatedStep.retryAfter).getTime() - Date.now()) / 1e3)
            });
          }
          step = {
            ...validatedStep,
            status: "running",
            startedAt: validatedStep.startedAt ?? now,
            attempt: validatedStep.attempt + 1,
            retryAfter: void 0,
            updatedAt: now
          };
          store.updateStep(step);
        }
        break;
      }
      case "step_completed": {
        if (validatedStep) {
          step = {
            ...validatedStep,
            status: "completed",
            output: data.eventData.result,
            completedAt: now,
            updatedAt: now
          };
          store.updateStep(step);
        }
        break;
      }
      case "step_failed": {
        if (validatedStep) {
          step = {
            ...validatedStep,
            status: "failed",
            error: data.eventData.error,
            completedAt: now,
            updatedAt: now
          };
          store.updateStep(step);
        }
        break;
      }
      case "step_retrying": {
        if (validatedStep) {
          const retryData = data.eventData;
          step = {
            ...validatedStep,
            status: "pending",
            error: retryData.error,
            retryAfter: retryData.retryAfter,
            updatedAt: now
          };
          store.updateStep(step);
        }
        break;
      }
      case "hook_created": {
        const created = createHook(runId, run, data, event, params, now);
        if (created.kind === "conflict") {
          const delta = typeof params?.sinceCursor === "string" ? page(runId, { cursor: params.sinceCursor }, resolveData) : void 0;
          return {
            event: stripEventDataRefs(created.event, resolveData),
            run: void 0,
            step: void 0,
            hook: void 0,
            ...delta ?? {}
          };
        }
        event = created.event;
        hook = created.hook;
        break;
      }
      case "hook_disposed": {
        if (!store.insertDisposal(data.correlationId, runId)) {
          throw new EntityConflictError(`Hook "${data.correlationId}" already disposed`);
        }
        if (existingHook) {
          store.releaseToken(existingHook.token, existingHook.hookId);
        }
        store.deleteHook(data.correlationId);
        break;
      }
      case "wait_created": {
        if (store.getWait(runId, data.correlationId)) {
          throw new EntityConflictError(`Wait "${data.correlationId}" already exists`);
        }
        wait = {
          waitId: `${runId}-${data.correlationId}`,
          runId,
          status: "waiting",
          resumeAt: data.eventData.resumeAt,
          completedAt: void 0,
          createdAt: now,
          updatedAt: now,
          specVersion
        };
        store.insertWait(data.correlationId, wait);
        break;
      }
      case "wait_completed": {
        const existingWait = store.getWait(runId, data.correlationId);
        if (!existingWait) {
          throw new WorkflowWorldError(`Wait "${data.correlationId}" not found`);
        }
        if (existingWait.status === "completed") {
          throw new EntityConflictError(`Wait "${data.correlationId}" already completed`);
        }
        wait = {
          ...existingWait,
          status: "completed",
          completedAt: now,
          updatedAt: now
        };
        store.updateWait(data.correlationId, wait);
        break;
      }
      default:
        break;
    }
    const stored = store.appendEvent(event);
    if (data.eventType === "hook_received" && params?.resumeId) {
      db.run(`INSERT INTO hook_resumes (run_id, resume_id, hook_id, seq, payload_digest)
         VALUES (?, ?, ?, ?, ?)`, runId, params.resumeId, data.correlationId, Number(stored.eventId.slice("evnt_".length)), params.resumePayloadDigest ?? null);
    }
    if (runPurged) {
      purgeRunData(db, runId);
      effects.push(() => db.checkpoint());
    }
    return finish(stored, resultRun, { step, hook, wait, stepCreatedLazily });
    function finish(committed, finalRun, extra = {}) {
      let delta;
      if (data.eventType === "run_started" && finalRun && !params?.skipPreload) {
        delta = page(runId, { limit: getMaxEventsPerRun() }, resolveData);
      }
      if (typeof params?.sinceCursor === "string") {
        delta = page(runId, { cursor: params.sinceCursor }, resolveData);
      }
      const reportRun = finalRun;
      const result = {
        event: stripEventDataRefs(committed, resolveData),
        run: reportRun,
        step: extra.step,
        hook: extra.hook,
        wait: extra.wait,
        ...extra.stepCreatedLazily ? { stepCreated: true } : {},
        ...reportRun ? { maxEvents: getMaxEventsForRun(reportRun) } : {}
      };
      return delta ? { ...result, ...delta } : result;
    }
  }
  function committedResume(runId, resumeId) {
    const row = db.get("SELECT hook_id, seq, payload_digest FROM hook_resumes WHERE run_id = ? AND resume_id = ?", runId, resumeId);
    if (!row)
      return null;
    const event = store.getEventAt(runId, Number(row.seq));
    if (!event)
      return null;
    return { hookId: row.hook_id, payloadDigest: row.payload_digest, event };
  }
  function refuseDisposedHookDelivery(hookId, token) {
    const disposal = store.getDisposal(hookId);
    if (!disposal)
      return;
    if (disposal.forceClaimedBy) {
      const tokenString = typeof token === "string" ? token : "";
      const successor = tokenString ? store.getTokenOwner(tokenString) : null;
      throw new HookForceClaimedError(tokenString, successor?.runId ?? disposal.forceClaimedBy.runId, successor?.hookId ?? disposal.forceClaimedBy.hookId);
    }
    throw new HookNotFoundError(hookId);
  }
  function createHook(runId, run, data, event, _params, now) {
    const hookId = data.correlationId;
    const hookData = data.eventData;
    const specVersion = event.specVersion;
    if (!run)
      throw new WorkflowRunNotFoundError(runId);
    if (store.getDisposal(hookId) || store.findEvent(runId, hookId, "hook_created")) {
      throw new EntityConflictError(`Hook "${hookId}" already created`);
    }
    let claimedFrom;
    const owner = store.getTokenOwner(hookData.token);
    if (owner) {
      if (owner.runId === runId && owner.hookId === hookId) {
        throw new EntityConflictError(`Hook "${hookId}" already created`);
      }
      if (!isTokenReleasable(owner)) {
        const conflict = (forceRefusedReason) => ({
          kind: "conflict",
          event: store.appendEvent({
            eventType: "hook_conflict",
            correlationId: hookId,
            eventData: {
              token: hookData.token,
              conflictingRunId: owner.runId,
              ...forceRefusedReason !== void 0 && { forceRefusedReason }
            },
            runId,
            createdAt: now,
            specVersion
          })
        });
        if (hookData.force !== true)
          return conflict();
        const victim = store.getRunAnyTag(owner.runId);
        const victimRunning = victim !== null && !isTerminalWorkflowRunStatus(victim.run.status);
        if (victimRunning && (victim.run.specVersion ?? SPEC_VERSION_LEGACY) < SPEC_VERSION_SUPPORTS_HOOK_FORCE_CLAIM) {
          return conflict("victim-spec-version");
        }
        claimedFrom = {
          runId: owner.runId,
          hookId: owner.hookId,
          ...victimRunning && {
            workflowName: victim.run.workflowName,
            deploymentId: victim.run.deploymentId,
            runSpecVersion: victim.run.specVersion
          }
        };
        store.insertDisposal(owner.hookId, owner.runId, { runId, hookId });
        if (victimRunning) {
          store.appendEvent({
            eventType: "hook_disposed",
            correlationId: owner.hookId,
            eventData: {
              token: hookData.token,
              forceClaimedBy: { runId, hookId }
            },
            runId: owner.runId,
            createdAt: /* @__PURE__ */ new Date(),
            specVersion: victim.run.specVersion
          });
        }
        store.deleteHook(owner.hookId);
      } else {
        releaseOwner(hookData.token, owner);
      }
    }
    const stored = claimedFrom ? {
      ...event,
      eventData: {
        ...event.eventData,
        forceClaimedFrom: claimedFrom
      }
    } : event;
    const hook = {
      runId,
      hookId,
      token: hookData.token,
      metadata: hookData.metadata,
      ownerId: "local-owner",
      projectId: "local-project",
      environment: "local",
      createdAt: now,
      specVersion,
      isWebhook: hookData.isWebhook ?? false,
      isSystem: hookData.isSystem ?? false,
      tokenRetentionUntil: hookData.tokenRetentionUntil,
      ...claimedFrom && { claimedFrom }
    };
    store.setTokenOwner(hookData.token, hookId, runId, hookData.tokenRetentionUntil);
    store.upsertHook(hook);
    return { kind: "created", event: stored, hook };
  }
  function validateRequest(runId, data) {
    if (data.eventType === "hook_created" && data.eventData.tokenRetentionUntil !== void 0 && new Date(data.eventData.tokenRetentionUntil).getTime() > Date.now() + hookRetentionLimitMs) {
      throw new WorkflowWorldError(`Hook minimum retention cannot exceed ${hookRetentionLimitMs / DAY_MS} days in the Local World.`, { status: 400 });
    }
    if (data.eventType === "hook_created" && runId && isStartHookId(runId, data.correlationId)) {
      throw new WorkflowWorldError(`Hook id "${data.correlationId}" is the start Hook of workflow run "${runId}" and is created by its admission`, { status: 400 });
    }
    const startHookRetention = data.eventType === "run_created" || data.eventType === "run_started" ? data.eventData?.startHook?.tokenRetentionUntil : void 0;
    if (startHookRetention !== void 0 && new Date(startHookRetention).getTime() > Date.now() + hookRetentionLimitMs) {
      throw startHookRejected(`Hook minimum retention cannot exceed ${hookRetentionLimitMs / DAY_MS} days in the Local World.`, "invalid");
    }
    if (runId != null && runId !== "")
      assertSafeEntityId("runId", runId);
    if ("correlationId" in data && typeof data.correlationId === "string") {
      assertSafeEntityId("correlationId", data.correlationId);
    }
  }
  async function create(runId, data, params) {
    validateRequest(runId, data);
    const fenced = params?.inBand === true && !!runId && data.eventType !== "run_created";
    if (fenced) {
      const expected = params.expectedSeqInBand;
      if (expected === void 0 || !Number.isSafeInteger(expected) || expected < 0) {
        throw new WorkflowWorldError(`An in-band write to run ${runId} must carry a nonnegative integer expectedSeqInBand`, { status: 400 });
      }
    }
    const effects = [];
    const result = await db.transactAsync(() => {
      try {
        if (fenced) {
          const current = store.getRun(runId);
          const seqInBand = current?.seqInBand ?? IN_BAND_SEQ_AT_RUN_CREATION;
          if (seqInBand !== params.expectedSeqInBand) {
            throw new InBandSupersededError(`In-band write on run ${runId} expected seqInBand ${params.expectedSeqInBand}, but the run is at ${seqInBand}. Another orchestrator wrote in-band events this one has not seen; stop writing and redeliver.`, { seqInBand, seq: store.topSeq(runId) });
          }
        }
        const seqBefore = fenced ? store.topSeq(runId) : 0;
        const created = createInTransaction(runId, data, params, effects);
        let result2 = created;
        if (fenced) {
          const allocated = store.topSeq(runId) > seqBefore ? 1 : 0;
          if (allocated > 0)
            store.advanceInBand(runId);
          result2 = { ...created, allocated };
        }
        return withSkippedReport(result2, params);
      } catch (error) {
        if (error instanceof RecordedRefusal) {
          return new CommitThenThrow(error.refusal);
        }
        throw error;
      }
    });
    for (const effect of effects)
      effect();
    return result;
  }
  function withSkippedReport(result, params) {
    if (params?.eventCount === void 0 || typeof params.sinceCursor === "string" || !result.event) {
      return result;
    }
    const committedSlot = Number(result.event.eventId.slice("evnt_".length));
    const askedFor = params.eventCount;
    if (!Number.isFinite(committedSlot) || askedFor < 1 || committedSlot <= askedFor + 1) {
      return result;
    }
    const resolveData = resolveOf(params);
    const events = store.eventsBetween(result.event.runId, askedFor, committedSlot).map((event) => stripEventDataRefs(event, resolveData));
    return {
      ...result,
      events,
      cursor: null,
      hasMore: events.length < committedSlot - askedFor - 1
    };
  }
  return {
    async create(runId, data, params) {
      return create(runId, data, params);
    },
    async get(runId, eventId, params) {
      assertSafeEntityId("runId", runId);
      assertSafeEntityId("eventId", eventId);
      const event = store.getEvent(runId, eventId);
      if (!event) {
        throw new Error(`Event ${eventId} in run ${runId} not found`);
      }
      return stripEventDataRefs(event, params?.resolveData ?? DEFAULT_RESOLVE_DATA_OPTION);
    },
    async list(params) {
      assertSafeEntityId("runId", params.runId);
      const resolveData = params.resolveData ?? DEFAULT_RESOLVE_DATA_OPTION;
      const runRow = store.getRunAnyTag(params.runId);
      const snapshot = {
        seq: runRow?.seq ?? 0,
        seqInBand: runRow?.seqInBand ?? IN_BAND_SEQ_AT_RUN_CREATION
      };
      const result = store.listEvents(params.runId, {
        cursor: params.pagination?.cursor,
        limit: params.pagination?.limit ?? getMaxEventsPerRun(),
        sortOrder: params.pagination?.sortOrder ?? "asc",
        maxBytes: MAX_EVENT_PAGE_BYTES
      });
      return {
        ...result,
        data: resolveData === "all" ? result.data : result.data.map((event) => stripEventDataRefs(event, resolveData)),
        snapshot,
        // The ceiling `run_started` reports, so a delivery that did not
        // write it enforces the same one.
        ...runRow ? { maxEvents: getMaxEventsForRun(runRow.run) } : {}
      };
    },
    async listByCorrelationId(params) {
      assertSafeEntityId("runId", params.runId);
      assertSafeEntityId("correlationId", params.correlationId);
      const resolveData = params.resolveData ?? DEFAULT_RESOLVE_DATA_OPTION;
      const result = store.listEvents(params.runId, {
        correlationId: params.correlationId,
        cursor: params.pagination?.cursor,
        limit: params.pagination?.limit,
        sortOrder: params.pagination?.sortOrder ?? "asc",
        maxBytes: MAX_EVENT_PAGE_BYTES
      });
      return {
        ...result,
        data: resolveData === "all" ? result.data : result.data.map((event) => stripEventDataRefs(event, resolveData))
      };
    },
    clearCache() {
    }
  };
}
function buildRun(runId, data, specVersion, now) {
  return {
    runId,
    deploymentId: data.deploymentId,
    status: "pending",
    workflowName: data.workflowName,
    specVersion,
    executionContext: data.executionContext,
    input: data.input,
    output: void 0,
    error: void 0,
    startedAt: void 0,
    completedAt: void 0,
    attributes: data.attributes ?? {},
    encryptionPublicKey: data.encryptionPublicKey,
    // A dynamic run's own code is stored on the run (what replay reads),
    // never on its creation event.
    dynamicWorkflowCode: data.dynamicWorkflowCode,
    ...data.startHook ? { startHook: withStartHookId(data.startHook, runId) } : {},
    createdAt: now,
    updatedAt: now
  };
}
function runCreatedEvent(run, data, now) {
  return {
    eventType: "run_created",
    runId: run.runId,
    createdAt: now,
    specVersion: run.specVersion,
    eventData: {
      deploymentId: data.deploymentId,
      workflowName: data.workflowName,
      input: data.input,
      executionContext: data.executionContext,
      attributes: data.attributes,
      allowReservedAttributes: data.allowReservedAttributes,
      encryptionPublicKey: data.encryptionPublicKey,
      ...run.startHook ? { startHook: run.startHook } : {}
    }
  };
}
function withRunPayloadsPurged(run, purgedAt) {
  return {
    ...run,
    input: void 0,
    output: void 0,
    error: void 0,
    dynamicWorkflowCode: void 0,
    ...run.startHook?.metadata !== void 0 && {
      startHook: { ...run.startHook, metadata: void 0 }
    },
    expiredAt: purgedAt
  };
}

// node_modules/.bun/@workflow+world-local@5.4.1+fd0131cfa2565288/node_modules/@workflow/world-local/dist/storage/filters.js
function filterRunData(run, resolveData) {
  if (resolveData === "none") {
    const { dynamicWorkflowCode: _dynamicWorkflowCode, ...rest } = run;
    return {
      ...rest,
      input: void 0,
      output: void 0
    };
  }
  return run;
}
function filterStepData(step, resolveData) {
  if (resolveData === "none") {
    return {
      ...step,
      input: void 0,
      output: void 0
    };
  }
  return step;
}
function filterHookData(hook, resolveData) {
  if (resolveData === "none") {
    const { metadata: _metadata, ...rest } = hook;
    return rest;
  }
  return hook;
}

// node_modules/.bun/@workflow+world-local@5.4.1+fd0131cfa2565288/node_modules/@workflow/world-local/dist/storage/hooks-storage.js
function createHooksStorage(db, tag) {
  const store = new Store(db, tag);
  function isAvailable(hook) {
    if (store.getDisposal(hook.hookId))
      return false;
    if (hook.tokenRetentionUntil && new Date(hook.tokenRetentionUntil).getTime() > Date.now()) {
      return true;
    }
    const run = store.getRunAnyTag(hook.runId);
    return run !== null && !isTerminalWorkflowRunStatus(run.run.status);
  }
  const withDefaults = (hook) => ({
    ...hook,
    isWebhook: hook.isWebhook ?? true
  });
  async function get(hookId, params) {
    assertSafeEntityId("hookId", hookId);
    const hook = db.snapshot(() => {
      const found = store.getHook(hookId);
      return found && isAvailable(found) ? found : null;
    });
    if (!hook)
      throw new HookNotFoundError(hookId);
    return filterHookData(withDefaults(hook), params?.resolveData || DEFAULT_RESOLVE_DATA_OPTION);
  }
  async function getByToken(token) {
    const hook = db.snapshot(() => {
      const owner = store.getTokenOwner(token);
      const found = owner ? store.getHook(owner.hookId) : null;
      return found && found.token === token && isAvailable(found) ? found : null;
    });
    if (!hook)
      throw new HookNotFoundError(token);
    return withDefaults(hook);
  }
  async function list(params) {
    const resolveData = params.resolveData || DEFAULT_RESOLVE_DATA_OPTION;
    const sortOrder = params.pagination?.sortOrder ?? "asc";
    const limit = Math.max(1, params.pagination?.limit ?? 20);
    const clauses = [];
    const values = [];
    if (params.runId) {
      clauses.push("run_id = ?");
      values.push(params.runId);
    }
    const cursor = entityCursorClause(params.pagination?.cursor, sortOrder, "created_at", "hook_id");
    if (cursor) {
      clauses.push(cursor.sql);
      values.push(...cursor.params);
    }
    const direction = sortOrder === "asc" ? "ASC" : "DESC";
    const data = [];
    let hasMore = false;
    db.snapshot(() => {
      let offset = 0;
      const batch = Math.max(limit + 1, 100);
      while (true) {
        const rows = db.all(`SELECT doc FROM hooks ${clauses.length ? `WHERE ${clauses.join(" AND ")}` : ""}
           ORDER BY created_at ${direction}, hook_id ${direction} LIMIT ? OFFSET ?`, ...values, batch, offset);
        offset += rows.length;
        for (const row of rows) {
          const hook = decode(row.doc);
          if (!isAvailable(hook))
            continue;
          if (data.length === limit) {
            hasMore = true;
            break;
          }
          data.push(hook);
        }
        if (hasMore || rows.length < batch)
          break;
      }
    });
    const last = data.at(-1);
    return {
      data: data.map((hook) => filterHookData(hook, resolveData)),
      cursor: last ? entityCursor(last.createdAt, last.hookId) : null,
      hasMore
    };
  }
  return { get, getByToken, list };
}

// node_modules/.bun/@workflow+world-local@5.4.1+fd0131cfa2565288/node_modules/@workflow/world-local/dist/storage/runs-storage.js
function createRunsStorage(db, tag) {
  const store = new Store(db, tag);
  const get = (async (id, params) => {
    assertSafeEntityId("runId", id);
    const row = store.getRun(id);
    if (!row)
      throw new WorkflowRunNotFoundError(id);
    return filterRunData(row.run, params?.resolveData ?? DEFAULT_RESOLVE_DATA_OPTION);
  });
  return {
    get,
    /**
     * Long poll for a terminal status: reads the run, and while it is not
     * terminal waits for an in-process terminal signal or the short backstop
     * interval (a write from another process signals nothing here).
     */
    waitForTerminalStatus: (async (id, params) => {
      const deadline = Date.now() + (params?.timeoutMs ?? 0);
      while (true) {
        const run = await get(id, params);
        if (isTerminalWorkflowRunStatus(run.status))
          return run;
        const remainingMs = deadline - Date.now();
        if (remainingMs <= 0 || params?.signal?.aborted)
          return run;
        await waitForRunTerminalSignal(id, Math.min(remainingMs, RUN_STATUS_POLL_INTERVAL_MS), params?.signal);
      }
    }),
    getMany: (async (ids, params) => {
      const resolveData = params?.resolveData ?? DEFAULT_RESOLVE_DATA_OPTION;
      return ids.map((id) => {
        const row = store.getRun(id);
        return row ? filterRunData(row.run, resolveData) : null;
      });
    }),
    list: (async (params) => {
      const resolveData = params?.resolveData ?? DEFAULT_RESOLVE_DATA_OPTION;
      const sortOrder = params?.pagination?.sortOrder ?? "desc";
      const limit = Math.max(1, params?.pagination?.limit ?? 200);
      const clauses = [];
      const values = [];
      if (params?.ownTagOnly) {
        if (tag === void 0) {
          clauses.push("tag IS NULL");
        } else {
          clauses.push("tag = ?");
          values.push(tag);
        }
      }
      if (params?.workflowName) {
        clauses.push("workflow_name = ?");
        values.push(params.workflowName);
      }
      if (params?.status !== void 0) {
        const statuses = Array.isArray(params.status) ? params.status : [params.status];
        if (statuses.length === 0) {
          return { data: [], cursor: null, hasMore: false };
        }
        clauses.push(`status IN (${statuses.map(() => "?").join(", ")})`);
        values.push(...statuses);
      }
      const cursor = entityCursorClause(params?.pagination?.cursor, sortOrder, "created_at", "run_id");
      if (cursor) {
        clauses.push(cursor.sql);
        values.push(...cursor.params);
      }
      const direction = sortOrder === "asc" ? "ASC" : "DESC";
      const rows = db.all(`SELECT doc FROM runs ${clauses.length ? `WHERE ${clauses.join(" AND ")}` : ""}
         ORDER BY created_at ${direction}, run_id ${direction} LIMIT ?`, ...values, limit + 1);
      const hasMore = rows.length > limit;
      const data = (hasMore ? rows.slice(0, limit) : rows).map((row) => decode(row.doc));
      const last = data.at(-1);
      return {
        data: data.map((run) => filterRunData(run, resolveData)),
        cursor: last ? entityCursor(last.createdAt, last.runId) : null,
        hasMore
      };
    }),
    experimentalSetAttributes: async (runId, changes, options) => {
      assertSafeEntityId("runId", runId);
      return db.transactAsync(() => {
        const row = store.getRun(runId);
        if (!row)
          throw new WorkflowRunNotFoundError(runId);
        validateAttributeChanges(changes, {
          existingKeys: Object.keys(row.run.attributes ?? {}),
          allowReservedAttributes: options?.allowReservedAttributes
        });
        const attributes = applyAttributeChanges(row.run.attributes, changes);
        store.updateRun({ ...row.run, attributes, updatedAt: /* @__PURE__ */ new Date() });
        return { attributes };
      });
    }
  };
}

// node_modules/.bun/@workflow+world-local@5.4.1+fd0131cfa2565288/node_modules/@workflow/world-local/dist/storage/snapshots-storage.js
function createSnapshotsStorage(db) {
  return {
    async save(runId, data, metadata) {
      assertSafeEntityId("runId", runId);
      db.run(`INSERT INTO snapshots (run_id, envelope) VALUES (?, ?)
         ON CONFLICT (run_id) DO UPDATE SET envelope = excluded.envelope`, runId, encodeSnapshotEnvelope(metadata, data));
    },
    async load(runId) {
      assertSafeEntityId("runId", runId);
      const row = db.get("SELECT envelope FROM snapshots WHERE run_id = ?", runId);
      if (!row)
        return null;
      return decodeSnapshotEnvelope(new Uint8Array(row.envelope));
    },
    async delete(runId) {
      assertSafeEntityId("runId", runId);
      db.run("DELETE FROM snapshots WHERE run_id = ?", runId);
    }
  };
}

// node_modules/.bun/@workflow+world-local@5.4.1+fd0131cfa2565288/node_modules/@workflow/world-local/dist/storage/steps-storage.js
function createStepsStorage(db, tag) {
  const store = new Store(db, tag);
  return {
    get: (async (runId, stepId, params) => {
      assertSafeEntityId("runId", runId);
      assertSafeEntityId("stepId", stepId);
      const step = store.getStep(runId, stepId);
      if (!step) {
        throw new Error(`Step ${stepId} in run ${runId} not found`);
      }
      return filterStepData(step, params?.resolveData ?? DEFAULT_RESOLVE_DATA_OPTION);
    }),
    list: (async (params) => {
      assertSafeEntityId("runId", params.runId);
      const resolveData = params.resolveData ?? DEFAULT_RESOLVE_DATA_OPTION;
      const sortOrder = params.pagination?.sortOrder ?? "desc";
      const limit = Math.max(1, params.pagination?.limit ?? 20);
      const clauses = ["run_id = ?"];
      const values = [params.runId];
      const cursor = entityCursorClause(params.pagination?.cursor, sortOrder, "created_at", "step_id");
      if (cursor) {
        clauses.push(cursor.sql);
        values.push(...cursor.params);
      }
      const direction = sortOrder === "asc" ? "ASC" : "DESC";
      const rows = db.all(`SELECT doc FROM steps WHERE ${clauses.join(" AND ")}
         ORDER BY created_at ${direction}, step_id ${direction} LIMIT ?`, ...values, limit + 1);
      const hasMore = rows.length > limit;
      const data = (hasMore ? rows.slice(0, limit) : rows).map((row) => decode(row.doc));
      const last = data.at(-1);
      return {
        data: resolveData === "none" ? data.map((step) => filterStepData(step, "none")) : data,
        cursor: last ? entityCursor(last.createdAt, last.stepId) : null,
        hasMore
      };
    })
  };
}

// node_modules/.bun/@workflow+world-local@5.4.1+fd0131cfa2565288/node_modules/@workflow/world-local/dist/storage/index.js
function createStorage(basedir, tag) {
  const db = databaseFor(basedir);
  const runs = createRunsStorage(db, tag);
  const steps = createStepsStorage(db, tag);
  const events = createEventsStorage(db, tag);
  const hooks = createHooksStorage(db, tag);
  const snapshots = createSnapshotsStorage(db);
  return {
    runs: instrumentObject("world.runs", runs),
    steps: instrumentObject("world.steps", steps),
    events: instrumentObject("world.events", events),
    hooks: instrumentObject("world.hooks", hooks),
    experimental_snapshots: instrumentObject("world.experimental_snapshots", snapshots),
    clearCache: () => {
    }
  };
}

// node_modules/.bun/@workflow+world-local@5.4.1+fd0131cfa2565288/node_modules/@workflow/world-local/dist/streamer.js
import { EventEmitter as EventEmitter2 } from "node:events";
var POLL_INTERVAL_MS = 100;
var MAX_CONSECUTIVE_READ_FAILURES = 50;
var signals = globalSingleton("@workflow/world-local//streamSignals", 1, () => {
  const emitter2 = new EventEmitter2();
  emitter2.setMaxListeners(0);
  return { emitter: emitter2 };
});
function signalKey(db, name) {
  return `${db.file}\0${name}`;
}
function toBytes(chunk) {
  return typeof chunk === "string" ? new TextEncoder().encode(chunk) : chunk;
}
function createStreamer(basedir, tag) {
  const db = databaseFor(basedir);
  const turns = /* @__PURE__ */ new Map();
  function inTurn(name, fn) {
    const previous = turns.get(name) ?? Promise.resolve();
    const next = previous.catch(() => void 0).then(fn);
    turns.set(name, next);
    const forget = () => {
      if (turns.get(name) === next)
        turns.delete(name);
    };
    next.then(forget, forget);
    return next;
  }
  function lastRow(name) {
    const row = db.get("SELECT idx, eof FROM stream_chunks WHERE name = ? ORDER BY idx DESC LIMIT 1", name);
    return row ? { idx: Number(row.idx), eof: Number(row.eof) === 1 } : void 0;
  }
  async function append(runId, name, chunks, eof) {
    const appended = await db.transactAsync(() => {
      const last = lastRow(name);
      if (last?.eof)
        return false;
      let idx = last?.idx ?? 0;
      for (const chunk of chunks) {
        idx++;
        db.run("INSERT INTO stream_chunks (name, idx, run_id, tag, data, eof) VALUES (?, ?, ?, ?, ?, 0)", name, idx, runId, tag ?? null, chunk);
      }
      if (eof) {
        idx++;
        db.run("INSERT INTO stream_chunks (name, idx, run_id, tag, data, eof) VALUES (?, ?, ?, ?, NULL, 1)", name, idx, runId, tag ?? null);
      }
      return true;
    });
    if (appended)
      signals.emitter.emit(signalKey(db, name));
  }
  function rowsAfter(name, afterIdx, limit) {
    const rows = db.all(`SELECT idx, data, eof FROM stream_chunks WHERE name = ? AND idx > ? ORDER BY idx${limit === void 0 ? "" : " LIMIT ?"}`, name, afterIdx, ...limit === void 0 ? [] : [limit]);
    return rows.map((row) => ({
      idx: Number(row.idx),
      data: row.data ? new Uint8Array(row.data) : null,
      eof: Number(row.eof)
    }));
  }
  function info(name) {
    const last = lastRow(name);
    if (!last)
      return { count: 0, done: false };
    return {
      count: Math.max(0, last.eof ? last.idx - 1 : last.idx),
      done: last.eof
    };
  }
  return {
    clearCache() {
    },
    streams: {
      async write(_runId, name, chunk) {
        const bytes = toBytes(chunk);
        await inTurn(name, async () => {
          const runId = await _runId;
          await append(runId, name, [bytes], false);
        });
      },
      async writeMulti(_runId, name, chunks) {
        if (chunks.length === 0)
          return;
        const bytes = chunks.map(toBytes);
        await inTurn(name, async () => {
          const runId = await _runId;
          await append(runId, name, bytes, false);
        });
      },
      async close(_runId, name) {
        await inTurn(name, async () => {
          const runId = await _runId;
          if (info(name).done)
            return;
          await append(runId, name, [], true);
        });
      },
      async list(runId) {
        return db.all("SELECT DISTINCT name FROM stream_chunks WHERE run_id = ? ORDER BY name", runId).map((row) => row.name);
      },
      async getChunks(_runId, name, options) {
        const limit = options?.limit ?? 100;
        let startIndex = 0;
        if (options?.cursor) {
          try {
            startIndex = JSON.parse(Buffer.from(options.cursor, "base64").toString("utf-8")).i;
          } catch {
            startIndex = 0;
          }
        }
        const rows = rowsAfter(name, startIndex, limit + 1);
        const data = [];
        let done = false;
        let hasMore = false;
        for (const row of rows) {
          if (row.eof) {
            done = true;
            break;
          }
          if (data.length === limit) {
            hasMore = true;
            break;
          }
          data.push({ index: row.idx - 1, data: row.data ?? new Uint8Array() });
        }
        if (!done && !hasMore)
          done = info(name).done;
        return {
          data,
          cursor: hasMore ? Buffer.from(JSON.stringify({ i: startIndex + data.length })).toString("base64") : null,
          hasMore,
          done
        };
      },
      async getInfo(_runId, name) {
        const { count, done } = info(name);
        return { tailIndex: count - 1, done };
      },
      async get(_runId, name, startIndex = 0) {
        let teardown = () => {
        };
        let closed = false;
        return new ReadableStream({
          start(controller) {
            let resolvedStart = startIndex;
            if (typeof startIndex === "number" && startIndex < 0) {
              resolvedStart = Math.max(0, info(name).count + startIndex);
            }
            let lastIdx = resolvedStart;
            let reading = false;
            let failures = 0;
            let timer = null;
            const key = signalKey(db, name);
            const finish = () => {
              if (closed)
                return;
              closed = true;
              teardown();
              try {
                controller.close();
              } catch {
              }
            };
            const drain = () => {
              if (closed || reading)
                return;
              reading = true;
              try {
                for (const row of rowsAfter(name, lastIdx)) {
                  lastIdx = row.idx;
                  if (row.eof) {
                    finish();
                    return;
                  }
                  if (row.data && row.data.byteLength > 0) {
                    controller.enqueue(row.data);
                  }
                }
                failures = 0;
                const last = lastRow(name);
                if (last?.eof && last.idx <= lastIdx)
                  finish();
              } catch (error) {
                failures++;
                if (!closed && failures >= MAX_CONSECUTIVE_READ_FAILURES) {
                  closed = true;
                  teardown();
                  controller.error(error);
                }
              } finally {
                reading = false;
              }
            };
            teardown = () => {
              signals.emitter.off(key, drain);
              if (timer) {
                clearInterval(timer);
                timer = null;
              }
            };
            signals.emitter.on(key, drain);
            drain();
            if (!closed) {
              timer = setInterval(drain, POLL_INTERVAL_MS);
            }
          },
          cancel() {
            closed = true;
            teardown();
          }
        });
      }
    }
  };
}

// node_modules/.bun/@workflow+world-local@5.4.1+fd0131cfa2565288/node_modules/@workflow/world-local/dist/index.js
function createWorld(args) {
  const definedArgs = args ? Object.fromEntries(Object.entries(args).filter(([, value]) => value !== void 0)) : {};
  const mergedConfig = { ...config.value, ...definedArgs };
  warnIfRunningInVercelDeployment(mergedConfig.dataDir);
  const tag = mergedConfig.tag;
  const queueAuthKey = createQueueAuthKey(mergedConfig.dataDir, mergedConfig.queueAuthKey ?? "regenerate");
  const queue = createQueue(mergedConfig, {
    queueAuthKey,
    // Read on demand, once storage exists: only for an orchestrator message
    // that carries no spec version (see `Config.readUnstampedRunSpec`).
    ...mergedConfig.readUnstampedRunSpec !== false && {
      runSpecVersion: async (runId) => {
        try {
          const run = await storage.runs.get(runId, { resolveData: "none" });
          return run.specVersion;
        } catch {
          return void 0;
        }
      }
    }
  });
  const { clearCache: _clearStorageCache, ...storage } = createStorage(mergedConfig.dataDir, tag);
  const { clearCache: _clearStreamerCache, ...streamer } = createStreamer(mergedConfig.dataDir, tag);
  const recoverActiveRuns = resolveRecoverActiveRuns(mergedConfig);
  const capabilities = {
    hookRetention: { active: true },
    // `start({ experimental_hook })`: the start Hook's token, the run, its Hook and its
    // run_created commit in one transaction, or the refusal is recorded.
    atomicStartHook: { active: true },
    // Stored whole on the run record; no upload path, so `start()` always
    // sends the code inline.
    dynamicWorkflowCode: true,
    // `hook_received` writes sharing a `(runId, resumeId)` converge on one
    // event (the `hook_resumes` table).
    hookResumeDedup: true,
    // `createHook({ experimental_force: true })` takes a token over in one
    // transaction, writing the holder's `hook_disposed`.
    hookForceClaim: true,
    // The queue delivers a single-orchestrator run's orchestrator messages
    // one at a time (a per-run gate where they are sent and one where they
    // are handled, see queue.ts): with the fence, the two halves of the
    // single-writer guarantee. An in-band write is stored at its `occurredAt`.
    maxConcurrency: true,
    // The per-run in-band count is a column of the run's row, checked and
    // advanced in the write's transaction.
    inBandFence: true
  };
  return {
    // Spec 9 runs only on request (`WORKFLOW_SPEC_VERSION=9`), which needs
    // the in-band fence declared above; spec 8 otherwise.
    specVersion: mintedSpecVersion(process.env, {
      inBandFence: capabilities.inBandFence
    }),
    capabilities,
    // The queue, its handlers and `queueAuthMode: 'loopback'`; `close()` is
    // the World's own, below.
    ...queue,
    ...storage,
    ...instrumentObject("world.streams", {
      ...streamer,
      ...mergedConfig.streamFlushIntervalMs !== void 0 && {
        streamFlushIntervalMs: mergedConfig.streamFlushIntervalMs
      }
    }),
    async start() {
      await initDataDir(mergedConfig.dataDir);
      await queueAuthKey.written();
      if (!recoverActiveRuns) {
        return;
      }
      const releases = createReleasePipeline(storage);
      const recoveryRuns = {
        ...storage.runs,
        list: (async (params) => {
          const page = await storage.runs.list({ ...params, ownTagOnly: true });
          releases.prefetch(page.data.map((run) => run.runId));
          return page;
        })
      };
      const releaseThenEnqueue = async (queueName, message, opts) => {
        const { runId, runSpecVersion } = message;
        await releases.settle(runId);
        const sent = await queue.queue(queueName, message, opts);
        await wakeOpenWaits(queueName, runId, runSpecVersion);
        return sent;
      };
      const wakeOpenWaits = async (queueName, runId, runSpecVersion) => {
        const now = Date.now();
        for (const wait of openWaits(mergedConfig.dataDir, runId)) {
          const resumeAt = wait.resumeAt ? new Date(wait.resumeAt).getTime() : now;
          const delaySeconds = backstopWakeDelaySeconds(resumeAt, now);
          if (delaySeconds === void 0)
            continue;
          try {
            await queue.queue(queueName, {
              runId,
              ...runSpecVersion !== void 0 && { runSpecVersion },
              requestedAt: /* @__PURE__ */ new Date()
            }, {
              delaySeconds,
              idempotencyKey: `recovery-wait:${runId}:${wait.waitId}:${resumeAt}`
            });
          } catch (error) {
            console.warn(`[world-local] Failed to re-arm wait ${wait.waitId} of run ${runId}: ${error}`);
          }
        }
      };
      await reenqueueActiveRuns(recoveryRuns, releaseThenEnqueue, "world-local", void 0, { queueLost: true });
    },
    releaseOrphanedSteps(runId) {
      return releaseOrphanedSteps(storage, runId);
    },
    async close() {
      await queue.close();
      await queueAuthKey.current().catch(() => {
      });
      databaseFor(mergedConfig.dataDir).close();
    },
    async clear() {
      const db = databaseFor(mergedConfig.dataDir);
      await db.transactAsync(() => {
        if (tag === void 0) {
          for (const table of [
            "events",
            "steps",
            "waits",
            "hooks",
            "hook_disposals",
            "hook_tokens",
            "hook_resumes",
            "start_hook_rejections",
            "stream_chunks",
            "snapshots",
            "runs"
          ]) {
            db.run(`DELETE FROM ${table}`);
          }
          return;
        }
        const runs = "SELECT run_id FROM runs WHERE tag = ?";
        for (const table of [
          "events",
          "steps",
          "waits",
          "hook_disposals",
          "hook_resumes",
          "snapshots"
        ]) {
          db.run(`DELETE FROM ${table} WHERE run_id IN (${runs})`, tag);
        }
        db.run(`DELETE FROM hook_tokens WHERE run_id IN (${runs}) OR hook_id IN (SELECT hook_id FROM hooks WHERE tag = ?)`, tag, tag);
        db.run("DELETE FROM hooks WHERE tag = ?", tag);
        db.run("DELETE FROM start_hook_rejections WHERE tag = ?", tag);
        db.run("DELETE FROM stream_chunks WHERE tag = ?", tag);
        db.run("DELETE FROM runs WHERE tag = ?", tag);
      });
      await db.reclaimFreePages();
    }
  };
}
function openWaits(dataDir, runId) {
  return databaseFor(dataDir).all("SELECT doc FROM waits WHERE run_id = ?", runId).map((row) => decode(row.doc)).filter((wait) => wait.status === "waiting");
}

export {
  createWorld
};
