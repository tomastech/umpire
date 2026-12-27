import {createRequire as umpireBundleRequire} from "node:module"; var require=umpireBundleRequire(import.meta.url);
import {
  WORKFLOW_CONTEXT_SYMBOL,
  afterRunFailed,
  createSeededNanoid,
  dynamicWorkflowName,
  getPortLazy,
  readDynamicWorkflowMetadata,
  require_seedrandom,
  runIdCreatedAt
} from "./chunk-TN4UKPR2.mjs";
import {
  DYNAMIC_WORKFLOWS_ENV,
  getDeploymentMismatchMaxRetries,
  getMaxEventsOverride,
  isDynamicWorkflowsEnabled,
  isVmRetentionEnabled,
  memoizeEncryptionKey,
  publishForceClaimVictimWake,
  queueMessage,
  specVersionForRunWrite
} from "./chunk-DGZJEK4O.mjs";
import {
  BODY_INIT_SYMBOL,
  ENOTSUP,
  EventConsumerResult,
  EventsConsumer,
  GUEST_CODE_EXECUTION_SAMPLE_LIMIT,
  RUN_CLASS_ID,
  STABLE_ULID,
  StateContext,
  WORKFLOW_CREATE_HOOK,
  WORKFLOW_DESERIALIZE,
  WORKFLOW_GET_STREAM_ID,
  WORKFLOW_SET_ATTRIBUTES,
  WORKFLOW_SLEEP,
  WORKFLOW_USE_STEP,
  WorkflowArgumentsCount,
  WorkflowBundleCompileCacheHit,
  WorkflowDeploymentMismatchRecovered,
  WorkflowDeploymentMismatchRetryCount,
  WorkflowEventsCount,
  WorkflowExecutionMode,
  WorkflowName,
  WorkflowParkedEventId,
  WorkflowParkedEventType,
  WorkflowParkedEventsCount,
  WorkflowParkedStartHookEventsCount,
  WorkflowResultType,
  WorkflowRunId,
  WorkflowRunPinnedDeploymentId,
  WorkflowRunStatus,
  WorkflowStartHook,
  WorkflowStartHookConflictingRunId,
  WorkflowStartHookErrorCode,
  WorkflowStartHookOutcome,
  WorkflowStartHookRejectionReason,
  WorkflowStartHookTrigger,
  WorkflowSuspension,
  applyWorkflowSuspensionToSpan,
  awaitEarlierDeliveries,
  bindStateContext,
  createAbortSignalStatics,
  createCreateAbortController,
  createRefreshableTraceContext,
  dehydrateRunError,
  dehydrateStepArguments,
  dehydrateWorkflowReturnValue,
  frameAbortStreamPayload,
  getAbortStreamIdFromToken,
  getSerializationClass,
  getWorkflowRunStreamId,
  hydrateDynamicWorkflowCode,
  hydrateStepError,
  hydrateStepReturnValue,
  hydrateWorkflowArguments,
  importKey,
  isDeliveryIdle,
  isWorldContractError,
  markUseStepClosureFn,
  mintHookCorrelationId,
  registerDeliveryBarrier,
  registerStateSource,
  replayPayloadEventKey,
  runtimeLogger,
  scheduleWorkflowSuspension,
  startTraceSpan,
  stateSourceId,
  stepLogger,
  trace,
  webhookLogger
} from "./chunk-FEWKVFKU.mjs";
import {
  AttributeValidationError,
  ERROR_SLUGS,
  EntityConflictError,
  FatalError,
  HookConflictError,
  HookForceClaimedError,
  HookNotFoundError,
  PreconditionFailedError,
  RUN_ERROR_CODES,
  ReplayDivergenceError,
  RunExpiredError,
  SPEC_VERSION_SINGLE_ORCHESTRATOR,
  SPEC_VERSION_SUPPORTS_COMPRESSION,
  START_HOOK_ADMISSION_REJECTED,
  WorkflowDeploymentMismatchError,
  WorkflowNotRegisteredError,
  WorkflowRuntimeError,
  WorkflowWorldError,
  createWorkflowBaseUrl,
  entityEventClass,
  globalSingleton,
  monotonicFactory,
  parseDurationToDate,
  parseWorkflowName,
  require_ms,
  validateAttributeEventDataSize,
  withResolvers
} from "./chunk-QBANBNIP.mjs";
import {
  __toESM
} from "./chunk-BEEX3Q4J.mjs";

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/workflow.js
import { Script as Script2 } from "node:vm";

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/replay-divergence.js
function findPendingItemAtOrdinal(invocationsQueue, correlationId) {
  const exact = invocationsQueue.get(correlationId);
  if (exact)
    return exact;
  const body = ordinalBody(correlationId);
  if (!body)
    return void 0;
  for (const [id, item] of invocationsQueue) {
    if (ordinalBody(id) === body)
      return item;
  }
  return void 0;
}
function ordinalBody(correlationId) {
  const at = correlationId.indexOf("_");
  return at === -1 ? void 0 : correlationId.slice(at + 1);
}
function describeQueueItem(item) {
  switch (item.type) {
    case "step":
      return `step ${item.stepName} (${item.correlationId})`;
    case "hook":
      return `hook (${item.correlationId})`;
    case "wait":
      return `wait (${item.correlationId})`;
    case "attribute":
      return `attribute (${item.correlationId})`;
  }
  item;
  return "unknown";
}
function describeDivergenceContext(event, invocationsQueue, eventsConsumer) {
  const pending = event.correlationId ? findPendingItemAtOrdinal(invocationsQueue, event.correlationId) : void 0;
  const snapshot = eventsConsumer.describe();
  return [
    `pending at this id: ${pending ? describeQueueItem(pending) : "none"}.`,
    `consumer: index=${snapshot.index}, length=${snapshot.length}, parked=${snapshot.parked}, lastConsumed=${snapshot.lastConsumedEventId ?? "none"}`
  ].join(" ");
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/step.js
function createUseStep(ctx) {
  return function useStep(stepName, closureVarsFn) {
    const stepFunction = function(...args) {
      const { promise, resolve, reject } = withResolvers();
      const correlationId = `step_${ctx.generateUlid()}`;
      const queueItem = {
        type: "step",
        correlationId,
        stepName,
        args
      };
      if (this !== void 0 && this !== null && this !== globalThis && this !== ctx.globalThis) {
        queueItem.thisVal = this;
      }
      const closureVars = closureVarsFn?.();
      if (closureVars) {
        queueItem.closureVars = closureVars;
      }
      ctx.invocationsQueue.set(correlationId, queueItem);
      stepLogger.debug("Step consumer setup", {
        correlationId,
        stepName,
        args
      });
      ctx.eventsConsumer.subscribeFor(correlationId, (event) => {
        if (!event) {
          scheduleWorkflowSuspension(ctx);
          return EventConsumerResult.NotConsumed;
        }
        if (event.correlationId !== correlationId) {
          return EventConsumerResult.NotConsumed;
        }
        stepLogger.debug("Step consumer event processing", {
          correlationId,
          stepName,
          eventType: event.eventType
        });
        const eventStepName = "eventData" in event && event.eventData && "stepName" in event.eventData ? event.eventData.stepName : void 0;
        if (typeof eventStepName === "string" && eventStepName !== stepName) {
          ctx.promiseQueue = ctx.promiseQueue.then(() => {
            ctx.onWorkflowError(new ReplayDivergenceError(`Replay divergence: step event ${event.eventType} for ${correlationId} belongs to "${eventStepName}", but the current step consumer is "${stepName}"`, { eventId: event.eventId }));
          });
          return EventConsumerResult.Finished;
        }
        if (event.eventType === "step_created") {
          const queueItem2 = ctx.invocationsQueue.get(correlationId);
          if (!queueItem2 || queueItem2.type !== "step") {
            ctx.promiseQueue = ctx.promiseQueue.then(() => {
              reject(new ReplayDivergenceError(`Replay divergence: step ${correlationId} (${stepName}) created but not found in invocation queue`, { eventId: event.eventId }));
            });
            return EventConsumerResult.Finished;
          }
          queueItem2.hasCreatedEvent = true;
          return EventConsumerResult.Consumed;
        }
        if (event.eventType === "step_started") {
          const queueItem2 = ctx.invocationsQueue.get(correlationId);
          if (queueItem2 && queueItem2.type === "step") {
            queueItem2.hasCreatedEvent = true;
            const ownerMessageId = "eventData" in event && event.eventData && "ownerMessageId" in event.eventData && typeof event.eventData.ownerMessageId === "string" ? event.eventData.ownerMessageId : void 0;
            queueItem2.ownerMessageId = ownerMessageId;
            queueItem2.lastStartedAt = +event.createdAt;
          }
          return EventConsumerResult.Consumed;
        }
        if (event.eventType === "step_retrying") {
          const queueItem2 = ctx.invocationsQueue.get(correlationId);
          if (queueItem2 && queueItem2.type === "step") {
            queueItem2.sawRetrying = true;
            queueItem2.ownerMessageId = void 0;
          }
          return EventConsumerResult.Consumed;
        }
        if (event.eventType === "step_failed") {
          ctx.invocationsQueue.delete(event.correlationId);
          const eventIndex = ctx.eventsConsumer.eventIndex;
          const barrier = registerDeliveryBarrier(ctx, eventIndex, "step", {
            deliveredAt: +event.createdAt
          });
          let rejection;
          const earlierDelivered = awaitEarlierDeliveries(ctx, eventIndex, "step");
          ctx.pendingDeliveries++;
          ctx.promiseQueue = ctx.promiseQueue.then(async () => {
            try {
              const prepared = await ctx.replayPayloadCache.prepareEventPayload(replayPayloadEventKey(event), "error", event.eventData.error);
              rejection = await hydrateStepError(event.eventData.error, ctx.runId, ctx.encryptionKey, ctx.globalThis, {}, prepared);
            } catch (hydrateErr) {
              stepLogger.error("Failed to hydrate step_failed error", {
                correlationId: event.correlationId,
                error: hydrateErr instanceof Error ? hydrateErr.message : String(hydrateErr)
              });
              rejection = new FatalError(`Failed to hydrate step error: ${hydrateErr instanceof Error ? hydrateErr.message : String(hydrateErr)}`);
            } finally {
              ctx.pendingDeliveries--;
            }
            void earlierDelivered.then(() => {
              barrier.markDelivered();
              reject(rejection);
            });
          });
          return EventConsumerResult.Finished;
        }
        if (event.eventType === "step_completed") {
          ctx.invocationsQueue.delete(event.correlationId);
          const completedEventKey = replayPayloadEventKey(event);
          const serializedResult = event.eventData.result;
          const eventIndex = ctx.eventsConsumer.eventIndex;
          const barrier = registerDeliveryBarrier(ctx, eventIndex, "step", {
            deliveredAt: +event.createdAt
          });
          let outcome;
          const earlierDelivered = awaitEarlierDeliveries(ctx, eventIndex, "step");
          ctx.pendingDeliveries++;
          ctx.promiseQueue = ctx.promiseQueue.then(async () => {
            try {
              const hydratedResult = await ctx.replayPayloadCache.getStepResult(completedEventKey, async () => {
                const prepared = await ctx.replayPayloadCache.prepareEventPayload(completedEventKey, "result", serializedResult);
                return await hydrateStepReturnValue(serializedResult, ctx.runId, ctx.encryptionKey, ctx.globalThis, {}, prepared);
              });
              outcome = { ok: true, value: hydratedResult };
            } catch (error) {
              outcome = { ok: false, error };
            } finally {
              ctx.pendingDeliveries--;
            }
            void earlierDelivered.then(() => {
              barrier.markDelivered();
              if (outcome.ok) {
                resolve(outcome.value);
              } else {
                reject(outcome.error);
              }
            });
          });
          return EventConsumerResult.Finished;
        }
        ctx.promiseQueue = ctx.promiseQueue.then(() => {
          ctx.onWorkflowError(new ReplayDivergenceError(`Replay divergence: Unexpected event type for step ${correlationId} (name: ${stepName}) "${event.eventType}"`, { eventId: event.eventId }));
        });
        return EventConsumerResult.Finished;
      });
      return promise;
    };
    const functionName = stepName.split("//").pop();
    Object.defineProperty(stepFunction, "name", {
      value: functionName
    });
    Object.defineProperty(stepFunction, "stepId", {
      value: stepName,
      writable: false,
      enumerable: false,
      configurable: false
    });
    if (closureVarsFn) {
      markUseStepClosureFn(closureVarsFn);
      Object.defineProperty(stepFunction, "__closureVarsFn", {
        value: closureVarsFn,
        writable: false,
        enumerable: false,
        configurable: false
      });
    }
    Object.defineProperty(stepFunction, "bind", {
      value: function(thisArg, ...partialArgs) {
        const bound = Function.prototype.bind.call(this, thisArg, ...partialArgs);
        Object.defineProperty(bound, "stepId", {
          value: stepName,
          writable: false,
          enumerable: false,
          configurable: false
        });
        if (closureVarsFn) {
          Object.defineProperty(bound, "__closureVarsFn", {
            value: closureVarsFn,
            writable: false,
            enumerable: false,
            configurable: false
          });
        }
        Object.defineProperty(bound, "__boundThis", {
          value: thisArg,
          writable: false,
          enumerable: false,
          configurable: false
        });
        if (partialArgs.length > 0) {
          Object.defineProperty(bound, "__boundArgs", {
            value: partialArgs,
            writable: false,
            enumerable: false,
            configurable: false
          });
        }
        return bound;
      },
      writable: false,
      enumerable: false,
      configurable: false
    });
    return stepFunction;
  };
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/vm/index.js
import { createHash } from "node:crypto";
import { types } from "node:util";
import { runInContext, createContext as vmCreateContext } from "node:vm";
var import_seedrandom = __toESM(require_seedrandom(), 1);

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/vm/uint8array-base64.js
var BASE64_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
var BASE64_LOOKUP = new Uint8Array(128).fill(255);
for (let i = 0; i < BASE64_CHARS.length; i++) {
  BASE64_LOOKUP[BASE64_CHARS.charCodeAt(i)] = i;
}
function isAsciiWhitespace(code) {
  return code === 9 || code === 10 || code === 12 || code === 13 || code === 32;
}
function skipAsciiWhitespace(str, index) {
  while (index < str.length && isAsciiWhitespace(str.charCodeAt(index))) {
    index++;
  }
  return index;
}
function decodeBase64Chunk(chunk, throwOnExtraBits) {
  const chunkLength = chunk.length;
  let padded = chunk;
  if (chunkLength === 2) {
    padded = chunk + "AA";
  } else if (chunkLength === 3) {
    padded = chunk + "A";
  }
  const b0 = BASE64_LOOKUP[padded.charCodeAt(0)];
  const b1 = BASE64_LOOKUP[padded.charCodeAt(1)];
  const b2 = BASE64_LOOKUP[padded.charCodeAt(2)];
  const b3 = BASE64_LOOKUP[padded.charCodeAt(3)];
  const byte0 = b0 << 2 | b1 >> 4;
  const byte1 = (b1 & 15) << 4 | b2 >> 2;
  const byte2 = (b2 & 3) << 6 | b3;
  if (chunkLength === 2) {
    if (throwOnExtraBits && byte1 !== 0) {
      throw new SyntaxError("Extra bits in base64 chunk");
    }
    return [byte0];
  }
  if (chunkLength === 3) {
    if (throwOnExtraBits && byte2 !== 0) {
      throw new SyntaxError("Extra bits in base64 chunk");
    }
    return [byte0, byte1];
  }
  return [byte0, byte1, byte2];
}
function fromBase64(str, alphabet, lastChunkHandling, maxLength) {
  if (maxLength === void 0) {
    maxLength = Number.MAX_SAFE_INTEGER;
  }
  if (maxLength === 0) {
    return { read: 0, bytes: [], error: null };
  }
  let read = 0;
  const bytes = [];
  let chunk = "";
  let chunkLength = 0;
  let index = 0;
  const length = str.length;
  while (true) {
    index = skipAsciiWhitespace(str, index);
    if (index === length) {
      if (chunkLength > 0) {
        if (lastChunkHandling === "stop-before-partial") {
          return { read, bytes, error: null };
        }
        if (lastChunkHandling === "loose") {
          if (chunkLength === 1) {
            return {
              read,
              bytes,
              error: new SyntaxError("Invalid base64: lone character in final chunk")
            };
          }
          bytes.push(...decodeBase64Chunk(chunk, false));
        } else {
          return {
            read,
            bytes,
            error: new SyntaxError("Invalid base64: incomplete chunk in strict mode")
          };
        }
      }
      return { read: length, bytes, error: null };
    }
    let char = str[index];
    index++;
    if (char === "=") {
      if (chunkLength < 2) {
        return {
          read,
          bytes,
          error: new SyntaxError("Invalid base64: padding in unexpected place")
        };
      }
      index = skipAsciiWhitespace(str, index);
      if (chunkLength === 2) {
        if (index === length) {
          if (lastChunkHandling === "stop-before-partial") {
            return { read, bytes, error: null };
          }
          return {
            read,
            bytes,
            error: new SyntaxError("Invalid base64: missing second padding character")
          };
        }
        char = str[index];
        if (char === "=") {
          index = skipAsciiWhitespace(str, index + 1);
        }
      }
      if (index < length) {
        return {
          read,
          bytes,
          error: new SyntaxError("Invalid base64: unexpected characters after padding")
        };
      }
      const throwOnExtraBits = lastChunkHandling === "strict";
      try {
        bytes.push(...decodeBase64Chunk(chunk, throwOnExtraBits));
      } catch (e) {
        return { read, bytes, error: e };
      }
      return { read: length, bytes, error: null };
    }
    if (alphabet === "base64url") {
      if (char === "+" || char === "/") {
        return {
          read,
          bytes,
          error: new SyntaxError(`Invalid base64url: unexpected character '${char}'`)
        };
      }
      if (char === "-") {
        char = "+";
      } else if (char === "_") {
        char = "/";
      }
    }
    const code = char.charCodeAt(0);
    if (code >= 128 || BASE64_LOOKUP[code] === 255) {
      return {
        read,
        bytes,
        error: new SyntaxError(`Invalid base64: unexpected character '${str[index - 1]}'`)
      };
    }
    const remaining = maxLength - bytes.length;
    if (remaining === 1 && chunkLength === 2 || remaining === 2 && chunkLength === 3) {
      return { read, bytes, error: null };
    }
    chunk += char;
    chunkLength = chunk.length;
    if (chunkLength === 4) {
      bytes.push(...decodeBase64Chunk(chunk));
      chunk = "";
      chunkLength = 0;
      read = index;
      if (bytes.length === maxLength) {
        return { read, bytes, error: null };
      }
    }
  }
}
function fromHex(str, maxLength) {
  if (maxLength === void 0) {
    maxLength = Number.MAX_SAFE_INTEGER;
  }
  const length = str.length;
  const bytes = [];
  let read = 0;
  if (length % 2 !== 0) {
    return {
      read: 0,
      bytes: [],
      error: new SyntaxError("Invalid hex: string length must be even")
    };
  }
  while (read < length && bytes.length < maxLength) {
    const hexits = str.substring(read, read + 2);
    if (!/^[0-9a-fA-F]{2}$/.test(hexits)) {
      return {
        read,
        bytes,
        error: new SyntaxError(`Invalid hex: unexpected character at position ${read}`)
      };
    }
    read += 2;
    bytes.push(Number.parseInt(hexits, 16));
  }
  return { read, bytes, error: null };
}
function toBase64(uint8, options) {
  const alphabet = options?.alphabet ?? "base64";
  if (alphabet !== "base64" && alphabet !== "base64url") {
    throw new TypeError(`Invalid alphabet: expected "base64" or "base64url", got "${alphabet}"`);
  }
  const omitPadding = Boolean(options?.omitPadding);
  let result2 = "";
  const len = uint8.length;
  for (let i = 0; i < len; i += 3) {
    const b0 = uint8[i];
    const b1 = i + 1 < len ? uint8[i + 1] : 0;
    const b2 = i + 2 < len ? uint8[i + 2] : 0;
    result2 += BASE64_CHARS[b0 >> 2 & 63];
    result2 += BASE64_CHARS[(b0 & 3) << 4 | b1 >> 4 & 15];
    if (i + 1 < len) {
      result2 += BASE64_CHARS[(b1 & 15) << 2 | b2 >> 6 & 3];
    } else if (!omitPadding) {
      result2 += "=";
    }
    if (i + 2 < len) {
      result2 += BASE64_CHARS[b2 & 63];
    } else if (!omitPadding) {
      result2 += "=";
    }
  }
  if (alphabet === "base64url") {
    result2 = result2.replace(/\+/g, "-").replace(/\//g, "_");
  }
  return result2;
}
function toHex(uint8) {
  let out = "";
  for (let i = 0; i < uint8.length; i++) {
    out += uint8[i].toString(16).padStart(2, "0");
  }
  return out;
}
function installUint8ArrayBase64(Uint8ArrayCtor) {
  const proto = Uint8ArrayCtor.prototype;
  const ctor = Uint8ArrayCtor;
  if (!proto.toBase64) {
    Object.defineProperty(proto, "toBase64", {
      value: function toBase64Method(options) {
        if (!(this instanceof Uint8ArrayCtor)) {
          throw new TypeError("this is not a Uint8Array");
        }
        return toBase64(this, options);
      },
      writable: true,
      enumerable: false,
      configurable: true
    });
  }
  if (!proto.toHex) {
    Object.defineProperty(proto, "toHex", {
      value: function toHexMethod() {
        if (!(this instanceof Uint8ArrayCtor)) {
          throw new TypeError("this is not a Uint8Array");
        }
        return toHex(this);
      },
      writable: true,
      enumerable: false,
      configurable: true
    });
  }
  if (!proto.setFromBase64) {
    Object.defineProperty(proto, "setFromBase64", {
      value: function setFromBase64Method(str, options) {
        if (!(this instanceof Uint8ArrayCtor)) {
          throw new TypeError("this is not a Uint8Array");
        }
        if (typeof str !== "string") {
          throw new TypeError("expected a string");
        }
        const alphabet = options?.alphabet ?? "base64";
        if (alphabet !== "base64" && alphabet !== "base64url") {
          throw new TypeError(`Invalid alphabet: expected "base64" or "base64url", got "${alphabet}"`);
        }
        const lastChunkHandling = options?.lastChunkHandling ?? "loose";
        if (lastChunkHandling !== "loose" && lastChunkHandling !== "strict" && lastChunkHandling !== "stop-before-partial") {
          throw new TypeError(`Invalid lastChunkHandling: expected "loose", "strict", or "stop-before-partial", got "${lastChunkHandling}"`);
        }
        const result2 = fromBase64(str, alphabet, lastChunkHandling, this.length);
        const bytes = result2.bytes;
        const written = bytes.length;
        for (let i = 0; i < written; i++) {
          this[i] = bytes[i];
        }
        if (result2.error) {
          throw result2.error;
        }
        return { read: result2.read, written };
      },
      writable: true,
      enumerable: false,
      configurable: true
    });
  }
  if (!proto.setFromHex) {
    Object.defineProperty(proto, "setFromHex", {
      value: function setFromHexMethod(str) {
        if (!(this instanceof Uint8ArrayCtor)) {
          throw new TypeError("this is not a Uint8Array");
        }
        if (typeof str !== "string") {
          throw new TypeError("expected a string");
        }
        const result2 = fromHex(str, this.length);
        const bytes = result2.bytes;
        const written = bytes.length;
        for (let i = 0; i < written; i++) {
          this[i] = bytes[i];
        }
        if (result2.error) {
          throw result2.error;
        }
        return { read: result2.read, written };
      },
      writable: true,
      enumerable: false,
      configurable: true
    });
  }
  if (!ctor.fromBase64) {
    Object.defineProperty(Uint8ArrayCtor, "fromBase64", {
      value: function fromBase64Static(str, options) {
        if (typeof str !== "string") {
          throw new TypeError("expected a string");
        }
        const alphabet = options?.alphabet ?? "base64";
        if (alphabet !== "base64" && alphabet !== "base64url") {
          throw new TypeError(`Invalid alphabet: expected "base64" or "base64url", got "${alphabet}"`);
        }
        const lastChunkHandling = options?.lastChunkHandling ?? "loose";
        if (lastChunkHandling !== "loose" && lastChunkHandling !== "strict" && lastChunkHandling !== "stop-before-partial") {
          throw new TypeError(`Invalid lastChunkHandling: expected "loose", "strict", or "stop-before-partial", got "${lastChunkHandling}"`);
        }
        const result2 = fromBase64(str, alphabet, lastChunkHandling);
        if (result2.error) {
          throw result2.error;
        }
        return new Uint8ArrayCtor(result2.bytes);
      },
      writable: true,
      enumerable: false,
      configurable: true
    });
  }
  if (!ctor.fromHex) {
    Object.defineProperty(Uint8ArrayCtor, "fromHex", {
      value: function fromHexStatic(str) {
        if (typeof str !== "string") {
          throw new TypeError("expected a string");
        }
        const result2 = fromHex(str);
        if (result2.error) {
          throw result2.error;
        }
        return new Uint8ArrayCtor(result2.bytes);
      },
      writable: true,
      enumerable: false,
      configurable: true
    });
  }
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/vm/uuid.js
function createRandomUUID(rng) {
  return function randomUUID() {
    const chars = "0123456789abcdef";
    let uuid = "";
    for (let i = 0; i < 36; i++) {
      if (i === 8 || i === 13 || i === 18 || i === 23) {
        uuid += "-";
      } else if (i === 14) {
        uuid += "4";
      } else if (i === 19) {
        uuid += chars[Math.floor(rng() * 4) + 8];
      } else {
        uuid += chars[Math.floor(rng() * 16)];
      }
    }
    return uuid;
  };
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/vm/index.js
var DIGEST_ALGORITHMS = {
  "SHA-1": "sha1",
  "SHA-256": "sha256",
  "SHA-384": "sha384",
  "SHA-512": "sha512"
};
function toDigestInput(data) {
  if (types.isTypedArray(data) || types.isDataView(data)) {
    if (types.isSharedArrayBuffer(data.buffer)) {
      throw new TypeError("crypto.subtle.digest does not accept SharedArrayBuffer-backed views");
    }
    return data;
  }
  if (!types.isArrayBuffer(data)) {
    throw new TypeError("data must be an ArrayBuffer or ArrayBufferView");
  }
  return new Uint8Array(data);
}
function createContext(options) {
  let { fixedTimestamp } = options;
  const { seed } = options;
  const rng = (0, import_seedrandom.default)(seed);
  const context = vmCreateContext();
  const g = runInContext("globalThis", context);
  g.Math.random = rng;
  const Date_ = g.Date;
  g.Date = function Date2(...args) {
    if (new.target === void 0) {
      return new Date_(fixedTimestamp).toString();
    }
    return Reflect.construct(Date_, args.length === 0 ? [fixedTimestamp] : args, new.target);
  };
  g.Date.prototype = Date_.prototype;
  Object.setPrototypeOf(g.Date, Date_);
  g.Date.now = () => fixedTimestamp;
  const originalCrypto = globalThis.crypto;
  const originalSubtle = originalCrypto.subtle;
  function getRandomValues(array) {
    for (let i = 0; i < array.length; i++) {
      array[i] = Math.floor(rng() * 256);
    }
    return array;
  }
  const randomUUID = createRandomUUID(rng);
  const intrinsics = g;
  delete intrinsics.Atomics.waitAsync;
  delete intrinsics.WebAssembly.compile;
  delete intrinsics.WebAssembly.instantiate;
  delete intrinsics.WebAssembly.compileStreaming;
  delete intrinsics.WebAssembly.instantiateStreaming;
  delete intrinsics.WeakRef;
  delete intrinsics.FinalizationRegistry;
  const digest = async (algorithm, data) => {
    const name = typeof algorithm === "string" ? algorithm : algorithm.name;
    const ossl = DIGEST_ALGORITHMS[name.toUpperCase()];
    if (!ossl) {
      throw new DOMException(`Unrecognized algorithm name: ${name}`, "NotSupportedError");
    }
    const hash = createHash(ossl).update(toDigestInput(data)).digest();
    const out = new ArrayBuffer(hash.byteLength);
    new Uint8Array(out).set(hash);
    return out;
  };
  g.crypto = new Proxy(originalCrypto, {
    get(target, prop) {
      if (prop === "getRandomValues") {
        return getRandomValues;
      }
      if (prop === "randomUUID") {
        return randomUUID;
      }
      if (prop === "subtle") {
        return new Proxy(originalSubtle, {
          get(target2, prop2) {
            if (prop2 === "digest") {
              return digest;
            }
            const value = target2[prop2];
            if (typeof value !== "function") {
              return value;
            }
            return () => {
              throw new WorkflowRuntimeError(`\`crypto.subtle.${String(prop2)}()\` is not available inside a workflow function. Move it to a step function where full Node.js crypto is available.`);
            };
          }
        });
      }
      return target[prop];
    }
  });
  g.process = {
    env: Object.freeze({ ...process.env })
  };
  g.DOMException = globalThis.DOMException;
  g.Headers = globalThis.Headers;
  g.TextEncoder = globalThis.TextEncoder;
  g.TextDecoder = globalThis.TextDecoder;
  g.console = globalThis.console;
  g.URL = globalThis.URL;
  g.URLSearchParams = globalThis.URLSearchParams;
  g.structuredClone = globalThis.structuredClone;
  g.atob = globalThis.atob;
  g.btoa = globalThis.btoa;
  installUint8ArrayBase64(g.Uint8Array);
  g.Symbol.dispose ??= /* @__PURE__ */ Symbol.for("Symbol.dispose");
  g.Symbol.asyncDispose ??= /* @__PURE__ */ Symbol.for("Symbol.asyncDispose");
  g.exports = {};
  g.module = { exports: g.exports };
  return {
    context,
    globalThis: g,
    updateTimestamp: (timestamp) => {
      fixedTimestamp = timestamp;
    }
  };
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/vm/script-cache.js
import { Script } from "node:vm";
var scripts = globalSingleton("@workflow/core//vmScriptCache", 1, () => ({
  byCode: /* @__PURE__ */ new Map()
}));
var MAX_SCRIPT_SOURCES = 8;
function touchScriptSource(code) {
  const byFilename = scripts.byCode.get(code);
  if (byFilename === void 0) {
    return void 0;
  }
  scripts.byCode.delete(code);
  scripts.byCode.set(code, byFilename);
  return byFilename;
}
function getCachedWorkflowScript(code, filename) {
  let byFilename = touchScriptSource(code);
  if (byFilename === void 0) {
    byFilename = /* @__PURE__ */ new Map();
    scripts.byCode.set(code, byFilename);
    while (scripts.byCode.size > MAX_SCRIPT_SOURCES) {
      const oldest = scripts.byCode.keys().next().value;
      if (oldest === void 0) {
        break;
      }
      scripts.byCode.delete(oldest);
    }
  }
  let script = byFilename.get(filename);
  const cacheHit = script !== void 0;
  if (script === void 0) {
    script = new Script(code, { filename });
    byFilename.set(filename, script);
  }
  return { script, cacheHit };
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/workflow/attribute-dispatcher.js
function createSetAttributes(ctx) {
  return async function setAttributes(changes, options = {}) {
    const { promise, resolve } = withResolvers();
    const correlationId = `attr_${ctx.generateUlid()}`;
    try {
      validateAttributeEventDataSize({
        changes,
        writer: { type: "workflow" },
        ...options.allowReservedAttributes === true ? { allowReservedAttributes: true } : {}
      });
    } catch (error) {
      if (!(error instanceof AttributeValidationError))
        throw error;
      const persisted = ctx.eventsConsumer.events.some((event) => event.eventType === "attr_set" && event.correlationId === correlationId);
      if (!persisted)
        throw new FatalError(error.message);
    }
    const queueItem = {
      type: "attribute",
      correlationId,
      changes,
      ...options.allowReservedAttributes === true ? { allowReservedAttributes: true } : {}
    };
    ctx.invocationsQueue.set(correlationId, queueItem);
    ctx.eventsConsumer.subscribe((event) => {
      if (!event) {
        scheduleWorkflowSuspension(ctx);
        return EventConsumerResult.NotConsumed;
      }
      if (event.correlationId !== correlationId) {
        return EventConsumerResult.NotConsumed;
      }
      if (event.eventType !== "attr_set" || event.eventData.writer.type !== "workflow" || JSON.stringify(event.eventData.changes) !== JSON.stringify(changes) || event.eventData.allowReservedAttributes === true !== (options.allowReservedAttributes === true)) {
        ctx.promiseQueue = ctx.promiseQueue.then(() => {
          ctx.onWorkflowError(new ReplayDivergenceError(`Replay divergence: Unexpected attribute event for ${correlationId}`, { eventId: event.eventId }));
        });
        return EventConsumerResult.Finished;
      }
      ctx.invocationsQueue.delete(correlationId);
      const eventIndex = ctx.eventsConsumer.eventIndex;
      const barrier = registerDeliveryBarrier(ctx, eventIndex, "attribute", {
        // Attribute writes have never moved the workflow clock.
        deliveredAt: null
      });
      const earlierDelivered = awaitEarlierDeliveries(ctx, eventIndex, "attribute");
      void ctx.promiseQueue.then(() => earlierDelivered).then(() => {
        barrier.markDelivered();
        resolve();
      });
      return EventConsumerResult.Finished;
    });
    return promise;
  };
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/workflow/hook.js
function createConflictingRun(ctx, conflictingRunId) {
  if (typeof conflictingRunId !== "string") {
    return null;
  }
  const RunClass = getSerializationClass(RUN_CLASS_ID, ctx.globalThis);
  const deserialize = RunClass?.[WORKFLOW_DESERIALIZE];
  if (typeof deserialize !== "function") {
    return null;
  }
  return deserialize.call(RunClass, { runId: conflictingRunId });
}
function startHookOptionsError(rejected) {
  return `\`createHook()\` was called with this run's start token and ${rejected.map((name) => `\`${name}\``).join(", ")}, but the start Hook was already created by \`start()\`, so they cannot apply. Set \`metadata\` and \`experimental_minRetention\` on \`start(workflow, args, { experimental_hook })\` instead; \`isWebhook\` and \`experimental_force\` are not available for a start Hook.`;
}
var HOOK_RELEASE_AWAITER = /* @__PURE__ */ Symbol.for("WORKFLOW_HOOK_RELEASE_AWAITER");
function createCreateHook(ctx) {
  return function createHookImpl(options = {}) {
    if (options.token === "") {
      throw new Error("`createHook()` was called with an empty string token. Pass a non-empty token, or omit the `token` option to use a generated one.");
    }
    const startHook = ctx.startHook;
    const bindsStartHook = startHook !== void 0 && !startHook.bound && typeof options.token === "string" && options.token === startHook.token;
    if (bindsStartHook) {
      const rejected = [
        options.metadata !== void 0 && "metadata",
        options.experimental_minRetention !== void 0 && "experimental_minRetention",
        options.isWebhook === true && "isWebhook",
        options.experimental_force === true && "experimental_force"
      ].filter((name) => typeof name === "string");
      if (rejected.length > 0) {
        throw new Error(startHookOptionsError(rejected));
      }
    }
    if (options.isWebhook === true && options.experimental_minRetention !== void 0) {
      throw new Error("Webhook hooks do not support `experimental_minRetention`. Use a non-webhook `createHook()` with `resumeHook()`.");
    }
    if (options.experimental_minRetention !== void 0 && ctx.worldCapabilities?.hookRetention?.active !== true) {
      throw new FatalError("The configured World does not support `experimental_minRetention` for Hooks.");
    }
    if (options.experimental_force === true) {
      if (options.token === void 0 || options.token === null) {
        throw new Error("`createHook()` was called with `experimental_force: true` but no `token`. Force-claiming only applies to an explicit token another run may hold.");
      }
      if (options.isWebhook === true) {
        throw new Error("Webhook hooks do not support `experimental_force`. Use a non-webhook `createHook()` with an explicit token.");
      }
      if (ctx.worldCapabilities?.hookForceClaim !== true) {
        throw new FatalError("The configured World does not support `experimental_force` for Hooks.");
      }
    }
    let correlationId;
    if (bindsStartHook) {
      ctx.generateUlid();
      correlationId = startHook.hookId;
      startHook.bound = true;
      ctx.eventsConsumer.startHookOpened();
    } else {
      correlationId = mintHookCorrelationId(ctx.generateUlid, startHook);
    }
    const token = options.token ?? ctx.generateNanoid();
    const tokenRetentionUntil = bindsStartHook ? startHook.tokenRetentionUntil : options.experimental_minRetention === void 0 ? void 0 : parseDurationToDate(options.experimental_minRetention);
    const isWebhook = options.isWebhook ?? false;
    const isSystem = options.isSystem === true && !isWebhook;
    ctx.invocationsQueue.set(correlationId, bindsStartHook ? {
      type: "hook",
      correlationId,
      token,
      tokenRetentionUntil,
      isWebhook: false,
      // `run_created` stands for this Hook's creation.
      hasCreatedEvent: true,
      startHook: true
    } : {
      type: "hook",
      correlationId,
      token,
      tokenRetentionUntil,
      ...options.experimental_force === true && { force: true },
      metadata: options.metadata,
      isWebhook,
      ...isSystem && { isSystem: true }
    });
    const payloadsQueue = [];
    let pending;
    ctx.hookPayloadAwaiters?.set(correlationId, () => pending !== void 0);
    let inFlight;
    const getConflictPromises = [];
    let eventLogEmpty = false;
    let hasCreated = bindsStartHook;
    let hasDisposedEvent = false;
    let hasConflict = false;
    let conflictErrorRef = null;
    let forceClaimedErrorRef = null;
    let conflictRunRef = null;
    let registrationDelivered = Promise.resolve();
    function deliverRegistration(deliveredAt, settle) {
      const eventIndex = ctx.eventsConsumer.eventIndex;
      const barrier = registerDeliveryBarrier(ctx, eventIndex, "hook", {
        deliveredAt
      });
      const earlierDelivered = awaitEarlierDeliveries(ctx, eventIndex, "hook");
      registrationDelivered = ctx.promiseQueue.then(() => earlierDelivered).then(() => {
        barrier.markDelivered();
        settle();
      });
    }
    function afterRegistration(settle) {
      const delivered = registrationDelivered;
      ctx.promiseQueue = ctx.promiseQueue.then(() => {
        void delivered.then(settle);
      });
    }
    const seenResumeIds = /* @__PURE__ */ new Set();
    webhookLogger.debug("Hook consumer setup", { correlationId, token });
    ctx.eventsConsumer.subscribe((event) => {
      if (!event) {
        eventLogEmpty = true;
        if (pending !== void 0 && payloadsQueue.length === 0 || getConflictPromises.length > 0 && !hasCreated && !hasConflict) {
          scheduleWorkflowSuspension(ctx);
        }
        return EventConsumerResult.NotConsumed;
      }
      if (event.correlationId !== correlationId) {
        return EventConsumerResult.NotConsumed;
      }
      const eventToken = "eventData" in event && event.eventData && "token" in event.eventData ? event.eventData.token : void 0;
      if (typeof eventToken === "string" && eventToken !== token) {
        ctx.promiseQueue = ctx.promiseQueue.then(() => {
          ctx.onWorkflowError(new ReplayDivergenceError(`Replay divergence: hook event ${event.eventType} for ${correlationId} belongs to token "${eventToken}", but the current hook consumer expects "${token}"`, { eventId: event.eventId }));
        });
        return EventConsumerResult.Finished;
      }
      if (event.eventType === "hook_created") {
        const queueItem = ctx.invocationsQueue.get(correlationId);
        if (queueItem && queueItem.type === "hook") {
          queueItem.hasCreatedEvent = true;
          queueItem.tokenRetentionUntil = event.eventData.tokenRetentionUntil;
        }
        hasCreated = true;
        const pendingGetConflictPromises = getConflictPromises.slice();
        getConflictPromises.length = 0;
        deliverRegistration(+event.createdAt, () => {
          for (const resolver of pendingGetConflictPromises) {
            resolver.resolve(null);
          }
        });
        return EventConsumerResult.Consumed;
      }
      if (event.eventType === "hook_conflict") {
        ctx.invocationsQueue.delete(correlationId);
        ctx.hookPayloadAwaiters?.delete(correlationId);
        const conflictEvent = event;
        const forced = options.experimental_force === true && conflictEvent.eventData.forceRefusedReason === void 0;
        const conflictError = forced ? new FatalError(`createHook({ experimental_force: true }) for token "${conflictEvent.eventData.token}" was answered with a hook_conflict: the configured World does not support force-claiming hook tokens${conflictEvent.eventData.conflictingRunId ? ` (run "${conflictEvent.eventData.conflictingRunId}" holds it)` : ""}.`) : new HookConflictError(conflictEvent.eventData.token, conflictEvent.eventData.conflictingRunId);
        hasConflict = true;
        conflictErrorRef = conflictError;
        conflictRunRef = forced ? null : createConflictingRun(ctx, conflictEvent.eventData.conflictingRunId);
        const pendingPayload = pending;
        pending = void 0;
        const pendingGetConflictPromises = getConflictPromises.slice();
        getConflictPromises.length = 0;
        deliverRegistration(+event.createdAt, () => {
          pendingPayload?.reject(conflictError);
          for (const resolver of pendingGetConflictPromises) {
            if (conflictRunRef) {
              resolver.resolve(conflictRunRef);
            } else {
              resolver.reject(conflictError);
            }
          }
        });
        return EventConsumerResult.Consumed;
      }
      if (event.eventType === "hook_received") {
        const resumeId = event.resumeId;
        if (typeof resumeId === "string") {
          if (seenResumeIds.has(resumeId)) {
            return EventConsumerResult.Consumed;
          }
          seenResumeIds.add(resumeId);
        }
        const eventIndex = ctx.eventsConsumer.eventIndex;
        const hasWaitingConsumer = pending !== void 0;
        const barrier = registerDeliveryBarrier(ctx, eventIndex, "hook", {
          armed: hasWaitingConsumer,
          deliveredAt: +event.createdAt
        });
        if (hasWaitingConsumer) {
          const earlierDelivered = awaitEarlierDeliveries(ctx, eventIndex, "hook");
          const next = pending;
          pending = void 0;
          if (next) {
            inFlight = next;
            ctx.pendingDeliveries++;
            let hydrateOutcome;
            ctx.promiseQueue = ctx.promiseQueue.then(async () => {
              try {
                const prepared = await ctx.replayPayloadCache.prepareEventPayload(replayPayloadEventKey(event), "payload", event.eventData.payload);
                const payload = await hydrateStepReturnValue(event.eventData.payload, ctx.runId, ctx.encryptionKey, ctx.globalThis, {}, prepared);
                registerStateSource(ctx.globalThis, stateSourceId(event), payload);
                hydrateOutcome = { ok: true, value: payload };
              } catch (error) {
                hydrateOutcome = { ok: false, error };
              } finally {
                ctx.pendingDeliveries--;
              }
              void earlierDelivered.then(() => {
                barrier.markDelivered();
                if (inFlight === next) {
                  inFlight = void 0;
                }
                if (hydrateOutcome.ok) {
                  next.resolve(hydrateOutcome.value);
                } else {
                  next.reject(hydrateOutcome.error);
                }
              });
            });
          }
        } else {
          let outcome;
          const hydrated = withResolvers();
          const claim = () => {
            barrier.arm();
            return hydrated.promise.then(() => awaitEarlierDeliveries(ctx, eventIndex, "hook")).then(() => {
              barrier.markDelivered();
              if (outcome && !outcome.ok) {
                throw outcome.error;
              }
              return outcome.value;
            });
          };
          ctx.pendingDeliveries++;
          ctx.promiseQueue = ctx.promiseQueue.then(async () => {
            try {
              const prepared = await ctx.replayPayloadCache.prepareEventPayload(replayPayloadEventKey(event), "payload", event.eventData.payload);
              const payload = await hydrateStepReturnValue(event.eventData.payload, ctx.runId, ctx.encryptionKey, ctx.globalThis, {}, prepared);
              registerStateSource(ctx.globalThis, stateSourceId(event), payload);
              outcome = { ok: true, value: payload };
            } catch (error) {
              outcome = { ok: false, error };
            } finally {
              ctx.pendingDeliveries--;
              hydrated.resolve();
            }
          });
          payloadsQueue.push({ claim });
        }
        return EventConsumerResult.Consumed;
      }
      if (event.eventType === "hook_disposed") {
        ctx.invocationsQueue.delete(correlationId);
        ctx.hookPayloadAwaiters?.delete(correlationId);
        hasDisposedEvent = true;
        const claimedBy = event.eventData?.forceClaimedBy;
        if (claimedBy) {
          const error = new HookForceClaimedError(token, claimedBy.runId, claimedBy.hookId);
          forceClaimedErrorRef = error;
          const pendingPayload = pending;
          pending = void 0;
          const pendingGetConflictPromises = getConflictPromises.slice();
          getConflictPromises.length = 0;
          ctx.promiseQueue = ctx.promiseQueue.then(() => {
            pendingPayload?.reject(error);
            for (const resolver of pendingGetConflictPromises) {
              resolver.resolve(null);
            }
          });
          webhookLogger.debug("Hook force-claimed by another run", {
            correlationId,
            token,
            claimedByRunId: claimedBy.runId
          });
        }
        return EventConsumerResult.Finished;
      }
      ctx.promiseQueue = ctx.promiseQueue.then(() => {
        ctx.onWorkflowError(new ReplayDivergenceError(`Replay divergence: Unexpected event type for hook ${correlationId} (token: ${token}) "${event.eventType}"`, { eventId: event.eventId }));
      });
      return EventConsumerResult.Finished;
    });
    let isDisposed = false;
    function createHookPromise() {
      if (hasConflict && conflictErrorRef) {
        const resolvers = withResolvers();
        afterRegistration(() => {
          resolvers.reject(conflictErrorRef);
        });
        return resolvers.promise;
      }
      if (inFlight) {
        webhookLogger.debug("Hook await joined an in-flight payload", {
          correlationId,
          token
        });
        return inFlight.promise;
      }
      if (payloadsQueue.length > 0) {
        const nextDelivery = payloadsQueue.shift();
        if (nextDelivery) {
          return nextDelivery.claim();
        }
      }
      if (forceClaimedErrorRef) {
        const error = forceClaimedErrorRef;
        const resolvers = withResolvers();
        ctx.promiseQueue = ctx.promiseQueue.then(() => {
          resolvers.reject(error);
        });
        return resolvers.promise;
      }
      if (eventLogEmpty) {
        scheduleWorkflowSuspension(ctx);
      }
      if (pending) {
        webhookLogger.debug("Hook await joined the pending awaiter", {
          correlationId,
          token
        });
        return pending.promise;
      }
      pending = withResolvers();
      return pending.promise;
    }
    function createGetConflictPromise() {
      const resolvers = withResolvers();
      if (hasCreated) {
        afterRegistration(() => {
          resolvers.resolve(null);
        });
        return resolvers.promise;
      }
      if (hasConflict) {
        afterRegistration(() => {
          if (conflictRunRef) {
            resolvers.resolve(conflictRunRef);
          } else {
            resolvers.reject(conflictErrorRef);
          }
        });
        return resolvers.promise;
      }
      const queueItem = ctx.invocationsQueue.get(correlationId);
      if (queueItem && queueItem.type === "hook") {
        queueItem.hasConflictAwaiter = true;
      }
      if (eventLogEmpty) {
        scheduleWorkflowSuspension(ctx);
      }
      getConflictPromises.push(resolvers);
      return resolvers.promise;
    }
    function disposeHook() {
      if (isDisposed) {
        return;
      }
      isDisposed = true;
      ctx.hookPayloadAwaiters?.delete(correlationId);
      if (hasDisposedEvent) {
        return;
      }
      const queueItem = ctx.invocationsQueue.get(correlationId);
      if (queueItem && queueItem.type === "hook") {
        queueItem.disposed = true;
      }
      if (pending) {
        pending = void 0;
        scheduleWorkflowSuspension(ctx);
      }
      webhookLogger.debug("Hook disposed", { correlationId, token });
    }
    const hook = {
      token,
      getConflict() {
        return createGetConflictPromise();
      },
      // biome-ignore lint/suspicious/noThenProperty: Intentionally thenable
      then(onfulfilled, onrejected) {
        return createHookPromise().then(onfulfilled, onrejected);
      },
      // Support `for await (const payload of hook) { … }` syntax
      async *[Symbol.asyncIterator]() {
        while (!isDisposed) {
          yield await this;
        }
      },
      dispose: disposeHook,
      [Symbol.dispose]: disposeHook,
      // SDK-internal (the child-run completion dispatcher): stop waiting for
      // the next payload without disposing the hook. A payload landing later
      // is buffered for the next `then()`, and the hook stops counting as
      // observed (`hookPayloadAwaiters`). One already consumed and on its way
      // (`inFlight`) still settles the awaiter it was handed.
      [HOOK_RELEASE_AWAITER]: () => {
        pending = void 0;
      }
    };
    const vmDispose = ctx.globalThis.Symbol.dispose;
    if (vmDispose && vmDispose !== Symbol.dispose) {
      hook[vmDispose] = disposeHook;
    }
    return hook;
  };
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/workflow/sleep.js
function createSleep(ctx) {
  return async function sleepImpl(param) {
    const { promise, resolve } = withResolvers();
    const correlationId = `wait_${ctx.generateUlid()}`;
    const resumeAt = parseDurationToDate(param);
    const waitItem = {
      type: "wait",
      correlationId,
      resumeAt
    };
    ctx.invocationsQueue.set(correlationId, waitItem);
    ctx.eventsConsumer.subscribe((event) => {
      if (!event) {
        scheduleWorkflowSuspension(ctx);
        return EventConsumerResult.NotConsumed;
      }
      if (event.correlationId !== correlationId) {
        return EventConsumerResult.NotConsumed;
      }
      if (event.eventType === "wait_created") {
        const queueItem = ctx.invocationsQueue.get(correlationId);
        if (queueItem && queueItem.type === "wait") {
          queueItem.hasCreatedEvent = true;
          queueItem.resumeAt = event.eventData.resumeAt;
        }
        return EventConsumerResult.Consumed;
      }
      if (event.eventType === "wait_completed") {
        const eventResumeAt = event.eventData?.resumeAt;
        if (eventResumeAt !== void 0) {
          const queueItem = ctx.invocationsQueue.get(correlationId);
          const expectedResumeAt = queueItem && queueItem.type === "wait" ? queueItem.resumeAt : resumeAt;
          const eventResumeAtDate = new Date(eventResumeAt);
          const eventResumeAtMs = eventResumeAtDate.getTime();
          const expectedResumeAtMs = expectedResumeAt.getTime();
          const eventResumeAtForMessage = Number.isFinite(eventResumeAtMs) ? eventResumeAtDate.toISOString() : String(eventResumeAt);
          if (eventResumeAtMs !== expectedResumeAtMs) {
            ctx.promiseQueue = ctx.promiseQueue.then(() => {
              ctx.onWorkflowError(new ReplayDivergenceError(`Replay divergence: wait_completed event for ${correlationId} has resumeAt "${eventResumeAtForMessage}", but the current wait consumer expects "${expectedResumeAt.toISOString()}"`, { eventId: event.eventId }));
            });
            return EventConsumerResult.Finished;
          }
        }
        ctx.invocationsQueue.delete(correlationId);
        const eventIndex = ctx.eventsConsumer.eventIndex;
        const barrier = registerDeliveryBarrier(ctx, eventIndex, "wait", {
          deliveredAt: +event.createdAt
        });
        const earlierDelivered = awaitEarlierDeliveries(ctx, eventIndex, "wait");
        const queueAtCompletion = ctx.promiseQueue;
        void queueAtCompletion.then(() => earlierDelivered).then(() => {
          barrier.markDelivered();
          resolve();
        });
        return EventConsumerResult.Finished;
      }
      ctx.promiseQueue = ctx.promiseQueue.then(() => {
        ctx.onWorkflowError(new ReplayDivergenceError(`Replay divergence: Unexpected event type for wait ${correlationId} "${event.eventType}"`, { eventId: event.eventId }));
      });
      return EventConsumerResult.Finished;
    });
    return promise;
  };
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/workflow.js
async function drainPendingQueueItems(runId, pendingQueue, vmGlobalThis, workflowRun, outcome, drainPendingQueue) {
  if (pendingQueue.size === 0 || !drainPendingQueue)
    return;
  try {
    const synthesized = new WorkflowSuspension(pendingQueue, vmGlobalThis);
    await drainPendingQueue(synthesized, workflowRun);
  } catch (err) {
    runtimeLogger.warn(`Failed to drain pending queue items for ${outcome} workflow run`, {
      workflowRunId: runId,
      message: err instanceof Error ? err.message : String(err)
    });
  }
}
function compileWorkflowScripts(workflowCode, workflowName, cache) {
  const parsedName = parseWorkflowName(workflowName);
  const filename = parsedName?.moduleSpecifier || workflowName;
  const workflowLookupCode = `globalThis.__private_workflows?.get(${JSON.stringify(workflowName)})`;
  return trace("workflow.bundle.compile", async (span) => {
    const bundle = cache === "shared" ? getCachedWorkflowScript(workflowCode, filename) : {
      script: new Script2(workflowCode, { filename }),
      cacheHit: false
    };
    const lookup = cache === "shared" ? getCachedWorkflowScript(workflowLookupCode, filename) : {
      script: new Script2(workflowLookupCode, { filename }),
      cacheHit: false
    };
    span?.setAttributes({
      // This attribute intentionally describes the workflow bundle. The tiny
      // lookup script may miss when another workflow from the same source file
      // runs, but that does not mean V8 recompiled the application bundle.
      ...WorkflowBundleCompileCacheHit(bundle.cacheHit)
    });
    return {
      bundleScript: bundle.script,
      workflowLookupScript: lookup.script
    };
  });
}
function compileWorkflowBundle(workflowCode, workflowName) {
  return compileWorkflowScripts(workflowCode, workflowName, "shared");
}
function compileDynamicWorkflowBundle(workflowCode, workflowName) {
  return compileWorkflowScripts(workflowCode, workflowName, "none");
}
function replayWorkflow(options) {
  return traceExecution("replay", options.workflowRun, options.events, async (span) => {
    const { session, execution } = await createWorkflowSession(options);
    span?.setAttributes({
      ...WorkflowArgumentsCount(session.argumentCount)
    });
    return recordResult(await execution, span);
  });
}
function resumeWorkflow(session, events, rebase) {
  return traceExecution("retained", session.workflowRun, events, async (span) => {
    span?.setAttributes({
      ...WorkflowArgumentsCount(session.argumentCount)
    });
    const result2 = await session.resume(events, rebase);
    return result2.type === "replay" ? result2 : recordResult(result2, span);
  });
}
function traceExecution(mode, workflowRun, events, fn) {
  return trace(`workflow.run ${workflowRun.workflowName}`, (span) => {
    span?.setAttributes({
      ...WorkflowName(workflowRun.workflowName),
      ...WorkflowRunId(workflowRun.runId),
      ...WorkflowRunStatus(workflowRun.status),
      ...WorkflowEventsCount(events.length),
      ...WorkflowExecutionMode(mode)
    });
    return fn(span);
  });
}
function recordResult(result2, span) {
  if (result2.type === "completed") {
    span?.setAttributes({
      ...WorkflowResultType(result2.resultType)
    });
  } else if (span) {
    applyWorkflowSuspensionToSpan(result2.suspension, span);
    if (result2.parked?.eventId !== void 0) {
      span.setAttributes({
        ...WorkflowParkedEventsCount(result2.parked.count),
        ...WorkflowParkedEventId(result2.parked.eventId),
        ...result2.parked.eventType !== void 0 ? WorkflowParkedEventType(result2.parked.eventType) : {}
      });
    }
    if (result2.parked?.unclaimedStartHook !== void 0) {
      span.setAttributes({
        ...WorkflowParkedStartHookEventsCount(result2.parked.unclaimedStartHook)
      });
    }
  }
  return result2;
}
async function createWorkflowSession(options) {
  const vmTrace = await startTraceSpan("workflow.vm.create_context");
  return createWorkflowSessionInner(options, vmTrace.end).catch((error) => {
    vmTrace.fail(error);
    throw error;
  });
}
async function createWorkflowSessionInner({ workflowCode, workflowRun, events, encryptionKey, replayPayloadCache, compiledWorkflowScripts, drainPendingQueue, worldCapabilities, startHook }, endVmTrace) {
  const startedAt = workflowRun.startedAt;
  if (!startedAt) {
    throw new WorkflowRuntimeError(`Workflow run "${workflowRun.runId}" has no "startedAt" timestamp (should not happen)`);
  }
  const fixedTimestamp = runIdCreatedAt(workflowRun.runId) ?? +workflowRun.createdAt;
  const isVercel = Boolean(process.env.VERCEL_URL);
  const workflowBaseUrl = createWorkflowBaseUrl(isVercel ? `https://${process.env.VERCEL_URL}` : `http://localhost:${await getPortLazy() ?? 3e3}`);
  const { context, globalThis: vmGlobalThis, updateTimestamp } = createContext({
    seed: `${workflowRun.runId}:${workflowRun.workflowName}:${workflowRun.deploymentId}`,
    fixedTimestamp
  });
  replayPayloadCache.stateContext = new StateContext();
  bindStateContext(vmGlobalThis, replayPayloadCache.stateContext);
  const initialInterruption = withResolvers();
  let state = {
    type: "running",
    interruption: initialInterruption
  };
  const onWorkflowError = (error) => {
    switch (state.type) {
      case "running": {
        const { interruption } = state;
        state = WorkflowSuspension.is(error) ? { type: "suspended", suspension: error } : { type: "replay" };
        workflowContext.suspensionGeneration++;
        interruption.reject(error);
        return;
      }
      case "suspended":
        state = { type: "replay" };
        return;
      case "replay":
      case "completed":
        return;
    }
    state;
  };
  const ulid = monotonicFactory(() => vmGlobalThis.Math.random());
  let mintCount = 0;
  const generateUlid = () => {
    mintCount += 1;
    return ulid(fixedTimestamp);
  };
  const generateNanoid = createSeededNanoid(() => vmGlobalThis.Math.random());
  const promiseQueueHolder = { current: Promise.resolve() };
  const deliveryIdleHolder = { current: () => true };
  let clock = fixedTimestamp;
  const advanceClock = (at) => {
    if (at > clock) {
      clock = at;
      updateTimestamp(at);
    }
  };
  const eventsConsumer = new EventsConsumer(events, {
    onUnconsumedEvent: (event) => {
      onWorkflowError(new ReplayDivergenceError(`Replay could not consume event: eventType=${event.eventType}, correlationId=${event.correlationId}, eventId=${event.eventId}. ${describeDivergenceContext(event, workflowContext.invocationsQueue, eventsConsumer)}`, { eventId: event.eventId }));
    },
    // Both branches log at `debug`, so neither reaches the console unless
    // `DEBUG` matches. A duplicate is a permanent feature of the log: every
    // later replay re-reads it and lands here again, so anything the logger
    // prints unconditionally would print once per replay for the life of the
    // run. There is also nothing to act on. Ignoring the event is the correct
    // outcome, not a degraded one, and no user change makes the straggler go
    // away. What the levels are for is diagnosis after the fact, which is
    // exactly what `DEBUG=workflow:runtime:debug` is for.
    onDuplicateEvent: (event, firstEventType) => {
      const details = {
        workflowRunId: workflowRun.runId,
        eventId: event.eventId,
        eventType: event.eventType,
        firstEventType,
        correlationId: event.correlationId
      };
      if (firstEventType !== event.eventType && entityEventClass(firstEventType) === entityEventClass(event.eventType)) {
        runtimeLogger.debug("Ignoring inert event that decides an already-decided outcome differently", details);
        return;
      }
      if (firstEventType !== event.eventType) {
        runtimeLogger.debug("Ignoring inert event for an entity whose terminal event is already in the event log", details);
        return;
      }
      runtimeLogger.debug("Ignoring inert event that repeats a class already in the event log", details);
    },
    getPromiseQueue: () => promiseQueueHolder.current,
    isDeliveryIdle: () => deliveryIdleHolder.current(),
    // Payloads resumed into the start Hook before the body calls
    // `createHook` (from the run's admission on, even before `run_started`)
    // park at once rather than after the deferred check.
    ...startHook ? { eagerParkCorrelationId: startHook.hookId } : {}
  });
  const workflowContext = {
    runId: workflowRun.runId,
    encryptionKey,
    worldCapabilities,
    ...startHook ? {
      startHook: {
        token: startHook.token,
        hookId: startHook.hookId,
        tokenRetentionUntil: startHook.tokenRetentionUntil,
        bound: false
      }
    } : {},
    globalThis: vmGlobalThis,
    onWorkflowError,
    eventsConsumer,
    generateUlid,
    generateNanoid,
    get mintCount() {
      return mintCount;
    },
    invocationsQueue: /* @__PURE__ */ new Map(),
    // Use getter/setter so the EventsConsumer's getPromiseQueue() always
    // sees the latest queue state as it's mutated by step/hook/sleep callbacks.
    get promiseQueue() {
      return promiseQueueHolder.current;
    },
    set promiseQueue(value) {
      promiseQueueHolder.current = value;
    },
    pendingDeliveries: 0,
    suspensionGeneration: 0,
    pendingDeliveryBarriers: /* @__PURE__ */ new Map(),
    hookPayloadAwaiters: /* @__PURE__ */ new Map(),
    advanceClock,
    replayPayloadCache
  };
  deliveryIdleHolder.current = () => isDeliveryIdle(workflowContext);
  let consumedRunStarted = false;
  workflowContext.eventsConsumer.subscribe((event) => {
    if (!event) {
      return EventConsumerResult.NotConsumed;
    }
    if (event.eventType === "run_created") {
      return EventConsumerResult.Consumed;
    }
    if (event.eventType === "run_started") {
      if (consumedRunStarted) {
        return EventConsumerResult.NotConsumed;
      }
      consumedRunStarted = true;
      return EventConsumerResult.Consumed;
    }
    if (event.eventType === "attr_set" && event.eventData.writer.type === "step") {
      return EventConsumerResult.Consumed;
    }
    return EventConsumerResult.NotConsumed;
  });
  const useStep = createUseStep(workflowContext);
  const createHook = createCreateHook(workflowContext);
  const sleep = createSleep(workflowContext);
  const setAttributes = createSetAttributes(workflowContext);
  vmGlobalThis[WORKFLOW_USE_STEP] = useStep;
  vmGlobalThis[WORKFLOW_SET_ATTRIBUTES] = setAttributes;
  vmGlobalThis[WORKFLOW_CREATE_HOOK] = createHook;
  vmGlobalThis[WORKFLOW_SLEEP] = sleep;
  vmGlobalThis[WORKFLOW_GET_STREAM_ID] = (namespace) => getWorkflowRunStreamId(workflowRun.runId, namespace);
  const ctx = {
    workflowName: workflowRun.workflowName,
    workflowRunId: workflowRun.runId,
    workflowStartedAt: new vmGlobalThis.Date(+startedAt),
    url: workflowBaseUrl,
    features: { encryption: !!encryptionKey }
  };
  vmGlobalThis[WORKFLOW_CONTEXT_SYMBOL] = ctx;
  vmGlobalThis[STABLE_ULID] = generateUlid;
  vmGlobalThis.fetch = () => {
    throw new vmGlobalThis.Error(`Global "fetch" is unavailable in workflow functions. Use the "fetch" step function from "workflow" to make HTTP requests.

Learn more: https://workflow-sdk.dev/err/${ERROR_SLUGS.FETCH_IN_WORKFLOW_FUNCTION}`);
  };
  const timeoutErrorMessage = 'Timeout functions like "setTimeout" and "setInterval" are not supported in workflow functions. Use the "sleep" function from "workflow" for time-based delays.';
  vmGlobalThis.setTimeout = () => {
    throw new WorkflowRuntimeError(timeoutErrorMessage, {
      slug: ERROR_SLUGS.TIMEOUT_FUNCTIONS_IN_WORKFLOW
    });
  };
  vmGlobalThis.setInterval = () => {
    throw new WorkflowRuntimeError(timeoutErrorMessage, {
      slug: ERROR_SLUGS.TIMEOUT_FUNCTIONS_IN_WORKFLOW
    });
  };
  vmGlobalThis.clearTimeout = () => {
    throw new WorkflowRuntimeError(timeoutErrorMessage, {
      slug: ERROR_SLUGS.TIMEOUT_FUNCTIONS_IN_WORKFLOW
    });
  };
  vmGlobalThis.clearInterval = () => {
    throw new WorkflowRuntimeError(timeoutErrorMessage, {
      slug: ERROR_SLUGS.TIMEOUT_FUNCTIONS_IN_WORKFLOW
    });
  };
  vmGlobalThis.setImmediate = () => {
    throw new WorkflowRuntimeError(timeoutErrorMessage, {
      slug: ERROR_SLUGS.TIMEOUT_FUNCTIONS_IN_WORKFLOW
    });
  };
  vmGlobalThis.clearImmediate = () => {
    throw new WorkflowRuntimeError(timeoutErrorMessage, {
      slug: ERROR_SLUGS.TIMEOUT_FUNCTIONS_IN_WORKFLOW
    });
  };
  vmGlobalThis.AbortController = createCreateAbortController(workflowContext);
  const abortSignalStatics = createAbortSignalStatics();
  vmGlobalThis.AbortSignal = {
    abort: abortSignalStatics.abort,
    any: abortSignalStatics.any,
    timeout: abortSignalStatics.timeout
  };
  class Request {
    cache;
    credentials;
    destination;
    headers;
    integrity;
    method;
    mode;
    redirect;
    referrer;
    referrerPolicy;
    url;
    keepalive;
    signal;
    duplex;
    body;
    constructor(input, init) {
      if (typeof input === "string" || input instanceof vmGlobalThis.URL) {
        const urlString = String(input);
        try {
          new vmGlobalThis.URL(urlString);
          this.url = urlString;
        } catch (cause) {
          throw new TypeError(`Failed to parse URL from ${urlString}`, {
            cause
          });
        }
      } else {
        this.url = input.url;
        if (!init) {
          this.method = input.method;
          this.headers = new vmGlobalThis.Headers(input.headers);
          this.body = input.body;
          this.mode = input.mode;
          this.credentials = input.credentials;
          this.cache = input.cache;
          this.redirect = input.redirect;
          this.referrer = input.referrer;
          this.referrerPolicy = input.referrerPolicy;
          this.integrity = input.integrity;
          this.keepalive = input.keepalive;
          this.signal = input.signal;
          this.duplex = input.duplex;
          this.destination = input.destination;
          return;
        }
        this.method = input.method;
        this.headers = new vmGlobalThis.Headers(input.headers);
        this.body = input.body;
        this.mode = input.mode;
        this.credentials = input.credentials;
        this.cache = input.cache;
        this.redirect = input.redirect;
        this.referrer = input.referrer;
        this.referrerPolicy = input.referrerPolicy;
        this.integrity = input.integrity;
        this.keepalive = input.keepalive;
        this.signal = input.signal;
        this.duplex = input.duplex;
        this.destination = input.destination;
      }
      if (init?.method) {
        this.method = init.method.toUpperCase();
      } else if (typeof this.method !== "string") {
        this.method = "GET";
      }
      if (init?.headers) {
        this.headers = new vmGlobalThis.Headers(init.headers);
      } else if (typeof input === "string" || input instanceof vmGlobalThis.URL) {
        this.headers = new vmGlobalThis.Headers();
      }
      if (init?.mode !== void 0) {
        this.mode = init.mode;
      } else if (typeof this.mode !== "string") {
        this.mode = "cors";
      }
      if (init?.credentials !== void 0) {
        this.credentials = init.credentials;
      } else if (typeof this.credentials !== "string") {
        this.credentials = "same-origin";
      }
      if (init?.cache !== void 0) {
        this.cache = init.cache;
      } else if (typeof this.cache !== "string") {
        this.cache = "default";
      }
      if (init?.redirect !== void 0) {
        this.redirect = init.redirect;
      } else if (typeof this.redirect !== "string") {
        this.redirect = "follow";
      }
      if (init?.referrer !== void 0) {
        this.referrer = init.referrer;
      } else if (typeof this.referrer !== "string") {
        this.referrer = "about:client";
      }
      if (init?.referrerPolicy !== void 0) {
        this.referrerPolicy = init.referrerPolicy;
      } else if (typeof this.referrerPolicy !== "string") {
        this.referrerPolicy = "";
      }
      if (init?.integrity !== void 0) {
        this.integrity = init.integrity;
      } else if (typeof this.integrity !== "string") {
        this.integrity = "";
      }
      if (init?.keepalive !== void 0) {
        this.keepalive = init.keepalive;
      } else if (typeof this.keepalive !== "boolean") {
        this.keepalive = false;
      }
      if (init?.signal !== void 0) {
        this.signal = init.signal;
      } else if (!this.signal) {
        this.signal = { aborted: false };
      }
      if (!this.duplex) {
        this.duplex = "half";
      }
      if (!this.destination) {
        this.destination = "document";
      }
      const body = init?.body;
      if (body !== null && body !== void 0 && (this.method === "GET" || this.method === "HEAD")) {
        throw new TypeError(`Request with GET/HEAD method cannot have body.`);
      }
      if (body !== null && body !== void 0) {
        this.body = Object.create(vmGlobalThis.ReadableStream.prototype, {
          [BODY_INIT_SYMBOL]: {
            value: body,
            writable: false
          }
        });
      } else {
        this.body = null;
      }
    }
    clone() {
      ENOTSUP();
    }
    get bodyUsed() {
      return false;
    }
    // TODO: implement these
    blob;
    formData;
    arrayBuffer;
    json;
    text;
    async bytes() {
      return new Uint8Array(await this.arrayBuffer());
    }
  }
  vmGlobalThis.Request = Request;
  Object.defineProperties(Request.prototype, {
    arrayBuffer: {
      value: useStep("__builtin_response_array_buffer"),
      writable: true,
      configurable: true
    },
    json: {
      value: useStep("__builtin_response_json"),
      writable: true,
      configurable: true
    },
    text: {
      value: useStep("__builtin_response_text"),
      writable: true,
      configurable: true
    }
  });
  class Response {
    type;
    url;
    status;
    statusText;
    body;
    headers;
    redirected;
    constructor(body, init) {
      this.status = init?.status ?? 200;
      this.statusText = init?.statusText ?? "";
      this.headers = new vmGlobalThis.Headers(init?.headers);
      this.type = "default";
      this.url = "";
      this.redirected = false;
      if (body !== null && body !== void 0 && (this.status === 204 || this.status === 205 || this.status === 304)) {
        throw new TypeError(`Response constructor: Invalid response status code ${this.status}`);
      }
      if (body !== null && body !== void 0) {
        this.body = Object.create(vmGlobalThis.ReadableStream.prototype, {
          [BODY_INIT_SYMBOL]: {
            value: body,
            writable: false
          }
        });
      } else {
        this.body = null;
      }
    }
    // TODO: implement these
    clone;
    blob;
    formData;
    get ok() {
      return this.status >= 200 && this.status < 300;
    }
    get bodyUsed() {
      return false;
    }
    arrayBuffer;
    json;
    text;
    async bytes() {
      return new Uint8Array(await this.arrayBuffer());
    }
    static json(data, init) {
      const body = JSON.stringify(data);
      const headers = new vmGlobalThis.Headers(init?.headers);
      if (!headers.has("content-type")) {
        headers.set("content-type", "application/json");
      }
      return new Response(body, { ...init, headers });
    }
    static error() {
      ENOTSUP();
    }
    static redirect(url, status = 302) {
      if (![301, 302, 303, 307, 308].includes(status)) {
        throw new RangeError(`Invalid redirect status code: ${status}. Must be one of: 301, 302, 303, 307, 308`);
      }
      const headers = new vmGlobalThis.Headers();
      headers.set("Location", String(url));
      const response = Object.create(Response.prototype);
      response.status = status;
      response.statusText = "";
      response.headers = headers;
      response.body = null;
      response.type = "default";
      response.url = "";
      response.redirected = false;
      return response;
    }
  }
  vmGlobalThis.Response = Response;
  Object.defineProperties(Response.prototype, {
    arrayBuffer: {
      value: useStep("__builtin_response_array_buffer"),
      writable: true,
      configurable: true
    },
    json: {
      value: useStep("__builtin_response_json"),
      writable: true,
      configurable: true
    },
    text: {
      value: useStep("__builtin_response_text"),
      writable: true,
      configurable: true
    }
  });
  class ReadableStream {
    constructor() {
      ENOTSUP();
    }
    get locked() {
      return false;
    }
    cancel() {
      ENOTSUP();
    }
    getReader() {
      ENOTSUP();
    }
    pipeThrough() {
      ENOTSUP();
    }
    pipeTo() {
      ENOTSUP();
    }
    tee() {
      ENOTSUP();
    }
    values() {
      ENOTSUP();
    }
    static from() {
      ENOTSUP();
    }
    [Symbol.asyncIterator]() {
      ENOTSUP();
    }
  }
  vmGlobalThis.ReadableStream = ReadableStream;
  class WritableStream {
    constructor() {
      ENOTSUP();
    }
    get locked() {
      return false;
    }
    abort() {
      ENOTSUP();
    }
    close() {
      ENOTSUP();
    }
    getWriter() {
      ENOTSUP();
    }
  }
  vmGlobalThis.WritableStream = WritableStream;
  class TransformStream {
    readable;
    writable;
    constructor() {
      ENOTSUP();
    }
  }
  vmGlobalThis.TransformStream = TransformStream;
  vmGlobalThis.console = globalThis.console;
  const SYMBOL_FOR_REQ_CONTEXT = /* @__PURE__ */ Symbol.for("@vercel/request-context");
  vmGlobalThis[SYMBOL_FOR_REQ_CONTEXT] = globalThis[SYMBOL_FOR_REQ_CONTEXT];
  endVmTrace();
  const { bundleScript, workflowLookupScript } = compiledWorkflowScripts ?? await compileWorkflowBundle(workflowCode, workflowRun.workflowName);
  const workflowFn = await trace("workflow.bundle.evaluate", async () => {
    bundleScript.runInContext(context);
    return workflowLookupScript.runInContext(context);
  });
  if (typeof workflowFn !== "function") {
    throw new WorkflowNotRegisteredError(workflowRun.workflowName);
  }
  let args = [];
  workflowContext.promiseQueue = workflowContext.promiseQueue.then(async () => {
    args = await trace("workflow.input.hydrate", async () => {
      const prepared = await replayPayloadCache.prepareWorkflowInput(workflowRun);
      const hydrated = await hydrateWorkflowArguments(workflowRun.input, workflowRun.runId, encryptionKey, vmGlobalThis, {}, prepared);
      registerStateSource(vmGlobalThis, stateSourceId("run-input"), hydrated);
      return hydrated;
    });
  });
  await workflowContext.promiseQueue;
  const failWorkflow = async (error) => {
    if (WorkflowSuspension.is(error) || ReplayDivergenceError.is(error)) {
      if (state.type === "running")
        state = { type: "replay" };
      throw error;
    }
    state = { type: "completed" };
    await drainPendingQueueItems(workflowRun.runId, workflowContext.invocationsQueue, vmGlobalThis, workflowRun, "failed", drainPendingQueue);
    throw error;
  };
  const waitForExecution = async (workflowBody2, interruption) => {
    let result2;
    try {
      result2 = await Promise.race([workflowBody2, interruption.promise]);
    } catch (error) {
      if (state.type === "suspended" && error === state.suspension) {
        return {
          type: "suspended",
          suspension: state.suspension,
          session,
          // A suspension is not a settling point: the consumer for something
          // held may well be registered by the replay that follows this one.
          // So it is carried out for the span instead of being judged here.
          parked: eventsConsumer.parkedSummary
        };
      }
      return failWorkflow(error);
    }
    state = { type: "completed" };
    const stranded = eventsConsumer.strandedEvent;
    if (stranded) {
      return failWorkflow(new ReplayDivergenceError(`Replay finished without consuming event: eventType=${stranded.eventType}, correlationId=${stranded.correlationId}, eventId=${stranded.eventId}. ${describeDivergenceContext(stranded, workflowContext.invocationsQueue, eventsConsumer)}`, { eventId: stranded.eventId }));
    }
    try {
      const output = await dehydrateWorkflowReturnValue(
        result2,
        workflowRun.runId,
        encryptionKey,
        vmGlobalThis,
        false,
        // Only compression-capable runs (spec >= 5) may write compressed
        // payloads. The serializer uses zstd when supported and may use gzip.
        (workflowRun.specVersion ?? 0) >= SPEC_VERSION_SUPPORTS_COMPRESSION
      );
      await drainPendingQueueItems(workflowRun.runId, workflowContext.invocationsQueue, vmGlobalThis, workflowRun, "completed", drainPendingQueue);
      return { type: "completed", output, resultType: typeof result2 };
    } catch (error) {
      return failWorkflow(error);
    }
  };
  const workflowTraceContext = await createRefreshableTraceContext();
  const replayTrace = await startTraceSpan("workflow.replay.execute");
  const workflowBody = workflowTraceContext.run(async () => workflowFn(...args));
  const aliases = /* @__PURE__ */ new Map();
  const admittedBelow = /* @__PURE__ */ new Set();
  const committedId = (eventId) => {
    let id = eventId;
    for (let hops = 0; hops < 16 && aliases.has(id); hops++) {
      id = aliases.get(id);
    }
    return id;
  };
  const rebasedExtension = (nextEvents, rebase) => {
    const indexById = /* @__PURE__ */ new Map();
    for (const [index, event] of nextEvents.entries()) {
      indexById.set(event.eventId, index);
    }
    const consumedIds = /* @__PURE__ */ new Set();
    let last = -1;
    for (const event of eventsConsumer.events) {
      const id = committedId(event.eventId);
      const index = indexById.get(id);
      if (index === void 0)
        return void 0;
      consumedIds.add(id);
      if (admittedBelow.has(id))
        continue;
      if (index < last)
        return void 0;
      last = index;
    }
    const fresh = [];
    for (const [index, event] of nextEvents.entries()) {
      if (consumedIds.has(event.eventId))
        continue;
      if (index < last) {
        if (!rebase?.admitBelow(event))
          return void 0;
        admittedBelow.add(event.eventId);
      }
      fresh.push(event);
    }
    return fresh.length > 0 ? fresh : void 0;
  };
  const session = {
    workflowRun,
    argumentCount: args.length,
    async resume(nextEvents, rebase) {
      switch (state.type) {
        case "suspended": {
          if (rebase || aliases.size > 0 || admittedBelow.size > 0) {
            for (const [from, to] of rebase?.aliases ?? []) {
              aliases.set(from, to);
            }
            const fresh = rebasedExtension(nextEvents, rebase);
            if (!fresh) {
              state = { type: "replay" };
              return { type: "replay" };
            }
            const interruption2 = withResolvers();
            state = { type: "running", interruption: interruption2 };
            workflowContext.suspensionGeneration++;
            workflowTraceContext.refresh();
            eventsConsumer.append(fresh);
            return waitForExecution(workflowBody, interruption2);
          }
          const knownEvents = eventsConsumer.events;
          const isStrictExtension = nextEvents.length > knownEvents.length && knownEvents.every((event, index) => event.eventId === nextEvents[index].eventId);
          if (!isStrictExtension) {
            state = { type: "replay" };
            return { type: "replay" };
          }
          const interruption = withResolvers();
          state = { type: "running", interruption };
          workflowContext.suspensionGeneration++;
          workflowTraceContext.refresh();
          eventsConsumer.append(nextEvents.slice(knownEvents.length));
          return waitForExecution(workflowBody, interruption);
        }
        case "replay":
          return { type: "replay" };
        case "completed":
        case "running":
          throw new WorkflowRuntimeError(`Cannot resume ${state.type} workflow "${workflowRun.runId}"`);
      }
      state;
    }
  };
  const execution = waitForExecution(workflowBody, initialInterruption);
  void execution.then(replayTrace.end, replayTrace.fail);
  return {
    session,
    execution
  };
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/runtime/delivery.js
var import_ms = __toESM(require_ms(), 1);
async function handOffToRunOrchestrator(params) {
  const { world, message, metadata, run, singleOrchestrator } = params;
  if (message.runInput || typeof run.specVersion !== "number")
    return false;
  const runSpecVersion = run.specVersion;
  if (runSpecVersion >= SPEC_VERSION_SINGLE_ORCHESTRATOR === singleOrchestrator) {
    return false;
  }
  runtimeLogger.warn("Delivery reached the orchestrator of another spec version than its run's; handing it on", {
    workflowRunId: run.runId,
    runSpecVersion,
    messageRunSpecVersion: message.runSpecVersion
  });
  await queueMessage(world, metadata.queueName, { ...message, runSpecVersion }, { deploymentId: run.deploymentId, specVersion: runSpecVersion });
  return true;
}
function getRetentionDecision({ suspension, serializationBlockerCount, hookContinuation = false, invocationContinuation = false }) {
  if (!isVmRetentionEnabled()) {
    return { retain: false, reason: "disabled" };
  }
  if (serializationBlockerCount > 0) {
    return {
      retain: false,
      reason: "serialization_executed_workflow_code"
    };
  }
  if (hookContinuation) {
    return { retain: true };
  }
  if (!invocationContinuation && suspension.stepCount === 0 && suspension.attributeCount === 0) {
    return { retain: false, reason: "no_replay_driver" };
  }
  return { retain: true };
}
var SERIALIZATION_BLOCKER_LOG_DETAIL_LIMIT = 160;
function serializationBlockerLogMetadata(blockers, count) {
  return {
    serializationBlockerCount: count,
    serializationBlockers: blockers.map(({ source, correlationId, kind, detail }) => ({
      source,
      correlationId,
      kind,
      detail: detail && detail.length > SERIALIZATION_BLOCKER_LOG_DETAIL_LIMIT ? `${detail.slice(0, SERIALIZATION_BLOCKER_LOG_DETAIL_LIMIT)}\u2026` : detail
    })),
    serializationBlockersTruncated: count > blockers.length
  };
}
function clampMaxEvents(serverValue) {
  const override = getMaxEventsOverride();
  if (override === void 0)
    return serverValue;
  return serverValue === void 0 ? override : Math.min(serverValue, override);
}
function findRecordedTerminalRunEvent(events, runId) {
  return events.find((e) => e.runId === runId && (e.eventType === "run_completed" || e.eventType === "run_failed" || e.eventType === "run_cancelled"));
}
function hasRecordedTerminalRunEvent(events, runId) {
  const terminalRunEvent = findRecordedTerminalRunEvent(events, runId);
  if (!terminalRunEvent) {
    return false;
  }
  runtimeLogger.debug("Run reached terminal event, exiting", {
    workflowRunId: runId,
    eventType: terminalRunEvent.eventType,
    eventId: terminalRunEvent.eventId
  });
  return true;
}
async function getMaxInlineDurationMs(world, invocationStartTime) {
  const rawEnvOverride = process.env.WORKFLOW_V2_TIMEOUT_MS;
  if (rawEnvOverride !== void 0 && rawEnvOverride !== "") {
    const parsed = Number(rawEnvOverride);
    if (Number.isFinite(parsed) && parsed > 0) {
      return parsed;
    }
  }
  const runtimeDeadline = await world.getRuntimeDeadline?.();
  if (runtimeDeadline !== void 0) {
    const deadlineMs = runtimeDeadline.getTime();
    if (!Number.isNaN(deadlineMs)) {
      const maxDurationMs = Math.floor(deadlineMs - invocationStartTime);
      if (maxDurationMs >= (0, import_ms.default)("25m")) {
        return (0, import_ms.default)("10m");
      }
      if (maxDurationMs >= (0, import_ms.default)("10m")) {
        return (0, import_ms.default)("5m");
      }
    }
  }
  return (0, import_ms.default)("2m");
}
function getWorkflowSetupErrorCode(err) {
  if (WorkflowRuntimeError.is(err)) {
    return RUN_ERROR_CODES.RUNTIME_ERROR;
  }
  if (isWorldContractError(err)) {
    return RUN_ERROR_CODES.WORLD_CONTRACT_ERROR;
  }
  return null;
}
async function recordFatalRunError({ world, workflowRun, runId, workflowName, requestId, err, errorCode, logMessage }) {
  runtimeLogger.error(logMessage, {
    workflowRunId: runId,
    errorCode,
    error: err instanceof Error ? err.message : String(err)
  });
  let encryptionKey;
  let dehydratedError;
  let failedRun;
  try {
    const getEncryptionKey = memoizeEncryptionKey(world, workflowRun ?? runId);
    encryptionKey = await getEncryptionKey();
    dehydratedError = await dehydrateRunError(err, runId, encryptionKey, globalThis, (workflowRun?.specVersion ?? 0) >= SPEC_VERSION_SUPPORTS_COMPRESSION);
    const written = await world.events.create(
      runId,
      {
        eventType: "run_failed",
        specVersion: specVersionForRunWrite(workflowRun?.specVersion),
        eventData: {
          error: dehydratedError,
          errorCode
        }
      },
      // Written by the step invocation or before the delivery loaded the
      // log, so it carries no fence count.
      { requestId, inBand: false }
    );
    failedRun = written?.run;
  } catch (failErr) {
    if (EntityConflictError.is(failErr) || RunExpiredError.is(failErr)) {
      return;
    }
    if (isWorldContractError(failErr)) {
      runtimeLogger.error("Fatal world contract error while recording workflow failure", {
        workflowRunId: runId,
        errorCode: RUN_ERROR_CODES.WORLD_CONTRACT_ERROR,
        error: failErr instanceof Error ? failErr.message : String(failErr)
      });
      return;
    }
    throw failErr;
  }
  await afterRunFailed(world, workflowRun ?? failedRun ?? runId, workflowName, dehydratedError, encryptionKey, errorCode);
}
async function resolveWorkflowCodeForRun(staticWorkflowCode, workflowRun, getEncryptionKey, world, awaitRunReady) {
  const dynamicWorkflow = readDynamicWorkflowMetadata(workflowRun.executionContext);
  if (!dynamicWorkflow)
    return { code: staticWorkflowCode };
  const runLabel = `Workflow run "${workflowRun.runId}" is a dynamic workflow run (source ${dynamicWorkflow.sourceHash.slice(0, 12)})`;
  if (!isDynamicWorkflowsEnabled()) {
    throw new WorkflowRuntimeError(`${runLabel}, but this deployment has not enabled dynamic workflows, so its stored code was not executed. Set ${DYNAMIC_WORKFLOWS_ENV}=1 on the deployment to enable them.`);
  }
  const expectedWorkflowName = dynamicWorkflowName(dynamicWorkflow);
  if (workflowRun.workflowName !== expectedWorkflowName) {
    throw new WorkflowRuntimeError(`${runLabel}, but its workflow name ${JSON.stringify(workflowRun.workflowName)} does not match the dynamic id ${JSON.stringify(expectedWorkflowName)} its marker derives, so its stored code was not executed.`);
  }
  let stored = workflowRun.dynamicWorkflowCode;
  if (stored === void 0) {
    await awaitRunReady();
    stored = (await world.runs.get(workflowRun.runId, { resolveData: "all" })).dynamicWorkflowCode;
  }
  if (stored === void 0) {
    throw new WorkflowRuntimeError(`${runLabel}, but its stored workflow code is missing, so it cannot be replayed. This means the code was never persisted or its storage has expired.`);
  }
  const encryptionKey = await getEncryptionKey();
  const features = workflowRun.executionContext?.features;
  try {
    return {
      code: await hydrateDynamicWorkflowCode(stored, encryptionKey, {
        encryptionRequired: features?.encryption === true
      }),
      dynamicWorkflow
    };
  } catch (cause) {
    throw new WorkflowRuntimeError(`${runLabel}, but its stored workflow code could not be decoded, so it was not executed: ${cause instanceof Error ? cause.message : String(cause)}`, { cause });
  }
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/runtime/deployment-guard.js
var MAX_REROUTE_DELAY_SECONDS = 8;
var CONTINUE = { outcome: "continue" };
function result(outcome, pinnedDeploymentId, attempts) {
  return {
    outcome,
    spanAttributes: {
      ...WorkflowRunPinnedDeploymentId(pinnedDeploymentId),
      ...WorkflowDeploymentMismatchRetryCount(attempts),
      ...WorkflowDeploymentMismatchRecovered(outcome === "rerouted")
    }
  };
}
async function guardDeploymentAffinity({ world, run, workflowName, requestId, retryCount = 0, reenqueue, isDeploymentUnavailableError, beforeStop, writeEvent }) {
  if (world.capabilities?.deploymentAffinity !== true) {
    return CONTINUE;
  }
  const currentDeploymentId = await world.getDeploymentId();
  if (run.deploymentId === currentDeploymentId) {
    return CONTINUE;
  }
  await beforeStop?.();
  const maxRetries = getDeploymentMismatchMaxRetries();
  const logContext = {
    workflowRunId: run.runId,
    pinnedDeploymentId: run.deploymentId,
    actualDeploymentId: currentDeploymentId,
    retryCount,
    maxRetries
  };
  const failRun = async (recoveryAttempts, cause) => {
    const error = new WorkflowDeploymentMismatchError(run.runId, run.deploymentId, currentDeploymentId, { recoveryAttempts, cause });
    let dehydratedError;
    try {
      dehydratedError = await dehydrateRunError(error, run.runId, void 0, void 0, (run.specVersion ?? 0) >= SPEC_VERSION_SUPPORTS_COMPRESSION);
      const runFailed = {
        eventType: "run_failed",
        // Written by a deployment that is, by definition, not the run's own.
        specVersion: specVersionForRunWrite(run.specVersion),
        eventData: {
          error: dehydratedError,
          errorCode: RUN_ERROR_CODES.DEPLOYMENT_MISMATCH
        }
      };
      await (writeEvent ? writeEvent(runFailed, { requestId }) : world.events.create(run.runId, runFailed, {
        requestId,
        inBand: false
      }));
    } catch (failError) {
      if (!EntityConflictError.is(failError) && !RunExpiredError.is(failError)) {
        throw failError;
      }
      return result("failed", run.deploymentId, recoveryAttempts);
    }
    await afterRunFailed(world, run, workflowName, dehydratedError, void 0, RUN_ERROR_CODES.DEPLOYMENT_MISMATCH);
    return result("failed", run.deploymentId, recoveryAttempts);
  };
  if (reenqueue && retryCount < maxRetries) {
    const attempt = retryCount + 1;
    const delaySeconds = Math.min(2 ** retryCount, MAX_REROUTE_DELAY_SECONDS);
    try {
      await reenqueue({
        deploymentId: run.deploymentId,
        specVersion: run.specVersion,
        deploymentMismatchRetryCount: attempt,
        delaySeconds
      });
      runtimeLogger.warn("Workflow run received by a deployment it is not pinned to; re-routing to its own deployment", { ...logContext, attempt, delaySeconds });
      return result("rerouted", run.deploymentId, attempt);
    } catch (reenqueueError) {
      if (!isDeploymentUnavailableError?.(reenqueueError)) {
        throw reenqueueError;
      }
      runtimeLogger.error("Cannot re-route a misrouted workflow run to its own deployment; failing the run", {
        ...logContext,
        attempt,
        errorMessage: reenqueueError instanceof Error ? reenqueueError.message : String(reenqueueError)
      });
      return failRun(0, reenqueueError);
    }
  }
  runtimeLogger.error(retryCount > 0 ? "Workflow run kept arriving at a deployment it is not pinned to after re-routing; failing the run" : "Workflow run received by a deployment it is not pinned to; failing the run", logContext);
  return failRun(retryCount);
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/runtime/start-hook-delivery.js
function admitsTurboStart(runInput) {
  return runInput?.startHook === void 0;
}
function ackRefusedStartHookCandidate(err, runInput, runId, span) {
  if (runInput?.startHook === void 0)
    return false;
  if (HookConflictError.is(err)) {
    span?.setAttributes({
      ...queuedCopyAttributes("rejected"),
      ...err.conflictingRunId ? WorkflowStartHookConflictingRunId(err.conflictingRunId) : {}
    });
    runtimeLogger.info("Start Hook candidate refused: another run owns the token, skipping", { workflowRunId: runId, conflictingRunId: err.conflictingRunId });
    return true;
  }
  if (WorkflowWorldError.is(err) && err.code === START_HOOK_ADMISSION_REJECTED) {
    span?.setAttributes({
      ...queuedCopyAttributes("failed"),
      ...WorkflowStartHookErrorCode(START_HOOK_ADMISSION_REJECTED),
      ...err.reason ? WorkflowStartHookRejectionReason(err.reason) : {}
    });
    (err.reason === "disabled" ? runtimeLogger.warn : runtimeLogger.error)("Start Hook candidate permanently rejected by the World, skipping", {
      workflowRunId: runId,
      ...err.reason ? { reason: err.reason } : {},
      error: err.message
    });
    return true;
  }
  return false;
}
function recordAcceptedStartHookCandidate(runInput, run, span, trigger = "run_started") {
  if (runInput?.startHook === void 0)
    return;
  if (run.startHook?.token !== runInput.startHook.token) {
    span?.setAttributes({
      ...queuedCopyAttributes("failed", trigger),
      ...WorkflowStartHookErrorCode(RUN_ERROR_CODES.WORLD_CONTRACT_ERROR)
    });
    throw new WorkflowWorldError(`Workflow run "${run.runId}" was started, but the World did not confirm reserving its start Hook token, so the start would not be idempotent. Its code was not run.`, { code: RUN_ERROR_CODES.WORLD_CONTRACT_ERROR });
  }
  span?.setAttributes(queuedCopyAttributes("accepted", trigger));
}
function queuedCopyAttributes(outcome, trigger = "run_started") {
  return {
    ...WorkflowStartHook(true),
    ...WorkflowStartHookOutcome(outcome),
    ...WorkflowStartHookTrigger(trigger)
  };
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/runtime/hook-creation.js
async function createHookEvent({ runId, hookEvent, queueItem, requestId, sinceCursor, createEvent, world, forceClaimVictimWakes }) {
  try {
    const result2 = await createEvent(hookEvent, {
      requestId,
      ...sinceCursor === void 0 ? {} : { sinceCursor }
    });
    if (result2.event?.eventType === "hook_conflict") {
      return {
        hasHookConflict: true,
        hasAwaitedHookCreation: false
      };
    }
    if (result2.hook?.claimedFrom) {
      forceClaimVictimWakes?.add(result2.hook.hookId);
      const outcome = await publishForceClaimVictimWake(world, runId, result2.hook);
      runtimeLogger.info("Hook token force-claimed from another run", {
        workflowRunId: runId,
        hookId: queueItem.correlationId,
        victimRunId: result2.hook.claimedFrom.runId,
        victimWake: outcome
      });
    }
    return {
      hasHookConflict: false,
      hasAwaitedHookCreation: queueItem.hasConflictAwaiter === true
    };
  } catch (err) {
    if (EntityConflictError.is(err)) {
      runtimeLogger.info("Hook already exists, continuing", {
        workflowRunId: runId,
        message: err.message
      });
      return {
        hasHookConflict: false,
        hasAwaitedHookCreation: queueItem.hasConflictAwaiter === true
      };
    }
    if (RunExpiredError.is(err)) {
      runtimeLogger.info("Workflow run already completed, skipping hook", {
        workflowRunId: runId,
        message: err.message
      });
      return {
        hasHookConflict: false,
        hasAwaitedHookCreation: false
      };
    }
    if (isWorldValidationFailure(err)) {
      const fatal = new FatalError(`createHook failed World validation: ${err instanceof Error ? err.message : String(err)}`);
      fatal.cause = err;
      throw fatal;
    }
    throw err;
  }
}
function isWorldValidationFailure(err) {
  if (err instanceof AttributeValidationError)
    return true;
  if (err instanceof Error && err.name === "AttributeValidationError") {
    return true;
  }
  return WorkflowWorldError.is(err) && err.status === 400;
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/runtime/suspension-hooks.js
async function settlePhase(ops) {
  const reasons = (await Promise.allSettled(ops)).filter((r) => r.status === "rejected").map((r) => r.reason);
  if (reasons.length === 0)
    return;
  throw reasons.find((r) => PreconditionFailedError.is(r)) ?? reasons[0];
}
async function startSuspensionHookWrites({ suspension, world, run, runId, requestId, allHookItems, hooksNeedingCreation, eventLog, forceClaimVictimWakes, createGuarded, hookCreateEvent, eventSpecVersion, beforeWrites, terminalDrain }) {
  const hookItemsByToken = /* @__PURE__ */ new Map();
  for (const item of allHookItems) {
    if (item.hasCreatedEvent && !item.disposed) {
      continue;
    }
    const group = hookItemsByToken.get(item.token);
    if (group) {
      group.push(item);
    } else {
      hookItemsByToken.set(item.token, [item]);
    }
  }
  const rawKey = await world.getEncryptionKeyForRun?.(run);
  const encryptionKey = rawKey ? await importKey(rawKey) : void 0;
  const compression = (run.specVersion ?? 0) >= SPEC_VERSION_SUPPORTS_COMPRESSION;
  const blockers = {
    count: 0,
    sample: []
  };
  async function dehydrateInput(value, context) {
    const stats = { executions: [] };
    try {
      return await dehydrateStepArguments(value, runId, encryptionKey, suspension.globalThis, false, compression, stats);
    } finally {
      blockers.count += stats.totalExecutions ?? stats.executions.length;
      blockers.sample.push(...stats.executions.slice(0, GUEST_CODE_EXECUTION_SAMPLE_LIMIT - blockers.sample.length).map((execution) => ({ ...context, ...execution })));
    }
  }
  async function disposeHook(queueItem) {
    const hookDisposedEvent = {
      eventType: "hook_disposed",
      specVersion: eventSpecVersion,
      correlationId: queueItem.correlationId,
      eventData: {
        token: queueItem.token
      }
    };
    try {
      await createGuarded(hookDisposedEvent, { requestId });
    } catch (err) {
      if (EntityConflictError.is(err)) {
        runtimeLogger.info("Hook already disposed, skipping duplicate disposal", {
          workflowRunId: runId,
          correlationId: queueItem.correlationId,
          message: err.message
        });
      } else if (RunExpiredError.is(err)) {
        runtimeLogger.info("Workflow run already completed, skipping hook disposal", {
          workflowRunId: runId,
          correlationId: queueItem.correlationId,
          message: err.message
        });
      } else if (HookNotFoundError.is(err)) {
        runtimeLogger.info("Hook not found for disposal, continuing", {
          workflowRunId: runId,
          correlationId: queueItem.correlationId,
          message: err.message
        });
      } else {
        throw err;
      }
    }
  }
  const hookConflictCorrelationIds = [];
  const awaitedHookCorrelationIds = [];
  const hookDeltaCursor = hooksNeedingCreation.length === 1 && typeof eventLog?.cursor === "string" ? eventLog.cursor : void 0;
  const processHookGroup = async (items) => {
    const lastCreationIndex = terminalDrain ? items.reduce((last, item, index) => item.hasCreatedEvent ? last : index, -1) : -1;
    for (const [index, queueItem] of items.entries()) {
      let creationConflicted = false;
      if (!queueItem.hasCreatedEvent) {
        const hookMetadata = typeof queueItem.metadata === "undefined" ? void 0 : await dehydrateInput(queueItem.metadata, {
          source: "hook_metadata",
          correlationId: queueItem.correlationId
        });
        const hookEvent = {
          eventType: "hook_created",
          specVersion: eventSpecVersion,
          correlationId: queueItem.correlationId,
          eventData: {
            token: queueItem.token,
            tokenRetentionUntil: queueItem.tokenRetentionUntil,
            metadata: hookMetadata,
            isWebhook: queueItem.isWebhook ?? false,
            ...queueItem.isSystem && { isSystem: true },
            ...queueItem.force && { force: true }
          }
        };
        const result2 = await createHookEvent({
          runId,
          hookEvent,
          queueItem,
          requestId,
          sinceCursor: hookDeltaCursor,
          createEvent: hookCreateEvent?.(queueItem) ?? createGuarded,
          world,
          forceClaimVictimWakes
        });
        if (result2.hasHookConflict) {
          hookConflictCorrelationIds.push(queueItem.correlationId);
        }
        if (result2.hasAwaitedHookCreation) {
          awaitedHookCorrelationIds.push(queueItem.correlationId);
        }
        creationConflicted = result2.hasHookConflict;
      }
      if (queueItem.disposed && !creationConflicted && (!terminalDrain || index < lastCreationIndex || queueItem.tokenRetentionUntil !== void 0)) {
        await disposeHook(queueItem);
      }
    }
  };
  const abortHook = async (queueItem) => {
    try {
      const abortPayload = await dehydrateInput({
        aborted: true,
        reason: queueItem.abortReason
      }, {
        source: "hook_abort",
        correlationId: queueItem.correlationId
      });
      await createGuarded({
        eventType: "hook_received",
        specVersion: eventSpecVersion,
        correlationId: queueItem.correlationId,
        eventData: {
          token: queueItem.token,
          payload: abortPayload
        }
      });
      try {
        const streamName = getAbortStreamIdFromToken(queueItem.token);
        await world.streams.write(runId, streamName, frameAbortStreamPayload(abortPayload));
        await world.streams.close(runId, streamName);
      } catch {
        runtimeLogger.debug("Failed to write abort stream packet, hook event will provide fallback", {
          workflowRunId: runId,
          correlationId: queueItem.correlationId
        });
      }
    } catch (err) {
      if (EntityConflictError.is(err) || RunExpiredError.is(err)) {
        runtimeLogger.info("Workflow run already completed, skipping abort", {
          workflowRunId: runId,
          correlationId: queueItem.correlationId,
          message: err.message
        });
      } else {
        throw err;
      }
    }
  };
  const hookGroups = [...hookItemsByToken.values()];
  const hooksNeedingAbort = allHookItems.filter((item) => item.abortRequested && !item.disposed);
  let hookGroupsWindow;
  const hookOp = hookGroups.length > 0 || hooksNeedingAbort.length > 0 ? (async () => {
    await beforeWrites?.();
    if (hookGroups.length > 0) {
      const window = {
        startMs: Date.now()
      };
      hookGroupsWindow = window;
      await settlePhase(hookGroups.map(processHookGroup));
      window.endMs = Date.now();
    }
    if (hooksNeedingAbort.length > 0) {
      await settlePhase(hooksNeedingAbort.map(abortHook));
    }
  })() : void 0;
  return {
    encryptionKey,
    compression,
    dehydrateInput,
    blockers,
    hookConflictCorrelationIds,
    awaitedHookCorrelationIds,
    hookOp,
    hookGroupsWindow: () => hookGroupsWindow
  };
}

export {
  compileWorkflowBundle,
  compileDynamicWorkflowBundle,
  replayWorkflow,
  resumeWorkflow,
  handOffToRunOrchestrator,
  getRetentionDecision,
  serializationBlockerLogMetadata,
  clampMaxEvents,
  hasRecordedTerminalRunEvent,
  getMaxInlineDurationMs,
  getWorkflowSetupErrorCode,
  recordFatalRunError,
  resolveWorkflowCodeForRun,
  guardDeploymentAffinity,
  admitsTurboStart,
  ackRefusedStartHookCandidate,
  recordAcceptedStartHookCandidate,
  isWorldValidationFailure,
  settlePhase,
  startSuspensionHookWrites
};
