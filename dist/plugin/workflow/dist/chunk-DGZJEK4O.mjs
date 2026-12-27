import {createRequire as umpireBundleRequire} from "node:module"; var require=umpireBundleRequire(import.meta.url);
import {
  AfterCommitError,
  DEFAULT_RESOLVE_DATA_OPTION,
  ErrorType,
  HTTP_DEBUG_ENABLED,
  IncompleteFrameError,
  NetworkProtocolName,
  PeerService,
  ReplayEventObserverError,
  RpcMethod,
  RpcService,
  RpcSystem,
  StepId,
  StepLatencyOptimizations,
  StepStsoMs,
  V4_FRAME_CONTENT_TYPE,
  WorkflowClientVersion,
  WorkflowEventExpectedSeqInBand,
  WorkflowEventInBand,
  WorkflowEventType,
  WorkflowEventsTransport,
  WorkflowEventsTransportFallback,
  WorkflowRunId,
  WorkflowStepStartMode,
  WorkflowStepStartOwnerStamped,
  WorkflowStreamName,
  WorkflowStreamOperation,
  WorkflowStreamStartIndex,
  WorkflowWsReplyParts,
  WorkflowWsRequestId,
  WorkflowWsRequestParts,
  WorkflowWsUrl,
  createThrottleWaiter,
  decode,
  decodeFrame,
  decodeFrames,
  describeTransportFailure,
  deserializeError,
  encode,
  encodeFrame,
  errorForResponse,
  getDeadline,
  getDispatcher,
  getEventsDispatcher,
  getHeaders,
  getHttpConfig,
  getHttpUrl,
  getQueueDispatcher,
  getRequestTimeoutMs,
  getSpanKind,
  getStreamCloseDispatcher,
  getStreamDispatcher,
  getTraceContextHeaders,
  getTransientTransportCode,
  getVercelDiagnostics,
  headersToRecord,
  httpLog,
  inBandCounter,
  injectTraceContextIntoHeaders,
  instrumentedFetch,
  isWsEventsTransportEnabled,
  isWsEventsTransportEnabledForWorkflow,
  isWsEventsTransportPossible,
  isWsEventsTransportStrict,
  isWsStreamsTransportEnabled,
  makeRequest,
  noteEventsTransportOutcome,
  parseRetryAfter,
  recordClientSpanStatus,
  recordInBandRefusal,
  resolveClientEnvironment,
  resolveVercelApiToken,
  trace,
  version,
  withEventPostRetry,
  withHttpClientSpan,
  wsMaxMessageBytes
} from "./chunk-XVHPKSQ7.mjs";
import {
  HookFound,
  HookId,
  HookLookupResult,
  HookResumeCommitted,
  HookToken,
  HookWakePublished,
  MessagingBatchMessageCount,
  MessagingDestinationName,
  MessagingMessageId,
  MessagingOperationType,
  MessagingSystem,
  PeerService as PeerService2,
  QueueOverheadMs,
  RpcMethod as RpcMethod2,
  RpcService as RpcService2,
  RpcSystem as RpcSystem2,
  SerializationFormat,
  WEBHOOK_RESPONSE_WRITABLE,
  WorkflowEventsCount,
  WorkflowEventsLimit,
  WorkflowEventsLoadStoppedAtLimit,
  WorkflowEventsPagesLoaded,
  WorkflowName,
  WorkflowReplayLoadSource,
  WorkflowRunId as WorkflowRunId2,
  assertWorldSupportsRuntimeProtocol,
  bytesToBase64,
  decodeRunPublicKey,
  dehydrateStepReturnValue,
  deriveRunKeyPair,
  deriveRunPayloadKeys,
  getSpanKind as getSpanKind2,
  getWorldLazy,
  hydrateStepArguments,
  importKey,
  linkToTraceCarrier,
  runtimeLogger,
  sealTo,
  trace as trace2
} from "./chunk-FEWKVFKU.mjs";
import {
  createWorld
} from "./chunk-YZHGATMJ.mjs";
import {
  require_dist,
  require_undici
} from "./chunk-NHJLXNSZ.mjs";
import {
  ANALYTICS_EVENTS_GET_MANY_LIMIT,
  ANALYTICS_MAX_ATTRIBUTE_FILTERS,
  ANALYTICS_PAGE_LIMIT,
  ANALYTICS_RUN_SCOPED_PAGE_LIMIT,
  ATTRIBUTE_KEY_MAX_LENGTH,
  ATTRIBUTE_VALUE_MAX_BYTES,
  AnalyticsAttributeKeySchema,
  AnalyticsEventSchema,
  AnalyticsHookSchema,
  AnalyticsRunSchema,
  AnalyticsStepSchema,
  AnalyticsWaitSchema,
  AttributeKeySchema,
  AttributeValidationError,
  AttributeValueSchema,
  BulkCancelWorkflowRunsRequestSchema,
  BulkCancelWorkflowRunsResultSchema,
  CorruptedEventLogError,
  ERROR_SLUGS,
  EntityConflictError,
  EventSchema,
  EventTypeSchema,
  FIRST_EVENT_SLOT,
  HOOK_RESUME_DEDUP_VERSION,
  HOOK_RESUME_INPUT_VERSION,
  HealthCheckPayloadSchema,
  HookForceClaimedError,
  HookNotFoundError,
  HookSchema,
  IN_BAND_SUPERSEDED_CODE,
  InBandSupersededError,
  MessageId,
  PaginatedResponseSchema,
  PreconditionFailedError,
  QueuePayloadSchema,
  ROOT_RUN_ID_ATTRIBUTE,
  RUN_ERROR_CODES,
  RunExpiredError,
  SPEC_VERSION_CURRENT,
  SPEC_VERSION_LEGACY,
  SPEC_VERSION_MAX_SUPPORTED,
  SPEC_VERSION_SINGLE_ORCHESTRATOR,
  SPEC_VERSION_SUPPORTS_CBOR_QUEUE_TRANSPORT,
  SPEC_VERSION_SUPPORTS_COMPRESSION,
  SPEC_VERSION_SUPPORTS_HOOK_FORCE_CLAIM,
  START_HOOK_ADMISSION_REJECTED,
  START_HOOK_WIRE_CODES,
  SerializedDataSchema,
  StepSchema,
  StreamError,
  StreamExpiredError,
  StructuredErrorSchema,
  ThrottleError,
  TooEarlyError,
  ValidQueueName,
  WaitSchema,
  WorkflowInvokePayloadSchema,
  WorkflowRunBaseSchema,
  WorkflowRunNotFoundError,
  WorkflowRunSchema,
  WorkflowRuntimeError,
  WorkflowWorldError,
  applyAttributeChanges,
  array,
  decodeSnapshotEnvelope,
  encodeSnapshotEnvelope,
  entityResolveData,
  envNumber,
  eventIdToSlot,
  external_exports,
  getEventDataPayloadField,
  getQueueTopicPrefix,
  globalSingleton,
  isHookEventRequiringExistence,
  isLegacySpecVersion,
  isRunCreationEvent,
  isSealedNoopEvent,
  isSingleOrchestratorMessage,
  isTerminalWorkflowRunStatus,
  isVercelWorldTarget,
  mintedSpecVersion,
  monotonicFactory,
  object,
  orchestratorRunIdOf,
  parseQueueName,
  parseWorldCapabilities,
  readRunRetention,
  requireEventSlot,
  resolveQueueNamespace,
  resolveWorkflowTargetWorld,
  singleOrchestratorContinuationPayload,
  slotToEventId,
  string,
  validateAttributeEventDataSize,
  validateUlidTimestamp
} from "./chunk-QBANBNIP.mjs";
import {
  __commonJS,
  __toESM
} from "./chunk-BEEX3Q4J.mjs";

// node_modules/.bun/semver@7.8.6/node_modules/semver/internal/constants.js
var require_constants = __commonJS({
  "node_modules/.bun/semver@7.8.6/node_modules/semver/internal/constants.js"(exports, module) {
    "use strict";
    var SEMVER_SPEC_VERSION = "2.0.0";
    var MAX_LENGTH = 256;
    var MAX_SAFE_INTEGER = Number.MAX_SAFE_INTEGER || /* istanbul ignore next */
    9007199254740991;
    var MAX_SAFE_COMPONENT_LENGTH = 16;
    var MAX_SAFE_BUILD_LENGTH = MAX_LENGTH - 6;
    var WHITESPACE_CHARACTERS = [
      "	",
      "\n",
      "\v",
      "\f",
      "\r",
      " ",
      "\xA0",
      "\u1680",
      "\u2000",
      "\u2001",
      "\u2002",
      "\u2003",
      "\u2004",
      "\u2005",
      "\u2006",
      "\u2007",
      "\u2008",
      "\u2009",
      "\u200A",
      "\u2028",
      "\u2029",
      "\u202F",
      "\u205F",
      "\u3000",
      "\uFEFF"
    ];
    var RELEASE_TYPES = [
      "major",
      "premajor",
      "minor",
      "preminor",
      "patch",
      "prepatch",
      "prerelease"
    ];
    module.exports = {
      MAX_LENGTH,
      MAX_SAFE_COMPONENT_LENGTH,
      MAX_SAFE_BUILD_LENGTH,
      MAX_SAFE_INTEGER,
      WHITESPACE_CHARACTERS,
      RELEASE_TYPES,
      SEMVER_SPEC_VERSION,
      FLAG_INCLUDE_PRERELEASE: 1,
      FLAG_LOOSE: 2
    };
  }
});

// node_modules/.bun/semver@7.8.6/node_modules/semver/internal/debug.js
var require_debug = __commonJS({
  "node_modules/.bun/semver@7.8.6/node_modules/semver/internal/debug.js"(exports, module) {
    "use strict";
    var debug = typeof process === "object" && process.env && process.env.NODE_DEBUG && /\bsemver\b/i.test(process.env.NODE_DEBUG) ? (...args) => console.error("SEMVER", ...args) : () => {
    };
    module.exports = debug;
  }
});

// node_modules/.bun/semver@7.8.6/node_modules/semver/internal/re.js
var require_re = __commonJS({
  "node_modules/.bun/semver@7.8.6/node_modules/semver/internal/re.js"(exports, module) {
    "use strict";
    var {
      MAX_SAFE_COMPONENT_LENGTH,
      MAX_SAFE_BUILD_LENGTH,
      MAX_LENGTH
    } = require_constants();
    var debug = require_debug();
    exports = module.exports = {};
    var re = exports.re = [];
    var safeRe = exports.safeRe = [];
    var src = exports.src = [];
    var safeSrc = exports.safeSrc = [];
    var t = exports.t = {};
    var R = 0;
    var LETTERDASHNUMBER = "[a-zA-Z0-9-]";
    var safeRegexReplacements = [
      ["\\s", 1],
      ["\\d", MAX_LENGTH],
      [LETTERDASHNUMBER, MAX_SAFE_BUILD_LENGTH]
    ];
    var makeSafeRegex = (value) => {
      for (const [token, max] of safeRegexReplacements) {
        value = value.split(`${token}*`).join(`${token}{0,${max}}`).split(`${token}+`).join(`${token}{1,${max}}`);
      }
      return value;
    };
    var createToken = (name, value, isGlobal) => {
      const safe = makeSafeRegex(value);
      const index = R++;
      debug(name, index, value);
      t[name] = index;
      src[index] = value;
      safeSrc[index] = safe;
      re[index] = new RegExp(value, isGlobal ? "g" : void 0);
      safeRe[index] = new RegExp(safe, isGlobal ? "g" : void 0);
    };
    createToken("NUMERICIDENTIFIER", "0|[1-9]\\d*");
    createToken("NUMERICIDENTIFIERLOOSE", "\\d+");
    createToken("NONNUMERICIDENTIFIER", `\\d*[a-zA-Z-]${LETTERDASHNUMBER}*`);
    createToken("MAINVERSION", `(${src[t.NUMERICIDENTIFIER]})\\.(${src[t.NUMERICIDENTIFIER]})\\.(${src[t.NUMERICIDENTIFIER]})`);
    createToken("MAINVERSIONLOOSE", `(${src[t.NUMERICIDENTIFIERLOOSE]})\\.(${src[t.NUMERICIDENTIFIERLOOSE]})\\.(${src[t.NUMERICIDENTIFIERLOOSE]})`);
    createToken("PRERELEASEIDENTIFIER", `(?:${src[t.NONNUMERICIDENTIFIER]}|${src[t.NUMERICIDENTIFIER]})`);
    createToken("PRERELEASEIDENTIFIERLOOSE", `(?:${src[t.NONNUMERICIDENTIFIER]}|${src[t.NUMERICIDENTIFIERLOOSE]})`);
    createToken("PRERELEASE", `(?:-(${src[t.PRERELEASEIDENTIFIER]}(?:\\.${src[t.PRERELEASEIDENTIFIER]})*))`);
    createToken("PRERELEASELOOSE", `(?:-?(${src[t.PRERELEASEIDENTIFIERLOOSE]}(?:\\.${src[t.PRERELEASEIDENTIFIERLOOSE]})*))`);
    createToken("BUILDIDENTIFIER", `${LETTERDASHNUMBER}+`);
    createToken("BUILD", `(?:\\+(${src[t.BUILDIDENTIFIER]}(?:\\.${src[t.BUILDIDENTIFIER]})*))`);
    createToken("FULLPLAIN", `v?${src[t.MAINVERSION]}${src[t.PRERELEASE]}?${src[t.BUILD]}?`);
    createToken("FULL", `^${src[t.FULLPLAIN]}$`);
    createToken("LOOSEPLAIN", `[v=\\s]*${src[t.MAINVERSIONLOOSE]}${src[t.PRERELEASELOOSE]}?${src[t.BUILD]}?`);
    createToken("LOOSE", `^${src[t.LOOSEPLAIN]}$`);
    createToken("GTLT", "((?:<|>)?=?)");
    createToken("XRANGEIDENTIFIERLOOSE", `${src[t.NUMERICIDENTIFIERLOOSE]}|x|X|\\*`);
    createToken("XRANGEIDENTIFIER", `${src[t.NUMERICIDENTIFIER]}|x|X|\\*`);
    createToken("XRANGEPLAIN", `[v=\\s]*(${src[t.XRANGEIDENTIFIER]})(?:\\.(${src[t.XRANGEIDENTIFIER]})(?:\\.(${src[t.XRANGEIDENTIFIER]})(?:${src[t.PRERELEASE]})?${src[t.BUILD]}?)?)?`);
    createToken("XRANGEPLAINLOOSE", `[v=\\s]*(${src[t.XRANGEIDENTIFIERLOOSE]})(?:\\.(${src[t.XRANGEIDENTIFIERLOOSE]})(?:\\.(${src[t.XRANGEIDENTIFIERLOOSE]})(?:${src[t.PRERELEASELOOSE]})?${src[t.BUILD]}?)?)?`);
    createToken("XRANGE", `^${src[t.GTLT]}\\s*${src[t.XRANGEPLAIN]}$`);
    createToken("XRANGELOOSE", `^${src[t.GTLT]}\\s*${src[t.XRANGEPLAINLOOSE]}$`);
    createToken("COERCEPLAIN", `${"(^|[^\\d])(\\d{1,"}${MAX_SAFE_COMPONENT_LENGTH}})(?:\\.(\\d{1,${MAX_SAFE_COMPONENT_LENGTH}}))?(?:\\.(\\d{1,${MAX_SAFE_COMPONENT_LENGTH}}))?`);
    createToken("COERCE", `${src[t.COERCEPLAIN]}(?:$|[^\\d])`);
    createToken("COERCEFULL", src[t.COERCEPLAIN] + `(?:${src[t.PRERELEASE]})?(?:${src[t.BUILD]})?(?:$|[^\\d])`);
    createToken("COERCERTL", src[t.COERCE], true);
    createToken("COERCERTLFULL", src[t.COERCEFULL], true);
    createToken("LONETILDE", "(?:~>?)");
    createToken("TILDETRIM", `(\\s*)${src[t.LONETILDE]}\\s+`, true);
    exports.tildeTrimReplace = "$1~";
    createToken("TILDE", `^${src[t.LONETILDE]}${src[t.XRANGEPLAIN]}$`);
    createToken("TILDELOOSE", `^${src[t.LONETILDE]}${src[t.XRANGEPLAINLOOSE]}$`);
    createToken("LONECARET", "(?:\\^)");
    createToken("CARETTRIM", `(\\s*)${src[t.LONECARET]}\\s+`, true);
    exports.caretTrimReplace = "$1^";
    createToken("CARET", `^${src[t.LONECARET]}${src[t.XRANGEPLAIN]}$`);
    createToken("CARETLOOSE", `^${src[t.LONECARET]}${src[t.XRANGEPLAINLOOSE]}$`);
    createToken("COMPARATORLOOSE", `^${src[t.GTLT]}\\s*(${src[t.LOOSEPLAIN]})$|^$`);
    createToken("COMPARATOR", `^${src[t.GTLT]}\\s*(${src[t.FULLPLAIN]})$|^$`);
    createToken("COMPARATORTRIM", `(\\s*)${src[t.GTLT]}\\s*(${src[t.LOOSEPLAIN]}|${src[t.XRANGEPLAIN]})`, true);
    exports.comparatorTrimReplace = "$1$2$3";
    createToken("HYPHENRANGE", `^\\s*(${src[t.XRANGEPLAIN]})\\s+-\\s+(${src[t.XRANGEPLAIN]})\\s*$`);
    createToken("HYPHENRANGELOOSE", `^\\s*(${src[t.XRANGEPLAINLOOSE]})\\s+-\\s+(${src[t.XRANGEPLAINLOOSE]})\\s*$`);
    createToken("STAR", "(<|>)?=?\\s*\\*");
    createToken("GTE0", "^\\s*>=\\s*0\\.0\\.0\\s*$");
    createToken("GTE0PRE", "^\\s*>=\\s*0\\.0\\.0-0\\s*$");
  }
});

// node_modules/.bun/semver@7.8.6/node_modules/semver/internal/parse-options.js
var require_parse_options = __commonJS({
  "node_modules/.bun/semver@7.8.6/node_modules/semver/internal/parse-options.js"(exports, module) {
    "use strict";
    var looseOption = Object.freeze({ loose: true });
    var emptyOpts = Object.freeze({});
    var parseOptions = (options) => {
      if (!options) {
        return emptyOpts;
      }
      if (typeof options !== "object") {
        return looseOption;
      }
      return options;
    };
    module.exports = parseOptions;
  }
});

// node_modules/.bun/semver@7.8.6/node_modules/semver/internal/identifiers.js
var require_identifiers = __commonJS({
  "node_modules/.bun/semver@7.8.6/node_modules/semver/internal/identifiers.js"(exports, module) {
    "use strict";
    var numeric2 = /^[0-9]+$/;
    var compareIdentifiers = (a, b) => {
      if (typeof a === "number" && typeof b === "number") {
        return a === b ? 0 : a < b ? -1 : 1;
      }
      const anum = numeric2.test(a);
      const bnum = numeric2.test(b);
      if (anum && bnum) {
        a = +a;
        b = +b;
      }
      return a === b ? 0 : anum && !bnum ? -1 : bnum && !anum ? 1 : a < b ? -1 : 1;
    };
    var rcompareIdentifiers = (a, b) => compareIdentifiers(b, a);
    module.exports = {
      compareIdentifiers,
      rcompareIdentifiers
    };
  }
});

// node_modules/.bun/semver@7.8.6/node_modules/semver/classes/semver.js
var require_semver = __commonJS({
  "node_modules/.bun/semver@7.8.6/node_modules/semver/classes/semver.js"(exports, module) {
    "use strict";
    var debug = require_debug();
    var { MAX_LENGTH, MAX_SAFE_INTEGER } = require_constants();
    var { safeRe: re, t } = require_re();
    var parseOptions = require_parse_options();
    var { compareIdentifiers } = require_identifiers();
    var isPrereleaseIdentifier = (prerelease, identifier) => {
      const identifiers = identifier.split(".");
      if (identifiers.length > prerelease.length) {
        return false;
      }
      for (let i = 0; i < identifiers.length; i++) {
        if (compareIdentifiers(prerelease[i], identifiers[i]) !== 0) {
          return false;
        }
      }
      return true;
    };
    var SemVer = class _SemVer {
      constructor(version3, options) {
        options = parseOptions(options);
        if (version3 instanceof _SemVer) {
          if (version3.loose === !!options.loose && version3.includePrerelease === !!options.includePrerelease) {
            return version3;
          } else {
            version3 = version3.version;
          }
        } else if (typeof version3 !== "string") {
          throw new TypeError(`Invalid version. Must be a string. Got type "${typeof version3}".`);
        }
        if (version3.length > MAX_LENGTH) {
          throw new TypeError(
            `version is longer than ${MAX_LENGTH} characters`
          );
        }
        debug("SemVer", version3, options);
        this.options = options;
        this.loose = !!options.loose;
        this.includePrerelease = !!options.includePrerelease;
        const m = version3.trim().match(options.loose ? re[t.LOOSE] : re[t.FULL]);
        if (!m) {
          throw new TypeError(`Invalid Version: ${version3}`);
        }
        this.raw = version3;
        this.major = +m[1];
        this.minor = +m[2];
        this.patch = +m[3];
        if (this.major > MAX_SAFE_INTEGER || this.major < 0) {
          throw new TypeError("Invalid major version");
        }
        if (this.minor > MAX_SAFE_INTEGER || this.minor < 0) {
          throw new TypeError("Invalid minor version");
        }
        if (this.patch > MAX_SAFE_INTEGER || this.patch < 0) {
          throw new TypeError("Invalid patch version");
        }
        if (!m[4]) {
          this.prerelease = [];
        } else {
          this.prerelease = m[4].split(".").map((id) => {
            if (/^[0-9]+$/.test(id)) {
              const num = +id;
              if (num >= 0 && num < MAX_SAFE_INTEGER) {
                return num;
              }
            }
            return id;
          });
        }
        this.build = m[5] ? m[5].split(".") : [];
        this.format();
      }
      format() {
        this.version = `${this.major}.${this.minor}.${this.patch}`;
        if (this.prerelease.length) {
          this.version += `-${this.prerelease.join(".")}`;
        }
        return this.version;
      }
      toString() {
        return this.version;
      }
      compare(other) {
        debug("SemVer.compare", this.version, this.options, other);
        if (!(other instanceof _SemVer)) {
          if (typeof other === "string" && other === this.version) {
            return 0;
          }
          other = new _SemVer(other, this.options);
        }
        if (other.version === this.version) {
          return 0;
        }
        return this.compareMain(other) || this.comparePre(other);
      }
      compareMain(other) {
        if (!(other instanceof _SemVer)) {
          other = new _SemVer(other, this.options);
        }
        if (this.major < other.major) {
          return -1;
        }
        if (this.major > other.major) {
          return 1;
        }
        if (this.minor < other.minor) {
          return -1;
        }
        if (this.minor > other.minor) {
          return 1;
        }
        if (this.patch < other.patch) {
          return -1;
        }
        if (this.patch > other.patch) {
          return 1;
        }
        return 0;
      }
      comparePre(other) {
        if (!(other instanceof _SemVer)) {
          other = new _SemVer(other, this.options);
        }
        if (this.prerelease.length && !other.prerelease.length) {
          return -1;
        } else if (!this.prerelease.length && other.prerelease.length) {
          return 1;
        } else if (!this.prerelease.length && !other.prerelease.length) {
          return 0;
        }
        let i = 0;
        do {
          const a = this.prerelease[i];
          const b = other.prerelease[i];
          debug("prerelease compare", i, a, b);
          if (a === void 0 && b === void 0) {
            return 0;
          } else if (b === void 0) {
            return 1;
          } else if (a === void 0) {
            return -1;
          } else if (a === b) {
            continue;
          } else {
            return compareIdentifiers(a, b);
          }
        } while (++i);
      }
      compareBuild(other) {
        if (!(other instanceof _SemVer)) {
          other = new _SemVer(other, this.options);
        }
        let i = 0;
        do {
          const a = this.build[i];
          const b = other.build[i];
          debug("build compare", i, a, b);
          if (a === void 0 && b === void 0) {
            return 0;
          } else if (b === void 0) {
            return 1;
          } else if (a === void 0) {
            return -1;
          } else if (a === b) {
            continue;
          } else {
            return compareIdentifiers(a, b);
          }
        } while (++i);
      }
      // preminor will bump the version up to the next minor release, and immediately
      // down to pre-release. premajor and prepatch work the same way.
      inc(release2, identifier, identifierBase) {
        if (release2.startsWith("pre")) {
          if (!identifier && identifierBase === false) {
            throw new Error("invalid increment argument: identifier is empty");
          }
          if (identifier) {
            const match2 = `-${identifier}`.match(this.options.loose ? re[t.PRERELEASELOOSE] : re[t.PRERELEASE]);
            if (!match2 || match2[1] !== identifier) {
              throw new Error(`invalid identifier: ${identifier}`);
            }
          }
        }
        switch (release2) {
          case "premajor":
            this.prerelease.length = 0;
            this.patch = 0;
            this.minor = 0;
            this.major++;
            this.inc("pre", identifier, identifierBase);
            break;
          case "preminor":
            this.prerelease.length = 0;
            this.patch = 0;
            this.minor++;
            this.inc("pre", identifier, identifierBase);
            break;
          case "prepatch":
            this.prerelease.length = 0;
            this.inc("patch", identifier, identifierBase);
            this.inc("pre", identifier, identifierBase);
            break;
          // If the input is a non-prerelease version, this acts the same as
          // prepatch.
          case "prerelease":
            if (this.prerelease.length === 0) {
              this.inc("patch", identifier, identifierBase);
            }
            this.inc("pre", identifier, identifierBase);
            break;
          case "release":
            if (this.prerelease.length === 0) {
              throw new Error(`version ${this.raw} is not a prerelease`);
            }
            this.prerelease.length = 0;
            break;
          case "major":
            if (this.minor !== 0 || this.patch !== 0 || this.prerelease.length === 0) {
              this.major++;
            }
            this.minor = 0;
            this.patch = 0;
            this.prerelease = [];
            break;
          case "minor":
            if (this.patch !== 0 || this.prerelease.length === 0) {
              this.minor++;
            }
            this.patch = 0;
            this.prerelease = [];
            break;
          case "patch":
            if (this.prerelease.length === 0) {
              this.patch++;
            }
            this.prerelease = [];
            break;
          // This probably shouldn't be used publicly.
          // 1.0.0 'pre' would become 1.0.0-0 which is the wrong direction.
          case "pre": {
            const base = Number(identifierBase) ? 1 : 0;
            if (this.prerelease.length === 0) {
              this.prerelease = [base];
            } else {
              let i = this.prerelease.length;
              while (--i >= 0) {
                if (typeof this.prerelease[i] === "number") {
                  this.prerelease[i]++;
                  i = -2;
                }
              }
              if (i === -1) {
                if (identifier === this.prerelease.join(".") && identifierBase === false) {
                  throw new Error("invalid increment argument: identifier already exists");
                }
                this.prerelease.push(base);
              }
            }
            if (identifier) {
              let prerelease = [identifier, base];
              if (identifierBase === false) {
                prerelease = [identifier];
              }
              if (isPrereleaseIdentifier(this.prerelease, identifier)) {
                const prereleaseBase = this.prerelease[identifier.split(".").length];
                if (isNaN(prereleaseBase)) {
                  this.prerelease = prerelease;
                }
              } else {
                this.prerelease = prerelease;
              }
            }
            break;
          }
          default:
            throw new Error(`invalid increment argument: ${release2}`);
        }
        this.raw = this.format();
        if (this.build.length) {
          this.raw += `+${this.build.join(".")}`;
        }
        return this;
      }
    };
    module.exports = SemVer;
  }
});

// node_modules/.bun/semver@7.8.6/node_modules/semver/functions/parse.js
var require_parse = __commonJS({
  "node_modules/.bun/semver@7.8.6/node_modules/semver/functions/parse.js"(exports, module) {
    "use strict";
    var SemVer = require_semver();
    var parse = (version3, options, throwErrors = false) => {
      if (version3 instanceof SemVer) {
        return version3;
      }
      try {
        return new SemVer(version3, options);
      } catch (er) {
        if (!throwErrors) {
          return null;
        }
        throw er;
      }
    };
    module.exports = parse;
  }
});

// node_modules/.bun/semver@7.8.6/node_modules/semver/functions/valid.js
var require_valid = __commonJS({
  "node_modules/.bun/semver@7.8.6/node_modules/semver/functions/valid.js"(exports, module) {
    "use strict";
    var parse = require_parse();
    var valid = (version3, options) => {
      const v = parse(version3, options);
      return v ? v.version : null;
    };
    module.exports = valid;
  }
});

// node_modules/.bun/semver@7.8.6/node_modules/semver/functions/clean.js
var require_clean = __commonJS({
  "node_modules/.bun/semver@7.8.6/node_modules/semver/functions/clean.js"(exports, module) {
    "use strict";
    var parse = require_parse();
    var clean = (version3, options) => {
      const s = parse(version3.trim().replace(/^[=v]+/, ""), options);
      return s ? s.version : null;
    };
    module.exports = clean;
  }
});

// node_modules/.bun/semver@7.8.6/node_modules/semver/functions/inc.js
var require_inc = __commonJS({
  "node_modules/.bun/semver@7.8.6/node_modules/semver/functions/inc.js"(exports, module) {
    "use strict";
    var SemVer = require_semver();
    var inc = (version3, release2, options, identifier, identifierBase) => {
      if (typeof options === "string") {
        identifierBase = identifier;
        identifier = options;
        options = void 0;
      }
      try {
        return new SemVer(
          version3 instanceof SemVer ? version3.version : version3,
          options
        ).inc(release2, identifier, identifierBase).version;
      } catch (er) {
        return null;
      }
    };
    module.exports = inc;
  }
});

// node_modules/.bun/semver@7.8.6/node_modules/semver/functions/diff.js
var require_diff = __commonJS({
  "node_modules/.bun/semver@7.8.6/node_modules/semver/functions/diff.js"(exports, module) {
    "use strict";
    var parse = require_parse();
    var diff = (version1, version22) => {
      const v1 = parse(version1, null, true);
      const v2 = parse(version22, null, true);
      const comparison = v1.compare(v2);
      if (comparison === 0) {
        return null;
      }
      const v1Higher = comparison > 0;
      const highVersion = v1Higher ? v1 : v2;
      const lowVersion = v1Higher ? v2 : v1;
      const highHasPre = !!highVersion.prerelease.length;
      const lowHasPre = !!lowVersion.prerelease.length;
      if (lowHasPre && !highHasPre) {
        if (!lowVersion.patch && !lowVersion.minor) {
          return "major";
        }
        if (lowVersion.compareMain(highVersion) === 0) {
          if (lowVersion.minor && !lowVersion.patch) {
            return "minor";
          }
          return "patch";
        }
      }
      const prefix2 = highHasPre ? "pre" : "";
      if (v1.major !== v2.major) {
        return prefix2 + "major";
      }
      if (v1.minor !== v2.minor) {
        return prefix2 + "minor";
      }
      if (v1.patch !== v2.patch) {
        return prefix2 + "patch";
      }
      return "prerelease";
    };
    module.exports = diff;
  }
});

// node_modules/.bun/semver@7.8.6/node_modules/semver/functions/major.js
var require_major = __commonJS({
  "node_modules/.bun/semver@7.8.6/node_modules/semver/functions/major.js"(exports, module) {
    "use strict";
    var SemVer = require_semver();
    var major = (a, loose) => new SemVer(a, loose).major;
    module.exports = major;
  }
});

// node_modules/.bun/semver@7.8.6/node_modules/semver/functions/minor.js
var require_minor = __commonJS({
  "node_modules/.bun/semver@7.8.6/node_modules/semver/functions/minor.js"(exports, module) {
    "use strict";
    var SemVer = require_semver();
    var minor = (a, loose) => new SemVer(a, loose).minor;
    module.exports = minor;
  }
});

// node_modules/.bun/semver@7.8.6/node_modules/semver/functions/patch.js
var require_patch = __commonJS({
  "node_modules/.bun/semver@7.8.6/node_modules/semver/functions/patch.js"(exports, module) {
    "use strict";
    var SemVer = require_semver();
    var patch = (a, loose) => new SemVer(a, loose).patch;
    module.exports = patch;
  }
});

// node_modules/.bun/semver@7.8.6/node_modules/semver/functions/prerelease.js
var require_prerelease = __commonJS({
  "node_modules/.bun/semver@7.8.6/node_modules/semver/functions/prerelease.js"(exports, module) {
    "use strict";
    var parse = require_parse();
    var prerelease = (version3, options) => {
      const parsed = parse(version3, options);
      return parsed && parsed.prerelease.length ? parsed.prerelease : null;
    };
    module.exports = prerelease;
  }
});

// node_modules/.bun/semver@7.8.6/node_modules/semver/functions/compare.js
var require_compare = __commonJS({
  "node_modules/.bun/semver@7.8.6/node_modules/semver/functions/compare.js"(exports, module) {
    "use strict";
    var SemVer = require_semver();
    var compare = (a, b, loose) => new SemVer(a, loose).compare(new SemVer(b, loose));
    module.exports = compare;
  }
});

// node_modules/.bun/semver@7.8.6/node_modules/semver/functions/rcompare.js
var require_rcompare = __commonJS({
  "node_modules/.bun/semver@7.8.6/node_modules/semver/functions/rcompare.js"(exports, module) {
    "use strict";
    var compare = require_compare();
    var rcompare = (a, b, loose) => compare(b, a, loose);
    module.exports = rcompare;
  }
});

// node_modules/.bun/semver@7.8.6/node_modules/semver/functions/compare-loose.js
var require_compare_loose = __commonJS({
  "node_modules/.bun/semver@7.8.6/node_modules/semver/functions/compare-loose.js"(exports, module) {
    "use strict";
    var compare = require_compare();
    var compareLoose = (a, b) => compare(a, b, true);
    module.exports = compareLoose;
  }
});

// node_modules/.bun/semver@7.8.6/node_modules/semver/functions/compare-build.js
var require_compare_build = __commonJS({
  "node_modules/.bun/semver@7.8.6/node_modules/semver/functions/compare-build.js"(exports, module) {
    "use strict";
    var SemVer = require_semver();
    var compareBuild = (a, b, loose) => {
      const versionA = new SemVer(a, loose);
      const versionB = new SemVer(b, loose);
      return versionA.compare(versionB) || versionA.compareBuild(versionB);
    };
    module.exports = compareBuild;
  }
});

// node_modules/.bun/semver@7.8.6/node_modules/semver/functions/sort.js
var require_sort = __commonJS({
  "node_modules/.bun/semver@7.8.6/node_modules/semver/functions/sort.js"(exports, module) {
    "use strict";
    var compareBuild = require_compare_build();
    var sort = (list, loose) => list.sort((a, b) => compareBuild(a, b, loose));
    module.exports = sort;
  }
});

// node_modules/.bun/semver@7.8.6/node_modules/semver/functions/rsort.js
var require_rsort = __commonJS({
  "node_modules/.bun/semver@7.8.6/node_modules/semver/functions/rsort.js"(exports, module) {
    "use strict";
    var compareBuild = require_compare_build();
    var rsort = (list, loose) => list.sort((a, b) => compareBuild(b, a, loose));
    module.exports = rsort;
  }
});

// node_modules/.bun/semver@7.8.6/node_modules/semver/functions/gt.js
var require_gt = __commonJS({
  "node_modules/.bun/semver@7.8.6/node_modules/semver/functions/gt.js"(exports, module) {
    "use strict";
    var compare = require_compare();
    var gt = (a, b, loose) => compare(a, b, loose) > 0;
    module.exports = gt;
  }
});

// node_modules/.bun/semver@7.8.6/node_modules/semver/functions/lt.js
var require_lt = __commonJS({
  "node_modules/.bun/semver@7.8.6/node_modules/semver/functions/lt.js"(exports, module) {
    "use strict";
    var compare = require_compare();
    var lt = (a, b, loose) => compare(a, b, loose) < 0;
    module.exports = lt;
  }
});

// node_modules/.bun/semver@7.8.6/node_modules/semver/functions/eq.js
var require_eq = __commonJS({
  "node_modules/.bun/semver@7.8.6/node_modules/semver/functions/eq.js"(exports, module) {
    "use strict";
    var compare = require_compare();
    var eq = (a, b, loose) => compare(a, b, loose) === 0;
    module.exports = eq;
  }
});

// node_modules/.bun/semver@7.8.6/node_modules/semver/functions/neq.js
var require_neq = __commonJS({
  "node_modules/.bun/semver@7.8.6/node_modules/semver/functions/neq.js"(exports, module) {
    "use strict";
    var compare = require_compare();
    var neq = (a, b, loose) => compare(a, b, loose) !== 0;
    module.exports = neq;
  }
});

// node_modules/.bun/semver@7.8.6/node_modules/semver/functions/gte.js
var require_gte = __commonJS({
  "node_modules/.bun/semver@7.8.6/node_modules/semver/functions/gte.js"(exports, module) {
    "use strict";
    var compare = require_compare();
    var gte2 = (a, b, loose) => compare(a, b, loose) >= 0;
    module.exports = gte2;
  }
});

// node_modules/.bun/semver@7.8.6/node_modules/semver/functions/lte.js
var require_lte = __commonJS({
  "node_modules/.bun/semver@7.8.6/node_modules/semver/functions/lte.js"(exports, module) {
    "use strict";
    var compare = require_compare();
    var lte2 = (a, b, loose) => compare(a, b, loose) <= 0;
    module.exports = lte2;
  }
});

// node_modules/.bun/semver@7.8.6/node_modules/semver/functions/cmp.js
var require_cmp = __commonJS({
  "node_modules/.bun/semver@7.8.6/node_modules/semver/functions/cmp.js"(exports, module) {
    "use strict";
    var eq = require_eq();
    var neq = require_neq();
    var gt = require_gt();
    var gte2 = require_gte();
    var lt = require_lt();
    var lte2 = require_lte();
    var cmp = (a, op, b, loose) => {
      switch (op) {
        case "===":
          if (typeof a === "object") {
            a = a.version;
          }
          if (typeof b === "object") {
            b = b.version;
          }
          return a === b;
        case "!==":
          if (typeof a === "object") {
            a = a.version;
          }
          if (typeof b === "object") {
            b = b.version;
          }
          return a !== b;
        case "":
        case "=":
        case "==":
          return eq(a, b, loose);
        case "!=":
          return neq(a, b, loose);
        case ">":
          return gt(a, b, loose);
        case ">=":
          return gte2(a, b, loose);
        case "<":
          return lt(a, b, loose);
        case "<=":
          return lte2(a, b, loose);
        default:
          throw new TypeError(`Invalid operator: ${op}`);
      }
    };
    module.exports = cmp;
  }
});

// node_modules/.bun/semver@7.8.6/node_modules/semver/functions/coerce.js
var require_coerce = __commonJS({
  "node_modules/.bun/semver@7.8.6/node_modules/semver/functions/coerce.js"(exports, module) {
    "use strict";
    var SemVer = require_semver();
    var parse = require_parse();
    var { safeRe: re, t } = require_re();
    var coerce = (version3, options) => {
      if (version3 instanceof SemVer) {
        return version3;
      }
      if (typeof version3 === "number") {
        version3 = String(version3);
      }
      if (typeof version3 !== "string") {
        return null;
      }
      options = options || {};
      let match2 = null;
      if (!options.rtl) {
        match2 = version3.match(options.includePrerelease ? re[t.COERCEFULL] : re[t.COERCE]);
      } else {
        const coerceRtlRegex = options.includePrerelease ? re[t.COERCERTLFULL] : re[t.COERCERTL];
        let next;
        while ((next = coerceRtlRegex.exec(version3)) && (!match2 || match2.index + match2[0].length !== version3.length)) {
          if (!match2 || next.index + next[0].length !== match2.index + match2[0].length) {
            match2 = next;
          }
          coerceRtlRegex.lastIndex = next.index + next[1].length + next[2].length;
        }
        coerceRtlRegex.lastIndex = -1;
      }
      if (match2 === null) {
        return null;
      }
      const major = match2[2];
      const minor = match2[3] || "0";
      const patch = match2[4] || "0";
      const prerelease = options.includePrerelease && match2[5] ? `-${match2[5]}` : "";
      const build2 = options.includePrerelease && match2[6] ? `+${match2[6]}` : "";
      return parse(`${major}.${minor}.${patch}${prerelease}${build2}`, options);
    };
    module.exports = coerce;
  }
});

// node_modules/.bun/semver@7.8.6/node_modules/semver/functions/truncate.js
var require_truncate = __commonJS({
  "node_modules/.bun/semver@7.8.6/node_modules/semver/functions/truncate.js"(exports, module) {
    "use strict";
    var parse = require_parse();
    var constants = require_constants();
    var SemVer = require_semver();
    var truncate = (version3, truncation, options) => {
      if (!constants.RELEASE_TYPES.includes(truncation)) {
        return null;
      }
      const clonedVersion = cloneInputVersion(version3, options);
      return clonedVersion && doTruncation(clonedVersion, truncation);
    };
    var cloneInputVersion = (version3, options) => {
      const versionStringToParse = version3 instanceof SemVer ? version3.version : version3;
      return parse(versionStringToParse, options);
    };
    var doTruncation = (version3, truncation) => {
      if (isPrerelease(truncation)) {
        return version3.version;
      }
      version3.prerelease = [];
      switch (truncation) {
        case "major":
          version3.minor = 0;
          version3.patch = 0;
          break;
        case "minor":
          version3.patch = 0;
          break;
      }
      return version3.format();
    };
    var isPrerelease = (type) => {
      return type.startsWith("pre");
    };
    module.exports = truncate;
  }
});

// node_modules/.bun/semver@7.8.6/node_modules/semver/internal/lrucache.js
var require_lrucache = __commonJS({
  "node_modules/.bun/semver@7.8.6/node_modules/semver/internal/lrucache.js"(exports, module) {
    "use strict";
    var LRUCache = class {
      constructor() {
        this.max = 1e3;
        this.map = /* @__PURE__ */ new Map();
      }
      get(key) {
        const value = this.map.get(key);
        if (value === void 0) {
          return void 0;
        } else {
          this.map.delete(key);
          this.map.set(key, value);
          return value;
        }
      }
      delete(key) {
        return this.map.delete(key);
      }
      set(key, value) {
        const deleted = this.delete(key);
        if (!deleted && value !== void 0) {
          if (this.map.size >= this.max) {
            const firstKey = this.map.keys().next().value;
            this.delete(firstKey);
          }
          this.map.set(key, value);
        }
        return this;
      }
    };
    module.exports = LRUCache;
  }
});

// node_modules/.bun/semver@7.8.6/node_modules/semver/internal/trim-comparator-whitespace.js
var require_trim_comparator_whitespace = __commonJS({
  "node_modules/.bun/semver@7.8.6/node_modules/semver/internal/trim-comparator-whitespace.js"(exports, module) {
    "use strict";
    var {
      MAX_LENGTH,
      MAX_SAFE_BUILD_LENGTH,
      WHITESPACE_CHARACTERS
    } = require_constants();
    var whitespace = new Uint8Array(65536);
    for (const char of WHITESPACE_CHARACTERS) {
      whitespace[char.charCodeAt(0)] = 1;
    }
    var isWhitespace = (char) => char !== void 0 && whitespace[char.charCodeAt(0)] === 1;
    var isVersionPrefix = (char) => char === "v" || char === "=" || isWhitespace(char);
    var isDigit = (char) => char !== void 0 && char >= "0" && char <= "9";
    var isLetter = (char) => char !== void 0 && (char >= "a" && char <= "z" || char >= "A" && char <= "Z");
    var isIdentifierCharacter = (char) => isDigit(char) || isLetter(char) || char === "-";
    var isVersionStart = (char) => isDigit(char) || char === "x" || char === "X" || char === "*";
    var findDigitsEndIndex = (range2, start, limit, digitRuns) => {
      if (!isDigit(range2[start])) {
        return start;
      }
      if (start >= digitRuns.start && start < digitRuns.end) {
        return Math.min(start + limit, digitRuns.end);
      }
      if (start >= digitRuns.previousStart && start < digitRuns.previousEnd) {
        return Math.min(start + limit, digitRuns.previousEnd);
      }
      let end = start + 1;
      while (isDigit(range2[end])) {
        end++;
      }
      digitRuns.previousStart = digitRuns.start;
      digitRuns.previousEnd = digitRuns.end;
      digitRuns.start = start;
      digitRuns.end = end;
      return Math.min(start + limit, end);
    };
    var findVersionNumberEndIndex = (range2, start, loose, digitRuns) => {
      if (!loose && range2[start] === "0") {
        return start + 1;
      }
      return findDigitsEndIndex(range2, start, loose ? MAX_LENGTH : MAX_LENGTH + 1, digitRuns);
    };
    var findPrereleaseIdentifierEndIndex = (range2, start, loose, digitRuns) => {
      const digitsEnd = findDigitsEndIndex(range2, start, MAX_LENGTH, digitRuns);
      if (isLetter(range2[digitsEnd]) || range2[digitsEnd] === "-") {
        let end = digitsEnd + 1;
        const limit = end + MAX_SAFE_BUILD_LENGTH;
        while (end < limit && isIdentifierCharacter(range2[end])) {
          end++;
        }
        return end;
      }
      return findVersionNumberEndIndex(range2, start, loose, digitRuns);
    };
    var findPrereleaseEndIndex = (range2, start, loose, digitRuns) => {
      const hyphen = range2[start] === "-";
      if (!loose && !hyphen) {
        return start;
      }
      const identifierStart = start + (hyphen ? 1 : 0);
      let end = findPrereleaseIdentifierEndIndex(range2, identifierStart, loose, digitRuns);
      if (end === identifierStart) {
        if (!loose || !hyphen) {
          return start;
        }
        end = findPrereleaseIdentifierEndIndex(range2, start, loose, digitRuns);
      }
      while (range2[end] === ".") {
        const next = findPrereleaseIdentifierEndIndex(range2, end + 1, loose, digitRuns);
        if (next === end + 1) {
          break;
        }
        end = next;
      }
      return end;
    };
    var findBuildIdentifierEndIndex = (range2, start) => {
      let end = start;
      while (end - start < MAX_SAFE_BUILD_LENGTH && isIdentifierCharacter(range2[end])) {
        end++;
      }
      return end;
    };
    var findBuildEndIndex = (range2, start) => {
      if (range2[start] !== "+") {
        return start;
      }
      let end = findBuildIdentifierEndIndex(range2, start + 1);
      if (end === start + 1) {
        return start;
      }
      while (range2[end] === ".") {
        const next = findBuildIdentifierEndIndex(range2, end + 1);
        if (next === end + 1) {
          break;
        }
        end = next;
      }
      return end;
    };
    var findLooseFullVersionEndIndex = (range2, start, digitRuns) => {
      let end = start;
      for (let component = 0; component < 3; component++) {
        const next = findVersionNumberEndIndex(range2, end, true, digitRuns);
        if (next === end) {
          return start;
        }
        end = next;
        if (component < 2) {
          if (range2[end] !== ".") {
            return start;
          }
          end++;
        }
      }
      const prereleaseEnd = findPrereleaseEndIndex(range2, end, true, digitRuns);
      return findBuildEndIndex(range2, prereleaseEnd);
    };
    var findPartialVersionComponentEndIndex = (range2, start, digitRuns) => {
      if (isDigit(range2[start])) {
        return findVersionNumberEndIndex(range2, start, false, digitRuns);
      }
      return isVersionStart(range2[start]) ? start + 1 : start;
    };
    var findPartialVersionEndIndex = (range2, start, digitRuns) => {
      let end = findPartialVersionComponentEndIndex(range2, start, digitRuns);
      for (let component = 0; component < 2; component++) {
        if (range2[end] !== ".") {
          return end;
        }
        const next = findPartialVersionComponentEndIndex(range2, end + 1, digitRuns);
        if (next === end + 1) {
          return end;
        }
        end = next;
      }
      const prereleaseEnd = findPrereleaseEndIndex(range2, end, false, digitRuns);
      return findBuildEndIndex(range2, prereleaseEnd);
    };
    var findVersionEndIndex = (range2, start, digitRuns) => {
      const fullVersionEnd = findLooseFullVersionEndIndex(range2, start, digitRuns);
      return fullVersionEnd !== start ? fullVersionEnd : findPartialVersionEndIndex(range2, start, digitRuns);
    };
    var findRemovableWhitespaceIndex = (range2, matchStart) => {
      let position = matchStart;
      if (isWhitespace(range2[position])) {
        position++;
      }
      if (range2[position] === "<" || range2[position] === ">") {
        position++;
      }
      if (range2[position] === "=") {
        position++;
      }
      return isWhitespace(range2[position]) ? position : -1;
    };
    var trimComparatorWhitespace = (range2) => {
      let result = "";
      let copyFrom = 0;
      let cursor = 0;
      const digitRuns = { start: -1, end: -1, previousStart: -1, previousEnd: -1 };
      while (cursor < range2.length) {
        const matchStart = cursor;
        if (range2[cursor] === "<" || range2[cursor] === ">") {
          cursor++;
        } else if (!isVersionPrefix(range2[cursor]) && !isVersionStart(range2[cursor])) {
          cursor++;
          continue;
        }
        while (cursor < range2.length && isVersionPrefix(range2[cursor])) {
          cursor++;
        }
        if (!isVersionStart(range2[cursor])) {
          continue;
        }
        const whitespacePosition = findRemovableWhitespaceIndex(range2, matchStart);
        if (whitespacePosition !== -1) {
          result += range2.slice(copyFrom, whitespacePosition);
          copyFrom = whitespacePosition + 1;
        }
        cursor = findVersionEndIndex(range2, cursor, digitRuns);
      }
      return result + range2.slice(copyFrom);
    };
    module.exports = trimComparatorWhitespace;
  }
});

// node_modules/.bun/semver@7.8.6/node_modules/semver/classes/range.js
var require_range = __commonJS({
  "node_modules/.bun/semver@7.8.6/node_modules/semver/classes/range.js"(exports, module) {
    "use strict";
    var SPACE_CHARACTERS = /\s+/g;
    var Range = class _Range {
      constructor(range2, options) {
        options = parseOptions(options);
        if (range2 instanceof _Range) {
          if (range2.loose === !!options.loose && range2.includePrerelease === !!options.includePrerelease) {
            return range2;
          } else {
            return new _Range(range2.raw, options);
          }
        }
        if (range2 instanceof Comparator) {
          this.raw = range2.value;
          this.set = [[range2]];
          this.formatted = void 0;
          return this;
        }
        this.options = options;
        this.loose = !!options.loose;
        this.includePrerelease = !!options.includePrerelease;
        this.raw = range2.trim().replace(SPACE_CHARACTERS, " ");
        this.set = this.raw.split("||").map((r) => this.parseRange(r.trim())).filter((c) => c.length);
        if (!this.set.length) {
          throw new TypeError(`Invalid SemVer Range: ${this.raw}`);
        }
        if (this.set.length > 1) {
          const first = this.set[0];
          this.set = this.set.filter((c) => !isNullSet(c[0]));
          if (this.set.length === 0) {
            this.set = [first];
          } else if (this.set.length > 1) {
            for (const c of this.set) {
              if (c.length === 1 && isAny(c[0])) {
                this.set = [c];
                break;
              }
            }
          }
        }
        this.formatted = void 0;
      }
      get range() {
        if (this.formatted === void 0) {
          this.formatted = "";
          for (let i = 0; i < this.set.length; i++) {
            if (i > 0) {
              this.formatted += "||";
            }
            const comps = this.set[i];
            for (let k = 0; k < comps.length; k++) {
              if (k > 0) {
                this.formatted += " ";
              }
              this.formatted += comps[k].toString().trim();
            }
          }
        }
        return this.formatted;
      }
      format() {
        return this.range;
      }
      toString() {
        return this.range;
      }
      parseRange(range2) {
        range2 = range2.replace(BUILDSTRIPRE, "");
        const memoOpts = (this.options.includePrerelease && FLAG_INCLUDE_PRERELEASE) | (this.options.loose && FLAG_LOOSE);
        const memoKey = memoOpts + ":" + range2;
        const cached = cache2.get(memoKey);
        if (cached) {
          return cached;
        }
        const loose = this.options.loose;
        const hr = loose ? re[t.HYPHENRANGELOOSE] : re[t.HYPHENRANGE];
        range2 = range2.replace(hr, hyphenReplace(this.options.includePrerelease));
        debug("hyphen replace", range2);
        range2 = trimComparatorWhitespace(range2);
        debug("comparator trim", range2);
        range2 = range2.replace(re[t.TILDETRIM], tildeTrimReplace);
        debug("tilde trim", range2);
        range2 = range2.replace(re[t.CARETTRIM], caretTrimReplace);
        debug("caret trim", range2);
        let rangeList = range2.split(" ").map((comp) => parseComparator(comp, this.options)).join(" ").split(/\s+/).map((comp) => replaceGTE0(comp, this.options));
        if (loose) {
          rangeList = rangeList.filter((comp) => {
            debug("loose invalid filter", comp, this.options);
            return !!comp.match(re[t.COMPARATORLOOSE]);
          });
        }
        debug("range list", rangeList);
        const rangeMap = /* @__PURE__ */ new Map();
        const comparators = rangeList.map((comp) => new Comparator(comp, this.options));
        for (const comp of comparators) {
          if (isNullSet(comp)) {
            return [comp];
          }
          rangeMap.set(comp.value, comp);
        }
        if (rangeMap.size > 1 && rangeMap.has("")) {
          rangeMap.delete("");
        }
        const result = [...rangeMap.values()];
        cache2.set(memoKey, result);
        return result;
      }
      intersects(range2, options) {
        if (!(range2 instanceof _Range)) {
          throw new TypeError("a Range is required");
        }
        return this.set.some((thisComparators) => {
          return isSatisfiable(thisComparators, options) && range2.set.some((rangeComparators) => {
            return isSatisfiable(rangeComparators, options) && thisComparators.every((thisComparator) => {
              return rangeComparators.every((rangeComparator) => {
                return thisComparator.intersects(rangeComparator, options);
              });
            });
          });
        });
      }
      // if ANY of the sets match ALL of its comparators, then pass
      test(version3) {
        if (!version3) {
          return false;
        }
        if (typeof version3 === "string") {
          try {
            version3 = new SemVer(version3, this.options);
          } catch (er) {
            return false;
          }
        }
        for (let i = 0; i < this.set.length; i++) {
          if (testSet(this.set[i], version3, this.options)) {
            return true;
          }
        }
        return false;
      }
    };
    module.exports = Range;
    var LRU = require_lrucache();
    var cache2 = new LRU();
    var parseOptions = require_parse_options();
    var Comparator = require_comparator();
    var debug = require_debug();
    var SemVer = require_semver();
    var trimComparatorWhitespace = require_trim_comparator_whitespace();
    var {
      safeRe: re,
      src,
      t,
      tildeTrimReplace,
      caretTrimReplace
    } = require_re();
    var { FLAG_INCLUDE_PRERELEASE, FLAG_LOOSE } = require_constants();
    var BUILDSTRIPRE = new RegExp(src[t.BUILD], "g");
    var isNullSet = (c) => c.value === "<0.0.0-0";
    var isAny = (c) => c.value === "";
    var isSatisfiable = (comparators, options) => {
      let result = true;
      const remainingComparators = comparators.slice();
      let testComparator = remainingComparators.pop();
      while (result && remainingComparators.length) {
        result = remainingComparators.every((otherComparator) => {
          return testComparator.intersects(otherComparator, options);
        });
        testComparator = remainingComparators.pop();
      }
      return result;
    };
    var parseComparator = (comp, options) => {
      comp = comp.replace(re[t.BUILD], "");
      debug("comp", comp, options);
      comp = replaceCarets(comp, options);
      debug("caret", comp);
      comp = replaceTildes(comp, options);
      debug("tildes", comp);
      comp = replaceXRanges(comp, options);
      debug("xrange", comp);
      comp = replaceStars(comp, options);
      debug("stars", comp);
      return comp;
    };
    var isX = (id) => !id || id.toLowerCase() === "x" || id === "*";
    var invalidXRangeOrder = (M, m, p) => isX(M) && !isX(m) || isX(m) && p && !isX(p);
    var replaceTildes = (comp, options) => {
      return comp.trim().split(/\s+/).map((c) => replaceTilde(c, options)).join(" ");
    };
    var replaceTilde = (comp, options) => {
      const r = options.loose ? re[t.TILDELOOSE] : re[t.TILDE];
      const z = options.includePrerelease ? "-0" : "";
      return comp.replace(r, (_, M, m, p, pr) => {
        debug("tilde", comp, _, M, m, p, pr);
        let ret;
        if (isX(M)) {
          ret = "";
        } else if (isX(m)) {
          ret = `>=${M}.0.0${z} <${+M + 1}.0.0-0`;
        } else if (isX(p)) {
          ret = `>=${M}.${m}.0${z} <${M}.${+m + 1}.0-0`;
        } else if (pr) {
          debug("replaceTilde pr", pr);
          ret = `>=${M}.${m}.${p}-${pr} <${M}.${+m + 1}.0-0`;
        } else {
          ret = `>=${M}.${m}.${p} <${M}.${+m + 1}.0-0`;
        }
        debug("tilde return", ret);
        return ret;
      });
    };
    var replaceCarets = (comp, options) => {
      return comp.trim().split(/\s+/).map((c) => replaceCaret(c, options)).join(" ");
    };
    var replaceCaret = (comp, options) => {
      debug("caret", comp, options);
      const r = options.loose ? re[t.CARETLOOSE] : re[t.CARET];
      const z = options.includePrerelease ? "-0" : "";
      return comp.replace(r, (_, M, m, p, pr) => {
        debug("caret", comp, _, M, m, p, pr);
        let ret;
        if (isX(M)) {
          ret = "";
        } else if (isX(m)) {
          ret = `>=${M}.0.0${z} <${+M + 1}.0.0-0`;
        } else if (isX(p)) {
          if (M === "0") {
            ret = `>=${M}.${m}.0${z} <${M}.${+m + 1}.0-0`;
          } else {
            ret = `>=${M}.${m}.0${z} <${+M + 1}.0.0-0`;
          }
        } else if (pr) {
          debug("replaceCaret pr", pr);
          if (M === "0") {
            if (m === "0") {
              ret = `>=${M}.${m}.${p}-${pr} <${M}.${m}.${+p + 1}-0`;
            } else {
              ret = `>=${M}.${m}.${p}-${pr} <${M}.${+m + 1}.0-0`;
            }
          } else {
            ret = `>=${M}.${m}.${p}-${pr} <${+M + 1}.0.0-0`;
          }
        } else {
          debug("no pr");
          if (M === "0") {
            if (m === "0") {
              ret = `>=${M}.${m}.${p} <${M}.${m}.${+p + 1}-0`;
            } else {
              ret = `>=${M}.${m}.${p} <${M}.${+m + 1}.0-0`;
            }
          } else {
            ret = `>=${M}.${m}.${p} <${+M + 1}.0.0-0`;
          }
        }
        debug("caret return", ret);
        return ret;
      });
    };
    var replaceXRanges = (comp, options) => {
      debug("replaceXRanges", comp, options);
      return comp.split(/\s+/).map((c) => replaceXRange(c, options)).join(" ");
    };
    var replaceXRange = (comp, options) => {
      comp = comp.trim();
      const r = options.loose ? re[t.XRANGELOOSE] : re[t.XRANGE];
      return comp.replace(r, (ret, gtlt, M, m, p, pr) => {
        debug("xRange", comp, ret, gtlt, M, m, p, pr);
        if (invalidXRangeOrder(M, m, p)) {
          return comp;
        }
        const xM = isX(M);
        const xm = xM || isX(m);
        const xp = xm || isX(p);
        const anyX = xp;
        if (gtlt === "=" && anyX) {
          gtlt = "";
        }
        pr = options.includePrerelease ? "-0" : "";
        if (xM) {
          if (gtlt === ">" || gtlt === "<") {
            ret = "<0.0.0-0";
          } else {
            ret = "*";
          }
        } else if (gtlt && anyX) {
          if (xm) {
            m = 0;
          }
          p = 0;
          if (gtlt === ">") {
            gtlt = ">=";
            if (xm) {
              M = +M + 1;
              m = 0;
              p = 0;
            } else {
              m = +m + 1;
              p = 0;
            }
          } else if (gtlt === "<=") {
            gtlt = "<";
            if (xm) {
              M = +M + 1;
            } else {
              m = +m + 1;
            }
          }
          if (gtlt === "<") {
            pr = "-0";
          }
          ret = `${gtlt + M}.${m}.${p}${pr}`;
        } else if (xm) {
          ret = `>=${M}.0.0${pr} <${+M + 1}.0.0-0`;
        } else if (xp) {
          ret = `>=${M}.${m}.0${pr} <${M}.${+m + 1}.0-0`;
        }
        debug("xRange return", ret);
        return ret;
      });
    };
    var replaceStars = (comp, options) => {
      debug("replaceStars", comp, options);
      return comp.trim().replace(re[t.STAR], "");
    };
    var replaceGTE0 = (comp, options) => {
      debug("replaceGTE0", comp, options);
      return comp.trim().replace(re[options.includePrerelease ? t.GTE0PRE : t.GTE0], "");
    };
    var hyphenReplace = (incPr) => ($0, from, fM, fm, fp, fpr, fb, to, tM, tm, tp, tpr) => {
      if (isX(fM)) {
        from = "";
      } else if (isX(fm)) {
        from = `>=${fM}.0.0${incPr ? "-0" : ""}`;
      } else if (isX(fp)) {
        from = `>=${fM}.${fm}.0${incPr ? "-0" : ""}`;
      } else if (fpr) {
        from = `>=${from}`;
      } else {
        from = `>=${from}${incPr ? "-0" : ""}`;
      }
      if (isX(tM)) {
        to = "";
      } else if (isX(tm)) {
        to = `<${+tM + 1}.0.0-0`;
      } else if (isX(tp)) {
        to = `<${tM}.${+tm + 1}.0-0`;
      } else if (tpr) {
        to = `<=${tM}.${tm}.${tp}-${tpr}`;
      } else if (incPr) {
        to = `<${tM}.${tm}.${+tp + 1}-0`;
      } else {
        to = `<=${to}`;
      }
      return `${from} ${to}`.trim();
    };
    var testSet = (set, version3, options) => {
      for (let i = 0; i < set.length; i++) {
        if (!set[i].test(version3)) {
          return false;
        }
      }
      if (version3.prerelease.length && !options.includePrerelease) {
        for (let i = 0; i < set.length; i++) {
          debug(set[i].semver);
          if (set[i].semver === Comparator.ANY) {
            continue;
          }
          if (set[i].semver.prerelease.length > 0) {
            const allowed = set[i].semver;
            if (allowed.major === version3.major && allowed.minor === version3.minor && allowed.patch === version3.patch) {
              return true;
            }
          }
        }
        return false;
      }
      return true;
    };
  }
});

// node_modules/.bun/semver@7.8.6/node_modules/semver/classes/comparator.js
var require_comparator = __commonJS({
  "node_modules/.bun/semver@7.8.6/node_modules/semver/classes/comparator.js"(exports, module) {
    "use strict";
    var ANY = /* @__PURE__ */ Symbol("SemVer ANY");
    var Comparator = class _Comparator {
      static get ANY() {
        return ANY;
      }
      constructor(comp, options) {
        options = parseOptions(options);
        if (comp instanceof _Comparator) {
          if (comp.loose === !!options.loose) {
            return comp;
          } else {
            comp = comp.value;
          }
        }
        comp = comp.trim().split(/\s+/).join(" ");
        debug("comparator", comp, options);
        this.options = options;
        this.loose = !!options.loose;
        this.parse(comp);
        if (this.semver === ANY) {
          this.value = "";
        } else {
          this.value = this.operator + this.semver.version;
        }
        debug("comp", this);
      }
      parse(comp) {
        const r = this.options.loose ? re[t.COMPARATORLOOSE] : re[t.COMPARATOR];
        const m = comp.match(r);
        if (!m) {
          throw new TypeError(`Invalid comparator: ${comp}`);
        }
        this.operator = m[1] !== void 0 ? m[1] : "";
        if (this.operator === "=") {
          this.operator = "";
        }
        if (!m[2]) {
          this.semver = ANY;
        } else {
          this.semver = new SemVer(m[2], this.options.loose);
        }
      }
      toString() {
        return this.value;
      }
      test(version3) {
        debug("Comparator.test", version3, this.options.loose);
        if (this.semver === ANY || version3 === ANY) {
          return true;
        }
        if (typeof version3 === "string") {
          try {
            version3 = new SemVer(version3, this.options);
          } catch (er) {
            return false;
          }
        }
        return cmp(version3, this.operator, this.semver, this.options);
      }
      intersects(comp, options) {
        if (!(comp instanceof _Comparator)) {
          throw new TypeError("a Comparator is required");
        }
        if (this.operator === "") {
          if (this.value === "") {
            return true;
          }
          return new Range(comp.value, options).test(this.value);
        } else if (comp.operator === "") {
          if (comp.value === "") {
            return true;
          }
          return new Range(this.value, options).test(comp.semver);
        }
        options = parseOptions(options);
        if (options.includePrerelease && (this.value === "<0.0.0-0" || comp.value === "<0.0.0-0")) {
          return false;
        }
        if (!options.includePrerelease && (this.value.startsWith("<0.0.0") || comp.value.startsWith("<0.0.0"))) {
          return false;
        }
        if (this.operator.startsWith(">") && comp.operator.startsWith(">")) {
          return true;
        }
        if (this.operator.startsWith("<") && comp.operator.startsWith("<")) {
          return true;
        }
        if (this.semver.version === comp.semver.version && this.operator.includes("=") && comp.operator.includes("=")) {
          return true;
        }
        if (cmp(this.semver, "<", comp.semver, options) && this.operator.startsWith(">") && comp.operator.startsWith("<")) {
          return true;
        }
        if (cmp(this.semver, ">", comp.semver, options) && this.operator.startsWith("<") && comp.operator.startsWith(">")) {
          return true;
        }
        return false;
      }
    };
    module.exports = Comparator;
    var parseOptions = require_parse_options();
    var { safeRe: re, t } = require_re();
    var cmp = require_cmp();
    var debug = require_debug();
    var SemVer = require_semver();
    var Range = require_range();
  }
});

// node_modules/.bun/semver@7.8.6/node_modules/semver/functions/satisfies.js
var require_satisfies = __commonJS({
  "node_modules/.bun/semver@7.8.6/node_modules/semver/functions/satisfies.js"(exports, module) {
    "use strict";
    var Range = require_range();
    var satisfies = (version3, range2, options) => {
      try {
        range2 = new Range(range2, options);
      } catch (er) {
        return false;
      }
      return range2.test(version3);
    };
    module.exports = satisfies;
  }
});

// node_modules/.bun/semver@7.8.6/node_modules/semver/ranges/to-comparators.js
var require_to_comparators = __commonJS({
  "node_modules/.bun/semver@7.8.6/node_modules/semver/ranges/to-comparators.js"(exports, module) {
    "use strict";
    var Range = require_range();
    var toComparators = (range2, options) => new Range(range2, options).set.map((comp) => comp.map((c) => c.value).join(" ").trim().split(" "));
    module.exports = toComparators;
  }
});

// node_modules/.bun/semver@7.8.6/node_modules/semver/ranges/max-satisfying.js
var require_max_satisfying = __commonJS({
  "node_modules/.bun/semver@7.8.6/node_modules/semver/ranges/max-satisfying.js"(exports, module) {
    "use strict";
    var SemVer = require_semver();
    var Range = require_range();
    var maxSatisfying = (versions, range2, options) => {
      let max = null;
      let maxSV = null;
      let rangeObj = null;
      try {
        rangeObj = new Range(range2, options);
      } catch (er) {
        return null;
      }
      versions.forEach((v) => {
        if (rangeObj.test(v)) {
          if (!max || maxSV.compare(v) === -1) {
            max = v;
            maxSV = new SemVer(max, options);
          }
        }
      });
      return max;
    };
    module.exports = maxSatisfying;
  }
});

// node_modules/.bun/semver@7.8.6/node_modules/semver/ranges/min-satisfying.js
var require_min_satisfying = __commonJS({
  "node_modules/.bun/semver@7.8.6/node_modules/semver/ranges/min-satisfying.js"(exports, module) {
    "use strict";
    var SemVer = require_semver();
    var Range = require_range();
    var minSatisfying = (versions, range2, options) => {
      let min = null;
      let minSV = null;
      let rangeObj = null;
      try {
        rangeObj = new Range(range2, options);
      } catch (er) {
        return null;
      }
      versions.forEach((v) => {
        if (rangeObj.test(v)) {
          if (!min || minSV.compare(v) === 1) {
            min = v;
            minSV = new SemVer(min, options);
          }
        }
      });
      return min;
    };
    module.exports = minSatisfying;
  }
});

// node_modules/.bun/semver@7.8.6/node_modules/semver/ranges/min-version.js
var require_min_version = __commonJS({
  "node_modules/.bun/semver@7.8.6/node_modules/semver/ranges/min-version.js"(exports, module) {
    "use strict";
    var SemVer = require_semver();
    var Range = require_range();
    var gt = require_gt();
    var minVersion = (range2, loose) => {
      range2 = new Range(range2, loose);
      let minver = new SemVer("0.0.0");
      if (range2.test(minver)) {
        return minver;
      }
      minver = new SemVer("0.0.0-0");
      if (range2.test(minver)) {
        return minver;
      }
      minver = null;
      for (let i = 0; i < range2.set.length; ++i) {
        const comparators = range2.set[i];
        let setMin = null;
        comparators.forEach((comparator) => {
          const compver = new SemVer(comparator.semver.version);
          switch (comparator.operator) {
            case ">":
              if (compver.prerelease.length === 0) {
                compver.patch++;
              } else {
                compver.prerelease.push(0);
              }
              compver.raw = compver.format();
            /* fallthrough */
            case "":
            case ">=":
              if (!setMin || gt(compver, setMin)) {
                setMin = compver;
              }
              break;
            case "<":
            case "<=":
              break;
            /* istanbul ignore next */
            default:
              throw new Error(`Unexpected operation: ${comparator.operator}`);
          }
        });
        if (setMin && (!minver || gt(minver, setMin))) {
          minver = setMin;
        }
      }
      if (minver && range2.test(minver)) {
        return minver;
      }
      return null;
    };
    module.exports = minVersion;
  }
});

// node_modules/.bun/semver@7.8.6/node_modules/semver/ranges/valid.js
var require_valid2 = __commonJS({
  "node_modules/.bun/semver@7.8.6/node_modules/semver/ranges/valid.js"(exports, module) {
    "use strict";
    var Range = require_range();
    var validRange = (range2, options) => {
      try {
        return new Range(range2, options).range || "*";
      } catch (er) {
        return null;
      }
    };
    module.exports = validRange;
  }
});

// node_modules/.bun/semver@7.8.6/node_modules/semver/ranges/outside.js
var require_outside = __commonJS({
  "node_modules/.bun/semver@7.8.6/node_modules/semver/ranges/outside.js"(exports, module) {
    "use strict";
    var SemVer = require_semver();
    var Comparator = require_comparator();
    var { ANY } = Comparator;
    var Range = require_range();
    var satisfies = require_satisfies();
    var gt = require_gt();
    var lt = require_lt();
    var lte2 = require_lte();
    var gte2 = require_gte();
    var outside = (version3, range2, hilo, options) => {
      version3 = new SemVer(version3, options);
      range2 = new Range(range2, options);
      let gtfn, ltefn, ltfn, comp, ecomp;
      switch (hilo) {
        case ">":
          gtfn = gt;
          ltefn = lte2;
          ltfn = lt;
          comp = ">";
          ecomp = ">=";
          break;
        case "<":
          gtfn = lt;
          ltefn = gte2;
          ltfn = gt;
          comp = "<";
          ecomp = "<=";
          break;
        default:
          throw new TypeError('Must provide a hilo val of "<" or ">"');
      }
      if (satisfies(version3, range2, options)) {
        return false;
      }
      for (let i = 0; i < range2.set.length; ++i) {
        const comparators = range2.set[i];
        let high = null;
        let low = null;
        comparators.forEach((comparator) => {
          if (comparator.semver === ANY) {
            comparator = new Comparator(">=0.0.0");
          }
          high = high || comparator;
          low = low || comparator;
          if (gtfn(comparator.semver, high.semver, options)) {
            high = comparator;
          } else if (ltfn(comparator.semver, low.semver, options)) {
            low = comparator;
          }
        });
        if (high.operator === comp || high.operator === ecomp) {
          return false;
        }
        if ((!low.operator || low.operator === comp) && ltefn(version3, low.semver)) {
          return false;
        } else if (low.operator === ecomp && ltfn(version3, low.semver)) {
          return false;
        }
      }
      return true;
    };
    module.exports = outside;
  }
});

// node_modules/.bun/semver@7.8.6/node_modules/semver/ranges/gtr.js
var require_gtr = __commonJS({
  "node_modules/.bun/semver@7.8.6/node_modules/semver/ranges/gtr.js"(exports, module) {
    "use strict";
    var outside = require_outside();
    var gtr = (version3, range2, options) => outside(version3, range2, ">", options);
    module.exports = gtr;
  }
});

// node_modules/.bun/semver@7.8.6/node_modules/semver/ranges/ltr.js
var require_ltr = __commonJS({
  "node_modules/.bun/semver@7.8.6/node_modules/semver/ranges/ltr.js"(exports, module) {
    "use strict";
    var outside = require_outside();
    var ltr = (version3, range2, options) => outside(version3, range2, "<", options);
    module.exports = ltr;
  }
});

// node_modules/.bun/semver@7.8.6/node_modules/semver/ranges/intersects.js
var require_intersects = __commonJS({
  "node_modules/.bun/semver@7.8.6/node_modules/semver/ranges/intersects.js"(exports, module) {
    "use strict";
    var Range = require_range();
    var intersects = (r1, r2, options) => {
      r1 = new Range(r1, options);
      r2 = new Range(r2, options);
      return r1.intersects(r2, options);
    };
    module.exports = intersects;
  }
});

// node_modules/.bun/semver@7.8.6/node_modules/semver/ranges/simplify.js
var require_simplify = __commonJS({
  "node_modules/.bun/semver@7.8.6/node_modules/semver/ranges/simplify.js"(exports, module) {
    "use strict";
    var satisfies = require_satisfies();
    var compare = require_compare();
    module.exports = (versions, range2, options) => {
      const set = [];
      let first = null;
      let prev = null;
      const v = versions.sort((a, b) => compare(a, b, options));
      for (const version3 of v) {
        const included = satisfies(version3, range2, options);
        if (included) {
          prev = version3;
          if (!first) {
            first = version3;
          }
        } else {
          if (prev) {
            set.push([first, prev]);
          }
          prev = null;
          first = null;
        }
      }
      if (first) {
        set.push([first, null]);
      }
      const ranges = [];
      for (const [min, max] of set) {
        if (min === max) {
          ranges.push(min);
        } else if (!max && min === v[0]) {
          ranges.push("*");
        } else if (!max) {
          ranges.push(`>=${min}`);
        } else if (min === v[0]) {
          ranges.push(`<=${max}`);
        } else {
          ranges.push(`${min} - ${max}`);
        }
      }
      const simplified = ranges.join(" || ");
      const original = typeof range2.raw === "string" ? range2.raw : String(range2);
      return simplified.length < original.length ? simplified : range2;
    };
  }
});

// node_modules/.bun/semver@7.8.6/node_modules/semver/ranges/subset.js
var require_subset = __commonJS({
  "node_modules/.bun/semver@7.8.6/node_modules/semver/ranges/subset.js"(exports, module) {
    "use strict";
    var Range = require_range();
    var Comparator = require_comparator();
    var { ANY } = Comparator;
    var satisfies = require_satisfies();
    var compare = require_compare();
    var subset = (sub, dom, options = {}) => {
      if (sub === dom) {
        return true;
      }
      sub = new Range(sub, options);
      dom = new Range(dom, options);
      let sawNonNull = false;
      OUTER: for (const simpleSub of sub.set) {
        for (const simpleDom of dom.set) {
          const isSub = simpleSubset(simpleSub, simpleDom, options);
          sawNonNull = sawNonNull || isSub !== null;
          if (isSub) {
            continue OUTER;
          }
        }
        if (sawNonNull) {
          return false;
        }
      }
      return true;
    };
    var minimumVersionWithPreRelease = [new Comparator(">=0.0.0-0")];
    var minimumVersion = [new Comparator(">=0.0.0")];
    var simpleSubset = (sub, dom, options) => {
      if (sub === dom) {
        return true;
      }
      if (sub.length === 1 && sub[0].semver === ANY) {
        if (dom.length === 1 && dom[0].semver === ANY) {
          return true;
        } else if (options.includePrerelease) {
          sub = minimumVersionWithPreRelease;
        } else {
          sub = minimumVersion;
        }
      }
      if (dom.length === 1 && dom[0].semver === ANY) {
        if (options.includePrerelease) {
          return true;
        } else {
          dom = minimumVersion;
        }
      }
      const eqSet = /* @__PURE__ */ new Set();
      let gt, lt;
      for (const c of sub) {
        if (c.operator === ">" || c.operator === ">=") {
          gt = higherGT(gt, c, options);
        } else if (c.operator === "<" || c.operator === "<=") {
          lt = lowerLT(lt, c, options);
        } else {
          eqSet.add(c.semver);
        }
      }
      if (eqSet.size > 1) {
        return null;
      }
      let gtltComp;
      if (gt && lt) {
        gtltComp = compare(gt.semver, lt.semver, options);
        if (gtltComp > 0) {
          return null;
        } else if (gtltComp === 0 && (gt.operator !== ">=" || lt.operator !== "<=")) {
          return null;
        }
      }
      for (const eq of eqSet) {
        if (gt && !satisfies(eq, String(gt), options)) {
          return null;
        }
        if (lt && !satisfies(eq, String(lt), options)) {
          return null;
        }
        for (const c of dom) {
          if (!satisfies(eq, String(c), options)) {
            return false;
          }
        }
        return true;
      }
      let higher, lower;
      let hasDomLT, hasDomGT;
      let needDomLTPre = lt && !options.includePrerelease && lt.semver.prerelease.length ? lt.semver : false;
      let needDomGTPre = gt && !options.includePrerelease && gt.semver.prerelease.length ? gt.semver : false;
      if (needDomLTPre && needDomLTPre.prerelease.length === 1 && lt.operator === "<" && needDomLTPre.prerelease[0] === 0) {
        needDomLTPre = false;
      }
      for (const c of dom) {
        hasDomGT = hasDomGT || c.operator === ">" || c.operator === ">=";
        hasDomLT = hasDomLT || c.operator === "<" || c.operator === "<=";
        if (gt) {
          if (needDomGTPre) {
            if (c.semver.prerelease && c.semver.prerelease.length && c.semver.major === needDomGTPre.major && c.semver.minor === needDomGTPre.minor && c.semver.patch === needDomGTPre.patch) {
              needDomGTPre = false;
            }
          }
          if (c.operator === ">" || c.operator === ">=") {
            higher = higherGT(gt, c, options);
            if (higher === c && higher !== gt) {
              return false;
            }
          } else if (gt.operator === ">=" && !c.test(gt.semver)) {
            return false;
          }
        }
        if (lt) {
          if (needDomLTPre) {
            if (c.semver.prerelease && c.semver.prerelease.length && c.semver.major === needDomLTPre.major && c.semver.minor === needDomLTPre.minor && c.semver.patch === needDomLTPre.patch) {
              needDomLTPre = false;
            }
          }
          if (c.operator === "<" || c.operator === "<=") {
            lower = lowerLT(lt, c, options);
            if (lower === c && lower !== lt) {
              return false;
            }
          } else if (lt.operator === "<=" && !c.test(lt.semver)) {
            return false;
          }
        }
        if (!c.operator && (lt || gt) && gtltComp !== 0) {
          return false;
        }
      }
      if (gt && hasDomLT && !lt && gtltComp !== 0) {
        return false;
      }
      if (lt && hasDomGT && !gt && gtltComp !== 0) {
        return false;
      }
      if (needDomGTPre || needDomLTPre) {
        return false;
      }
      return true;
    };
    var higherGT = (a, b, options) => {
      if (!a) {
        return b;
      }
      const comp = compare(a.semver, b.semver, options);
      return comp > 0 ? a : comp < 0 ? b : b.operator === ">" && a.operator === ">=" ? b : a;
    };
    var lowerLT = (a, b, options) => {
      if (!a) {
        return b;
      }
      const comp = compare(a.semver, b.semver, options);
      return comp < 0 ? a : comp > 0 ? b : b.operator === "<" && a.operator === "<=" ? b : a;
    };
    module.exports = subset;
  }
});

// node_modules/.bun/semver@7.8.6/node_modules/semver/index.js
var require_semver2 = __commonJS({
  "node_modules/.bun/semver@7.8.6/node_modules/semver/index.js"(exports, module) {
    "use strict";
    var internalRe = require_re();
    var constants = require_constants();
    var SemVer = require_semver();
    var identifiers = require_identifiers();
    var parse = require_parse();
    var valid = require_valid();
    var clean = require_clean();
    var inc = require_inc();
    var diff = require_diff();
    var major = require_major();
    var minor = require_minor();
    var patch = require_patch();
    var prerelease = require_prerelease();
    var compare = require_compare();
    var rcompare = require_rcompare();
    var compareLoose = require_compare_loose();
    var compareBuild = require_compare_build();
    var sort = require_sort();
    var rsort = require_rsort();
    var gt = require_gt();
    var lt = require_lt();
    var eq = require_eq();
    var neq = require_neq();
    var gte2 = require_gte();
    var lte2 = require_lte();
    var cmp = require_cmp();
    var coerce = require_coerce();
    var truncate = require_truncate();
    var Comparator = require_comparator();
    var Range = require_range();
    var satisfies = require_satisfies();
    var toComparators = require_to_comparators();
    var maxSatisfying = require_max_satisfying();
    var minSatisfying = require_min_satisfying();
    var minVersion = require_min_version();
    var validRange = require_valid2();
    var outside = require_outside();
    var gtr = require_gtr();
    var ltr = require_ltr();
    var intersects = require_intersects();
    var simplifyRange = require_simplify();
    var subset = require_subset();
    module.exports = {
      parse,
      valid,
      clean,
      inc,
      diff,
      major,
      minor,
      patch,
      prerelease,
      compare,
      rcompare,
      compareLoose,
      compareBuild,
      sort,
      rsort,
      gt,
      lt,
      eq,
      neq,
      gte: gte2,
      lte: lte2,
      cmp,
      coerce,
      truncate,
      Comparator,
      Range,
      satisfies,
      toComparators,
      maxSatisfying,
      minSatisfying,
      minVersion,
      validRange,
      outside,
      gtr,
      ltr,
      intersects,
      simplifyRange,
      subset,
      SemVer,
      re: internalRe.re,
      src: internalRe.src,
      tokens: internalRe.t,
      SEMVER_SPEC_VERSION: constants.SEMVER_SPEC_VERSION,
      RELEASE_TYPES: constants.RELEASE_TYPES,
      compareIdentifiers: identifiers.compareIdentifiers,
      rcompareIdentifiers: identifiers.rcompareIdentifiers
    };
  }
});

// node_modules/.bun/picocolors@1.1.1/node_modules/picocolors/picocolors.js
var require_picocolors = __commonJS({
  "node_modules/.bun/picocolors@1.1.1/node_modules/picocolors/picocolors.js"(exports, module) {
    var p = process || {};
    var argv = p.argv || [];
    var env = p.env || {};
    var isColorSupported = !(!!env.NO_COLOR || argv.includes("--no-color")) && (!!env.FORCE_COLOR || argv.includes("--color") || p.platform === "win32" || (p.stdout || {}).isTTY && env.TERM !== "dumb" || !!env.CI);
    var formatter = (open, close, replace = open) => (input) => {
      let string2 = "" + input, index = string2.indexOf(close, open.length);
      return ~index ? open + replaceClose(string2, close, replace, index) + close : open + string2 + close;
    };
    var replaceClose = (string2, close, replace, index) => {
      let result = "", cursor = 0;
      do {
        result += string2.substring(cursor, index) + replace;
        cursor = index + close.length;
        index = string2.indexOf(close, cursor);
      } while (~index);
      return result + string2.substring(cursor);
    };
    var createColors = (enabled = isColorSupported) => {
      let f = enabled ? formatter : () => String;
      return {
        isColorSupported: enabled,
        reset: f("\x1B[0m", "\x1B[0m"),
        bold: f("\x1B[1m", "\x1B[22m", "\x1B[22m\x1B[1m"),
        dim: f("\x1B[2m", "\x1B[22m", "\x1B[22m\x1B[2m"),
        italic: f("\x1B[3m", "\x1B[23m"),
        underline: f("\x1B[4m", "\x1B[24m"),
        inverse: f("\x1B[7m", "\x1B[27m"),
        hidden: f("\x1B[8m", "\x1B[28m"),
        strikethrough: f("\x1B[9m", "\x1B[29m"),
        black: f("\x1B[30m", "\x1B[39m"),
        red: f("\x1B[31m", "\x1B[39m"),
        green: f("\x1B[32m", "\x1B[39m"),
        yellow: f("\x1B[33m", "\x1B[39m"),
        blue: f("\x1B[34m", "\x1B[39m"),
        magenta: f("\x1B[35m", "\x1B[39m"),
        cyan: f("\x1B[36m", "\x1B[39m"),
        white: f("\x1B[37m", "\x1B[39m"),
        gray: f("\x1B[90m", "\x1B[39m"),
        bgBlack: f("\x1B[40m", "\x1B[49m"),
        bgRed: f("\x1B[41m", "\x1B[49m"),
        bgGreen: f("\x1B[42m", "\x1B[49m"),
        bgYellow: f("\x1B[43m", "\x1B[49m"),
        bgBlue: f("\x1B[44m", "\x1B[49m"),
        bgMagenta: f("\x1B[45m", "\x1B[49m"),
        bgCyan: f("\x1B[46m", "\x1B[49m"),
        bgWhite: f("\x1B[47m", "\x1B[49m"),
        blackBright: f("\x1B[90m", "\x1B[39m"),
        redBright: f("\x1B[91m", "\x1B[39m"),
        greenBright: f("\x1B[92m", "\x1B[39m"),
        yellowBright: f("\x1B[93m", "\x1B[39m"),
        blueBright: f("\x1B[94m", "\x1B[39m"),
        magentaBright: f("\x1B[95m", "\x1B[39m"),
        cyanBright: f("\x1B[96m", "\x1B[39m"),
        whiteBright: f("\x1B[97m", "\x1B[39m"),
        bgBlackBright: f("\x1B[100m", "\x1B[49m"),
        bgRedBright: f("\x1B[101m", "\x1B[49m"),
        bgGreenBright: f("\x1B[102m", "\x1B[49m"),
        bgYellowBright: f("\x1B[103m", "\x1B[49m"),
        bgBlueBright: f("\x1B[104m", "\x1B[49m"),
        bgMagentaBright: f("\x1B[105m", "\x1B[49m"),
        bgCyanBright: f("\x1B[106m", "\x1B[49m"),
        bgWhiteBright: f("\x1B[107m", "\x1B[49m")
      };
    };
    module.exports = createColors();
    module.exports.createColors = createColors;
  }
});

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/capabilities.js
var import_semver = __toESM(require_semver2(), 1);
var FORMAT_VERSION_TABLE = [
  { format: SerializationFormat.ENCRYPTED, minVersion: "4.2.0-beta.64" },
  // TODO(release): verify this matches the actual version that ships payload
  // compression. If a "Version Packages (beta)" PR merges before this change,
  // bump to the next beta. A too-low cutoff makes new producers write
  // compressed payloads to consumers that cannot decompress them; too-high
  // merely delays the optimization (safe). gzip and zstd ship together, so
  // they share a min version. zstd additionally requires the run's runtime to
  // decode it; see `getRunCapabilities`.
  { format: SerializationFormat.GZIP, minVersion: "5.0.0-beta.18" },
  { format: SerializationFormat.ZSTD, minVersion: "5.0.0-beta.18" },
  // TODO(release): verify this matches the actual version that ships sealed-box
  // encryption. If a "Version Packages (beta)" PR merges before this change,
  // bump to the next beta. Unlike the entries above, a wrong cutoff here is
  // not a correctness hazard: producers gate `encp` on the target run carrying
  // an `encryptionPublicKey`, not on this table (see History above).
  { format: SerializationFormat.SEALED, minVersion: "5.0.0-beta.37" }
  // Future entries:
  // { format: SerializationFormat.CBOR, minVersion: '5.x.y' },
  // { format: SerializationFormat.ENCRYPTED_V2, minVersion: '5.x.y' },
];
var CAPABILITY_VERSION_TABLE = [
  // TODO(release): verify this matches the actual version that ships byte-stream
  // framing. If a "Version Packages (beta)" PR merges before this change, bump
  // to the next beta. A too-low cutoff makes new producers write framed bytes to
  // consumers that cannot unframe them (silent corruption); too-high merely
  // delays the optimization (safe).
  { capability: "framedByteStreams", minVersion: "5.0.0-beta.15" },
  // This change has a minor changeset. Keep this cutoff aligned with the
  // release that actually ships the compatible abort reader: a lower cutoff
  // would make new producers frame packets for old, unframed-only readers.
  { capability: "framedAbortStreams", minVersion: "5.3.0" }
  // NOTE: the hook-resume consumer protocol ("does the consumer re-ensure
  // `hook_received` from the queue message's `hookInput`?") is intentionally
  // NOT gated here. A version-compare against a predicted release cutoff is a
  // guess; instead the run's creating deployment stamps an explicit
  // `hookResumeInputVersion` marker into its execution context, which the
  // server mirrors onto the hook's resumeContext. Older producers gate their
  // lazy path on that marker.
];
var BASELINE_FORMATS = /* @__PURE__ */ new Set([
  SerializationFormat.DEVALUE_V1
]);
var ZSTD_NODE_RANGE = "^22.15.0 || >=23.8.0";
function nodeVersionSupportsZstd(nodeVersion) {
  if (typeof nodeVersion !== "string" || !import_semver.default.valid(nodeVersion)) {
    return false;
  }
  return import_semver.default.satisfies(nodeVersion, ZSTD_NODE_RANGE);
}
function getCurrentNodeVersion() {
  try {
    const versions = globalThis.process?.versions;
    if (!versions || versions.bun || versions.deno)
      return void 0;
    return typeof versions.node === "string" ? versions.node : void 0;
  } catch {
    return void 0;
  }
}
function getRunCapabilities(workflowCoreVersion, nodeVersion) {
  if (!workflowCoreVersion || !import_semver.default.valid(workflowCoreVersion)) {
    return {
      supportedFormats: BASELINE_FORMATS,
      framedByteStreams: false,
      framedAbortStreams: false
    };
  }
  const formats = new Set(BASELINE_FORMATS);
  for (const { format, minVersion } of FORMAT_VERSION_TABLE) {
    if (import_semver.default.gte(workflowCoreVersion, minVersion)) {
      formats.add(format);
    }
  }
  if (!nodeVersionSupportsZstd(nodeVersion)) {
    formats.delete(SerializationFormat.ZSTD);
  }
  const result = {
    supportedFormats: formats,
    framedByteStreams: false,
    framedAbortStreams: false
  };
  for (const { capability, minVersion } of CAPABILITY_VERSION_TABLE) {
    if (import_semver.default.gte(workflowCoreVersion, minVersion)) {
      result[capability] = true;
    }
  }
  return result;
}
function getCompressionMode(capabilities) {
  if (!capabilities.supportedFormats.has(SerializationFormat.GZIP)) {
    return false;
  }
  return capabilities.supportedFormats.has(SerializationFormat.ZSTD) ? true : "gzip";
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/version.js
var version2 = "5.6.1";

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/runtime/child-run-completion.js
var CHILD_RUN_COMPLETION_TOKEN_PREFIX = "wkf_child_run_completion:";
var CHILD_RUN_COMPLETION_CONTEXT_KEY = "completionParentRunId";
var CHILD_RUN_COMPLETION_VERSION = 1;
function safetyCheckDelayMs(index) {
  return Math.min(5 * 6e4 * 2 ** index, 6 * 60 * 6e4);
}
function childRunCompletionToken(parentRunId) {
  return `${CHILD_RUN_COMPLETION_TOKEN_PREFIX}${parentRunId}`;
}
var WORKFLOW_CREATE_HOOK = /* @__PURE__ */ Symbol.for("WORKFLOW_CREATE_HOOK");
var WORKFLOW_SLEEP = /* @__PURE__ */ Symbol.for("WORKFLOW_SLEEP");
var WORKFLOW_CONTEXT = /* @__PURE__ */ Symbol.for("WORKFLOW_CONTEXT");
var DISPATCHER = /* @__PURE__ */ Symbol.for("@workflow/core//childRunCompletionDispatcher");
function awaitChildRunCompletion(childRunId, parentRunId, readValue, readFinished) {
  if (!parentRunId)
    return void 0;
  const g = globalThis;
  const createHook = g[WORKFLOW_CREATE_HOOK];
  const sleep2 = g[WORKFLOW_SLEEP];
  const ctx = g[WORKFLOW_CONTEXT];
  if (typeof createHook !== "function" || typeof sleep2 !== "function" || ctx?.workflowRunId !== parentRunId) {
    return void 0;
  }
  let d = g[DISPATCHER];
  if (!d) {
    d = {
      waits: /* @__PURE__ */ new Map(),
      waiting: /* @__PURE__ */ new Map(),
      toCheck: [],
      wake: void 0,
      running: false,
      hook: void 0,
      registered: false,
      armed: false,
      armGeneration: 0,
      conflicted: false,
      safety: void 0,
      safetyIndex: 0
    };
    g[DISPATCHER] = d;
  }
  const existing = d.waits.get(childRunId);
  if (existing)
    return existing;
  const dispatcher = d;
  const parent = parentRunId;
  const begin = async () => {
    if (!dispatcher.conflicted) {
      const done = new Promise((resolve2) => {
        dispatcher.waiting.set(childRunId, resolve2);
      });
      dispatcher.toCheck.push(childRunId);
      dispatcher.wake?.();
      if (!dispatcher.running) {
        dispatcher.running = true;
        void dispatch(dispatcher, parent, createHook, sleep2, readFinished);
      }
      await done;
    }
    return await readValue();
  };
  const wait = lazyPromise(begin);
  dispatcher.waits.set(childRunId, wait);
  return wait;
}
function lazyPromise(start) {
  let started;
  const run = () => started ??= start();
  const lazy = Object.create(Promise.prototype);
  Object.defineProperties(lazy, {
    // biome-ignore lint/suspicious/noThenProperty: intentionally a lazy thenable; waiting starts on the first then()
    then: {
      value: (onFulfilled, onRejected) => run().then(onFulfilled, onRejected)
    },
    catch: { value: (onRejected) => run().catch(onRejected) },
    finally: { value: (onFinally) => run().finally(onFinally) }
  });
  return lazy;
}
function release(d, runId) {
  const resolve2 = d.waiting.get(runId);
  if (!resolve2)
    return;
  d.waiting.delete(runId);
  resolve2();
}
var HOOK_RELEASE_AWAITER = /* @__PURE__ */ Symbol.for("WORKFLOW_HOOK_RELEASE_AWAITER");
function arm(d, hook) {
  if (d.armed)
    return;
  d.armed = true;
  const generation = ++d.armGeneration;
  hook.then((payload) => {
    if (d.armGeneration === generation)
      d.armed = false;
    release(d, payload.runId);
    d.wake?.();
  }, () => {
    if (d.armGeneration === generation)
      d.armed = false;
    d.conflicted = true;
    for (const runId of [...d.waiting.keys()])
      release(d, runId);
    d.wake?.();
  });
}
function disarm(d, hook) {
  if (!d.armed)
    return;
  d.armed = false;
  d.armGeneration++;
  hook[HOOK_RELEASE_AWAITER]?.();
}
async function dispatch(d, parentRunId, createHook, sleep2, readFinished) {
  d.hook ??= createHook({
    token: childRunCompletionToken(parentRunId),
    isSystem: true
  });
  const hook = d.hook;
  try {
    if (!d.registered) {
      const conflict = await hook.getConflict().catch(() => true);
      if (conflict !== null) {
        d.conflicted = true;
        for (const runId of [...d.waiting.keys()])
          release(d, runId);
        d.toCheck.length = 0;
        return;
      }
      d.registered = true;
    }
    if (d.safety === void 0)
      d.safetyIndex = 0;
    while (d.waiting.size > 0 && !d.conflicted) {
      if (d.toCheck.length > 0) {
        const runIds2 = d.toCheck.splice(0);
        for (const runId of await readFinished(runIds2))
          release(d, runId);
        continue;
      }
      arm(d, hook);
      if (d.safety === void 0) {
        const safety2 = sleep2(safetyCheckDelayMs(d.safetyIndex));
        d.safety = safety2;
        void safety2.then(() => {
          if (d.safety === safety2)
            d.safety = void 0;
        });
      }
      const safety = d.safety;
      const nudge = new Promise((resolve2) => {
        d.wake = () => resolve2("nudge");
      });
      const wakeup = await Promise.race([
        safety.then(() => "safety"),
        nudge
      ]);
      d.wake = void 0;
      if (wakeup === "safety") {
        if (d.safety === safety)
          d.safety = void 0;
        d.safetyIndex++;
        d.toCheck.push(...d.waiting.keys());
      }
    }
  } catch {
    d.toCheck.length = 0;
    for (const runId of [...d.waiting.keys()])
      release(d, runId);
  } finally {
    disarm(d, hook);
    d.running = false;
  }
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/runtime/constants.js
var MAX_QUEUE_DELIVERIES = 48;
function getMaxQueueDeliveries() {
  return envNumber("WORKFLOW_MAX_QUEUE_DELIVERIES", MAX_QUEUE_DELIVERIES, {
    integer: true,
    min: 1,
    max: MAX_QUEUE_DELIVERIES
  });
}
var REPLAY_TIMEOUT_MS = 24e4;
var MIN_REPLAY_TIMEOUT_MS = 3e4;
var MAX_REPLAY_TIMEOUT_MS = 78e4;
var warned = globalSingleton("@workflow/core//envWarnings", 1, () => ({
  replayTimeoutValues: /* @__PURE__ */ new Set(),
  maxInlineStepsValues: /* @__PURE__ */ new Set(),
  maxEventsValues: /* @__PURE__ */ new Set()
}));
function warnOnce(raw, message, data) {
  if (warned.replayTimeoutValues.has(raw))
    return;
  warned.replayTimeoutValues.add(raw);
  runtimeLogger.warn(message, data);
}
function getReplayTimeoutMs() {
  const raw = process.env.WORKFLOW_REPLAY_TIMEOUT_MS;
  if (!raw)
    return REPLAY_TIMEOUT_MS;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    warnOnce(raw, "Ignoring WORKFLOW_REPLAY_TIMEOUT_MS: not a positive finite number; using default", { raw, defaultMs: REPLAY_TIMEOUT_MS });
    return REPLAY_TIMEOUT_MS;
  }
  if (parsed < MIN_REPLAY_TIMEOUT_MS) {
    warnOnce(raw, "WORKFLOW_REPLAY_TIMEOUT_MS below minimum; clamped", {
      raw,
      clampedMs: MIN_REPLAY_TIMEOUT_MS,
      minMs: MIN_REPLAY_TIMEOUT_MS
    });
    return MIN_REPLAY_TIMEOUT_MS;
  }
  if (parsed > MAX_REPLAY_TIMEOUT_MS) {
    warnOnce(raw, "WORKFLOW_REPLAY_TIMEOUT_MS above maximum; clamped", {
      raw,
      clampedMs: MAX_REPLAY_TIMEOUT_MS,
      maxMs: MAX_REPLAY_TIMEOUT_MS
    });
    return MAX_REPLAY_TIMEOUT_MS;
  }
  return parsed;
}
var REPLAY_TIMEOUT_MAX_RETRIES = 3;
function getReplayTimeoutMaxRetries() {
  return envNumber("WORKFLOW_REPLAY_TIMEOUT_MAX_RETRIES", REPLAY_TIMEOUT_MAX_RETRIES, { integer: true });
}
var MAX_RUN_AHEAD_RESTARTS = 1;
var MAX_INLINE_STEPS = 3;
var MIN_MAX_INLINE_STEPS = 0;
var MAX_MAX_INLINE_STEPS = 16;
function getMaxInlineSteps() {
  const raw = process.env.WORKFLOW_MAX_INLINE_STEPS;
  if (!raw)
    return MAX_INLINE_STEPS;
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed < 0) {
    if (!warned.maxInlineStepsValues.has(raw)) {
      warned.maxInlineStepsValues.add(raw);
      runtimeLogger.warn("Ignoring WORKFLOW_MAX_INLINE_STEPS: not a nonnegative integer; using default", { raw, defaultValue: MAX_INLINE_STEPS });
    }
    return MAX_INLINE_STEPS;
  }
  if (parsed < MIN_MAX_INLINE_STEPS)
    return MIN_MAX_INLINE_STEPS;
  if (parsed > MAX_MAX_INLINE_STEPS) {
    if (!warned.maxInlineStepsValues.has(raw)) {
      warned.maxInlineStepsValues.add(raw);
      runtimeLogger.warn("WORKFLOW_MAX_INLINE_STEPS above maximum; clamped", {
        raw,
        clampedValue: MAX_MAX_INLINE_STEPS,
        maxValue: MAX_MAX_INLINE_STEPS
      });
    }
    return MAX_MAX_INLINE_STEPS;
  }
  return parsed;
}
function getMaxEventsOverride() {
  const raw = process.env.WORKFLOW_MAX_EVENTS_OVERRIDE;
  if (!raw)
    return void 0;
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    if (!warned.maxEventsValues.has(raw)) {
      warned.maxEventsValues.add(raw);
      runtimeLogger.warn("Ignoring WORKFLOW_MAX_EVENTS_OVERRIDE: not a positive integer; using server limit", { raw });
    }
    return void 0;
  }
  return parsed;
}
function isQuickJSBaselineSnapshotEnabled() {
  const raw = process.env.WORKFLOW_QUICKJS_BASELINE_SNAPSHOT;
  if (raw === void 0 || raw === "")
    return true;
  return !(raw === "0" || raw.toLowerCase() === "false");
}
function isVmRetentionEnabled() {
  const raw = process.env.WORKFLOW_RETAINED_VM;
  if (raw === void 0 || raw === "")
    return true;
  return !(raw === "0" || raw.toLowerCase() === "false");
}
function isOptimisticInlineStartExplicitlyDisabled() {
  const raw = process.env.WORKFLOW_OPTIMISTIC_INLINE_START;
  if (raw === void 0 || raw === "")
    return false;
  return raw === "0" || raw.toLowerCase() === "false";
}
function isOptimisticBackgroundStartEnabled() {
  const raw = process.env.WORKFLOW_OPTIMISTIC_BACKGROUND_START;
  if (raw === void 0 || raw === "")
    return false;
  return raw === "1" || raw.toLowerCase() === "true";
}
function isTurboEnabled() {
  const raw = process.env.WORKFLOW_TURBO;
  if (raw === void 0 || raw === "")
    return true;
  return !(raw === "0" || raw.toLowerCase() === "false");
}
var DYNAMIC_WORKFLOWS_ENV = "WORKFLOW_EXPERIMENTAL_DYNAMIC_WORKFLOWS";
function isDynamicWorkflowsEnabled() {
  const raw = process.env[DYNAMIC_WORKFLOWS_ENV];
  if (raw === void 0)
    return false;
  return raw === "1" || raw.toLowerCase() === "true";
}
var REPLAY_DIVERGENCE_MAX_RETRIES = 3;
function getReplayDivergenceMaxRetries() {
  return envNumber("WORKFLOW_REPLAY_DIVERGENCE_MAX_RETRIES", REPLAY_DIVERGENCE_MAX_RETRIES, { integer: true });
}
var DEPLOYMENT_MISMATCH_MAX_RETRIES = 3;
function getDeploymentMismatchMaxRetries() {
  return envNumber("WORKFLOW_DEPLOYMENT_MISMATCH_MAX_RETRIES", DEPLOYMENT_MISMATCH_MAX_RETRIES, { integer: true, min: 0 });
}
var RUN_AHEAD_DEPTH = 10;
var MAX_RUN_AHEAD_DEPTH = 16;
function getRunAheadDepth() {
  return Math.min(MAX_RUN_AHEAD_DEPTH, envNumber("WORKFLOW_RUN_AHEAD_DEPTH", RUN_AHEAD_DEPTH, {
    integer: true,
    min: 0
  }));
}
var OPEN_WAIT_CLOCK_SKEW_MS = 3e4;
function getOpenWaitClockSkewMs() {
  return envNumber("WORKFLOW_OPEN_WAIT_CLOCK_SKEW_MS", OPEN_WAIT_CLOCK_SKEW_MS, {
    integer: true
  });
}
var MAX_BATCH_EVENTS = 16;
var MAX_IN_BAND_CREATION_BATCH_EVENTS = 64;
var MAX_IN_BAND_CREATION_BATCH_BYTES = 512 * 1024;
var CREATION_EVENT_META_ALLOWANCE_BYTES = 1024;
var STEP_DISPATCH_QUEUE_BATCH_SIZE = 16;
var DEFAULT_STEP_MAX_RETRIES = 3;

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/runtime/world.js
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

// node_modules/.bun/@workflow+world-vercel@5.6.1+fd0131cfa2565288/node_modules/@workflow/world-vercel/dist/analytics.js
var INVALID_ARGUMENT = "INVALID_ARGUMENT";
function invalidArgument(method, field, detail) {
  return new WorkflowWorldError(`${method}: ${field} ${detail}`, {
    code: INVALID_ARGUMENT,
    field
  });
}
var ULID_BODY = "[01234567][0123456789ABCDEFGHJKMNPQRSTVWXYZ]{25}";
var RUN_ID_PATTERN = new RegExp(`^wrun_${ULID_BODY}$`);
var CORRELATION_ID_PATTERN = new RegExp(`^(?:step|hook|wait|attr)_${ULID_BODY}$`);
var EVENT_ID_PATTERN = new RegExp(`^evnt_${ULID_BODY}$`);
var STEP_ID_PATTERN = new RegExp(`^step_${ULID_BODY}$`);
var HOOK_ID_PATTERN = new RegExp(`^hook_${ULID_BODY}$`);
var WAIT_ID_PATTERN = new RegExp(`^wait_${ULID_BODY}$`);
function assertPageLimit(method, limit, maxLimit) {
  if (!Number.isInteger(limit) || limit < 1 || limit > maxLimit) {
    throw invalidArgument(method, "pagination.limit", `must be an integer between 1 and ${maxLimit} (received ${limit})`);
  }
}
function assertRunId(method, runId) {
  if (!RUN_ID_PATTERN.test(runId)) {
    throw invalidArgument(method, "runId", `must be a workflow run id ('wrun_' followed by a ULID), received ${JSON.stringify(runId)}`);
  }
}
function assertCorrelationId(method, correlationId) {
  if (!CORRELATION_ID_PATTERN.test(correlationId)) {
    throw invalidArgument(method, "correlationId", `must be a step, hook, wait, or attribute id, received ${JSON.stringify(correlationId)}`);
  }
}
function assertEventId(method, eventId) {
  if (!EVENT_ID_PATTERN.test(eventId)) {
    throw invalidArgument(method, "eventId", `must be an event id ('evnt_' followed by a ULID), received ${JSON.stringify(eventId)}`);
  }
}
function assertStepId(method, stepId) {
  if (!STEP_ID_PATTERN.test(stepId)) {
    throw invalidArgument(method, "stepId", `must be a step id ('step_' followed by a ULID), received ${JSON.stringify(stepId)}`);
  }
}
function assertHookId(method, hookId) {
  if (!HOOK_ID_PATTERN.test(hookId)) {
    throw invalidArgument(method, "hookId", `must be a hook id ('hook_' followed by a ULID), received ${JSON.stringify(hookId)}`);
  }
}
function assertWaitId(method, waitId) {
  if (!WAIT_ID_PATTERN.test(waitId)) {
    throw invalidArgument(method, "waitId", `must be a wait id ('wait_' followed by a ULID), received ${JSON.stringify(waitId)}`);
  }
}
function assertAttributeFilters(method, attributes) {
  const entries = Object.entries(attributes);
  if (entries.length > ANALYTICS_MAX_ATTRIBUTE_FILTERS) {
    throw invalidArgument(method, "attributes", `may filter by at most ${ANALYTICS_MAX_ATTRIBUTE_FILTERS} pairs (received ${entries.length})`);
  }
  for (const [key, value] of entries) {
    if (!AttributeKeySchema.safeParse(key).success) {
      throw invalidArgument(method, "attributes", `key must be 1 to ${ATTRIBUTE_KEY_MAX_LENGTH} characters, received ${key.length} in ${JSON.stringify(key)}`);
    }
    if (!AttributeValueSchema.safeParse(value).success) {
      throw invalidArgument(method, "attributes", `value for ${JSON.stringify(key)} must be at most ${ATTRIBUTE_VALUE_MAX_BYTES} UTF-8 bytes (received ${new TextEncoder().encode(value).length})`);
    }
  }
}
function assertDateWindow(method, startTime, endTime) {
  if (startTime === void 0 && endTime === void 0)
    return;
  if (startTime === void 0 || endTime === void 0) {
    const given = startTime === void 0 ? "endTime" : "startTime";
    const missing = startTime === void 0 ? "startTime" : "endTime";
    throw invalidArgument(method, missing, `is required when ${given} is provided; supply both or neither`);
  }
  const start = new Date(startTime).getTime();
  const end = new Date(endTime).getTime();
  if (!Number.isFinite(start)) {
    throw invalidArgument(method, "startTime", `must be a parseable datetime, received ${JSON.stringify(startTime)}`);
  }
  if (!Number.isFinite(end)) {
    throw invalidArgument(method, "endTime", `must be a parseable datetime, received ${JSON.stringify(endTime)}`);
  }
  if (start > end) {
    throw invalidArgument(method, "startTime", `must be before or equal to endTime (received startTime=${JSON.stringify(startTime)}, endTime=${JSON.stringify(endTime)})`);
  }
}
function appendPagination(method, params, pagination, maxLimit) {
  if (pagination?.limit !== void 0) {
    assertPageLimit(method, pagination.limit, maxLimit);
    params.set("limit", pagination.limit.toString());
  }
  if (pagination?.cursor)
    params.set("cursor", pagination.cursor);
  if (pagination?.sortOrder)
    params.set("sortOrder", pagination.sortOrder);
}
function createQueryString(params) {
  const query = params.toString();
  return query ? `?${query}` : "";
}
function normalizeEventIds(method, eventIds) {
  const uniqueEventIds = [...new Set(eventIds)];
  if (uniqueEventIds.length === 0) {
    throw invalidArgument(method, "eventIds", "must contain at least one id");
  }
  if (uniqueEventIds.length > ANALYTICS_EVENTS_GET_MANY_LIMIT) {
    throw invalidArgument(method, "eventIds", `must contain at most ${ANALYTICS_EVENTS_GET_MANY_LIMIT} unique ids (received ${uniqueEventIds.length})`);
  }
  for (const eventId of uniqueEventIds)
    assertEventId(method, eventId);
  return uniqueEventIds;
}
function appendAttributeListParams(method, searchParams, params) {
  assertDateWindow(method, params.startTime, params.endTime);
  if (params.workflowName !== void 0) {
    searchParams.set("workflowName", params.workflowName);
  }
  if (params.startTime !== void 0 && params.endTime !== void 0) {
    searchParams.set("startTime", params.startTime);
    searchParams.set("endTime", params.endTime);
  }
  appendPagination(method, searchParams, params.pagination, ANALYTICS_PAGE_LIMIT);
}
function createAnalytics(config) {
  return {
    runs: {
      get(runId) {
        assertRunId("analytics.runs.get", runId);
        return makeRequest({
          endpoint: `/v2/analytics/runs/${encodeURIComponent(runId)}`,
          config,
          schema: AnalyticsRunSchema
        });
      },
      list(params = {}) {
        assertDateWindow("analytics.runs.list", params.startTime, params.endTime);
        const searchParams = new URLSearchParams();
        if (params.workflowName !== void 0) {
          searchParams.set("workflowName", params.workflowName);
        }
        if (params.status) {
          searchParams.set("status", params.status);
        }
        if (params.startTime !== void 0 && params.endTime !== void 0) {
          searchParams.set("startTime", params.startTime);
          searchParams.set("endTime", params.endTime);
        }
        if (params.attributes && Object.keys(params.attributes).length > 0) {
          assertAttributeFilters("analytics.runs.list", params.attributes);
          searchParams.set("attributes", JSON.stringify(params.attributes));
        }
        appendPagination("analytics.runs.list", searchParams, params.pagination, ANALYTICS_PAGE_LIMIT);
        return makeRequest({
          endpoint: `/v2/analytics/runs${createQueryString(searchParams)}`,
          config,
          schema: PaginatedResponseSchema(AnalyticsRunSchema)
        });
      }
    },
    attributes: {
      list(params = {}) {
        const searchParams = new URLSearchParams();
        appendAttributeListParams("analytics.attributes.list", searchParams, params);
        return makeRequest({
          endpoint: `/v2/analytics/attributes${createQueryString(searchParams)}`,
          config,
          schema: PaginatedResponseSchema(AnalyticsAttributeKeySchema)
        });
      }
    },
    steps: {
      get(runId, stepId) {
        assertRunId("analytics.steps.get", runId);
        assertStepId("analytics.steps.get", stepId);
        return makeRequest({
          endpoint: `/v2/analytics/runs/${encodeURIComponent(runId)}/steps/${encodeURIComponent(stepId)}`,
          config,
          schema: AnalyticsStepSchema
        });
      },
      list(params) {
        assertRunId("analytics.steps.list", params.runId);
        const searchParams = new URLSearchParams();
        appendPagination("analytics.steps.list", searchParams, params.pagination, ANALYTICS_RUN_SCOPED_PAGE_LIMIT);
        return makeRequest({
          endpoint: `/v2/analytics/runs/${encodeURIComponent(params.runId)}/steps${createQueryString(searchParams)}`,
          config,
          schema: PaginatedResponseSchema(AnalyticsStepSchema)
        });
      }
    },
    events: {
      get(runId, eventId) {
        assertRunId("analytics.events.get", runId);
        assertEventId("analytics.events.get", eventId);
        return makeRequest({
          endpoint: `/v2/analytics/runs/${encodeURIComponent(runId)}/events/${encodeURIComponent(eventId)}`,
          config,
          schema: AnalyticsEventSchema
        });
      },
      getMany(runId, eventIds) {
        assertRunId("analytics.events.getMany", runId);
        return makeRequest({
          endpoint: `/v2/analytics/runs/${encodeURIComponent(runId)}/events/get-many`,
          options: { method: "POST" },
          data: {
            eventIds: normalizeEventIds("analytics.events.getMany", eventIds)
          },
          config,
          schema: AnalyticsEventSchema.array()
        });
      },
      list(params) {
        assertRunId("analytics.events.list", params.runId);
        const searchParams = new URLSearchParams();
        if (params.eventType) {
          searchParams.set("eventType", params.eventType);
        }
        if (params.correlationId !== void 0) {
          assertCorrelationId("analytics.events.list", params.correlationId);
          searchParams.set("correlationId", params.correlationId);
        }
        appendPagination("analytics.events.list", searchParams, params.pagination, ANALYTICS_RUN_SCOPED_PAGE_LIMIT);
        return makeRequest({
          endpoint: `/v2/analytics/runs/${encodeURIComponent(params.runId)}/events${createQueryString(searchParams)}`,
          config,
          schema: PaginatedResponseSchema(AnalyticsEventSchema)
        });
      },
      /**
       * @deprecated Use `list({ runId, correlationId })`. Kept as its own
       * implementation rather than delegating: `list` treats
       * `correlationId` as optional and skips an empty one, where this
       * method requires it, so a delegation would turn an empty id into an
       * unfiltered listing of the run.
       */
      listByCorrelationId(params) {
        assertRunId("analytics.events.listByCorrelationId", params.runId);
        assertCorrelationId("analytics.events.listByCorrelationId", params.correlationId);
        const searchParams = new URLSearchParams();
        searchParams.set("correlationId", params.correlationId);
        appendPagination("analytics.events.listByCorrelationId", searchParams, params.pagination, ANALYTICS_RUN_SCOPED_PAGE_LIMIT);
        return makeRequest({
          endpoint: `/v2/analytics/runs/${encodeURIComponent(params.runId)}/events${createQueryString(searchParams)}`,
          config,
          schema: PaginatedResponseSchema(AnalyticsEventSchema)
        });
      }
    },
    hooks: {
      get(hookId, params) {
        assertHookId("analytics.hooks.get", hookId);
        const searchParams = new URLSearchParams();
        if (params?.runId !== void 0) {
          assertRunId("analytics.hooks.get", params.runId);
          searchParams.set("runId", params.runId);
        }
        return makeRequest({
          endpoint: `/v2/analytics/hooks/${encodeURIComponent(hookId)}${createQueryString(searchParams)}`,
          config,
          schema: AnalyticsHookSchema
        });
      },
      list(params) {
        assertRunId("analytics.hooks.list", params.runId);
        const searchParams = new URLSearchParams();
        searchParams.set("runId", params.runId);
        appendPagination("analytics.hooks.list", searchParams, params.pagination, ANALYTICS_PAGE_LIMIT);
        return makeRequest({
          endpoint: `/v2/analytics/hooks${createQueryString(searchParams)}`,
          config,
          schema: PaginatedResponseSchema(AnalyticsHookSchema)
        });
      }
    },
    waits: {
      get(runId, waitId) {
        assertRunId("analytics.waits.get", runId);
        assertWaitId("analytics.waits.get", waitId);
        return makeRequest({
          endpoint: `/v2/analytics/runs/${encodeURIComponent(runId)}/waits/${encodeURIComponent(waitId)}`,
          config,
          schema: AnalyticsWaitSchema
        });
      },
      list(params) {
        assertRunId("analytics.waits.list", params.runId);
        const searchParams = new URLSearchParams();
        if (params.status) {
          searchParams.set("status", params.status);
        }
        appendPagination("analytics.waits.list", searchParams, params.pagination, ANALYTICS_RUN_SCOPED_PAGE_LIMIT);
        return makeRequest({
          endpoint: `/v2/analytics/runs/${encodeURIComponent(params.runId)}/waits${createQueryString(searchParams)}`,
          config,
          schema: PaginatedResponseSchema(AnalyticsWaitSchema)
        });
      }
    }
  };
}

// node_modules/.bun/@workflow+world-vercel@5.6.1+fd0131cfa2565288/node_modules/@workflow/world-vercel/dist/run-id/codec.js
var ENCODING = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
var DECODE_TABLE = (() => {
  const table = new Int8Array(128).fill(-1);
  for (let i = 0; i < ENCODING.length; i++) {
    table[ENCODING.charCodeAt(i)] = i;
  }
  for (let i = 0; i < ENCODING.length; i++) {
    const lower = ENCODING[i].toLowerCase();
    if (lower !== ENCODING[i]) {
      table[lower.charCodeAt(0)] = i;
    }
  }
  return table;
})();
var ULID_LENGTH = 26;
var ULID_BYTE_LENGTH = 16;
var TAG_BIT_MASK = 128;
var REGION_MASK = 252;
var VERSION_HIGH_MASK = 3;
var VERSION_LOW_MASK = 224;
var REGION_BYTE_INDEX = 6;
var VERSION_LOW_BYTE_INDEX = 7;
var VERSION_BIT_WIDTH = 5;
var REGION_BIT_WIDTH = 6;
var MAX_VERSION = (1 << VERSION_BIT_WIDTH) - 1;
var MAX_REGION = (1 << REGION_BIT_WIDTH) - 1;
function ulidToBytes(ulid) {
  if (typeof ulid !== "string") {
    throw new TypeError(`Expected ULID string, got ${typeof ulid}`);
  }
  if (ulid.length !== ULID_LENGTH) {
    throw new Error(`Invalid ULID length: expected ${ULID_LENGTH}, got ${ulid.length}`);
  }
  const values = new Uint8Array(ULID_LENGTH);
  for (let i = 0; i < ULID_LENGTH; i++) {
    const code = ulid.charCodeAt(i);
    const v = code < 128 ? DECODE_TABLE[code] : -1;
    if (v < 0) {
      throw new Error(`Invalid Crockford-Base32 character at index ${i}: ${JSON.stringify(ulid[i])}`);
    }
    values[i] = v;
  }
  if ((values[0] & 24) !== 0) {
    throw new Error(`Invalid ULID: top 2 bits must be zero (first char > '7'): ${JSON.stringify(ulid[0])}`);
  }
  const out = new Uint8Array(ULID_BYTE_LENGTH);
  let bitBuf = values[0] & 7;
  let bitCount = 3;
  let outIdx = 0;
  for (let i = 1; i < ULID_LENGTH; i++) {
    bitBuf = bitBuf << 5 | values[i];
    bitCount += 5;
    while (bitCount >= 8) {
      bitCount -= 8;
      out[outIdx++] = bitBuf >> bitCount & 255;
    }
  }
  if (outIdx !== ULID_BYTE_LENGTH || bitCount !== 0) {
    throw new Error("Internal error: ULID bit packing did not consume cleanly");
  }
  return out;
}
function bytesToUlid(bytes) {
  if (bytes.length !== ULID_BYTE_LENGTH) {
    throw new Error(`Invalid byte length: expected ${ULID_BYTE_LENGTH}, got ${bytes.length}`);
  }
  let bitBuf = 0;
  let bitCount = 0;
  bitBuf = 0;
  bitCount = 2;
  let out = "";
  for (let i = 0; i < ULID_BYTE_LENGTH; i++) {
    bitBuf = bitBuf << 8 | bytes[i];
    bitCount += 8;
    while (bitCount >= 5) {
      bitCount -= 5;
      out += ENCODING[bitBuf >> bitCount & 31];
    }
  }
  if (out.length !== ULID_LENGTH || bitCount !== 0) {
    throw new Error("Internal error: ULID bit packing did not flush cleanly");
  }
  return out;
}

// node_modules/.bun/@workflow+world-vercel@5.6.1+fd0131cfa2565288/node_modules/@workflow/world-vercel/dist/run-id/regions.js
var REGION_IDS = {
  unknown: 0,
  iad1: 1,
  sfo1: 2,
  pdx1: 3,
  cle1: 4,
  yul1: 5,
  gru1: 6,
  dub1: 7,
  lhr1: 8,
  cdg1: 9,
  fra1: 10,
  bru1: 11,
  arn1: 12,
  hel1: 13,
  zrh1: 14,
  cpt1: 15,
  dxb1: 16,
  bom1: 17,
  sin1: 18,
  hkg1: 19,
  hnd1: 20,
  icn1: 21,
  kix1: 22,
  syd1: 23
};
var DEFAULT_REGION_CODE = "iad1";
var REGION_CODES_BY_ID = new Map(Object.entries(REGION_IDS).filter((entry) => entry[0] !== "unknown").map(([code, id]) => [id, code]));
function lookupRegion(regionId) {
  return REGION_CODES_BY_ID.get(regionId) ?? null;
}
function isKnownRegionCode(code) {
  return code !== void 0 && code !== "unknown" && Object.hasOwn(REGION_IDS, code);
}

// node_modules/.bun/@workflow+world-vercel@5.6.1+fd0131cfa2565288/node_modules/@workflow/world-vercel/dist/run-id/index.js
var CURRENT_VERSION = 1;
function isRegionCode(value) {
  return typeof value === "string" && value !== "unknown" && Object.hasOwn(REGION_IDS, value);
}
function encode2(ulid, region, options = {}) {
  let regionId;
  if (typeof region === "number") {
    if (!Number.isInteger(region) || region < 0 || region > MAX_REGION) {
      throw new RangeError(`regionId must be an integer in [0, ${MAX_REGION}]; got ${region}`);
    }
    regionId = region;
  } else if (isRegionCode(region)) {
    regionId = REGION_IDS[region];
  } else {
    throw new Error(`Unknown region: ${String(region)}`);
  }
  const version3 = options.version ?? CURRENT_VERSION;
  if (!Number.isInteger(version3) || version3 < 0 || version3 > MAX_VERSION) {
    throw new RangeError(`version must be an integer in [0, ${MAX_VERSION}]; got ${version3}`);
  }
  const bytes = ulidToBytes(ulid);
  bytes[0] = bytes[0] | TAG_BIT_MASK;
  const regionShifted = (regionId & MAX_REGION) << 2;
  const versionHigh = version3 >> 3 & VERSION_HIGH_MASK;
  const versionLow = (version3 & 7) << 5;
  bytes[REGION_BYTE_INDEX] = bytes[REGION_BYTE_INDEX] & ~(REGION_MASK | VERSION_HIGH_MASK) | regionShifted | versionHigh;
  bytes[VERSION_LOW_BYTE_INDEX] = bytes[VERSION_LOW_BYTE_INDEX] & ~VERSION_LOW_MASK | versionLow;
  return bytesToUlid(bytes);
}
function decode2(taggedUlid) {
  const bytes = ulidToBytes(taggedUlid);
  const tagged = (bytes[0] & TAG_BIT_MASK) !== 0;
  bytes[0] = bytes[0] & ~TAG_BIT_MASK;
  const ulid = bytesToUlid(bytes);
  if (!tagged) {
    return { tagged: false, ulid, version: null, regionId: null, region: null };
  }
  const regionId = (bytes[REGION_BYTE_INDEX] & REGION_MASK) >> 2;
  const version3 = (bytes[REGION_BYTE_INDEX] & VERSION_HIGH_MASK) << 3 | (bytes[VERSION_LOW_BYTE_INDEX] & VERSION_LOW_MASK) >> 5;
  return {
    tagged: true,
    ulid,
    version: version3,
    regionId,
    region: lookupRegion(regionId)
  };
}

// node_modules/.bun/@workflow+world-vercel@5.6.1+fd0131cfa2565288/node_modules/@workflow/world-vercel/dist/create-run-id.js
var runIds = globalSingleton("@workflow/world-vercel//runIdFactory", 1, () => ({
  ulid: monotonicFactory(),
  lastRunId: void 0
}));
function bumpAboveMetadata(ulidStr) {
  const bytes = ulidToBytes(ulidStr);
  let i = 5;
  let carry = 1;
  while (i >= 0 && carry > 0) {
    const sum = bytes[i] + carry;
    bytes[i] = sum & 255;
    carry = sum >> 8;
    i--;
  }
  if (carry > 0) {
    throw new Error("ULID space exhausted");
  }
  return bytesToUlid(bytes);
}
function coerceRegion(value) {
  if (typeof value !== "string" || value === "" || value === "unknown") {
    return null;
  }
  return Object.hasOwn(REGION_IDS, value) ? value : null;
}
function resolveRegion(options) {
  return coerceRegion(options?.region) ?? coerceRegion(process.env.VERCEL_REGION) ?? DEFAULT_REGION_CODE;
}
function createRunId(options) {
  const region = resolveRegion(options);
  const regionId = REGION_IDS[region];
  let candidate = encode2(runIds.ulid(), regionId);
  if (runIds.lastRunId !== void 0) {
    while (candidate <= runIds.lastRunId) {
      candidate = encode2(bumpAboveMetadata(runIds.lastRunId), regionId);
    }
  }
  runIds.lastRunId = candidate;
  return candidate;
}
function regionForRunId(runId) {
  const bare = runId.startsWith("wrun_") ? runId.slice("wrun_".length) : runId;
  try {
    const decoded = decode2(bare);
    return decoded.tagged && decoded.region ? decoded.region : DEFAULT_REGION_CODE;
  } catch {
    return null;
  }
}
function describeRun(run) {
  const runId = run.runId;
  if (typeof runId !== "string" || runId.length === 0) {
    return null;
  }
  return { region: regionForRunId(runId) };
}

// node_modules/.bun/@workflow+world-vercel@5.6.1+fd0131cfa2565288/node_modules/@workflow/world-vercel/dist/dynamic-code.js
var UploadResponseSchema = external_exports.object({
  /** Ref key to send as `run_created`'s `eventData.dynamicWorkflowCodeRef`. */
  ref: external_exports.string().min(1),
  /** Stored byte count, echoed back for observability. */
  byteSize: external_exports.number().int().nonnegative().optional()
});
async function uploadDynamicWorkflowCode(runId, params, config) {
  const { baseUrl, headers } = await getHttpConfig(config);
  const url = `${baseUrl}/v4/runs/${encodeURIComponent(runId)}/dynamic-code?workflowName=${encodeURIComponent(params.workflowName)}`;
  const requestHeaders = new Headers(headers);
  requestHeaders.set("Content-Type", "application/octet-stream");
  requestHeaders.set("Accept", "application/json");
  requestHeaders.set("Content-Length", String(params.code.byteLength));
  const opName = "uploadDynamicWorkflowCode";
  const response = await instrumentedFetch({
    method: "POST",
    url,
    headers: requestHeaders,
    body: params.code,
    dispatcher: getEventsDispatcher(config),
    logLabel: opName
    // No buildError override: the upload's error bodies are the standard
    // JSON `{ error, message }` envelope, which instrumentedFetch's default
    // path already turns into the right typed error.
  });
  return UploadResponseSchema.parse(await response.json()).ref;
}

// node_modules/.bun/@workflow+world-vercel@5.6.1+fd0131cfa2565288/node_modules/@workflow/world-vercel/dist/encryption.js
import { webcrypto } from "node:crypto";
var KEY_BYTES = 32;
var RunKeyFetchError = class extends Error {
  status;
  constructor(message, status) {
    super(message);
    this.name = "RunKeyFetchError";
    this.status = status;
  }
};
async function deriveRunKey(deploymentKey, projectId, runId) {
  if (deploymentKey.length !== KEY_BYTES) {
    throw new Error(`Invalid deployment key length: expected ${KEY_BYTES} bytes for AES-256, got ${deploymentKey.length} bytes`);
  }
  if (!projectId || typeof projectId !== "string") {
    throw new Error("projectId must be a non-empty string");
  }
  const baseKey = await webcrypto.subtle.importKey("raw", deploymentKey, "HKDF", false, ["deriveBits"]);
  const info = new TextEncoder().encode(`${projectId}|${runId}`);
  const derivedBits = await webcrypto.subtle.deriveBits(
    {
      name: "HKDF",
      hash: "SHA-256",
      salt: new Uint8Array(32),
      info
    },
    baseKey,
    KEY_BYTES * 8
    // bits
  );
  return new Uint8Array(derivedBits);
}
async function fetchRunKey(deploymentId, projectId, runId, options) {
  const token = await resolveVercelApiToken({ token: options?.token });
  if (!token) {
    throw new Error("Cannot fetch run key: no OIDC token or VERCEL_TOKEN available");
  }
  const params = new URLSearchParams({ projectId, runId });
  if (options?.teamId) {
    params.set("teamId", options.teamId);
  }
  const response = await instrumentedFetch({
    method: "GET",
    url: `https://api.vercel.com/v1/workflow/run-key/${deploymentId}?${params}`,
    headers: new Headers({ Authorization: `Bearer ${token}` }),
    dispatcher: getDispatcher({ dispatcher: options?.dispatcher }),
    peerService: "vercel-api",
    // Preserve the prior no-timeout behavior for this Vercel-API call; the
    // shared RetryAgent still handles transient/5xx retries.
    timeoutMs: null,
    buildError: async (res) => {
      let body;
      try {
        body = await res.text();
      } catch {
        body = "<unable to read response body>";
      }
      return new RunKeyFetchError(`Failed to fetch run key for ${runId} (deployment ${deploymentId}): HTTP ${res.status} ${res.statusText}${body ? ` \u2014 ${body}` : ""}`, res.status);
    }
  });
  const data = await response.json();
  const result = object({ key: string().nullable() }).safeParse(data);
  if (!result.success) {
    throw new Error(`Invalid response from Vercel API: expected { key: string | null }. Zod error: ${result.error.message}`);
  }
  if (result.data.key === null) {
    return void 0;
  }
  return Buffer.from(result.data.key, "base64");
}
function createGetEncryptionKeyForRun(projectId, teamId, token, dispatcher) {
  if (!projectId)
    return void 0;
  const isServerlessRuntime = process.env.VERCEL === "1";
  let localDeploymentKey;
  function getLocalDeploymentKey() {
    if (localDeploymentKey)
      return localDeploymentKey;
    const deploymentKeyBase64 = process.env.VERCEL_DEPLOYMENT_KEY;
    if (!deploymentKeyBase64)
      return void 0;
    localDeploymentKey = Buffer.from(deploymentKeyBase64, "base64");
    return localDeploymentKey;
  }
  return async function getEncryptionKeyForRun(run, context) {
    const runId = typeof run === "string" ? run : run.runId;
    const deploymentId = typeof run === "string" ? context?.deploymentId : run.deploymentId;
    if (isServerlessRuntime) {
      if (!deploymentId || deploymentId === process.env.VERCEL_DEPLOYMENT_ID) {
        const localKey = getLocalDeploymentKey();
        if (!localKey)
          return void 0;
        return deriveRunKey(localKey, projectId, runId);
      }
    }
    if (!deploymentId)
      return void 0;
    return fetchRunKey(deploymentId, projectId, runId, {
      token,
      teamId,
      dispatcher
    });
  };
}

// node_modules/.bun/@workflow+world-vercel@5.6.1+fd0131cfa2565288/node_modules/@workflow/world-vercel/dist/execution-context.js
var MAX_EXECUTION_CONTEXT_BYTES = 2048;
function validateRunExecutionContext(value) {
  let json;
  try {
    json = JSON.stringify(value);
  } catch (error) {
    throw new WorkflowRuntimeError("Dynamic workflow execution context must be JSON serializable.", { cause: error });
  }
  const bytes = new TextEncoder().encode(json).byteLength;
  if (bytes > MAX_EXECUTION_CONTEXT_BYTES) {
    throw new WorkflowRuntimeError(`Dynamic workflow execution context is ${bytes} bytes, exceeding the ${MAX_EXECUTION_CONTEXT_BYTES}-byte limit, so no run was created. Each step binding counts its alias and its step ID, which comes from the step's file path and function name and is usually the longer of the two; the \`exportName\` counts too. Bind fewer steps through \`experimental_dynamic.steps\`, or shorten the aliases, the step files' paths or names, or the \`exportName\`.`);
  }
}

// node_modules/.bun/@workflow+world-vercel@5.6.1+fd0131cfa2565288/node_modules/@workflow/world-vercel/dist/instrumentObject.js
var WORKFLOW_SERVER_SERVICE = {
  peerService: "workflow-server",
  rpcSystem: "http",
  rpcService: "workflow-server"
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
function extractWorkflowAttributes(prefix2, methodName, args) {
  const methodKey = `${prefix2}.${methodName}`;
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
function instrumentObject(prefix2, o) {
  const handlers = {};
  for (const key of Object.keys(o)) {
    if (typeof o[key] !== "function") {
      handlers[key] = o[key];
    } else {
      const f = o[key];
      const methodName = String(key);
      handlers[key] = async (...args) => {
        let spanName = `${prefix2}.${methodName}`;
        if (prefix2 === "world.events" && methodName === "create") {
          const eventType = extractEventType(args);
          if (eventType) {
            spanName = `${prefix2}.${methodName} ${eventType}`;
          }
        }
        let batchAttributes;
        if (prefix2 === "world.events" && methodName === "createBatch") {
          const events = args[1];
          if (Array.isArray(events)) {
            const counts = /* @__PURE__ */ new Map();
            for (const item of events) {
              const eventType = item?.event?.eventType;
              if (typeof eventType === "string") {
                counts.set(eventType, (counts.get(eventType) ?? 0) + 1);
              }
            }
            batchAttributes = {
              "workflow.batch.size": events.length,
              // Sorted by type, so the same batch composition always renders
              // the same string. Map iteration is first-seen order, which
              // depends on frame order (a pre-claimed fold leads with a
              // pair while a pure eager fold leads with its creates), and an
              // unstable string is not groupable as a telemetry dimension.
              "workflow.batch.shape": [...counts].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0).map(([type, count]) => `${type}:${count}`).join(",")
            };
          }
        }
        return trace(spanName, { kind: await getSpanKind("CLIENT") }, async (span) => {
          span?.setAttributes({
            ...PeerService(WORKFLOW_SERVER_SERVICE.peerService),
            ...RpcSystem(WORKFLOW_SERVER_SERVICE.rpcSystem),
            ...RpcService(WORKFLOW_SERVER_SERVICE.rpcService),
            ...RpcMethod(spanName),
            ...extractWorkflowAttributes(prefix2, methodName, args),
            ...batchAttributes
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

// node_modules/.bun/@workflow+world-vercel@5.6.1+fd0131cfa2565288/node_modules/@workflow/world-vercel/dist/queue.js
import { AsyncLocalStorage } from "node:async_hooks";

// node_modules/.bun/@vercel+queue@0.11.0+fd0131cfa2565288/node_modules/@vercel/queue/dist/index.mjs
import assert from "assert/strict";

// node_modules/.bun/mixpart@0.0.6/node_modules/mixpart/dist/index.mjs
var MultipartParseError = class extends Error {
  constructor(message) {
    super(message);
    this.name = "MultipartParseError";
  }
};
function createSearch(pattern) {
  const needle = new TextEncoder().encode(pattern);
  return (haystack, start = 0) => Buffer.prototype.indexOf.call(haystack, needle, start);
}
function createPartialTailSearch(pattern) {
  const needle = new TextEncoder().encode(pattern);
  const byteIndexes = {};
  for (let i = 0; i < needle.length; ++i) {
    const byte = needle[i];
    if (byteIndexes[byte] === void 0) byteIndexes[byte] = [];
    byteIndexes[byte].push(i);
  }
  return function(haystack) {
    const haystackEnd = haystack.length - 1;
    if (haystack[haystackEnd] in byteIndexes) {
      const indexes = byteIndexes[haystack[haystackEnd]];
      for (let i = indexes.length - 1; i >= 0; --i) {
        for (let j = indexes[i], k = haystackEnd; j >= 0 && haystack[k] === needle[j]; --j, --k) {
          if (j === 0) return k;
        }
      }
    }
    return -1;
  };
}
function parseHeaders(headerBytes) {
  const headerText = new TextDecoder("iso-8859-1").decode(headerBytes);
  const lines = headerText.trim().split(/\r?\n/);
  const headerInit = [];
  for (const line of lines) {
    const colonIndex = line.indexOf(":");
    if (colonIndex > 0) {
      const name = line.slice(0, colonIndex).trim();
      const value = line.slice(colonIndex + 1).trim();
      headerInit.push([name, value]);
    }
  }
  return new Headers(headerInit);
}
function extractBoundary(contentType) {
  const boundaryMatch = contentType.match(/boundary=(?:"([^"]+)"|([^;]+))/i);
  if (!boundaryMatch) {
    throw new MultipartParseError("No boundary found in Content-Type header");
  }
  return boundaryMatch[1] ?? boundaryMatch[2];
}
var AsyncMessageQueue = class {
  queue = [];
  waiters = [];
  finished = false;
  cancelled = false;
  error = null;
  /**
   * Producer: Enqueue a message for consumption
   */
  enqueue(message) {
    if (this.finished || this.cancelled) return;
    if (this.waiters.length > 0) {
      const waiter = this.waiters.shift();
      waiter.resolve(message);
    } else {
      this.queue.push(message);
    }
  }
  /**
   * Producer: Signal completion (with optional error)
   */
  finish(error) {
    if (this.finished) return;
    this.finished = true;
    this.error = error || null;
    while (this.waiters.length > 0) {
      const waiter = this.waiters.shift();
      if (error) {
        waiter.reject(error);
      } else {
        waiter.resolve(null);
      }
    }
  }
  /**
   * Consumer: Cancel the queue (stops accepting new messages and notifies waiters)
   */
  cancel() {
    if (this.cancelled || this.finished) return;
    this.cancelled = true;
    while (this.waiters.length > 0) {
      const waiter = this.waiters.shift();
      waiter.resolve(null);
    }
  }
  /**
   * Consumer: Dequeue next message (or null if finished/cancelled)
   */
  async dequeue() {
    if (this.queue.length > 0) {
      return this.queue.shift();
    }
    if (this.finished || this.cancelled) {
      if (this.error) throw this.error;
      return null;
    }
    return new Promise((resolve2, reject) => {
      this.waiters.push({ resolve: resolve2, reject });
    });
  }
  /**
   * Check if the queue is in a terminal state
   */
  get isTerminal() {
    return this.finished || this.cancelled;
  }
};
async function* parseMultipartStream(response, options) {
  if (!response.body) {
    throw new MultipartParseError("Response body is null");
  }
  const contentType = response.headers.get("content-type");
  if (!contentType) {
    throw new MultipartParseError("Missing Content-Type header");
  }
  const boundary = extractBoundary(contentType);
  const parser = new StreamingMultipartParser(boundary, options);
  yield* parser.parseStream(response.body);
}
var StreamingMultipartParser = class {
  boundary;
  findOpeningBoundary;
  openingBoundaryLength;
  findBoundary;
  findPartialTailBoundary;
  boundaryLength;
  findDoubleNewline;
  // Safety limits
  maxHeaderSize;
  maxBoundaryBuffer;
  state = 0;
  buffer = null;
  currentHeaders = new Headers();
  currentPayloadController = null;
  constructor(boundary, options = {}) {
    this.boundary = boundary;
    this.findOpeningBoundary = createSearch(`--${boundary}`);
    this.openingBoundaryLength = 2 + boundary.length;
    this.findBoundary = createSearch(`\r
--${boundary}`);
    this.findPartialTailBoundary = createPartialTailSearch(`\r
--${boundary}`);
    this.boundaryLength = 4 + boundary.length;
    this.findDoubleNewline = createSearch("\r\n\r\n");
    this.maxHeaderSize = options.maxHeaderSize ?? 65536;
    this.maxBoundaryBuffer = options.maxBoundaryBuffer ?? 8192;
  }
  async *parseStream(stream) {
    const reader = stream.getReader();
    const messageQueue = new AsyncMessageQueue();
    const producer = this.startProducer(reader, messageQueue);
    try {
      yield* this.consumeMessages(messageQueue);
    } finally {
      messageQueue.cancel();
      this.closeCurrentPayload();
      try {
        await reader.cancel();
      } catch (error) {
      }
      await producer;
    }
  }
  /**
   * Producer: Continuously read chunks and parse messages
   */
  async startProducer(reader, messageQueue) {
    try {
      while (!messageQueue.isTerminal) {
        let result;
        try {
          result = await reader.read();
        } catch (readError) {
          if (readError instanceof Error && (readError.name === "AbortError" || readError.constructor.name === "AbortError" || readError.name === "TimeoutError" || readError.constructor.name === "TimeoutError")) {
            break;
          }
          throw readError;
        }
        const { done, value } = result;
        if (done) {
          if (this.buffer !== null && this.buffer.length > 0) {
            const messages2 = this.write(new Uint8Array(0));
            for (const message of messages2) {
              if (messageQueue.isTerminal) break;
              messageQueue.enqueue(message);
            }
          }
          if (this.state !== 4) {
            if (this.state === 0) {
              throw new MultipartParseError(
                "Invalid multipart stream: missing initial boundary"
              );
            }
            throw new MultipartParseError("Unexpected end of stream");
          }
          break;
        }
        if (!(value instanceof Uint8Array)) {
          throw new MultipartParseError(
            `Invalid chunk type: expected Uint8Array, got ${typeof value}`
          );
        }
        const messages = this.write(value);
        for (const message of messages) {
          if (messageQueue.isTerminal) break;
          messageQueue.enqueue(message);
        }
      }
      if (!messageQueue.isTerminal) {
        messageQueue.finish();
      }
    } catch (error) {
      this.closeCurrentPayload(error);
      if (!messageQueue.isTerminal) {
        messageQueue.finish(error);
      }
    } finally {
      try {
        reader.releaseLock();
      } catch (error) {
      }
    }
  }
  /**
   * Consumer: Yield messages from the queue
   */
  async *consumeMessages(messageQueue) {
    while (true) {
      const message = await messageQueue.dequeue();
      if (message === null) {
        break;
      }
      yield message;
    }
  }
  /**
   * Process a chunk of data through the state machine and return any complete messages.
   *
   * Returns an array because a single chunk can contain multiple complete messages
   * when small messages with headers + body + boundary all fit in one network chunk.
   * All messages must be captured and queued to maintain proper message ordering.
   */
  write(chunk) {
    const newMessages = [];
    if (this.state === 4) {
      throw new MultipartParseError("Unexpected data after end of stream");
    }
    let index = 0;
    let chunkLength = chunk.length;
    if (this.buffer !== null) {
      const bufferLength = this.buffer.length;
      const newSize = bufferLength + chunkLength;
      if (this.state === 2) {
        if (newSize > this.maxHeaderSize) {
          throw new MultipartParseError(
            `Buffer size limit exceeded: ${newSize} bytes > ${this.maxHeaderSize} bytes. This may indicate malformed multipart data with oversized headers.`
          );
        }
      } else if (bufferLength > this.maxBoundaryBuffer) {
        throw new MultipartParseError(
          `Boundary buffer limit exceeded: ${bufferLength} bytes > ${this.maxBoundaryBuffer} bytes. This may indicate malformed multipart data with invalid boundaries.`
        );
      }
      const newChunk = new Uint8Array(newSize);
      newChunk.set(this.buffer, 0);
      newChunk.set(chunk, bufferLength);
      chunk = newChunk;
      chunkLength = chunk.length;
      this.buffer = null;
    }
    if (chunkLength === 0 && this.state === 0) {
      throw new MultipartParseError(
        "Invalid multipart stream: missing initial boundary"
      );
    }
    while (true) {
      if (this.state === 3) {
        if (chunkLength - index < this.boundaryLength) {
          const remainingData = chunk.subarray(index);
          if (remainingData.length > this.maxBoundaryBuffer) {
            throw new MultipartParseError(
              `Boundary buffer limit exceeded: ${remainingData.length} > ${this.maxBoundaryBuffer}`
            );
          }
          this.buffer = remainingData;
          break;
        }
        const boundaryIndex = this.findBoundary(chunk, index);
        if (boundaryIndex === -1) {
          const partialTailIndex = this.findPartialTailBoundary(chunk);
          if (partialTailIndex === -1) {
            this.writeBody(index === 0 ? chunk : chunk.subarray(index));
          } else {
            this.writeBody(chunk.subarray(index, partialTailIndex));
            const partialBoundary = chunk.subarray(partialTailIndex);
            if (partialBoundary.length > this.maxBoundaryBuffer) {
              throw new MultipartParseError(
                `Partial boundary too large: ${partialBoundary.length} > ${this.maxBoundaryBuffer}`
              );
            }
            this.buffer = partialBoundary;
          }
          break;
        }
        this.writeBody(chunk.subarray(index, boundaryIndex));
        this.finishMessage();
        index = boundaryIndex + this.boundaryLength;
        this.state = 1;
      }
      if (this.state === 1) {
        if (chunkLength - index < 2) {
          const remainingData = chunk.subarray(index);
          if (remainingData.length > this.maxBoundaryBuffer) {
            throw new MultipartParseError(
              `After-boundary buffer limit exceeded: ${remainingData.length} > ${this.maxBoundaryBuffer}`
            );
          }
          this.buffer = remainingData;
          break;
        }
        if (chunk[index] === 45 && chunk[index + 1] === 45) {
          this.state = 4;
          break;
        }
        if (chunk[index] === 13 && chunk[index + 1] === 10) {
          index += 2;
        } else if (chunk[index] === 10) {
          index += 1;
        } else {
          throw new MultipartParseError(
            `Invalid character after boundary: expected CRLF or LF, got 0x${chunk[index].toString(16)}`
          );
        }
        this.state = 2;
      }
      if (this.state === 2) {
        if (chunkLength - index < 4) {
          const remainingData = chunk.subarray(index);
          if (remainingData.length > this.maxHeaderSize) {
            throw new MultipartParseError(
              `Header buffer limit exceeded: ${remainingData.length} > ${this.maxHeaderSize}`
            );
          }
          this.buffer = remainingData;
          break;
        }
        let headerEndIndex = this.findDoubleNewline(chunk, index);
        let headerEndOffset = 4;
        if (headerEndIndex === -1) {
          const lfDoubleNewline = createSearch("\n\n");
          headerEndIndex = lfDoubleNewline(chunk, index);
          headerEndOffset = 2;
        }
        if (headerEndIndex === -1) {
          const headerData = chunk.subarray(index);
          if (headerData.length > this.maxHeaderSize) {
            throw new MultipartParseError(
              `Headers too large: ${headerData.length} > ${this.maxHeaderSize} bytes`
            );
          }
          this.buffer = headerData;
          break;
        }
        const headerBytes = chunk.subarray(index, headerEndIndex);
        this.currentHeaders = parseHeaders(headerBytes);
        const message = this.createStreamingMessage();
        newMessages.push(message);
        index = headerEndIndex + headerEndOffset;
        this.state = 3;
        continue;
      }
      if (this.state === 0) {
        if (chunkLength < this.openingBoundaryLength) {
          if (chunk.length > this.maxBoundaryBuffer) {
            throw new MultipartParseError(
              `Initial chunk too large for boundary detection: ${chunk.length} > ${this.maxBoundaryBuffer}`
            );
          }
          this.buffer = chunk;
          break;
        }
        const boundaryIndex = this.findOpeningBoundary(chunk);
        if (boundaryIndex !== 0) {
          throw new MultipartParseError(
            "Invalid multipart stream: missing initial boundary"
          );
        }
        index = this.openingBoundaryLength;
        this.state = 1;
      }
    }
    return newMessages;
  }
  createStreamingMessage() {
    const headers = new Headers(this.currentHeaders);
    const payload = new ReadableStream({
      start: (controller) => {
        this.currentPayloadController = controller;
      }
    });
    this.currentHeaders = new Headers();
    return {
      headers,
      payload
    };
  }
  writeBody(chunk) {
    if (this.currentPayloadController) {
      this.currentPayloadController.enqueue(chunk);
    }
  }
  finishMessage() {
    if (this.currentPayloadController) {
      this.currentPayloadController.close();
      this.currentPayloadController = null;
    }
  }
  /**
   * Close current payload controller if open (used during cleanup)
   * If an error is provided, forwards it to the payload consumer
   */
  closeCurrentPayload(error) {
    if (this.currentPayloadController) {
      try {
        if (error) {
          this.currentPayloadController.error(error);
        } else {
          this.currentPayloadController.close();
        }
      } catch (controllerError) {
      }
      this.currentPayloadController = null;
    }
  }
};

// node_modules/.bun/@vercel+queue@0.11.0+fd0131cfa2565288/node_modules/@vercel/queue/dist/index.mjs
import * as fs from "fs";
import * as net from "net";
import * as path2 from "path";

// node_modules/.bun/balanced-match@4.0.3/node_modules/balanced-match/dist/esm/index.js
var balanced = (a, b, str) => {
  const ma = a instanceof RegExp ? maybeMatch(a, str) : a;
  const mb = b instanceof RegExp ? maybeMatch(b, str) : b;
  const r = ma !== null && mb != null && range(ma, mb, str);
  return r && {
    start: r[0],
    end: r[1],
    pre: str.slice(0, r[0]),
    body: str.slice(r[0] + ma.length, r[1]),
    post: str.slice(r[1] + mb.length)
  };
};
var maybeMatch = (reg, str) => {
  const m = str.match(reg);
  return m ? m[0] : null;
};
var range = (a, b, str) => {
  let begs, beg, left, right = void 0, result;
  let ai = str.indexOf(a);
  let bi = str.indexOf(b, ai + 1);
  let i = ai;
  if (ai >= 0 && bi > 0) {
    if (a === b) {
      return [ai, bi];
    }
    begs = [];
    left = str.length;
    while (i >= 0 && !result) {
      if (i === ai) {
        begs.push(i);
        ai = str.indexOf(a, i + 1);
      } else if (begs.length === 1) {
        const r = begs.pop();
        if (r !== void 0)
          result = [r, bi];
      } else {
        beg = begs.pop();
        if (beg !== void 0 && beg < left) {
          left = beg;
          right = bi;
        }
        bi = str.indexOf(b, i + 1);
      }
      i = ai < bi && ai >= 0 ? ai : bi;
    }
    if (begs.length && right !== void 0) {
      result = [left, right];
    }
  }
  return result;
};

// node_modules/.bun/brace-expansion@5.0.12/node_modules/brace-expansion/dist/esm/index.js
var escSlash = "\0SLASH" + Math.random() + "\0";
var escOpen = "\0OPEN" + Math.random() + "\0";
var escClose = "\0CLOSE" + Math.random() + "\0";
var escComma = "\0COMMA" + Math.random() + "\0";
var escPeriod = "\0PERIOD" + Math.random() + "\0";
var escSlashPattern = new RegExp(escSlash, "g");
var escOpenPattern = new RegExp(escOpen, "g");
var escClosePattern = new RegExp(escClose, "g");
var escCommaPattern = new RegExp(escComma, "g");
var escPeriodPattern = new RegExp(escPeriod, "g");
var slashPattern = /\\\\/g;
var openPattern = /\\{/g;
var closePattern = /\\}/g;
var commaPattern = /\\,/g;
var periodPattern = /\\\./g;
var EXPANSION_MAX = 1e5;
var EXPANSION_MAX_LENGTH = 4e6;
var EXPANSION_MAX_DEPTH = 1e3;
var EXPANSION_MAX_REWRITES = 1e3;
function numeric(str) {
  return !isNaN(str) ? parseInt(str, 10) : str.charCodeAt(0);
}
function escapeBraces(str) {
  return str.replace(slashPattern, escSlash).replace(openPattern, escOpen).replace(closePattern, escClose).replace(commaPattern, escComma).replace(periodPattern, escPeriod);
}
function unescapeBraces(str) {
  return str.replace(escSlashPattern, "\\").replace(escOpenPattern, "{").replace(escClosePattern, "}").replace(escCommaPattern, ",").replace(escPeriodPattern, ".");
}
function pushAll(target, items) {
  for (let i = 0; i < items.length; i++) {
    target.push(items[i]);
  }
}
function parseCommaParts(str) {
  const parts = [];
  let carry = "";
  for (; ; ) {
    const m = balanced("{", "}", str);
    if (!m) {
      const tail = str.split(",");
      tail[0] = carry + tail[0];
      pushAll(parts, tail);
      return parts;
    }
    const { pre, body, post } = m;
    const p = pre.split(",");
    p[0] = carry + p[0];
    p[p.length - 1] += "{" + body + "}";
    if (!post.length) {
      pushAll(parts, p);
      return parts;
    }
    carry = p.pop();
    pushAll(parts, p);
    str = post;
  }
}
function expand(str, options = {}) {
  if (!str) {
    return [];
  }
  const { max = EXPANSION_MAX, maxLength = EXPANSION_MAX_LENGTH, maxDepth = EXPANSION_MAX_DEPTH, maxRewrites = EXPANSION_MAX_REWRITES } = options;
  if (str.slice(0, 2) === "{}") {
    str = "\\{\\}" + str.slice(2);
  }
  return expand_(escapeBraces(str), max, maxLength, maxDepth, 0, maxRewrites, true).map(unescapeBraces);
}
function embrace(str) {
  return "{" + str + "}";
}
function isPadded(el) {
  return /^-?0\d/.test(el);
}
function lte(i, y) {
  return i <= y;
}
function gte(i, y) {
  return i >= y;
}
function combine(acc, pre, values, max, maxLength, dropEmpties) {
  const out = [];
  let length = 0;
  for (let a = 0; a < acc.length; a++) {
    for (let v = 0; v < values.length; v++) {
      if (out.length >= max)
        return out;
      const expansion = acc[a] + pre + values[v];
      if (dropEmpties && !expansion)
        continue;
      if (length + expansion.length > maxLength)
        return out;
      out.push(expansion);
      length += expansion.length;
    }
  }
  return out;
}
function expandSequence(body, isAlphaSequence, max, maxLength) {
  const n = body.split(/\.\./);
  const N = [];
  if (n[0] === void 0 || n[1] === void 0) {
    return N;
  }
  const x = numeric(n[0]);
  const y = numeric(n[1]);
  const width = Math.max(n[0].length, n[1].length);
  let incr = n.length === 3 && n[2] !== void 0 ? Math.max(Math.abs(numeric(n[2])), 1) : 1;
  let test = lte;
  const reverse = y < x;
  if (reverse) {
    incr *= -1;
    test = gte;
  }
  const pad = n.some(isPadded);
  let length = 0;
  for (let i = x; test(i, y) && N.length < max; i += incr) {
    let c;
    if (isAlphaSequence) {
      c = String.fromCharCode(i);
      if (c === "\\") {
        c = "";
      }
    } else {
      c = String(i);
      if (pad) {
        const need = width - c.length;
        if (need > 0) {
          const z = new Array(need + 1).join("0");
          if (i < 0) {
            c = "-" + z + c.slice(1);
          } else {
            c = z + c;
          }
        }
      }
    }
    if (length + c.length > maxLength)
      break;
    N.push(c);
    length += c.length;
  }
  return N;
}
function expand_(str, max, maxLength, maxDepth, depth, maxRewrites, isTop) {
  if (depth > maxDepth) {
    return [str];
  }
  let acc = [""];
  let rewrites = 0;
  let dropEmpties = false;
  let firstGroup = true;
  for (; ; ) {
    const m = balanced("{", "}", str);
    if (!m) {
      return combine(acc, str, [""], max, maxLength, dropEmpties);
    }
    const pre = m.pre;
    if (/\$$/.test(pre)) {
      acc = combine(acc, pre + "{" + m.body + "}", [""], max, maxLength, dropEmpties && !m.post.length);
      firstGroup = false;
      if (!m.post.length)
        break;
      str = m.post;
      continue;
    }
    const isNumericSequence = /^-?\d+\.\.-?\d+(?:\.\.-?\d+)?$/.test(m.body);
    const isAlphaSequence = /^[a-zA-Z]\.\.[a-zA-Z](?:\.\.-?\d+)?$/.test(m.body);
    const isSequence = isNumericSequence || isAlphaSequence;
    const isOptions = m.body.indexOf(",") >= 0;
    if (!isSequence && !isOptions) {
      if (rewrites < maxRewrites && m.post.match(/,(?!,).*\}/)) {
        rewrites++;
        str = m.pre + "{" + m.body + escClose + m.post;
        isTop = true;
        continue;
      }
      return combine(acc, pre + "{" + m.body + "}" + m.post, [""], max, maxLength, dropEmpties);
    }
    if (firstGroup) {
      dropEmpties = isTop && !isSequence;
      firstGroup = false;
    }
    let values;
    if (isSequence) {
      values = expandSequence(m.body, isAlphaSequence, max, maxLength);
    } else {
      let n = parseCommaParts(m.body);
      if (n.length === 1 && n[0] !== void 0) {
        n = expand_(n[0], max, maxLength, maxDepth, depth + 1, maxRewrites, false).map(embrace);
        if (n.length === 1) {
          acc = combine(acc, pre + n[0], [""], max, maxLength, dropEmpties && !m.post.length);
          if (!m.post.length)
            break;
          str = m.post;
          continue;
        }
      }
      let dropsEmpties = dropEmpties && !m.post.length && !pre;
      for (let d = 0; dropsEmpties && d < acc.length; d++) {
        if (acc[d]) {
          dropsEmpties = false;
        }
      }
      values = [];
      let valuesLength = 0;
      outer: for (let j = 0; j < n.length; j++) {
        const expanded = expand_(n[j], max, maxLength, maxDepth, depth + 1, maxRewrites, false);
        for (let k = 0; k < expanded.length; k++) {
          const v = expanded[k];
          if (dropsEmpties && !v)
            continue;
          if (values.length >= max || valuesLength + v.length > maxLength) {
            break outer;
          }
          values.push(v);
          valuesLength += v.length;
        }
      }
    }
    acc = combine(acc, pre, values, max, maxLength, dropEmpties && !m.post.length);
    if (!m.post.length)
      break;
    str = m.post;
  }
  return acc;
}

// node_modules/.bun/@isaacs+nonrecursive-glob-match@1.1.0/node_modules/@isaacs/nonrecursive-glob-match/dist/esm/numeric-range.js
var digit = (a, b) => a === b ? { t: "lit", ch: String(a) } : { t: "class", re: new RegExp(`^[${a}-${b}]$`) };
var prefix = (d, alts) => alts.map((s) => [digit(d, d), ...s]);
var fixed = (a, b) => {
  if (!a)
    return [[]];
  let lo = +a[0];
  let hi = +b[0];
  const ra = a.slice(1);
  const rb = b.slice(1);
  if (lo === hi)
    return prefix(lo, fixed(ra, rb));
  const zeros = "0".repeat(ra.length);
  const nines = "9".repeat(ra.length);
  const out = [];
  if (ra !== zeros)
    out.push(...prefix(lo++, fixed(ra, nines)));
  const last = rb === nines ? [] : prefix(hi--, fixed(zeros, rb));
  if (lo <= hi) {
    out.push([digit(lo, hi), ...Array.from(ra, () => digit(0, 9))]);
  }
  out.push(...last);
  return out;
};
var nonneg = (a, b, width) => {
  if (width) {
    return fixed(String(a).padStart(width, "0"), String(b).padStart(width, "0"));
  }
  const out = [];
  for (let len = String(a).length; len <= String(b).length; len++) {
    const lo = Math.max(a, len === 1 ? 0 : 10 ** (len - 1));
    const hi = Math.min(b, 10 ** len - 1);
    out.push(...fixed(String(lo), String(hi)));
  }
  return out;
};
var numericRange = (loStr, hiStr) => {
  let lo = Number(loStr);
  let hi = Number(hiStr);
  if (!Number.isSafeInteger(lo) || !Number.isSafeInteger(hi))
    return;
  if (lo > hi)
    [lo, hi] = [hi, lo];
  const padded = /^-?0\d/.test(loStr) || /^-?0\d/.test(hiStr);
  const width = padded ? Math.max(loStr.length, hiStr.length) : 0;
  const out = [];
  if (lo < 0) {
    const neg = nonneg(Math.max(-hi, 1), -lo, width && width - 1);
    out.push(...neg.map((s) => [{ t: "lit", ch: "-" }, ...s]));
  }
  if (hi >= 0)
    out.push(...nonneg(Math.max(lo, 0), hi, width));
  return out;
};

// node_modules/.bun/@isaacs+nonrecursive-glob-match@1.1.0/node_modules/@isaacs/nonrecursive-glob-match/dist/esm/parse-class.js
var posixClasses = {
  "[:alnum:]": ["\\p{L}\\p{Nl}\\p{Nd}"],
  "[:alpha:]": ["\\p{L}\\p{Nl}"],
  "[:ascii:]": ["\\x00-\\x7f"],
  "[:blank:]": ["\\p{Zs}\\t"],
  "[:cntrl:]": ["\\p{Cc}"],
  "[:digit:]": ["\\p{Nd}"],
  "[:graph:]": ["\\p{Z}\\p{C}", true],
  "[:lower:]": ["\\p{Ll}"],
  "[:print:]": ["\\p{C}", true],
  "[:punct:]": ["\\p{P}\\p{S}"],
  "[:space:]": ["\\p{Z}\\t\\r\\n\\v\\f"],
  "[:upper:]": ["\\p{Lu}"],
  "[:word:]": ["\\p{L}\\p{Nl}\\p{Nd}\\p{Pc}"],
  "[:xdigit:]": ["A-Fa-f0-9"]
};
var braceEscape = (s) => s.replace(/[[\]\\-]/g, "\\$&");
var noMatch = /$./;
var parseClass = (glob, position, nocase = false, form) => {
  const norm = (c) => {
    const n = form ? c.normalize(form) : c;
    return [...n].length === 1 ? n : c;
  };
  const pos = position;
  if (glob.charAt(pos) !== "[") {
    throw new Error("not in a brace expression");
  }
  const ranges = [];
  const negs = [];
  let i = pos + 1;
  let sawStart = false;
  let escaping = false;
  let negate = false;
  let endPos = pos;
  let rangeStart = "";
  WHILE: while (i < glob.length) {
    const c = String.fromCodePoint(glob.codePointAt(i));
    if ((c === "!" || c === "^") && i === pos + 1) {
      negate = true;
      i++;
      continue;
    }
    if (c === "]" && sawStart && !escaping) {
      endPos = i + 1;
      break;
    }
    sawStart = true;
    if (c === "\\") {
      if (!escaping) {
        escaping = true;
        i++;
        continue;
      }
    }
    if (c === "[" && !escaping) {
      for (const [cls, [unip, neg]] of Object.entries(posixClasses)) {
        if (glob.startsWith(cls, i)) {
          if (rangeStart) {
            return [noMatch, glob.length - pos];
          }
          i += cls.length;
          if (neg)
            negs.push(unip);
          else
            ranges.push(unip);
          continue WHILE;
        }
      }
    }
    escaping = false;
    const n = norm(c);
    if (rangeStart) {
      if (n.codePointAt(0) > rangeStart.codePointAt(0)) {
        ranges.push(braceEscape(rangeStart) + "-" + braceEscape(n));
      } else if (n === rangeStart) {
        ranges.push(braceEscape(n));
      }
      rangeStart = "";
      i += c.length;
      continue;
    }
    if (glob.startsWith("-]", i + c.length)) {
      ranges.push(braceEscape(n + "-"));
      i += c.length + 1;
      continue;
    }
    if (glob.startsWith("-", i + c.length)) {
      rangeStart = n;
      i += c.length + 1;
      continue;
    }
    ranges.push(braceEscape(n));
    i += c.length;
  }
  if (endPos < i) {
    return [noMatch, 0];
  }
  if (!ranges.length && !negs.length) {
    return [noMatch, glob.length - pos];
  }
  const sranges = "[" + (negate ? "^" : "") + ranges.join("") + "]";
  const snegs = "[" + (negate ? "" : "^") + negs.join("") + "]";
  const comb = "^" + (ranges.length && negs.length ? "(" + sranges + "|" + snegs + ")" : ranges.length ? sranges : snegs);
  return [new RegExp(comb, nocase ? "iu" : "u"), endPos - pos];
};

// node_modules/.bun/@isaacs+nonrecursive-glob-match@1.1.0/node_modules/@isaacs/nonrecursive-glob-match/dist/esm/index.js
var MATCH = { t: "match", id: 0 };
var extTypes = "!?+*@";
var lit = (ch) => ({ t: "lit", ch });
var reEscape = (s) => s.replace(/[\\^$.*+?()[\]{}|/]/g, "\\$&");
var newFoldRe = (s) => new RegExp(`^${reEscape(s)}$`, "iu");
var foldCache = /* @__PURE__ */ new Map();
var foldRe = (ch) => {
  let re = foldCache.get(ch);
  if (!re) {
    re = newFoldRe(ch);
    if (foldCache.size >= 1e3)
      foldCache.clear();
    foldCache.set(ch, re);
  }
  return re;
};
var litMatch = (l, c) => {
  if (c === l.ch)
    return true;
  if (!l.re)
    return false;
  const code = c.charCodeAt(0);
  if (code >= 128)
    return l.re.test(c);
  const ascii = l.ascii ??= new Uint8Array(128);
  ascii[code] ||= l.re.test(c) ? 1 : 2;
  return ascii[code] === 1;
};
var tokenize = (p, nocase, noext, form, mark) => {
  const toks = [];
  for (let i = 0; i < p.length; ) {
    const c = String.fromCodePoint(p.codePointAt(i));
    if (mark) {
      const m = c === "\\" && p.startsWith(mark, i + 1) ? 1 : 0;
      if (m || c === mark) {
        const start = i + m + mark.length;
        const end = p.indexOf(mark, start);
        const r = /^(-?\d+)\.\.(-?\d+)$/.exec(p.slice(start, end));
        const alts = end !== -1 && r && numericRange(r[1], r[2]);
        if (alts) {
          toks.push({ t: "ext", type: "@", alts });
          i = end + mark.length;
          continue;
        }
      }
    }
    if (c === "\\") {
      const e = p.codePointAt(i + 1);
      const ch = e === void 0 ? c : String.fromCodePoint(e);
      toks.push(lit(ch));
      i += 1 + ch.length;
      continue;
    }
    if (c === "[") {
      const [re, consumed] = parseClass(p, i, nocase, form);
      if (consumed) {
        toks.push({ t: "class", re });
        i += consumed;
        continue;
      }
    }
    if (!noext && extTypes.includes(c) && p[i + 1] === "(") {
      toks.push({ t: "open", type: c });
      i += 2;
      continue;
    }
    toks.push(!noext && c === "|" ? { t: "bar" } : !noext && c === ")" ? { t: "close" } : c === "*" ? { t: "star" } : c === "?" ? { t: "any" } : lit(c));
    i += c.length;
  }
  return toks;
};
var pair = (toks) => {
  const pairs = /* @__PURE__ */ new Map();
  const stack = [];
  toks.forEach((tok, i) => {
    if (tok.t === "open")
      stack.push(i);
    else if (tok.t === "close" && stack.length)
      pairs.set(stack.pop(), i);
  });
  return pairs;
};
var build = (toks, pairs, start, end, top) => {
  let seq = [];
  const alts = [seq];
  for (let i = start; i < end; i++) {
    const tok = toks[i];
    const close = pairs.get(i);
    if (tok.t === "open" && close !== void 0) {
      const sub = build(toks, pairs, i + 1, close, false);
      seq.push({ t: "ext", type: tok.type, alts: sub });
      i = close;
    } else if (tok.t === "bar" && !top) {
      alts.push(seq = []);
    } else if (tok.t === "open") {
      seq.push(lit(tok.type), lit("("));
    } else if (tok.t === "bar") {
      seq.push(lit("|"));
    } else if (tok.t === "close") {
      seq.push(lit(")"));
    } else {
      seq.push(tok);
    }
  }
  return alts;
};
var normalize = (items, form) => {
  const out = [];
  let run = "";
  const flush = () => {
    for (const ch of run.normalize(form))
      out.push(lit(ch));
    run = "";
  };
  for (const it of items) {
    if (it.t === "lit") {
      run += it.ch;
      continue;
    }
    flush();
    out.push(it.t === "ext" ? { ...it, alts: it.alts.map((a) => normalize(a, form)) } : it);
  }
  flush();
  return out;
};
var compile = (items, nocase) => {
  let id = 1;
  const split = (out) => ({ t: "split", id: id++, out });
  const seq = (items2, next) => items2.reduceRight((next2, it) => item(it, next2), next);
  const item = (it, next) => {
    switch (it.t) {
      case "lit":
        const re = nocase ? foldRe(it.ch) : void 0;
        return { t: "lit", id: id++, ch: it.ch, re, next };
      case "any":
      case "star":
        return { t: it.t, id: id++, next };
      case "class":
        return { t: "class", id: id++, re: it.re, next };
    }
    const alts = (next2) => it.alts.map((a) => seq(a, next2));
    switch (it.type) {
      case "@":
        return split(alts(next));
      case "?":
        return split([next, ...alts(next)]);
      case "!":
        return { t: "neg", id: id++, sub: split(alts(MATCH)), next };
    }
    const after = split([]);
    const entry = split(alts(after));
    after.out.push(next, entry);
    return it.type === "*" ? after : entry;
  };
  const start = seq(items, MATCH);
  return [start, id];
};
var show = (start) => {
  const lines = [];
  const seen = /* @__PURE__ */ new Set();
  const ref = (n) => n.t === "match" ? "match" : String(n.id);
  const walk = (n, indent) => {
    if (n.t === "match" || seen.has(n))
      return;
    seen.add(n);
    const line = (desc) => lines.push(`${indent}${n.id}: ${desc}`);
    switch (n.t) {
      case "split":
        line(`split -> ${n.out.map(ref).join(", ")}`);
        for (const o of n.out)
          walk(o, indent);
        return;
      case "neg":
        line(`!(${ref(n.sub)}) -> ${ref(n.next)}`);
        walk(n.sub, indent + "  ");
        return walk(n.next, indent);
      case "lit":
        line(`${JSON.stringify(n.ch)} -> ${ref(n.next)}`);
        break;
      case "class":
        line(`${n.re} -> ${ref(n.next)}`);
        break;
      default:
        line(`${n.t === "any" ? "?" : "*"} -> ${ref(n.next)}`);
    }
    walk(n.next, indent);
  };
  walk(start, "");
  return [`start -> ${ref(start)}`, ...lines].join("\n");
};
var State = class {
  // set by the Sim, to mark the nodes that this state has
  gen;
  threads = [];
  match = false;
  runs = [];
  // the sorted ids of the threads, with 0 for a match, once the
  // state is done
  ids = [];
  constructor(gen) {
    this.gen = gen;
  }
  // no threads, so nothing more can match
  get dead() {
    return !this.threads.length && !this.match && !this.runs.length;
  }
};
var sameState = (a, b) => {
  if (a.ids.length !== b.ids.length)
    return false;
  if (a.runs.length !== b.runs.length)
    return false;
  if (a.ids.some((id, i) => id !== b.ids[i]))
    return false;
  return a.runs.every((r) => b.runs.some((o) => o.neg === r.neg && sameState(o.state, r.state)));
};
var marks = (size) => ({
  has: new Float64Array(size),
  seen: new Float64Array(size),
  gen: 0
});
var Sim = class {
  // `.` and `..` only match literal dots, even with `dot:true`
  dots;
  // the string starts with `.`, and `dot:true` is not set
  dotStart;
  #marks;
  constructor(dots, dotStart, marks2) {
    this.dots = dots;
    this.dotStart = dotStart;
    this.#marks = marks2;
  }
  state() {
    return new State(++this.#marks.gen);
  }
  // sort the ids of a state, once it has all of its threads
  done(state) {
    state.ids = state.threads.map((n) => n.id).sort((a, b) => a - b);
    if (state.match)
      state.ids.unshift(MATCH.id);
    return state;
  }
  // true the first time that the state walks through the node, so
  // that loops in the graph stop
  #visit(state, node) {
    const { seen } = this.#marks;
    if (seen[node.id] === state.gen)
      return false;
    seen[node.id] = state.gen;
    return true;
  }
  #addThread(state, node) {
    const { has } = this.#marks;
    if (has[node.id] === state.gen)
      return false;
    has[node.id] = state.gen;
    state.threads.push(node);
    return true;
  }
  // wildcards only match a leading dot if `dot:true`. In a negated
  // sub-pattern, this does not apply, because the negation itself
  // can not match a leading dot.
  restricted(i, top) {
    return top && (this.dots || this.dotStart && i === 0);
  }
  add(state, node, i, top) {
    switch (node.t) {
      case "split":
        if (!this.#visit(state, node))
          return;
        for (const o of node.out)
          this.add(state, o, i, top);
        return;
      case "neg":
        if (!this.#visit(state, node))
          return;
        const sub = this.state();
        this.add(sub, node.sub, i, false);
        this.done(sub);
        return this.addRun(state, { t: "run", neg: node, state: sub }, i, top);
      case "star":
        if (this.restricted(i, top))
          return;
        if (this.#addThread(state, node))
          this.add(state, node.next, i, top);
        return;
      case "match":
        state.match = true;
        return;
      default:
        this.#addThread(state, node);
    }
  }
  addRun(state, run, i, top) {
    for (const r of state.runs) {
      if (r.neg === run.neg && sameState(r.state, run.state))
        return;
    }
    state.runs.push(run);
    if (!run.state.match) {
      this.add(state, run.neg.next, i, top);
    }
  }
  // the threads after char `c`, at index `i`
  step(state, c, i, top) {
    const next = this.state();
    for (const th of state.threads) {
      switch (th.t) {
        case "lit":
          if (litMatch(th, c)) {
            this.add(next, th.next, i + 1, top);
          }
          break;
        case "any":
          if (!this.restricted(i, top))
            this.add(next, th.next, i + 1, top);
          break;
        case "class":
          if (!this.restricted(i, top) && th.re.test(c)) {
            this.add(next, th.next, i + 1, top);
          }
          break;
        case "star":
          if (!this.restricted(i, top))
            this.add(next, th, i + 1, top);
      }
    }
    if (!this.restricted(i, top)) {
      for (const run of state.runs) {
        if (run.state.dead) {
          this.addRun(next, run, i + 1, top);
          continue;
        }
        const sub = this.step(run.state, c, i, false);
        this.addRun(next, { t: "run", neg: run.neg, state: sub }, i + 1, top);
      }
    }
    return this.done(next);
  }
};
var stateKey = (state) => {
  const ids = state.ids.join();
  if (!state.runs.length)
    return ids;
  const runs = state.runs.map((r) => `${r.neg.id}(${stateKey(r.state)})`);
  return `${ids}|${runs.sort().join("|")}`;
};
var DFA_BUDGET = 1 << 18;
var Dfa = class {
  #start;
  #states = /* @__PURE__ */ new Map();
  #size = 0;
  #plain;
  #dotStart;
  #sim;
  #dotSim;
  constructor(start, marks2) {
    this.#start = start;
    this.#sim = new Sim(false, false, marks2);
    this.#dotSim = new Sim(false, true, marks2);
  }
  #make(state) {
    return {
      state,
      match: state.match,
      dead: state.dead,
      next: /* @__PURE__ */ new Map()
    };
  }
  #intern(state) {
    const key = stateKey(state);
    const found = this.#states.get(key);
    if (found)
      return found;
    if (this.#size > DFA_BUDGET)
      this.#clear();
    const d = this.#make(state);
    this.#states.set(key, d);
    this.#size += key.length + 1;
    return d;
  }
  #clear() {
    this.#states.clear();
    this.#size = 0;
    this.#plain = void 0;
    this.#dotStart = void 0;
  }
  start(dotStart) {
    if (dotStart) {
      if (this.#dotStart)
        return this.#dotStart;
      const state2 = this.#dotSim.state();
      this.#dotSim.add(state2, this.#start, 0, true);
      return this.#dotStart = this.#make(this.#dotSim.done(state2));
    }
    if (this.#plain)
      return this.#plain;
    const state = this.#sim.state();
    this.#sim.add(state, this.#start, 0, true);
    return this.#plain = this.#intern(this.#sim.done(state));
  }
  // the next state, after a miss in `d.ascii`
  next(d, c) {
    const code = c.charCodeAt(0);
    const found = code < 128 ? void 0 : d.next.get(c);
    if (found)
      return found;
    const n = d === this.#dotStart ? this.#intern(this.#dotSim.step(d.state, c, 0, true)) : this.#intern(this.#sim.step(d.state, c, 1, true));
    if (code < 128) {
      if (!d.ascii) {
        d.ascii = new Array(128);
        this.#size += 128;
      }
      d.ascii[code] = n;
    } else {
      d.next.set(c, n);
    }
    this.#size++;
    return n;
  }
};
var linear = (start) => {
  const nodes = [];
  for (let n = start; n.t !== "match"; n = n.next) {
    if (n.t === "split" || n.t === "neg")
      return void 0;
    nodes.push(n);
  }
  return nodes;
};
var testLinear = (nodes, chars, start, end) => {
  let ni = 0;
  let ci = start;
  let starNi = -1;
  let starCi = 0;
  while (ci < end) {
    const n = nodes[ni];
    if (n?.t === "star") {
      starNi = ni++;
      starCi = ci;
      continue;
    }
    const c = chars[ci];
    if (n && (n.t === "any" || n.t === "lit" && litMatch(n, c) || n.t === "class" && n.re.test(c))) {
      ni++;
      ci++;
      continue;
    }
    if (starNi === -1)
      return false;
    ni = starNi + 1;
    ci = ++starCi;
  }
  while (nodes[ni]?.t === "star")
    ni++;
  return ni === nodes.length;
};
var lengths = (items) => {
  let min = 0;
  let max = 0;
  for (const it of items) {
    const [lo, hi] = itemLengths(it);
    min += lo;
    max += hi;
  }
  return [min, max];
};
var itemLengths = (it) => {
  if (it.t === "star")
    return [0, Infinity];
  if (it.t !== "ext")
    return [1, 1];
  if (it.type === "!")
    return [0, Infinity];
  const alts = it.alts.map(lengths);
  const min = Math.min(...alts.map((a) => a[0]));
  const max = Math.max(...alts.map((a) => a[1]));
  const loop = max === 0 ? 0 : Infinity;
  return it.type === "@" ? [min, max] : it.type === "?" ? [0, max] : it.type === "*" ? [0, loop] : [min, loop];
};
var hasAffix = (lits, chars, start) => {
  for (let j = 0; j < lits.length; j++) {
    if (!litMatch(lits[j], chars[start + j]))
      return false;
  }
  return true;
};
var slashOrSurrogate = /[/\ud800-\udfff]/;
var surrogate = /[\ud800-\udfff]/;
var codePoints = (s) => surrogate.test(s) ? [...s] : s;
var noSlash = (s) => {
  if (s.includes("/")) {
    throw new Error("can only match a single path portion, got: " + s);
  }
};
var Matcher = class {
  pattern;
  options;
  #start;
  // the number of node ids
  #size;
  #marks;
  // the Sim for strings that are only `.` or `..`
  #dotsSim;
  // the string to compare, if the pattern has no magic. With
  // `nocase:true`, the RegExp that folds case is made when it is
  // first used.
  #literal;
  #literalFold = false;
  #literalRe;
  // the nodes between the prefix and suffix, if the graph is a
  // single chain
  #linear;
  // the linear nodes are only `*` and `?`, so the length bounds and
  // the prefix and suffix decide the match
  #wild = false;
  // the least and most chars that a match can have
  #min = 0;
  #max = Infinity;
  // the literals that a match must start and end with. Each one
  // matches exactly one char, and they are distinct items in the
  // pattern, so a string that does not have them can not match.
  #prefix = [];
  #suffix = [];
  // the prefix and suffix as strings, if they do not fold case
  #prefixStr;
  #suffixStr;
  // there is a prefix or suffix to check
  #affix = false;
  #dfa;
  #form;
  constructor(pattern, options = {}) {
    if (pattern.includes("/")) {
      throw new Error("can only match a single path portion, got pattern: " + pattern);
    }
    this.pattern = pattern;
    this.options = options;
    const { nocase = false, noext = false, normalize: n } = options;
    this.#form = n === true ? "NFC" : n || void 0;
    const literal2 = /^[?*+@]\(\)$/.test(pattern);
    const toks = tokenize(pattern, nocase, noext || literal2, this.#form, options.rangeMark);
    let [items] = build(toks, pair(toks), 0, toks.length, true);
    if (this.#form)
      items = normalize(items, this.#form);
    const [start, size] = compile(items, nocase);
    this.#start = start;
    this.#size = size;
    if (items.every((it) => it.t === "lit")) {
      this.#literal = items.map((it) => it.ch).join("");
      this.#literalFold = nocase;
    } else {
      const lit2 = (it) => it.t !== "lit" ? void 0 : nocase ? { ch: it.ch, re: foldRe(it.ch) } : { ch: it.ch };
      for (const it of items) {
        const l = lit2(it);
        if (!l)
          break;
        this.#prefix.push(l);
      }
      for (let j = items.length - 1; j >= 0; j--) {
        const l = lit2(items[j]);
        if (!l)
          break;
        this.#suffix.unshift(l);
      }
      this.#affix = !!(this.#prefix.length || this.#suffix.length);
      if (!nocase) {
        this.#prefixStr = this.#prefix.map((l) => l.ch).join("");
        this.#suffixStr = this.#suffix.map((l) => l.ch).join("");
      }
      this.#linear = linear(this.#start)?.slice(this.#prefix.length, -this.#suffix.length || void 0);
      this.#wild = !!this.#linear?.every((n2) => n2.t === "star" || n2.t === "any");
      const [min, max] = lengths(items);
      this.#min = min;
      this.#max = max;
    }
  }
  test(s) {
    if (this.#form) {
      noSlash(s);
      return this.#test(s.normalize(this.#form));
    }
    if (slashOrSurrogate.test(s)) {
      noSlash(s);
      return this.#test(s, [...s]);
    }
    return this.#test(s, s);
  }
  /**
   * The same as {@link Matcher#test}, but the string is not checked
   * for `/` chars, so the result for a string that has one is not
   * defined. Only use it for a string that is known to be one path
   * portion, such as a part of a path that was split on `/`. It can
   * be faster, because some patterns do not need to look at each char
   * of the string.
   */
  testUnchecked(s) {
    return this.#test(this.#form ? s.normalize(this.#form) : s);
  }
  // Test a string that has no `/`. `chars` indexes it by code point.
  // If it is not given, it is only found if a step needs it.
  #test(s, chars) {
    if (this.#literal !== void 0) {
      return this.#literalFold ? (this.#literalRe ??= newFoldRe(this.#literal)).test(s) : s === this.#literal;
    }
    const min = this.#min;
    const max = this.#max;
    if (chars === void 0) {
      const most = s.length;
      const least = most + 1 >> 1;
      if (most < min || least > max)
        return false;
      if (least < min || most > max)
        chars = codePoints(s);
    }
    if (chars !== void 0 && (chars.length < min || chars.length > max)) {
      return false;
    }
    const prefix2 = this.#prefix.length;
    if (this.#affix) {
      if (this.#prefixStr !== void 0 && this.#suffixStr !== void 0) {
        if (!s.startsWith(this.#prefixStr) || !s.endsWith(this.#suffixStr)) {
          return false;
        }
      } else {
        chars ??= codePoints(s);
        const end = chars.length - this.#suffix.length;
        if (!hasAffix(this.#prefix, chars, 0) || !hasAffix(this.#suffix, chars, end)) {
          return false;
        }
      }
    }
    const dotStart = !this.options.dot && s.startsWith(".");
    if (this.#linear) {
      if (s === "." || s === "..")
        return false;
      if (dotStart && !prefix2)
        return false;
      if (this.#wild)
        return true;
      chars ??= codePoints(s);
      const end = chars.length - this.#suffix.length;
      return testLinear(this.#linear, chars, prefix2, end);
    }
    chars ??= codePoints(s);
    if (s === "." || s === "..") {
      this.#marks ??= marks(this.#size);
      const sim = this.#dotsSim ??= new Sim(true, false, this.#marks);
      const start = sim.state();
      sim.add(start, this.#start, 0, true);
      let state = sim.done(start);
      for (let i = 0; i < chars.length; i++) {
        state = sim.step(state, chars[i], i, true);
      }
      return state.match;
    }
    this.#marks ??= marks(this.#size);
    const dfa = this.#dfa ??= new Dfa(this.#start, this.#marks);
    let d = dfa.start(dotStart);
    const str = chars === s;
    for (let i = 0; i < chars.length; i++) {
      if (d.dead)
        return false;
      const code = str ? s.charCodeAt(i) : chars[i].charCodeAt(0);
      d = d.ascii?.[code] ?? dfa.next(d, chars[i]);
    }
    return d.match;
  }
  /** a readable listing of the state machine */
  toString() {
    return show(this.#start);
  }
};

// node_modules/.bun/minimatch@11.0.10/node_modules/minimatch/dist/esm/assert-valid-pattern.js
var MAX_PATTERN_LENGTH = 1024 * 64;
var assertValidPattern = (pattern) => {
  if (typeof pattern !== "string") {
    throw new TypeError("invalid pattern");
  }
  if (pattern.length > MAX_PATTERN_LENGTH) {
    throw new TypeError("pattern is too long");
  }
};

// node_modules/.bun/minimatch@11.0.10/node_modules/minimatch/dist/esm/escape.js
var escape = (s, { windowsPathsNoEscape = false, magicalBraces = false } = {}) => {
  const e = magicalBraces ? windowsPathsNoEscape ? s.replace(/[?*()[\]{}]/g, "[$&]") : s.replace(/[?*()[\]\\{}]/g, "\\$&") : windowsPathsNoEscape ? s.replace(/[?*()[\]]/g, "[$&]") : s.replace(/[?*()[\]\\]/g, "\\$&");
  const c = e.charAt(0);
  if (c === "#") {
    return (windowsPathsNoEscape ? "[#]" : "\\#") + e.slice(1);
  }
  if (c === "!") {
    return (windowsPathsNoEscape ? "@(!)" : "\\!") + e.slice(1);
  }
  return e;
};

// node_modules/.bun/minimatch@11.0.10/node_modules/minimatch/dist/esm/unescape.js
var unescape = (s, { windowsPathsNoEscape = false, magicalBraces = true } = {}) => {
  if (windowsPathsNoEscape && s.startsWith("@(!)")) {
    return "!" + unescape(s.slice(4), { windowsPathsNoEscape, magicalBraces });
  }
  if (magicalBraces) {
    return windowsPathsNoEscape ? s.replace(/\[([^/\\])\]/g, "$1") : s.replace(/((?!\\).|^)\[([^/\\])\]/g, "$1$2").replace(/\\([^/])/g, "$1");
  }
  return windowsPathsNoEscape ? s.replace(/\[([^/\\{}])\]/g, "$1") : s.replace(/((?!\\).|^)\[([^/\\{}])\]/g, "$1$2").replace(/\\([^/{}])/g, "$1");
};

// node_modules/.bun/minimatch@11.0.10/node_modules/minimatch/dist/esm/index.js
var DEFAULT_BRACE_EXPAND_MAX = 1e5;
var DEFAULT_GLOB_STAR_RECURSION_MAX = 200;
var AWE_KEY = "allowWindowsEscape";
var minimatch = (p, pattern, options) => {
  assertValidPattern(pattern);
  if (!options?.nocomment && pattern.charAt(0) === "#") {
    return false;
  }
  return cachedMinimatch(pattern, options).match(p);
};
var cache = /* @__PURE__ */ new Map();
var oldCache = /* @__PURE__ */ new Map();
var cacheSize = 0;
var cacheTotalWeight = 0;
var cacheMax = 256;
var cacheMaxWeight = 1 << 15;
var cacheMaxEntryWeight = 1 << 12;
var cacheWeight = (mm) => {
  let w = mm.pattern.length;
  for (const s of mm.globSet) {
    w += s.length + 1;
    if (w > cacheMaxEntryWeight)
      break;
  }
  return w;
};
var tri = (v) => v === void 0 ? 0 : v ? 2 : 1;
var booleanWeights = new Map(Object.keys({
  nobrace: 0,
  nocomment: 0,
  nonegate: 0,
  noglobstar: 0,
  noext: 0,
  nonull: 0,
  partial: 0,
  dot: 0,
  nocase: 0,
  nocaseMagicOnly: 0,
  magicalBraces: 0,
  matchBase: 0,
  flipNegate: 0,
  preserveMultipleSlashes: 0,
  windowsNoMagicRoot: 0
}).map((k, i) => [k, 24 * 3 ** i]));
var optionsKey = (o) => {
  let n = 0;
  let wpe = false;
  for (const k in o) {
    const v = o[k];
    switch (k) {
      // the same test as the Minimatch constructor
      case "windowsPathsNoEscape":
        if (v)
          wpe = true;
        break;
      case AWE_KEY:
        if (v === false)
          wpe = true;
        break;
      case "platform": {
        const p = v || defaultPlatform;
        if (p === defaultPlatform)
          break;
        if (p === "darwin")
          n += 3;
        else if (p === "win32")
          n += 6;
        else if (p === "linux")
          n += 9;
        else
          return JSON.stringify(o);
        break;
      }
      case "optimizationLevel":
        if (v === void 0)
          break;
        n += v >= 2 ? 1 : v >= 1 ? 0 : 2;
        break;
      case "braceExpandMax":
        if (v !== void 0 && v !== DEFAULT_BRACE_EXPAND_MAX) {
          return JSON.stringify(o);
        }
        break;
      case "maxGlobstarRecursion":
        if (v !== void 0 && v !== DEFAULT_GLOB_STAR_RECURSION_MAX) {
          return JSON.stringify(o);
        }
        break;
      case "normalize":
        if (v !== void 0)
          return JSON.stringify(o);
        break;
      default:
        n += (booleanWeights.get(k) ?? 0) * tri(v);
    }
  }
  return wpe ? n + 12 : n;
};
var copyOptions = (o) => {
  const copy = /* @__PURE__ */ Object.create(null);
  for (const k in o)
    copy[k] = o[k];
  return copy;
};
var noOptions = {};
var cachedMinimatch = (pattern, options) => {
  options ||= noOptions;
  const key = optionsKey(options);
  let mm = cache.get(key)?.get(pattern);
  if (mm)
    return mm;
  mm = oldCache.get(key)?.get(pattern) ?? new Minimatch(pattern, copyOptions(options));
  const weight = cacheWeight(mm);
  if (weight > cacheMaxEntryWeight)
    return mm;
  if (cacheSize >= cacheMax || cacheTotalWeight + weight > cacheMaxWeight) {
    oldCache = cache;
    cache = /* @__PURE__ */ new Map();
    cacheSize = 0;
    cacheTotalWeight = 0;
  }
  let byPattern = cache.get(key);
  if (!byPattern)
    cache.set(key, byPattern = /* @__PURE__ */ new Map());
  byPattern.set(pattern, mm);
  cacheSize++;
  cacheTotalWeight += weight;
  return mm;
};
var defaultPlatform = typeof process === "object" && process ? process.env?.__MINIMATCH_TESTING_PLATFORM__ || process.platform : "posix";
var path = {
  win32: { sep: "\\" },
  posix: { sep: "/" }
};
var sep = defaultPlatform === "win32" ? path.win32.sep : path.posix.sep;
minimatch.sep = sep;
var GLOBSTAR = /* @__PURE__ */ Symbol("globstar **");
minimatch.GLOBSTAR = GLOBSTAR;
var filter = (pattern, options) => {
  let mm;
  return (p) => (mm ??= cachedMinimatch(pattern, options)).match(p);
};
minimatch.filter = filter;
var ext = (a, b = {}) => Object.assign({}, a, b);
var defaults = (def) => {
  if (!def || typeof def !== "object" || !Object.keys(def).length) {
    return minimatch;
  }
  const orig = minimatch;
  const m = (p, pattern, options = {}) => orig(p, pattern, ext(def, options));
  return Object.assign(m, {
    Minimatch: class Minimatch extends orig.Minimatch {
      constructor(pattern, options = {}) {
        super(pattern, ext(def, options));
      }
      static defaults(options) {
        return orig.defaults(ext(def, options)).Minimatch;
      }
    },
    unescape: (s, options = {}) => orig.unescape(s, ext(def, options)),
    escape: (s, options = {}) => orig.escape(s, ext(def, options)),
    filter: (pattern, options = {}) => orig.filter(pattern, ext(def, options)),
    defaults: (options) => orig.defaults(ext(def, options)),
    braceExpand: (pattern, options = {}) => orig.braceExpand(pattern, ext(def, options)),
    match: (list, pattern, options = {}) => orig.match(list, pattern, ext(def, options)),
    sep: orig.sep,
    GLOBSTAR
  });
};
minimatch.defaults = defaults;
var braceExpand = (pattern, options = {}) => {
  assertValidPattern(pattern);
  if (options.nobrace || !/\{(?:(?!\{).)*\}/.test(pattern)) {
    return [pattern];
  }
  let p = pattern.replace(/\\\\/g, "\\\\\\\\");
  if (options.windowsPathsNoEscape || options[AWE_KEY] === false) {
    p = p.replace(/\[([{}])\]/g, "[\\$1]");
  }
  return expand(p, { max: options.braceExpandMax });
};
minimatch.braceExpand = braceExpand;
var RANGE_MIN = 100;
var rangeRe = /(?<![\\$])\{(-?\d+)\.\.(-?\d+)\}/g;
var inRepeatOrNegExt = (portion, mark) => {
  const stack = [];
  for (let i = 0; i < portion.length; i++) {
    const c = portion.charAt(i);
    if (c === "\\") {
      i++;
    } else if (c === mark) {
      if (stack.some((t) => t !== "@" && t !== "?"))
        return true;
    } else if (portion.charAt(i + 1) === "(" && "!?+*@".includes(c)) {
      stack.push(c);
      i++;
    } else if (c === ")") {
      stack.pop();
    }
  }
  return false;
};
var match = (list, pattern, options = {}) => {
  const mm = new Minimatch(pattern, options);
  list = list.filter((f) => mm.match(f));
  if (mm.options.nonull && !list.length) {
    list.push(pattern);
  }
  return list;
};
minimatch.match = match;
var globMagic = /[?*]|[+@!]\(.*?\)|\[|\]/;
var classEnd = (pattern, start) => {
  let i = start + 1;
  if (pattern.charAt(i) === "!" || pattern.charAt(i) === "^")
    i++;
  let sawStart = false;
  for (; i < pattern.length; i++) {
    const c = pattern.charAt(i);
    if (c === "]" && sawStart)
      return i;
    sawStart = true;
    if (c === "\\")
      i++;
  }
  return -1;
};
var literal = (pattern, noext) => {
  if (!noext && (pattern === "+()" || pattern === "@()"))
    return pattern;
  let lit2 = "";
  for (let i = 0; i < pattern.length; i++) {
    const c = pattern.charAt(i);
    if (c === "\\") {
      lit2 += pattern.charAt(++i) || c;
    } else if (c === "*" || c === "?") {
      return void 0;
    } else if (c === "[") {
      const close = classEnd(pattern, i);
      if (close === -1) {
        lit2 += c;
        continue;
      }
      let body = pattern.slice(i + 1, close);
      if (body.startsWith("\\"))
        body = body.slice(1);
      if ([...body].length !== 1 || "!^".includes(pattern.charAt(i + 1))) {
        return void 0;
      }
      lit2 += body;
      i = close;
    } else if (!noext && "+@!".includes(c) && pattern.charAt(i + 1) === "(" && pattern.includes(")", i + 2)) {
      return void 0;
    } else {
      lit2 += c;
    }
  }
  return lit2;
};
var MAX_EXTGLOBS = 256;
var extglobCount = (pattern) => {
  let n = 0;
  for (let i = 0; i < pattern.length - 1; i++) {
    const c = pattern.charAt(i);
    if (c === "\\") {
      i++;
    } else if ("+@!?*".includes(c) && pattern.charAt(i + 1) === "(") {
      n++;
      i++;
    }
  }
  return n;
};
var assertValidExtglobs = (pattern) => {
  if (extglobCount(pattern) > MAX_EXTGLOBS) {
    throw new TypeError("pattern has too many extglobs");
  }
};
var extSafe = (pattern) => {
  if (/^[?*+@]\(\)$/.test(pattern) || pattern.includes("[:"))
    return false;
  let depth = 0;
  for (let i = 0; i < pattern.length; i++) {
    const c = pattern.charAt(i);
    if (c === "\\") {
      if (++i === pattern.length)
        return false;
    } else if (c === "[") {
      const close = classEnd(pattern, i);
      if (close !== -1)
        i = close;
    } else if ("+@!?*".includes(c) && pattern.charAt(i + 1) === "(") {
      depth++;
      i++;
    } else if (c === ")") {
      if (!depth--)
        return false;
    } else if (c === "|" && !depth) {
      return false;
    }
  }
  return !depth;
};
var lastSplit;
var lastChecked;
var portionMatch = (p, f) => typeof p === "string" ? f === p : f !== "" && p.testUnchecked(f);
var endIndex = (p, last, lastStart, prev, prevStart) => portionMatch(p, last) ? lastStart : prev !== void 0 && portionMatch(p, prev) ? prevStart : -1;
var isDots = (p) => p === "." || p === "..";
var isDrive = (p) => typeof p === "string" && /^[a-z]:$/i.test(p);
var isLongUNC = (p) => typeof p === "string" && /^unc$/i.test(p);
var uncHost = (p) => {
  if (p[0] !== "" || p[1] !== "")
    return -1;
  const h = p[2] !== "?" ? 2 : isLongUNC(p[3]) ? 4 : -1;
  const host = p[h];
  const share = p[h + 1];
  return h !== -1 && host !== void 0 && host !== "" && host !== GLOBSTAR && share !== void 0 && share !== "" && share !== GLOBSTAR ? h : -1;
};
var walkable = (p, dot) => !isDots(p) && (dot || !p.startsWith("."));
var dotPortion = (f, start, end, dot, sep2) => {
  for (let k = start; k < end; ) {
    if (f.charCodeAt(k) === 46) {
      if (!dot)
        return true;
      const n = f.charCodeAt(k + 1) === 46 ? k + 2 : k + 1;
      if (n >= end || isSep(f.charCodeAt(n), sep2))
        return true;
    }
    const s = nextSep(f, k, sep2);
    if (s === -1)
      return false;
    k = s + 1;
    while (k < end && isSep(f.charCodeAt(k), sep2))
      k++;
  }
  return false;
};
var isSep = (c, sep2) => sep2 === "/" ? c === 47 : sep2 === "\\" ? c === 92 : c === 47 || c === 92;
var nextSep = (f, from, sep2) => {
  if (sep2 !== "both")
    return f.indexOf(sep2, from);
  const s = f.indexOf("/", from);
  const b = f.indexOf("\\", from);
  return s === -1 ? b : b === -1 ? s : Math.min(s, b);
};
var lastSep = (f, from, sep2) => sep2 !== "both" ? f.lastIndexOf(sep2, from) : Math.max(f.lastIndexOf("/", from), f.lastIndexOf("\\", from));
var PENDING = {};
var Minimatch = class {
  options;
  set;
  pattern;
  windowsPathsNoEscape;
  nonegate;
  negate;
  comment;
  empty;
  preserveMultipleSlashes;
  partial;
  globSet;
  globParts;
  nocase;
  isWindows;
  platform;
  windowsNoMagicRoot;
  maxGlobstarRecursion;
  // the path can be checked against the last portion, and the string
  // portions, of each row before it is split. See #canMatch.
  #endCheck;
  #literalCheck;
  // level 2 resolves `.` and `..` portions in the path
  #level2;
  // the unicode normalization form, if any
  #form;
  // the string portions of each row in the set
  #literals = [];
  // the rows that #canMatch can match without splitting the path
  #shapes = [];
  // the rows whose last portion can be checked against the path's
  #endRows = [];
  // brace expansion can make the same portion in many rows, so they
  // share one Matcher, and the states that it caches
  #matchers = /* @__PURE__ */ new Map();
  // parse() returns PENDING in place of a Matcher
  #pending = false;
  // the char that marks numeric ranges in globSet, if any
  #rangeMark;
  // the GlobstarParts of each pattern row, by start index and partial
  #globstarParts = /* @__PURE__ */ new WeakMap();
  constructor(pattern, options = {}) {
    assertValidPattern(pattern);
    options = options || {};
    this.options = options;
    this.maxGlobstarRecursion = options.maxGlobstarRecursion ?? DEFAULT_GLOB_STAR_RECURSION_MAX;
    this.pattern = pattern;
    this.platform = options.platform || defaultPlatform;
    this.isWindows = this.platform === "win32";
    this.windowsPathsNoEscape = !!options.windowsPathsNoEscape || options[AWE_KEY] === false;
    if (this.windowsPathsNoEscape) {
      this.pattern = this.pattern.replace(/\\/g, "/");
    }
    this.preserveMultipleSlashes = !!options.preserveMultipleSlashes;
    this.negate = false;
    this.nonegate = !!options.nonegate;
    this.comment = false;
    this.empty = false;
    this.partial = !!options.partial;
    this.nocase = !!this.options.nocase;
    this.windowsNoMagicRoot = options.windowsNoMagicRoot !== void 0 ? options.windowsNoMagicRoot : !!(this.isWindows && this.nocase);
    this.globSet = [];
    this.globParts = [];
    this.set = [];
    this.#endCheck = !this.preserveMultipleSlashes;
    this.#level2 = (options.optimizationLevel ?? 1) >= 2;
    const n = options.normalize;
    this.#form = n === true ? "NFC" : n || void 0;
    this.make();
    const drives = this.set.map((row) => this.#rootIndex(row));
    this.#endRows = this.set.map((row, r) => this.#endCheck && row.length - 1 > drives[r]);
    this.#literals = this.set.map((row, r) => {
      const end = this.#endRows[r] ? row.length - 1 : row.length;
      const lits = row.slice(drives[r] + 1, end).filter((p) => typeof p === "string" && !!p);
      return [...new Set(lits)];
    });
    this.#literalCheck = this.#literals.some((l) => l.length);
    this.#shapes = this.set.map((row, r) => {
      const [p0, p1, p2] = row;
      if (this.#endRows[r] && row.length === 2) {
        if (p0 === GLOBSTAR && p1 !== GLOBSTAR)
          return "tail";
      }
      if (this.#endRows[r] && options.matchBase && row.length === 1 && p0 !== GLOBSTAR && p0 !== "") {
        return "base";
      }
      if (!this.#endCheck || drives[r] !== -1)
        return void 0;
      if (row.length === 3 && p0 === GLOBSTAR && p2 === GLOBSTAR && p1 !== GLOBSTAR && p1 !== "" && // the portion between is only matched below this limit
      this.maxGlobstarRecursion > 0) {
        return "mid";
      }
      if (row.length === 2 && p1 === GLOBSTAR && p0 !== GLOBSTAR && p0 !== "") {
        return "head";
      }
      return void 0;
    });
  }
  // a string portion of a pattern, normalized if the option is set
  #norm(p) {
    return this.#form ? p.normalize(this.#form) : p;
  }
  // On Windows, the index of the last root portion of a row, as
  // #matchRow finds it: 0 for `c:/...`, 3 for `//?/c:/...` and
  // `//host/share/...`, and 5 for `//?/UNC/host/share/...`. Otherwise
  // -1.
  #rootIndex(row) {
    if (!this.isWindows)
      return -1;
    if (isDrive(row[0]))
      return 0;
    const uncDrive = row[0] === "" && row[1] === "" && row[2] === "?" && isDrive(row[3]);
    if (uncDrive)
      return 3;
    const h = uncHost(row);
    return h === -1 ? -1 : h + 1;
  }
  hasMagic() {
    if (this.options.magicalBraces && this.set.length > 1) {
      return true;
    }
    for (const pattern of this.set) {
      for (const part of pattern) {
        if (typeof part !== "string")
          return true;
      }
    }
    return false;
  }
  make() {
    const pattern = this.pattern;
    const options = this.options;
    if (!options.nocomment && pattern.charAt(0) === "#") {
      this.comment = true;
      return;
    }
    if (!pattern) {
      this.empty = true;
      return;
    }
    this.parseNegate();
    this.globSet = [...new Set(this.#expandBraces())];
    const rawGlobParts = this.globSet.map((s) => this.#slashSplit(s));
    this.globParts = this.preprocess(rawGlobParts);
    this.#pending = true;
    let set = this.globParts.map((s, _, __) => {
      if (this.isWindows && this.windowsNoMagicRoot) {
        const n = s[2] === "?" && isLongUNC(s[3]) ? 6 : 4;
        const isUNC = s[0] === "" && s[1] === "" && (s[2] === "?" || !globMagic.test(s[2])) && s.slice(3, n).every((p) => !globMagic.test(p));
        const isDrive2 = /^[a-z]:/i.test(s[0]);
        if (isUNC) {
          return [
            ...s.slice(0, n).map((p) => this.#norm(p)),
            ...s.slice(n).map((ss) => this.parse(ss))
          ];
        } else if (isDrive2) {
          return [
            this.#norm(s[0]),
            ...s.slice(1).map((ss) => this.parse(ss))
          ];
        }
      }
      return s.map((ss) => this.parse(ss));
    });
    this.set = set.filter((s) => s.indexOf(false) === -1);
    if (this.isWindows) {
      for (let i = 0; i < this.set.length; i++) {
        const p = this.set[i];
        if (p[0] === "" && p[1] === "" && this.globParts[i][2] === "?" && (isDrive(p[3]) || isLongUNC(this.globParts[i][3]))) {
          if (isLongUNC(this.globParts[i][3]))
            p[3] = "UNC";
          p[2] = "?";
        }
      }
    }
    if (!options.noext)
      this.mergeRows();
    this.#pending = false;
    this.set.forEach((row, i) => {
      for (let k = 0; k < row.length; k++) {
        if (row[k] === PENDING) {
          row[k] = this.parse(this.globParts[i][k]);
        }
      }
    });
  }
  // Merge rows that only differ in one portion, where each of them
  // is a Matcher, into one row that matches any of them with
  // `@(a|b|...)`. Then a path is only walked once for all of them,
  // for example with `**/*.{js,ts}`.
  mergeRows() {
    let merged = true;
    while (merged) {
      merged = false;
      if (this.set.length < 2)
        return;
      let keys = this.#mergeKeys();
      const len = Math.max(0, ...this.set.map((r) => r.length));
      for (let k = 0; k < len; k++) {
        const groups = /* @__PURE__ */ new Map();
        const R = this.set.length + 1;
        this.set.forEach((row, i) => {
          if (!(row[k] instanceof Matcher || row[k] === PENDING) || !extSafe(this.globParts[i][k])) {
            return;
          }
          const { pre, suf } = keys[i];
          const key = pre[k] * R + suf[k + 1];
          const g = groups.get(key);
          if (g)
            g.push(i);
          else
            groups.set(key, [i]);
        });
        const drop = /* @__PURE__ */ new Set();
        for (const g of groups.values()) {
          if (g.length < 2)
            continue;
          const [first, ...rest] = g;
          const alts = g.map((i) => this.globParts[i][k]);
          const glob = `@(${alts.join("|")})`;
          if (extglobCount(glob) > MAX_EXTGLOBS)
            continue;
          this.globParts[first][k] = glob;
          this.set[first][k] = this.parse(glob);
          for (const i of rest)
            drop.add(i);
        }
        if (drop.size) {
          merged = true;
          this.set = this.set.filter((_, i) => !drop.has(i));
          this.globParts = this.globParts.filter((_, i) => !drop.has(i));
          if (this.set.length < 2)
            return;
          keys = this.#mergeKeys();
        }
      }
    }
  }
  // For each row, number ids for its prefixes and suffixes, such that
  // pre[k] identifies parts[0..k) and suf[k] identifies parts[k..n).
  // Two rows are the same other than at portion k exactly when they
  // have the same pre[k] and suf[k + 1]. This is linear in the size of
  // the rows, where joining the whole row for every k was quadratic.
  #mergeKeys() {
    const partIds = /* @__PURE__ */ new Map();
    const ids = this.globParts.map((parts) => parts.map((s) => {
      let id = partIds.get(s);
      if (id === void 0)
        partIds.set(s, id = partIds.size);
      return id;
    }));
    const P = partIds.size;
    const len = Math.max(0, ...ids.map((r) => r.length));
    const keys = ids.map((r) => ({
      pre: [0],
      suf: new Array(r.length + 1).fill(0)
    }));
    for (let k = 0; k < len; k++) {
      const m = /* @__PURE__ */ new Map();
      ids.forEach((r, i) => {
        if (k >= r.length)
          return;
        const { pre } = keys[i];
        const key = pre[k] * P + r[k];
        let id = m.get(key);
        if (id === void 0)
          m.set(key, id = m.size + 1);
        pre.push(id);
      });
    }
    for (let k = len - 1; k >= 0; k--) {
      const m = /* @__PURE__ */ new Map();
      ids.forEach((r, i) => {
        if (k >= r.length)
          return;
        const { suf } = keys[i];
        const key = suf[k + 1] * P + r[k];
        let id = m.get(key);
        if (id === void 0)
          m.set(key, id = m.size + 1);
        suf[k] = id;
      });
    }
    return keys;
  }
  // various transforms to equivalent pattern sets that are
  // faster to process in a filesystem walk.  The goal is to
  // eliminate what we can, and push all ** patterns as far
  // to the right as possible, even if it increases the number
  // of patterns that we have to process.
  preprocess(globParts) {
    if (this.options.noglobstar) {
      for (const partset of globParts) {
        for (let j = 0; j < partset.length; j++) {
          if (partset[j] === "**") {
            partset[j] = "*";
          }
        }
      }
    }
    const { optimizationLevel = 1 } = this.options;
    if (optimizationLevel >= 2) {
      globParts = this.firstPhasePreProcess(globParts);
      globParts = this.secondPhasePreProcess(globParts);
    } else if (optimizationLevel >= 1) {
      globParts = this.levelOneOptimize(globParts);
    } else {
      globParts = this.adjascentGlobstarOptimize(globParts);
    }
    return globParts;
  }
  // just get rid of adjascent ** portions
  adjascentGlobstarOptimize(globParts) {
    return globParts.map((parts) => {
      let gs = -1;
      while (-1 !== (gs = parts.indexOf("**", gs + 1))) {
        let i = gs;
        while (parts[i + 1] === "**") {
          i++;
        }
        if (i !== gs) {
          parts.splice(gs, i - gs);
        }
      }
      return parts;
    });
  }
  // get rid of adjascent ** and resolve .. portions
  levelOneOptimize(globParts) {
    return globParts.map((parts) => {
      const root = this.#rootIndex(parts) + 1;
      parts = parts.reduce((set, part) => {
        const prev = set[set.length - 1];
        if (part === "**" && prev === "**") {
          return set;
        }
        if (part === "..") {
          if (set.length > root && prev && prev !== ".." && prev !== "." && prev !== "**") {
            set.pop();
            return set;
          }
        }
        set.push(part);
        return set;
      }, []);
      return parts.length === 0 ? [""] : parts;
    });
  }
  // Check the path against each row before it is split. 'no' if no
  // row can match, so it does not need to be split. 'yes' if a row of
  // `**` and one more portion matches. 'maybe' if it must be split to
  // know. None of this applies with partial, where the path can end
  // before the row does.
  //
  // On Windows, `\` is a separator in the path too, and the portions of
  // a row up to its drive letter or UNC share are not checked (see
  // #rootIndex).
  //
  // Each string portion of a row must be a portion of the path, so the
  // path must contain it. Level 2 can only take portions out of the
  // path, so this is still true then.
  //
  // The last portion of a row must match the last portion of the path,
  // or the one before a trailing `/` (as a/* and a/**/* match a/b/).
  // This does not apply to rows that end in **, rows that end in a
  // root, or preserveMultipleSlashes (which can leave more
  // than one '' at the end). At level 2, it does not apply if that
  // portion is `.` or `..`, which can be
  // resolved away. Level 2 only takes other portions out of the
  // middle of the path.
  //
  // A row of `**/x` then matches if the ** can walk the portions
  // before the one that x matches, the same as #matchGlobstar. At
  // level 2, this is only known if none of them are `.` or `..`, so
  // that the path does not change when it is resolved.
  #canMatch(f) {
    const sep2 = !this.isWindows || !f.includes("\\") ? "/" : f.includes("/") ? "both" : "\\";
    let ends = this.#endCheck ? 0 : -1;
    let last = "";
    let lastStart = 0;
    let prev;
    let prevStart = 0;
    const dot = !!this.options.dot;
    ROWS: for (let r = 0; r < this.set.length; r++) {
      const row = this.set[r];
      const p = row[row.length - 1];
      let end = ends !== -1 && this.#endRows[r] && p !== GLOBSTAR;
      if (end && ends === 0) {
        const i = lastSep(f, f.length, sep2);
        lastStart = i + 1;
        last = f.slice(lastStart);
        if (last === "" && i >= 0) {
          let j = i;
          while (j > 0 && isSep(f.charCodeAt(j - 1), sep2))
            j--;
          prevStart = j === 0 ? 0 : lastSep(f, j - 1, sep2) + 1;
          prev = f.slice(prevStart, j);
        }
        const resolves = this.#level2 && (isDots(last) || last === "" && prev !== void 0 && isDots(prev));
        ends = resolves ? -1 : 1;
        end = !resolves;
      }
      let tailStart = -1;
      if (end && typeof p === "string") {
        tailStart = endIndex(p, last, lastStart, prev, prevStart);
        if (tailStart === -1)
          continue;
      }
      if (this.#literalCheck) {
        for (const l of this.#literals[r]) {
          if (!f.includes(l))
            continue ROWS;
        }
      }
      if (end && typeof p === "object") {
        tailStart = endIndex(p, last, lastStart, prev, prevStart);
        if (tailStart === -1)
          continue;
      }
      const shape = this.#shapes[r];
      if (shape === "base" && end)
        return "yes";
      if (shape === "tail" && end) {
        if (this.#level2 && dotPortion(f, 0, tailStart, true, sep2)) {
          return "maybe";
        }
        if (!dotPortion(f, 0, tailStart, dot, sep2))
          return "yes";
        continue;
      }
      if (shape === "mid" || shape === "head") {
        const m = this.#walk(f, row, shape === "head", dot, sep2);
        if (m !== "no")
          return m;
        continue;
      }
      return "maybe";
    }
    return "no";
  }
  // Match a row of a known shape against the split path, the same as
  // #matchGlobstar and #matchGlobStarBodySections do. None of these
  // rows have a drive letter, so they start at the first portion.
  #matchShape(file, row, shape) {
    const dot = !!this.options.dot;
    const n = file.length;
    if (shape === "head") {
      if (n < 2 || !portionMatch(row[0], file[0])) {
        return false;
      }
      for (let i = 1; i < n; i++)
        if (!walkable(file[i], dot))
          return false;
      return true;
    }
    const x = row[1];
    if (shape === "tail") {
      let t = n - 1;
      if (!portionMatch(x, file[t])) {
        if (file[t] !== "" || n === 1 || !portionMatch(x, file[--t])) {
          return false;
        }
      }
      for (let i = 0; i < t; i++)
        if (!walkable(file[i], dot))
          return false;
      return true;
    }
    for (let k = 0; k < n; k++) {
      if (portionMatch(x, file[k]) && k + 1 < n) {
        let i = k + 1;
        while (i < n && walkable(file[i], dot))
          i++;
        if (i === n)
          return true;
      }
      if (!walkable(file[k], dot))
        return false;
    }
    return false;
  }
  // Match a row of `**/x/**` or `x/**` against the path, the same as
  // #matchGlobstar and #matchGlobStarBodySections do once it is split.
  // x must match a portion (the first one, for `x/**`), the ** before
  // it must be able to walk the portions before that one, and there
  // must be a portion after it, which the ** after it can walk. At
  // level 2, this is only known if no portion is `.` or `..`.
  #walk(f, row, head, dot, sep2) {
    if (this.#level2 && dotPortion(f, 0, f.length, true, sep2))
      return "maybe";
    const x = row[head ? 0 : 1];
    let s = 0;
    for (let e = nextSep(f, s, sep2); e !== -1; e = nextSep(f, s, sep2)) {
      let next = e + 1;
      while (next < f.length && isSep(f.charCodeAt(next), sep2))
        next++;
      const hit = typeof x === "string" ? e - s === x.length && f.startsWith(x, s) : e > s && x.testUnchecked(f.slice(s, e));
      if (hit && !dotPortion(f, next, f.length, dot, sep2))
        return "yes";
      if (head || dotPortion(f, s, next, dot, sep2))
        return "no";
      s = next;
    }
    return "no";
  }
  // the last split, if it was the same path with the same split
  // settings
  #cachedSplit(f) {
    const last = lastSplit;
    return last?.f === f && last.isWindows === this.isWindows && last.preserveMultipleSlashes === this.preserveMultipleSlashes && last.normalize === this.#form ? last : void 0;
  }
  // split a path for match(), and keep the parts for the next call
  #split(f) {
    const { isWindows, preserveMultipleSlashes } = this;
    let parts = this.#slashSplit(isWindows ? f.split("\\").join("/") : f);
    const normalize2 = this.#form;
    if (normalize2)
      parts = parts.map((p) => p.normalize(normalize2));
    lastSplit = {
      f,
      isWindows,
      preserveMultipleSlashes,
      normalize: normalize2,
      parts
    };
    return lastSplit;
  }
  // resolve `.` and `..` portions of a path, for level 2
  #levelTwoFileOptimize(file) {
    const parts = [...file];
    let didSomething = false;
    do {
      didSomething = false;
      if (!this.preserveMultipleSlashes) {
        for (let i = 1; i < parts.length - 1; i++) {
          const p = parts[i];
          if (i === 1 && p === "" && parts[0] === "")
            continue;
          if (p === "." || p === "") {
            didSomething = true;
            parts.splice(i, 1);
            i--;
          }
        }
        if (parts[0] === "." && parts.length === 2 && (parts[1] === "." || parts[1] === "")) {
          didSomething = true;
          parts.pop();
        }
      }
      const root = this.#rootIndex(parts) + 1;
      let dd = root;
      while (-1 !== (dd = parts.indexOf("..", dd + 1))) {
        const p = parts[dd - 1];
        if (p && p !== "." && p !== ".." && p !== "**") {
          didSomething = true;
          parts.splice(dd - 1, 2);
          dd = Math.max(dd - 2, root);
        }
      }
    } while (didSomething);
    return parts.length === 0 ? [""] : parts;
  }
  // First phase: single-pattern processing
  // <pre> is 1 or more portions
  // <rest> is 1 or more portions
  // <p> is any portion other than ., .., '', or **
  // <e> is . or ''
  //
  // **/.. is *brutal* for filesystem walking performance, because
  // it effectively resets the recursive walk each time it occurs,
  // and ** cannot be reduced out by a .. pattern part like a regexp
  // or most strings (other than .., ., and '') can be.
  //
  // <pre>/**/../<p>/<p>/<rest> -> {<pre>/../<p>/<p>/<rest>,<pre>/**/<p>/<p>/<rest>}
  // <pre>/<e>/<rest> -> <pre>/<rest>
  // <pre>/<p>/../<rest> -> <pre>/<rest>
  // **/**/<rest> -> **/<rest>
  //
  // **/*/<rest> -> */**/<rest> <== not valid because ** doesn't follow
  // this WOULD be allowed if ** did follow symlinks, or * didn't
  firstPhasePreProcess(globParts) {
    const { braceExpandMax = DEFAULT_BRACE_EXPAND_MAX } = this.options;
    let splitCells = 0;
    const maxSplitCells = 1e6;
    let didSomething = false;
    do {
      didSomething = false;
      for (let parts of globParts) {
        let gs = -1;
        while (-1 !== (gs = parts.indexOf("**", gs + 1))) {
          let gss = gs;
          while (parts[gss + 1] === "**") {
            gss++;
          }
          if (gss > gs) {
            parts.splice(gs + 1, gss - gs);
          }
          let next = parts[gs + 1];
          const p = parts[gs + 2];
          const p2 = parts[gs + 3];
          if (next !== "..")
            continue;
          if (!p || p === "." || p === ".." || !p2 || p2 === "." || p2 === "..") {
            continue;
          }
          const addedCells = parts.length - 1;
          if (globParts.length >= braceExpandMax || splitCells + addedCells > maxSplitCells) {
            throw new RangeError(`optimizationLevel 2: too many patterns from '**/..'`);
          }
          didSomething = true;
          parts.splice(gs, 1);
          const other = parts.slice(0);
          other[gs] = "**";
          splitCells += addedCells;
          globParts.push(other);
          gs--;
        }
        if (!this.preserveMultipleSlashes) {
          for (let i = 1; i < parts.length - 1; i++) {
            const p = parts[i];
            if (i === 1 && p === "" && parts[0] === "")
              continue;
            if (p === "." || p === "") {
              didSomething = true;
              parts.splice(i, 1);
              i--;
            }
          }
          if (parts[0] === "." && parts.length === 2 && (parts[1] === "." || parts[1] === "")) {
            didSomething = true;
            parts.pop();
          }
        }
        const root = this.#rootIndex(parts) + 1;
        let dd = root;
        while (-1 !== (dd = parts.indexOf("..", dd + 1))) {
          const p = parts[dd - 1];
          if (p && p !== "." && p !== ".." && p !== "**") {
            didSomething = true;
            const needDot = dd === 1 && parts[dd + 1] === "**";
            const splin = needDot ? ["."] : [];
            parts.splice(dd - 1, 2, ...splin);
            if (parts.length === 0)
              parts.push("");
            dd = Math.max(dd - 2, root);
          }
        }
      }
    } while (didSomething);
    return globParts;
  }
  // second phase: multi-pattern dedupes
  // {<pre>/<rest>,<pre>/<rest>} -> <pre>/<rest>
  // {<pre>/*/<rest>,<pre>/<p>/<rest>} -> <pre>/*/<rest>
  secondPhasePreProcess(globParts) {
    const keys = /* @__PURE__ */ new Set();
    const rows = globParts.filter((parts) => {
      const key = parts.join("/");
      if (keys.has(key))
        return false;
      keys.add(key);
      return true;
    });
    const stars = /* @__PURE__ */ new Map();
    for (const parts of rows) {
      const s = [];
      for (let i = 0; i < parts.length; i++) {
        if (parts[i] === "*")
          s.push(i);
      }
      if (s.length)
        stars.set(s.join(","), s);
    }
    if (!stars.size || rows.length * stars.size > 1e5)
      return rows;
    const { dot } = this.options;
    return rows.filter((parts) => {
      for (const s of stars.values()) {
        if (s[s.length - 1] >= parts.length)
          continue;
        const c = [...parts];
        let ok = true;
        let changed = false;
        for (const i of s) {
          const p = parts[i];
          if (p === "*")
            continue;
          if (!p || p === "**" || !dot && p.startsWith(".")) {
            ok = false;
            break;
          }
          c[i] = "*";
          changed = true;
        }
        if (ok && changed && keys.has(c.join("/")))
          return false;
      }
      return true;
    });
  }
  parseNegate() {
    if (this.nonegate)
      return;
    const pattern = this.pattern;
    let negate = false;
    let negateOffset = 0;
    for (let i = 0; i < pattern.length && pattern.charAt(i) === "!"; i++) {
      negate = !negate;
      negateOffset++;
    }
    if (negateOffset)
      this.pattern = pattern.slice(negateOffset);
    this.negate = negate;
  }
  // Match the parts of a path against one row of the set. `resolved`
  // is the parts after level 2 resolves `.` and `..` in them, or the
  // same parts below level 2. Set partial to true to test if, for
  // example, "/a/b" matches the start of "/*/b/*/d". Partial means, if
  // you run out of file before you run out of pattern, then that's
  // fine, as long as all the parts match.
  #matchRow(file, resolved, pattern, partial) {
    let fileStartIndex = 0;
    let patternStartIndex = 0;
    const fh = this.isWindows ? uncHost(resolved) : -1;
    const ph = fh === -1 ? -1 : uncHost(pattern);
    if (ph !== -1) {
      const host = pattern[ph];
      const share = pattern[ph + 1];
      if (typeof host !== "string" || typeof share !== "string") {
        fileStartIndex = fh;
        patternStartIndex = ph;
      } else if (resolved[fh].toLowerCase() === host.toLowerCase() && resolved[fh + 1].toLowerCase() === share.toLowerCase()) {
        fileStartIndex = fh + 2;
        patternStartIndex = ph + 2;
      }
    } else if (this.isWindows) {
      const fileDrive = typeof file[0] === "string" && /^[a-z]:$/i.test(file[0]);
      const fileUNC = !fileDrive && file[0] === "" && file[1] === "" && file[2] === "?" && /^[a-z]:$/i.test(file[3]);
      const patternDrive = typeof pattern[0] === "string" && /^[a-z]:$/i.test(pattern[0]);
      const patternUNC = !patternDrive && pattern[0] === "" && pattern[1] === "" && pattern[2] === "?" && typeof pattern[3] === "string" && /^[a-z]:$/i.test(pattern[3]);
      const fdi = fileUNC ? 3 : fileDrive ? 0 : void 0;
      const pdi = patternUNC ? 3 : patternDrive ? 0 : void 0;
      if (typeof fdi === "number" && typeof pdi === "number") {
        const [fd, pd] = [
          file[fdi],
          pattern[pdi]
        ];
        if (fd.toLowerCase() === pd.toLowerCase()) {
          patternStartIndex = pdi + 1;
          fileStartIndex = fdi + 1;
        }
      }
    }
    file = resolved;
    if (pattern.includes(GLOBSTAR)) {
      return this.#matchGlobstar(file, pattern, partial, fileStartIndex, patternStartIndex);
    }
    return this.#matchOne(file, pattern, partial, fileStartIndex, patternStartIndex);
  }
  #matchGlobstar(file, pattern, partial, fileIndex, patternIndex) {
    const { head, body, tail, segments } = this.#getGlobstarParts(pattern, partial, patternIndex);
    if (head.length) {
      const headEnd = fileIndex + head.length;
      if (!this.#matchOne(file, head, partial, fileIndex, 0, headEnd)) {
        return false;
      }
      fileIndex += head.length;
      patternIndex += head.length;
    }
    let fileTailMatch = 0;
    if (tail.length) {
      if (tail.length + fileIndex > file.length)
        return false;
      let tailStart = file.length - tail.length;
      if (this.#matchOne(file, tail, partial, tailStart, 0)) {
        fileTailMatch = tail.length;
      } else {
        if (file[file.length - 1] !== "" || fileIndex + tail.length === file.length) {
          return false;
        }
        tailStart--;
        if (!this.#matchOne(file, tail, partial, tailStart, 0)) {
          return false;
        }
        fileTailMatch = tail.length + 1;
      }
    }
    if (!body.length) {
      let sawSome = !!fileTailMatch;
      for (let i = fileIndex; i < file.length - fileTailMatch; i++) {
        const f = String(file[i]);
        sawSome = true;
        if (f === "." || f === ".." || !this.options.dot && f.startsWith(".")) {
          return false;
        }
      }
      return partial || sawSome;
    }
    return !!this.#matchGlobStarBodySections(file, segments, file.length - fileTailMatch, fileIndex, 0, partial, 0, !!fileTailMatch, /* @__PURE__ */ new Set());
  }
  // Split the pattern into head, tail, and middle of ** delimited
  // parts. The tail has to be at the end, and the others just have to
  // be found in order from the head. These only depend on the pattern
  // row, so they are kept for the next path.
  #getGlobstarParts(pattern, partial, patternIndex) {
    let byStart = this.#globstarParts.get(pattern);
    if (!byStart) {
      byStart = [];
      this.#globstarParts.set(pattern, byStart);
    }
    const key = patternIndex * 2 + (partial ? 1 : 0);
    const found = byStart[key];
    if (found)
      return found;
    const firstgs = pattern.indexOf(GLOBSTAR, patternIndex);
    const lastgs = pattern.lastIndexOf(GLOBSTAR);
    const head = pattern.slice(patternIndex, firstgs);
    const body = pattern.slice(firstgs + 1, partial ? void 0 : lastgs);
    const tail = partial ? [] : pattern.slice(lastgs + 1);
    const segments = [[[], 0]];
    let current = segments[0];
    let nonGsParts = 0;
    const nonGsPartsSums = [0];
    for (const b of body) {
      if (b === GLOBSTAR) {
        nonGsPartsSums.push(nonGsParts);
        current = [[], 0];
        segments.push(current);
      } else {
        current[0].push(b);
        nonGsParts++;
      }
    }
    segments.forEach((b, i) => {
      b[1] = nonGsParts - nonGsPartsSums[i];
    });
    const parts = { head, body, tail, segments };
    byStart[key] = parts;
    return parts;
  }
  // return false for "nope, not matching"
  // return null for "not matching, cannot keep trying"
  #matchGlobStarBodySections(file, bodySegments, fileLength, fileIndex, bodyIndex, partial, globStarDepth, sawTail, tried) {
    const bs = bodySegments[bodyIndex];
    if (!bs) {
      if (partial) {
        return fileIndex >= fileLength || fileIndex === fileLength - 1 && file[fileIndex] === "";
      }
      for (let i = fileIndex; i < fileLength; i++) {
        sawTail = true;
        const f = file[i];
        if (f === "." || f === ".." || !this.options.dot && f.startsWith(".")) {
          return false;
        }
      }
      return sawTail;
    }
    const [body, need] = bs;
    const after = partial ? fileLength : fileLength - need;
    while (fileIndex <= after) {
      const key = bodyIndex * (file.length + 1) + fileIndex;
      if (tried.has(key))
        return false;
      tried.add(key);
      const m = this.#matchOne(file, body, partial, fileIndex, 0, fileIndex + body.length);
      if (m && globStarDepth < this.maxGlobstarRecursion) {
        const sub = this.#matchGlobStarBodySections(file, bodySegments, fileLength, fileIndex + body.length, bodyIndex + 1, partial, globStarDepth + 1, sawTail, tried);
        if (sub !== false) {
          return sub;
        }
      }
      if (fileIndex === after)
        break;
      const f = file[fileIndex];
      if (f === "." || f === ".." || !this.options.dot && f.startsWith(".")) {
        return false;
      }
      fileIndex++;
    }
    return partial || null;
  }
  #matchOne(file, pattern, partial, fileIndex, patternIndex, fileEnd = file.length) {
    let fi;
    let pi;
    let pl;
    let fl;
    for (fi = fileIndex, pi = patternIndex, fl = Math.min(fileEnd, file.length), pl = pattern.length; fi < fl && pi < pl; fi++, pi++) {
      let p = pattern[pi];
      let f = file[fi];
      if (p === false || p === GLOBSTAR) {
        return false;
      }
      if (!portionMatch(p, f))
        return false;
    }
    if (fi === fl && pi === pl) {
      return true;
    } else if (fi === fl) {
      return partial;
    } else if (pi === pl) {
      return fi === fl - 1 && file[fi] === "";
    } else {
      throw new Error("wtf?");
    }
  }
  braceExpand() {
    return braceExpand(this.pattern, this.options);
  }
  // Expand braces, except numeric ranges such as {0..999} with at
  // least RANGE_MIN values. Each of those stays in its pattern as
  // `<mark>0..999<mark>`, for the Matcher to test. If a range might
  // be inside a [...] class, expand all of them instead.
  #expandBraces() {
    const { pattern } = this;
    if (this.options.nobrace)
      return this.braceExpand();
    let code = 57344;
    while (pattern.includes(String.fromCharCode(code))) {
      if (++code > 63743)
        return this.braceExpand();
    }
    const mark = String.fromCharCode(code);
    let found = false;
    const marked = pattern.replace(rangeRe, (m, lo, hi) => {
      const a = Number(lo);
      const b = Number(hi);
      if (!Number.isSafeInteger(a) || !Number.isSafeInteger(b) || Math.abs(a - b) + 1 < RANGE_MIN) {
        return m;
      }
      found = true;
      return `${mark}${lo}..${hi}${mark}`;
    });
    if (!found)
      return this.braceExpand();
    const set = braceExpand(marked, this.options);
    for (const p of set) {
      for (const portion of p.split("/")) {
        const c = portion.indexOf("[");
        if (c !== -1 && c < portion.lastIndexOf(mark)) {
          return this.braceExpand();
        }
        if (!this.options.noext && inRepeatOrNegExt(portion, mark)) {
          return this.braceExpand();
        }
      }
    }
    this.#rangeMark = mark;
    return set;
  }
  parse(pattern) {
    assertValidPattern(pattern);
    const options = this.options;
    if (pattern === "**")
      return GLOBSTAR;
    if (pattern === "")
      return "";
    const { nocase, nocaseMagicOnly, noext = false, dot, normalize: normalize2 } = options;
    const rangeMark = this.#rangeMark;
    const lit2 = rangeMark && pattern.includes(rangeMark) ? void 0 : literal(pattern, noext);
    if (lit2 !== void 0 && !(nocase && !nocaseMagicOnly && pattern.toUpperCase() !== pattern.toLowerCase())) {
      return this.#norm(lit2);
    }
    if (this.#pending)
      return PENDING;
    let m = this.#matchers.get(pattern);
    if (!m) {
      if (!noext)
        assertValidExtglobs(pattern);
      m = new Matcher(pattern, {
        nocase,
        noext,
        dot,
        normalize: normalize2,
        ...rangeMark && { rangeMark }
      });
      this.#matchers.set(pattern, m);
    }
    return m;
  }
  #slashSplit(p) {
    if (this.preserveMultipleSlashes) {
      return p.split("/");
    } else if (this.isWindows && /^\/\/[^/]+/.test(p)) {
      return ["", ...p.split(/\/+/)];
    } else {
      return p.split(/\/+/);
    }
  }
  match(f, partial = this.partial) {
    if (this.comment) {
      return false;
    }
    if (this.empty) {
      return f === "";
    }
    if (f === "/" && partial) {
      return true;
    }
    const options = this.options;
    let split = this.#cachedSplit(f);
    if (!split) {
      if (!partial && !this.#form && (this.#endCheck || this.#literalCheck) && lastChecked !== f) {
        lastChecked = f;
        const can = this.#canMatch(f);
        if (can === "no")
          return options.flipNegate ? false : this.negate;
        if (can === "yes")
          return options.flipNegate ? true : !this.negate;
      }
      split = this.#split(f);
    }
    const ff = split.parts;
    const resolved = this.#level2 ? split.resolved ??= this.#levelTwoFileOptimize(ff) : ff;
    const set = this.set;
    let filename = ff[ff.length - 1];
    if (!filename) {
      for (let i = ff.length - 2; !filename && i >= 0; i--) {
        filename = ff[i];
      }
    }
    for (let r = 0; r < set.length; r++) {
      const pattern = set[r];
      const shape = partial ? void 0 : this.#shapes[r];
      const hit = shape === "base" ? portionMatch(pattern[0], filename) : shape ? this.#matchShape(resolved, pattern, shape) : options.matchBase && pattern.length === 1 ? this.#matchRow([filename], [filename], pattern, partial) : this.#matchRow(ff, resolved, pattern, partial);
      if (hit) {
        if (options.flipNegate) {
          return true;
        }
        return !this.negate;
      }
    }
    if (options.flipNegate) {
      return false;
    }
    return this.negate;
  }
  static defaults(def) {
    return minimatch.defaults(def).Minimatch;
  }
};
minimatch.Minimatch = Minimatch;
minimatch.escape = escape;
minimatch.unescape = unescape;

// node_modules/.bun/@vercel+queue@0.11.0+fd0131cfa2565288/node_modules/@vercel/queue/dist/index.mjs
var import_picocolors = __toESM(require_picocolors(), 1);
var import_oidc = __toESM(require_dist(), 1);
import { randomUUID } from "crypto";
async function streamToBuffer(stream) {
  let totalLength = 0;
  const reader = stream.getReader();
  const chunks = [];
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      totalLength += value.length;
    }
  } finally {
    reader.releaseLock();
  }
  return Buffer.concat(chunks, totalLength);
}
var JsonTransport = class {
  contentType = "application/json";
  replacer;
  reviver;
  /**
   * Create a new JsonTransport.
   * @param options - Optional JSON serialization options
   * @param options.replacer - Custom replacer for JSON.stringify
   * @param options.reviver - Custom reviver for JSON.parse
   */
  constructor(options = {}) {
    this.replacer = options.replacer;
    this.reviver = options.reviver;
  }
  serialize(value) {
    return Buffer.from(JSON.stringify(value, this.replacer), "utf8");
  }
  async deserialize(stream) {
    const buffer = await streamToBuffer(stream);
    return JSON.parse(buffer.toString("utf8"), this.reviver);
  }
};
var MessageNotFoundError = class extends Error {
  constructor(messageId) {
    super(`Message ${messageId} not found`);
    this.name = "MessageNotFoundError";
  }
};
var MessageNotAvailableError = class extends Error {
  constructor(messageId, reason) {
    super(
      `Message ${messageId} not available for processing${reason ? `: ${reason}` : ""}`
    );
    this.name = "MessageNotAvailableError";
  }
};
var MessageCorruptedError = class extends Error {
  constructor(messageId, reason) {
    super(`Message ${messageId} is corrupted: ${reason}`);
    this.name = "MessageCorruptedError";
  }
};
var MessageLockedError = class extends MessageNotAvailableError {
  /** Suggested retry delay in seconds, if provided by the server. */
  retryAfter;
  constructor(messageId, retryAfter) {
    super(
      messageId,
      retryAfter !== void 0 ? `temporarily locked. Retry after ${retryAfter} seconds.` : "temporarily locked. Try again later."
    );
    this.name = "MessageLockedError";
    this.retryAfter = retryAfter;
  }
};
var ConcurrencyCoalescedPendingError = class extends MessageNotAvailableError {
  /** How many messages were coalesced into this delivery. */
  coalescedCount;
  constructor(messageId, coalescedCount) {
    super(
      messageId,
      `${coalescedCount} message(s) with its concurrency key were coalesced into this delivery`
    );
    this.name = "ConcurrencyCoalescedPendingError";
    this.coalescedCount = coalescedCount;
  }
};
var TooManyRequestsError = class extends Error {
  /** Suggested retry delay in seconds, from the Retry-After header, if sent. */
  retryAfter;
  constructor(message = "Too many requests", retryAfter) {
    super(message);
    this.name = "TooManyRequestsError";
    this.retryAfter = retryAfter;
  }
};
var UnauthorizedError = class extends Error {
  constructor(message = "Missing or invalid authentication token") {
    super(message);
    this.name = "UnauthorizedError";
  }
};
var ForbiddenError = class extends Error {
  constructor(message = "Queue environment doesn't match token environment") {
    super(message);
    this.name = "ForbiddenError";
  }
};
var BadRequestError = class extends Error {
  constructor(message) {
    super(message);
    this.name = "BadRequestError";
  }
};
var PayloadTooLargeError = class extends Error {
  constructor(message) {
    super(message);
    this.name = "PayloadTooLargeError";
  }
};
var InternalServerError = class extends Error {
  constructor(message = "Unexpected server error") {
    super(message);
    this.name = "InternalServerError";
  }
};
var InvalidLimitError = class extends Error {
  constructor(limit, min = 1, max = 10) {
    super(`Invalid limit: ${limit}. Limit must be between ${min} and ${max}.`);
    this.name = "InvalidLimitError";
  }
};
var MessageAlreadyProcessedError = class extends Error {
  constructor(messageId) {
    super(`Message ${messageId} has already been processed`);
    this.name = "MessageAlreadyProcessedError";
  }
};
var ConsumerDiscoveryError = class extends Error {
  deploymentId;
  constructor(message, deploymentId) {
    super(message);
    this.name = "ConsumerDiscoveryError";
    this.deploymentId = deploymentId;
  }
};
var ConsumerRegistryNotConfiguredError = class extends Error {
  constructor(message = "Consumer registry not configured") {
    super(message);
    this.name = "ConsumerRegistryNotConfiguredError";
  }
};
var DEFAULT_VISIBILITY_TIMEOUT_SECONDS = 300;
var MIN_VISIBILITY_TIMEOUT_SECONDS = 30;
var MAX_RENEWAL_INTERVAL_SECONDS = 60;
var MIN_RENEWAL_INTERVAL_SECONDS = 10;
var RETRY_INTERVAL_MS = 3e3;
var DIRECTIVE_CALL_ATTEMPTS = 3;
var DIRECTIVE_CALL_RETRY_DELAY_MS = 250;
function calculateRenewalInterval(visibilityTimeoutSeconds) {
  return Math.min(
    MAX_RENEWAL_INTERVAL_SECONDS,
    Math.max(MIN_RENEWAL_INTERVAL_SECONDS, visibilityTimeoutSeconds / 5)
  );
}
var ConsumerGroup = class {
  client;
  topicName;
  consumerGroupName;
  visibilityTimeout;
  /**
   * Create a new ConsumerGroup instance.
   *
   * @param client - ApiClient instance to use for API calls (transport is configured on the client)
   * @param topicName - Name of the topic to consume from (pattern: `[A-Za-z0-9_-]+`)
   * @param consumerGroupName - Name of the consumer group (pattern: `[A-Za-z0-9_-]+`)
   * @param options - Optional configuration
   * @param options.visibilityTimeoutSeconds - Message lock duration (default: 300, max: 3600)
   */
  constructor(client, topicName, consumerGroupName, options = {}) {
    this.client = client;
    this.topicName = topicName;
    this.consumerGroupName = consumerGroupName;
    this.visibilityTimeout = Math.max(
      MIN_VISIBILITY_TIMEOUT_SECONDS,
      options.visibilityTimeoutSeconds ?? DEFAULT_VISIBILITY_TIMEOUT_SECONDS
    );
  }
  /**
   * Check if an error is a 4xx client error that should stop retries.
   * 4xx errors indicate the request is fundamentally invalid and retrying won't help.
   * - 409: Ticket mismatch (lost ownership to another consumer)
   * - 404: Message/receipt handle not found
   * - 400, 401, 403: Other client errors
   */
  isClientError(error) {
    return error instanceof MessageNotAvailableError || // 409 - ticket mismatch, lost ownership
    error instanceof MessageNotFoundError || // 404 - receipt handle not found
    error instanceof BadRequestError || // 400 - invalid parameters
    error instanceof UnauthorizedError || // 401 - auth failed
    error instanceof ForbiddenError;
  }
  /**
   * Network-level failures (DNS, connection reset, socket close) surface
   * from fetch as TypeError with the cause attached; any response that
   * actually reached the server — whatever its HTTP status — does not.
   */
  isNetworkError(error) {
    return error instanceof TypeError;
  }
  /**
   * Run a directive call (acknowledge / changeVisibility) with bounded
   * retries. Only failures that are worth re-attempting in process are
   * retried:
   * - network-level failures (the request may never have reached the
   *   server), with jittered linear backoff;
   * - 429 responses that carry a Retry-After header, waiting the
   *   indicated delay.
   * Everything else — other 4xx, 5xx, 429 without Retry-After — is
   * thrown immediately.
   */
  async directiveCallWithRetries(fn) {
    let lastError;
    for (let attempt = 1; attempt <= DIRECTIVE_CALL_ATTEMPTS; attempt++) {
      try {
        return await fn();
      } catch (error) {
        lastError = error;
        if (attempt === DIRECTIVE_CALL_ATTEMPTS) {
          throw error;
        }
        if (error instanceof TooManyRequestsError) {
          if (error.retryAfter === void 0) {
            throw error;
          }
          await new Promise(
            (resolve2) => setTimeout(resolve2, error.retryAfter * 1e3)
          );
          continue;
        }
        if (!this.isNetworkError(error)) {
          throw error;
        }
        const baseDelayMs = DIRECTIVE_CALL_RETRY_DELAY_MS * attempt;
        const delayMs = baseDelayMs / 2 + Math.random() * (baseDelayMs / 2);
        await new Promise((resolve2) => setTimeout(resolve2, delayMs));
      }
    }
    throw lastError;
  }
  /**
   * Starts a background loop that periodically extends the visibility timeout for a message.
   *
   * Timing strategy:
   * - Renewal interval: min(60s, max(10s, visibilityTimeout/5))
   * - Extensions request the same duration as the initial visibility timeout
   * - When `visibilityDeadline` is provided (binary mode small body), the first
   *   extension delay is calculated from the time remaining until the deadline
   *   using the same renewal formula, ensuring the first extension fires before
   *   the server-assigned lease expires. Subsequent renewals use the standard interval.
   *
   * Retry strategy:
   * - On transient failures (5xx, network errors): retry every 3 seconds
   * - On 4xx client errors: stop retrying (the lease is lost or invalid)
   *
   * @param message - The message ID and receipt handle for the active lease
   * @param options - Optional configuration
   * @param options.visibilityDeadline - Absolute deadline (from server's `ce-vqsvisibilitydeadline`)
   *   when the current visibility timeout expires. Used to calculate the first extension delay.
   */
  startVisibilityExtension(message, options) {
    const { messageId, receiptHandle } = message;
    let isRunning = true;
    let isResolved = false;
    let resolveLifecycle;
    let timeoutId = null;
    const renewalIntervalMs = calculateRenewalInterval(this.visibilityTimeout) * 1e3;
    let firstDelayMs = renewalIntervalMs;
    if (options?.visibilityDeadline) {
      const timeRemainingMs = options.visibilityDeadline.getTime() - Date.now();
      if (timeRemainingMs > 0) {
        const timeRemainingSeconds = timeRemainingMs / 1e3;
        firstDelayMs = calculateRenewalInterval(timeRemainingSeconds) * 1e3;
      } else {
        firstDelayMs = 0;
      }
    }
    const lifecyclePromise = new Promise((resolve2) => {
      resolveLifecycle = resolve2;
    });
    const safeResolve = () => {
      if (!isResolved) {
        isResolved = true;
        resolveLifecycle();
      }
    };
    const extend = async () => {
      if (!isRunning) {
        safeResolve();
        return;
      }
      try {
        await this.client.changeVisibility({
          messageId,
          queueName: this.topicName,
          consumerGroup: this.consumerGroupName,
          receiptHandle,
          visibilityTimeoutSeconds: this.visibilityTimeout
        });
        if (isRunning) {
          timeoutId = setTimeout(() => extend(), renewalIntervalMs);
        } else {
          safeResolve();
        }
      } catch (error) {
        if (this.isClientError(error)) {
          console.error(
            `Visibility extension failed with client error for receipt handle ${receiptHandle} (stopping retries):`,
            error
          );
          safeResolve();
          return;
        }
        console.error(
          `Failed to extend visibility for receipt handle ${receiptHandle} (will retry in ${RETRY_INTERVAL_MS / 1e3}s):`,
          error
        );
        if (isRunning) {
          timeoutId = setTimeout(() => extend(), RETRY_INTERVAL_MS);
        } else {
          safeResolve();
        }
      }
    };
    timeoutId = setTimeout(() => extend(), firstDelayMs);
    return async (waitForCompletion = false) => {
      isRunning = false;
      if (timeoutId) {
        clearTimeout(timeoutId);
        timeoutId = null;
      }
      if (waitForCompletion) {
        await lifecyclePromise;
      } else {
        safeResolve();
      }
    };
  }
  /**
   * Clean up the message payload if the transport supports it and payload exists.
   */
  async finalizePayload(payload) {
    const transport = this.client.getTransport();
    if (transport.finalize && payload !== void 0 && payload !== null) {
      try {
        await transport.finalize(payload);
      } catch (finalizeError) {
        console.warn("Failed to finalize message payload:", finalizeError);
      }
    }
  }
  /**
   * Acknowledges a delivery whose handler has run, covering messages that
   * were coalesced into it.
   *
   * A delivery of a message sent with `experimental_concurrencyKey` can have
   * other keyed messages coalesced into it while the handler runs. Its
   * acknowledgment is then refused (`ConcurrencyCoalescedPendingError`) until
   * it covers them: the handler runs again with the lease still held, up to
   * `maxReruns` times, and the next acknowledgment covers the count the
   * refusal reported. Any other failure, or a refusal past `maxReruns`, is
   * thrown to the caller's retry handling. Without a concurrency key this is
   * a single plain acknowledgment.
   */
  async acknowledgeCoveringCoalesced(message, handler, metadata, lease, maxReruns) {
    let coalescedCount = 0;
    for (let rerun = 1; ; rerun++) {
      try {
        await this.client.acknowledgeMessage({
          messageId: message.messageId,
          queueName: this.topicName,
          consumerGroup: this.consumerGroupName,
          receiptHandle: message.receiptHandle,
          ...coalescedCount > 0 && {
            experimental_ifCoalesced: coalescedCount
          }
        });
        return;
      } catch (ackError) {
        if (!(ackError instanceof ConcurrencyCoalescedPendingError) || rerun > maxReruns) {
          throw ackError;
        }
        coalescedCount = ackError.coalescedCount;
      }
      lease.stop = this.startVisibilityExtension(message, {
        visibilityDeadline: /* @__PURE__ */ new Date(0)
      });
      await handler(message.payload, {
        ...metadata,
        experimental_coalesced: { rerun, coalescedCount }
      });
      await lease.stop();
    }
  }
  async processMessage(message, handler, options) {
    const lease = { stop: this.startVisibilityExtension(message, options) };
    const DEFAULT_RETENTION_MS = 864e5;
    const metadata = {
      messageId: message.messageId,
      deliveryCount: message.deliveryCount,
      createdAt: message.createdAt,
      expiresAt: message.expiresAt ?? new Date(message.createdAt.getTime() + DEFAULT_RETENTION_MS),
      topicName: this.topicName,
      consumerGroup: this.consumerGroupName,
      region: this.client.getRegion(),
      ...message.experimental_handoffCount !== void 0 && {
        experimental_handoffCount: message.experimental_handoffCount
      }
    };
    const maxCoalescedReruns = Math.max(
      0,
      Math.floor(options?.experimental_maxCoalescedReruns ?? 0)
    );
    try {
      await handler(message.payload, metadata);
      await lease.stop();
      await this.acknowledgeCoveringCoalesced(
        message,
        handler,
        metadata,
        lease,
        maxCoalescedReruns
      );
    } catch (error) {
      await lease.stop();
      if (options?.retry) {
        let directive;
        try {
          directive = options.retry(error, metadata);
        } catch (retryError) {
          console.warn("retry handler threw:", retryError);
        }
        if (directive) {
          if ("acknowledge" in directive && directive.acknowledge) {
            try {
              await this.directiveCallWithRetries(
                () => this.client.acknowledgeMessage({
                  messageId: message.messageId,
                  queueName: this.topicName,
                  consumerGroup: this.consumerGroupName,
                  receiptHandle: message.receiptHandle
                })
              );
            } catch (ackError) {
              console.warn("Failed to acknowledge message:", ackError);
            }
            await this.finalizePayload(message.payload);
            return;
          }
          if ("afterSeconds" in directive && typeof directive.afterSeconds === "number") {
            const handoff = directive.experimental_handoff === true;
            try {
              await this.directiveCallWithRetries(
                () => this.client.changeVisibility({
                  messageId: message.messageId,
                  queueName: this.topicName,
                  consumerGroup: this.consumerGroupName,
                  receiptHandle: message.receiptHandle,
                  visibilityTimeoutSeconds: directive.afterSeconds,
                  ...handoff && { experimental_handoff: true }
                })
              );
            } catch (changeError) {
              console.warn(
                handoff ? "Failed to hand off message:" : "Failed to reschedule message for retry:",
                changeError
              );
            }
            await this.finalizePayload(message.payload);
            return;
          }
        }
      }
      await this.finalizePayload(message.payload);
      throw error;
    }
  }
  /**
   * Process a pre-fetched message directly, without calling `receiveMessageById`.
   *
   * Used by the binary mode (v2beta) small body fast path, where the server
   * pushes the full message payload in the callback request. The message is
   * processed with the same lifecycle guarantees as `consume()`:
   * - Visibility timeout is extended periodically during processing
   * - Message is acknowledged on successful handler completion
   * - Payload is finalized on error if the transport supports it
   *
   * @param handler - Function to process the message payload and metadata
   * @param message - The complete message including payload and receipt handle
   * @param options - Optional configuration
   * @param options.visibilityDeadline - Absolute deadline when the server-assigned
   *   visibility timeout expires (from `ce-vqsvisibilitydeadline`). Used to
   *   schedule the first visibility extension before the lease expires.
   */
  async consumeMessage(handler, message, options) {
    await this.processMessage(message, handler, options);
  }
  async consume(handler, options) {
    const retry = options?.retry;
    const experimental_maxCoalescedReruns = options?.experimental_maxCoalescedReruns;
    if (options && "messageId" in options) {
      const response = await this.client.receiveMessageById({
        queueName: this.topicName,
        consumerGroup: this.consumerGroupName,
        messageId: options.messageId,
        visibilityTimeoutSeconds: this.visibilityTimeout
      });
      await this.processMessage(response.message, handler, {
        retry,
        experimental_maxCoalescedReruns
      });
      return 1;
    } else {
      const limit = options && "limit" in options ? options.limit : 1;
      let messagesProcessed = 0;
      for await (const message of this.client.receiveMessages({
        queueName: this.topicName,
        consumerGroup: this.consumerGroupName,
        visibilityTimeoutSeconds: this.visibilityTimeout,
        limit,
        cursorFallback: options && "cursorFallback" in options ? options.cursorFallback : void 0
      })) {
        messagesProcessed++;
        await this.processMessage(message, handler, {
          retry,
          experimental_maxCoalescedReruns
        });
      }
      return messagesProcessed;
    }
  }
  /**
   * Get the consumer group name
   */
  get name() {
    return this.consumerGroupName;
  }
  /**
   * Get the topic name this consumer group is subscribed to
   */
  get topic() {
    return this.topicName;
  }
};
var Topic = class {
  client;
  topicName;
  /**
   * @param client ApiClient instance to use for API calls
   * @param topicName Name of the topic to work with
   */
  constructor(client, topicName) {
    this.client = client;
    this.topicName = topicName;
  }
  /**
   * Publish a message to the topic
   * @param payload The data to publish
   * @param options Optional publish options
   * @returns `{ messageId }` — `messageId` is `null` when deferred
   * @throws {BadRequestError} When request parameters are invalid
   * @throws {UnauthorizedError} When authentication fails
   * @throws {ForbiddenError} When access is denied (environment mismatch)
   * @throws {InternalServerError} When server encounters an error
   */
  async publish(payload, options) {
    const result = await this.client.sendMessage({
      queueName: this.topicName,
      payload,
      idempotencyKey: options?.idempotencyKey,
      retentionSeconds: options?.retentionSeconds,
      delaySeconds: options?.delaySeconds,
      headers: options?.headers,
      telemetry: options?.telemetry
    });
    if (result.messageId && isDevMode() && !this.client.usesLocalBroker()) {
      invokeDevHandlers(
        this.topicName,
        result.messageId,
        this.client.getRegion(),
        options?.delaySeconds,
        options?.retentionSeconds
      );
    }
    return { messageId: result.messageId };
  }
  /**
   * Create a consumer group for this topic
   * @param consumerGroupName Name of the consumer group
   * @param options Optional configuration for the consumer group
   * @returns A ConsumerGroup instance
   */
  consumerGroup(consumerGroupName, options) {
    return new ConsumerGroup(
      this.client,
      this.topicName,
      consumerGroupName,
      options
    );
  }
  /**
   * Get the topic name
   */
  get name() {
    return this.topicName;
  }
};
function parseHandoffCount(value) {
  if (!value) return void 0;
  const count = Number(value);
  return Number.isInteger(count) && count > 0 ? count : void 0;
}
var CLOUD_EVENT_TYPE_V1BETA = "com.vercel.queue.v1beta";
var CLOUD_EVENT_TYPE_V2BETA = "com.vercel.queue.v2beta";
function matchesWildcardPattern(topicName, pattern) {
  const prefix2 = pattern.slice(0, -1);
  return topicName.startsWith(prefix2);
}
function isRecord(value) {
  return typeof value === "object" && value !== null;
}
function parseV1StructuredBody(body, contentType) {
  if (!contentType || !contentType.includes("application/cloudevents+json")) {
    throw new Error(
      "Invalid content type: expected 'application/cloudevents+json'"
    );
  }
  if (!isRecord(body) || !body.type || !body.source || !body.id || !isRecord(body.data)) {
    throw new Error("Invalid CloudEvent: missing required fields");
  }
  if (body.type !== CLOUD_EVENT_TYPE_V1BETA) {
    throw new Error(
      `Invalid CloudEvent type: expected '${CLOUD_EVENT_TYPE_V1BETA}', got '${String(body.type)}'`
    );
  }
  const { data } = body;
  const missingFields = [];
  if (!("queueName" in data)) missingFields.push("queueName");
  if (!("consumerGroup" in data)) missingFields.push("consumerGroup");
  if (!("messageId" in data)) missingFields.push("messageId");
  if (missingFields.length > 0) {
    throw new Error(
      `Missing required CloudEvent data fields: ${missingFields.join(", ")}`
    );
  }
  return {
    queueName: String(data.queueName),
    consumerGroup: String(data.consumerGroup),
    messageId: String(data.messageId)
  };
}
function getHeader(headers, name) {
  if (headers instanceof Headers) {
    return headers.get(name);
  }
  const value = headers[name];
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}
function parseBinaryHeaders(headers) {
  const ceType = getHeader(headers, "ce-type");
  if (ceType !== CLOUD_EVENT_TYPE_V2BETA) {
    throw new Error(
      `Invalid CloudEvent type: expected '${CLOUD_EVENT_TYPE_V2BETA}', got '${ceType}'`
    );
  }
  const queueName = getHeader(headers, "ce-vqsqueuename");
  const consumerGroup = getHeader(headers, "ce-vqsconsumergroup");
  const messageId = getHeader(headers, "ce-vqsmessageid");
  const missingFields = [];
  if (!queueName) missingFields.push("ce-vqsqueuename");
  if (!consumerGroup) missingFields.push("ce-vqsconsumergroup");
  if (!messageId) missingFields.push("ce-vqsmessageid");
  if (missingFields.length > 0) {
    throw new Error(
      `Missing required CloudEvent headers: ${missingFields.join(", ")}`
    );
  }
  const rawRegion = getHeader(headers, "ce-vqsregion") ?? void 0;
  if (rawRegion !== void 0 && !/^[a-z]{2,5}[0-9]{1,2}$/.test(rawRegion)) {
    throw new Error(
      `Invalid ce-vqsregion header: ${JSON.stringify(rawRegion)}. Region must match /^[a-z]{2,5}[0-9]{1,2}$/ (e.g. "iad1", "lhr1").`
    );
  }
  const region = rawRegion;
  const base = {
    queueName,
    consumerGroup,
    messageId,
    region
  };
  const receiptHandle = getHeader(headers, "ce-vqsreceipthandle");
  if (!receiptHandle) {
    return base;
  }
  const result = { ...base, receiptHandle };
  const deliveryCount = getHeader(headers, "ce-vqsdeliverycount");
  if (deliveryCount) {
    result.deliveryCount = parseInt(deliveryCount, 10);
  }
  const createdAt = getHeader(headers, "ce-vqscreatedat");
  if (createdAt) {
    result.createdAt = createdAt;
  }
  const expiresAt = getHeader(headers, "ce-vqsexpiresat");
  if (expiresAt) {
    result.expiresAt = expiresAt;
  }
  const contentType = getHeader(headers, "content-type");
  if (contentType) {
    result.contentType = contentType;
  }
  const visibilityDeadline = getHeader(headers, "ce-vqsvisibilitydeadline");
  if (visibilityDeadline) {
    result.visibilityDeadline = visibilityDeadline;
  }
  const handoffCount = parseHandoffCount(
    getHeader(headers, "ce-vqsexperimentalhandoffcount")
  );
  if (handoffCount !== void 0) {
    result.experimental_handoffCount = handoffCount;
  }
  return result;
}
function parseRawCallback(body, headers) {
  const ceType = getHeader(headers, "ce-type");
  if (ceType === CLOUD_EVENT_TYPE_V2BETA) {
    const result = parseBinaryHeaders(headers);
    if ("receiptHandle" in result) {
      result.parsedPayload = body;
    }
    return result;
  }
  return parseV1StructuredBody(body, getHeader(headers, "content-type"));
}
async function parseCallback(request) {
  const ceType = request.headers.get("ce-type");
  if (ceType === CLOUD_EVENT_TYPE_V2BETA) {
    const result = parseBinaryHeaders(request.headers);
    if ("receiptHandle" in result && request.body) {
      result.rawBody = request.body;
    }
    return result;
  }
  let body;
  try {
    body = await request.json();
  } catch {
    throw new Error("Failed to parse CloudEvent from request body");
  }
  const headers = {};
  request.headers.forEach((value, key) => {
    headers[key] = value;
  });
  return parseRawCallback(body, headers);
}
async function handleCallback(handler, request, options) {
  const { queueName, consumerGroup, messageId } = request;
  if (!options?.client) {
    throw new Error("HandleCallbackOptions.client is required");
  }
  let api = getApiClient(options.client);
  if (request.region) {
    api = api.withRegion(request.region);
  }
  const topic = new Topic(api, queueName);
  const cg = topic.consumerGroup(
    consumerGroup,
    options?.visibilityTimeoutSeconds !== void 0 ? { visibilityTimeoutSeconds: options.visibilityTimeoutSeconds } : void 0
  );
  if ("receiptHandle" in request) {
    const transport = api.getTransport();
    let payload;
    if (request.rawBody) {
      payload = await transport.deserialize(request.rawBody);
    } else if (request.parsedPayload !== void 0) {
      payload = request.parsedPayload;
    } else {
      throw new Error(
        "Binary mode callback with receipt handle is missing payload"
      );
    }
    const message = {
      messageId,
      payload,
      deliveryCount: request.deliveryCount ?? 1,
      createdAt: request.createdAt ? new Date(request.createdAt) : /* @__PURE__ */ new Date(),
      expiresAt: request.expiresAt ? new Date(request.expiresAt) : void 0,
      contentType: request.contentType ?? transport.contentType,
      receiptHandle: request.receiptHandle,
      ...request.experimental_handoffCount !== void 0 && {
        experimental_handoffCount: request.experimental_handoffCount
      }
    };
    const visibilityDeadline = request.visibilityDeadline ? new Date(request.visibilityDeadline) : void 0;
    await cg.consumeMessage(handler, message, {
      visibilityDeadline,
      retry: options?.retry,
      experimental_maxCoalescedReruns: options?.experimental_maxCoalescedReruns
    });
  } else {
    await cg.consume(handler, {
      messageId,
      retry: options?.retry,
      experimental_maxCoalescedReruns: options?.experimental_maxCoalescedReruns
    });
  }
}
var PREFIX = import_picocolors.default.cyan("[queue]");
var OK = import_picocolors.default.green("\u2713");
var FAIL = import_picocolors.default.red("\u2717");
var RETRY = import_picocolors.default.yellow("\u21BB");
function isDevMode() {
  return process.env.NODE_ENV === "development" && process.env.VERCEL_DEPLOYMENT_ID === void 0;
}
var ROUTE_MAPPINGS_KEY = /* @__PURE__ */ Symbol.for("@vercel/queue.devRouteMappings");
function filePathToConsumerGroup(filePath) {
  let result = "";
  for (const char of filePath) {
    if (char === "_") {
      result += "__";
    } else if (char === "/") {
      result += "_S";
    } else if (char === ".") {
      result += "_D";
    } else if (/[A-Za-z0-9-]/.test(char)) {
      result += char;
    } else {
      result += "_" + char.charCodeAt(0).toString(16).toUpperCase().padStart(2, "0");
    }
  }
  return result;
}
function getDevRouteMappings() {
  const g = globalThis;
  if (ROUTE_MAPPINGS_KEY in g) {
    return g[ROUTE_MAPPINGS_KEY] ?? null;
  }
  try {
    const vercelJsonPath = path2.join(process.cwd(), "vercel.json");
    if (!fs.existsSync(vercelJsonPath)) {
      g[ROUTE_MAPPINGS_KEY] = null;
      return null;
    }
    const vercelJson = JSON.parse(fs.readFileSync(vercelJsonPath, "utf-8"));
    if (!vercelJson.functions) {
      g[ROUTE_MAPPINGS_KEY] = null;
      return null;
    }
    const mappings = [];
    for (const [filePath, config] of Object.entries(vercelJson.functions)) {
      if (!config.experimentalTriggers) continue;
      for (const trigger of config.experimentalTriggers) {
        if (!trigger.type?.startsWith("queue/") || !trigger.topic) continue;
        if (trigger.type !== "queue/v2beta") {
          console.warn(
            `${PREFIX} Unsupported trigger type "${trigger.type}" for topic "${trigger.topic}" in ${filePath}. Use "queue/v2beta" instead.`
          );
          continue;
        }
        mappings.push({
          filePath,
          topic: trigger.topic,
          consumer: filePathToConsumerGroup(filePath),
          retryAfterSeconds: trigger.retryAfterSeconds
        });
      }
    }
    g[ROUTE_MAPPINGS_KEY] = mappings.length > 0 ? mappings : null;
    return g[ROUTE_MAPPINGS_KEY];
  } catch (error) {
    console.warn(`${PREFIX} Failed to read vercel.json:`, error);
    g[ROUTE_MAPPINGS_KEY] = null;
    return null;
  }
}
function findMatchingRoutes(topicName) {
  const mappings = getDevRouteMappings();
  if (!mappings) return [];
  return mappings.filter((mapping) => {
    if (mapping.topic.includes("*")) {
      return matchesWildcardPattern(topicName, mapping.topic);
    }
    return mapping.topic === topicName;
  });
}
function findRetryAfterSeconds(topicName, consumerGroup) {
  const routes = findMatchingRoutes(topicName);
  const route = routes.find((r) => r.consumer === consumerGroup);
  return route?.retryAfterSeconds;
}
function stripSrcPrefix(filePath) {
  if (/^src\/(app|pages|server)\//.test(filePath)) {
    return filePath.slice(4);
  }
  return null;
}
function matchesFunctionsPattern(sourceFile, pattern) {
  return sourceFile === pattern || minimatch(sourceFile, pattern);
}
function findMappingsForFile(absolutePath) {
  const mappings = getDevRouteMappings();
  if (!mappings) return [];
  const cwd = process.cwd();
  let relative2;
  try {
    relative2 = path2.relative(cwd, absolutePath);
  } catch {
    return [];
  }
  const normalized = relative2.replace(/\\/g, "/");
  const stripped = stripSrcPrefix(normalized);
  return mappings.filter(
    (m) => matchesFunctionsPattern(normalized, m.filePath) || stripped !== null && matchesFunctionsPattern(stripped, m.filePath)
  );
}
function parseFrameFilePath(line) {
  let match2 = line.match(/\((.+?):\d+:\d+\)/);
  if (!match2) match2 = line.match(/at\s+(.+?):\d+:\d+/);
  if (!match2) return null;
  let filePath = match2[1].trim();
  if (filePath === "native" || filePath.startsWith("node:") || filePath.startsWith("internal")) {
    return null;
  }
  if (filePath.startsWith("file://")) {
    try {
      filePath = new URL(filePath).pathname;
    } catch {
      return null;
    }
  }
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(filePath)) {
    return null;
  }
  if (filePath.startsWith("./")) {
    filePath = filePath.slice(2);
  }
  return filePath;
}
var _sdkPackageDir;
function getSdkPackageDir() {
  if (_sdkPackageDir) return _sdkPackageDir;
  try {
    const thisDir = typeof __dirname !== "undefined" ? __dirname : path2.dirname(new URL(import.meta.url).pathname);
    _sdkPackageDir = path2.resolve(thisDir, "..");
  } catch {
    _sdkPackageDir = "";
  }
  return _sdkPackageDir;
}
function extractCallerFilePath() {
  const stack = new Error().stack;
  if (!stack) return null;
  const lines = stack.split("\n").slice(1);
  const pkgDir = getSdkPackageDir();
  for (const line of lines) {
    const fp = parseFrameFilePath(line);
    if (!fp) continue;
    const absolute = path2.isAbsolute(fp) ? fp : path2.resolve(process.cwd(), fp);
    let realFp;
    try {
      realFp = fs.realpathSync(absolute);
    } catch {
      realFp = absolute;
    }
    if (pkgDir && realFp.startsWith(pkgDir)) continue;
    return realFp;
  }
  return null;
}
var HANDLER_REGISTRY_KEY = /* @__PURE__ */ Symbol.for("@vercel/queue.devHandlerRegistry");
function getHandlerRegistry() {
  const g = globalThis;
  if (!g[HANDLER_REGISTRY_KEY]) {
    g[HANDLER_REGISTRY_KEY] = /* @__PURE__ */ new Map();
  }
  return g[HANDLER_REGISTRY_KEY];
}
function registerHandlerForFile(filePath, handler, client, options) {
  const absolutePath = path2.isAbsolute(filePath) ? filePath : path2.resolve(process.cwd(), filePath);
  const fileMappings = findMappingsForFile(absolutePath);
  if (fileMappings.length === 0) return false;
  const registry = getHandlerRegistry();
  for (const mapping of fileMappings) {
    const key = mapping.topic;
    const existing = registry.get(key) ?? [];
    const nextEntry = {
      consumerGroup: mapping.consumer,
      handler,
      client,
      options
    };
    const existingIndex = existing.findIndex(
      (e) => e.consumerGroup === mapping.consumer
    );
    if (existingIndex >= 0) {
      existing[existingIndex] = nextEntry;
    } else {
      existing.push(nextEntry);
    }
    registry.set(key, existing);
  }
  return true;
}
function registerDevHandler(handler, client, options, _testCallerPath) {
  if (getApiClient(client).usesLocalBroker?.()) return;
  const callerPath = _testCallerPath ?? extractCallerFilePath();
  if (!callerPath) {
    console.warn(
      `${PREFIX} Could not determine caller file path for handler registration.`
    );
    return;
  }
  const registered = registerHandlerForFile(
    callerPath,
    handler,
    client,
    options
  );
  if (!registered) {
    const allMappings = getDevRouteMappings();
    if (allMappings && allMappings.length > 0) {
      return;
    }
    const cwd = process.cwd();
    let relative2;
    try {
      relative2 = path2.relative(cwd, callerPath).replace(/\\/g, "/");
    } catch {
      relative2 = callerPath;
    }
    console.warn(
      `${PREFIX} handleCallback() in ${relative2} has no matching experimentalTriggers in vercel.json. This handler won't receive messages.

Add a trigger to vercel.json:
  "${relative2}": {
    "experimentalTriggers": [{ "type": "queue/v2beta", "topic": "your-topic" }]
  }`
    );
  }
}
function lookupHandlers(topicName) {
  const registry = getHandlerRegistry();
  const result = [];
  for (const [pattern, handlers] of registry) {
    const matches = pattern.includes("*") ? matchesWildcardPattern(topicName, pattern) : pattern === topicName;
    if (matches) {
      result.push(...handlers);
    }
  }
  return result;
}
var DEV_RETRY_INITIAL_DELAY_MS = 50;
var DEV_RETRY_MAX_WAIT_MS = 5e3;
var DEV_RETRY_BACKOFF = 2;
var PORT_CHECK_TIMEOUT_MS = 250;
var PRIME_PORT_ENV_KEYS = [
  "PORT",
  "NEXT_PORT",
  "NEXTJS_PORT",
  "NUXT_PORT",
  "NITRO_PORT",
  "SVELTEKIT_PORT",
  "VITE_PORT",
  "DEV_PORT",
  "npm_config_port"
];
var PRIME_URL_ENV_KEYS = [
  "__NEXT_PRIVATE_ORIGIN",
  "NUXT_PUBLIC_SITE_URL",
  "URL"
];
function formatErrorReason(error) {
  if (error instanceof Error) {
    return error.message;
  }
  return String(error);
}
function isMessageNotFoundError(error) {
  if (error instanceof MessageNotFoundError) {
    return true;
  }
  if (error instanceof Error && error.name === "MessageNotFoundError") {
    return true;
  }
  return false;
}
function parsePort(value) {
  if (!value) return null;
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed) || parsed < 1 || parsed > 65535) return null;
  return parsed;
}
function parsePortFromUrl(value) {
  if (!value) return null;
  try {
    const parsed = new URL(value).port;
    return parsePort(parsed);
  } catch {
    return null;
  }
}
function collectPrimePorts() {
  const result = [];
  const seen = /* @__PURE__ */ new Set();
  const add = (port) => {
    if (port && !seen.has(port)) {
      seen.add(port);
      result.push(port);
    }
  };
  for (const key of PRIME_PORT_ENV_KEYS) {
    add(parsePort(process.env[key]));
  }
  for (const key of PRIME_URL_ENV_KEYS) {
    add(parsePortFromUrl(process.env[key]));
  }
  return result;
}
function isPortListening(port) {
  return new Promise((resolve2) => {
    const socket = net.connect({ host: "localhost", port });
    let settled = false;
    const finish = (listening) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve2(listening);
    };
    socket.once("connect", () => finish(true));
    socket.once("error", () => finish(false));
    socket.setTimeout(PORT_CHECK_TIMEOUT_MS, () => finish(false));
  });
}
async function invokeWithRetry(handler, request, options) {
  let elapsed = 0;
  let delay = DEV_RETRY_INITIAL_DELAY_MS;
  while (true) {
    try {
      await handleCallback(handler, request, options);
      return;
    } catch (error) {
      if (isMessageNotFoundError(error) && elapsed < DEV_RETRY_MAX_WAIT_MS) {
        await new Promise((r) => setTimeout(r, delay));
        elapsed += delay;
        delay = Math.min(
          delay * DEV_RETRY_BACKOFF,
          DEV_RETRY_MAX_WAIT_MS - elapsed
        );
        continue;
      }
      throw error;
    }
  }
}
function filePathToUrlPath(filePath) {
  let urlPath = filePath.replace(/^src\/app\//, "/").replace(/^src\/pages\//, "/").replace(/^src\/server\//, "/").replace(/^src\/routes\//, "/").replace(/^app\//, "/").replace(/^pages\//, "/").replace(/^server\//, "/").replace(/\/route\.(ts|mts|js|mjs|tsx|jsx)$/, "").replace(/\/\+server\.(ts|mts|js|mjs|tsx|jsx)$/, "").replace(/\.(ts|mts|js|mjs|tsx|jsx)$/, "");
  if (!urlPath.startsWith("/")) {
    urlPath = "/" + urlPath;
  }
  return urlPath;
}
function importAtRuntime(absolutePath) {
  return import(
    /* webpackIgnore: true */
    /* turbopackIgnore: true */
    /* @vite-ignore */
    absolutePath
  );
}
async function ensureHandlersLoaded(topicName, options = {}) {
  const diagnostics = {
    triedPorts: collectPrimePorts(),
    listeningPorts: [],
    unavailablePorts: [],
    importFailures: [],
    primeFailures: []
  };
  const matchingRoutes = findMatchingRoutes(topicName);
  if (matchingRoutes.length === 0) return diagnostics;
  const shouldRefreshRegistered = options.refreshRegistered === true;
  for (const port of diagnostics.triedPorts) {
    if (await isPortListening(port)) {
      diagnostics.listeningPorts.push(port);
    } else {
      diagnostics.unavailablePorts.push(port);
    }
  }
  for (const route of matchingRoutes) {
    const alreadyRegistered = isHandlerRegistered(topicName, route.consumer);
    if (alreadyRegistered && !shouldRefreshRegistered) {
      continue;
    }
    if (!alreadyRegistered) {
      const absolutePath = path2.resolve(process.cwd(), route.filePath);
      try {
        await importAtRuntime(absolutePath);
      } catch (error) {
        diagnostics.importFailures.push({
          filePath: route.filePath,
          reason: formatErrorReason(error)
        });
      }
      if (isHandlerRegistered(topicName, route.consumer)) continue;
    }
    for (const port of diagnostics.listeningPorts) {
      const url = `http://localhost:${port}${filePathToUrlPath(route.filePath)}`;
      try {
        const response = await fetch(url, {
          method: "POST",
          headers: {
            "x-vercel-queue-prime": "1",
            "x-vercel-queue-prime-file": route.filePath
          }
        });
        try {
          await response.text();
        } catch {
        }
        if (isHandlerRegistered(topicName, route.consumer)) {
          break;
        }
        diagnostics.primeFailures.push({
          filePath: route.filePath,
          url,
          reason: `HTTP ${response.status}${response.statusText ? ` ${response.statusText}` : ""}`.trim()
        });
      } catch (error) {
        diagnostics.primeFailures.push({
          filePath: route.filePath,
          url,
          reason: formatErrorReason(error)
        });
      }
    }
  }
  return diagnostics;
}
function buildNoHandlerWarning(topicName, routes, diagnostics) {
  const files = routes.map((r) => r.filePath);
  const suggestedPort = diagnostics.listeningPorts[0] ?? diagnostics.triedPorts[0];
  const suggestedUrls = suggestedPort ? routes.map(
    (r) => `http://localhost:${suggestedPort}${filePathToUrlPath(r.filePath)}`
  ) : [];
  let portSummary;
  if (diagnostics.triedPorts.length === 0) {
    portSummary = "No local dev port detected from env. Set PORT (or NEXT_PORT/NUXT_PORT/VITE_PORT).";
  } else if (diagnostics.listeningPorts.length === 0) {
    portSummary = `Detected env ports: [${diagnostics.triedPorts.join(", ")}], but none are listening.`;
  } else {
    const unavailable = diagnostics.unavailablePorts.length > 0 ? ` Not listening: [${diagnostics.unavailablePorts.join(", ")}].` : "";
    portSummary = `Detected env ports: [${diagnostics.triedPorts.join(", ")}]. Listening: [${diagnostics.listeningPorts.join(", ")}].` + unavailable;
  }
  const importSummary = diagnostics.importFailures.length > 0 ? `
Import failures: ` + diagnostics.importFailures.slice(0, 2).map((f) => `${f.filePath} (${f.reason})`).join("; ") : "";
  const primeSummary = diagnostics.primeFailures.length > 0 ? `
Prime failures: ` + diagnostics.primeFailures.slice(0, 3).map((f) => `${f.url} (${f.reason})`).join("; ") : "";
  return `${PREFIX} No registered handler for topic "${topicName}". vercel.json maps this topic to [${files.join(", ")}] but auto-loading failed.
${portSummary}${importSummary}${primeSummary}
Ensure your dev server is running, set PORT if needed, and confirm mapped route files call handleCallback()/handleNodeCallback() at module scope.
` + (suggestedUrls.length > 0 ? `Try opening: ${suggestedUrls.join(" or ")}` : "Set PORT (or NEXT_PORT/NUXT_PORT/VITE_PORT) and try sending again.");
}
function isHandlerRegistered(topicName, consumerGroup) {
  return lookupHandlers(topicName).some(
    (h) => h.consumerGroup === consumerGroup
  );
}
var DEV_REDELIVERY_MAX_DELAY_S = 10;
var DEV_REDELIVERY_DEFAULT_DELAY_S = 2;
var DEV_REDELIVERY_MAX_ATTEMPTS = 10;
var DEFAULT_RETENTION_S = 86400;
function scheduleDevRedelivery(ctx, delayS) {
  const cappedDelay = Math.min(Math.max(delayS, 0), DEV_REDELIVERY_MAX_DELAY_S);
  console.log(
    `${PREFIX} ${RETRY} Scheduling re-delivery in ${cappedDelay}s: topic="${ctx.topicName}" consumer="${ctx.consumerGroup}" messageId="${ctx.messageId}"`
  );
  setTimeout(async () => {
    const nextDeliveryCount = ctx.deliveryCount + 1;
    const expiresAt = new Date(
      ctx.createdAt.getTime() + ctx.retentionSeconds * 1e3
    );
    if (Date.now() >= expiresAt.getTime()) {
      console.log(
        `${PREFIX} Message expired, stopping retries: topic="${ctx.topicName}" messageId="${ctx.messageId}"`
      );
      return;
    }
    if (nextDeliveryCount > DEV_REDELIVERY_MAX_ATTEMPTS) {
      console.log(
        `${PREFIX} Max re-deliveries (${DEV_REDELIVERY_MAX_ATTEMPTS}) reached: topic="${ctx.topicName}" messageId="${ctx.messageId}"`
      );
      return;
    }
    const metadata = {
      messageId: ctx.messageId,
      deliveryCount: nextDeliveryCount,
      createdAt: ctx.createdAt,
      expiresAt,
      topicName: ctx.topicName,
      consumerGroup: ctx.consumerGroup,
      region: ctx.region
    };
    console.log(
      `${PREFIX} Re-delivering: topic="${ctx.topicName}" consumer="${ctx.consumerGroup}" messageId="${ctx.messageId}" deliveryCount=${nextDeliveryCount}`
    );
    let succeeded = true;
    let nextRetryAfterS = null;
    let nextAcknowledged = false;
    try {
      await ctx.handler(ctx.payload, metadata);
    } catch (error) {
      succeeded = false;
      if (ctx.retry) {
        let directive;
        try {
          directive = ctx.retry(error, metadata);
        } catch (retryErr) {
          console.warn(`${PREFIX} retry handler threw:`, retryErr);
        }
        if (directive && "afterSeconds" in directive) {
          nextRetryAfterS = directive.afterSeconds;
        } else if (directive && "acknowledge" in directive) {
          nextAcknowledged = true;
        }
      }
      if (!nextAcknowledged) {
        console.error(
          `${PREFIX} ${FAIL} Handler error on re-delivery: topic="${ctx.topicName}" messageId="${ctx.messageId}"`,
          error
        );
      }
    }
    if (succeeded) {
      console.log(
        `${PREFIX} ${OK} Message processed on re-delivery: topic="${ctx.topicName}" consumer="${ctx.consumerGroup}" messageId="${ctx.messageId}"`
      );
    } else if (nextAcknowledged) {
      console.log(
        `${PREFIX} ${OK} Message acknowledged (will not retry): topic="${ctx.topicName}" consumer="${ctx.consumerGroup}" messageId="${ctx.messageId}"`
      );
    } else {
      const nextDelay = nextRetryAfterS ?? ctx.defaultRetryDelayS;
      scheduleDevRedelivery(
        { ...ctx, deliveryCount: nextDeliveryCount },
        nextDelay
      );
    }
  }, cappedDelay * 1e3);
}
function invokeDevHandlers(topicName, messageId, region, delaySeconds, retentionSeconds) {
  if (delaySeconds && delaySeconds > 0) {
    console.log(
      `${PREFIX} Message sent with delay: topic="${topicName}" messageId="${messageId}" delay=${delaySeconds}s`
    );
    setTimeout(() => {
      invokeDevHandlers(
        topicName,
        messageId,
        region,
        void 0,
        retentionSeconds
      );
    }, delaySeconds * 1e3);
    return;
  }
  console.log(
    `${PREFIX} Message sent: topic="${topicName}" messageId="${messageId}"`
  );
  (async () => {
    let handlers = lookupHandlers(topicName);
    let diagnostics = null;
    if (handlers.length > 0) {
      await ensureHandlersLoaded(topicName, { refreshRegistered: true });
      handlers = lookupHandlers(topicName);
    } else {
      diagnostics = await ensureHandlersLoaded(topicName);
      handlers = lookupHandlers(topicName);
    }
    if (handlers.length === 0) {
      const matchingRoutes = findMatchingRoutes(topicName);
      if (matchingRoutes.length > 0) {
        const safeDiagnostics = diagnostics ?? {
          triedPorts: collectPrimePorts(),
          listeningPorts: [],
          unavailablePorts: [],
          importFailures: [],
          primeFailures: []
        };
        console.warn(
          buildNoHandlerWarning(topicName, matchingRoutes, safeDiagnostics)
        );
      } else {
        console.warn(
          `${PREFIX} No registered handler for topic "${topicName}".
Ensure vercel.json has a matching experimentalTriggers entry and the route file calls handleCallback().`
        );
      }
      return;
    }
    const consumerGroups = handlers.map((h) => h.consumerGroup);
    console.log(
      `${PREFIX} Invoking handlers for topic="${topicName}" messageId="${messageId}" \u2192 consumers: [${consumerGroups.join(", ")}]`
    );
    const effectiveRetention = retentionSeconds ?? DEFAULT_RETENTION_S;
    for (const entry of handlers) {
      let capturedPayload;
      let capturedCreatedAt = /* @__PURE__ */ new Date();
      let capturedDeliveryCount = 1;
      let handlerSucceeded = true;
      let retryAfterS = null;
      let retryAcknowledged = false;
      const wrappedHandler = async (message, metadata) => {
        capturedPayload = message;
        capturedCreatedAt = metadata.createdAt;
        capturedDeliveryCount = metadata.deliveryCount;
        try {
          await entry.handler(message, metadata);
        } catch (error) {
          handlerSucceeded = false;
          throw error;
        }
      };
      const wrappedRetry = entry.options?.retry ? (error, metadata) => {
        const directive = entry.options.retry(error, metadata);
        if (directive && "afterSeconds" in directive) {
          retryAfterS = directive.afterSeconds;
        } else if (directive && "acknowledge" in directive) {
          retryAcknowledged = true;
        }
        return directive;
      } : void 0;
      const request = {
        queueName: topicName,
        consumerGroup: entry.consumerGroup,
        messageId,
        region
      };
      const callbackOptions = {
        client: entry.client,
        visibilityTimeoutSeconds: entry.options?.visibilityTimeoutSeconds,
        retry: wrappedRetry,
        experimental_maxCoalescedReruns: entry.options?.experimental_maxCoalescedReruns
      };
      const consumerDefaultDelay = Math.min(
        findRetryAfterSeconds(topicName, entry.consumerGroup) ?? DEV_REDELIVERY_DEFAULT_DELAY_S,
        DEV_REDELIVERY_MAX_DELAY_S
      );
      const buildRedeliveryCtx = () => ({
        handler: entry.handler,
        retry: entry.options?.retry,
        payload: capturedPayload,
        topicName,
        consumerGroup: entry.consumerGroup,
        messageId,
        region,
        createdAt: capturedCreatedAt,
        retentionSeconds: effectiveRetention,
        deliveryCount: capturedDeliveryCount,
        defaultRetryDelayS: consumerDefaultDelay
      });
      try {
        await invokeWithRetry(wrappedHandler, request, callbackOptions);
        if (handlerSucceeded) {
          console.log(
            `${PREFIX} ${OK} Message processed: topic="${topicName}" consumer="${entry.consumerGroup}" messageId="${messageId}"`
          );
        } else if (retryAcknowledged) {
          console.log(
            `${PREFIX} ${OK} Message acknowledged (will not retry): topic="${topicName}" consumer="${entry.consumerGroup}" messageId="${messageId}"`
          );
        } else if (retryAfterS !== null) {
          const devDelay = Math.min(retryAfterS, DEV_REDELIVERY_MAX_DELAY_S);
          scheduleDevRedelivery(buildRedeliveryCtx(), devDelay);
        }
      } catch (error) {
        console.error(
          `${PREFIX} ${FAIL} Handler failed: topic="${topicName}" consumer="${entry.consumerGroup}" messageId="${messageId}"`,
          error
        );
        if (!handlerSucceeded) {
          scheduleDevRedelivery(buildRedeliveryCtx(), consumerDefaultDelay);
        }
      }
    }
  })();
}
function clearDevState() {
  const g = globalThis;
  delete g[ROUTE_MAPPINGS_KEY];
  delete g[HANDLER_REGISTRY_KEY];
}
if (process.env.NODE_ENV === "test" || process.env.VITEST) {
  globalThis.__clearDevState = clearDevState;
  globalThis.__filePathToConsumerGroup = filePathToConsumerGroup;
  globalThis.__filePathToUrlPath = filePathToUrlPath;
  globalThis.__matchesFunctionsPattern = matchesFunctionsPattern;
  globalThis.__stripSrcPrefix = stripSrcPrefix;
}
var encoder = new TextEncoder();
function createMultipartBody(parts) {
  const boundary = `vqs-${randomUUID()}`;
  let bodyReader = null;
  let nextPartIndex = 0;
  let cleanup;
  let controller;
  function cancelBodies(reason) {
    cleanup ??= Promise.resolve().then(async () => {
      await Promise.allSettled([
        bodyReader?.cancel(reason),
        ...parts.slice(nextPartIndex).map(async (part) => {
          const body = part.body();
          if (!Buffer.isBuffer(body)) {
            await body.cancel(reason);
          }
        })
      ]);
      await encoded.return(void 0);
    });
    return cleanup;
  }
  async function* encode3() {
    for (const [index, part] of parts.entries()) {
      const headers = Array.from(part.headers).map(([name, value]) => `${name}: ${value}\r
`).join("");
      yield encoder.encode(`--${boundary}\r
${headers}\r
`);
      nextPartIndex = index + 1;
      const body = part.body();
      if (Buffer.isBuffer(body)) {
        yield body;
      } else {
        bodyReader = body.getReader();
        try {
          while (true) {
            const { done, value } = await bodyReader.read();
            if (done) break;
            yield value;
          }
        } finally {
          bodyReader.releaseLock();
          bodyReader = null;
        }
      }
      yield encoder.encode("\r\n");
    }
    yield encoder.encode(`--${boundary}--\r
`);
  }
  const encoded = encode3();
  const cancel = async (reason) => {
    controller.error(reason);
    await cancelBodies(reason);
  };
  return {
    contentType: `multipart/mixed; boundary=${boundary}`,
    body: new ReadableStream({
      start(value) {
        controller = value;
      },
      async pull(controller2) {
        try {
          const { done, value } = await encoded.next();
          if (done) {
            controller2.close();
          } else {
            controller2.enqueue(value);
          }
        } catch (error) {
          await cancelBodies(error);
          controller2.error(error);
        }
      },
      cancel: cancelBodies
    }),
    cancel
  };
}
function resolveTelemetryConfig(client, send2) {
  const metadata = { ...client?.metadata, ...send2?.metadata };
  return {
    isEnabled: send2?.isEnabled ?? client?.isEnabled ?? true,
    // The public `tracer` option is typed with a vendored structural `Tracer`
    // (so the peer stays out of the published .d.ts). A real tracer is passed
    // at runtime; treat it as the full `@opentelemetry/api` `Tracer` here.
    tracer: client?.tracer,
    metadata: Object.keys(metadata).length > 0 ? metadata : void 0
  };
}
var otelApiPromise;
function getOtelApi() {
  if (!otelApiPromise) {
    otelApiPromise = import("./dist-MD27IV33.mjs").then(
      (mod) => mod,
      () => null
    );
  }
  return otelApiPromise;
}
function isTracePropagationDisabled() {
  const value = process.env.VERCEL_QUEUE_TRACE_PROPAGATION?.toLowerCase();
  return value === "off" || value === "0" || value === "false";
}
var INJECTED_CONTEXT_HEADERS = [
  "traceparent",
  "tracestate",
  "baggage"
];
async function injectTraceContext(headers, telemetry) {
  if (isTracePropagationDisabled()) return;
  if (telemetry && !telemetry.isEnabled) return;
  const otel = await getOtelApi();
  if (!otel) return;
  try {
    const carrier = {};
    otel.propagation.inject(otel.context.active(), carrier);
    for (const name of INJECTED_CONTEXT_HEADERS) {
      const value = carrier[name];
      if (value !== void 0) {
        headers.set(name, value);
      }
    }
  } catch {
  }
}
function setSpanErrorSafely(otel, span, error) {
  try {
    span.setStatus({
      code: otel.SpanStatusCode.ERROR,
      message: error instanceof Error ? error.message : String(error)
    });
  } catch {
  }
}
function endSpanSafely(span) {
  try {
    span.end();
  } catch {
  }
}
async function withSendSpan(queueName, fn, telemetry) {
  if (isTracePropagationDisabled()) return fn(null);
  if (telemetry && !telemetry.isEnabled) return fn(null);
  const otel = await getOtelApi();
  if (!otel) return fn(null);
  let started = null;
  try {
    const tracer = telemetry?.tracer ?? otel.trace.getTracer("@vercel/queue");
    const attributes = {
      "messaging.system": "vercel-queue",
      "messaging.destination.name": queueName
    };
    if (telemetry?.metadata) {
      for (const [key, value] of Object.entries(telemetry.metadata)) {
        attributes[`vqs.metadata.${key}`] = value;
      }
    }
    const span2 = tracer.startSpan("vqs.send", {
      kind: otel.SpanKind.PRODUCER,
      attributes
    });
    started = { span: span2, ctx: otel.trace.setSpan(otel.context.active(), span2) };
  } catch {
  }
  if (!started) return fn(null);
  const { span, ctx } = started;
  try {
    return await otel.context.with(
      ctx,
      () => fn({
        setMessageId(messageId) {
          try {
            span.setAttribute("messaging.message.id", messageId);
          } catch {
          }
        },
        setAttribute(key, value) {
          try {
            span.setAttribute(key, value);
          } catch {
          }
        }
      })
    );
  } catch (error) {
    setSpanErrorSafely(otel, span, error);
    throw error;
  } finally {
    endSpanSafely(span);
  }
}
var CONSUMER_TRACEPARENT_HEADER = "x-vercel-queue-traceparent";
var CONSUMER_TRACESTATE_HEADER = "x-vercel-queue-tracestate";
var CONSUMER_BAGGAGE_HEADER = "x-vercel-queue-baggage";
function toProducerLinkHeaders(request) {
  const headers = new Headers();
  for (const [standard, custom] of [
    ["traceparent", CONSUMER_TRACEPARENT_HEADER],
    ["tracestate", CONSUMER_TRACESTATE_HEADER],
    ["baggage", CONSUMER_BAGGAGE_HEADER]
  ]) {
    const value = request.get(standard);
    if (value !== null) {
      headers.set(custom, value);
    }
  }
  return headers;
}
async function withConsumerSpan(headers, fn, telemetry, extraAttributes) {
  if (isTracePropagationDisabled()) return fn();
  if (telemetry && !telemetry.isEnabled) return fn();
  const otel = await getOtelApi();
  if (!otel) return fn();
  let started = null;
  try {
    const carrier = headersToCarrier(headers);
    const links = extractProducerLink(otel, carrier);
    const tracer = telemetry?.tracer ?? otel.trace.getTracer("@vercel/queue");
    const attributes = {
      "messaging.system": "vercel-queue",
      "messaging.operation": "process",
      ...extraAttributes
    };
    if (telemetry?.metadata) {
      for (const [key, value] of Object.entries(telemetry.metadata)) {
        attributes[`vqs.metadata.${key}`] = value;
      }
    }
    const span2 = tracer.startSpan("vqs.process", {
      kind: otel.SpanKind.CONSUMER,
      attributes,
      links
    });
    started = { span: span2, ctx: otel.trace.setSpan(otel.context.active(), span2) };
  } catch {
  }
  if (!started) return fn();
  const { span, ctx } = started;
  try {
    return await otel.context.with(ctx, fn);
  } catch (error) {
    setSpanErrorSafely(otel, span, error);
    throw error;
  } finally {
    endSpanSafely(span);
  }
}
function extractProducerLink(otel, carrier) {
  const traceparent = carrier[CONSUMER_TRACEPARENT_HEADER];
  if (!traceparent) return [];
  const standardCarrier = { traceparent };
  const tracestate = carrier[CONSUMER_TRACESTATE_HEADER];
  if (tracestate) standardCarrier.tracestate = tracestate;
  const baggage = carrier[CONSUMER_BAGGAGE_HEADER];
  if (baggage) standardCarrier.baggage = baggage;
  const producerCtx = otel.propagation.extract(
    otel.ROOT_CONTEXT,
    standardCarrier
  );
  const producerSpanContext = otel.trace.getSpanContext(producerCtx);
  if (!producerSpanContext || !otel.trace.isSpanContextValid(producerSpanContext)) {
    return [];
  }
  return [{ context: producerSpanContext }];
}
function headersToCarrier(headers) {
  const carrier = {};
  if (headers instanceof Headers) {
    headers.forEach((value, key) => {
      carrier[key.toLowerCase()] = value;
    });
    return carrier;
  }
  for (const [key, value] of Object.entries(headers)) {
    const single = Array.isArray(value) ? value[0] : value;
    if (single !== void 0) {
      carrier[key.toLowerCase()] = single;
    }
  }
  return carrier;
}
function isDebugEnabled() {
  return process.env.VERCEL_QUEUE_DEBUG === "1" || process.env.VERCEL_QUEUE_DEBUG === "true";
}
async function consumeStream(stream) {
  const reader = stream.getReader();
  try {
    while (true) {
      const { done } = await reader.read();
      if (done) break;
    }
  } finally {
    reader.releaseLock();
  }
}
function parseRetryAfterSeconds(value) {
  if (!value) return void 0;
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return seconds;
  }
  const dateMs = Date.parse(value);
  if (!Number.isNaN(dateMs)) {
    return Math.max(0, (dateMs - Date.now()) / 1e3);
  }
  return void 0;
}
async function readHttpErrorResponse(response) {
  const text = await response.text();
  if (!response.headers.get("Content-Type")?.toLowerCase().includes("json")) {
    return {
      response,
      message: text,
      text
    };
  }
  try {
    const body = JSON.parse(text);
    if (typeof body !== "object" || body === null) {
      return { response, message: text, text };
    }
    const error = "error" in body ? body.error : void 0;
    let message = text;
    if (typeof error === "string") {
      message = error;
    } else if (typeof error === "object" && error !== null && "message" in error && typeof error.message === "string") {
      message = error.message;
    }
    return {
      response,
      message,
      text,
      originalMessageId: "originalMessageId" in body && typeof body.originalMessageId === "string" ? body.originalMessageId : void 0
    };
  } catch {
    return { response, message: text, text };
  }
}
function throwCommonHttpError(error, operation, badRequestDefault = "Invalid parameters") {
  const { status, statusText } = error.response;
  const message = error.message;
  const statusDescription = statusText ? `${status} ${statusText}` : `${status}`;
  if (status === 503 && error.response.headers.get("Vqs-Error-Code") === "consumer_registry_not_configured") {
    throw new ConsumerRegistryNotConfiguredError(
      message || "Consumer registry not configured"
    );
  }
  if (status === 413) {
    throw new PayloadTooLargeError(message || "Request payload is too large");
  }
  if (status === 400) {
    throw new BadRequestError(message || badRequestDefault);
  }
  if (status === 429) {
    throw new TooManyRequestsError(
      message || `Too many requests: ${operation}`,
      parseRetryAfterSeconds(error.response.headers.get("Retry-After"))
    );
  }
  if (status === 401) {
    throw new UnauthorizedError(message || void 0);
  }
  if (status === 403) {
    throw new ForbiddenError(message || void 0);
  }
  if (status >= 500) {
    throw new InternalServerError(
      message || `Server error: ${statusDescription}`
    );
  }
  throw new Error(message || `Failed to ${operation}: ${statusDescription}`);
}
function parseQueueHeaders(headers) {
  const messageId = headers.get("Vqs-Message-Id");
  const deliveryCountStr = headers.get("Vqs-Delivery-Count") || "0";
  const timestamp = headers.get("Vqs-Timestamp");
  const contentType = headers.get("Content-Type") || "application/octet-stream";
  const receiptHandle = headers.get("Vqs-Receipt-Handle");
  const expiresAtStr = headers.get("Vqs-Expires-At");
  const handoffCount = parseHandoffCount(
    headers.get("Vqs-Experimental-Handoff-Count")
  );
  if (!messageId || !timestamp || !receiptHandle) {
    return null;
  }
  const deliveryCount = parseInt(deliveryCountStr, 10);
  if (Number.isNaN(deliveryCount)) {
    return null;
  }
  return {
    messageId,
    deliveryCount,
    createdAt: new Date(timestamp),
    expiresAt: expiresAtStr ? new Date(expiresAtStr) : void 0,
    contentType,
    receiptHandle,
    ...handoffCount !== void 0 && {
      experimental_handoffCount: handoffCount
    }
  };
}
function coalescedPendingCount(response, body) {
  if (response.headers.get("Vqs-Error-Code") !== "concurrency_coalesced_pending") {
    return void 0;
  }
  const fromHeader = Number(response.headers.get("Vqs-Experimental-Coalesced"));
  if (Number.isInteger(fromHeader) && fromHeader > 0) return fromHeader;
  try {
    const parsed = JSON.parse(body);
    if (typeof parsed === "object" && parsed !== null && "coalescedCount" in parsed && typeof parsed.coalescedCount === "number" && Number.isInteger(parsed.coalescedCount) && parsed.coalescedCount > 0) {
      return parsed.coalescedCount;
    }
  } catch {
  }
  return void 0;
}
var REGION_PATTERN = /^[a-z]{2,5}[0-9]{1,2}$/;
function validateRegion(region) {
  if (!REGION_PATTERN.test(region)) {
    throw new Error(
      `Invalid region code: ${JSON.stringify(region)}. Region must match the pattern /^[a-z]{2,5}[0-9]{1,2}$/ (e.g. "iad1", "lhr1").`
    );
  }
}
var DEFAULT_BASE_URL_RESOLVER = (region) => new URL(`https://${region}.vercel-queue.com`);
function stripTrailingSlashes(path22) {
  let end = path22.length;
  while (end > 0 && path22[end - 1] === "/") {
    end--;
  }
  return path22.slice(0, end);
}
function supportsLocalQueueBroker(version3) {
  if (!version3 || version3.length > 256) return false;
  const match2 = version3.match(
    /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([\da-zA-Z-]+(?:\.[\da-zA-Z-]+)*))?(?:\+[\da-zA-Z-]+(?:\.[\da-zA-Z-]+)*)?$/
  );
  if (!match2 || match2[0] !== version3) return false;
  const [major, minor, patch] = match2.slice(1, 4).map(Number);
  const prerelease = match2[4];
  if (![major, minor, patch].every(Number.isSafeInteger) || prerelease?.split(".").some((part) => /^0\d+$/.test(part))) {
    return false;
  }
  return major > 59 || major === 59 && (minor > 26 || minor === 26 && (patch > 0 || !prerelease));
}
var BASE_PATH = "/api/v3/topic";
var ApiClient = class _ApiClient {
  baseUrl;
  customHeaders;
  providedToken;
  resolvedDeploymentId;
  pinSends;
  explicitlyUnpinned;
  transport;
  region;
  baseUrlResolver;
  // Keep injected credentials separate from explicit tokens: a regional resolver
  // can select a different endpoint, where the broker token must not be used.
  localResource;
  dispatcher;
  telemetry;
  constructor(options, localResource) {
    validateRegion(options.region);
    this.region = options.region;
    this.localResource = localResource ?? null;
    if (localResource === void 0 && isDevMode() && supportsLocalQueueBroker(process.env.VERCEL_CLI_VERSION)) {
      const injectedUrl = process.env.VERCEL_QUEUE_BASE_URL;
      if (injectedUrl) {
        try {
          this.localResource = {
            baseUrl: new URL(injectedUrl),
            token: process.env.VERCEL_QUEUE_TOKEN
          };
        } catch (cause) {
          if (!options.resolveBaseUrl) {
            throw new Error(
              "Invalid VERCEL_QUEUE_BASE_URL: expected an absolute URL",
              { cause }
            );
          }
        }
      }
    }
    const localBaseUrl = this.localResource?.baseUrl;
    this.baseUrlResolver = options.resolveBaseUrl ?? (localBaseUrl ? () => new URL(localBaseUrl) : DEFAULT_BASE_URL_RESOLVER);
    this.baseUrl = this.baseUrlResolver(this.region);
    this.customHeaders = options.headers || {};
    this.providedToken = options.token;
    this.transport = options.transport || new JsonTransport();
    this.dispatcher = options.dispatcher;
    this.telemetry = options.telemetry;
    if (options.deploymentId === null) {
      this.pinSends = false;
      this.explicitlyUnpinned = true;
    } else {
      this.resolvedDeploymentId = options.deploymentId || process.env.VERCEL_DEPLOYMENT_ID;
      this.pinSends = true;
      this.explicitlyUnpinned = false;
    }
  }
  /**
   * Return a new ApiClient targeting the given region, sharing all other
   * configuration (token, transport, headers, deployment ID, resolver).
   * Used internally by handleCallback to route follow-up API calls to the
   * region indicated by the incoming `ce-vqsregion` header.
   */
  withRegion(region) {
    return new _ApiClient(
      {
        region,
        resolveBaseUrl: this.baseUrlResolver,
        token: this.providedToken,
        headers: { ...this.customHeaders },
        deploymentId: this.explicitlyUnpinned ? null : this.resolvedDeploymentId,
        transport: this.transport,
        dispatcher: this.dispatcher,
        telemetry: this.telemetry
      },
      this.localResource
    );
  }
  usesLocalBroker() {
    const local = this.localResource?.baseUrl;
    return local !== void 0 && this.baseUrl.origin === local.origin && stripTrailingSlashes(this.baseUrl.pathname) === stripTrailingSlashes(local.pathname);
  }
  getRegion() {
    return this.region;
  }
  getTransport() {
    return this.transport;
  }
  getTelemetry() {
    return this.telemetry;
  }
  requireDeploymentId() {
    if (isDevMode() || this.explicitlyUnpinned || this.resolvedDeploymentId) {
      return;
    }
    throw new Error(
      'No deployment ID available. VERCEL_DEPLOYMENT_ID is not set.\n\nThis usually means the code is running outside a Vercel deployment (e.g. during build or in a non-Vercel environment).\n\nTo fix this, create a client with an explicit deploymentId:\n  new QueueClient({ deploymentId: "dpl_xxx" })\nOr explicitly opt out of deployment pinning:\n  new QueueClient({ deploymentId: null })'
    );
  }
  getSendDeploymentId() {
    if (this.usesLocalBroker() || isDevMode()) {
      return void 0;
    }
    this.requireDeploymentId();
    return this.pinSends ? this.resolvedDeploymentId : void 0;
  }
  getConsumeDeploymentId() {
    if (this.usesLocalBroker() || isDevMode()) {
      return void 0;
    }
    this.requireDeploymentId();
    return this.resolvedDeploymentId;
  }
  async getToken() {
    if (this.providedToken) {
      return this.providedToken;
    }
    if (this.usesLocalBroker()) {
      if (this.localResource?.token) {
        return this.localResource.token;
      }
      throw new Error(
        "Missing local queue token. VERCEL_QUEUE_BASE_URL selects a local broker, but VERCEL_QUEUE_TOKEN is not set. Start your app with a Vercel CLI version that supports local Queues, or provide an explicit token."
      );
    }
    try {
      return await (0, import_oidc.getVercelOidcToken)();
    } catch (err) {
      const cause = err instanceof Error ? err.message : String(err);
      throw new Error(
        isDevMode() ? `Failed to get OIDC token for local development.

To fix this, pull your environment variables with Vercel CLI:
  \`vercel env pull\`

Cause: ${cause}` : `Failed to get OIDC token. This usually means the function is running outside of a Vercel Function environment.

To fix this, either:
  - Deploy to Vercel (OIDC tokens are provisioned automatically)
  - Provide a token explicitly: \`new QueueClient({ token: '...' })\`

Cause: ${cause}`
      );
    }
  }
  buildUrl(queueName, ...pathSegments) {
    const encodedQueue = encodeURIComponent(queueName);
    const segments = pathSegments.map((s) => encodeURIComponent(s));
    const path22 = segments.length > 0 ? "/" + segments.join("/") : "";
    const basePath = stripTrailingSlashes(this.baseUrl.pathname);
    return `${this.baseUrl.origin}${basePath}${BASE_PATH}/${encodedQueue}${path22}`;
  }
  async fetch(url, init) {
    const method = init.method || "GET";
    if (isDebugEnabled()) {
      const logData = {
        method,
        url,
        headers: init.headers
      };
      const body = init.body;
      if (body !== void 0 && body !== null) {
        if (body instanceof ArrayBuffer) {
          logData.bodySize = body.byteLength;
        } else if (body instanceof Uint8Array) {
          logData.bodySize = body.byteLength;
        } else if (typeof body === "string") {
          logData.bodySize = body.length;
        } else {
          logData.bodyType = typeof body;
        }
      }
      console.debug("[VQS Debug] Request:", JSON.stringify(logData, null, 2));
    }
    init.headers.set("User-Agent", `@vercel/queue/${"0.11.0"}`);
    init.headers.set("Vqs-Client-Ts", (/* @__PURE__ */ new Date()).toISOString());
    const fetchInit = this.dispatcher ? { ...init, dispatcher: this.dispatcher } : init;
    const response = await fetch(url, fetchInit);
    if (isDebugEnabled()) {
      const logData = {
        method,
        url,
        status: response.status,
        statusText: response.statusText,
        headers: response.headers
      };
      console.debug("[VQS Debug] Response:", JSON.stringify(logData, null, 2));
    }
    return response;
  }
  async sendMessage(options) {
    const transport = this.transport;
    const { queueName, payload, telemetry: sendTelemetry, hold } = options;
    const headers = this.buildMessageHeaders(options, transport.contentType);
    const holdRequested = hold !== void 0 && !isDevMode();
    if (holdRequested && hold) {
      headers.set("Vqs-Hold-Consumer-Group", hold.consumerGroup);
      headers.set(
        "Vqs-Hold-Visibility-Timeout-Seconds",
        hold.visibilityTimeoutSeconds.toString()
      );
    }
    headers.set("Authorization", `Bearer ${await this.getToken()}`);
    const deploymentId = this.getSendDeploymentId();
    if (deploymentId) {
      headers.set("Vqs-Deployment-Id", deploymentId);
    }
    const serialized = transport.serialize(payload);
    if (hold && !Buffer.isBuffer(serialized)) {
      throw new TypeError(
        "experimental_hold needs a transport that serializes to a Buffer (JsonTransport, BufferTransport); StreamTransport is not supported"
      );
    }
    const body = Buffer.isBuffer(serialized) ? new Uint8Array(serialized) : serialized;
    const telemetry = resolveTelemetryConfig(this.telemetry, sendTelemetry);
    return withSendSpan(
      queueName,
      async (span) => {
        await injectTraceContext(headers, telemetry);
        const holdProducerLinkHeaders = hold ? toProducerLinkHeaders(headers) : void 0;
        const response = await this.fetch(this.buildUrl(queueName), {
          method: "POST",
          body,
          headers,
          ...body instanceof ReadableStream && { duplex: "half" }
        });
        if (!response.ok) {
          const error = await readHttpErrorResponse(response);
          if (response.status === 502 && response.headers.get("Vqs-Error-Code") === "consumer_discovery_failed") {
            throw new ConsumerDiscoveryError(
              error.message || "Consumer discovery failed",
              deploymentId
            );
          }
          throwCommonHttpError(error, "send message");
        }
        if (response.status === 202) {
          await response.text();
          if (hold) {
            span?.setAttribute("vqs.experimental.hold.status", "deferred");
          }
          return { messageId: null };
        }
        const responseData = await response.json();
        if (span && responseData.messageId) {
          span.setMessageId(responseData.messageId);
        }
        if (hold) {
          const status = typeof responseData.hold === "object" && responseData.hold !== null ? responseData.hold.status : void 0;
          span?.setAttribute(
            "vqs.experimental.hold.status",
            typeof status === "string" ? status : "unsupported"
          );
          return {
            ...responseData,
            sentBody: body,
            holdRequested,
            holdProducerLinkHeaders
          };
        }
        return responseData;
      },
      telemetry
    );
  }
  async sendBatch(options) {
    const transport = this.transport;
    const { queueName, messages, telemetry: sendTelemetry } = options;
    if (messages.length < 1 || messages.length > 100) {
      throw new RangeError("Batch size must be between 1 and 100 messages");
    }
    const headers = new Headers(this.customHeaders);
    headers.set("Authorization", `Bearer ${await this.getToken()}`);
    const deploymentId = this.getSendDeploymentId();
    if (deploymentId) {
      headers.set("Vqs-Deployment-Id", deploymentId);
    }
    const multipart = createMultipartBody(
      messages.map((message) => ({
        headers: this.buildMessageHeaders(message, transport.contentType),
        body: () => transport.serialize(message.payload)
      }))
    );
    headers.set("Content-Type", multipart.contentType);
    const telemetry = resolveTelemetryConfig(this.telemetry, sendTelemetry);
    return withSendSpan(
      queueName,
      async () => {
        try {
          await injectTraceContext(headers, telemetry);
          const response = await this.fetch(this.buildUrl(queueName, "batch"), {
            method: "POST",
            body: multipart.body,
            headers,
            duplex: "half"
          });
          if (!response.ok) {
            const error = await readHttpErrorResponse(response);
            throwCommonHttpError(error, "send message batch");
          }
          const { results } = await response.json();
          if (results.length !== messages.length) {
            throw new InternalServerError(
              `Invalid batch response: expected ${messages.length} results, received ${results.length}`
            );
          }
          return results;
        } catch (error) {
          await multipart.cancel(error);
          throw error;
        }
      },
      telemetry
    );
  }
  buildMessageHeaders(options, contentType) {
    const headers = new Headers(this.customHeaders);
    headers.delete("Authorization");
    for (const [name, value] of Object.entries(options.headers ?? {})) {
      const lowerName = name.toLowerCase();
      if (value !== void 0 && lowerName !== "authorization" && lowerName !== "content-type" && !lowerName.startsWith("vqs-")) {
        headers.set(name, value);
      }
    }
    headers.set("Content-Type", contentType);
    if (options.idempotencyKey) {
      headers.set("Vqs-Idempotency-Key", options.idempotencyKey);
    }
    if (options.retentionSeconds !== void 0) {
      headers.set("Vqs-Retention-Seconds", options.retentionSeconds.toString());
    }
    if (options.delaySeconds !== void 0) {
      headers.set("Vqs-Delay-Seconds", options.delaySeconds.toString());
    }
    if (options.experimental_concurrencyKey) {
      headers.set(
        "Vqs-Experimental-Concurrency-Key",
        options.experimental_concurrencyKey
      );
    }
    return headers;
  }
  async *receiveMessages(options) {
    const transport = this.transport;
    const {
      queueName,
      consumerGroup,
      visibilityTimeoutSeconds,
      limit,
      cursorFallback
    } = options;
    if (limit !== void 0 && (limit < 1 || limit > 10)) {
      throw new InvalidLimitError(limit);
    }
    const headers = new Headers({
      Authorization: `Bearer ${await this.getToken()}`,
      Accept: "multipart/mixed",
      ...this.customHeaders
    });
    if (visibilityTimeoutSeconds !== void 0) {
      headers.set(
        "Vqs-Visibility-Timeout-Seconds",
        visibilityTimeoutSeconds.toString()
      );
    }
    if (limit !== void 0) {
      headers.set("Vqs-Max-Messages", limit.toString());
    }
    if (cursorFallback !== void 0) {
      headers.set("Vqs-Cursor-Fallback", cursorFallback);
    }
    const effectiveDeploymentId = this.getConsumeDeploymentId();
    if (effectiveDeploymentId) {
      headers.set("Vqs-Deployment-Id", effectiveDeploymentId);
    }
    const response = await this.fetch(
      this.buildUrl(queueName, "consumer", consumerGroup),
      {
        method: "POST",
        headers
      }
    );
    if (response.status === 204) {
      await response.text();
      return;
    }
    if (!response.ok) {
      throwCommonHttpError(
        await readHttpErrorResponse(response),
        "receive messages"
      );
    }
    for await (const multipartMessage of parseMultipartStream(response)) {
      try {
        const parsedHeaders = parseQueueHeaders(multipartMessage.headers);
        if (!parsedHeaders) {
          console.warn("Missing required queue headers in multipart part");
          await consumeStream(multipartMessage.payload);
          continue;
        }
        const deserializedPayload = await transport.deserialize(
          multipartMessage.payload
        );
        const message = {
          ...parsedHeaders,
          payload: deserializedPayload
        };
        yield message;
      } catch (error) {
        console.warn("Failed to process multipart message:", error);
        await consumeStream(multipartMessage.payload);
      }
    }
  }
  async receiveMessageById(options) {
    const transport = this.transport;
    const { queueName, consumerGroup, messageId, visibilityTimeoutSeconds } = options;
    const headers = new Headers({
      Authorization: `Bearer ${await this.getToken()}`,
      Accept: "multipart/mixed",
      ...this.customHeaders
    });
    if (visibilityTimeoutSeconds !== void 0) {
      headers.set(
        "Vqs-Visibility-Timeout-Seconds",
        visibilityTimeoutSeconds.toString()
      );
    }
    const effectiveDeploymentId = this.getConsumeDeploymentId();
    if (effectiveDeploymentId) {
      headers.set("Vqs-Deployment-Id", effectiveDeploymentId);
    }
    const response = await this.fetch(
      this.buildUrl(queueName, "consumer", consumerGroup, "id", messageId),
      {
        method: "POST",
        headers
      }
    );
    if (!response.ok) {
      const error = await readHttpErrorResponse(response);
      if (response.status === 404) {
        throw new MessageNotFoundError(messageId);
      }
      if (response.status === 409) {
        if (error.originalMessageId) {
          throw new MessageNotAvailableError(
            messageId,
            `This message was a duplicate - use originalMessageId: ${error.originalMessageId}`
          );
        }
        throw new MessageLockedError(
          messageId,
          parseRetryAfterSeconds(response.headers.get("Retry-After"))
        );
      }
      if (response.status === 410) {
        throw new MessageAlreadyProcessedError(messageId);
      }
      throwCommonHttpError(error, "receive message by ID");
    }
    for await (const multipartMessage of parseMultipartStream(response)) {
      const parsedHeaders = parseQueueHeaders(multipartMessage.headers);
      if (!parsedHeaders) {
        await consumeStream(multipartMessage.payload);
        throw new MessageCorruptedError(
          messageId,
          "Missing required queue headers in response"
        );
      }
      const deserializedPayload = await transport.deserialize(
        multipartMessage.payload
      );
      const message = {
        ...parsedHeaders,
        payload: deserializedPayload
      };
      return { message };
    }
    throw new MessageNotFoundError(messageId);
  }
  async acknowledgeMessage(options) {
    const {
      messageId,
      queueName,
      consumerGroup,
      receiptHandle,
      experimental_ifCoalesced: ifCoalesced
    } = options;
    const headers = new Headers({
      Authorization: `Bearer ${await this.getToken()}`,
      ...this.customHeaders
    });
    const effectiveDeploymentId = this.getConsumeDeploymentId();
    if (effectiveDeploymentId) {
      headers.set("Vqs-Deployment-Id", effectiveDeploymentId);
    }
    if (ifCoalesced !== void 0 && ifCoalesced > 0) {
      headers.set("Vqs-Experimental-If-Coalesced", String(ifCoalesced));
    }
    const response = await this.fetch(
      this.buildUrl(
        queueName,
        "consumer",
        consumerGroup,
        "lease",
        receiptHandle
      ),
      {
        method: "DELETE",
        headers
      }
    );
    if (!response.ok) {
      const error = await readHttpErrorResponse(response);
      if (response.status === 404) {
        throw new MessageNotFoundError(messageId);
      }
      if (response.status === 409) {
        const coalescedCount = coalescedPendingCount(response, error.text);
        if (coalescedCount !== void 0) {
          throw new ConcurrencyCoalescedPendingError(messageId, coalescedCount);
        }
        throw new MessageNotAvailableError(
          messageId,
          error.message || "Invalid receipt handle, message not in correct state, or already processed"
        );
      }
      throwCommonHttpError(
        error,
        "acknowledge message",
        "Missing or invalid receipt handle"
      );
    }
    await response.text();
    return { acknowledged: true };
  }
  async changeVisibility(options) {
    const {
      messageId,
      queueName,
      consumerGroup,
      receiptHandle,
      visibilityTimeoutSeconds,
      experimental_handoff: handoff
    } = options;
    const headers = new Headers({
      Authorization: `Bearer ${await this.getToken()}`,
      "Content-Type": "application/json",
      ...this.customHeaders
    });
    const effectiveDeploymentId = this.getConsumeDeploymentId();
    if (effectiveDeploymentId) {
      headers.set("Vqs-Deployment-Id", effectiveDeploymentId);
    }
    if (handoff) {
      headers.set("Vqs-Experimental-Handoff", "1");
    }
    const response = await this.fetch(
      this.buildUrl(
        queueName,
        "consumer",
        consumerGroup,
        "lease",
        receiptHandle
      ),
      {
        method: "PATCH",
        headers,
        body: JSON.stringify({ visibilityTimeoutSeconds })
      }
    );
    if (!response.ok) {
      const error = await readHttpErrorResponse(response);
      if (response.status === 404) {
        throw new MessageNotFoundError(messageId);
      }
      if (response.status === 409) {
        throw new MessageNotAvailableError(
          messageId,
          error.message || "Invalid receipt handle, message not in correct state, or already processed"
        );
      }
      throwCommonHttpError(
        error,
        "change visibility",
        "Missing receipt handle or invalid visibility timeout"
      );
    }
    await response.text();
    const handoffOutcome = response.headers.get("Vqs-Experimental-Handoff");
    return {
      success: true,
      ...(handoffOutcome === "accepted" || handoffOutcome === "not_immediate" || handoffOutcome === "limit_reached") && {
        experimental_handoff: handoffOutcome
      }
    };
  }
};
var DEFAULT_HOLD_VISIBILITY_TIMEOUT_SECONDS = 30;
var MIN_HOLD_VISIBILITY_TIMEOUT_SECONDS = 30;
var MAX_LEASE_SECONDS = 3600;
var DEFAULT_RETENTION_SECONDS = 86400;
function resolveHoldRequest(options) {
  const hold = options?.experimental_hold;
  if (hold === void 0) {
    return void 0;
  }
  if (typeof hold !== "object" || hold === null) {
    throw new TypeError("experimental_hold must be an object");
  }
  const {
    consumerGroup,
    visibilityTimeoutSeconds = DEFAULT_HOLD_VISIBILITY_TIMEOUT_SECONDS
  } = hold;
  if (typeof consumerGroup !== "string" || consumerGroup.length === 0) {
    throw new TypeError(
      "experimental_hold.consumerGroup must be a non-empty string"
    );
  }
  if (!Number.isInteger(visibilityTimeoutSeconds) || visibilityTimeoutSeconds < MIN_HOLD_VISIBILITY_TIMEOUT_SECONDS || visibilityTimeoutSeconds > MAX_LEASE_SECONDS) {
    throw new RangeError(
      `experimental_hold.visibilityTimeoutSeconds must be an integer between ${MIN_HOLD_VISIBILITY_TIMEOUT_SECONDS} and ${MAX_LEASE_SECONDS}, got ${String(visibilityTimeoutSeconds)}`
    );
  }
  if (options?.delaySeconds !== void 0 && options.delaySeconds > 0) {
    throw new TypeError(
      "experimental_hold cannot be combined with delaySeconds: the hold's visibilityTimeoutSeconds already keeps the message from other consumers"
    );
  }
  if (options?.retentionSeconds !== void 0 && visibilityTimeoutSeconds > options.retentionSeconds) {
    throw new RangeError(
      `experimental_hold.visibilityTimeoutSeconds (${visibilityTimeoutSeconds}) cannot exceed retentionSeconds (${options.retentionSeconds})`
    );
  }
  return { consumerGroup, visibilityTimeoutSeconds };
}
function parseDate(value) {
  if (typeof value !== "string") {
    return void 0;
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? void 0 : date;
}
function parseHold(raw, consumerGroup) {
  if (raw === void 0 || raw === null) {
    return void 0;
  }
  if (typeof raw !== "object") {
    return { status: "error" };
  }
  const hold = raw;
  switch (hold.status) {
    case "held": {
      const { receiptHandle, deliveryCount } = hold;
      const leaseExpiresAt = parseDate(hold.leaseExpiresAt);
      if (hold.consumerGroup !== consumerGroup || typeof receiptHandle !== "string" || receiptHandle.length === 0 || leaseExpiresAt === void 0 || typeof deliveryCount !== "number" || !Number.isInteger(deliveryCount) || deliveryCount < 1) {
        console.warn(
          "[@vercel/queue] Ignoring a malformed send-and-hold response; the message is delivered as usual"
        );
        return { status: "error" };
      }
      return {
        status: "held",
        receiptHandle,
        leaseExpiresAt,
        deliveryCount,
        createdAt: parseDate(hold.createdAt),
        expiresAt: parseDate(hold.expiresAt)
      };
    }
    case "lost":
      return { status: "lost" };
    case "coalesced":
      return { status: "coalesced" };
    case "concurrency_limited":
      return { status: "concurrency_limited" };
    case "duplicate":
      return {
        status: "duplicate",
        ...typeof hold.originalMessageId === "string" && {
          originalMessageId: hold.originalMessageId
        }
      };
    default:
      return { status: "error" };
  }
}
function toHoldSendResult(input) {
  const { api, topicName, hold, result, sentAt } = input;
  const { messageId } = result;
  if (messageId === null) {
    return { messageId, experimental_notHeld: { reason: "deferred" } };
  }
  if (result.holdRequested !== true) {
    return { messageId, experimental_notHeld: { reason: "unsupported" } };
  }
  const parsed = parseHold(
    result.hold,
    hold.consumerGroup
  );
  if (parsed === void 0) {
    return { messageId, experimental_notHeld: { reason: "unsupported" } };
  }
  if (parsed.status !== "held") {
    return {
      messageId,
      experimental_notHeld: {
        reason: parsed.status,
        ...parsed.originalMessageId !== void 0 && {
          originalMessageId: parsed.originalMessageId
        }
      }
    };
  }
  if (result.sentBody === void 0) {
    return { messageId, experimental_notHeld: { reason: "error" } };
  }
  const createdAt = parsed.createdAt ?? new Date(sentAt);
  const expiresAt = parsed.expiresAt ?? new Date(
    createdAt.getTime() + (input.retentionSeconds ?? DEFAULT_RETENTION_SECONDS) * 1e3
  );
  return {
    messageId,
    experimental_held: new HeldMessageImpl({
      api,
      topicName,
      messageId,
      consumerGroup: hold.consumerGroup,
      visibilityTimeoutSeconds: hold.visibilityTimeoutSeconds,
      receiptHandle: parsed.receiptHandle,
      deliveryCount: parsed.deliveryCount,
      leaseExpiresAt: parsed.leaseExpiresAt,
      createdAt,
      expiresAt,
      body: result.sentBody,
      producerLinkHeaders: result.holdProducerLinkHeaders
    })
  };
}
function bytesToStream(bytes) {
  return new ReadableStream({
    start(controller) {
      controller.enqueue(bytes);
      controller.close();
    }
  });
}
var HeldMessageImpl = class {
  messageId;
  consumerGroup;
  receiptHandle;
  deliveryCount;
  #api;
  #topicName;
  #visibilityTimeoutSeconds;
  #leaseExpiresAt;
  #createdAt;
  #expiresAt;
  #body;
  #producerLinkHeaders;
  #state = "held";
  constructor(init) {
    this.messageId = init.messageId;
    this.consumerGroup = init.consumerGroup;
    this.receiptHandle = init.receiptHandle;
    this.deliveryCount = init.deliveryCount;
    this.#api = init.api;
    this.#topicName = init.topicName;
    this.#visibilityTimeoutSeconds = init.visibilityTimeoutSeconds;
    this.#leaseExpiresAt = init.leaseExpiresAt;
    this.#createdAt = init.createdAt;
    this.#expiresAt = init.expiresAt;
    this.#body = init.body;
    this.#producerLinkHeaders = init.producerLinkHeaders ?? new Headers();
  }
  get leaseExpiresAt() {
    return new Date(this.#leaseExpiresAt.getTime());
  }
  async consume(handler, options) {
    this.#take("consume");
    const api = this.#api;
    const transport = api.getTransport();
    const payload = await transport.deserialize(bytesToStream(this.#body));
    const message = {
      messageId: this.messageId,
      payload,
      deliveryCount: this.deliveryCount,
      createdAt: this.#createdAt,
      expiresAt: this.#expiresAt,
      contentType: transport.contentType,
      receiptHandle: this.receiptHandle
    };
    const group = new ConsumerGroup(
      api,
      this.#topicName,
      this.consumerGroup,
      {
        visibilityTimeoutSeconds: this.#visibilityTimeoutSeconds
      }
    );
    await withConsumerSpan(
      // The enqueue's own trace context, so the held run links back to the
      // `vqs.send` span that took the hold, as a real delivery links back to
      // the context vqs-server replays on the callback.
      this.#producerLinkHeaders,
      () => group.consumeMessage(handler, message, {
        // The hold is the message's lease, so the first renewal is due one
        // renewal interval before it lapses, as for an eager delivery.
        visibilityDeadline: this.#leaseExpiresAt,
        retry: options?.retry,
        experimental_maxCoalescedReruns: options?.experimental_maxCoalescedReruns
      }),
      resolveTelemetryConfig(api.getTelemetry()),
      {
        "vqs.experimental.hold": true,
        "messaging.destination.name": this.#topicName,
        "messaging.message.id": this.messageId
      }
    );
  }
  async release(delaySeconds = 0) {
    if (!Number.isInteger(delaySeconds) || delaySeconds < 0 || delaySeconds > MAX_LEASE_SECONDS) {
      throw new RangeError(
        `delaySeconds must be an integer between 0 and ${MAX_LEASE_SECONDS}, got ${String(delaySeconds)}`
      );
    }
    this.#take("release");
    try {
      await this.#api.changeVisibility({
        messageId: this.messageId,
        queueName: this.#topicName,
        consumerGroup: this.consumerGroup,
        receiptHandle: this.receiptHandle,
        visibilityTimeoutSeconds: delaySeconds
      });
      this.#state = "released";
    } catch (error) {
      this.#state = error instanceof MessageNotFoundError || error instanceof MessageNotAvailableError ? "released" : "held";
      throw error;
    }
  }
  #take(action) {
    if (this.#state !== "held") {
      throw new Error(
        this.#state === "releasing" ? `Cannot ${action} held message ${this.messageId}: a release is already in flight` : `Cannot ${action} held message ${this.messageId}: it was already ${this.#state}`
      );
    }
    this.#state = action === "consume" ? "consumed" : "releasing";
  }
};
var apiClients = /* @__PURE__ */ new WeakMap();
var API_CLIENT_KEY = /* @__PURE__ */ Symbol.for("@vercel/queue.apiClient");
function setApi(client, api) {
  apiClients.set(client, api);
  Object.defineProperty(client, API_CLIENT_KEY, {
    value: api,
    writable: false,
    enumerable: false,
    configurable: false
  });
}
function getApi(client) {
  const api = apiClients.get(client);
  if (api) {
    return api;
  }
  const apiFromSymbol = client[API_CLIENT_KEY];
  if (typeof apiFromSymbol === "object" && apiFromSymbol !== null) {
    const resolvedApi = apiFromSymbol;
    apiClients.set(client, resolvedApi);
    return resolvedApi;
  }
  throw new Error(
    "QueueClient not initialized. This may happen when multiple bundled copies of @vercel/queue are loaded in local dev."
  );
}
function resolveCallbackRequest(input) {
  if ("request" in input) {
    return input.request;
  }
  return input;
}
function skippedDeliveryReason(error) {
  if (error instanceof MessageAlreadyProcessedError || error instanceof Error && error.name === "MessageAlreadyProcessedError") {
    return "already_processed";
  }
  if (error instanceof MessageNotAvailableError || error instanceof Error && error.name === "MessageNotAvailableError") {
    return "not_available";
  }
  return null;
}
function reportSkippedDelivery(reason, messageId) {
  console.debug(
    `Queue callback skipped (${reason}) for message ${messageId ?? "<unknown>"}: the message was already handled or is no longer available to this consumer.`
  );
  return {
    status: "skipped",
    reason,
    ...messageId !== void 0 ? { messageId } : {}
  };
}
function getApiClient(client) {
  return getApi(client);
}
async function sendOne(api, topicName, payload, options, { invokeDevHandlers: simulateDelivery }) {
  const hold = resolveHoldRequest(options);
  const sentAt = Date.now();
  const result = await api.sendMessage({
    queueName: topicName,
    payload,
    idempotencyKey: options?.idempotencyKey,
    retentionSeconds: options?.retentionSeconds,
    delaySeconds: options?.delaySeconds,
    headers: options?.headers,
    experimental_concurrencyKey: options?.experimental_concurrencyKey,
    telemetry: options?.telemetry,
    ...hold && { hold }
  });
  if (simulateDelivery && result.messageId && isDevMode() && !api.usesLocalBroker()) {
    invokeDevHandlers(
      topicName,
      result.messageId,
      api.getRegion(),
      options?.delaySeconds,
      options?.retentionSeconds
    );
  }
  if (!hold) {
    return { messageId: result.messageId };
  }
  return toHoldSendResult({
    api,
    topicName,
    hold,
    result,
    sentAt,
    retentionSeconds: options?.retentionSeconds
  });
}
var DEFAULT_REGION = "iad1";
function resolveRegion2(region) {
  if (region) return region;
  const fromEnv = process.env.VERCEL_REGION;
  if (fromEnv) return fromEnv;
  if (!isDevMode()) {
    console.warn(
      `[QueueClient] Region not detected \u2014 defaulting to "${DEFAULT_REGION}". On Vercel this is set automatically via VERCEL_REGION. To silence this warning, pass region explicitly: new QueueClient({ region: "iad1" })`
    );
  }
  return DEFAULT_REGION;
}
var QueueClient = class {
  constructor(options = {}) {
    const region = resolveRegion2(options.region);
    setApi(this, new ApiClient({ ...options, region }));
  }
  /**
   * Send a message to a topic.
   *
   * This is an arrow function property so it can be destructured:
   * ```typescript
   * const { send } = new QueueClient();
   * await send("my-topic", payload);
   * ```
   *
   * @param topicName - Name of the topic (pattern: `[A-Za-z0-9_-]+`)
   * @param payload - The data to send (serialized via the configured transport)
   * @param options - Optional send options (idempotencyKey, retentionSeconds,
   *   delaySeconds, headers, and the experimental `experimental_hold`)
   * @returns `{ messageId }` — `messageId` is `null` when the server accepted
   *   the message for deferred processing (no ID available yet). With
   *   `experimental_hold`, also `experimental_held` or `experimental_notHeld`.
   */
  send = async (topicName, payload, options) => {
    return sendOne(getApi(this), topicName, payload, options, {
      invokeDevHandlers: true
    });
  };
  /**
   * Send up to 100 messages to a topic in one HTTP request.
   *
   * Results are returned in input order. A valid batch may contain a mix of
   * sent, deferred, and failed entries; inspect every result.
   *
   * This is an arrow function property so it can be destructured:
   * ```typescript
   * const { sendBatch } = new QueueClient();
   * const results = await sendBatch("my-topic", [{ payload }]);
   * ```
   *
   * @param topicName - Name of the topic (pattern: `[A-Za-z0-9_-]+`)
   * @param messages - Between 1 and 100 messages, each with a `payload` and
   *   the same per-message options as {@link send}
   * @param options - Optional batch-wide options (telemetry)
   * @returns One {@link BatchSendResult} per input message, in input order
   */
  sendBatch = async (topicName, messages, options) => {
    const api = getApi(this);
    const results = await api.sendBatch({
      queueName: topicName,
      messages,
      telemetry: options?.telemetry
    });
    if (!isDevMode() || api.usesLocalBroker()) {
      return results;
    }
    const region = api.getRegion();
    for (const [index, result] of results.entries()) {
      if (result.status !== "sent") continue;
      const message = messages[index];
      assert(message);
      invokeDevHandlers(
        topicName,
        result.messageId,
        region,
        message.delaySeconds,
        message.retentionSeconds
      );
    }
    return results;
  };
  /**
   * Send up to 100 messages to a topic in one HTTP request.
   *
   * @deprecated Batch sends are stable. Use {@link sendBatch} instead; this
   * alias behaves identically and is kept for backwards compatibility.
   */
  experimental_sendBatch = this.sendBatch;
  /**
   * Create a Web API route handler for processing queue callback messages.
   *
   * Parses incoming `Request` as a CloudEvent and invokes the handler.
   * For use on Vercel — Vercel invokes this route when messages are available.
   *
   * This is an arrow function property so it can be destructured:
   * ```typescript
   * const { handleCallback } = new QueueClient();
   * export const POST = handleCallback(handler);
   * ```
   *
   * @param handler - Function to process the message payload and metadata
   * @param options - Optional configuration
   * @param options.visibilityTimeoutSeconds - Message lock duration (default: 300, max: 3600)
   * @param options.retry - Called when the handler throws. Return `{ afterSeconds: N }` to
   *   reschedule the message for redelivery after N seconds.
   * @returns A route handler that accepts either `Request` or `{ request: Request }`
   */
  handleCallback = (handler, options) => {
    if (isDevMode() && !getApi(this).usesLocalBroker()) {
      registerDevHandler(handler, this, options);
    }
    const telemetry = resolveTelemetryConfig(getApi(this).getTelemetry?.());
    return async (requestOrEvent) => {
      const request = resolveCallbackRequest(requestOrEvent);
      if (isDevMode() && !getApi(this).usesLocalBroker() && request.headers.get("x-vercel-queue-prime") === "1") {
        const primeFile = request.headers.get("x-vercel-queue-prime-file");
        if (primeFile) {
          registerDevHandler(
            handler,
            this,
            options,
            primeFile
          );
        }
        return Response.json({ status: "primed" });
      }
      let parsed;
      try {
        parsed = await parseCallback(request);
        const callback = parsed;
        await withConsumerSpan(
          request.headers,
          () => handleCallback(handler, callback, {
            client: this,
            visibilityTimeoutSeconds: options?.visibilityTimeoutSeconds,
            retry: options?.retry,
            experimental_maxCoalescedReruns: options?.experimental_maxCoalescedReruns
          }),
          telemetry
        );
        return Response.json({ status: "success" });
      } catch (error) {
        const skipped = skippedDeliveryReason(error);
        if (skipped) {
          return Response.json(
            reportSkippedDelivery(skipped, parsed?.messageId)
          );
        }
        console.error("Queue callback error:", error);
        if (error instanceof Error && (error.message.includes("Invalid content type") || error.message.includes("Invalid CloudEvent") || error.message.includes("Missing required CloudEvent") || error.message.includes("Failed to parse CloudEvent") || error.message.includes("Binary mode callback"))) {
          return Response.json({ error: error.message }, { status: 400 });
        }
        return Response.json(
          { error: "Failed to process queue message" },
          { status: 500 }
        );
      }
    };
  };
  /**
   * Create a Connect-style route handler for processing queue callback messages.
   * For use on Vercel — Vercel invokes this route when messages are available.
   *
   * For frameworks using the `(req, res)` middleware pattern where `req.body`
   * is pre-parsed (Next.js Pages Router, etc.).
   *
   * This is an arrow function property so it can be destructured:
   * ```typescript
   * const { handleNodeCallback } = new QueueClient();
   * app.post("/api/queue", handleNodeCallback(handler));
   * ```
   *
   * @param handler - Function to process the message payload and metadata
   * @param options - Optional configuration
   * @param options.visibilityTimeoutSeconds - Message lock duration (default: 300, max: 3600)
   * @param options.retry - Called when the handler throws. Return `{ afterSeconds: N }` to
   *   reschedule the message for redelivery after N seconds.
   * @returns A `(req, res) => Promise<void>` route handler
   */
  handleNodeCallback = (handler, options) => {
    if (isDevMode() && !getApi(this).usesLocalBroker()) {
      registerDevHandler(handler, this, options);
    }
    const telemetry = resolveTelemetryConfig(getApi(this).getTelemetry?.());
    return async (req, res) => {
      if (req.method !== "POST") {
        res.status(200).end();
        return;
      }
      const primeHeader = req.headers["x-vercel-queue-prime"];
      if (isDevMode() && !getApi(this).usesLocalBroker() && primeHeader === "1") {
        const primeFileHeader = req.headers["x-vercel-queue-prime-file"];
        const primeFile = Array.isArray(primeFileHeader) ? primeFileHeader[0] : primeFileHeader;
        if (primeFile) {
          registerDevHandler(
            handler,
            this,
            options,
            primeFile
          );
        }
        res.status(200).json({ status: "primed" });
        return;
      }
      let parsed;
      try {
        parsed = parseRawCallback(req.body, req.headers);
        const callback = parsed;
        await withConsumerSpan(
          req.headers,
          () => handleCallback(handler, callback, {
            client: this,
            visibilityTimeoutSeconds: options?.visibilityTimeoutSeconds,
            retry: options?.retry,
            experimental_maxCoalescedReruns: options?.experimental_maxCoalescedReruns
          }),
          telemetry
        );
        res.status(200).json({ status: "success" });
      } catch (error) {
        const skipped = skippedDeliveryReason(error);
        if (skipped) {
          res.status(200).json(reportSkippedDelivery(skipped, parsed?.messageId));
          return;
        }
        console.error("Queue callback error:", error);
        if (error instanceof Error && (error.message.includes("Invalid content type") || error.message.includes("Invalid CloudEvent") || error.message.includes("Missing required CloudEvent") || error.message.includes("Failed to parse CloudEvent") || error.message.includes("Binary mode callback"))) {
          res.status(400).json({ error: error.message });
          return;
        }
        res.status(500).json({ error: "Failed to process queue message" });
      }
    };
  };
};

// node_modules/.bun/@workflow+world-vercel@5.6.1+fd0131cfa2565288/node_modules/@workflow/world-vercel/dist/deployment-id.js
function missingDeploymentIdMessage(operation) {
  return `${operation} requires VERCEL_DEPLOYMENT_ID, which Vercel sets in every deployment, so this process is not running inside one. The Vercel world is only selected automatically when that variable is set, so it was requested explicitly here \u2014 most often by WORKFLOW_TARGET_WORLD=vercel in a process that is not a deployment, such as a production server started locally or in CI. To use the local filesystem world instead, set WORKFLOW_TARGET_WORLD=local or unset it.`;
}

// node_modules/.bun/@workflow+world-vercel@5.6.1+fd0131cfa2565288/node_modules/@workflow/world-vercel/dist/queue-send-retry.js
var QUEUE_SEND_MAX_ATTEMPTS = 3;
var QUEUE_SEND_RETRY_DELAYS_MS = [100, 500];
var QUEUE_SEND_RETRY_JITTER_MS = 100;
var QUEUE_SEND_RETRY_BUDGET_MS = 35e3;
var QUEUE_SEND_MAX_RETRY_AFTER_MS = 5e3;
function queueErrorName(error) {
  const name = error?.name;
  return typeof name === "string" ? name : void 0;
}
function queueSendRetryDelayMs(error, retry) {
  const backoff = (QUEUE_SEND_RETRY_DELAYS_MS[Math.min(retry, QUEUE_SEND_RETRY_DELAYS_MS.length - 1)] ?? 0) + Math.floor(Math.random() * QUEUE_SEND_RETRY_JITTER_MS);
  const name = queueErrorName(error);
  if (name === "TooManyRequestsError") {
    const { retryAfter } = error;
    const retryAfterMs = typeof retryAfter === "number" && retryAfter > 0 ? retryAfter * 1e3 : 0;
    if (retryAfterMs > QUEUE_SEND_MAX_RETRY_AFTER_MS)
      return void 0;
    return Math.max(backoff, retryAfterMs);
  }
  if (
    // Any 5xx, and the queue's 502 when it could not discover the target
    // deployment's consumers.
    name === "InternalServerError" || name === "ConsumerDiscoveryError" || // A transport failure, including this World's queue-request deadline.
    getTransientTransportCode(error) !== void 0
  ) {
    return backoff;
  }
  return void 0;
}
var sleep = (ms) => new Promise((resolve2) => setTimeout(resolve2, ms));
async function withQueueSendRetry(send, options = {}) {
  const startedAt = Date.now();
  for (let attempt = 1; ; attempt++) {
    try {
      return await send();
    } catch (error) {
      const delayMs = attempt < QUEUE_SEND_MAX_ATTEMPTS ? queueSendRetryDelayMs(error, attempt - 1) : void 0;
      if (delayMs === void 0 || Date.now() - startedAt + delayMs > QUEUE_SEND_RETRY_BUDGET_MS) {
        if (attempt > 1)
          options.onExhausted?.(error, attempt);
        throw error;
      }
      options.onRetry?.(error, attempt, delayMs);
      await sleep(delayMs);
    }
  }
}

// node_modules/.bun/@workflow+world-vercel@5.6.1+fd0131cfa2565288/node_modules/@workflow/world-vercel/dist/queue.js
var MAX_QUEUE_SEND_BATCH = 100;
function isQueueTracePropagationDisabled() {
  const value = process.env.VERCEL_QUEUE_TRACE_PROPAGATION?.toLowerCase();
  return value === "off" || value === "0" || value === "false";
}
function toBatchResult(outcome) {
  if (outcome === void 0) {
    return {
      messageId: null,
      error: "Queue batch returned no result for this message",
      retryable: true
    };
  }
  if (outcome.status === "failed") {
    return {
      messageId: null,
      error: outcome.error,
      retryable: outcome.retryable
    };
  }
  return {
    messageId: outcome.messageId ? MessageId.parse(outcome.messageId) : null
  };
}
var CborTransport = class {
  contentType = "application/cbor";
  serialize(value) {
    return Buffer.from(encode(value));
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
    return decode(Buffer.concat(chunks));
  }
};
var JsonTransport2 = class {
  contentType = "application/json";
  serialize(value) {
    return Buffer.from(JSON.stringify(value));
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
    return JSON.parse(Buffer.concat(chunks).toString());
  }
};
var DualTransport = class {
  contentType = "application/cbor";
  serialize(value) {
    return Buffer.from(encode(value));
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
    const buffer = Buffer.concat(chunks);
    try {
      return decode(buffer);
    } catch {
      return JSON.parse(buffer.toString());
    }
  }
};
var invocationStorage = new AsyncLocalStorage();
var WORKFLOW_STEP_IDS_HEADER = "x-vercel-internal-workflow-step-ids";
var MAX_WORKFLOW_STEP_IDS = 10;
function recordStepExecution(stepId) {
  const invocation = invocationStorage.getStore();
  if (invocation?.collectStepIds && invocation.stepIds.size < MAX_WORKFLOW_STEP_IDS) {
    invocation.stepIds.add(stepId);
  }
}
function attachStepIds(response, invocation) {
  if (invocation.stepIds.size === 0)
    return response;
  const headers = new Headers(response.headers);
  headers.set(WORKFLOW_STEP_IDS_HEADER, JSON.stringify(Array.from(invocation.stepIds)));
  return new Response(response.body, {
    headers,
    status: response.status,
    statusText: response.statusText
  });
}
var MessageWrapper = external_exports.compile(external_exports.object({
  payload: QueuePayloadSchema,
  queueName: ValidQueueName,
  /**
   * The deployment ID to use when re-enqueueing the message.
   * This ensures the message is processed by the same deployment.
   */
  deploymentId: external_exports.string().optional()
}));
var RETENTION_DELAY_BUFFER_SECONDS = 60 * 60;
var DEFAULT_MESSAGE_RETENTION_SECONDS = 24 * 60 * 60;
var MAX_DELAY_SECONDS = Number(process.env.VERCEL_QUEUE_MAX_DELAY_SECONDS || // 23 hours: a 1h buffer before the default retention.
DEFAULT_MESSAGE_RETENTION_SECONDS - RETENTION_DELAY_BUFFER_SECONDS);
var MIN_RETENTION_SECONDS = 60;
var MAX_RETENTION_SECONDS = 7 * 24 * 60 * 60;
function resolveMessageLifetime(opts) {
  const retentionSeconds = opts?.retentionSeconds !== void 0 && Number.isFinite(opts.retentionSeconds) ? Math.min(Math.max(Math.ceil(opts.retentionSeconds), MIN_RETENTION_SECONDS), MAX_RETENTION_SECONDS) : void 0;
  const requestedDelay = opts?.delaySeconds !== void 0 && Number.isFinite(opts.delaySeconds) && opts.delaySeconds > 0 ? Math.ceil(opts.delaySeconds) : void 0;
  const maxDelay = retentionSeconds === void 0 ? MAX_DELAY_SECONDS : Math.max(retentionSeconds - RETENTION_DELAY_BUFFER_SECONDS, 0);
  const delaySeconds = requestedDelay === void 0 ? void 0 : Math.min(requestedDelay, maxDelay) || void 0;
  return {
    ...delaySeconds !== void 0 ? { delaySeconds } : {},
    ...retentionSeconds !== void 0 ? { retentionSeconds } : {}
  };
}
var RedeliverSameMessage = class extends Error {
  afterSeconds;
  handoff;
  constructor(afterSeconds) {
    super(afterSeconds === 0 ? "hand the message off to its next delivery" : `redeliver the same message after ${afterSeconds}s`);
    this.afterSeconds = afterSeconds;
    this.name = "RedeliverSameMessage";
    this.handoff = afterSeconds === 0;
  }
};
var ORCHESTRATOR_ROTATION_EXPIRY_MARGIN_SECONDS = 4 * 60 * 60;
var QUEUE_MAX_HANDOFFS_PER_MESSAGE = 1e4;
var ORCHESTRATOR_ROTATION_HANDOFF_MARGIN = 100;
var ORCHESTRATOR_ROTATION_DELAY_SECONDS = 1;
function orchestratorMessageRotation(metadata, nowMs = Date.now()) {
  const createdAtMs = metadata.createdAt?.getTime();
  const expiresAtMs = metadata.expiresAt?.getTime() ?? (createdAtMs === void 0 ? void 0 : createdAtMs + DEFAULT_MESSAGE_RETENTION_SECONDS * 1e3);
  if (expiresAtMs !== void 0 && nowMs >= expiresAtMs - ORCHESTRATOR_ROTATION_EXPIRY_MARGIN_SECONDS * 1e3) {
    return "expiry";
  }
  if ((metadata.experimental_handoffCount ?? 0) >= QUEUE_MAX_HANDOFFS_PER_MESSAGE - ORCHESTRATOR_ROTATION_HANDOFF_MARGIN) {
    return "handoff-bound";
  }
  return void 0;
}
function observeHandoffOutcomes(client) {
  const api = client[/* @__PURE__ */ Symbol.for("@vercel/queue.apiClient")];
  const changeVisibility = api?.changeVisibility;
  if (!api || typeof changeVisibility !== "function") {
    warnHandoffOutcomesUnobserved();
    return;
  }
  api.changeVisibility = async (options) => {
    const result = await changeVisibility.call(api, options);
    if (options.experimental_handoff) {
      logHandoffOutcome(options.messageId, result?.experimental_handoff);
    }
    return result;
  };
}
var handoffOutcomesWarned = false;
function warnHandoffOutcomesUnobserved() {
  if (handoffOutcomesWarned)
    return;
  handoffOutcomesWarned = true;
  console.warn("[workflow] This @vercel/queue version exposes no API client to observe, so the outcome of each handoff is not logged");
}
function sendRetrySubject(payloads) {
  const runIds2 = [
    ...new Set(payloads.flatMap((payload) => "runId" in payload && typeof payload.runId === "string" ? [payload.runId] : []))
  ];
  const runs = runIds2.length === 0 ? "" : runIds2.length <= 5 ? ` for run ${runIds2.map((id) => `"${id}"`).join(", ")}` : ` for ${runIds2.length} runs (first "${runIds2[0]}")`;
  return payloads.length > 1 ? ` (${payloads.length} messages${runs})` : runs;
}
function describeSendError(error) {
  if (!(error instanceof Error))
    return String(error);
  const code = getTransientTransportCode(error);
  return `${error.name}: ${error.message}${code ? ` (${code})` : ""}`;
}
function sendRetryLogging(queueName, payloads) {
  const subject = sendRetrySubject(payloads);
  return {
    onRetry: (error, attempt, delayMs) => console.warn(`[workflow] Queue send to "${queueName}"${subject} failed on attempt ${attempt}; re-sending in ${delayMs}ms: ${describeSendError(error)}`),
    onExhausted: (error, attempts) => console.error(`[workflow] Queue send to "${queueName}"${subject} still failed after ${attempts} attempts: ${describeSendError(error)}`)
  };
}
function logHandoffOutcome(messageId, outcome) {
  const line = `[workflow] Handoff of message "${messageId}": ${outcome ?? "unreported"}`;
  if (outcome === "limit_reached") {
    console.warn(`${line}; the queue's handoff bound for this message is reached, so further handoffs count as attempts`);
  } else if (outcome === "not_immediate") {
    console.info(`${line}; redelivered as an ordinary reschedule`);
  } else {
    console.debug(line);
  }
}
var MAX_COALESCED_RERUNS = 32;
function isLastCoalescedRerun(metadata) {
  return (metadata.experimental_coalesced?.rerun ?? 0) >= MAX_COALESCED_RERUNS;
}
var MAX_REDELIVERY_DELAY_SECONDS = 900;
var HANDLER_ERROR_RETRY_AFTER_SECONDS = 1;
var HANDLER_ERROR_MAX_RETRY_AFTER_SECONDS = MAX_REDELIVERY_DELAY_SECONDS;
var HANDLER_ERROR_RETRY_JITTER_RATIO = 0.25;
function getErrorRetryAfterSeconds(error) {
  if (typeof error !== "object" || error === null)
    return void 0;
  const retryAfter = error.retryAfter;
  if (typeof retryAfter !== "number" || !Number.isFinite(retryAfter) || retryAfter <= 0) {
    return void 0;
  }
  return Math.min(Math.ceil(retryAfter), HANDLER_ERROR_MAX_RETRY_AFTER_SECONDS);
}
function getHandlerErrorRetryAfterSeconds(error, deliveryCount) {
  const backoffSeconds = Math.min(Math.max(HANDLER_ERROR_RETRY_AFTER_SECONDS, 2 ** (deliveryCount - 1)), HANDLER_ERROR_MAX_RETRY_AFTER_SECONDS);
  const jitterSeconds = Math.floor(Math.random() * (Math.ceil(backoffSeconds * HANDLER_ERROR_RETRY_JITTER_RATIO) + 1));
  const jitteredBackoffSeconds = Math.max(HANDLER_ERROR_RETRY_AFTER_SECONDS, backoffSeconds - jitterSeconds);
  return Math.max(jitteredBackoffSeconds, getErrorRetryAfterSeconds(error) ?? HANDLER_ERROR_RETRY_AFTER_SECONDS);
}
var FALLBACK_REGION = "iad1";
function getRunIdFromPayload(payload) {
  if ("runId" in payload && typeof payload.runId === "string") {
    return payload.runId;
  }
  return void 0;
}
function getWorkflowNameFromQueueName(queueName) {
  try {
    return parseQueueName(queueName).id;
  } catch {
    return void 0;
  }
}
var wsEventsChannelForInvocation = (runId, workflowName, config) => {
  let claim;
  return {
    /**
     * Unawaited and failure-proof: callers treat the handshake as free. The
     * refcount therefore rises a microtask late, so a write racing the import
     * finds no channel and goes over HTTP: one frame, not the invocation,
     * since `close` awaits this same promise and so cannot release ahead of
     * the claim it is releasing.
     */
    open() {
      if (!runId || !isWsEventsTransportEnabledForWorkflow(workflowName)) {
        return;
      }
      claim = import("./ws-transport-LIEQNOE7.mjs").then(({ openWsChannel: openWsChannel2 }) => openWsChannel2(runId, config, { workflowName })).catch(() => void 0);
    },
    /**
     * Awaited, unlike the open: work scheduled after the handler returns is not
     * guaranteed to run, and an open socket is not `unref`'d, so skipping this
     * stops the process exiting and keeps a server invocation pinned.
     *
     * Releases the claim the open returned rather than re-resolving the run,
     * which is what keeps a channel this invocation never opened (a later
     * invocation's, registered under the same URL after ours was evicted) out
     * of reach of our release.
     */
    async close() {
      const release2 = await claim;
      release2?.();
    }
  };
};
var RUN_ID_PREFIX = "wrun_";
function regionFromTaggedRunId(runId) {
  if (!runId)
    return void 0;
  const ulid = runId.startsWith(RUN_ID_PREFIX) ? runId.slice(RUN_ID_PREFIX.length) : runId;
  try {
    const decoded = decode2(ulid);
    if (!decoded.tagged)
      return void 0;
    if (decoded.regionId === REGION_IDS.unknown)
      return void 0;
    return decoded.region ?? void 0;
  } catch {
    return void 0;
  }
}
function resolveTargetRegion(payload, opts) {
  if (isKnownRegionCode(opts?.region))
    return opts.region;
  const fromRunId = regionFromTaggedRunId(getRunIdFromPayload(payload));
  if (fromRunId)
    return fromRunId;
  const fromEnv = process.env.VERCEL_REGION;
  if (isKnownRegionCode(fromEnv))
    return fromEnv;
  return FALLBACK_REGION;
}
function getHeadersFromPayload(payload) {
  const headers = {};
  if ("runId" in payload && typeof payload.runId === "string") {
    headers["x-vercel-workflow-run-id"] = payload.runId;
  }
  if ("stepId" in payload && typeof payload.stepId === "string") {
    headers["x-vercel-workflow-step-id"] = payload.stepId;
  }
  return Object.keys(headers).length > 0 ? headers : void 0;
}
var FLOW_TOPIC_PATTERN = /^__([a-z][a-z0-9]*_)?wkf_workflow_/;
function concurrencyKeyOf(queueName, payload) {
  if (!FLOW_TOPIC_PATTERN.test(queueName))
    return void 0;
  if (!isSingleOrchestratorMessage(payload))
    return void 0;
  return orchestratorRunIdOf(payload);
}
var HOLD_CONSUMER_GROUP = "default";
var CONSUMER_GROUP_PATTERN = /^[A-Za-z0-9_-]+$/;
var MIN_HOLD_VISIBILITY_SECONDS = 30;
var MAX_HOLD_VISIBILITY_SECONDS = 3600;
function resolveHoldOptions(opts, lifetime) {
  const requestedHold = opts?.experimental_hold;
  if (!requestedHold)
    return void 0;
  const hold = requestedHold === true ? {} : requestedHold;
  if (lifetime.delaySeconds !== void 0) {
    throw new TypeError("experimental_hold cannot be combined with delaySeconds: a held message runs in the process that sent it, now");
  }
  const consumerGroup = hold.consumerGroup ?? HOLD_CONSUMER_GROUP;
  if (!CONSUMER_GROUP_PATTERN.test(consumerGroup)) {
    throw new TypeError(`experimental_hold.consumerGroup must match ${CONSUMER_GROUP_PATTERN}: "${consumerGroup}"`);
  }
  const requested = hold.visibilityTimeoutSeconds;
  if (requested === void 0 || !Number.isFinite(requested)) {
    return { consumerGroup };
  }
  const ceiling = Math.min(MAX_HOLD_VISIBILITY_SECONDS, lifetime.retentionSeconds ?? DEFAULT_MESSAGE_RETENTION_SECONDS);
  return {
    consumerGroup,
    visibilityTimeoutSeconds: Math.min(Math.max(Math.ceil(requested), MIN_HOLD_VISIBILITY_SECONDS), ceiling)
  };
}
function createQueue(config) {
  const { baseUrl, usingProxy } = getHttpUrl(config);
  const headers = getHeaders(config, { usingProxy });
  const cborTransport = new CborTransport();
  const jsonTransport = new JsonTransport2();
  const dualTransport = new DualTransport();
  const clientOptions = {
    dispatcher: getQueueDispatcher(config),
    transport: dualTransport,
    ...usingProxy && {
      // final path will be /queues-proxy/api/v3/topic/...
      // and the proxy will strip the /queues-proxy prefix before forwarding to VQS
      resolveBaseUrl: () => new URL(`${baseUrl}/queues-proxy`),
      token: config?.token
    },
    headers: Object.fromEntries(headers.entries())
  };
  const prepareSend = (queueName, payload, opts) => {
    const deploymentId = opts?.deploymentId ?? process.env.VERCEL_DEPLOYMENT_ID;
    if (!deploymentId) {
      throw new Error(`${missingDeploymentIdMessage("Enqueuing a workflow message")} Callers outside a deployment can instead pass an explicit deploymentId in options.`);
    }
    const useCbor = (opts?.specVersion ?? SPEC_VERSION_CURRENT) >= SPEC_VERSION_SUPPORTS_CBOR_QUEUE_TRANSPORT;
    const region = resolveTargetRegion(payload, opts);
    const topic = queueName.replace(/[^A-Za-z0-9-_]/g, "-");
    const concurrencyKey = concurrencyKeyOf(queueName, payload);
    return {
      deploymentId,
      useCbor,
      region,
      topic,
      // The CborTransport handles CBOR encoding inside serialize(),
      // preserving Uint8Array values (workflow input in specVersion >= 2).
      wrapper: {
        payload,
        // The queue name the message was sent to: the handler dispatches by
        // it, and a re-enqueue sends to it again.
        queueName,
        // Store deploymentId in the message so it can be preserved when re-enqueueing
        deploymentId: opts?.deploymentId
      },
      sendOptions: {
        // Set on a step's execution message and on a wait's timer; a wake
        // carries none (see `QueueOptions.idempotencyKey`). Passed through
        // as given.
        idempotencyKey: opts?.idempotencyKey,
        ...concurrencyKey !== void 0 && {
          experimental_concurrencyKey: concurrencyKey
        },
        ...resolveMessageLifetime(opts),
        headers: {
          ...getHeadersFromPayload(payload),
          ...opts?.headers
        }
      }
    };
  };
  const clientFor = (route) => new QueueClient({
    ...clientOptions,
    // When sending through the api.vercel.com proxy, the fixed
    // `resolveBaseUrl` above replaces the queue SDK's own
    // region -> `<region>.vercel-queue.com` base-URL resolution, so
    // the per-send resolved region must travel as a header instead:
    // the proxy forwards the send to that region's VQS dataplane
    // host when `x-vercel-queue-region` is present (vercel/api#79056).
    ...usingProxy && {
      headers: {
        ...clientOptions.headers,
        "x-vercel-queue-region": route.region
      }
    },
    region: route.region,
    deploymentId: route.deploymentId,
    transport: route.useCbor ? cborTransport : jsonTransport
  });
  const queue = async (queueName, payload, opts) => {
    const prepared = prepareSend(queueName, payload, opts);
    const client = clientFor(prepared);
    const resolvedHold = resolveHoldOptions(opts, prepared.sendOptions);
    const pinnedElsewhere = resolvedHold !== void 0 && prepared.deploymentId !== process.env.VERCEL_DEPLOYMENT_ID;
    const hold = pinnedElsewhere ? void 0 : resolvedHold;
    if (hold)
      observeHandoffOutcomes(client);
    const sent = await withQueueSendRetry(() => client.send(prepared.topic, prepared.wrapper, {
      ...prepared.sendOptions,
      ...hold && { experimental_hold: hold }
    }), sendRetryLogging(queueName, [payload]));
    const { messageId, experimental_held, experimental_notHeld } = sent;
    let holdResult;
    if (experimental_held) {
      holdResult = {
        status: "held",
        messageId: MessageId.parse(experimental_held.messageId),
        leaseExpiresAt: experimental_held.leaseExpiresAt,
        // The held message goes through the same callback and retry
        // directives as a pushed delivery of it (`createQueueHandler`), so a
        // `{ timeoutSeconds }` result, a handoff and a rejection mean what
        // they mean there. Under an invocation context like a pushed
        // delivery's, so its coalesced re-runs share one inline budget: the
        // enclosing delivery's when it is consumed inside one, else one that
        // starts now.
        consume: (handler) => invocationStorage.run(invocationStorage.getStore() ?? {
          collectStepIds: false,
          requestId: void 0,
          stepIds: /* @__PURE__ */ new Set(),
          startedAt: Date.now()
        }, () => experimental_held.consume(deliveryCallback(handler), deliveryOptions)),
        release: (delaySeconds) => experimental_held.release(delaySeconds)
      };
    } else if (experimental_notHeld || pinnedElsewhere) {
      holdResult = {
        status: "not_held",
        reason: experimental_notHeld?.reason ?? "unsupported"
      };
    }
    return {
      // messageId may be null when the queue fails over to a different region:
      // the event is ingested but the responding region cannot return an ID.
      messageId: messageId ? MessageId.parse(messageId) : null,
      ...holdResult && { experimental_hold: holdResult }
    };
  };
  const queueBatch = async (queueName, messages) => {
    const results = new Array(messages.length);
    if (messages.length === 0)
      return results;
    const traceHeaders = isQueueTracePropagationDisabled() ? {} : await getTraceContextHeaders();
    const groups = /* @__PURE__ */ new Map();
    for (const [index, entry] of messages.entries()) {
      const prepared = prepareSend(queueName, entry.message, entry.opts);
      const key = `${prepared.region}\0${prepared.deploymentId}\0${prepared.useCbor}\0${prepared.topic}`;
      const group = groups.get(key) ?? {
        route: prepared,
        entries: []
      };
      group.entries.push({
        index,
        topic: prepared.topic,
        payload: entry.message,
        message: {
          payload: prepared.wrapper,
          ...prepared.sendOptions,
          // Trace headers last, matching the single send: the SDK injects
          // after it has applied the caller's `opts.headers`.
          headers: { ...prepared.sendOptions.headers, ...traceHeaders }
        }
      });
      groups.set(key, group);
    }
    await Promise.all([...groups.values()].map(async ({ route, entries }) => {
      const client = clientFor(route);
      for (let offset = 0; offset < entries.length; offset += MAX_QUEUE_SEND_BATCH) {
        const chunk = entries.slice(offset, offset + MAX_QUEUE_SEND_BATCH);
        const sent = await withQueueSendRetry(() => client.sendBatch(
          // biome-ignore lint/style/noNonNullAssertion: chunks are non-empty
          chunk[0].topic,
          chunk.map((entry) => entry.message)
        ), sendRetryLogging(queueName, chunk.map((entry) => entry.payload)));
        for (const [position, entry] of chunk.entries()) {
          results[entry.index] = toBatchResult(sent[position]);
        }
      }
    }));
    return results;
  };
  const deliveryCallback = (handler) => async (message, metadata) => {
    if (!message || !metadata) {
      return;
    }
    const invocation = invocationStorage.getStore();
    const requestId = invocation?.requestId;
    const { payload, queueName, deploymentId } = MessageWrapper.parse(message);
    const wsEvents = wsEventsChannelForInvocation(getRunIdFromPayload(payload), getWorkflowNameFromQueueName(queueName), config);
    const collectStepIds = !("stepId" in payload && typeof payload.stepId === "string");
    wsEvents.open();
    try {
      const runHandler = () => handler(payload, {
        queueName,
        // Stable across redeliveries of one message, including the
        // ones a `{ timeoutSeconds }` result asks for below.
        messageId: MessageId.parse(metadata.messageId),
        // A handed-off delivery is not an attempt (see
        // `RedeliverSameMessage`), and neither is a coalesced re-run.
        attempt: Math.max(1, metadata.deliveryCount - (metadata.experimental_handoffCount ?? 0)),
        // A coalesced re-run reports the next count: it must read the
        // log, as a redelivery does (`Queue.createQueueHandler`).
        deliveryCount: metadata.deliveryCount + (metadata.experimental_coalesced?.rerun ?? 0),
        createdAt: metadata.createdAt,
        requestId,
        ...invocation && { invocationStartedAt: invocation.startedAt }
      });
      const result = await (invocation ? invocationStorage.run({ ...invocation, collectStepIds }, runHandler) : runHandler());
      const rotateIfDue = async () => {
        if ("invoke" in payload && payload.invoke === true)
          return false;
        const rotation = orchestratorMessageRotation(metadata);
        const continuation = rotation === void 0 ? void 0 : singleOrchestratorContinuationPayload(payload);
        if (rotation === void 0 || continuation === void 0) {
          return false;
        }
        await queue(queueName, continuation, {
          deploymentId,
          delaySeconds: ORCHESTRATOR_ROTATION_DELAY_SECONDS,
          specVersion: continuation.runSpecVersion
        });
        console.info(`[workflow] Continuing run "${getRunIdFromPayload(payload)}" on a new message instead of handing off message "${metadata.messageId}" (${rotation}; handoffs: ${metadata.experimental_handoffCount ?? 0})`);
        return true;
      };
      if (isLastCoalescedRerun(metadata) && !(typeof result === "object" && result !== null && "timeoutSeconds" in result && typeof result.timeoutSeconds === "number") && await rotateIfDue()) {
        return;
      }
      if (!("invoke" in payload && payload.invoke === true) && typeof result === "object" && result !== null && "timeoutSeconds" in result && typeof result.timeoutSeconds === "number") {
        if (!isSingleOrchestratorMessage(payload)) {
          const delaySeconds = result.timeoutSeconds > 0 ? Math.min(result.timeoutSeconds, MAX_DELAY_SECONDS) : void 0;
          await queue(queueName, payload, { deploymentId, delaySeconds });
          return;
        }
        const afterSeconds = Number.isFinite(result.timeoutSeconds) ? Math.max(0, Math.ceil(result.timeoutSeconds)) : MAX_REDELIVERY_DELAY_SECONDS;
        if (afterSeconds === 0 && await rotateIfDue())
          return;
        throw new RedeliverSameMessage(afterSeconds);
      }
    } finally {
      await wsEvents.close();
    }
  };
  const deliveryOptions = {
    // Without an explicit retry directive, @vercel/queue leaves failed
    // handler messages invisible until the default 300s visibility timeout
    // expires. Start retrying after 1s, then back off by delivery count
    // with jitter so an outage or poison message cannot hot-loop or
    // redrive in lockstep. Workflow handlers are event-sourced and must
    // remain idempotent because queue retries can happen close together.
    experimental_maxCoalescedReruns: MAX_COALESCED_RERUNS,
    retry: (error, { messageId, deliveryCount }) => {
      if (error instanceof RedeliverSameMessage) {
        return error.handoff ? { afterSeconds: 0, experimental_handoff: true } : { afterSeconds: error.afterSeconds };
      }
      if (error instanceof ConcurrencyCoalescedPendingError) {
        console.debug(`[workflow] Handing off message "${messageId}" with coalesced messages still pending after ${MAX_COALESCED_RERUNS} re-runs (delivery ${deliveryCount})`);
        return { afterSeconds: 0, experimental_handoff: true };
      }
      const afterSeconds = getHandlerErrorRetryAfterSeconds(error, deliveryCount);
      console.error(`[workflow] Queue handler failed for message "${messageId}" on delivery attempt ${deliveryCount}; retrying in ${afterSeconds}s:`, error);
      return { afterSeconds };
    }
  };
  const createQueueHandler = (_prefix, handler) => {
    const client = new QueueClient(clientOptions);
    observeHandoffOutcomes(client);
    const vqsHandler = client.handleCallback(deliveryCallback(handler), deliveryOptions);
    return async (req) => {
      const rawId = req.headers.get("x-vercel-id");
      const requestId = rawId?.trim() || void 0;
      const invocation = {
        collectStepIds: false,
        requestId,
        stepIds: /* @__PURE__ */ new Set(),
        startedAt: Date.now()
      };
      const response = await invocationStorage.run(invocation, () => vqsHandler(req));
      return attachStepIds(response, invocation);
    };
  };
  const getDeploymentId = async () => {
    const deploymentId = process.env.VERCEL_DEPLOYMENT_ID;
    if (!deploymentId) {
      throw new Error(missingDeploymentIdMessage("Starting a workflow run"));
    }
    return deploymentId;
  };
  const isDeploymentUnavailableError = (error) => error instanceof ConsumerDiscoveryError;
  return {
    // The runtime does not check deliveries with a key, because two layers
    // protect the route: only Vercel Queues can trigger it, and the handler
    // takes a message ID and retrieves and leases the message through the
    // queue, so a request cannot carry its own payload. Do not copy 'skip'
    // into a World that lacks either layer.
    queueAuthMode: "skip",
    queue,
    queueBatch,
    createQueueHandler,
    getDeploymentId,
    isDeploymentUnavailableError
  };
}

// node_modules/.bun/@workflow+world-vercel@5.6.1+fd0131cfa2565288/node_modules/@workflow/world-vercel/dist/resolve-latest-deployment.js
var import_oidc2 = __toESM(require_dist(), 1);
var ResolveLatestDeploymentResponseSchema = object({
  id: string()
});
var ListDeploymentsResponseSchema = object({
  deployments: array(object({ uid: string() }))
});
async function resolveDeploymentIdentityToken(config) {
  if (config?.token)
    return config.token;
  if (process.env.VERCEL === "1") {
    const oidcToken = await (0, import_oidc2.getVercelOidcToken)().catch(() => null);
    if (oidcToken)
      return oidcToken;
  }
  return resolveVercelApiToken(config);
}
async function findSourceDeployment(projectId, config, token) {
  const environment = config?.projectConfig?.environment || "production";
  const teamId = config?.projectConfig?.teamId;
  const branch = environment === "preview" ? config?.projectConfig?.gitBranch : void 0;
  if (environment === "preview" && !branch) {
    throw new Error("Cannot resolve the latest preview deployment outside a deployment without a git branch. Set `projectConfig.gitBranch` (the CLI takes it from `--branch` or the current git branch), or pass a concrete deployment ID.");
  }
  const params = new URLSearchParams({
    projectId,
    target: environment,
    limit: "1",
    state: "READY"
  });
  if (branch)
    params.set("branch", branch);
  if (teamId)
    params.set("teamId", teamId);
  const url = `https://api.vercel.com/v6/deployments?${params}`;
  const response = await instrumentedFetch({
    method: "GET",
    url,
    headers: new Headers({ Authorization: `Bearer ${token}` }),
    dispatcher: getDispatcher(config),
    peerService: "vercel-api",
    timeoutMs: null,
    buildError: async (res) => {
      const body = await res.text().catch(() => "");
      return new Error(`Failed to list ${environment} deployments of project ${projectId}: HTTP ${res.status} ${res.statusText}${body ? ` \u2014 ${body}` : ""}`);
    }
  });
  const result = ListDeploymentsResponseSchema.safeParse(await response.json());
  if (!result.success) {
    throw new Error(`Invalid response from Vercel API: expected { deployments: { uid: string }[] }. Zod error: ${result.error.message}`);
  }
  const source = result.data.deployments[0];
  if (!source) {
    const where = branch ? ` on branch ${branch}` : "";
    throw new Error(`Cannot resolve the latest deployment: project ${projectId} has no READY ${environment} deployments${where}.`);
  }
  return source.uid;
}
function createResolveLatestDeploymentId(config) {
  return async function resolveLatestDeploymentId() {
    const envDeploymentId = process.env.VERCEL_DEPLOYMENT_ID;
    const projectId = config?.projectConfig?.projectId;
    if (!envDeploymentId && !projectId) {
      throw new Error(missingDeploymentIdMessage("Resolving the latest deployment for deploymentId: 'latest'"));
    }
    const token = await resolveDeploymentIdentityToken(config);
    if (!token) {
      throw new Error("Cannot resolve latest deployment: no OIDC token or VERCEL_TOKEN available");
    }
    const currentDeploymentId = envDeploymentId || await findSourceDeployment(projectId, config, token);
    const teamId = config?.projectConfig?.teamId;
    const query = teamId ? `?${new URLSearchParams({ teamId })}` : "";
    const url = `https://api.vercel.com/v1/workflow/resolve-latest-deployment/${encodeURIComponent(currentDeploymentId)}${query}`;
    const response = await instrumentedFetch({
      method: "GET",
      url,
      headers: new Headers({ Authorization: `Bearer ${token}` }),
      dispatcher: getDispatcher(config),
      peerService: "vercel-api",
      // Preserve the prior no-timeout behavior for this Vercel-API call; the
      // shared RetryAgent still handles transient/5xx retries.
      timeoutMs: null,
      buildError: async (res) => {
        let body;
        try {
          body = await res.text();
        } catch {
          body = "<unable to read response body>";
        }
        const hint = res.status === 404 ? ". The deployment exists but was not visible to the identity this request authenticated as, which means the request resolved to a different team. Set the World's `projectConfig.teamId` to scope it explicitly." : "";
        return new Error(`Failed to resolve latest deployment for ${currentDeploymentId}: HTTP ${res.status} ${res.statusText}${body ? ` \u2014 ${body}` : ""}${hint}`);
      }
    });
    const data = await response.json();
    const result = ResolveLatestDeploymentResponseSchema.safeParse(data);
    if (!result.success) {
      throw new Error(`Invalid response from Vercel API: expected { id: string }. Zod error: ${result.error.message}`);
    }
    return result.data.id;
  };
}

// node_modules/.bun/@workflow+world-vercel@5.6.1+fd0131cfa2565288/node_modules/@workflow/world-vercel/dist/events-v4.js
import assert2 from "node:assert/strict";

// node_modules/.bun/@workflow+world-vercel@5.6.1+fd0131cfa2565288/node_modules/@workflow/world-vercel/dist/serialized-data.js
var FORMAT_PREFIX_LENGTH = 4;
var DEVALUE_FORMAT_PREFIX = "devl";
var ENCRYPTED_FORMAT_PREFIX = "encr";
var GZIP_FORMAT_PREFIX = "gzip";
var ZSTD_FORMAT_PREFIX = "zstd";
var formatDecoder = new TextDecoder();
var SERIALIZED_DATA_FORMAT_PREFIXES = /* @__PURE__ */ new Set([
  DEVALUE_FORMAT_PREFIX,
  ENCRYPTED_FORMAT_PREFIX,
  GZIP_FORMAT_PREFIX,
  ZSTD_FORMAT_PREFIX
]);
function getNodeZlib() {
  try {
    return globalThis.process?.getBuiltinModule?.("node:zlib");
  } catch {
    return void 0;
  }
}
function peekFormatPrefix(value) {
  if (!(value instanceof Uint8Array) || value.byteLength < FORMAT_PREFIX_LENGTH) {
    return null;
  }
  return formatDecoder.decode(value.subarray(0, FORMAT_PREFIX_LENGTH));
}
function hasSerializedDataFormatPrefix(value) {
  const format = peekFormatPrefix(value);
  return format !== null && SERIALIZED_DATA_FORMAT_PREFIXES.has(format);
}
function decompress(format, payload) {
  const zlib = getNodeZlib();
  const decompress2 = format === ZSTD_FORMAT_PREFIX ? zlib?.zstdDecompressSync : zlib?.gunzipSync;
  if (!decompress2) {
    throw new WorkflowWorldError(`Received ${format}-compressed workflow data, but this Node.js runtime does not support ${format} decompression. Use a compatible Node.js runtime or request unresolved data.`);
  }
  return new Uint8Array(decompress2(payload));
}
function normalizeSerializedData(value) {
  const format = peekFormatPrefix(value);
  if (format !== ZSTD_FORMAT_PREFIX && format !== GZIP_FORMAT_PREFIX) {
    return value;
  }
  const bytes = value;
  return decompress(format, bytes.subarray(FORMAT_PREFIX_LENGTH));
}
function normalizeDynamicWorkflowCode(value) {
  try {
    return normalizeSerializedData(value);
  } catch (cause) {
    if (WorkflowWorldError.is(cause))
      throw cause;
    throw new WorkflowWorldError("Stored dynamic workflow code could not be decompressed.", { code: "WORLD_CONTRACT_ERROR", cause });
  }
}
function normalizeWorkflowRunData(run) {
  return {
    ...run,
    input: normalizeSerializedData(run.input),
    output: normalizeSerializedData(run.output),
    error: normalizeSerializedData(run.error),
    // A dynamic run's workflow code is a run payload like the others, so it
    // can carry a compression wrapper and gets unwrapped the same way. Only
    // reachable when encryption is off — with it on, the outermost prefix is
    // `encr` and unwrapping happens after decryption instead. Absent stays
    // absent, so a run without code does not gain the key.
    ...run.dynamicWorkflowCode !== void 0 ? {
      dynamicWorkflowCode: normalizeDynamicWorkflowCode(run.dynamicWorkflowCode)
    } : {}
  };
}
function normalizeStepData(step) {
  return {
    ...step,
    input: normalizeSerializedData(step.input),
    output: normalizeSerializedData(step.output),
    error: normalizeSerializedData(step.error)
  };
}
function normalizeHookData(hook) {
  return {
    ...hook,
    metadata: normalizeSerializedData(hook.metadata)
  };
}

// node_modules/.bun/@workflow+world-vercel@5.6.1+fd0131cfa2565288/node_modules/@workflow/world-vercel/dist/steps.js
var StepWireSchema = StepSchema.omit({
  error: true
}).extend({
  error: external_exports.union([SerializedDataSchema, external_exports.any()]).optional(),
  errorRef: external_exports.any().optional()
});
var StepWireWithRefsSchema = StepWireSchema.omit({
  input: true,
  output: true
}).extend({
  // We discard the results of the refs, so we don't care about the type here
  inputRef: external_exports.any().optional(),
  outputRef: external_exports.any().optional(),
  input: external_exports.instanceof(Uint8Array).optional(),
  output: external_exports.instanceof(Uint8Array).optional()
});
function deserializeStep(wireStep) {
  const { error, errorRef, ...rest } = wireStep;
  const result = { ...rest };
  const errorSource = error ?? errorRef;
  if (errorSource !== void 0 && errorSource !== null) {
    result.error = errorSource;
  }
  return result;
}
function filterStepData(step, resolveData) {
  if (resolveData === "none") {
    const { inputRef: _inputRef, outputRef: _outputRef, ...rest } = step;
    const deserialized = normalizeStepData(deserializeStep(rest));
    return {
      ...deserialized,
      input: void 0,
      output: void 0
    };
  }
  return normalizeStepData(deserializeStep(step));
}
async function listWorkflowRunSteps(params, config) {
  const { runId, pagination, resolveData = DEFAULT_RESOLVE_DATA_OPTION } = params;
  const searchParams = new URLSearchParams();
  if (pagination?.cursor)
    searchParams.set("cursor", pagination.cursor);
  if (pagination?.limit)
    searchParams.set("limit", pagination.limit.toString());
  if (pagination?.sortOrder)
    searchParams.set("sortOrder", pagination.sortOrder);
  const remoteRefBehavior = resolveData === "none" ? "lazy" : "resolve";
  searchParams.set("remoteRefBehavior", remoteRefBehavior);
  const queryString = searchParams.toString();
  const endpoint = `/v2/runs/${encodeURIComponent(runId)}/steps${queryString ? `?${queryString}` : ""}`;
  const response = await makeRequest({
    endpoint,
    options: { method: "GET" },
    config,
    schema: PaginatedResponseSchema(remoteRefBehavior === "lazy" ? StepWireWithRefsSchema : StepWireSchema)
  });
  return {
    ...response,
    data: response.data.map((step) => filterStepData(step, resolveData))
  };
}
async function getStep(runId, stepId, params, config) {
  const resolveData = params?.resolveData ?? DEFAULT_RESOLVE_DATA_OPTION;
  const remoteRefBehavior = resolveData === "none" ? "lazy" : "resolve";
  const searchParams = new URLSearchParams();
  searchParams.set("remoteRefBehavior", remoteRefBehavior);
  const queryString = searchParams.toString();
  const endpoint = `/v2/runs/${encodeURIComponent(runId)}/steps/${encodeURIComponent(stepId)}${queryString ? `?${queryString}` : ""}`;
  const step = await makeRequest({
    endpoint,
    options: { method: "GET" },
    config,
    schema: remoteRefBehavior === "lazy" ? StepWireWithRefsSchema : StepWireSchema
  });
  return filterStepData(step, resolveData);
}

// node_modules/.bun/@workflow+world-vercel@5.6.1+fd0131cfa2565288/node_modules/@workflow/world-vercel/dist/events-v4.js
async function fetchV4(url, init, config, opName, attributes) {
  const dispatcher = getEventsDispatcher(config);
  const response = await instrumentedFetch({
    method: init.method,
    url,
    headers: init.headers,
    body: init.body,
    dispatcher,
    attributes,
    // Repeated transport failures retire the shared events pool and the next
    // request builds a fresh one. undici keeps a black-holed HTTP/2 session in
    // service indefinitely, so without this every request routed onto it fails
    // until the compute instance is recycled. See noteEventsTransportOutcome.
    onTransportOutcome: (error) => noteEventsTransportOutcome(dispatcher, error),
    deferTransportSuccessUntilBody: true,
    timeoutMs: null,
    signal: init.signal,
    transportErrorCode: "STREAM_ERROR",
    logLabel: opName,
    // Read the body as bytes, not text: a CBOR error body (the fence 412
    // carries event payloads back) does not survive a UTF-8 decode.
    buildError: async (response2) => errorFromV4Response(response2.status, headersToRecord(response2.headers), new Uint8Array(await response2.arrayBuffer()), opName, url)
  });
  if (!response.body) {
    noteEventsTransportOutcome(dispatcher);
    return response;
  }
  const reader = response.body.getReader();
  const body = new ReadableStream({
    async pull(controller) {
      try {
        const chunk = await reader.read();
        if (chunk.done) {
          noteEventsTransportOutcome(dispatcher);
          controller.close();
        } else {
          controller.enqueue(chunk.value);
        }
      } catch (cause) {
        noteEventsTransportOutcome(dispatcher, cause);
        const transportCode = describeTransportFailure(cause);
        controller.error(transportCode ? new StreamError(`v4 ${opName}: response stream transport failure (${transportCode})`, { cause, url }) : cause);
      }
    },
    cancel(reason) {
      noteEventsTransportOutcome(dispatcher);
      return reader.cancel(reason);
    }
  });
  return new Response(body, {
    status: response.status,
    statusText: response.statusText,
    headers: response.headers
  });
}
var EVENT_ID_HEADER = "x-wf-event-id";
function eventsApiVersion(specVersion, executorSpecVersion) {
  return (specVersion ?? 0) >= SPEC_VERSION_SINGLE_ORCHESTRATOR || (executorSpecVersion ?? 0) >= SPEC_VERSION_SINGLE_ORCHESTRATOR ? "v5" : "v4";
}
var MAX_EVENTS_HEADER = "x-wf-max-events";
function eventsV4Url(baseUrl, input) {
  const apiVersion = eventsApiVersion(input.specVersion, input.executorSpecVersion);
  return `${baseUrl}/${apiVersion}/runs/${encodeURIComponent(input.runId)}/events/${encodeURIComponent(input.eventType)}`;
}
var OMITTED_EVENT_PAYLOAD = /* @__PURE__ */ Symbol("omitted event payload");
var VercelEventWireSchema = external_exports.preprocess((value) => {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return value;
  }
  const event = value;
  const payloadField = typeof event.eventType === "string" ? getEventDataPayloadField(event.eventType) : void 0;
  const eventData = event.eventData;
  if (!payloadField || typeof eventData !== "object" || eventData === null || Array.isArray(eventData) || Object.hasOwn(eventData, payloadField)) {
    return value;
  }
  return {
    ...event,
    eventData: {
      ...eventData,
      [payloadField]: OMITTED_EVENT_PAYLOAD
    }
  };
}, EventSchema).transform((event) => {
  const payloadField = getEventDataPayloadField(event.eventType);
  if (!payloadField || !("eventData" in event))
    return event;
  const eventData = event.eventData;
  if (typeof eventData !== "object" || eventData === null || Array.isArray(eventData) || eventData[payloadField] !== OMITTED_EVENT_PAYLOAD) {
    return event;
  }
  const parsedEventData = { ...eventData };
  delete parsedEventData[payloadField];
  return { ...event, eventData: parsedEventData };
});
var CreateEventV4BodyBaseSchema = external_exports.object({
  event: VercelEventWireSchema,
  run: WorkflowRunSchema.optional(),
  step: StepWireSchema.transform(deserializeStep).optional(),
  hook: HookSchema.optional(),
  wait: WaitSchema.optional(),
  stepCreated: external_exports.literal(true).optional(),
  maxEvents: external_exports.number().int().positive().optional(),
  // Single-orchestrator in-band writes: the skipped-slot report in
  // `events` could not be completed within the backend's request budget.
  reportIncomplete: external_exports.boolean().optional(),
  // Positions the backend allocated for this write, when it reports them
  // (`EventResult.allocated`): what an in-band writer advances its count by.
  // Passed on for a single create answered with this body. A batch's item
  // results reuse this schema, but a batch is one allocation for the whole
  // block and its count is not passed on, nor is one on the streamed
  // `run_started` and `hook_received` preload responses.
  allocated: external_exports.number().int().nonnegative().optional()
});
var CreateEventV4PageSchema = external_exports.union([
  external_exports.object({
    events: external_exports.array(VercelEventWireSchema),
    cursor: external_exports.string().nullable(),
    hasMore: external_exports.boolean()
  }),
  // This schema is always intersected with CreateEventV4BodyBaseSchema.
  // Keep it non-strict so the base response fields remain valid here.
  external_exports.object({
    events: external_exports.undefined().optional(),
    cursor: external_exports.undefined().optional(),
    hasMore: external_exports.undefined().optional()
  })
]);
var CreateEventV4BodySchema = CreateEventV4BodyBaseSchema.and(CreateEventV4PageSchema);
var CreateEventV4BodySchemas = {
  run_created: CreateEventV4BodyBaseSchema.extend({
    run: WorkflowRunSchema
  }).and(CreateEventV4PageSchema),
  run_started: CreateEventV4BodyBaseSchema.extend({
    run: WorkflowRunSchema.and(external_exports.object({ startedAt: external_exports.coerce.date() }))
  }).and(CreateEventV4PageSchema),
  // A single-orchestrator run keeps no step entity, so its `step_started`
  // response carries none. When one is present (an older run), it is a
  // started step and must say when it started.
  step_started: CreateEventV4BodyBaseSchema.extend({
    step: StepWireSchema.extend({
      startedAt: external_exports.coerce.date()
    }).transform((step) => ({
      ...deserializeStep(step),
      startedAt: step.startedAt
    })).optional()
  }).and(CreateEventV4PageSchema),
  run_completed: CreateEventV4BodySchema,
  run_failed: CreateEventV4BodySchema,
  run_cancelled: CreateEventV4BodySchema,
  attr_set: CreateEventV4BodySchema,
  step_created: CreateEventV4BodySchema,
  step_completed: CreateEventV4BodySchema,
  step_failed: CreateEventV4BodySchema,
  step_retrying: CreateEventV4BodySchema,
  hook_created: CreateEventV4BodySchema,
  hook_received: CreateEventV4BodySchema,
  hook_disposed: CreateEventV4BodySchema,
  hook_conflict: CreateEventV4BodySchema,
  wait_created: CreateEventV4BodySchema,
  wait_completed: CreateEventV4BodySchema,
  // Never POSTed by the SDK (server-originated sealed-log filler); present
  // only because the map is exhaustive over EventType.
  noop: CreateEventV4BodySchema
};
var MaxEventsHeaderSchema = external_exports.coerce.number().int().positive();
function maxEventsFromHeaders(headers) {
  const raw = headers.get(MAX_EVENTS_HEADER);
  if (raw === null || !DECIMAL_COUNTER.test(raw))
    return void 0;
  const parsed = MaxEventsHeaderSchema.safeParse(raw);
  return parsed.success ? parsed.data : void 0;
}
var EventLogSnapshotWireSchema = external_exports.object({
  seq: external_exports.number().int().nonnegative(),
  seqInBand: external_exports.number().int().nonnegative()
}).refine(({ seq, seqInBand }) => seqInBand <= seq);
var SNAPSHOT_SEQ_HEADER = "x-wf-snapshot-seq";
var SNAPSHOT_SEQ_IN_BAND_HEADER = "x-wf-snapshot-seq-in-band";
var DECIMAL_COUNTER = /^\d+$/;
function snapshotFromHeaders(headers) {
  const seq = headers.get(SNAPSHOT_SEQ_HEADER);
  const seqInBand = headers.get(SNAPSHOT_SEQ_IN_BAND_HEADER);
  if (seq === null || seqInBand === null || !DECIMAL_COUNTER.test(seq) || !DECIMAL_COUNTER.test(seqInBand)) {
    return void 0;
  }
  const parsed = EventLogSnapshotWireSchema.safeParse({
    seq: Number(seq),
    seqInBand: Number(seqInBand)
  });
  return parsed.success ? parsed.data : void 0;
}
function snapshotFromEnd(snapshot) {
  if (snapshot === void 0)
    return void 0;
  const parsed = EventLogSnapshotWireSchema.safeParse(snapshot);
  return parsed.success ? parsed.data : void 0;
}
var EventStreamEndSchema = external_exports.object({
  _end: external_exports.literal(1),
  next: external_exports.string().optional(),
  hasMore: external_exports.boolean(),
  // Read on its own (`snapshotFromEnd`): a malformed snapshot lists none
  // rather than failing the page.
  snapshot: external_exports.unknown().optional()
});
var EventStreamErrorSchema = external_exports.object({
  _error: external_exports.literal(1),
  code: external_exports.string(),
  message: external_exports.string().optional()
});
var PAYLOAD_MISSING_ERROR_CODE = "payload-missing";
var legacyStructuredErrorEventTypes = /* @__PURE__ */ new Set([
  "run_failed",
  "step_failed",
  "step_retrying"
]);
function decodeLegacyStructuredError(payload) {
  if (hasSerializedDataFormatPrefix(payload))
    return payload;
  try {
    const parsed = StructuredErrorSchema.safeParse(decode(payload.slice()));
    return parsed.success ? parsed.data : payload;
  } catch {
    return payload;
  }
}
function decodeEventFrame({ meta, body }) {
  const eventType = EventTypeSchema.parse(meta.eventType);
  if (body.byteLength === 0)
    return VercelEventWireSchema.parse(meta);
  const payloadField = getEventDataPayloadField(eventType);
  assert2(payloadField, `Event type ${eventType} cannot carry a payload body`);
  assert2(meta.eventData && typeof meta.eventData === "object");
  return VercelEventWireSchema.parse({
    ...meta,
    eventData: {
      ...meta.eventData,
      [payloadField]: legacyStructuredErrorEventTypes.has(eventType) ? decodeLegacyStructuredError(body) : body
    }
  });
}
function buildPostFrameMeta(input) {
  const meta = {
    eventType: input.eventType,
    specVersion: input.specVersion
  };
  if (input.executorSpecVersion !== void 0) {
    meta.executorSpecVersion = input.executorSpecVersion;
  }
  if (input.correlationId !== void 0)
    meta.correlationId = input.correlationId;
  if (input.vercelId !== void 0)
    meta.vercelId = input.vercelId;
  if (input.computeInstanceId !== void 0)
    meta.computeInstanceId = input.computeInstanceId;
  if (input.stepCreatedAt !== void 0) {
    meta.stepCreatedAt = input.stepCreatedAt;
  }
  if (input.occurredAt !== void 0)
    meta.occurredAt = input.occurredAt;
  if (input.remoteRefBehavior !== void 0) {
    meta.remoteRefBehavior = input.remoteRefBehavior;
  }
  if (input.eventsRemoteRefBehavior !== void 0) {
    meta.eventsRemoteRefBehavior = input.eventsRemoteRefBehavior;
  }
  if (input.deploymentId !== void 0)
    meta.deploymentId = input.deploymentId;
  if (input.workflowName !== void 0)
    meta.workflowName = input.workflowName;
  if (input.stepName !== void 0)
    meta.stepName = input.stepName;
  if (input.attempt !== void 0)
    meta.attempt = input.attempt;
  if (input.resumeAt !== void 0)
    meta.resumeAt = input.resumeAt;
  if (input.retryAfter !== void 0)
    meta.retryAfter = input.retryAfter;
  if (input.hookToken !== void 0)
    meta.hookToken = input.hookToken;
  if (input.hookTokenRetentionUntil !== void 0) {
    meta.hookTokenRetentionUntil = input.hookTokenRetentionUntil;
  }
  if (input.hookIsWebhook !== void 0)
    meta.hookIsWebhook = input.hookIsWebhook;
  if (input.hookIsSystem !== void 0)
    meta.hookIsSystem = input.hookIsSystem;
  if (input.hookForce !== void 0)
    meta.hookForce = input.hookForce;
  if (input.resumeId !== void 0)
    meta.resumeId = input.resumeId;
  if (input.errorCode !== void 0)
    meta.errorCode = input.errorCode;
  if (input.cancelReason !== void 0)
    meta.cancelReason = input.cancelReason;
  if (input.ownerMessageId !== void 0) {
    meta.ownerMessageId = input.ownerMessageId;
  }
  if (input.executionContext !== void 0) {
    meta.executionContext = input.executionContext;
  }
  if (input.attributes !== void 0)
    meta.attributes = input.attributes;
  if (input.startHook !== void 0)
    meta.startHook = input.startHook;
  if (input.changes !== void 0)
    meta.changes = input.changes;
  if (input.writer !== void 0)
    meta.writer = input.writer;
  if (input.allowReservedAttributes !== void 0) {
    meta.allowReservedAttributes = input.allowReservedAttributes;
  }
  if (input.encryptionPublicKey !== void 0) {
    meta.encryptionPublicKey = input.encryptionPublicKey;
  }
  if (input.dynamicWorkflowCode !== void 0) {
    meta.dynamicWorkflowCode = input.dynamicWorkflowCode;
  }
  if (input.dynamicWorkflowCodeRef !== void 0) {
    meta.dynamicWorkflowCodeRef = input.dynamicWorkflowCodeRef;
  }
  if (input.ttfs !== void 0)
    meta.ttfs = input.ttfs;
  if (input.stso !== void 0)
    meta.stso = input.stso;
  if (input.stepCount !== void 0)
    meta.stepCount = input.stepCount;
  if (input.eventCount !== void 0)
    meta.eventCount = input.eventCount;
  if (input.rsfs !== void 0)
    meta.rsfs = input.rsfs;
  if (input.finalSchedulingReplay !== void 0) {
    meta.finalSchedulingReplay = input.finalSchedulingReplay;
  }
  if (input.optimizations !== void 0) {
    meta.optimizations = input.optimizations;
  }
  if (input.sinceCursor !== void 0)
    meta.sinceCursor = input.sinceCursor;
  if (input.skipPreload)
    meta.skipPreload = true;
  if (input.maxSlot !== void 0)
    meta.maxSlot = input.maxSlot;
  if (input.replayDivergenceCount !== void 0) {
    meta.replayDivergenceCount = input.replayDivergenceCount;
  }
  if (input.resumePayloadDigest !== void 0) {
    meta.resumePayloadDigest = input.resumePayloadDigest;
  }
  if (input.viaStepDispatch !== void 0) {
    meta.viaStepDispatch = input.viaStepDispatch;
  }
  if (input.inBand !== void 0)
    meta.inBand = input.inBand;
  if (input.expectedSeqInBand !== void 0) {
    meta.expectedSeqInBand = input.expectedSeqInBand;
  }
  if (input.inline !== void 0)
    meta.inline = input.inline;
  if (input.creatorMessageId !== void 0) {
    meta.creatorMessageId = input.creatorMessageId;
  }
  return meta;
}
function inBandFenceAttributes(input) {
  return {
    ...input.inBand !== void 0 ? WorkflowEventInBand(input.inBand) : {},
    ...input.expectedSeqInBand !== void 0 ? WorkflowEventExpectedSeqInBand(input.expectedSeqInBand) : {}
  };
}
function errorFromV4Response(statusCode, responseHeaders, errorBody, opName, url) {
  let message = `v4 ${opName} failed: HTTP ${statusCode}`;
  let code;
  let details;
  const { record, text } = parseV4ErrorBody(errorBody, readHeader(responseHeaders, "content-type"));
  if (record) {
    if (typeof record.message === "string")
      message = record.message;
    if (typeof record.code === "string")
      code = record.code;
    else if (typeof record.error === "string")
      code = record.error;
    if (statusCode === 412) {
      details = code === IN_BAND_SUPERSEDED_CODE ? decodeInBandSupersededDetails(record) : decodePreconditionDetails(record);
    }
    if (statusCode === 409 && code === "hook-force-claimed") {
      details = { claimedBy: record.claimedBy };
    }
    if (statusCode === 400 && code === START_HOOK_WIRE_CODES.admissionRejected) {
      details = record.details;
    }
    if (statusCode === 409 && code === START_HOOK_WIRE_CODES.conflict) {
      details = {
        token: record.token,
        conflictingRunId: record.conflictingRunId
      };
    }
  } else if (text) {
    message += ` ${text}`;
  }
  const retryAfter = parseRetryAfter(readHeader(responseHeaders, "retry-after"));
  return errorForResponse(statusCode, message, {
    retryAfter,
    code,
    url,
    mitigated: readHeader(responseHeaders, "x-vercel-mitigated"),
    ...details !== void 0 ? { details } : {}
  });
}
function decodeInBandSupersededDetails(json) {
  const seq = inBandCounter(json.seq);
  const seqInBand = inBandCounter(json.seqInBand);
  return {
    ...seq !== void 0 ? { seq } : {},
    ...seqInBand !== void 0 ? { seqInBand } : {}
  };
}
function parseV4ErrorBody(body, contentType) {
  if (typeof body !== "string" && contentType?.includes("application/cbor")) {
    try {
      const decoded = decode(body.slice());
      if (typeof decoded === "object" && decoded !== null) {
        return { record: decoded };
      }
    } catch {
    }
    return {};
  }
  const text = typeof body === "string" ? body : new TextDecoder().decode(body);
  try {
    const json = JSON.parse(text);
    if (typeof json === "object" && json !== null) {
      return { record: json };
    }
  } catch {
  }
  if (typeof body !== "string" && contentType === void 0) {
    try {
      const decoded = decode(body.slice());
      if (typeof decoded === "object" && decoded !== null) {
        return { record: decoded };
      }
    } catch {
    }
  }
  return { text };
}
function decodePreconditionDetails(json) {
  if (!Array.isArray(json.events) || json.events.length === 0)
    return void 0;
  const events = [];
  for (const raw of json.events) {
    if (typeof raw !== "object" || raw === null)
      return void 0;
    const candidate = raw;
    if (typeof candidate.eventId !== "string")
      return void 0;
    if (hasUnusablePayload(candidate))
      return void 0;
    const event = VercelEventWireSchema.safeParse(candidate);
    if (!event.success)
      return void 0;
    events.push(event.data);
  }
  return {
    events,
    ...typeof json.cursor === "string" ? { cursor: json.cursor } : {}
  };
}
function hasUnusablePayload(candidate) {
  const eventType = candidate.eventType;
  if (typeof eventType !== "string")
    return false;
  const payloadField = getEventDataPayloadField(eventType);
  if (!payloadField)
    return false;
  const eventData = candidate.eventData;
  if (typeof eventData !== "object" || eventData === null)
    return false;
  const value = eventData[payloadField];
  if (value === void 0)
    return false;
  return !(value instanceof Uint8Array);
}
async function postWorkflowRunEventV4(input, responseType, config, fallback) {
  const { baseUrl, headers: baseHeaders } = await getHttpConfig(config);
  const headers = new Headers(baseHeaders);
  headers.set("Content-Type", "application/octet-stream");
  if (responseType === "event-stream") {
    headers.set("Accept", V4_FRAME_CONTENT_TYPE);
  }
  const frame = encodeFrame(buildPostFrameMeta(input), input.payload ?? new Uint8Array(0));
  const url = eventsV4Url(baseUrl, input) + (input.requireHookResumeDedup ? "/resolved" : "");
  return fetchV4(url, { method: "POST", headers, body: frame }, config, "createEvent", {
    ...WorkflowEventsTransport("http"),
    ...fallback ? WorkflowEventsTransportFallback(fallback) : {},
    ...WorkflowEventType(input.eventType),
    ...WorkflowClientVersion(`@workflow/world-vercel/${version}`),
    ...inBandFenceAttributes(input),
    ...input.eventType === "step_started" ? {
      ...WorkflowStepStartMode(input.payload === void 0 ? input.ownerMessageId !== void 0 ? "single_owned_recovery" : "single_bare" : "single_lazy_create_claim"),
      ...WorkflowStepStartOwnerStamped(input.ownerMessageId !== void 0)
    } : {},
    ...input.stso !== void 0 ? StepStsoMs(input.stso) : {},
    ...input.optimizations !== void 0 ? StepLatencyOptimizations(input.optimizations) : {}
  });
}
var STRICT_WS_EVENT_TYPES = /* @__PURE__ */ new Set(["step_completed"]);
function assertWsFallbackAllowed(eventType) {
  if (!isWsEventsTransportStrict() || !isWsEventsTransportEnabled())
    return;
  if (!STRICT_WS_EVENT_TYPES.has(eventType))
    return;
  throw new Error(`world-vercel: ${eventType} fell back to the HTTP events transport while the WS gate was on. WORKFLOW_INTERNAL_EVENTS_TRANSPORT_STRICT is set, so this is a failure rather than a silent demotion: no channel was resolvable for this run at write time.`);
}
async function createWorkflowRunEventV4(input, config) {
  let fallback;
  if (!input.requireHookResumeDedup && isWsEventsTransportPossible()) {
    const overWs = await postEventFrameOverWs(input, config, {
      requireOpenSocket: input.eventType === "run_started"
    });
    if (overWs.kind === "reply") {
      return decodeCreateEventResponse(overWs.reply, input.eventType);
    }
    fallback = fallbackReasonOf(overWs);
    assertWsFallbackAllowed(input.eventType);
  }
  const response = await postWorkflowRunEventV4(input, "materialized", config, fallback);
  const contentType = response.headers.get("content-type");
  if (contentType?.startsWith(V4_FRAME_CONTENT_TYPE)) {
    throw new WorkflowWorldError("v4 createEvent: unexpected event page", {
      code: "SCHEMA_VALIDATION"
    });
  }
  return decodeCreateEventResponse(response, input.eventType);
}
var createEventResponseSchemas = /* @__PURE__ */ new Map();
function createEventResponseSchema(eventType) {
  return CreateEventV4BodySchemas[eventType].refine(({ event }) => event.eventType === eventType || eventType === "hook_created" && event.eventType === "hook_conflict", { path: ["event", "eventType"] });
}
function getCreateEventResponseSchema(eventType) {
  const cached = createEventResponseSchemas.get(eventType);
  if (cached)
    return cached;
  const schema = createEventResponseSchema(eventType);
  createEventResponseSchemas.set(eventType, schema);
  return schema;
}
async function decodeCreateEventResponse(response, eventType) {
  let bodyBytes;
  try {
    bodyBytes = new Uint8Array(await response.arrayBuffer());
  } catch (cause) {
    if (StreamError.is(cause))
      throw cause;
    throw new WorkflowWorldError("v4 createEvent: failed to read response body", { code: "TRANSPORT", cause });
  }
  if (bodyBytes.byteLength === 0) {
    throw new WorkflowWorldError("v4 createEvent: empty response body", {
      code: "PARSE_ERROR"
    });
  }
  const schema = getCreateEventResponseSchema(eventType);
  let decoded;
  try {
    decoded = decode(bodyBytes);
  } catch (cause) {
    throw new WorkflowWorldError("v4 createEvent: invalid CBOR response body", {
      code: "PARSE_ERROR",
      cause
    });
  }
  const parsedBody = schema.safeParse(decoded);
  if (!parsedBody.success) {
    throw new WorkflowWorldError(`v4 createEvent: invalid response body (${eventType}: ${describeIssuePaths(parsedBody.error)})`, { code: "SCHEMA_VALIDATION", cause: parsedBody.error });
  }
  return foldReportIncomplete(parsedBody.data);
}
function foldReportIncomplete(result) {
  const { reportIncomplete, ...rest } = result;
  if (reportIncomplete !== true)
    return rest;
  return {
    ...rest,
    events: rest.events ?? [],
    cursor: rest.cursor ?? null,
    hasMore: true
  };
}
function describeIssuePaths(error) {
  const MAX = 5;
  const described = error.issues.slice(0, MAX).map((issue) => `${issue.path.map(String).join(".") || "<root>"} ${issue.code}`);
  if (error.issues.length > MAX) {
    described.push(`+${error.issues.length - MAX} more`);
  }
  return described.join(", ");
}
async function createWorkflowRunStartedEventV4(input, config, replayEventObserver) {
  const response = await postWorkflowRunEventV4({ ...input, eventType: "run_started" }, "event-stream", config);
  const page = await consumeReplayLogResponse(response, input, config, replayEventObserver);
  if (!page.cursor) {
    throw new WorkflowWorldError("v4 createEvent: event stream missing cursor", { code: "SCHEMA_VALIDATION" });
  }
  const maxEvents = MaxEventsHeaderSchema.safeParse(response.headers.get(MAX_EVENTS_HEADER));
  if (!maxEvents.success) {
    throw new WorkflowWorldError("v4 createEvent: invalid max-events header", {
      code: "SCHEMA_VALIDATION",
      cause: maxEvents.error
    });
  }
  return { ...page, maxEvents: maxEvents.data };
}
var BatchReportSchema = external_exports.object({
  events: external_exports.array(VercelEventWireSchema).optional(),
  cursor: external_exports.string().nullable().optional(),
  hasMore: external_exports.boolean().optional(),
  reportIncomplete: external_exports.boolean().optional(),
  allocated: external_exports.number().int().nonnegative().optional()
});
var BatchItemFailureSchema = external_exports.object({
  status: external_exports.number().int(),
  error: external_exports.string(),
  message: external_exports.string()
});
async function createWorkflowRunEventsBatchV4(input, config) {
  assert2(input.events.length > 0, "v4 createEventBatch: empty batch");
  const { baseUrl, headers: baseHeaders } = await getHttpConfig(config);
  const headers = new Headers(baseHeaders);
  headers.set("Content-Type", "application/octet-stream");
  const frames = input.events.map((event) => encodeFrame(buildPostFrameMeta(event), event.payload ?? new Uint8Array(0)));
  let total = 0;
  for (const frame of frames)
    total += frame.byteLength;
  const body = new Uint8Array(total);
  let offset = 0;
  for (const frame of frames) {
    body.set(frame, offset);
    offset += frame.byteLength;
  }
  const apiVersion = input.events.some((event) => eventsApiVersion(event.specVersion, event.executorSpecVersion) === "v5") ? "v5" : "v4";
  const url = `${baseUrl}/${apiVersion}/runs/${encodeURIComponent(input.runId)}/events/batch`;
  const overWs = apiVersion === "v5" && isWsEventsTransportPossible() ? await postEventBatchOverWs(input.runId, body, url, config) : void 0;
  const wsReply = overWs?.kind === "reply" ? overWs.reply : void 0;
  const fallback = overWs ? fallbackReasonOf(overWs) : void 0;
  const response = wsReply ?? await fetchV4(url, { method: "POST", headers, body }, config, "createEventBatch", {
    ...WorkflowEventsTransport("http"),
    ...fallback ? WorkflowEventsTransportFallback(fallback) : {},
    "workflow.batch.bytes": body.byteLength,
    // Every frame of a batch carries the same fence.
    ...inBandFenceAttributes(input.events[0]),
    ...input.events.some((event) => event.eventType === "step_started") ? {
      ...WorkflowStepStartMode(input.events.some((event) => event.eventType === "step_created") ? "batch_create_claim" : "batch_bare"),
      ...WorkflowStepStartOwnerStamped(input.events.some((event) => event.ownerMessageId !== void 0))
    } : {}
  });
  const bodyBytes = new Uint8Array(await response.arrayBuffer());
  const decoded = bodyBytes.byteLength > 0 ? decode(bodyBytes) : {};
  if (!Array.isArray(decoded.results) || decoded.results.length !== input.events.length) {
    throw new WorkflowWorldError(`v4 createEventBatch: response \`results\` length (${Array.isArray(decoded.results) ? decoded.results.length : "non-array"}) != ${input.events.length} submitted frames`, { code: "SCHEMA_VALIDATION" });
  }
  const results = decoded.results.map((raw, index) => {
    const failure = BatchItemFailureSchema.safeParse(raw);
    if (failure.success && failure.data.status !== 200) {
      return failure.data;
    }
    if (raw?.status !== 200) {
      throw new WorkflowWorldError(`v4 createEventBatch: result at index ${index} is neither a success (status 200) nor a well-formed failure`, { code: "SCHEMA_VALIDATION" });
    }
    const eventType = input.events[index].eventType;
    const parsed = CreateEventV4BodySchemas[eventType].safeParse(raw);
    if (!parsed.success) {
      throw new WorkflowWorldError(`v4 createEventBatch: invalid result body at index ${index} (${eventType})`, { code: "SCHEMA_VALIDATION", cause: parsed.error });
    }
    if (parsed.data.event.eventType !== eventType) {
      throw new WorkflowWorldError(`v4 createEventBatch: result at index ${index} carries a ${parsed.data.event.eventType} event, expected ${eventType}`, { code: "SCHEMA_VALIDATION" });
    }
    return { status: 200, ...parsed.data };
  });
  const report = BatchReportSchema.safeParse(decoded);
  if (!report.success) {
    throw new WorkflowWorldError("v4 createEventBatch: invalid skipped-slot report", { code: "SCHEMA_VALIDATION", cause: report.error });
  }
  const { events, cursor, hasMore, reportIncomplete, allocated } = report.data;
  return {
    results,
    ...events !== void 0 ? { events } : {},
    ...cursor !== void 0 ? { cursor } : {},
    ...hasMore !== void 0 ? { hasMore } : {},
    ...reportIncomplete !== void 0 ? { reportIncomplete } : {},
    ...allocated !== void 0 ? { allocated } : {}
  };
}
function replyMetaToHeaderRecord(meta) {
  const out = {};
  if (typeof meta.eventId === "string")
    out[EVENT_ID_HEADER] = meta.eventId;
  if (typeof meta.retryAfter === "string")
    out["retry-after"] = meta.retryAfter;
  if (typeof meta.mitigated === "string")
    out["x-vercel-mitigated"] = meta.mitigated;
  return out;
}
function recordWsReplyParts(span, reply) {
  const { replyParts = 1 } = reply;
  if (replyParts > 1)
    span?.setAttributes({ ...WorkflowWsReplyParts(replyParts) });
}
function wsReplyStatus(reply, endpoint) {
  const { status } = reply.meta;
  if (typeof status !== "number") {
    throw new WorkflowWorldError(`Failed to parse response body for POST ${endpoint}: reply frame carried no numeric status (type: ${String(reply.meta.type ?? "absent")}). Refusing to treat an unrecognized reply as success \u2014 the write may or may not have been applied.`, { url: endpoint, code: "PARSE_ERROR" });
  }
  return status;
}
function attemptWithoutSocket(resolved) {
  switch (resolved.kind) {
    case "proxy":
      return { kind: "http_by_config" };
    case "no_channel":
      return { kind: "fallback", reason: "no_channel" };
    default:
      return resolved;
  }
}
function fallbackReasonOf(attempt) {
  return attempt.kind === "fallback" ? attempt.reason : void 0;
}
async function postEventBatchOverWs(runId, body, restUrl, config) {
  const { resolveWsTransport } = await import("./ws-transport-LIEQNOE7.mjs");
  const resolved = resolveWsTransport(runId, config);
  if (resolved.kind !== "open")
    return attemptWithoutSocket(resolved);
  const { transport, wsUrl } = resolved;
  const endpoint = `${wsUrl}#runs/${encodeURIComponent(runId)}/events/batch`;
  const reply = await withHttpClientSpan({
    method: "POST",
    url: restUrl,
    attributes: {
      ...WorkflowEventsTransport("ws"),
      ...WorkflowClientVersion(`@workflow/world-vercel/${version}`),
      ...NetworkProtocolName("websocket"),
      ...WorkflowWsUrl(wsUrl),
      "workflow.batch.bytes": body.byteLength
    }
  }, async (span) => {
    const start = Date.now();
    let reply2;
    try {
      reply2 = await transport.request((reqId) => {
        span?.setAttributes({ ...WorkflowWsRequestId(reqId) });
        return encodeFrame({ reqId, type: "event_batch" }, body);
      }, {
        onMessages: (count) => {
          if (count > 1) {
            span?.setAttributes({ ...WorkflowWsRequestParts(count) });
          }
        }
      });
    } catch (err) {
      const error = new WorkflowWorldError(`POST ${endpoint} transport failure: ${err instanceof Error ? err.message : String(err)}`, { url: wsUrl, code: "TRANSPORT", cause: err });
      span?.setAttributes({ ...ErrorType("TRANSPORT") });
      span?.recordException?.(error);
      throw error;
    }
    const ms = Date.now() - start;
    recordWsReplyParts(span, reply2);
    const status = wsReplyStatus(reply2, endpoint);
    const headerRecord = replyMetaToHeaderRecord(reply2.meta);
    const headers = {
      get: (name) => headerRecord[name.toLowerCase()] ?? null
    };
    httpLog("POST", "createEventBatch", { status, headers }, ms);
    recordClientSpanStatus(span, status);
    if (status < 200 || status >= 300) {
      const error = errorFromV4Response(status, headerRecord, reply2.body, "createEventBatch", endpoint);
      span?.recordException?.(error);
      throw error;
    }
    return {
      headers,
      arrayBuffer: async () => reply2.body.slice().buffer
    };
  });
  return { kind: "reply", reply };
}
async function postEventFrameOverWs(input, config, options = {}) {
  const { resolveWsTransport } = await import("./ws-transport-LIEQNOE7.mjs");
  const { runId } = input;
  const resolved = resolveWsTransport(runId, config);
  if (resolved.kind !== "open")
    return attemptWithoutSocket(resolved);
  const { transport, wsUrl } = resolved;
  if (options.requireOpenSocket && !transport.isConnected()) {
    return { kind: "fallback", reason: "connecting" };
  }
  const endpoint = `${wsUrl}#runs/${encodeURIComponent(runId)}/events`;
  const restUrl = eventsV4Url(getHttpUrl(config).baseUrl, input);
  const reply = await withHttpClientSpan({
    method: "POST",
    url: restUrl,
    attributes: {
      ...WorkflowEventsTransport("ws"),
      ...WorkflowEventType(input.eventType),
      ...WorkflowClientVersion(`@workflow/world-vercel/${version}`),
      ...inBandFenceAttributes(input),
      ...input.stso !== void 0 ? StepStsoMs(input.stso) : {},
      ...input.optimizations !== void 0 ? StepLatencyOptimizations(input.optimizations) : {},
      ...input.eventType === "step_started" ? {
        ...WorkflowStepStartMode(input.payload === void 0 ? input.ownerMessageId !== void 0 ? "single_owned_recovery" : "single_bare" : "single_lazy_create_claim"),
        ...WorkflowStepStartOwnerStamped(input.ownerMessageId !== void 0)
      } : {},
      ...NetworkProtocolName("websocket"),
      ...WorkflowWsUrl(wsUrl)
    }
  }, async (span) => {
    const start = Date.now();
    let reply2;
    try {
      reply2 = await transport.request((reqId) => {
        span?.setAttributes({ ...WorkflowWsRequestId(reqId) });
        return encodeFrame({ reqId, type: "event", event: buildPostFrameMeta(input) }, input.payload ?? new Uint8Array(0));
      }, {
        // Also before sending, for the same reason: a split request that
        // ends in a close or a timeout is the case worth spotting.
        onMessages: (count) => {
          if (count > 1) {
            span?.setAttributes({ ...WorkflowWsRequestParts(count) });
          }
        }
      });
    } catch (err) {
      const error = new WorkflowWorldError(`POST ${endpoint} transport failure: ${err instanceof Error ? err.message : String(err)}`, { url: wsUrl, code: "TRANSPORT", cause: err });
      span?.setAttributes({ ...ErrorType("TRANSPORT") });
      span?.recordException?.(error);
      throw error;
    }
    const ms = Date.now() - start;
    recordWsReplyParts(span, reply2);
    const status = wsReplyStatus(reply2, endpoint);
    const headerRecord = replyMetaToHeaderRecord(reply2.meta);
    const headers = {
      get: (name) => headerRecord[name.toLowerCase()] ?? null
    };
    httpLog("POST", "createEvent", { status, headers }, ms);
    recordClientSpanStatus(span, status);
    if (status < 200 || status >= 300) {
      const error = errorFromV4Response(status, headerRecord, reply2.body, "createEvent", endpoint);
      recordInBandRefusal(span, error);
      span?.recordException?.(error);
      throw error;
    }
    return {
      headers,
      arrayBuffer: async () => reply2.body.slice().buffer
    };
  });
  return { kind: "reply", reply };
}
async function createHookReceivedPreloadEventV4(input, config, replayEventObserver) {
  const response = await postWorkflowRunEventV4({ ...input, eventType: "hook_received" }, "event-stream", config);
  const contentType = response.headers.get("content-type");
  if (!contentType?.startsWith(V4_FRAME_CONTENT_TYPE)) {
    return {
      kind: "materialized",
      result: await decodeCreateEventResponse(response, "hook_received")
    };
  }
  const page = await consumeReplayLogResponse(response, input, config, replayEventObserver);
  const maxEvents = MaxEventsHeaderSchema.safeParse(response.headers.get(MAX_EVENTS_HEADER));
  return {
    kind: "stream",
    ...page,
    canonicalEventId: response.headers.get(EVENT_ID_HEADER) ?? void 0,
    maxEvents: maxEvents.success ? maxEvents.data : void 0
  };
}
function readHeader(responseHeaders, name) {
  const value = responseHeaders[name];
  if (typeof value === "string")
    return value;
  if (Array.isArray(value) && value.length > 0)
    return value[0];
  return void 0;
}
async function getEventV4(runId, eventId, remoteRefBehavior, config, specVersion) {
  const { baseUrl, headers } = await getHttpConfig(config);
  const url = `${baseUrl}/${eventsApiVersion(specVersion)}/runs/${encodeURIComponent(runId)}/events/${encodeURIComponent(eventId)}?remoteRefBehavior=${remoteRefBehavior}`;
  const response = await fetchV4(url, { method: "GET", headers }, config, "getEvent");
  const contentType = response.headers.get("content-type");
  if (!contentType?.startsWith(V4_FRAME_CONTENT_TYPE)) {
    throw new Error(`v4 getEvent: expected ${V4_FRAME_CONTENT_TYPE}, got ${contentType ?? "(none)"}`);
  }
  const chunks = response.body;
  try {
    for await (const frame of decodeFrames(chunks)) {
      if (frame.meta._error === 1) {
        throw streamErrorFrameToError(frame.meta, "getEvent");
      }
      if (Object.keys(frame.meta).some((key) => key.startsWith("_"))) {
        throw new Error("v4 getEvent: unexpected control frame");
      }
      return decodeEventFrame(frame);
    }
  } catch (cause) {
    if (cause instanceof IncompleteFrameError && StreamError.is(cause.cause)) {
      throw cause.cause;
    }
    throw cause;
  }
  throw new Error(`v4 getEvent: empty frame stream for ${eventId}`);
}
function streamErrorFrameToError(meta, opName) {
  const parsed = EventStreamErrorSchema.safeParse(meta);
  if (!parsed.success) {
    return new WorkflowWorldError(`v4 ${opName}: malformed terminal error frame`, { code: "SCHEMA_VALIDATION", cause: parsed.error });
  }
  const { code, message } = parsed.data;
  const detail = message ?? "(no detail)";
  if (code === PAYLOAD_MISSING_ERROR_CODE) {
    return new CorruptedEventLogError(`the event log references a payload that no longer exists in storage: ${detail}`);
  }
  return new WorkflowWorldError(`v4 ${opName}: stream ended with terminal error "${code}": ${detail}`, { code: "WORLD_CONTRACT_ERROR" });
}
var MAX_PARTIAL_STREAM_RETRIES = 2;
function partialEventFrameStream(events, error) {
  const eventId = events.at(-1)?.eventId;
  if (!eventId)
    throw error;
  return {
    kind: "partial",
    events,
    cursor: `eid:${eventId}`,
    hasMore: true,
    error
  };
}
async function consumeEventFrameStream(response, opName, replayEventObserver) {
  const contentType = response.headers.get("content-type");
  if (!contentType?.startsWith(V4_FRAME_CONTENT_TYPE)) {
    throw new WorkflowWorldError(`v4 ${opName}: expected ${V4_FRAME_CONTENT_TYPE}, got ${contentType ?? "(none)"}`, { code: "SCHEMA_VALIDATION" });
  }
  if (!response.body) {
    throw new WorkflowWorldError(`v4 ${opName}: response body is missing`, {
      code: "TRANSPORT"
    });
  }
  const events = [];
  try {
    for await (const frame of decodeFrames(response.body)) {
      if (frame.meta._end === 1) {
        const end = EventStreamEndSchema.parse(frame.meta);
        const snapshot = snapshotFromEnd(end.snapshot) ?? snapshotFromHeaders(response.headers);
        const maxEvents = maxEventsFromHeaders(response.headers);
        return {
          kind: "complete",
          events,
          cursor: end.next ?? null,
          hasMore: end.hasMore,
          ...snapshot ? { snapshot } : {},
          ...maxEvents !== void 0 ? { maxEvents } : {}
        };
      }
      if (frame.meta._error === 1) {
        throw streamErrorFrameToError(frame.meta, opName);
      }
      if (Object.keys(frame.meta).some((key) => key.startsWith("_"))) {
        throw new Error(`v4 ${opName}: unexpected control frame`);
      }
      const event = decodeEventFrame(frame);
      events.push(event);
      try {
        replayEventObserver?.(event);
      } catch (error) {
        throw new ReplayEventObserverError(error);
      }
    }
  } catch (cause) {
    if (cause instanceof ReplayEventObserverError || CorruptedEventLogError.is(cause) || WorkflowWorldError.is(cause)) {
      throw cause;
    }
    if (cause instanceof IncompleteFrameError && StreamError.is(cause.cause)) {
      return partialEventFrameStream(events, cause.cause);
    }
    if (!(cause instanceof IncompleteFrameError)) {
      throw new WorkflowWorldError(`v4 ${opName}: invalid event frame stream`, {
        code: "SCHEMA_VALIDATION",
        cause
      });
    }
    return partialEventFrameStream(events, new WorkflowWorldError(`v4 ${opName}: incomplete event frame stream`, {
      code: "TRANSPORT",
      cause
    }));
  }
  return partialEventFrameStream(events, new WorkflowWorldError(`v4 ${opName}: frame stream ended without the end-of-stream sentinel (${events.length} events read)`, { code: "TRANSPORT" }));
}
async function consumeReplayLogResponse(response, { runId, eventsRemoteRefBehavior, specVersion }, config, replayEventObserver) {
  const page = await consumeEventFrameStream(response, "createEvent", replayEventObserver);
  if (!page.hasMore) {
    return {
      events: page.events,
      cursor: page.cursor,
      hasMore: false
    };
  }
  if (!page.cursor) {
    throw new WorkflowWorldError("v4 createEvent: partial event stream missing cursor", { code: "SCHEMA_VALIDATION" });
  }
  let suffix;
  try {
    suffix = await getWorkflowRunEventsV4(runId, {
      cursor: page.cursor,
      // The suffix of a replay log is the same replay log.
      remoteRefBehavior: eventsRemoteRefBehavior === "skip-step-inputs" ? "skip-step-inputs" : "resolve",
      // On the route the write itself took.
      specVersion
    }, config, replayEventObserver);
  } catch (err) {
    if (ThrottleError.is(err))
      throw new AfterCommitError(err);
    throw err;
  }
  return {
    events: [...page.events, ...suffix.events],
    cursor: suffix.cursor ?? page.cursor,
    hasMore: suffix.hasMore
  };
}
async function consumeListFrameStream(url, headers, config, opName, replayEventObserver, signal) {
  try {
    const response = await fetchV4(url, { method: "GET", headers, signal }, config, opName);
    return await consumeEventFrameStream(response, opName, replayEventObserver);
  } catch (error) {
    signal?.throwIfAborted();
    throw error;
  }
}
var skipStepInputsSupport = globalSingleton("@workflow/world-vercel//skipStepInputsSupport", 2, () => ({ unsupportedSince: /* @__PURE__ */ new Map() }));
var SKIP_STEP_INPUTS_REPROBE_MS = 10 * 6e4;
function skipStepInputsKnownUnsupported(baseUrl) {
  const since = skipStepInputsSupport.unsupportedSince.get(baseUrl);
  if (since === void 0)
    return false;
  if (Date.now() - since < SKIP_STEP_INPUTS_REPROBE_MS)
    return true;
  skipStepInputsSupport.unsupportedSince.delete(baseUrl);
  return false;
}
function mayRejectSkipStepInputs(error) {
  return error instanceof WorkflowWorldError && error.status === 400 && error.code === "validation-error";
}
async function consumeListWithSkipFallback(baseUrl, requested, buildUrl, headers, config, opName, replayEventObserver, signal) {
  if (requested === "skip-step-inputs" && !skipStepInputsKnownUnsupported(baseUrl)) {
    try {
      return await consumeListFrameStream(buildUrl(requested), headers, config, opName, replayEventObserver, signal);
    } catch (error) {
      if (!mayRejectSkipStepInputs(error))
        throw error;
    }
    const result = await consumeListFrameStream(buildUrl("resolve"), headers, config, opName, replayEventObserver, signal);
    skipStepInputsSupport.unsupportedSince.set(baseUrl, Date.now());
    return result;
  }
  return consumeListFrameStream(buildUrl(requested === "skip-step-inputs" ? "resolve" : requested), headers, config, opName, replayEventObserver, signal);
}
function appendListParams(sp, params) {
  if (params.cursor)
    sp.set("cursor", params.cursor);
  if (params.limit !== void 0)
    sp.set("limit", String(params.limit));
  if (params.sortOrder)
    sp.set("sortOrder", params.sortOrder);
  if (params.remoteRefBehavior) {
    sp.set("remoteRefBehavior", params.remoteRefBehavior);
  }
}
function paginationToQuery(params) {
  const sp = new URLSearchParams();
  if (params.limit === void 0)
    sp.set("returnAll", "true");
  appendListParams(sp, params);
  return `?${sp.toString()}`;
}
async function getWorkflowRunEventsV4(runId, params = {}, config, replayEventObserver) {
  const { baseUrl, headers } = await getHttpConfig(config);
  const events = [];
  let cursor = params.cursor ?? null;
  let partialStreamRetries = 0;
  let consumed;
  const fullLog = params.limit === void 0;
  const waitOutThrottle = createThrottleWaiter("reading events", "bounded");
  for (; ; ) {
    params.signal?.throwIfAborted();
    const pageCursor = cursor ?? void 0;
    try {
      consumed = await consumeListWithSkipFallback(baseUrl, params.remoteRefBehavior, (remoteRefBehavior) => `${baseUrl}/${eventsApiVersion(params.specVersion)}/runs/${encodeURIComponent(runId)}/events` + paginationToQuery({
        ...params,
        remoteRefBehavior,
        cursor: pageCursor
      }), headers, config, "listEvents", replayEventObserver, params.signal);
    } catch (err) {
      if (!fullLog || !ThrottleError.is(err))
        throw err;
      await waitOutThrottle(err, params.signal);
      continue;
    }
    const cursorAdvanced = !!consumed.cursor && consumed.cursor !== cursor;
    if (consumed.kind === "partial") {
      if (params.limit !== void 0 || !cursorAdvanced || partialStreamRetries === MAX_PARTIAL_STREAM_RETRIES) {
        throw consumed.error;
      }
      partialStreamRetries++;
      cursor = consumed.cursor;
    } else if (!cursorAdvanced && (consumed.events.length > 0 || consumed.hasMore)) {
      throw new WorkflowWorldError("v4 listEvents: response did not advance cursor", { code: "SCHEMA_VALIDATION" });
    }
    for (const event of consumed.events) {
      events.push(event);
    }
    if (consumed.kind !== "partial")
      break;
  }
  return {
    events,
    cursor: consumed.cursor || (partialStreamRetries > 0 ? cursor : null),
    hasMore: consumed.hasMore,
    // Only a complete response reaches its sentinel, and the loop ends on
    // the first one, so this is the first snapshot the read saw.
    ...consumed.kind === "complete" && consumed.snapshot ? { snapshot: consumed.snapshot } : {},
    ...consumed.kind === "complete" && consumed.maxEvents !== void 0 ? { maxEvents: consumed.maxEvents } : {}
  };
}
async function getEventsByCorrelationIdV4(correlationId, runId, params = {}, config) {
  const { baseUrl, headers } = await getHttpConfig(config);
  const consumed = await consumeListWithSkipFallback(baseUrl, params.remoteRefBehavior, (remoteRefBehavior) => {
    const sp = new URLSearchParams();
    sp.set("correlationId", correlationId);
    sp.set("runId", runId);
    appendListParams(sp, { ...params, remoteRefBehavior });
    return `${baseUrl}/v4/events?${sp.toString()}`;
  }, headers, config, "listEventsByCorrelationId");
  if (consumed.kind === "partial")
    throw consumed.error;
  return {
    events: consumed.events,
    cursor: consumed.cursor,
    hasMore: consumed.hasMore
  };
}

// node_modules/.bun/@workflow+world-vercel@5.6.1+fd0131cfa2565288/node_modules/@workflow/world-vercel/dist/runs.js
var WorkflowRunWireBaseSchema = WorkflowRunBaseSchema.omit({
  error: true,
  errorCode: true
}).extend({
  error: external_exports.union([SerializedDataSchema, external_exports.any()]).optional(),
  errorCode: external_exports.string().optional(),
  // Not part of the World interface, but passed through for direct consumers and debugging
  blobStorageBytes: external_exports.number().optional(),
  streamStorageBytes: external_exports.number().optional()
});
var WorkflowRunWireSchema = WorkflowRunWireBaseSchema;
var WorkflowRunWireWithRefsSchema = WorkflowRunWireBaseSchema.omit({
  input: true,
  output: true
}).extend({
  // We discard the results of the refs, so we don't care about the type here
  inputRef: external_exports.any().optional(),
  outputRef: external_exports.any().optional(),
  // Accept both Uint8Array (v2 format) and any (legacy v1 JSON format)
  input: external_exports.union([external_exports.instanceof(Uint8Array), external_exports.any()]).optional(),
  output: external_exports.union([external_exports.instanceof(Uint8Array), external_exports.any()]).optional(),
  // Discarded by `filterRunData`: `resolveData: 'none'` never returns a
  // dynamic run's code, whatever shape the backend sends it in.
  dynamicWorkflowCode: external_exports.any().optional()
});
function filterRunData(run, resolveData) {
  if (resolveData === "none") {
    const { inputRef: _inputRef, outputRef: _outputRef, dynamicWorkflowCode: _dynamicWorkflowCode, ...rest } = run;
    const deserialized = normalizeWorkflowRunData(deserializeError(rest));
    return {
      ...deserialized,
      input: void 0,
      output: void 0
    };
  }
  return normalizeWorkflowRunData(deserializeError(run));
}
async function listWorkflowRuns(params = {}, config) {
  const { workflowName, status, pagination, resolveData = DEFAULT_RESOLVE_DATA_OPTION } = params;
  const searchParams = new URLSearchParams();
  if (workflowName)
    searchParams.set("workflowName", workflowName);
  if (Array.isArray(status)) {
    throw new WorkflowWorldError("listWorkflowRuns: status does not support an array of statuses on world-vercel yet; pass a single status", { code: "INVALID_ARGUMENT", field: "status" });
  }
  if (status)
    searchParams.set("status", status);
  if (pagination?.limit)
    searchParams.set("limit", pagination.limit.toString());
  if (pagination?.cursor)
    searchParams.set("cursor", pagination.cursor);
  if (pagination?.sortOrder)
    searchParams.set("sortOrder", pagination.sortOrder);
  const remoteRefBehavior = resolveData === "none" ? "lazy" : "resolve";
  searchParams.set("remoteRefBehavior", remoteRefBehavior);
  const queryString = searchParams.toString();
  const endpoint = `/v2/runs${queryString ? `?${queryString}` : ""}`;
  const response = await makeRequest({
    endpoint,
    options: { method: "GET" },
    config,
    schema: PaginatedResponseSchema(remoteRefBehavior === "lazy" ? WorkflowRunWireWithRefsSchema : WorkflowRunWireSchema)
  });
  return {
    ...response,
    data: response.data.map((run) => filterRunData(run, resolveData))
  };
}
async function createWorkflowRunV1(data, config) {
  const run = await makeRequest({
    endpoint: "/v1/runs/create",
    options: { method: "POST" },
    data,
    config,
    schema: WorkflowRunWireSchema
  });
  return deserializeError(run);
}
async function getWorkflowRun(id, params, config) {
  const resolveData = params?.resolveData ?? DEFAULT_RESOLVE_DATA_OPTION;
  return readRunOrNotFound(id, { resolveData }, config);
}
async function readRunOrNotFound(id, params, config) {
  try {
    return await readRun(id, params, config);
  } catch (error) {
    if (error instanceof WorkflowWorldError && error.status === 404) {
      throw new WorkflowRunNotFoundError(id);
    }
    throw error;
  }
}
async function readRun(id, params, config) {
  const { resolveData, waitMs, signal } = params;
  const remoteRefBehavior = resolveData === "none" ? "lazy" : "resolve";
  const searchParams = new URLSearchParams();
  searchParams.set("remoteRefBehavior", remoteRefBehavior);
  if (waitMs !== void 0)
    searchParams.set("waitMs", String(waitMs));
  const path3 = waitMs === void 0 ? "" : "/status";
  const queryString = searchParams.toString();
  const endpoint = `/v2/runs/${encodeURIComponent(id)}${path3}${queryString ? `?${queryString}` : ""}`;
  const run = await makeRequest({
    endpoint,
    options: { method: "GET", ...signal ? { signal } : {} },
    config,
    retryConnectTimeout: true,
    schema: remoteRefBehavior === "lazy" ? WorkflowRunWireWithRefsSchema : WorkflowRunWireSchema
  });
  return filterRunData(run, resolveData);
}
var WAIT_TIMEOUT_HEADROOM_MS = 1e4;
var LONG_POLL_UNSUPPORTED_TTL_MS = 5 * 60 * 1e3;
var longPoll = globalSingleton("@workflow/world-vercel//runStatusLongPollSupport", 1, () => ({ unsupportedUntilByBaseUrl: /* @__PURE__ */ new Map() }));
function isLongPollUnusable(error) {
  if (error.status === 404 || error.status === 405 || error.status === 501) {
    return true;
  }
  if (error.status === 504)
    return true;
  return error.status === void 0 && (error.code === "TIMEOUT" || error.code === "TRANSPORT");
}
async function waitForWorkflowRunTerminalStatus(id, params, config) {
  const resolveData = params?.resolveData ?? DEFAULT_RESOLVE_DATA_OPTION;
  const waitMs = Math.max(0, Math.min(params?.timeoutMs ?? 0, getRequestTimeoutMs() - WAIT_TIMEOUT_HEADROOM_MS));
  const signal = params?.signal;
  const { baseUrl } = getHttpUrl(config);
  const unsupportedUntil = longPoll.unsupportedUntilByBaseUrl.get(baseUrl) ?? 0;
  if (waitMs === 0 || Date.now() < unsupportedUntil) {
    return readRunOrNotFound(id, { resolveData, signal }, config);
  }
  try {
    return await readRun(id, { resolveData, waitMs, signal }, config);
  } catch (error) {
    if (signal?.aborted) {
      throw error;
    }
    if (!(error instanceof WorkflowWorldError) || !isLongPollUnusable(error)) {
      throw error;
    }
    const run = await readRunOrNotFound(id, { resolveData, signal }, config);
    longPoll.unsupportedUntilByBaseUrl.set(baseUrl, Date.now() + LONG_POLL_UNSUPPORTED_TTL_MS);
    return run;
  }
}
async function getWorkflowRuns(ids, params, config) {
  const uniqueIds = [...new Set(ids)];
  const runs = await Promise.all(uniqueIds.map(async (id) => {
    try {
      return await getWorkflowRun(id, params, config);
    } catch (error) {
      if (error instanceof WorkflowRunNotFoundError) {
        return null;
      }
      throw error;
    }
  }));
  const runById = new Map(uniqueIds.map((id, i) => [id, runs[i]]));
  return ids.map((id) => runById.get(id) ?? null);
}
async function cancelWorkflowRunV1(id, params, config) {
  const resolveData = params?.resolveData ?? DEFAULT_RESOLVE_DATA_OPTION;
  const remoteRefBehavior = resolveData === "none" ? "lazy" : "resolve";
  const searchParams = new URLSearchParams();
  searchParams.set("remoteRefBehavior", remoteRefBehavior);
  const queryString = searchParams.toString();
  const endpoint = `/v1/runs/${encodeURIComponent(id)}/cancel${queryString ? `?${queryString}` : ""}`;
  try {
    const run = await makeRequest({
      endpoint,
      options: { method: "PUT" },
      config,
      schema: remoteRefBehavior === "lazy" ? WorkflowRunWireWithRefsSchema : WorkflowRunWireSchema
    });
    return filterRunData(run, resolveData);
  } catch (error) {
    if (error instanceof WorkflowWorldError && error.status === 404) {
      throw new WorkflowRunNotFoundError(id);
    }
    throw error;
  }
}
async function cancelWorkflowRuns(request, config) {
  const { runIds: runIds2, cancelReason } = BulkCancelWorkflowRunsRequestSchema.parse(request);
  const response = await makeRequest({
    endpoint: "/v4/runs/cancel",
    options: { method: "POST" },
    data: cancelReason !== void 0 ? { runIds: runIds2, cancelReason } : { runIds: runIds2 },
    config,
    schema: BulkCancelWorkflowRunsResultSchema
  });
  const resultByRunId = new Map(response.results.map((result) => [result.runId, result]));
  const isBijection = resultByRunId.size === response.results.length && response.results.length === runIds2.length && runIds2.every((runId) => resultByRunId.has(runId));
  if (!isBijection) {
    throw new WorkflowWorldError(`Bulk cancel response did not contain exactly one result per requested run ID (requested ${runIds2.length}, received ${response.results.length}).`);
  }
  const orderedResults = runIds2.map((runId) => resultByRunId.get(runId));
  return { summary: response.summary, results: orderedResults };
}
var ExperimentalSetAttributesResponseSchema = external_exports.object({
  attributes: external_exports.record(external_exports.string(), external_exports.string())
});
async function experimentalSetAttributes(runId, changes, options, config) {
  try {
    const response = await makeRequest({
      endpoint: `/v2/runs/${encodeURIComponent(runId)}/attributes`,
      options: { method: "POST" },
      data: options?.allowReservedAttributes ? { changes, allowReservedAttributes: true } : { changes },
      config,
      schema: ExperimentalSetAttributesResponseSchema
    });
    return { attributes: response.attributes };
  } catch (error) {
    if (error instanceof WorkflowWorldError && error.status === 404) {
      throw new WorkflowRunNotFoundError(runId);
    }
    throw error;
  }
}

// node_modules/.bun/@workflow+world-vercel@5.6.1+fd0131cfa2565288/node_modules/@workflow/world-vercel/dist/events.js
function validateWorkflowRunIdTimestamp(id) {
  const raw = id.startsWith("wrun_") ? id.slice("wrun_".length) : id;
  try {
    return validateUlidTimestamp(`wrun_${decode2(raw).ulid}`, "wrun_");
  } catch {
    return validateUlidTimestamp(id, "wrun_");
  }
}
var eventsNeedingResolve = /* @__PURE__ */ new Set([
  "run_created",
  // runtime reads result.run.runId
  "run_started"
  // runtime reads result.run (checks startedAt, status)
]);
function eventNeedsResolve(data) {
  if (eventsNeedingResolve.has(data.eventType))
    return true;
  return data.eventType === "step_started" && (data.specVersion ?? 0) < SPEC_VERSION_SINGLE_ORCHESTRATOR;
}
function assertEventDataWireContractExhaustive() {
}
assertEventDataWireContractExhaustive();
function splitEventDataForV4(data) {
  if (data.eventType === "attr_set") {
    try {
      validateAttributeEventDataSize(data.eventData);
    } catch (error) {
      if (!(error instanceof AttributeValidationError))
        throw error;
      throw new WorkflowWorldError(error.message, { status: 400 });
    }
  }
  const eventData = data.eventData ?? {};
  const payloadField = getEventDataPayloadField(data.eventType);
  const meta = {};
  if (typeof eventData.deploymentId === "string") {
    meta.deploymentId = eventData.deploymentId;
  }
  if (typeof eventData.workflowName === "string") {
    meta.workflowName = eventData.workflowName;
  }
  if (typeof eventData.stepName === "string") {
    meta.stepName = eventData.stepName;
  }
  if (typeof eventData.attempt === "number") {
    meta.attempt = eventData.attempt;
  }
  if (eventData.resumeAt instanceof Date) {
    meta.resumeAt = eventData.resumeAt;
  } else if (typeof eventData.resumeAt === "string") {
    const parsed = new Date(eventData.resumeAt);
    if (!Number.isNaN(parsed.getTime()))
      meta.resumeAt = parsed;
  }
  if (eventData.retryAfter instanceof Date) {
    meta.retryAfter = eventData.retryAfter;
  } else if (typeof eventData.retryAfter === "string") {
    const parsed = new Date(eventData.retryAfter);
    if (!Number.isNaN(parsed.getTime()))
      meta.retryAfter = parsed;
  }
  if (typeof eventData.token === "string") {
    meta.hookToken = eventData.token;
  }
  if (eventData.tokenRetentionUntil instanceof Date) {
    meta.hookTokenRetentionUntil = eventData.tokenRetentionUntil;
  }
  if (typeof eventData.isWebhook === "boolean") {
    meta.hookIsWebhook = eventData.isWebhook;
  }
  if (typeof eventData.isSystem === "boolean") {
    meta.hookIsSystem = eventData.isSystem;
  }
  if (eventData.force === true) {
    meta.hookForce = true;
  }
  if (typeof eventData.errorCode === "string") {
    meta.errorCode = eventData.errorCode;
  }
  if (typeof eventData.cancelReason === "string") {
    meta.cancelReason = eventData.cancelReason;
  }
  if (typeof eventData.ownerMessageId === "string") {
    meta.ownerMessageId = eventData.ownerMessageId;
  }
  if (eventData.executionContext !== void 0 && eventData.executionContext !== null && typeof eventData.executionContext === "object") {
    meta.executionContext = eventData.executionContext;
  }
  if (eventData.attributes !== void 0 && eventData.attributes !== null && typeof eventData.attributes === "object") {
    meta.attributes = eventData.attributes;
  }
  if (Array.isArray(eventData.changes)) {
    meta.changes = eventData.changes;
  }
  if (eventData.writer !== void 0 && eventData.writer !== null && typeof eventData.writer === "object") {
    meta.writer = eventData.writer;
  }
  if (typeof eventData.allowReservedAttributes === "boolean") {
    meta.allowReservedAttributes = eventData.allowReservedAttributes;
  }
  if (typeof eventData.encryptionPublicKey === "string") {
    meta.encryptionPublicKey = eventData.encryptionPublicKey;
  }
  if (eventData.dynamicWorkflowCode instanceof Uint8Array) {
    meta.dynamicWorkflowCode = eventData.dynamicWorkflowCode;
  }
  if (typeof eventData.dynamicWorkflowCodeRef === "string") {
    meta.dynamicWorkflowCodeRef = eventData.dynamicWorkflowCodeRef;
  }
  if (eventData.startHook !== void 0 && eventData.startHook !== null && typeof eventData.startHook === "object") {
    const startHook = eventData.startHook;
    meta.startHook = {
      token: startHook.token,
      ...startHook.tokenRetentionUntil instanceof Date ? { tokenRetentionUntil: startHook.tokenRetentionUntil } : {},
      // The serialized metadata bytes, exactly what `hook_created` would
      // carry as its payload; a CBOR byte string in the meta.
      ...startHook.metadata instanceof Uint8Array ? { metadata: startHook.metadata } : {}
    };
  }
  if (typeof eventData.ttfs === "number") {
    meta.ttfs = eventData.ttfs;
  }
  if (typeof eventData.stso === "number") {
    meta.stso = eventData.stso;
  }
  if (typeof eventData.stepCount === "number" && Number.isSafeInteger(eventData.stepCount) && eventData.stepCount > 0) {
    meta.stepCount = eventData.stepCount;
  }
  if (typeof eventData.eventCount === "number" && Number.isSafeInteger(eventData.eventCount) && eventData.eventCount > 0) {
    meta.eventCount = eventData.eventCount;
  }
  if (typeof eventData.rsfs === "number") {
    meta.rsfs = eventData.rsfs;
  }
  if (typeof eventData.finalSchedulingReplay === "number") {
    meta.finalSchedulingReplay = eventData.finalSchedulingReplay;
  }
  if (Array.isArray(eventData.optimizations) && eventData.optimizations.every((o) => typeof o === "string")) {
    meta.optimizations = eventData.optimizations;
  }
  if (typeof eventData.inline === "boolean") {
    meta.inline = eventData.inline;
  }
  if (typeof eventData.creatorMessageId === "string") {
    meta.creatorMessageId = eventData.creatorMessageId;
  }
  let payload;
  if (payloadField && payloadField in eventData) {
    const value = eventData[payloadField];
    if (value !== void 0) {
      if (!(value instanceof Uint8Array)) {
        throw new TypeError(`world-vercel v4: eventData.${payloadField} for ${data.eventType} must be a Uint8Array (the runtime's dehydrated wire form); got ${typeof value === "object" ? value === null ? "null" : value.constructor?.name ?? typeof value : typeof value}.`);
      }
      payload = value;
    }
  }
  return { payload, meta };
}
async function getEvent(runId, eventId, params, config) {
  return getEventV4(runId, eventId, params?.resolveData === "none" ? "lazy" : "resolve", config, params?.specVersion);
}
async function getWorkflowRunEvents(params, config) {
  const { pagination, resolveData = DEFAULT_RESOLVE_DATA_OPTION } = params;
  const signal = "signal" in params ? params.signal : void 0;
  const listParams = {
    ...pagination,
    remoteRefBehavior: resolveData === "none" ? "lazy" : resolveData === "skip-step-inputs" ? "skip-step-inputs" : "resolve",
    ...signal ? { signal } : {},
    // Picks the route: a spec 9 run's own reads take v5, whose list carries
    // the snapshot the orchestrator fences with (see `eventsApiVersion`).
    ..."specVersion" in params && params.specVersion !== void 0 ? { specVersion: params.specVersion } : {}
  };
  const result = await ("correlationId" in params ? getEventsByCorrelationIdV4(params.correlationId, params.runId, listParams, config) : getWorkflowRunEventsV4(params.runId, listParams, config));
  return {
    data: "correlationId" in params ? result.events.filter((event) => event.runId === params.runId) : result.events,
    // The cursor is present even on the final page because it is also the
    // incremental-load resume point. `hasMore` is the pagination signal.
    cursor: result.cursor,
    hasMore: result.hasMore,
    // The in-band fence's counters, read before the listing, when the
    // backend reports them (see `capabilities.inBandFence` in index.ts).
    ...result.snapshot ? { snapshot: result.snapshot } : {},
    // The run's event ceiling, when the backend reports it on a list.
    ...result.maxEvents !== void 0 ? { maxEvents: result.maxEvents } : {}
  };
}
function stepCreatedAtMeta(event, stepCreatedAt) {
  if (stepCreatedAt === void 0 || !Number.isFinite(stepCreatedAt)) {
    return {};
  }
  if (event.eventType !== "step_started")
    return {};
  const data = event.eventData;
  if (data?.attempt !== 1 || data.input !== void 0)
    return {};
  return { stepCreatedAt };
}
async function createWorkflowRunEventBatch(runId, events, params, config) {
  const fence = params;
  if (events.length === 0) {
    throw new WorkflowWorldError("world-vercel: createBatch requires at least one event", { status: 400 });
  }
  if (events.some(({ event }) => event.eventType === "hook_received")) {
    throw new WorkflowWorldError("world-vercel: hook_received cannot be batched (it has no entity condition, so a batch retry would append the delivery twice); send it through the single-event path", { status: 400 });
  }
  const inputs = events.map(({ event, occurredAt, computeInstanceId, stepCreatedAt }) => {
    const { payload, meta } = splitEventDataForV4(event);
    return {
      runId,
      eventType: event.eventType,
      specVersion: event.specVersion ?? 2,
      ...event.correlationId ? { correlationId: event.correlationId } : {},
      // Under slot identity this is the source of the durable createdAt, so
      // the caller's logical time is what every replay observes.
      occurredAt: occurredAt ?? /* @__PURE__ */ new Date(),
      // Per-event compute attribution (pre-claimed inline starts); rides the
      // frame meta exactly like the single POST's CreateEventParams field.
      ...computeInstanceId !== void 0 ? { computeInstanceId } : {},
      ...stepCreatedAtMeta(event, stepCreatedAt),
      // Batch responses carry entities for bookkeeping, not payload reads, so
      // default to lazy refs unless the caller explicitly asks for resolved
      // data (the same `resolveData` mapping the read paths use).
      remoteRefBehavior: params?.resolveData === "all" ? "resolve" : "lazy",
      // Per-write request attribution, exactly like the single POST's
      // `params.requestId` → `vercelId` threading, stamped per frame so
      // batched usage facts carry the same attribution.
      ...params?.requestId ? { vercelId: params.requestId } : {},
      ...fence?.inBand !== void 0 ? { inBand: fence.inBand } : {},
      ...fence?.expectedSeqInBand !== void 0 ? { expectedSeqInBand: fence.expectedSeqInBand } : {},
      ...fence?.eventCount !== void 0 ? { maxSlot: fence.eventCount } : {},
      payload,
      ...meta,
      // The batch is one fenced allocation: the backend requires every frame
      // to carry the same fence. Spread after `meta` so nothing derived from
      // the event data can override it.
      ...params?.inBand !== void 0 ? { inBand: params.inBand } : {},
      ...params?.expectedSeqInBand !== void 0 ? { expectedSeqInBand: params.expectedSeqInBand } : {}
    };
  });
  const retryConvergent = events.every(({ event }) => event.eventType !== "step_started" && event.eventType !== "step_retrying");
  const wire = await withEventPostRetry(() => createWorkflowRunEventsBatchV4({ runId, events: inputs }, config), events[0].event.eventType, { batchIdempotent: retryConvergent, inBand: params?.inBand === true });
  const superseded = wire.results.find((item) => item.error === IN_BAND_SUPERSEDED_CODE && item.status === 412);
  if (superseded?.error !== void 0) {
    throw new InBandSupersededError(superseded.message);
  }
  const report = {
    ...wire.events !== void 0 ? { events: wire.events } : {},
    ...wire.reportIncomplete === true || wire.hasMore === true ? { hasMore: true } : {},
    ...wire.allocated !== void 0 ? { allocated: wire.allocated } : {}
  };
  return {
    ...report,
    results: wire.results.map((item) => {
      if (item.error !== void 0) {
        return {
          status: item.status,
          error: item.error,
          message: item.message
        };
      }
      return {
        status: 200,
        event: item.event,
        ...item.run ? { run: item.run } : {},
        ...item.step ? { step: item.step } : {},
        ...item.wait ? { wait: item.wait } : {}
      };
    })
  };
}
async function createWorkflowRunEvent(id, data, params, config) {
  try {
    const result = await withEventPostRetry(() => createWorkflowRunEventInner(id, data, params, config), data.eventType, {
      // The atomic lazy-resume shape is deduplicated server-side by the
      // (runId, resumeId) claim, so its POST is idempotent-on-retry even
      // though plain hook_received is not; see EVENT_RETRY_ELIGIBILITY.
      // Resolved-route writes run once: a rollback after a lost response
      // must not turn a committed first attempt into a seemingly safe 404.
      idempotentHookResume: data.eventType === "hook_received" && params?.requireHookResumeDedup !== true && params?.resumeId !== void 0 && params?.resumePayloadDigest !== void 0,
      afterStepBody: params?.afterStepBody === true,
      inBand: params?.inBand === true,
      resolvedHookResume: params?.requireHookResumeDedup === true
    });
    if (data.eventType === "run_created" && !result.run) {
      throw new WorkflowWorldError(`${data.eventType} response is missing the run entity`, { code: "SCHEMA_VALIDATION" });
    }
    if (data.eventType === "run_started" && !result.run?.startedAt) {
      throw new WorkflowWorldError("run_started response is missing run.startedAt", { code: "SCHEMA_VALIDATION" });
    }
    return result;
  } catch (err) {
    if (err instanceof ReplayEventObserverError)
      throw err.error;
    if (err instanceof AfterCommitError)
      throw err.error;
    if (HookForceClaimedError.is(err) && data.eventType === "hook_received") {
      const token = data.eventData?.token;
      throw new HookForceClaimedError(typeof token === "string" ? token : err.token, err.claimedByRunId, err.claimedByHookId);
    }
    if (params?.requireHookResumeDedup !== true && isHookEventRequiringExistence(data.eventType) && WorkflowWorldError.is(err) && err.status === 404 && err.code !== void 0 && data.correlationId) {
      throw new HookNotFoundError(data.correlationId);
    }
    throw err;
  }
}
async function createWorkflowRunEventInner(id, data, params, config) {
  if (params?.v1Compat) {
    if (data.eventType === "run_cancelled" && id) {
      const run = await cancelWorkflowRunV1(id, { ...params, resolveData: entityResolveData(params.resolveData) }, config);
      return { run };
    }
    if (data.eventType === "run_created") {
      const run = await createWorkflowRunV1(data.eventData, config);
      return { run };
    }
    if (id === null) {
      throw new WorkflowWorldError(`world-vercel: v1Compat=true requires a runId for ${data.eventType}`, { status: 400 });
    }
    const wireResult = await makeRequest({
      endpoint: `/v1/runs/${encodeURIComponent(id)}/events`,
      options: { method: "POST" },
      data,
      config,
      // Match the v4 sites: parse legacy event responses with the
      // omitted-payload-tolerant wire schema. A `hook_received` response can
      // omit the required `payload` key (e.g. a resume with an `undefined`
      // payload the server never echoes back), which bare `EventSchema.parse`
      // now rejects under Zod 4.5.
      schema: VercelEventWireSchema
    });
    return { event: wireResult };
  }
  if (id === null) {
    throw new WorkflowWorldError("world-vercel v4: createWorkflowRunEvent requires a client-generated runId for run_created (the runId is part of the payload storage ref key). Generate a wrun_ ULID before calling.", { status: 400 });
  }
  if (data.eventType === "run_created") {
    const validationError = validateWorkflowRunIdTimestamp(id);
    if (validationError) {
      if (data.eventData.startHook) {
        throw new WorkflowWorldError(validationError, {
          status: 400,
          code: START_HOOK_ADMISSION_REJECTED,
          reason: validationError.includes("in the past") ? "expired" : "invalid"
        });
      }
      throw new WorkflowWorldError(validationError, { status: 400 });
    }
  }
  const remoteRefBehavior = eventNeedsResolve(data) || // Concurrent hook reconciliation consumes the committed event directly.
  // Honor its explicit request for replay-ready metadata; other mutation
  // responses keep their existing lightweight entity-only behavior.
  data.eventType === "hook_created" && params?.resolveData === "all" ? "resolve" : "lazy";
  const { payload, meta } = splitEventDataForV4(data);
  const input = {
    runId: id,
    specVersion: data.specVersion ?? 2,
    ...data.eventType === "run_started" ? {
      executorSpecVersion: executorSpecVersionFor(data.specVersion, config?.mintedSpecVersion ?? mintedSpecVersion())
    } : {},
    ...data.correlationId ? { correlationId: data.correlationId } : {},
    ...params?.requestId ? { vercelId: params.requestId } : {},
    ...params?.computeInstanceId ? { computeInstanceId: params.computeInstanceId } : {},
    ...stepCreatedAtMeta(data, params?.stepCreatedAt),
    // Slot-identity snapshot: how much of the log the writer held. Rides as
    // `maxSlot` because the v4 meta already has an unrelated telemetry
    // `eventCount`.
    ...params?.eventCount !== void 0 ? { maxSlot: params.eventCount } : {},
    // The in-band writer fence (spec >= 9). The backend requires `inBand` on
    // every write to a single-orchestrator run and ignores both on older runs.
    ...params?.inBand !== void 0 ? { inBand: params.inBand } : {},
    ...params?.expectedSeqInBand !== void 0 ? { expectedSeqInBand: params.expectedSeqInBand } : {},
    replayDivergenceCount: params?.replayDivergenceCount,
    // In-band writer fence. The backend refuses a stale in-band write with
    // 412 `in-band-superseded` (InBandSupersededError).
    ...params?.inBand !== void 0 ? { inBand: params.inBand } : {},
    ...params?.expectedSeqInBand !== void 0 ? { expectedSeqInBand: params.expectedSeqInBand } : {},
    occurredAt: params?.occurredAt ?? /* @__PURE__ */ new Date(),
    // Opt-in inline-delta: forward the cursor the runtime held before
    // this write so the server can return the authoritative event-log
    // delta on the response (events/cursor/hasMore), letting the caller
    // skip a follow-up events.list. Outside turbo the runtime sends this on
    // every write, but a server may act on only some event types (or none);
    // a response without a delta means the runtime keeps its cursor
    // and fetches when it next needs to.
    ...params?.sinceCursor ? { sinceCursor: params.sinceCursor } : {},
    ...params?.resumeId ? { resumeId: params.resumeId } : {},
    ...params?.resumePayloadDigest ? { resumePayloadDigest: params.resumePayloadDigest } : {},
    ...params?.requireHookResumeDedup ? { requireHookResumeDedup: true } : {},
    // Resilient step dispatch re-ensure marker (step_created only).
    // Advisory: the server MAY refuse it with 410 → RunExpiredError as
    // defense-in-depth when it recorded a 412 rejection for this correlation
    // id and no step entity exists.
    ...params?.viaStepDispatch ? { viaStepDispatch: true } : {},
    // The event-log page this POST returns (a preload or a `sinceCursor`
    // delta) may leave out step inputs; the created event and step entity
    // follow `remoteRefBehavior` and never do.
    ...params?.resolveData === "skip-step-inputs" ? { eventsRemoteRefBehavior: "skip-step-inputs" } : {},
    remoteRefBehavior,
    payload,
    ...meta
  };
  if (data.eventType === "run_started" && !params?.skipPreload && params?.inBand === void 0) {
    const result2 = await createWorkflowRunStartedEventV4(input, config, params?.replayEventObserver);
    const replayRun = reconstructRunFromReplayEvents(result2.events);
    if (!replayRun) {
      throw new WorkflowWorldError("v4 createEvent: run_started stream is missing lifecycle events", { code: "SCHEMA_VALIDATION" });
    }
    return {
      event: replayRun.event,
      run: replayRun.run,
      events: result2.events,
      cursor: result2.cursor,
      hasMore: result2.hasMore,
      maxEvents: result2.maxEvents
    };
  }
  if (data.eventType === "hook_received" && params?.preloadEvents === true && params.resumeId !== void 0 && params.resumePayloadDigest !== void 0) {
    const outcome = await createHookReceivedPreloadEventV4({ ...input, remoteRefBehavior: "lazy" }, config, params.replayEventObserver);
    if (outcome.kind === "materialized") {
      return outcome.result;
    }
    const { canonicalEventId, maxEvents, events, cursor, hasMore } = outcome;
    const canonicalEvent = events.find((event) => event.eventId === canonicalEventId);
    const replayRun = reconstructRunFromReplayEvents(events);
    return {
      ...canonicalEvent ? { event: canonicalEvent } : {},
      ...replayRun ? { run: replayRun.run } : {},
      events,
      cursor,
      hasMore,
      ...maxEvents !== void 0 ? { maxEvents } : {}
    };
  }
  const result = await createWorkflowRunEventV4(data.eventType === "run_started" ? { ...input, eventType: "run_started", skipPreload: true } : { ...input, eventType: data.eventType }, config);
  return result.event ? { ...result, eventCursor: `eid:${result.event.eventId}` } : result;
}
function reconstructRunFromReplayEvents(events) {
  const creation = events.find(isRunCreationEvent);
  const runStarted = events.find((event) => event.eventType === "run_started");
  if (!creation || !runStarted)
    return;
  const creationData = "eventData" in creation ? creation.eventData : void 0;
  if (!creationData?.deploymentId || !creationData.workflowName)
    return;
  const runCreated = {
    runId: creation.runId,
    specVersion: creation.specVersion,
    createdAt: creation.createdAt,
    eventData: creationData
  };
  let attributes = runCreated.eventData.attributes ?? {};
  let updatedAt = runStarted.createdAt;
  for (const event of events) {
    if (event.eventType === "attr_set") {
      attributes = applyAttributeChanges(attributes, event.eventData.changes);
      updatedAt = event.createdAt;
    }
  }
  return {
    event: runStarted,
    run: {
      runId: runCreated.runId,
      status: "running",
      deploymentId: runCreated.eventData.deploymentId,
      workflowName: runCreated.eventData.workflowName,
      specVersion: runCreated.specVersion,
      executionContext: runCreated.eventData.executionContext,
      input: runCreated.eventData.input,
      attributes,
      encryptionPublicKey: runCreated.eventData.encryptionPublicKey,
      // The start Hook echo (`start({ experimental_hook })`): the backend keeps it on
      // `run_created`, without its metadata.
      ...runCreated.eventData.startHook ? { startHook: runCreated.eventData.startHook } : {},
      startedAt: runStarted.createdAt,
      createdAt: runCreated.createdAt,
      updatedAt
    }
  };
}
function executorSpecVersionFor(runStartedSpecVersion, worldSpecVersion) {
  return (runStartedSpecVersion ?? 0) >= SPEC_VERSION_SINGLE_ORCHESTRATOR ? worldSpecVersion : Math.min(worldSpecVersion, SPEC_VERSION_SUPPORTS_HOOK_FORCE_CLAIM);
}

// node_modules/.bun/@workflow+world-vercel@5.6.1+fd0131cfa2565288/node_modules/@workflow/world-vercel/dist/events-live-feed.js
var SUBSCRIBE_FRAME_TYPE = "subscribe";
var HEARTBEAT_SILENCE_FACTOR = 3;
var GAP_FILL_PAGE_SIZE = 100;
function cursorAfterSlot(slot) {
  return `eid:${slotToEventId(slot)}`;
}
function ackedHeartbeatMs(meta) {
  const value = meta.heartbeatMs;
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : void 0;
}
var LiveFeedError = class extends Error {
  /** The backend's status, when the backend ended or refused the feed. */
  status;
  /** The backend's error code, when it sent one. */
  code;
  constructor(message, options) {
    super(message, { cause: options?.cause });
    this.name = "LiveFeedError";
    this.status = options?.status;
    this.code = options?.code;
  }
};
function pushedSlot(frame, event) {
  return typeof frame.meta.slot === "number" && Number.isSafeInteger(frame.meta.slot) ? frame.meta.slot : eventIdToSlot(event.eventId);
}
function endedByBackend(runId, frame) {
  if (frame.meta.end !== true)
    return void 0;
  const status = typeof frame.meta.status === "number" ? frame.meta.status : void 0;
  const code = typeof frame.meta.error === "string" ? frame.meta.error : void 0;
  const message = typeof frame.meta.message === "string" ? frame.meta.message : "";
  return new LiveFeedError(`world-vercel: live feed for ${runId} ended by the backend (status ${String(status ?? "absent")}, ${code ?? "no code"})${message ? `: ${message}` : ""}`, { status, code });
}
function decodePushedEvent(frame) {
  try {
    return decodeEventFrame(decodeFrame(frame.body));
  } catch {
    return void 0;
  }
}
function subscribeRunEvents(runId, afterSlot, onEvent, options = {}, config, readEventsAfter) {
  let active = true;
  let lastSlot = afterSlot;
  let teardown;
  let ownReqId;
  let acked = false;
  let silenceMs;
  let silenceTimer;
  let fillThrough = afterSlot;
  let filling = false;
  let unfilledThrough = afterSlot;
  const clearSilence = () => {
    if (silenceTimer !== void 0)
      clearTimeout(silenceTimer);
    silenceTimer = void 0;
  };
  const heard = () => {
    if (!active || silenceMs === void 0)
      return;
    clearSilence();
    silenceTimer = setTimeout(() => {
      silenceTimer = void 0;
      fail(new LiveFeedError(`world-vercel: live feed for ${runId} went silent: no push or heartbeat for ${silenceMs}ms`, { code: "run-feed-silent" }));
    }, silenceMs);
    silenceTimer.unref?.();
  };
  const stop = () => {
    active = false;
    clearSilence();
    const run = teardown;
    teardown = void 0;
    run?.();
  };
  const fail = (error) => {
    if (!active)
      return;
    stop();
    try {
      options.onError?.(error instanceof LiveFeedError ? error : new LiveFeedError(`world-vercel: live feed for ${runId} stopped: ${error instanceof Error ? error.message : String(error)}`, { cause: error }));
    } catch {
    }
  };
  const onHeartbeat = (frame) => {
    if (!active || !acked)
      return;
    if (frame.meta.reqId !== ownReqId) {
      fail(new LiveFeedError(`world-vercel: live feed for ${runId} was replaced by a later subscription on the connection`, { code: "run-feed-replaced" }));
      return;
    }
    heard();
    const slot = frame.meta.slot;
    if (typeof slot === "number" && Number.isSafeInteger(slot)) {
      fillGap(slot);
    }
  };
  const fillGap = (throughSlot) => {
    if (throughSlot > fillThrough)
      fillThrough = throughSlot;
    if (filling || !active || lastSlot >= fillThrough || fillThrough <= unfilledThrough) {
      return;
    }
    if (!readEventsAfter) {
      fail(new LiveFeedError(`world-vercel: live feed for ${runId} missed pushes up to slot ${fillThrough}`, { code: "run-feed-gap" }));
      return;
    }
    filling = true;
    void (async () => {
      try {
        while (active && lastSlot < fillThrough) {
          const page = await readEventsAfter(lastSlot);
          let advanced = false;
          for (const event of page.data) {
            if (!active)
              return;
            if (event.runId !== runId)
              continue;
            const slot = eventIdToSlot(event.eventId);
            if (slot === null || slot <= lastSlot)
              continue;
            if (slot !== lastSlot + 1)
              break;
            lastSlot = slot;
            advanced = true;
            onEvent(event);
          }
          if (!advanced) {
            unfilledThrough = fillThrough;
            break;
          }
        }
      } catch (error) {
        fail(new LiveFeedError(`world-vercel: live feed for ${runId} could not read the events it missed: ${error instanceof Error ? error.message : String(error)}`, { cause: error, code: "run-feed-gap" }));
      } finally {
        filling = false;
      }
    })();
  };
  const deliver = (frame) => {
    if (!active)
      return;
    const ended = endedByBackend(runId, frame);
    if (ended) {
      fail(ended);
      return;
    }
    heard();
    const event = decodePushedEvent(frame);
    if (!event) {
      fail(new LiveFeedError(`world-vercel: live feed for ${runId} received a malformed run_event frame`));
      return;
    }
    if (event.runId !== runId)
      return;
    const slot = pushedSlot(frame, event);
    if (slot !== null) {
      if (slot <= lastSlot)
        return;
      lastSlot = slot;
    }
    onEvent(event);
  };
  if (!isWsEventsTransportPossible()) {
    queueMicrotask(() => fail(new LiveFeedError("world-vercel: live feed unavailable, the events WS transport is off")));
    return stop;
  }
  void import("./ws-transport-LIEQNOE7.mjs").then(({ openWsChannel: openWsChannel2, resolveWsTransport }) => {
    if (!active)
      return;
    const release2 = openWsChannel2(runId, config);
    const resolved = release2 ? resolveWsTransport(runId, config) : void 0;
    if (!release2 || resolved?.kind !== "open") {
      release2?.();
      fail(new LiveFeedError(`world-vercel: live feed unavailable for ${runId}, this World has no events WS channel`));
      return;
    }
    const removeSubscriber = resolved.transport.addPushSubscriber({
      onPush: deliver,
      onHeartbeat,
      onClose: fail
    });
    teardown = () => {
      removeSubscriber();
      release2();
    };
    return resolved.transport.request((reqId) => {
      ownReqId = reqId;
      return encodeFrame({ reqId, type: SUBSCRIBE_FRAME_TYPE, afterSlot }, new Uint8Array(0));
    }).then((reply) => {
      const { status } = reply.meta;
      if (typeof status === "number" && status >= 200 && status < 300) {
        if (!active)
          return;
        acked = true;
        const heartbeatMs = ackedHeartbeatMs(reply.meta);
        if (heartbeatMs !== void 0) {
          silenceMs = heartbeatMs * HEARTBEAT_SILENCE_FACTOR;
          heard();
        }
        return;
      }
      fail(new LiveFeedError(`world-vercel: live feed subscription for ${runId} refused (status ${String(status ?? "absent")}, type ${String(reply.meta.type ?? "absent")})`));
    });
  }).catch(fail);
  return stop;
}

// node_modules/.bun/@workflow+world-vercel@5.6.1+fd0131cfa2565288/node_modules/@workflow/world-vercel/dist/hooks.js
function filterHookData(hook, resolveData) {
  if (resolveData === "none") {
    const { metadataRef: _metadataRef, ...rest } = hook;
    return rest;
  }
  return normalizeHookData(hook);
}
var HookWithRefsSchema = HookSchema.omit({
  metadata: true
}).extend({
  metadataRef: external_exports.any().optional()
});
async function listHooks(params, config) {
  const { runId, pagination, resolveData = DEFAULT_RESOLVE_DATA_OPTION } = params;
  const searchParams = new URLSearchParams();
  if (pagination?.limit)
    searchParams.set("limit", pagination.limit.toString());
  if (pagination?.cursor)
    searchParams.set("cursor", pagination.cursor);
  if (pagination?.sortOrder)
    searchParams.set("sortOrder", pagination.sortOrder);
  const remoteRefBehavior = resolveData === "none" ? "lazy" : "resolve";
  searchParams.set("remoteRefBehavior", remoteRefBehavior);
  if (runId)
    searchParams.set("runId", runId);
  const queryString = searchParams.toString();
  const endpoint = `/v2/hooks${queryString ? `?${queryString}` : ""}`;
  const response = await makeRequest({
    endpoint,
    options: { method: "GET" },
    config,
    schema: PaginatedResponseSchema(remoteRefBehavior === "lazy" ? HookWithRefsSchema : HookSchema)
  });
  return {
    ...response,
    data: response.data.map((hook) => filterHookData(hook, resolveData))
  };
}
async function getHook(hookId, params, config) {
  const resolveData = params?.resolveData || "all";
  const endpoint = `/v2/hooks/${encodeURIComponent(hookId)}`;
  const hook = await makeRequest({
    endpoint,
    options: { method: "GET" },
    config,
    schema: HookSchema
  });
  return filterHookData(hook, resolveData);
}
async function getHookByToken(token, config) {
  try {
    return await makeRequest({
      endpoint: `/v2/hooks/by-token?token=${encodeURIComponent(token)}`,
      options: {
        method: "GET"
      },
      config,
      schema: HookSchema
    });
  } catch (error) {
    if (WorkflowWorldError.is(error) && error.status === 404) {
      throw new HookNotFoundError(token);
    }
    throw error;
  }
}

// node_modules/.bun/@workflow+world-vercel@5.6.1+fd0131cfa2565288/node_modules/@workflow/world-vercel/dist/snapshots.js
var import_undici = __toESM(require_undici(), 1);
function headersToRecord2(headers) {
  const record = {};
  for (const [key, value] of headers) {
    record[key] = value;
  }
  return record;
}
function snapshotDiag(fields) {
  if (!HTTP_DEBUG_ENABLED)
    return;
  console.debug("[workflow:world-vercel:http] WORLD_SNAPSHOT_DIAG", fields);
}
var MAX_SNAPSHOT_ENVELOPE_BYTES = 64 * 1024 * 1024;
function createSnapshotsStorage(config) {
  return {
    async save(runId, data, metadata) {
      const t0 = performance.now();
      const { baseUrl, headers } = await getHttpConfig(config);
      const url = `${baseUrl}/v2/runs/${encodeURIComponent(runId)}/snapshot`;
      const envelope = encodeSnapshotEnvelope(metadata, data);
      if (envelope.byteLength > MAX_SNAPSHOT_ENVELOPE_BYTES) {
        snapshotDiag({
          op: "save",
          runId,
          outcome: "too_large",
          wireBytes: envelope.byteLength
        });
        throw new WorkflowWorldError(`Snapshot for run ${runId} is ${envelope.byteLength} bytes, over the ${MAX_SNAPSHOT_ENVELOPE_BYTES}-byte limit; not uploading`, { url });
      }
      headers.set("Content-Type", "application/octet-stream");
      headers.set("X-Snapshot-Events-Cursor", metadata.eventsCursor ?? "");
      headers.set("X-Snapshot-Created-At", metadata.createdAt.toISOString());
      await injectTraceContextIntoHeaders(headers);
      const putStart = performance.now();
      const response = await (0, import_undici.request)(url, {
        method: "PUT",
        body: envelope,
        headers: headersToRecord2(headers),
        dispatcher: getDispatcher(config)
      });
      const putDurationMs = Math.round(performance.now() - putStart);
      if (response.statusCode < 200 || response.statusCode >= 300) {
        const text = await response.body.text().catch(() => "");
        throw new WorkflowWorldError(`PUT /v2/runs/${runId}/snapshot -> HTTP ${response.statusCode}: ${text}`, { url, status: response.statusCode });
      }
      await response.body.text();
      snapshotDiag({
        op: "save",
        runId,
        // Bytes received from the core — already compressed and
        // encrypted upstream. The world transports them opaquely
        // (envelope framing adds the metadata header).
        wireBytes: envelope.byteLength,
        putDurationMs,
        totalDurationMs: Math.round(performance.now() - t0)
      });
    },
    async load(runId) {
      const t0 = performance.now();
      const { baseUrl, headers } = await getHttpConfig(config);
      const url = `${baseUrl}/v2/runs/${encodeURIComponent(runId)}/snapshot`;
      headers.set("Accept", "application/octet-stream");
      await injectTraceContextIntoHeaders(headers);
      const getStart = performance.now();
      const response = await fetch(url, {
        method: "GET",
        headers,
        // A 3xx here is a misdirected request, not a hop to take: following it
        // would re-send `x-vercel-trusted-oidc-idp-token` to whatever host the
        // `Location` names, since fetch only strips `Authorization` across
        // origins.
        redirect: "manual",
        // eslint-disable-next-line @typescript-eslint/no-explicit-any -- undici dispatcher
        dispatcher: getDispatcher(config)
      });
      const getDurationMs = Math.round(performance.now() - getStart);
      if (response.status === 404) {
        await response.text().catch(() => {
        });
        snapshotDiag({
          op: "load",
          runId,
          outcome: "not_found",
          getDurationMs,
          totalDurationMs: Math.round(performance.now() - t0)
        });
        return null;
      }
      if (!response.ok) {
        const text = await response.text().catch(() => "");
        throw new WorkflowWorldError(`GET /v2/runs/${runId}/snapshot -> HTTP ${response.status}: ${text}`, { url, status: response.status });
      }
      const buffer = await response.arrayBuffer();
      const envelope = new Uint8Array(buffer);
      const decoded = decodeSnapshotEnvelope(envelope);
      snapshotDiag({
        op: "load",
        runId,
        outcome: decoded ? "ok" : "undecodable_envelope",
        wireBytes: envelope.byteLength,
        getDurationMs,
        totalDurationMs: Math.round(performance.now() - t0)
      });
      return decoded;
    },
    async delete(runId) {
      const { baseUrl, headers } = await getHttpConfig(config);
      const url = `${baseUrl}/v2/runs/${encodeURIComponent(runId)}/snapshot`;
      await injectTraceContextIntoHeaders(headers);
      const response = await fetch(url, {
        method: "DELETE",
        headers,
        redirect: "manual",
        // eslint-disable-next-line @typescript-eslint/no-explicit-any -- undici dispatcher
        dispatcher: getDispatcher(config)
      });
      if (!response.ok && response.status !== 404) {
        const text = await response.text().catch(() => "");
        throw new WorkflowWorldError(`DELETE /v2/runs/${runId}/snapshot -> HTTP ${response.status}: ${text}`, { url, status: response.status });
      }
      await response.text();
    }
  };
}

// node_modules/.bun/@workflow+world-vercel@5.6.1+fd0131cfa2565288/node_modules/@workflow/world-vercel/dist/storage.js
function createStorage(config) {
  const snapshots = createSnapshotsStorage(config);
  const storage = {
    // Storage interface with namespaced methods
    runs: {
      get: ((id, params) => getWorkflowRun(id, params, config)),
      waitForTerminalStatus: ((id, params) => waitForWorkflowRunTerminalStatus(id, params, config)),
      getMany: ((ids, params) => getWorkflowRuns(ids, params, config)),
      list: ((params) => listWorkflowRuns(params, config)),
      experimentalSetAttributes: (runId, changes, options) => experimentalSetAttributes(runId, changes, options, config),
      cancelMany: (request) => cancelWorkflowRuns(request, config)
    },
    steps: {
      get: ((runId, stepId, params) => getStep(runId, stepId, params, config)),
      list: ((params) => listWorkflowRunSteps(params, config))
    },
    events: {
      create: (runId, data, params) => createWorkflowRunEvent(runId, data, params, config),
      createBatch: (runId, events, params) => createWorkflowRunEventBatch(runId, events, params, config),
      get: (runId, eventId, params) => getEvent(runId, eventId, params, config),
      list: (params) => getWorkflowRunEvents(params, config),
      listByCorrelationId: (params) => getWorkflowRunEvents(params, config)
    },
    hooks: {
      get: (hookId, params) => getHook(hookId, params, config),
      getByToken: (token) => getHookByToken(token, config),
      list: (params) => listHooks(params, config)
    },
    experimental_snapshots: snapshots
  };
  return {
    runs: instrumentObject("world.runs", storage.runs),
    steps: instrumentObject("world.steps", storage.steps),
    events: {
      ...instrumentObject("world.events", storage.events),
      // Outside the instrumentation: it returns its unsubscribe synchronously
      // and stays open for a whole blocked wait, so a per-call span would
      // measure nothing.
      subscribe: (runId, afterSlot, onEvent, options) => subscribeRunEvents(
        runId,
        afterSlot,
        onEvent,
        options,
        config,
        // Fills a gap a heartbeat reveals: the log after the last slot the
        // subscription delivered, as the runtime's own poll reads it.
        (after) => storage.events.list({
          runId,
          pagination: {
            sortOrder: "asc",
            limit: GAP_FILL_PAGE_SIZE,
            ...after >= 1 ? { cursor: cursorAfterSlot(after) } : {}
          },
          resolveData: "all",
          specVersion: SPEC_VERSION_SINGLE_ORCHESTRATOR
        })
      )
    },
    hooks: instrumentObject("world.hooks", storage.hooks),
    experimental_snapshots: instrumentObject("world.experimental_snapshots", snapshots)
  };
}

// node_modules/.bun/@workflow+world-vercel@5.6.1+fd0131cfa2565288/node_modules/@workflow/world-vercel/dist/stream-chunks.js
var MAX_CHUNKS_PER_STREAM_WRITE = 1e3;
function normalizeStreamChunks(chunks) {
  const encoder2 = new TextEncoder();
  return chunks.map((chunk) => typeof chunk === "string" ? encoder2.encode(chunk) : chunk);
}
function encodeMultiChunks(chunks) {
  return encodeNormalizedMultiChunks(normalizeStreamChunks(chunks));
}
function encodeNormalizedMultiChunks(binaryChunks) {
  let totalSize = 0;
  for (const binary of binaryChunks) {
    totalSize += 4 + binary.length;
    if (totalSize > 4294967295) {
      throw new RangeError(`encoded stream chunks exceed the u32 body-length limit: ${totalSize} bytes`);
    }
  }
  const result = new Uint8Array(totalSize);
  const view = new DataView(result.buffer);
  let offset = 0;
  for (const binary of binaryChunks) {
    view.setUint32(offset, binary.length, false);
    offset += 4;
    result.set(binary, offset);
    offset += binary.length;
  }
  return result;
}

// node_modules/.bun/@workflow+world-vercel@5.6.1+fd0131cfa2565288/node_modules/@workflow/world-vercel/dist/ws-stream-session.js
var import_oidc3 = __toESM(require_dist(), 1);

// node_modules/.bun/@workflow+world-vercel@5.6.1+fd0131cfa2565288/node_modules/@workflow/world-vercel/dist/stream-ws-protocol-v1.js
var STREAM_WS_V1_MAX_CHUNKS_PER_WRITE = MAX_CHUNKS_PER_STREAM_WRITE;
var STREAM_WS_V1_MAX_CHUNK_BYTES = 10 * 1024 * 1024;
var STREAM_WS_V1_WRITE_ENVELOPE_MAX_BYTES = 128;
var CHUNK_RECORD_PREFIX_BYTES = 4;
var NonnegativeIntegerSchema = external_exports.number().int().nonnegative();
var RequestIdSchema = NonnegativeIntegerSchema;
var StreamWriterIdSchema = external_exports.string().regex(/^wrtr_[0123456789ABCDEFGHJKMNPQRSTVWXYZ]{26}$/);
var StreamWsWriteRequestMetaSchema = external_exports.object({
  type: external_exports.literal("write"),
  reqId: RequestIdSchema,
  chunkSeq: NonnegativeIntegerSchema,
  numChunks: external_exports.number().int().positive().max(STREAM_WS_V1_MAX_CHUNKS_PER_WRITE)
});
var StreamWsCloseRequestMetaSchema = external_exports.object({
  type: external_exports.literal("close"),
  reqId: RequestIdSchema
});
var StreamWsRequestMetaSchema = external_exports.discriminatedUnion("type", [
  StreamWsWriteRequestMetaSchema,
  StreamWsCloseRequestMetaSchema
]);
var StreamWsWriteAckMetaSchema = external_exports.object({
  type: external_exports.literal("write_ack"),
  reqId: RequestIdSchema
});
var StreamWsCloseAckMetaSchema = external_exports.object({
  type: external_exports.literal("close_ack"),
  reqId: RequestIdSchema
});
var StreamWsErrorMetaSchema = external_exports.object({
  type: external_exports.literal("error"),
  reqId: RequestIdSchema.optional(),
  status: external_exports.number().int(),
  message: external_exports.string().optional(),
  retryAfter: external_exports.string().optional()
});
var StreamWsDrainMetaSchema = external_exports.object({
  type: external_exports.literal("drain"),
  reason: external_exports.enum(["auth_expiry", "max_duration"]),
  graceMs: NonnegativeIntegerSchema
});
var StreamWsReplyMetaSchema = external_exports.discriminatedUnion("type", [
  StreamWsWriteAckMetaSchema,
  StreamWsCloseAckMetaSchema,
  StreamWsErrorMetaSchema,
  StreamWsDrainMetaSchema
]);
function getStreamWsProtocolV1Url(baseUrl, runId, streamId, writerId) {
  const parsedWriterId = StreamWriterIdSchema.parse(writerId);
  const url = new URL(baseUrl);
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  url.pathname = `${url.pathname.replace(/\/$/, "")}/websockets/v1/runs/${encodeURIComponent(runId)}/streams/${encodeURIComponent(streamId)}`;
  url.search = new URLSearchParams({ writerId: parsedWriterId }).toString();
  return url;
}
function encodeStreamWsWriteRequest(meta, chunks) {
  const parsed = StreamWsWriteRequestMetaSchema.parse(meta);
  if (parsed.numChunks !== chunks.length) {
    throw new Error(`stream WebSocket write declares ${parsed.numChunks} chunks but received ${chunks.length}`);
  }
  const binaryChunks = normalizeStreamChunks(chunks);
  for (const chunk of binaryChunks) {
    const byteLength = chunk.byteLength;
    if (byteLength > STREAM_WS_V1_MAX_CHUNK_BYTES) {
      throw new Error(`stream WebSocket chunk is ${byteLength} bytes; maximum is ${STREAM_WS_V1_MAX_CHUNK_BYTES}`);
    }
  }
  return encodeFrame(parsed, encodeNormalizedMultiChunks(binaryChunks));
}
function streamWsWriteBatchEnd(chunks, start, maxMessageBytes) {
  const countEnd = Math.min(chunks.length, start + STREAM_WS_V1_MAX_CHUNKS_PER_WRITE);
  let bytes = STREAM_WS_V1_WRITE_ENVELOPE_MAX_BYTES + CHUNK_RECORD_PREFIX_BYTES + chunks[start].byteLength;
  let end = start + 1;
  while (end < countEnd) {
    bytes += CHUNK_RECORD_PREFIX_BYTES + chunks[end].byteLength;
    if (bytes > maxMessageBytes)
      break;
    end++;
  }
  return end;
}
function encodeStreamWsCloseRequest(meta) {
  return encodeFrame(StreamWsCloseRequestMetaSchema.parse(meta), new Uint8Array());
}
function parseStreamWsReply(meta, body) {
  if (body.byteLength !== 0) {
    throw new Error("stream WebSocket reply body must be empty");
  }
  return StreamWsReplyMetaSchema.parse(meta);
}

// node_modules/.bun/@workflow+world-vercel@5.6.1+fd0131cfa2565288/node_modules/@workflow/world-vercel/dist/ws-stream-connect.js
var STREAM_WS_INITIAL_CONNECT_TIMEOUT_MS = 1e4;
var STREAM_WS_RECONNECT_BUDGET_MS = 250;
var STREAM_WS_CLOSE_BUDGET_MS = 250;
function beginNormalWsClose(ws, reason) {
  if (ws.readyState === 3)
    return;
  let timedOut = false;
  const observed = new Promise((resolve2) => {
    let settled = false;
    const finish = () => {
      if (settled)
        return;
      settled = true;
      clearTimeout(timer);
      resolve2();
    };
    const timer = setTimeout(() => {
      timedOut = true;
      finish();
    }, STREAM_WS_CLOSE_BUDGET_MS);
    timer.unref?.();
    ws.once("close", finish);
  });
  const cleanup = trace("workflow.stream.ws.close.cleanup", async (span) => {
    await observed;
    span?.setAttribute("workflow.stream.ws.close_cleanup_timeout", timedOut);
  });
  void import("./functions-CRFCR6GM.mjs").then(({ waitUntil: waitUntil2 }) => waitUntil2(cleanup)).catch(() => {
  });
  void cleanup.catch(() => {
  });
  ws.close(1e3, reason);
}

// node_modules/.bun/@workflow+world-vercel@5.6.1+fd0131cfa2565288/node_modules/@workflow/world-vercel/dist/ws-stream-session.js
var MAX_IDLE_RECONNECTS = 3;
function now() {
  return performance.now();
}
function firstWriteAttributes(write, connection, sessionCreatedAt) {
  if (!write)
    return {};
  return {
    "workflow.stream.ws.session_first_write": write.sessionFirstWrite,
    "workflow.stream.ws.connection_first_write": connection?.firstWriteSent === false,
    "workflow.stream.ws.connection_attempt": connection?.attempt ?? 0,
    "workflow.stream.ws.session_to_write_ms": write.startedAt - sessionCreatedAt
  };
}
function recordFirstWriteSetup(span, write, connection) {
  if (connection)
    connection.firstWriteSent = true;
  const openedAt = connection?.openedAt;
  const socketStartedAt = connection?.socketStartedAt;
  const configFinishedAt = connection?.configFinishedAt;
  span?.setAttributes({
    "workflow.stream.ws.write_wait_for_open_ms": openedAt ? Math.max(0, openedAt - write.startedAt) : 0,
    ...socketStartedAt && configFinishedAt ? {
      "workflow.stream.ws.connect_setup_ms": socketStartedAt - configFinishedAt
    } : {},
    ...socketStartedAt && openedAt ? { "workflow.stream.ws.connect_ms": openedAt - socketStartedAt } : {},
    ...configFinishedAt && connection ? {
      "workflow.stream.ws.config_token_ms": configFinishedAt - connection.configStartedAt
    } : {}
  });
}
function recordFirstWriteSend(span, write, connection, pending) {
  const sentAt = now();
  pending.sentAt = sentAt;
  span?.setAttributes({
    "workflow.stream.ws.write_to_send_ms": sentAt - write.startedAt,
    ...connection?.openedAt ? {
      "workflow.stream.ws.open_to_send_ms": Math.max(0, sentAt - connection.openedAt)
    } : {}
  });
}
function recordFirstWriteReply(span, write, pending) {
  if (pending?.sentAt === void 0 || pending.replyReceivedAt === void 0) {
    return;
  }
  const processedAt = now();
  span?.setAttributes({
    "workflow.stream.ws.send_to_reply_ms": pending.replyReceivedAt - pending.sentAt,
    "workflow.stream.ws.reply_processing_ms": processedAt - pending.replyReceivedAt,
    "workflow.stream.ws.write_total_ms": processedAt - write.startedAt
  });
}
var OIDC_FORCE_REFRESH_BUFFER_MS = 24 * 60 * 60 * 1e3;
function readAuthorization(headers) {
  return headers.get("authorization");
}
var StreamWsRequestNotSentError = class extends Error {
  constructor(error) {
    super(error instanceof Error ? error.message : String(error), {
      cause: error
    });
    this.name = "StreamWsRequestNotSentError";
  }
};
var StreamWsThrottledError = class extends Error {
  retryAfter;
  constructor(message, retryAfter) {
    super(message);
    this.retryAfter = retryAfter;
    this.name = "StreamWsThrottledError";
  }
};
var StreamWsCloseRetriableError = class extends Error {
  constructor(message) {
    super(message);
    this.name = "StreamWsCloseRetriableError";
  }
};
function asBytes(raw) {
  if (raw instanceof Uint8Array)
    return raw;
  if (typeof raw === "string")
    return new TextEncoder().encode(raw);
  return new Uint8Array(raw);
}
var VercelStreamWriteSession = class {
  runId;
  name;
  writerId;
  config;
  writeHttp;
  closeHttp;
  connectAfterFirstWrite;
  mode = "connecting";
  socket;
  connect = Promise.resolve();
  transportDecision = Promise.resolve();
  tail = Promise.resolve();
  inbound = Promise.resolve();
  nextReqId = 1;
  pending;
  poisonError;
  /** The socket that returned a 429 whose retry is still waiting. */
  throttledSocket;
  /** Aborted on dispose or poison, ending any throttle wait early. */
  terminated = new AbortController();
  wsUrl;
  closeAcknowledged = false;
  idleReconnects = 0;
  drainReason;
  drainTimer;
  releaseDrainWait;
  lastAuthorization = null;
  sessionCreatedAt = now();
  sessionHasWrite = false;
  connectionAttempt = 0;
  connectionTiming;
  constructor(runId, name, writerId, config, writeHttp, closeHttp, connectAfterFirstWrite) {
    this.runId = runId;
    this.name = name;
    this.writerId = writerId;
    this.config = config;
    this.writeHttp = writeHttp;
    this.closeHttp = closeHttp;
    this.connectAfterFirstWrite = connectAfterFirstWrite;
    if (connectAfterFirstWrite) {
      this.mode = "deferred";
    } else {
      this.startInitialConnect();
    }
  }
  write(chunkSeq, chunks) {
    const timing = {
      startedAt: now(),
      sessionFirstWrite: !this.sessionHasWrite
    };
    this.sessionHasWrite = true;
    return this.enqueue(() => this.writeInternal(chunkSeq, chunks, timing));
  }
  async writeInternal(chunkSeq, chunks, timing) {
    this.assertUsable();
    if (this.mode === "deferred") {
      await this.writeFirstGroup(chunks, timing);
      return;
    }
    if (this.mode === "waiting_to_connect") {
      await this.writeSecondGroupAndStartConnect(chunks, timing);
      return;
    }
    if (this.shouldWriteHttpWhileConnecting()) {
      await this.writeWhileInitialConnectRuns(chunks, timing);
      return;
    }
    await this.transportDecision;
    this.assertUsable();
    if (this.mode === "http") {
      await this.writeHttpOrFail(chunks);
      return;
    }
    const maxMessageBytes = wsMaxMessageBytes();
    const binaryChunks = normalizeStreamChunks(chunks);
    for (let offset = 0; offset < chunks.length; ) {
      const end = streamWsWriteBatchEnd(binaryChunks, offset, maxMessageBytes);
      const batch = binaryChunks.slice(offset, end);
      let reply;
      try {
        reply = await this.requestRetryingThrottle("write", (reqId) => encodeStreamWsWriteRequest({
          type: "write",
          reqId,
          chunkSeq: chunkSeq + offset,
          numChunks: batch.length
        }, batch), offset === 0 ? timing : void 0, { chunkSeq: chunkSeq + offset, numChunks: batch.length }, maxMessageBytes);
      } catch (error) {
        if (!(error instanceof StreamWsRequestNotSentError))
          throw error;
        this.fallbackToHttpBeforeSend();
        await this.writeHttpOrFail(chunks.slice(offset));
        return;
      }
      if (reply.type !== "write_ack") {
        throw this.poison(new Error(`stream WebSocket write received ${reply.type}`));
      }
      offset = end;
    }
  }
  /**
   * An HTTP write whose outcome may be unknown fails the writer, as on every
   * other transport, so a queued write cannot apply ahead of it.
   */
  async writeHttpOrFail(chunks) {
    try {
      await this.writeHttp(chunks);
    } catch (error) {
      this.failUnknown(error);
      throw this.poisonError;
    }
  }
  shouldWriteHttpWhileConnecting() {
    return this.mode === "connecting" && this.connectionAttempt === 1;
  }
  async writeWhileInitialConnectRuns(chunks, timing) {
    try {
      await this.writeHttp(chunks, {
        "workflow.stream.ws.session_first_write": timing.sessionFirstWrite,
        "workflow.stream.ws.connection_attempt": this.connectionAttempt,
        "workflow.stream.ws.connecting_at_write": true,
        "workflow.stream.ws.session_to_write_ms": timing.startedAt - this.sessionCreatedAt
      });
    } catch (error) {
      this.failUnknown(error);
      throw this.poisonError;
    }
  }
  async writeSecondGroupAndStartConnect(chunks, timing) {
    try {
      await this.writeHttp(chunks, {
        "workflow.stream.ws.session_first_write": timing.sessionFirstWrite,
        "workflow.stream.ws.connection_attempt": 0,
        "workflow.stream.ws.connecting_at_write": false,
        "workflow.stream.ws.connect_after_http_group": 2,
        "workflow.stream.ws.session_to_write_ms": timing.startedAt - this.sessionCreatedAt
      }, () => {
        if (this.mode !== "waiting_to_connect")
          return;
        this.startInitialConnect();
      });
    } catch (error) {
      this.failUnknown(error);
      throw this.poisonError;
    }
  }
  async writeFirstGroup(chunks, timing) {
    try {
      await this.writeHttp(chunks, {
        "workflow.stream.ws.session_first_write": timing.sessionFirstWrite,
        "workflow.stream.ws.connection_attempt": 0,
        "workflow.stream.ws.connecting_at_write": false,
        "workflow.stream.ws.connect_deferred_at_write": true,
        "workflow.stream.ws.http_group_ordinal": 1,
        "workflow.stream.ws.session_to_write_ms": timing.startedAt - this.sessionCreatedAt
      });
    } catch (error) {
      this.failUnknown(error);
      throw this.poisonError;
    }
    if (this.mode === "deferred")
      this.mode = "waiting_to_connect";
  }
  release() {
    return this.enqueue(async () => {
      if (this.mode === "closed" || this.mode === "poisoned")
        return;
      this.fallbackToHttpBeforeSend("stream writer released");
    });
  }
  dispose() {
    if (this.mode === "closed")
      return;
    this.mode = "closed";
    this.terminated.abort();
    this.finishDrainWait();
    const pending = this.pending;
    this.pending = void 0;
    if (pending) {
      clearTimeout(pending.timer);
      pending.reject(new Error("stream writer transport disposed"));
    }
    this.socket?.close(1e3, "stream writer disposed");
  }
  close() {
    return this.enqueue(async () => {
      this.assertUsable();
      if (this.mode === "deferred" || this.mode === "waiting_to_connect" || this.connectAfterFirstWrite && this.mode === "connecting" && this.connectionAttempt === 1) {
        await this.closeHttp();
        this.mode = "closed";
        this.socket?.close(1e3, "stream closed over HTTP");
        return;
      }
      await this.transportDecision;
      this.assertUsable();
      if (this.mode === "http") {
        await this.closeHttp();
        this.mode = "closed";
        return;
      }
      await this.closeOverWs();
    });
  }
  async closeOverWs() {
    let reply;
    try {
      reply = await this.requestRetryingThrottle("close", (reqId) => encodeStreamWsCloseRequest({ type: "close", reqId }));
    } catch (error) {
      const httpRetry = error instanceof StreamWsRequestNotSentError || error instanceof StreamWsCloseRetriableError;
      if (!httpRetry)
        throw error;
      this.fallbackToHttpBeforeSend();
      await this.closeHttp();
      this.mode = "closed";
      return;
    }
    if (reply.type !== "close_ack") {
      throw this.poison(new Error(`stream WebSocket close received ${reply.type}`));
    }
    this.mode = "closed";
    if (this.socket)
      beginNormalWsClose(this.socket, "stream closed");
  }
  enqueue(operation) {
    const result = this.tail.then(operation);
    this.tail = result.catch(() => {
    });
    return result;
  }
  assertUsable() {
    if (this.mode === "poisoned")
      throw this.poisonError;
    if (this.mode === "closed")
      throw new Error("stream writer is closed");
  }
  startInitialConnect() {
    this.mode = "connecting";
    this.connect = this.startConnect();
    this.transportDecision = this.makeTransportDecision(false);
  }
  /** One shared bounded decision for all operations queued while connecting. */
  makeTransportDecision(reconnecting) {
    return new Promise((resolve2) => {
      let decided = false;
      const decide = () => {
        if (decided)
          return;
        decided = true;
        clearTimeout(timer);
        resolve2();
      };
      const timer = setTimeout(() => {
        if (this.mode === "connecting") {
          this.mode = "http";
          this.socket?.close(1e3, "connect budget expired");
        }
        decide();
      }, reconnecting ? STREAM_WS_RECONNECT_BUDGET_MS : STREAM_WS_INITIAL_CONNECT_TIMEOUT_MS);
      timer.unref?.();
      void this.connect.then(decide);
    });
  }
  startConnect(forceRefresh = false) {
    const startedAt = now();
    const timing = {
      attempt: ++this.connectionAttempt,
      configStartedAt: startedAt,
      firstWriteSent: false
    };
    this.connectionTiming = timing;
    return this.connectSocket(forceRefresh, timing).catch(() => {
      if (this.mode === "connecting")
        this.mode = "http";
    });
  }
  async connectSocket(forceRefresh, timing) {
    if (!isWsStreamsTransportEnabled()) {
      this.mode = "http";
      return;
    }
    if (forceRefresh) {
      await (0, import_oidc3.getVercelOidcToken)({
        expirationBufferMs: OIDC_FORCE_REFRESH_BUFFER_MS
      }).catch(() => void 0);
    }
    const httpPromise = getHttpConfig(this.config).then((http2) => {
      timing.configFinishedAt = now();
      return http2;
    });
    const [{ WebSocket: WebSocketImpl }, http] = await Promise.all([
      import("./wrapper-J3WBTVHZ.mjs"),
      httpPromise
    ]);
    if (this.mode !== "connecting")
      return;
    if (forceRefresh && readAuthorization(http.headers) === this.lastAuthorization) {
      this.mode = "http";
      return;
    }
    this.lastAuthorization = readAuthorization(http.headers);
    if (http.usingProxy) {
      this.mode = "http";
      return;
    }
    if (this.mode !== "connecting")
      return;
    const url = getStreamWsProtocolV1Url(http.baseUrl, this.runId, this.name, this.writerId);
    this.wsUrl = url.toString();
    await withHttpClientSpan({
      method: "GET",
      url: this.wsUrl,
      spanName: "workflow.stream.ws.connect",
      attributes: { "workflow.stream.transport": "ws" }
    }, async () => {
      await injectTraceContextIntoHeaders(http.headers);
      if (this.mode !== "connecting")
        return;
      timing.socketStartedAt = now();
      const ws = new WebSocketImpl(url, {
        headers: headersToRecord(http.headers)
      });
      this.socket = ws;
      ws.binaryType = "nodebuffer";
      await new Promise((resolve2) => {
        let opened = false;
        const fallback = () => {
          if (opened)
            return;
          if (this.mode === "connecting")
            this.mode = "http";
          resolve2();
        };
        ws.once("open", () => {
          opened = true;
          timing.openedAt = now();
          if (this.mode !== "connecting") {
            ws.close(1e3, "HTTP fallback selected");
            resolve2();
            return;
          }
          this.mode = "ws";
          resolve2();
        });
        ws.once("unexpected-response", (_request, response) => {
          const res = response;
          res.resume?.();
          res.destroy?.();
          ws.close(1e3, "upgrade declined");
          fallback();
        });
        ws.once("error", (error) => {
          if (!opened) {
            fallback();
            return;
          }
          void this.inbound.then(() => {
            if (ws !== this.socket)
              return;
            if (this.isIdleThrottledSocket(ws)) {
              this.leaveThrottledSocketForHttp();
              return;
            }
            this.failUnknown(error);
          });
        });
        ws.once("close", (code) => {
          if (!opened) {
            fallback();
            return;
          }
          void this.inbound.then(() => this.handleSocketClose(Number(code), ws));
        });
        ws.on("message", (raw) => {
          const receivedAt = now();
          this.inbound = this.inbound.then(() => this.handleMessage(asBytes(raw), receivedAt));
        });
      });
    });
  }
  async handleMessage(raw, receivedAt) {
    try {
      const frame = decodeFrame(raw);
      const reply = parseStreamWsReply(frame.meta, frame.body);
      if (reply.type === "drain") {
        this.handleDrain(reply.reason, reply.graceMs);
        return;
      }
      const pending = this.pending;
      if (!pending || reply.reqId === void 0 || reply.reqId !== pending.reqId) {
        if (reply.type === "error") {
          throw new Error(`stream WebSocket connection failed (${reply.status}): ${reply.message ?? "unknown error"}`);
        }
        throw new Error("stream WebSocket reply cannot be correlated");
      }
      this.pending = void 0;
      pending.replyReceivedAt = receivedAt;
      clearTimeout(pending.timer);
      if (reply.type === "close_ack")
        this.closeAcknowledged = true;
      if (reply.type === "error") {
        pending.reject(this.requestError(pending, reply));
      } else {
        if (reply.type === "write_ack")
          this.idleReconnects = 0;
        pending.resolve(reply);
      }
    } catch (error) {
      this.failUnknown(error);
    }
  }
  handleDrain(reason, graceMs) {
    if (this.mode === "draining") {
      if (reason === "auth_expiry")
        this.drainReason = reason;
      return;
    }
    if (this.mode !== "ws")
      return;
    this.mode = "draining";
    this.drainReason = reason;
    this.transportDecision = new Promise((resolve2) => {
      this.releaseDrainWait = resolve2;
    });
    const socket = this.socket;
    this.drainTimer = setTimeout(() => {
      this.drainTimer = void 0;
      if (this.mode !== "draining" || socket !== this.socket)
        return;
      if (this.pending) {
        this.failUnknown(new Error("stream WebSocket drain expired before request reply"));
        return;
      }
      socket?.close(1001, "stream drain grace expired");
      this.handleSocketClose(1001, socket);
    }, Math.min(graceMs, 2147483647));
    this.drainTimer.unref?.();
  }
  handleSocketClose(code, socket = this.socket) {
    if (socket !== this.socket)
      return;
    if (this.drainTimer) {
      clearTimeout(this.drainTimer);
      this.drainTimer = void 0;
    }
    if (this.mode === "closed" || this.mode === "http" || this.mode === "poisoned" || this.closeAcknowledged) {
      return;
    }
    if (this.pending) {
      this.failUnknown(new Error("stream WebSocket closed before reply"));
      return;
    }
    if (socket && this.isIdleThrottledSocket(socket) && this.mode === "ws") {
      this.leaveThrottledSocketForHttp();
      return;
    }
    if (this.mode === "draining" && code !== 1001) {
      this.drainReason = void 0;
      this.mode = "http";
      this.socket = void 0;
      this.finishDrainWait();
      return;
    }
    if (this.mode === "draining") {
      const forceRefresh = this.drainReason === "auth_expiry";
      this.drainReason = void 0;
      if (this.idleReconnects >= MAX_IDLE_RECONNECTS) {
        this.mode = "http";
        this.socket = void 0;
        this.finishDrainWait();
        return;
      }
      this.idleReconnects++;
      this.mode = "connecting";
      this.socket = void 0;
      this.connect = this.startConnect(forceRefresh);
      const nextDecision = this.makeTransportDecision(true);
      this.transportDecision = nextDecision;
      void nextDecision.then(() => this.finishDrainWait());
      return;
    }
    if (this.idleReconnects >= MAX_IDLE_RECONNECTS) {
      this.mode = "http";
      this.socket = void 0;
      return;
    }
    this.idleReconnects++;
    this.mode = "connecting";
    this.socket = void 0;
    this.connect = this.startConnect();
    this.transportDecision = this.makeTransportDecision(true);
  }
  async request(operation, buildFrame, writeTiming, writeMetadata, maxMessageBytes = wsMaxMessageBytes()) {
    this.assertUsable();
    const ws = this.socket;
    if (this.mode !== "ws" || !ws || ws.readyState !== 1) {
      throw new StreamWsRequestNotSentError(new Error("stream WebSocket is not open before send"));
    }
    const reqId = this.nextReqId++;
    let frame;
    try {
      frame = buildFrame(reqId);
    } catch (error) {
      throw new StreamWsRequestNotSentError(error);
    }
    if (frame.byteLength > maxMessageBytes) {
      throw new StreamWsRequestNotSentError(new Error(`stream WebSocket message is ${frame.byteLength} bytes; maximum is ${maxMessageBytes}`));
    }
    const connectionTiming = this.connectionTiming;
    const connectionFirstWrite = connectionTiming?.firstWriteSent === false;
    const detailedTiming = writeTiming && (writeTiming.sessionFirstWrite || connectionFirstWrite) ? writeTiming : void 0;
    return withHttpClientSpan({
      method: "POST",
      url: this.wsUrl ?? "ws://unknown",
      spanName: "workflow.stream.write",
      attributes: {
        "workflow.stream.transport": "ws",
        "workflow.stream.ws.req_id": reqId,
        ...writeMetadata ? {
          "workflow.stream.ws.chunk_seq": writeMetadata.chunkSeq,
          "workflow.stream.ws.num_chunks": writeMetadata.numChunks
        } : {},
        ...firstWriteAttributes(detailedTiming, connectionTiming, this.sessionCreatedAt)
      }
    }, async (span) => {
      if (detailedTiming) {
        recordFirstWriteSetup(span, detailedTiming, connectionTiming);
      }
      let pending;
      const response = new Promise((resolve2, reject) => {
        const timer = setTimeout(() => {
          this.failUnknown(new Error(`stream WebSocket request ${reqId} timed out with no reply`));
        }, getRequestTimeoutMs());
        timer.unref?.();
        pending = { reqId, operation, resolve: resolve2, reject, timer };
        this.pending = pending;
        try {
          if (detailedTiming) {
            recordFirstWriteSend(span, detailedTiming, connectionTiming, pending);
          }
          ws.send(frame, (error) => {
            if (!error)
              return;
            this.failUnknown(error);
          });
        } catch (error) {
          this.failUnknown(error);
        }
      });
      try {
        return await response;
      } finally {
        if (detailedTiming) {
          recordFirstWriteReply(span, detailedTiming, pending);
        }
      }
    });
  }
  finishDrainWait() {
    if (this.drainTimer) {
      clearTimeout(this.drainTimer);
      this.drainTimer = void 0;
    }
    const release2 = this.releaseDrainWait;
    this.releaseDrainWait = void 0;
    release2?.();
  }
  fallbackToHttpBeforeSend(reason = "HTTP fallback before send") {
    this.mode = "http";
    this.drainReason = void 0;
    const socket = this.socket;
    this.socket = void 0;
    this.transportDecision = Promise.resolve();
    this.finishDrainWait();
    if (socket)
      beginNormalWsClose(socket, reason);
  }
  /**
   * Classifies a correlated error and applies its session effect
   * synchronously, before a close the server queued behind it is handled.
   */
  requestError(pending, reply) {
    const detail = `(${reply.status}): ${reply.message ?? "unknown error"}`;
    if (reply.status === 429) {
      this.throttledSocket = this.socket;
      return new StreamWsThrottledError(`stream WebSocket ${pending.operation} throttled ${detail}`, parseRetryAfter(reply.retryAfter));
    }
    if (pending.operation === "close" && reply.status >= 500 && reply.status <= 599) {
      this.fallbackToHttpBeforeSend("stream close retried over HTTP");
      return new StreamWsCloseRetriableError(`stream WebSocket close failed ${detail}`);
    }
    const poisoned = this.poison(new Error(`stream WebSocket request failed ${detail}`));
    this.socket?.close(1011, "stream request failed");
    return poisoned;
  }
  /**
   * Sends one request, resending it (same frame contents, new reqId) after
   * each correlated 429 on the shared event-write throttle budget. A resend
   * whose socket closed meanwhile, or one past the budget, throws
   * StreamWsRequestNotSentError, which callers turn into an HTTP fallback.
   */
  async requestRetryingThrottle(operation, buildFrame, writeTiming, writeMetadata, maxMessageBytes) {
    const waitOutThrottle = createThrottleWaiter(operation === "write" ? "writing stream chunks" : "writing stream close", "bounded");
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.request(operation, buildFrame, attempt === 0 ? writeTiming : void 0, writeMetadata, maxMessageBytes);
      } catch (error) {
        if (!(error instanceof StreamWsThrottledError))
          throw error;
        await this.waitOutThrottle(waitOutThrottle, error);
      }
    }
  }
  async waitOutThrottle(wait, error) {
    try {
      await wait(error, this.terminated.signal);
    } catch {
      this.assertUsable();
      this.fallbackToHttpBeforeSend("stream request throttled");
      throw new StreamWsRequestNotSentError(error);
    } finally {
      this.throttledSocket = void 0;
    }
    await this.transportDecision;
    this.assertUsable();
  }
  isIdleThrottledSocket(socket) {
    return !this.pending && socket === this.throttledSocket && socket === this.socket;
  }
  /**
   * The connection ended after a retryable rejection with nothing outstanding:
   * the rejected request did not apply, so it and everything after it can go
   * over HTTP rather than reconnecting.
   */
  leaveThrottledSocketForHttp() {
    this.drainReason = void 0;
    this.mode = "http";
    this.socket = void 0;
    this.finishDrainWait();
  }
  failUnknown(error) {
    const poisoned = this.poison(error);
    this.finishDrainWait();
    const pending = this.pending;
    this.pending = void 0;
    if (pending) {
      clearTimeout(pending.timer);
      pending.reject(poisoned);
    }
    this.socket?.close(1011, "unknown stream write outcome");
  }
  poison(error) {
    if (this.mode !== "poisoned") {
      this.mode = "poisoned";
      this.poisonError = error;
      this.terminated.abort();
    }
    return this.poisonError;
  }
};
function createStreamWriteSession(runId, name, writerId, config, writeHttp, closeHttp, connectAfterFirstWrite = true) {
  return new VercelStreamWriteSession(runId, name, StreamWriterIdSchema.parse(writerId), config, writeHttp, closeHttp, connectAfterFirstWrite);
}

// node_modules/.bun/@workflow+world-vercel@5.6.1+fd0131cfa2565288/node_modules/@workflow/world-vercel/dist/streamer.js
var MAX_CHUNKS_PER_REQUEST = MAX_CHUNKS_PER_STREAM_WRITE;
function getStreamUrl(name, runId, httpConfig) {
  return new URL(`${httpConfig.baseUrl}/v2/runs/${encodeURIComponent(runId)}/stream/${encodeURIComponent(name)}`);
}
function getStreamReadUrl(name, runId, httpConfig) {
  return new URL(`${httpConfig.baseUrl}/v3/runs/${encodeURIComponent(runId)}/stream/${encodeURIComponent(name)}`);
}
function streamSpanAttributes(args) {
  return {
    ...WorkflowRunId(args.runId),
    ...WorkflowStreamName(args.name),
    ...WorkflowStreamOperation(args.operation),
    ...typeof args.startIndex === "number" ? WorkflowStreamStartIndex(args.startIndex) : {}
  };
}
async function createStreamReadError(response) {
  const fallback = `Failed to fetch stream: ${response.status}`;
  if (response.status !== 410) {
    return new StreamError(fallback, { status: response.status });
  }
  try {
    const body = await response.json();
    return errorForResponse(response.status, typeof body.message === "string" ? body.message : fallback, { code: body.error, details: body.details });
  } catch {
    return new StreamError(fallback, { status: response.status });
  }
}
function toStreamError(message, cause) {
  if (WorkflowWorldError.is(cause) || EntityConflictError.is(cause) || RunExpiredError.is(cause) || StreamError.is(cause) || StreamExpiredError.is(cause) || TooEarlyError.is(cause) || ThrottleError.is(cause) || PreconditionFailedError.is(cause)) {
    return cause;
  }
  return new StreamError(message, { cause });
}
function createStreamRequestError(operation, url, response, text) {
  const context = [
    `PUT ${url.origin}${url.pathname}`,
    ...getVercelDiagnostics(response.headers)
  ];
  return new StreamError(`Stream ${operation} failed: HTTP ${response.status} (${context.join("; ")}): ${text}`, { url: url.toString(), status: response.status });
}
var StreamInfoResponseSchema = external_exports.object({
  tailIndex: external_exports.number(),
  done: external_exports.boolean()
});
var StreamChunksResponseSchema = external_exports.object({
  data: external_exports.array(external_exports.object({
    index: external_exports.number(),
    data: external_exports.instanceof(Uint8Array)
  })),
  cursor: external_exports.string().nullable(),
  hasMore: external_exports.boolean(),
  done: external_exports.boolean()
});
async function writeStreamSessionOverHttp(runId, name, chunks, config, attributes, onRequestDispatched) {
  const httpConfig = await getHttpConfig(config);
  httpConfig.headers.set("X-Stream-Multi", "true");
  const pageSize = MAX_CHUNKS_PER_REQUEST;
  for (let offset = 0; offset < chunks.length; offset += pageSize) {
    const url = getStreamUrl(name, runId, httpConfig);
    const response = await instrumentedFetch({
      method: "PUT",
      url: url.toString(),
      body: encodeMultiChunks(chunks.slice(offset, offset + pageSize)),
      headers: httpConfig.headers,
      dispatcher: getStreamDispatcher(config),
      retryStreamAppend: !config?.dispatcher,
      timeoutMs: null,
      logLabel: url.pathname,
      spanName: "workflow.stream.write",
      durationAttribute: "workflow.stream.write.chunk_rtt",
      onRequestDispatched: offset === 0 ? onRequestDispatched : void 0,
      attributes: {
        ...streamSpanAttributes({
          runId,
          name,
          operation: "write_multi"
        }),
        ...offset === 0 ? attributes : void 0
      },
      buildError: async (res) => createStreamRequestError("write", url, res, await res.text())
    });
    await response.text();
  }
}
async function closeStreamSessionOverHttp(runId, name, config) {
  const httpConfig = await getHttpConfig(config);
  httpConfig.headers.set("X-Stream-Done", "true");
  const url = getStreamUrl(name, runId, httpConfig);
  const response = await instrumentedFetch({
    method: "PUT",
    url: url.toString(),
    headers: httpConfig.headers,
    dispatcher: getStreamCloseDispatcher(config),
    timeoutMs: null,
    logLabel: url.pathname,
    spanName: "workflow.stream.write",
    durationAttribute: "workflow.stream.write.chunk_rtt",
    attributes: streamSpanAttributes({ runId, name, operation: "close" }),
    buildError: async (res) => createStreamRequestError("close", url, res, await res.text())
  });
  await response.text();
}
function createStreamer(config) {
  return {
    streams: {
      ...isWsStreamsTransportEnabled() && !getHttpUrl(config).usingProxy ? {
        createWriteSession(runId, name, { writerId }) {
          return createStreamWriteSession(runId, name, writerId, config, (chunks, attributes, onRequestDispatched) => writeStreamSessionOverHttp(runId, name, chunks, config, attributes, onRequestDispatched), () => closeStreamSessionOverHttp(runId, name, config));
        }
      } : {},
      async write(runId, name, chunk) {
        const resolvedRunId = await runId;
        const httpConfig = await getHttpConfig(config);
        const url = getStreamUrl(name, resolvedRunId, httpConfig);
        const response = await instrumentedFetch({
          method: "PUT",
          url: url.toString(),
          body: chunk,
          headers: httpConfig.headers,
          dispatcher: getStreamDispatcher(config),
          retryStreamAppend: !config?.dispatcher,
          timeoutMs: null,
          transportErrorCode: "STREAM_ERROR",
          logLabel: url.pathname,
          spanName: "workflow.stream.write",
          durationAttribute: "workflow.stream.write.chunk_rtt",
          attributes: streamSpanAttributes({
            runId: resolvedRunId,
            name,
            operation: "write"
          }),
          buildError: async (res) => createStreamRequestError("write", url, res, await res.text())
        });
        await response.text();
      },
      async writeMulti(runId, name, chunks) {
        if (chunks.length === 0)
          return;
        const resolvedRunId = await runId;
        const httpConfig = await getHttpConfig(config);
        httpConfig.headers.set("X-Stream-Multi", "true");
        for (let i = 0; i < chunks.length; i += MAX_CHUNKS_PER_REQUEST) {
          const batch = chunks.slice(i, i + MAX_CHUNKS_PER_REQUEST);
          const body = encodeMultiChunks(batch);
          const url = getStreamUrl(name, resolvedRunId, httpConfig);
          const response = await instrumentedFetch({
            method: "PUT",
            url: url.toString(),
            body,
            headers: httpConfig.headers,
            dispatcher: getStreamDispatcher(config),
            retryStreamAppend: !config?.dispatcher,
            timeoutMs: null,
            transportErrorCode: "STREAM_ERROR",
            logLabel: url.pathname,
            spanName: "workflow.stream.write",
            durationAttribute: "workflow.stream.write.chunk_rtt",
            attributes: streamSpanAttributes({
              runId: resolvedRunId,
              name,
              operation: "write_multi"
            }),
            buildError: async (res) => createStreamRequestError("write", url, res, await res.text())
          });
          await response.text();
        }
      },
      async close(runId, name) {
        const resolvedRunId = await runId;
        const httpConfig = await getHttpConfig(config);
        httpConfig.headers.set("X-Stream-Done", "true");
        const url = getStreamUrl(name, resolvedRunId, httpConfig);
        const response = await instrumentedFetch({
          method: "PUT",
          url: url.toString(),
          headers: httpConfig.headers,
          // Close is idempotent (unlike chunk appends), so its dispatcher
          // retries 5xx, as required by the server's close-barrier protocol,
          // which surfaces transient reconciliation states as retriable
          // 503s with the stream left durably closing.
          dispatcher: getStreamCloseDispatcher(config),
          timeoutMs: null,
          transportErrorCode: "STREAM_ERROR",
          logLabel: url.pathname,
          spanName: "workflow.stream.write",
          durationAttribute: "workflow.stream.write.chunk_rtt",
          attributes: streamSpanAttributes({
            runId: resolvedRunId,
            name,
            operation: "close"
          }),
          buildError: async (res) => createStreamRequestError("close", url, res, await res.text())
        });
        await response.text();
      },
      async get(runId, name, startIndex) {
        const httpConfig = await getHttpConfig(config);
        httpConfig.headers.set("Accept", "application/json");
        const url = getStreamReadUrl(name, runId, httpConfig);
        if (typeof startIndex === "number") {
          url.searchParams.set("startIndex", String(startIndex));
        }
        const response = await instrumentedFetch({
          method: "GET",
          url: url.toString(),
          headers: httpConfig.headers,
          dispatcher: void 0,
          timeoutMs: null,
          transportErrorCode: "STREAM_ERROR",
          logLabel: url.pathname,
          spanName: "workflow.stream.read.connect",
          attributes: streamSpanAttributes({
            runId,
            name,
            operation: "read",
            startIndex
          }),
          buildError: createStreamReadError
        });
        if (!response.body) {
          throw new StreamError("No response body for stream", {
            url: url.toString()
          });
        }
        return response.body;
      },
      async getChunks(runId, name, options) {
        const params = new URLSearchParams();
        if (options?.limit != null) {
          params.set("limit", String(options.limit));
        }
        if (options?.cursor) {
          params.set("cursor", options.cursor);
        }
        const qs = params.toString();
        const endpoint = `/v2/runs/${encodeURIComponent(runId)}/streams/${encodeURIComponent(name)}/chunks${qs ? `?${qs}` : ""}`;
        try {
          return await makeRequest({
            endpoint,
            config,
            schema: StreamChunksResponseSchema
          });
        } catch (cause) {
          throw toStreamError(`Failed to read stream chunks for ${name}`, cause);
        }
      },
      async getInfo(runId, name) {
        const endpoint = `/v2/runs/${encodeURIComponent(runId)}/streams/${encodeURIComponent(name)}/info`;
        try {
          return await makeRequest({
            endpoint,
            config,
            schema: StreamInfoResponseSchema
          });
        } catch (cause) {
          throw toStreamError(`Failed to read stream info for ${name}`, cause);
        }
      },
      async list(runId) {
        const httpConfig = await getHttpConfig(config);
        const url = new URL(`${httpConfig.baseUrl}/v2/runs/${encodeURIComponent(runId)}/streams`);
        const response = await instrumentedFetch({
          method: "GET",
          url: url.toString(),
          headers: httpConfig.headers,
          dispatcher: void 0,
          timeoutMs: null,
          transportErrorCode: "STREAM_ERROR",
          logLabel: url.pathname,
          buildError: (res) => new StreamError(`Failed to list streams: ${res.status}`, {
            url: url.toString(),
            status: res.status
          })
        });
        try {
          return await response.json();
        } catch (cause) {
          throw toStreamError("Failed to parse stream list response", cause);
        }
      }
    }
  };
}

// node_modules/.bun/@workflow+world-vercel@5.6.1+fd0131cfa2565288/node_modules/@workflow/world-vercel/dist/index.js
function createWorld2(config) {
  const projectId = config?.projectConfig?.projectId || process.env.VERCEL_PROJECT_ID;
  const specVersion = mintedSpecVersion(process.env, { inBandFence: true });
  config = { ...config, mintedSpecVersion: specVersion };
  return {
    // The version is what tells the backend which id scheme a run uses: it is
    // stamped on `run_created` and read back on every later write, so a run
    // created before spec 6 keeps its ULIDs for its whole life even though this
    // adapter now asks for slot-numbered ids.
    //
    // Declared as the runtime's current version rather than as the literal
    // version that introduced slots: a bump has to move this declaration with
    // it, or the runtime's compatibility floor rises past the adapter shipped
    // alongside it and rejects it (see `assertWorldSupportsRuntimeProtocol`).
    specVersion,
    capabilities: {
      hookRetention: { active: true },
      // `start({ experimental_hook })` admission. Only used when a caller passes `experimental_hook` to
      // `start()`. See `start-hook.ts` in @workflow/world for the contract the
      // server implements.
      atomicStartHook: { active: true },
      // One orchestrator delivery per single-orchestrator run at a time: its
      // orchestrator messages carry the run id as a VQS concurrency key on
      // the flow topic (see queue.ts). Spec-8 runs keep the shared,
      // unserialized flow topic.
      //
      // Part of the spec-9 contract rather than capabilities: the backend
      // stores an in-band event's `occurredAt` as its `createdAt` (clamped
      // only for clock skew beyond an hour ahead or a week behind), and
      // orders a batch per entity (409 `batch-earlier-item-failed` behind a
      // refused item of the same correlation id).
      maxConcurrency: true,
      // Vercel deployments are atomic and immutable, so a deployment id names
      // one fixed build for its whole lifetime.
      deploymentAffinity: true,
      // `queue()` passes `experimental_hold` to Vercel Queues' send-and-hold.
      // Support, not configuration: a queue service with it switched off
      // answers `not_held` / `unsupported` and delivers the message as usual.
      experimental_queueHold: true,
      // Cached hook writes use a distinct endpoint that rejects before writing
      // when the backend cannot enforce the required deduplication contract.
      resolvedHookResume: true,
      // The backend fences in-band writes on every sealed-log run (spec >= 7,
      // the backend's event sequencer): a stale one is refused with 412
      // `in-band-superseded`, carrying the run's `seq` and `seqInBand`
      // (`InBandSupersededError`), and nothing is allocated for it. On an
      // older run an in-band write is a 400 `in-band-fence-unsupported`,
      // never an unfenced write, so a client fences by the run's spec
      // version. A list response carries `snapshot` and a single create
      // carries `allocated` where the backend reports them (events-v4.ts); a
      // run whose list carries no snapshot is still fenced, and its refusals
      // carry the counters. Single-orchestrator runs (spec >= 9) always list
      // one, which the runtime requires.
      inBandFence: true,
      // The server implements the takeover protocol behind
      // `createHook({ experimental_force: true })`. Static rather than
      // attested per lookup,
      // because the decision is made at `createHook()` time, before any
      // lookup; against a server that has it switched off (or predates it)
      // a forced creation is answered with `hook_conflict`, which the
      // runtime reports as an unsupported-World failure rather than a win.
      hookForceClaim: true,
      // Stored with the run (inline, or behind `uploadDynamicWorkflowCode`
      // for large definitions). The server refuses a dynamic `run_created`
      // for a project outside its rollout, so `start()` fails at the write.
      dynamicWorkflowCode: true
      // NOTE: the backend half of resumeHook()'s lazy path (that
      // the server enforces the `(runId, resumeId)` dedup constraint) is
      // NO LONGER a static world capability here. It is attested per-lookup by
      // the server via `Hook.resumeCapabilities.hookResumeDedupVersion`
      // (response-only, recomputed every by-token read). This lets a server
      // rollback or kill switch drop new resumes to the sequential path
      // immediately, without a redeploy of this adapter.
    },
    validateRunExecutionContext,
    getRuntimeDeadline: getDeadline,
    ...createQueue(config),
    ...createStorage(config),
    analytics: createAnalytics(config),
    ...instrumentObject("world.streams", createStreamer(config)),
    createRunId,
    regionForRunId,
    describeRun,
    // Reports the environment this client's writes land in, so `start()` can
    // stamp it into the queue message and the consuming deployment can detect
    // that it was handed a run created against a different environment.
    getEnvironment: () => resolveClientEnvironment(config),
    // Deferred storage for a dynamic run's workflow code, used only when the
    // definition is too large to ride the `run_created` frame inline.
    uploadDynamicWorkflowCode: (runId, params) => uploadDynamicWorkflowCode(runId, params, config),
    getEncryptionKeyForRun: createGetEncryptionKeyForRun(projectId, config?.projectConfig?.teamId, config?.token, config?.dispatcher),
    resolveLatestDeploymentId: createResolveLatestDeploymentId(config),
    telemetry: { recordStepExecution }
  };
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/runtime/world.js
function getRuntimeRequire() {
  try {
    return createRequire(
      /* webpackIgnore: true */
      /* turbopackIgnore: true */
      pathToFileURL(process.cwd() + "/package.json").href
    );
  } catch {
    return createRequire(
      /* webpackIgnore: true */
      /* turbopackIgnore: true */
      import.meta.url
    );
  }
}
var WorldCache = /* @__PURE__ */ Symbol.for("@workflow/world//cache");
var StubbedWorldCache = /* @__PURE__ */ Symbol.for("@workflow/world//stubbedCache");
var WorldCachePromise = /* @__PURE__ */ Symbol.for("@workflow/world//cachePromise");
var StubbedWorldCachePromise = /* @__PURE__ */ Symbol.for("@workflow/world//stubbedCachePromise");
var globalSymbols = globalThis;
function createWorldFromModule(mod) {
  if (typeof mod.createWorld === "function") {
    return mod.createWorld();
  }
  if (typeof mod.default === "function") {
    return mod.default();
  }
  if (mod.default && typeof mod.default === "object") {
    return mod.default;
  }
  throw new Error("Invalid target world module: must export createWorld(), a default factory, or a default World instance.");
}
function resolveModulePath(specifier) {
  if (specifier.startsWith("file://")) {
    return specifier;
  }
  if (specifier.startsWith("/")) {
    return pathToFileURL(
      /* webpackIgnore: true */
      /* turbopackIgnore: true */
      specifier
    ).href;
  }
  if (specifier.startsWith("./") || specifier.startsWith("../")) {
    return pathToFileURL(
      /* webpackIgnore: true */
      /* turbopackIgnore: true */
      process.cwd() + "/" + specifier
    ).href;
  }
  try {
    return pathToFileURL(
      /* webpackIgnore: true */
      /* turbopackIgnore: true */
      getRuntimeRequire().resolve(
        /* webpackIgnore: true */
        /* turbopackIgnore: true */
        specifier
      )
    ).href;
  } catch {
    return specifier;
  }
}
var createWorld3 = async () => {
  const targetWorld = resolveWorkflowTargetWorld();
  if (isVercelWorldTarget(targetWorld)) {
    const staleEnvVars = [
      "WORKFLOW_VERCEL_PROJECT",
      "WORKFLOW_VERCEL_TEAM",
      "WORKFLOW_VERCEL_AUTH_TOKEN",
      "WORKFLOW_VERCEL_ENV"
    ].filter((key) => process.env[key]);
    if (staleEnvVars.length > 0 && process.env.VERCEL === "1") {
      console.warn(`[workflow] Warning: ${staleEnvVars.join(", ")} env var(s) are set but have no effect at runtime. These are only used by the Workflow CLI. Remove them from your Vercel project environment variables.`);
    }
    return createWorld2();
  }
  if (targetWorld === "local") {
    return createWorld({
      dataDir: process.env.WORKFLOW_LOCAL_DATA_DIR
    });
  }
  let mod;
  try {
    mod = getRuntimeRequire()(
      /* webpackIgnore: true */
      /* turbopackIgnore: true */
      targetWorld
    );
  } catch {
    const resolvedPath = resolveModulePath(targetWorld);
    mod = await import(
      /* @vite-ignore */
      /* webpackIgnore: true */
      /* turbopackIgnore: true */
      resolvedPath
    );
  }
  if (typeof mod === "function") {
    return mod();
  }
  try {
    return await createWorldFromModule(mod);
  } catch {
    throw new Error(`Invalid target world module: ${targetWorld}, must export a createWorld function or a default function that returns a World instance.`);
  }
};
var getWorld = async () => {
  if (globalSymbols[WorldCache]) {
    assertWorldSupportsRuntimeProtocol(globalSymbols[WorldCache]);
    return globalSymbols[WorldCache];
  }
  if (!globalSymbols[WorldCachePromise]) {
    globalSymbols[WorldCachePromise] = createWorld3().catch((err) => {
      globalSymbols[WorldCachePromise] = void 0;
      throw err;
    });
  }
  globalSymbols[WorldCache] = await globalSymbols[WorldCachePromise];
  assertWorldSupportsRuntimeProtocol(globalSymbols[WorldCache]);
  return globalSymbols[WorldCache];
};
var setWorld = (world) => {
  globalSymbols[WorldCache] = world;
  globalSymbols[StubbedWorldCache] = world;
  globalSymbols[WorldCachePromise] = void 0;
  globalSymbols[StubbedWorldCachePromise] = void 0;
};
var GetWorldFnKey = /* @__PURE__ */ Symbol.for("@workflow/world//getWorldFn");
globalThis[GetWorldFnKey] ??= getWorld;

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/runtime/run-spec-routing.js
async function resolveRunSpec(message) {
  const stamped = message.runInput?.specVersion ?? message.runContext?.specVersion ?? message.runSpecVersion;
  if (stamped !== void 0)
    return { specVersion: stamped };
  const world = await getWorld();
  try {
    const run = await trace2("workflow.route.resolve_spec", () => world.runs.get(message.runId, { resolveData: "none" }));
    if (!run)
      return { specVersion: world.specVersion };
    return { specVersion: run.specVersion ?? SPEC_VERSION_LEGACY, run };
  } catch (error) {
    if (WorkflowRunNotFoundError.is(error)) {
      return { specVersion: world.specVersion };
    }
    throw error;
  }
}
function withRunSpecVersion(payload, specVersion) {
  if (specVersion === void 0)
    return payload;
  if (typeof payload !== "object" || payload === null)
    return payload;
  const message = payload;
  if (typeof message.runId !== "string" || "runSpecVersion" in message) {
    return payload;
  }
  return { ...message, runSpecVersion: specVersion };
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/runtime/helpers.js
var DEFAULT_HEALTH_CHECK_TIMEOUT = 3e4;
var SAFE_WORKFLOW_NAME_PATTERN = /^[a-zA-Z0-9_\-./@()[\]]+$/;
function getWorkflowQueueName(workflowName, namespace) {
  if (!SAFE_WORKFLOW_NAME_PATTERN.test(workflowName)) {
    throw new Error(`Invalid workflow name "${workflowName}": must only contain alphanumeric characters, underscores, hyphens, dots, forward slashes, at signs, parentheses, or square brackets`);
  }
  const prefix2 = getQueueTopicPrefix("workflow", resolveQueueNamespace(namespace));
  return `${prefix2}${workflowName}`;
}
var generateId = monotonicFactory();
function getHealthCheckStreamName(correlationId) {
  return `__health_check__${correlationId}`;
}
var DYNAMIC_WORKFLOW_VERSION = 1;
function parseHealthCheckPayload(message) {
  const result = HealthCheckPayloadSchema.safeParse(message);
  if (result.success) {
    return result.data;
  }
  return void 0;
}
function generateHealthCheckRunId(correlationId) {
  return `wrun_hc_${correlationId}`;
}
async function handleHealthCheckMessage(healthCheck2, worldSpecVersion) {
  const world = await getWorldLazy();
  const streamName = getHealthCheckStreamName(healthCheck2.correlationId);
  let encryptionPublicKey;
  const probeRunId = healthCheck2.probeRunId ?? healthCheck2.runId;
  if (probeRunId) {
    try {
      const rawKey = await world.getEncryptionKeyForRun?.(probeRunId);
      if (rawKey) {
        encryptionPublicKey = bytesToBase64((await deriveRunKeyPair(rawKey)).publicKey);
      }
    } catch (err) {
      runtimeLogger.warn("Health check could not derive a run public key; the caller will fall back to a key lookup", {
        correlationId: healthCheck2.correlationId,
        error: err instanceof Error ? err.message : String(err)
      });
    }
  }
  const response = JSON.stringify({
    healthy: true,
    correlationId: healthCheck2.correlationId,
    specVersion: worldSpecVersion ?? SPEC_VERSION_CURRENT,
    workflowCoreVersion: version2,
    nodeVersion: getCurrentNodeVersion(),
    // We are executing inside the target deployment, so this constant reflects
    // the *consumer's* hook-resume protocol version, exactly what a
    // cross-deployment caller needs to gate its parallel resume path on.
    hookResumeInputVersion: HOOK_RESUME_INPUT_VERSION,
    childRunCompletionVersion: CHILD_RUN_COMPLETION_VERSION,
    // Advertised only when this deployment has opted in to executing
    // dynamic workflow code; an absent field reads as "unsupported".
    ...isDynamicWorkflowsEnabled() ? { dynamicWorkflowVersion: DYNAMIC_WORKFLOW_VERSION } : {},
    ...encryptionPublicKey ? { encryptionPublicKey } : {},
    ...world.capabilities ? { capabilities: world.capabilities } : {},
    timestamp: Date.now()
  });
  const fakeRunId = generateHealthCheckRunId(healthCheck2.correlationId);
  await world.streams.write(fakeRunId, streamName, response);
  await world.streams.close(fakeRunId, streamName);
}
var HEALTH_CHECK_POLL_INTERVAL = 100;
var HEALTH_CHECK_READ_TIMEOUT = 500;
function withDeadline(promise, ms) {
  let timer;
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(`Operation timed out after ${ms}ms`)), ms);
    })
  ]).finally(() => clearTimeout(timer));
}
async function readStreamWithTimeout(reader, readTimeout) {
  const chunks = [];
  let done = false;
  let timedOut = false;
  while (!done && !timedOut) {
    const readPromise = reader.read();
    const timeoutPromise = new Promise((resolve2) => setTimeout(() => {
      timedOut = true;
      resolve2({ done: true, value: void 0 });
    }, readTimeout));
    const result = await Promise.race([readPromise, timeoutPromise]);
    done = result.done;
    if (result.value)
      chunks.push(result.value);
  }
  return { chunks, timedOut };
}
function parseHealthCheckResponse(chunks) {
  if (chunks.length === 0)
    return null;
  const totalLength = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
  const combined = new Uint8Array(totalLength);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.length;
  }
  const responseText = new TextDecoder().decode(combined);
  let response;
  try {
    response = JSON.parse(responseText);
  } catch {
    if (responseText.length > 0) {
      return { healthy: true, format: "text" };
    }
    return null;
  }
  if (typeof response !== "object" || response === null || !("healthy" in response) || typeof response.healthy !== "boolean") {
    return null;
  }
  const r = response;
  const parsed = {
    healthy: r.healthy,
    format: "json"
  };
  if (typeof r.specVersion === "number") {
    parsed.specVersion = r.specVersion;
  }
  if (typeof r.workflowCoreVersion === "string") {
    parsed.workflowCoreVersion = r.workflowCoreVersion;
  }
  if (typeof r.nodeVersion === "string") {
    parsed.nodeVersion = r.nodeVersion;
  }
  if (typeof r.encryptionPublicKey === "string") {
    parsed.encryptionPublicKey = r.encryptionPublicKey;
  }
  if (typeof r.hookResumeInputVersion === "number") {
    parsed.hookResumeInputVersion = r.hookResumeInputVersion;
  }
  if (typeof r.childRunCompletionVersion === "number") {
    parsed.childRunCompletionVersion = r.childRunCompletionVersion;
  }
  if (typeof r.dynamicWorkflowVersion === "number") {
    parsed.dynamicWorkflowVersion = r.dynamicWorkflowVersion;
  }
  const capabilities = parseWorldCapabilities(r.capabilities);
  if (capabilities) {
    parsed.capabilities = capabilities;
  }
  return parsed;
}
async function healthCheck(world, options) {
  const timeout = options?.timeout ?? DEFAULT_HEALTH_CHECK_TIMEOUT;
  const correlationId = world.createRunId?.() ?? generateId();
  const streamName = getHealthCheckStreamName(correlationId);
  const queueName = `${getQueueTopicPrefix("workflow", resolveQueueNamespace(options?.namespace))}health_check`;
  const startTime = Date.now();
  try {
    await world.queue(queueName, {
      __healthCheck: true,
      correlationId,
      // Sent as `probeRunId`, never `runId`: a 4.x responder would parse a
      // `runId`-bearing probe as a run invocation (see
      // `HealthCheckPayloadSchema`).
      ...options?.runId ? { probeRunId: options.runId } : {}
    }, {
      // Use JSON transport so the health check works against both
      // old (JSON-only) and new (dual) deployments.
      specVersion: SPEC_VERSION_LEGACY,
      deploymentId: options?.deploymentId
    });
    while (Date.now() - startTime < timeout) {
      try {
        const remainingMs = timeout - (Date.now() - startTime);
        const stream = await withDeadline(world.streams.get(generateHealthCheckRunId(correlationId), streamName), remainingMs);
        const reader = stream.getReader();
        const { chunks, timedOut } = await readStreamWithTimeout(reader, HEALTH_CHECK_READ_TIMEOUT);
        if (timedOut) {
          try {
            reader.cancel();
          } catch {
          }
          await new Promise((resolve2) => setTimeout(resolve2, HEALTH_CHECK_POLL_INTERVAL));
          continue;
        }
        const response = parseHealthCheckResponse(chunks);
        if (response) {
          return {
            ...response,
            latencyMs: Date.now() - startTime
          };
        }
        await new Promise((resolve2) => setTimeout(resolve2, HEALTH_CHECK_POLL_INTERVAL));
      } catch {
        await new Promise((resolve2) => setTimeout(resolve2, HEALTH_CHECK_POLL_INTERVAL));
      }
    }
    return {
      healthy: false,
      error: `Health check timed out after ${timeout}ms`
    };
  } catch (error) {
    return {
      healthy: false,
      error: error instanceof Error ? error.message : String(error)
    };
  }
}
function eventPaginationContractError(runId, message) {
  return new WorkflowWorldError(`Event pagination ${message} for workflow run "${runId}".`, { code: RUN_ERROR_CODES.WORLD_CONTRACT_ERROR });
}
function recordRequestedEventCursor(runId, cursor, requestedCursors) {
  if (!cursor) {
    return;
  }
  if (requestedCursors.has(cursor)) {
    throw eventPaginationContractError(runId, "did not advance");
  }
  requestedCursors.add(cursor);
}
function appendUniqueEvents(target, events, targetIds) {
  if (events.length === 0) {
    return;
  }
  const ids = targetIds ?? new Set(target.map((event) => event.eventId));
  for (const event of events) {
    if (ids.has(event.eventId)) {
      continue;
    }
    ids.add(event.eventId);
    target.push(event);
  }
}
function insertEventByEventId(target, event) {
  let i = target.length;
  while (i > 0) {
    const existing = target[i - 1];
    if (existing.eventId === event.eventId) {
      return;
    }
    if (existing.eventId < event.eventId) {
      break;
    }
    i--;
  }
  target.splice(i, 0, event);
}
function assertEventPaginationProgress(runId, hasMore, cursor, requestedCursors) {
  if (!hasMore) {
    return;
  }
  if (cursor === null) {
    throw eventPaginationContractError(runId, "returned more pages without a cursor");
  }
  if (requestedCursors.has(cursor)) {
    throw eventPaginationContractError(runId, "repeated a cursor");
  }
}
function shouldRetryWithoutEventCursor(error, cursor, alreadyRetried) {
  return cursor !== null && !alreadyRetried && WorkflowWorldError.is(error) && error.status === 400;
}
var REPLAY_RESOLVE_DATA = "skip-step-inputs";
function withReplayDelta(params) {
  return params?.sinceCursor === void 0 ? params : { resolveData: REPLAY_RESOLVE_DATA, ...params };
}
async function loadWorkflowRunEvents(runId, afterCursor, options) {
  const signal = options?.signal;
  const specVersion = options?.specVersion;
  const eventLimit = options?.eventLimit;
  const incremental = afterCursor !== void 0;
  return trace2("workflow.replay.load", async (span) => {
    span?.setAttributes({
      ...WorkflowRunId2(runId),
      ...WorkflowReplayLoadSource(incremental ? "events_list_incremental" : "events_list")
    });
    const loadedEvents = [];
    let snapshot;
    let snapshotTaken = false;
    let maxEvents;
    let workflowEventCount = 0;
    let stoppedAtLimit;
    const loadedEventIds = /* @__PURE__ */ new Set();
    const requestedCursors = /* @__PURE__ */ new Set();
    let cursor = afterCursor ?? null;
    let hasMore = true;
    let pagesLoaded = 0;
    let retriedWithoutCursor = false;
    const world = await getWorldLazy();
    const loadStart = Date.now();
    while (hasMore) {
      signal?.throwIfAborted();
      const pageStart = Date.now();
      const requestedCursor = cursor;
      recordRequestedEventCursor(runId, requestedCursor, requestedCursors);
      let response;
      try {
        response = await world.events.list({
          runId,
          pagination: {
            sortOrder: "asc",
            cursor: requestedCursor ?? void 0
          },
          resolveData: REPLAY_RESOLVE_DATA,
          ...signal ? { signal } : {},
          ...specVersion !== void 0 ? { specVersion } : {}
        });
      } catch (error) {
        signal?.throwIfAborted();
        if (shouldRetryWithoutEventCursor(error, requestedCursor, retriedWithoutCursor)) {
          runtimeLogger.warn("Event cursor was rejected; retrying with a full event reload.", { workflowRunId: runId });
          loadedEvents.length = 0;
          loadedEventIds.clear();
          snapshotTaken = false;
          snapshot = void 0;
          workflowEventCount = 0;
          requestedCursors.clear();
          cursor = null;
          retriedWithoutCursor = true;
          continue;
        }
        throw error;
      }
      if (!snapshotTaken && !incremental) {
        snapshotTaken = true;
        snapshot = response.snapshot;
      }
      maxEvents = response.maxEvents ?? maxEvents;
      const before = loadedEvents.length;
      appendUniqueEvents(loadedEvents, response.data, loadedEventIds);
      if (eventLimit) {
        for (let i = before; i < loadedEvents.length; i++) {
          if (!isSealedNoopEvent(loadedEvents[i]))
            workflowEventCount++;
        }
      }
      hasMore = response.hasMore;
      assertEventPaginationProgress(runId, hasMore, response.cursor, requestedCursors);
      cursor = response.cursor ?? cursor;
      pagesLoaded++;
      runtimeLogger.debug("Loaded event page", {
        workflowRunId: runId,
        incremental,
        page: pagesLoaded,
        pageEvents: response.data.length,
        totalEvents: loadedEvents.length,
        hasMore,
        pageMs: Date.now() - pageStart
      });
      const limit = eventLimit?.(maxEvents);
      if (hasMore && limit !== void 0 && workflowEventCount >= limit) {
        stoppedAtLimit = limit;
        runtimeLogger.info("Event load stopped at the run event ceiling", {
          workflowRunId: runId,
          totalEvents: loadedEvents.length,
          workflowEvents: workflowEventCount,
          limit
        });
        break;
      }
    }
    runtimeLogger.debug("Event load complete", {
      workflowRunId: runId,
      incremental,
      totalEvents: loadedEvents.length,
      pagesLoaded,
      totalMs: Date.now() - loadStart
    });
    span?.setAttributes({
      ...WorkflowEventsCount(loadedEvents.length),
      ...WorkflowEventsPagesLoaded(pagesLoaded),
      ...eventLimit ? WorkflowEventsLoadStoppedAtLimit(stoppedAtLimit !== void 0) : {},
      ...stoppedAtLimit !== void 0 ? WorkflowEventsLimit(stoppedAtLimit) : {}
    });
    return {
      events: loadedEvents,
      cursor,
      ...snapshot !== void 0 ? { snapshot } : {},
      ...maxEvents !== void 0 ? { maxEvents } : {},
      ...stoppedAtLimit !== void 0 ? { stoppedAtEventLimit: stoppedAtLimit } : {}
    };
  });
}
function appendEventLog(log, appended) {
  appendUniqueEvents(log.events, appended.events);
  log.cursor = appended.cursor ?? log.cursor;
}
function mergeReportedEvents(target, events) {
  const before = target.length;
  appendUniqueEvents(target, events);
  const added = target.length - before;
  if (added > 0) {
    target.sort((a, b) => a.eventId < b.eventId ? -1 : a.eventId > b.eventId ? 1 : 0);
  }
  return added;
}
function absorbSkippedSlotReport(target, result) {
  const offered = result.events?.length ?? 0;
  if (offered === 0) {
    return { added: 0, offered: 0, truncated: false };
  }
  if (result.hasMore === true) {
    return { added: 0, offered, truncated: true };
  }
  return {
    added: mergeReportedEvents(target, result.events ?? []),
    offered,
    truncated: false
  };
}
function maxEventSlot(events) {
  let max;
  for (const event of events) {
    const slot = requireEventSlot(event.eventId);
    if (max === void 0 || slot > max) {
      max = slot;
    }
  }
  return max;
}
function findEventSlotGap(events) {
  const occupied = /* @__PURE__ */ new Set();
  let maxSlot = 0;
  for (const event of events) {
    const slot = requireEventSlot(event.eventId);
    occupied.add(slot);
    if (slot > maxSlot) {
      maxSlot = slot;
    }
  }
  if (maxSlot === 0) {
    return void 0;
  }
  const floor = occupied.has(FIRST_EVENT_SLOT) ? FIRST_EVENT_SLOT : FIRST_EVENT_SLOT + 1;
  if (occupied.size === maxSlot - floor + 1) {
    return void 0;
  }
  let firstMissingSlot;
  let missingCount = 0;
  for (let slot = floor; slot <= maxSlot; slot++) {
    if (!occupied.has(slot)) {
      firstMissingSlot ??= slot;
      missingCount++;
    }
  }
  if (firstMissingSlot === void 0) {
    return void 0;
  }
  return { firstMissingSlot, missingCount, maxSlot };
}
var SLOT_GAP_RECHECK_ATTEMPTS = 3;
var SLOT_GAP_RECHECK_BASE_DELAY_MS = 25;
async function settleEventSlotGap(runId, loaded, options) {
  let log = loaded;
  let gap = findEventSlotGap(log.events);
  for (let attempt = 0; gap !== void 0 && attempt < SLOT_GAP_RECHECK_ATTEMPTS; attempt++) {
    await new Promise((resolve2) => setTimeout(resolve2, SLOT_GAP_RECHECK_BASE_DELAY_MS * 2 ** attempt));
    log = await loadWorkflowRunEvents(runId, void 0, options);
    mergeReportedEvents(log.events, loaded.events);
    gap = findEventSlotGap(log.events);
  }
  return { log, gap };
}
function slotSnapshotParams(events) {
  const eventCount = maxEventSlot(events);
  return eventCount === void 0 ? {} : { eventCount };
}
function preconditionEventDelta(error, runId) {
  if (!PreconditionFailedError.is(error)) {
    return null;
  }
  const details = error.details;
  if (typeof details !== "object" || details === null) {
    return null;
  }
  const { events, cursor } = details;
  if (!Array.isArray(events) || events.length === 0) {
    return null;
  }
  for (const event of events) {
    if (typeof event !== "object" || event === null || typeof event.eventId !== "string" || event.runId !== runId) {
      return null;
    }
  }
  return {
    events,
    cursor: typeof cursor === "string" ? cursor : null
  };
}
var HEALTH_CHECK_CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS, GET, HEAD",
  "Access-Control-Allow-Headers": "Content-Type"
};
function withHealthCheck(handler, worldSpecVersion) {
  return async (req) => {
    const url = new URL(req.url);
    const isHealthCheck = url.searchParams.has("__health");
    if (isHealthCheck) {
      if (req.method === "OPTIONS") {
        return new Response(null, {
          status: 204,
          headers: HEALTH_CHECK_CORS_HEADERS
        });
      }
      return new Response(JSON.stringify({
        healthy: true,
        endpoint: url.pathname,
        specVersion: worldSpecVersion ?? SPEC_VERSION_CURRENT,
        workflowCoreVersion: version2,
        nodeVersion: getCurrentNodeVersion()
      }), {
        status: 200,
        headers: {
          "Content-Type": "application/json",
          ...HEALTH_CHECK_CORS_HEADERS
        }
      });
    }
    return await handler(req);
  };
}
function rootRunIdFrom(attributes, runId) {
  return attributes?.[ROOT_RUN_ID_ATTRIBUTE] ?? runId;
}
function runDispatchContext(run) {
  return {
    deploymentId: run.deploymentId,
    specVersion: run.specVersion ?? SPEC_VERSION_LEGACY,
    ...run.startedAt ? { startedAt: +run.startedAt } : {},
    rootRunId: rootRunIdFrom(run.attributes, run.runId)
  };
}
function fnv1a32Hex(value) {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}
function stepDispatchIdempotencyKey(correlationId, stepName) {
  return `${correlationId}:${fnv1a32Hex(stepName)}`;
}
var QUEUE_SEND_FAILURE = /* @__PURE__ */ Symbol.for("workflow.core.queueSendFailure");
function isQueueSendFailure(err) {
  return typeof err === "object" && err !== null && err[QUEUE_SEND_FAILURE] === true;
}
function markQueueSendFailure(err) {
  if (typeof err === "object" && err !== null) {
    try {
      Object.defineProperty(err, QUEUE_SEND_FAILURE, { value: true });
    } catch {
    }
  }
  throw err;
}
async function queueMessage(world, ...args) {
  const [queueName, message, opts] = args;
  await queueMessageTraced(world, queueName, [
    queueName,
    withRunSpecVersion(message, opts?.specVersion),
    opts
  ]).catch(markQueueSendFailure);
}
async function queueMessageTraced(world, queueName, args) {
  await trace2("queue.publish", {
    // Standard OTEL messaging conventions
    attributes: {
      ...MessagingSystem("vercel-queue"),
      ...MessagingDestinationName(queueName),
      ...MessagingOperationType("publish"),
      // Peer service for Datadog service maps
      ...PeerService2("vercel-queue"),
      ...RpcSystem2("vercel-queue"),
      ...RpcService2("vqs"),
      ...RpcMethod2("publish")
    },
    kind: await getSpanKind2("PRODUCER")
  }, async (span) => {
    const { messageId } = await world.queue(...args);
    if (messageId) {
      span?.setAttributes(MessagingMessageId(messageId));
    }
  });
}
async function queueMessages(world, queueName, messages) {
  if (messages.length === 0)
    return;
  await queueMessagesTraced(world, queueName, messages.map((entry) => ({
    ...entry,
    message: withRunSpecVersion(entry.message, entry.opts?.specVersion)
  }))).catch(markQueueSendFailure);
}
async function queueMessagesTraced(world, queueName, messages) {
  const batch = world.queueBatch?.bind(world);
  if (!batch) {
    await Promise.all(messages.map((entry) => queueMessage(world, queueName, entry.message, entry.opts)));
    return;
  }
  await trace2("queue.publish", {
    attributes: {
      ...MessagingSystem("vercel-queue"),
      ...MessagingDestinationName(queueName),
      ...MessagingOperationType("publish"),
      ...MessagingBatchMessageCount(messages.length),
      ...PeerService2("vercel-queue"),
      ...RpcSystem2("vercel-queue"),
      ...RpcService2("vqs"),
      ...RpcMethod2("publishBatch")
    },
    kind: await getSpanKind2("PRODUCER")
  }, async () => {
    const results = await batch(queueName, messages);
    if (results.length !== messages.length) {
      throw Object.assign(new Error(`Queue batch for ${queueName} returned ${results.length} result(s) for ${messages.length} message(s)`), { retryable: true });
    }
    const failures = results.filter((result) => result.error !== void 0);
    if (failures.length === 0)
      return;
    const retryable = failures.some((failure) => failure.error !== void 0 && failure.retryable);
    const error = new Error(`Failed to publish ${failures.length} of ${messages.length} queue message(s) to ${queueName}: ${failures[0]?.error}`);
    Object.assign(error, { retryable });
    throw error;
  });
}
function getQueueOverhead(message) {
  if (!message.requestedAt)
    return;
  try {
    return QueueOverheadMs(Date.now() - message.requestedAt.getTime());
  } catch {
    return;
  }
}
async function resolveRunEncryptionKey(world, runOrId, context) {
  const rawKey = typeof runOrId === "string" ? await world.getEncryptionKeyForRun?.(runOrId, context) : await world.getEncryptionKeyForRun?.(runOrId);
  return rawKey ? await deriveRunPayloadKeys(rawKey) : void 0;
}
function memoizeEncryptionKey(world, runOrId) {
  let cached;
  return () => {
    if (!cached) {
      cached = resolveRunEncryptionKey(world, runOrId);
    }
    return cached;
  };
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/runtime/hook-wake.js
var HOOK_WAKE_RETRY_DELAYS_MS = [25, 100];
function isRetryableWakeError(error, isDeploymentUnavailableError) {
  if (isDeploymentUnavailableError?.(error))
    return false;
  const status = error ?? {};
  const code = status.status ?? status.statusCode;
  if (typeof code === "number") {
    return code >= 500 || code === 408 || code === 429;
  }
  const name = error?.name;
  return name !== "BadRequestError" && name !== "UnauthorizedError" && name !== "ForbiddenError";
}
async function publishHookWakeWithRetry(publish, isDeploymentUnavailableError) {
  let lastError;
  for (let attempt = 0; attempt <= HOOK_WAKE_RETRY_DELAYS_MS.length; attempt++) {
    try {
      await publish();
      return;
    } catch (error) {
      lastError = error;
      if (!isRetryableWakeError(error, isDeploymentUnavailableError))
        break;
      const delayMs = HOOK_WAKE_RETRY_DELAYS_MS[attempt];
      if (delayMs !== void 0) {
        await new Promise((resolve2) => setTimeout(resolve2, delayMs));
      }
    }
  }
  if (HookNotFoundError.is(lastError)) {
    throw new WorkflowRuntimeError("The hook resume was committed, but its workflow wake could not be published", { cause: lastError });
  }
  throw lastError;
}
async function publishForceClaimVictimWake(world, claimerRunId, hook) {
  const from = hook.claimedFrom;
  if (!from || from.runId === claimerRunId)
    return "skipped";
  if (from.workflowName === void 0) {
    runtimeLogger.warn("Force-claimed a hook from a run whose workflow name is unknown; not waking it", { workflowRunId: claimerRunId, victimRunId: from.runId });
    return "skipped";
  }
  try {
    await publishHookWakeWithRetry(() => world.queue(getWorkflowQueueName(from.workflowName), {
      runId: from.runId,
      // Left off when the victim's version is unknown, so routing
      // reads the run instead of trusting a guess; the transport
      // below still takes the legacy format every deployment reads.
      ...from.runSpecVersion !== void 0 && {
        runSpecVersion: from.runSpecVersion
      }
    }, {
      ...from.deploymentId !== void 0 && {
        deploymentId: from.deploymentId
      },
      specVersion: from.runSpecVersion ?? SPEC_VERSION_LEGACY,
      ...(from.runSpecVersion ?? SPEC_VERSION_LEGACY) < SPEC_VERSION_SINGLE_ORCHESTRATOR && {
        idempotencyKey: `hook-force-claim-${hook.hookId}`
      }
    }), world.isDeploymentUnavailableError?.bind(world));
    return "published";
  } catch (error) {
    runtimeLogger.error("Force-claimed a hook token but could not wake the run it was taken from; it will read the disposal on its next invocation", {
      workflowRunId: claimerRunId,
      victimRunId: from.runId,
      error: error instanceof Error ? error.message : String(error)
    });
    return "failed";
  }
}
var FORCE_CLAIM_WAKE_REPUBLISH_WINDOW_MS = 24 * 60 * 60 * 1e3;
function forcedCreationsOwingWake(events, nowMs = Date.now()) {
  const owed = [];
  if (!events)
    return owed;
  for (const event of events) {
    if (event.eventType !== "hook_created" || event.eventData?.forceClaimedFrom === void 0) {
      continue;
    }
    const createdAtMs = new Date(event.createdAt).getTime();
    if (Number.isNaN(createdAtMs) || nowMs - createdAtMs < FORCE_CLAIM_WAKE_REPUBLISH_WINDOW_MS) {
      owed.push(event);
    }
  }
  return owed;
}
async function republishOwedForceClaimVictimWakes(world, runId, events, options = {}) {
  const { alreadyWoken } = options;
  const owed = forcedCreationsOwingWake(events, options.nowMs).filter((event) => {
    const from = event.eventData.forceClaimedFrom;
    return from.runId !== runId && from.workflowName !== void 0 && !alreadyWoken?.has(event.correlationId);
  });
  if (owed.length === 0)
    return;
  await Promise.all(owed.map(async (event) => {
    alreadyWoken?.add(event.correlationId);
    const claimedFrom = event.eventData.forceClaimedFrom;
    const outcome = await publishForceClaimVictimWake(world, runId, {
      hookId: event.correlationId,
      claimedFrom
    });
    runtimeLogger.debug("Republished the wake of a force-claimed hook victim", {
      workflowRunId: runId,
      hookId: event.correlationId,
      victimRunId: claimedFrom.runId,
      victimWake: outcome
    });
  }));
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/runtime/run-spec-version.js
function specVersionForRunWrite(runSpecVersion, whenUnknown = SPEC_VERSION_CURRENT) {
  return Math.min(SPEC_VERSION_MAX_SUPPORTED, runSpecVersion ?? whenUnknown);
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/runtime/invocations.js
var HookInvocationSchema = external_exports.object({
  type: external_exports.literal("hook_resume"),
  version: external_exports.literal(1),
  hookId: external_exports.string(),
  token: external_exports.string(),
  payload: external_exports.instanceof(Uint8Array)
});
var HookInvocationResultSchema = external_exports.discriminatedUnion("status", [
  external_exports.object({ status: external_exports.literal("accepted") }),
  external_exports.object({
    status: external_exports.literal("rejected"),
    code: external_exports.enum(["HOOK_NOT_FOUND", "INVALID_INPUT"])
  })
]);
async function handleInvocation(world, runId, requestId, payload) {
  const parsed = HookInvocationSchema.safeParse(payload);
  if (!parsed.success || !requestId)
    throw new WorkflowWorldError("Invalid invocation input", {
      status: 400,
      code: "INVALID_INPUT"
    });
  const input = parsed.data;
  const digest = Buffer.from(await crypto.subtle.digest("SHA-256", input.payload)).toString("hex");
  let runSpecVersion;
  try {
    const hook = await world.hooks.get(input.hookId);
    if (hook.runId !== runId || hook.token !== input.token)
      throw new HookNotFoundError(input.token);
    const run = await world.runs.get(runId, { resolveData: "none" });
    runSpecVersion = run.specVersion;
    if (isTerminalWorkflowRunStatus(run.status))
      throw new HookNotFoundError(input.token);
  } catch (error) {
    if (!isHookGone(error))
      throw error;
    const run = await world.runs.get(runId, { resolveData: "none" });
    runSpecVersion = run.specVersion;
    if (run.expiredAt || isTerminalWorkflowRunStatus(run.status) && readRunRetention(run.attributes).mode === "none") {
      throw new WorkflowWorldError("Invocation data has expired under the run retention policy", { status: 410, code: "INVOCATION_DATA_EXPIRED" });
    }
    if (!world.capabilities?.hookResumeDedup || !await hasResume(world, runId, input.hookId, requestId)) {
      throw error;
    }
  }
  await world.events.create(runId, {
    eventType: "hook_received",
    correlationId: input.hookId,
    specVersion: specVersionForRunWrite(runSpecVersion),
    eventData: { token: input.token, payload: input.payload }
  }, {
    inBand: false,
    ...world.capabilities?.hookResumeDedup ? { resumeId: requestId, resumePayloadDigest: digest } : {}
  });
  return { status: "accepted" };
}
function isHookGone(error) {
  return HookNotFoundError.is(error) || RunExpiredError.is(error) || WorkflowRunNotFoundError.is(error);
}
async function hasResume(world, runId, hookId, requestId) {
  let cursor = null;
  do {
    const page = await world.events.listByCorrelationId({
      runId,
      correlationId: hookId,
      resolveData: "none",
      pagination: { limit: 100, ...cursor ? { cursor } : {} }
    });
    if (page.data.some((event) => event.eventType === "hook_received" && event.resumeId === requestId))
      return true;
    cursor = page.hasMore ? page.cursor : null;
  } while (cursor);
  return false;
}
var RunInputActivity = class {
  revision = 0;
  listeners = /* @__PURE__ */ new Set();
  notify() {
    this.revision++;
    for (const notify of this.listeners)
      notify();
  }
  async waitForActivity(since, timeoutMs = 100) {
    if (this.revision !== since)
      return true;
    await new Promise((resolve2) => {
      const finish = () => {
        clearTimeout(timer);
        this.listeners.delete(finish);
        resolve2();
      };
      const timer = setTimeout(finish, timeoutMs);
      this.listeners.add(finish);
    });
    return this.revision !== since;
  }
};
function withRunInputs(world) {
  return (handler) => {
    const sessions = /* @__PURE__ */ new Map();
    return async (message, metadata) => {
      if (HealthCheckPayloadSchema.safeParse(message).success)
        return handler(message, metadata);
      const parsed = WorkflowInvokePayloadSchema.safeParse(message);
      if (!world.capabilities?.invoke || !parsed.success || parsed.data.stepId)
        return handler(message, metadata);
      const input = parsed.data;
      let session = sessions.get(input.runId);
      if (!session) {
        session = {
          activity: new RunInputActivity(),
          admission: Promise.resolve(),
          references: 0
        };
        sessions.set(input.runId, session);
      }
      const current = session;
      current.references++;
      try {
        if (input.invoke) {
          if (!input.requestId)
            throw new WorkflowRuntimeError("Invocation requestId is required");
          const requestId = input.requestId;
          const decision = current.admission.then(() => trace2("workflow.invoke.receive", async (span) => {
            span?.setAttributes({
              ...WorkflowRunId2(input.runId),
              "workflow.invocation.id": requestId
            });
            const result = await handleInvocation(world, input.runId, requestId, input.input);
            if (result.status === "accepted")
              current.activity.notify();
            return result;
          }));
          current.admission = decision.catch(() => {
          });
          return await decision;
        }
        if (current.execution)
          return await current.execution;
        const execution = handler(message, metadata, current.activity);
        current.execution = execution;
        try {
          return await execution;
        } finally {
          if (current.execution === execution)
            current.execution = void 0;
        }
      } finally {
        current.references--;
        if (current.references === 0 && sessions.get(input.runId) === current)
          sessions.delete(input.runId);
      }
    };
  };
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/runtime/wait-until.js
var VERCEL_REQUEST_CONTEXT = /* @__PURE__ */ Symbol.for("@vercel/request-context");
function waitUntil(promise) {
  if (!(VERCEL_REQUEST_CONTEXT in globalThis))
    return;
  void import("./functions-CRFCR6GM.mjs").then(({ waitUntil: waitUntil2 }) => {
    waitUntil2(promise);
  });
}
function safeWaitUntil(promise, onError) {
  waitUntil(promise.catch((err) => {
    const isAbortError = err?.name === "AbortError" || err?.name === "ResponseAborted";
    if (!isAbortError) {
      try {
        onError(err);
      } catch {
      }
    }
  }));
}
async function waitedUntil(fn) {
  const result = fn();
  waitUntil(result.catch(() => {
  }));
  return result;
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/runtime/resume-hook.js
var generateResumeId = monotonicFactory();
async function computeResumePayloadDigest(bytes) {
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  const view = new Uint8Array(digest);
  let hex = "";
  for (const b of view) {
    hex += b.toString(16).padStart(2, "0");
  }
  return hex;
}
var HookResumeHandleSchema = HookSchema.omit({
  metadata: true,
  resumeCapabilities: true
});
function resumeContextFromRun(run) {
  const coreVersion = run.executionContext?.workflowCoreVersion;
  const traceCarrier = run.executionContext?.traceCarrier;
  const hookResumeInputVersion = run.executionContext?.hookResumeInputVersion;
  const nodeVersion = run.executionContext?.nodeVersion;
  return {
    deploymentId: run.deploymentId,
    workflowName: run.workflowName,
    runSpecVersion: run.specVersion,
    workflowCoreVersion: typeof coreVersion === "string" ? coreVersion : void 0,
    nodeVersion: typeof nodeVersion === "string" ? nodeVersion : void 0,
    traceCarrier: traceCarrier && typeof traceCarrier === "object" ? traceCarrier : void 0,
    encryptionPublicKey: run.encryptionPublicKey,
    hookResumeInputVersion: typeof hookResumeInputVersion === "number" ? hookResumeInputVersion : void 0
  };
}
async function resolveHookResumeInfo(hook, world) {
  if (hook.resumeContext) {
    return { resumeContext: hook.resumeContext, source: "hook" };
  }
  const run = await (world ?? await getWorldLazy()).runs.get(hook.runId, {
    resolveData: "none"
  });
  return {
    resumeContext: resumeContextFromRun(run),
    source: "run_fallback",
    run
  };
}
async function resolveHookEncryptionKey(hook, info, world) {
  const rawKey = await world.getEncryptionKeyForRun?.(hook.runId, {
    deploymentId: info.resumeContext.deploymentId
  });
  return rawKey ? await importKey(rawKey) : void 0;
}
function hasLazyMetadata(hook) {
  const descriptor = Object.getOwnPropertyDescriptor(hook, "metadata");
  return descriptor !== void 0 && typeof descriptor.get === "function";
}
function withLazyMetadata(raw) {
  const serialized = raw.metadata;
  let hydrated;
  let encryptionKey;
  const hydrate = async () => {
    const world = await getWorldLazy();
    const info = await resolveHookResumeInfo(raw);
    const rawKey = await world.getEncryptionKeyForRun?.(raw.runId, {
      deploymentId: info.resumeContext.deploymentId
    });
    encryptionKey = rawKey ? await deriveRunPayloadKeys(rawKey) : void 0;
    return await hydrateStepArguments(serialized, raw.runId, encryptionKey);
  };
  const hook = raw;
  Object.defineProperty(hook, "metadata", {
    // A hook with no metadata resolves `undefined` without any I/O, so callers
    // can await unconditionally. Memoized either way: metadata is fixed at
    // hook-creation time, so hydration runs at most once per hook object.
    get: () => hydrated ??= typeof serialized === "undefined" ? Promise.resolve(void 0) : hydrate(),
    // Non-enumerable, matching `Run.returnValue` (a prototype getter, so it is
    // absent from an instance's own keys). Spreading or `JSON.stringify`-ing a
    // hook therefore cannot trigger hydration nobody asked for — which would
    // otherwise leave a floating rejection when the run key is unreachable, and
    // an unconsumed rejected Promise crashes Node as an unhandledRejection.
    enumerable: false,
    configurable: true
  });
  return { hook, metadataEncryptionKey: () => encryptionKey };
}
function asLazyMetadataHook(hook) {
  return hasLazyMetadata(hook) ? hook : withLazyMetadata(hook).hook;
}
async function getHookByToken2(token) {
  const world = await getWorldLazy();
  return withLazyMetadata(await world.hooks.getByToken(token)).hook;
}
async function lookupByToken(world, token, span, redirected = false) {
  try {
    const hook = await world.hooks.getByToken(token);
    span?.setAttributes(HookLookupResult(redirected ? "redirected" : "found"));
    return hook;
  } catch (error) {
    recordLookupFailure(span, error);
    throw error;
  }
}
function recordLookupFailure(span, error) {
  if (HookNotFoundError.is(error)) {
    span?.setAttributes(HookLookupResult("not_found"));
  }
}
async function resumeHook(tokenOrHook, payload, encryptionKeyOverride) {
  return resumeHookImpl(tokenOrHook, payload, encryptionKeyOverride, false, Date.now());
}
var MAX_FORCE_CLAIM_REDIRECTS = 3;
var notFoundReasons = /* @__PURE__ */ new WeakMap();
async function resumeHookOnWorld(world, token, payload) {
  return resumeHookImpl(token, payload, void 0, false, Date.now(), false, world);
}
async function resumeHookImpl(tokenOrHook, payload, encryptionKeyOverride, hookFreshlyLookedUp, resumeRequestedAtMs, webhookOnly = false, worldOverride) {
  return await waitedUntil(() => {
    return trace2("hook.resume", async (span) => {
      const world = worldOverride ?? await getWorldLazy();
      const token = typeof tokenOrHook === "string" ? tokenOrHook : tokenOrHook.token;
      let target = tokenOrHook;
      let fresh = hookFreshlyLookedUp;
      let keyOverride = encryptionKeyOverride;
      let redirects = 0;
      let lookupsAfterRedirect = 0;
      const MAX_LOOKUPS_AFTER_REDIRECT = 5;
      const resumeId = generateResumeId();
      const routeState = { resolvedFallback: false };
      const assertResendable = (cause) => {
        if (payload instanceof Request && payload.body !== null && payload.bodyUsed) {
          span?.setAttributes({
            "workflow.hook.resume_redirect_unresendable": true
          });
          throw new WorkflowRuntimeError(`Hook token "${token}" changed owner while this webhook request was being delivered; a request body can be sent only once and it was not delivered anywhere \u2014 retry the request, which will reach the token's new owner`, { cause });
        }
      };
      for (; ; ) {
        try {
          return await resumeHookAttempt(world, span, target, payload, keyOverride, fresh, resumeRequestedAtMs, resumeId, webhookOnly, redirects > 0, routeState);
        } catch (err) {
          if (err !== null && typeof err === "object" && notFoundReasons.get(err) === "not-webhook") {
            throw err;
          }
          if (redirects >= MAX_FORCE_CLAIM_REDIRECTS) {
            if (HookForceClaimedError.is(err)) {
              span?.setAttributes({
                "workflow.hook.resume_redirects_exhausted": true
              });
              throw new WorkflowRuntimeError(`Hook token "${token}" changed owner ${redirects} times while this resume was in flight; nothing was delivered \u2014 retry the resume`, { cause: err });
            }
            throw err;
          }
          if (HookForceClaimedError.is(err)) {
            assertResendable(err);
            redirects++;
            span?.setAttributes({
              "workflow.hook.resume_redirects": redirects,
              "workflow.hook.resume_redirect_to_run": err.claimedByRunId
            });
            target = token;
            fresh = true;
            keyOverride = void 0;
            lookupsAfterRedirect = 0;
            continue;
          }
          if (HookNotFoundError.is(err) && redirects > 0 && typeof target === "string" && lookupsAfterRedirect < MAX_LOOKUPS_AFTER_REDIRECT) {
            assertResendable(err);
            lookupsAfterRedirect++;
            await new Promise((resolve2) => setTimeout(resolve2, 50));
            continue;
          }
          if (HookNotFoundError.is(err) && notFoundReasons.get(err) !== "lookup") {
            const attemptedHookId = typeof target === "string" ? void 0 : target.hookId;
            let relocated;
            try {
              relocated = await world.hooks.getByToken(token);
            } catch (lookupError) {
              recordLookupFailure(span, lookupError);
              if (!HookNotFoundError.is(lookupError)) {
                runtimeLogger.warn("Hook resume: re-resolving the token after a not-found failed; surfacing the original error", {
                  token,
                  error: lookupError instanceof Error ? lookupError.message : String(lookupError)
                });
              }
            }
            if (relocated?.claimedFrom !== void 0 && relocated.hookId !== attemptedHookId && (attemptedHookId === void 0 || relocated.claimedFrom.hookId === attemptedHookId) && !(webhookOnly && relocated.isWebhook === false)) {
              assertResendable(err);
              redirects++;
              span?.setAttributes({
                ...HookLookupResult("redirected"),
                "workflow.hook.resume_redirects": redirects,
                "workflow.hook.resume_redirect_to_run": relocated.runId
              });
              target = relocated;
              fresh = true;
              keyOverride = void 0;
              continue;
            }
          }
          throw err;
        }
      }
    });
  });
}
async function resumeHookAttempt(world, span, tokenOrHook, payload, encryptionKeyOverride, hookFreshlyLookedUp, resumeRequestedAtMs, logicalResumeId, webhookOnly, redirected = false, routeState = { resolvedFallback: false }) {
  try {
    const suppliedToken = typeof tokenOrHook === "string";
    let hook;
    if (suppliedToken) {
      try {
        hook = await lookupByToken(world, tokenOrHook, span, redirected);
      } catch (lookupError) {
        if (HookNotFoundError.is(lookupError)) {
          notFoundReasons.set(lookupError, "lookup");
        }
        throw lookupError;
      }
    } else {
      hook = hookFreshlyLookedUp ? tokenOrHook : HookResumeHandleSchema.parse(tokenOrHook);
      if (!hookFreshlyLookedUp) {
        const metadata = Object.getOwnPropertyDescriptor(tokenOrHook, "metadata");
        if (metadata) {
          Object.defineProperty(hook, "metadata", {
            ...metadata,
            configurable: true
          });
        }
      }
    }
    if (webhookOnly && hook.isWebhook === false) {
      const notWebhook = new HookNotFoundError(hook.token);
      notFoundReasons.set(notWebhook, "not-webhook");
      throw notWebhook;
    }
    const hookResumeCapabilitiesAreFresh = suppliedToken || hookFreshlyLookedUp;
    const info = await resolveHookResumeInfo(hook, world);
    const { resumeContext } = info;
    span?.setAttributes({
      ...HookToken(hook.token),
      ...HookId(hook.hookId),
      ...WorkflowRunId2(hook.runId),
      "workflow.hook.resume_context_source": info.source
    });
    if (info.run && isTerminalWorkflowRunStatus(info.run.status)) {
      throw new HookNotFoundError(hook.token);
    }
    const capabilities = getRunCapabilities(resumeContext.workflowCoreVersion, resumeContext.nodeVersion);
    let payloadKey;
    const runPublicKey = encryptionKeyOverride ? (
      // The caller already holds a key (resumeWebhook resolved one to
      // hydrate hook metadata), so sealing would add an ECDH for no
      // saved round trip. Reuse what it resolved.
      void 0
    ) : decodeRunPublicKey(resumeContext.encryptionPublicKey);
    if (runPublicKey) {
      payloadKey = sealTo(runPublicKey);
    } else {
      let encryptionKey = encryptionKeyOverride ?? await resolveHookEncryptionKey(hook, info, world);
      if (!capabilities.supportedFormats.has(SerializationFormat.ENCRYPTED)) {
        encryptionKey = void 0;
      }
      payloadKey = encryptionKey;
    }
    const compression = (resumeContext.runSpecVersion ?? 0) >= SPEC_VERSION_SUPPORTS_COMPRESSION ? getCompressionMode(capabilities) : false;
    const ops = [];
    const readbackOps = [];
    const v1Compat = isLegacySpecVersion(hook.specVersion);
    const dehydratedPayload = await dehydrateStepReturnValue(
      payload,
      hook.runId,
      payloadKey,
      ops,
      globalThis,
      v1Compat,
      capabilities.framedByteStreams,
      compression,
      void 0,
      readbackOps,
      // resumeContext.workflowCoreVersion describes the run's starting client,
      // which may differ from its pinned deployment. Keep abort packets raw
      // until the resume context can attest the receiving runtime separately.
      false
    );
    await Promise.all(ops.map((op) => op.catch((error) => {
      if (error !== void 0)
        throw error;
    })));
    safeWaitUntil(Promise.all(readbackOps), (err) => {
      if (err === void 0)
        return;
      runtimeLogger.warn("Background readback of hook payload failed", {
        workflowRunId: hook.runId,
        hookId: hook.hookId,
        error: err instanceof Error ? err.message : String(err)
      });
    });
    if (world.capabilities?.invoke === true && !v1Compat && dehydratedPayload instanceof Uint8Array) {
      if (!world.invoke) {
        throw new WorkflowRuntimeError("World advertises invoke without implementing it");
      }
      span?.setAttributes({ "workflow.hook.resume_strategy": "invoke" });
      const result = HookInvocationResultSchema.parse(await world.invoke(hook.runId, {
        type: "hook_resume",
        version: 1,
        hookId: hook.hookId,
        token: hook.token,
        payload: dehydratedPayload
      }, { idempotencyKey: logicalResumeId }));
      if (result.status === "rejected") {
        if (result.code === "HOOK_NOT_FOUND")
          throw new HookNotFoundError(hook.token);
        throw new WorkflowRuntimeError("Executor rejected the hook invocation input");
      }
      span?.setAttributes(HookResumeCommitted(true));
      return asLazyMetadataHook(hook);
    }
    span?.setAttributes({
      ...WorkflowName(resumeContext.workflowName)
    });
    const originLink = await linkToTraceCarrier(resumeContext.traceCarrier);
    if (originLink) {
      span?.addLink?.(originLink);
    }
    const queueName = getWorkflowQueueName(resumeContext.workflowName);
    const queueOptions = {
      deploymentId: resumeContext.deploymentId,
      specVersion: resumeContext.runSpecVersion ?? SPEC_VERSION_LEGACY
    };
    const resolvedHandle = !hookResumeCapabilitiesAreFresh && hook.resumeContext !== void 0 && world.capabilities?.resolvedHookResume === true;
    const backendDedupSupported = resolvedHandle || (hookResumeCapabilitiesAreFresh ? hook.resumeCapabilities?.hookResumeDedupVersion ?? 0 : 0) >= HOOK_RESUME_DEDUP_VERSION || world.capabilities?.hookResumeDedup === true;
    const canClaimResume = backendDedupSupported && !v1Compat && dehydratedPayload instanceof Uint8Array;
    span?.setAttributes({
      "workflow.hook.resume_strategy": "sequential",
      "workflow.hook.resume_route": routeState.resolvedFallback ? "resolved_fallback" : resolvedHandle && canClaimResume ? "resolved" : "lookup"
    });
    const resumeId = canClaimResume ? logicalResumeId : void 0;
    const payloadDigest = canClaimResume ? await computeResumePayloadDigest(dehydratedPayload) : void 0;
    if (resumeId) {
      span?.setAttributes({ "workflow.hook.resume_id": resumeId });
    }
    const isHookGoneError = (err) => HookNotFoundError.is(err) || RunExpiredError.is(err);
    const workflowNameForRefKey = !v1Compat && (resumeContext.runSpecVersion ?? 0) >= SPEC_VERSION_SINGLE_ORCHESTRATOR ? { workflowName: resumeContext.workflowName } : {};
    const write = (claim, resolved) => world.events.create(hook.runId, {
      eventType: "hook_received",
      specVersion: specVersionForRunWrite(resumeContext.runSpecVersion),
      correlationId: hook.hookId,
      eventData: {
        ...v1Compat ? {} : { token: hook.token },
        ...workflowNameForRefKey,
        payload: dehydratedPayload
      }
    }, {
      v1Compat,
      inBand: false,
      ...claim && resumeId && payloadDigest ? { resumeId, resumePayloadDigest: payloadDigest } : {},
      ...resolved ? { requireHookResumeDedup: true } : {}
    });
    try {
      await write(canClaimResume, resolvedHandle && canClaimResume);
    } catch (err) {
      if (WorkflowWorldError.is(err) && err.code === "HOOK_RESUME_RETRY_REFUSED") {
        throw err;
      }
      const refusalStatus = HookNotFoundError.is(err) ? 404 : WorkflowWorldError.is(err) && (err.status === 400 || err.status === 404) ? err.status : void 0;
      if (resolvedHandle && canClaimResume && refusalStatus !== void 0) {
        routeState.resolvedFallback = true;
        span?.setAttributes({
          "workflow.hook.resume_route": "resolved_fallback",
          "workflow.hook.resolved_refusal_status": refusalStatus
        });
        let fresh;
        try {
          fresh = await lookupByToken(world, hook.token, span, redirected);
        } catch (lookupError) {
          if (HookNotFoundError.is(lookupError))
            notFoundReasons.set(lookupError, "lookup");
          throw lookupError;
        }
        if (fresh.hookId !== hook.hookId || fresh.runId !== hook.runId) {
          if (fresh.claimedFrom?.hookId === hook.hookId) {
            throw new HookForceClaimedError(hook.token, fresh.runId, fresh.hookId);
          }
          const gone = new HookNotFoundError(hook.token);
          notFoundReasons.set(gone, "lookup");
          throw gone;
        }
        const fields = [
          "deploymentId",
          "workflowName",
          "runSpecVersion",
          "workflowCoreVersion",
          "nodeVersion",
          "encryptionPublicKey"
        ];
        if (!fresh.resumeContext || fields.some((field) => fresh.resumeContext?.[field] !== resumeContext[field])) {
          if (payload instanceof Request && payload.bodyUsed) {
            throw new WorkflowRuntimeError("Hook delivery was refused before writing, but its encoding context changed after the request body was consumed; retry the request", { cause: err });
          }
          return resumeHookAttempt(world, span, fresh, payload, void 0, true, resumeRequestedAtMs, logicalResumeId, webhookOnly, redirected, routeState);
        }
        hook = fresh;
        const freshDedup = (fresh.resumeCapabilities?.hookResumeDedupVersion ?? 0) >= HOOK_RESUME_DEDUP_VERSION || world.capabilities?.hookResumeDedup === true;
        try {
          await write(freshDedup, false);
        } catch (fallbackError) {
          if (isHookGoneError(fallbackError))
            throw new HookNotFoundError(hook.token);
          throw fallbackError;
        }
      } else {
        if (HookForceClaimedError.is(err))
          throw err;
        if (isHookGoneError(err))
          throw new HookNotFoundError(hook.token);
        throw err;
      }
    }
    span?.setAttributes(HookResumeCommitted(true));
    const queuePublishRequestedAtMs = Date.now();
    await publishHookWakeWithRetry(() => world.queue(queueName, {
      runId: hook.runId,
      ...resumeContext.runSpecVersion !== void 0 && {
        runSpecVersion: resumeContext.runSpecVersion
      },
      traceCarrier: resumeContext.traceCarrier ?? void 0,
      hookResumeTiming: {
        resumeRequestedAtMs,
        queuePublishRequestedAtMs,
        strategy: "sequential"
      }
    }, {
      ...queueOptions,
      // A spec 9 wake carries no idempotency key: a key could be
      // absorbed by an orchestrator delivery that is already exiting
      // and lose the wakeup, and a duplicate wake from a retried
      // publish only costs a cheap delivery. An older run replays in
      // full on every delivery, so its retried publishes whose
      // response was lost dedupe on the resume (claim-less writes have
      // no resumeId and keep the previous behavior).
      ...resumeId && queueOptions.specVersion < SPEC_VERSION_SINGLE_ORCHESTRATOR && {
        idempotencyKey: `hook-${resumeId}`
      }
    }), world.isDeploymentUnavailableError?.bind(world));
    span?.setAttributes(HookWakePublished(true));
    return asLazyMetadataHook(hook);
  } catch (err) {
    span?.setAttributes({
      ...HookToken(typeof tokenOrHook === "string" ? tokenOrHook : tokenOrHook.token),
      ...HookFound(false)
    });
    throw err;
  }
}
async function resumeWebhook(token, request) {
  const resumeRequestedAtMs = Date.now();
  const world = await getWorldLazy();
  const { hook, metadataEncryptionKey } = withLazyMetadata(await world.hooks.getByToken(token));
  if (hook.isWebhook === false) {
    throw new HookNotFoundError(token);
  }
  const metadata = await hook.metadata;
  let response;
  let responseReadable;
  if (metadata && typeof metadata === "object" && "respondWith" in metadata) {
    if (metadata.respondWith === "manual") {
      const { readable, writable } = new TransformStream();
      responseReadable = readable;
      request[WEBHOOK_RESPONSE_WRITABLE] = writable;
    } else if (metadata.respondWith instanceof Response) {
      response = metadata.respondWith;
    } else {
      throw new WorkflowRuntimeError(`Invalid \`respondWith\` value: ${metadata.respondWith}`, { slug: ERROR_SLUGS.WEBHOOK_INVALID_RESPOND_WITH_VALUE });
    }
  } else {
    response = new Response(null, { status: 202 });
  }
  await resumeHookImpl(hook, request, metadataEncryptionKey(), true, resumeRequestedAtMs, true);
  if (responseReadable) {
    const reader = responseReadable.getReader();
    const chunk = await reader.read();
    if (chunk.value) {
      response = chunk.value;
    }
    reader.cancel();
  }
  if (!response) {
    throw new WorkflowRuntimeError("Workflow run did not send a response", {
      slug: ERROR_SLUGS.WEBHOOK_RESPONSE_NOT_SENT
    });
  }
  return response;
}

export {
  decode2 as decode,
  getWorld,
  setWorld,
  getCurrentNodeVersion,
  getRunCapabilities,
  getCompressionMode,
  version2 as version,
  CHILD_RUN_COMPLETION_TOKEN_PREFIX,
  CHILD_RUN_COMPLETION_CONTEXT_KEY,
  CHILD_RUN_COMPLETION_VERSION,
  childRunCompletionToken,
  awaitChildRunCompletion,
  getMaxQueueDeliveries,
  getReplayTimeoutMs,
  getReplayTimeoutMaxRetries,
  MAX_RUN_AHEAD_RESTARTS,
  MAX_INLINE_STEPS,
  getMaxInlineSteps,
  getMaxEventsOverride,
  isQuickJSBaselineSnapshotEnabled,
  isVmRetentionEnabled,
  isOptimisticInlineStartExplicitlyDisabled,
  isOptimisticBackgroundStartEnabled,
  isTurboEnabled,
  DYNAMIC_WORKFLOWS_ENV,
  isDynamicWorkflowsEnabled,
  getReplayDivergenceMaxRetries,
  getDeploymentMismatchMaxRetries,
  getRunAheadDepth,
  getOpenWaitClockSkewMs,
  MAX_BATCH_EVENTS,
  MAX_IN_BAND_CREATION_BATCH_EVENTS,
  MAX_IN_BAND_CREATION_BATCH_BYTES,
  CREATION_EVENT_META_ALLOWANCE_BYTES,
  STEP_DISPATCH_QUEUE_BATCH_SIZE,
  DEFAULT_STEP_MAX_RETRIES,
  resolveRunSpec,
  getWorkflowQueueName,
  parseHealthCheckPayload,
  handleHealthCheckMessage,
  healthCheck,
  insertEventByEventId,
  REPLAY_RESOLVE_DATA,
  withReplayDelta,
  loadWorkflowRunEvents,
  appendEventLog,
  mergeReportedEvents,
  absorbSkippedSlotReport,
  maxEventSlot,
  findEventSlotGap,
  settleEventSlotGap,
  slotSnapshotParams,
  preconditionEventDelta,
  withHealthCheck,
  rootRunIdFrom,
  runDispatchContext,
  stepDispatchIdempotencyKey,
  isQueueSendFailure,
  queueMessage,
  queueMessages,
  getQueueOverhead,
  resolveRunEncryptionKey,
  memoizeEncryptionKey,
  publishForceClaimVictimWake,
  republishOwedForceClaimVictimWakes,
  specVersionForRunWrite,
  withRunInputs,
  safeWaitUntil,
  waitedUntil,
  getHookByToken2 as getHookByToken,
  resumeHook,
  resumeHookOnWorld,
  resumeWebhook
};
