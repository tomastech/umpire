import {createRequire as umpireBundleRequire} from "node:module"; var require=umpireBundleRequire(import.meta.url);
import {
  MAX_BATCH_FANOUT_EVENTS,
  SPEC8_EVENT_SPEC_VERSION,
  executeStep,
  getInlineOwnershipLeaseSeconds,
  getMaxInlineSteps,
  getPreconditionMaxInProcessRestarts,
  getPreconditionMaxReinvocations,
  getPreconditionReinvokeDelaySeconds,
  runStepSingleFlight
} from "./chunk-OMR7L65H.mjs";
import {
  ackRefusedStartHookCandidate,
  admitsTurboStart,
  clampMaxEvents,
  compileDynamicWorkflowBundle,
  compileWorkflowBundle,
  getMaxInlineDurationMs,
  getRetentionDecision,
  getWorkflowSetupErrorCode,
  guardDeploymentAffinity,
  handOffToRunOrchestrator,
  hasRecordedTerminalRunEvent,
  isWorldValidationFailure,
  recordAcceptedStartHookCandidate,
  recordFatalRunError,
  replayWorkflow,
  resolveWorkflowCodeForRun,
  resumeWorkflow,
  serializationBlockerLogMetadata,
  settlePhase,
  startSuspensionHookWrites
} from "./chunk-CGH2LJIG.mjs";
import {
  ReplayRecoveryReporter
} from "./chunk-7EFJR7ZM.mjs";
import {
  observeOutOfBandWriters
} from "./chunk-2VZP7QNU.mjs";
import {
  ReplayBudget,
  afterRunCompleted,
  afterRunFailed,
  computeStepLatencyTracking,
  describeError,
  formatErrorCauseChain,
  getComputeInstanceId,
  getErrorName,
  getErrorStack,
  getWaitContinuationDispatch,
  handleReplayBudgetExhausted,
  maybeWarnApproachingEventLimit,
  normalizeUnknownError,
  readDynamicWorkflowMetadata,
  remapErrorStack,
  resumeTimingForMessage,
  resumeTrackingFromMessage,
  runIdCreatedAt,
  setErrorStack,
  unserializableStepInputPlaceholder,
  useQuickJSVm
} from "./chunk-TN4UKPR2.mjs";
import {
  DEFAULT_STEP_MAX_RETRIES,
  REPLAY_RESOLVE_DATA,
  absorbSkippedSlotReport,
  appendEventLog,
  findEventSlotGap,
  getMaxQueueDeliveries,
  getOpenWaitClockSkewMs,
  getQueueOverhead,
  getReplayDivergenceMaxRetries,
  getWorkflowQueueName,
  getWorld,
  handleHealthCheckMessage,
  insertEventByEventId,
  isDynamicWorkflowsEnabled,
  isTurboEnabled,
  loadWorkflowRunEvents,
  maxEventSlot,
  memoizeEncryptionKey,
  mergeReportedEvents,
  parseHealthCheckPayload,
  preconditionEventDelta,
  queueMessage,
  queueMessages,
  republishOwedForceClaimVictimWakes,
  resolveRunEncryptionKey,
  resolveRunSpec,
  rootRunIdFrom,
  runDispatchContext,
  settleEventSlotGap,
  slotSnapshotParams,
  stepDispatchIdempotencyKey,
  withHealthCheck,
  withRunInputs
} from "./chunk-DGZJEK4O.mjs";
import {
  ErrorType,
  FaasInstance,
  HookResilientResumeMaterialized,
  HookResumeSetupSource,
  HttpRequestMethod,
  HttpResponseStatusCode,
  HttpRoute,
  MessagingDestinationName,
  MessagingMessageId,
  MessagingOperationType,
  MessagingSystem,
  ReplayPayloadCache,
  StepDispatchPrologue,
  WorkflowBackstopWakesArmed,
  WorkflowDeliveryAttempt,
  WorkflowDeliveryCount,
  WorkflowDispatchRepublishSkipped,
  WorkflowDynamic,
  WorkflowDynamicSourceHash,
  WorkflowErrorCode,
  WorkflowErrorMessage,
  WorkflowErrorName,
  WorkflowEventsCount,
  WorkflowHooksCreated,
  WorkflowInlineDiscardedOutcomes,
  WorkflowInlineEarlyAdvances,
  WorkflowInlineRunningAtTerminal,
  WorkflowInlineSlotsHeldBack,
  WorkflowName,
  WorkflowOperation,
  WorkflowOwnedRecoverySteps,
  WorkflowReplayLoadSource,
  WorkflowRouteEntrypointAgeMs,
  WorkflowRouteHandlerCached,
  WorkflowRouteInvocationCount,
  WorkflowRouteModuleBodyInitMs,
  WorkflowRouteType,
  WorkflowRunId,
  WorkflowRunSpecVersion,
  WorkflowRunStatus,
  WorkflowStartedAt,
  WorkflowStepsCreated,
  WorkflowStepsFailedSerialization,
  WorkflowSuspension,
  WorkflowTraceMode,
  WorkflowTracePropagated,
  WorkflowTurbo,
  WorkflowWaitsCreated,
  bindActiveTraceContext,
  buildInvocationSpanLinks,
  buildWorkflowSuspensionMessage,
  classifyRunError,
  dehydrateRunError,
  dehydrateStepArguments,
  dehydrateStepError,
  getNextTraceCarrier,
  getSpanKind,
  getStepFunction,
  getWorkflowTraceMode,
  isRetryableWorldError,
  isUsableTraceCarrier,
  isWorldContractError,
  recordQueueDeliveryRefused,
  resolveRunStartHook,
  runtimeLogger,
  trace,
  withTraceContext,
  withWorkflowBaggage
} from "./chunk-FEWKVFKU.mjs";
import {
  CorruptedEventLogError,
  EntityConflictError,
  FatalError,
  HookNotFoundError,
  MaxEventsExceededError,
  PreconditionFailedError,
  QUEUE_AUTH_HEADER,
  QUEUE_AUTH_REFUSED_CODE,
  QUEUE_AUTH_REFUSED_HEADER,
  RUN_ERROR_CODES,
  ReplayDivergenceError,
  RunExpiredError,
  SPEC_VERSION_SINGLE_ORCHESTRATOR,
  SPEC_VERSION_SUPPORTS_COMPRESSION,
  SPEC_VERSION_SUPPORTS_SLOT_IDENTITY,
  SerializationError,
  WORKFLOW_FLOW_ROUTE,
  WorkflowInvokePayloadSchema,
  WorkflowRuntimeError,
  WorkflowWorldError,
  createLogLimiter,
  decodeTime,
  eventIdToSlot,
  getQueueTopicPrefix,
  globalSingleton,
  isLegacySpecVersion,
  isSealedNoopEvent,
  isTerminalRunEventType,
  isTerminalWorkflowRunStatus,
  once,
  parseWorkflowName,
  resolveQueueNamespace,
  resolveWorkflowTargetWorld,
  setWorkflowBasePath,
  verifyQueueAuthKey,
  withResolvers,
  workflowDisplayName
} from "./chunk-QBANBNIP.mjs";

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/runtime/queue-auth.js
var QUEUE_AUTH_ENV = "WORKFLOW_QUEUE_AUTH";
function isLoopbackChecked(world) {
  return world.queueAuthMode === "loopback";
}
function isQueueAuthOffRequested() {
  return process.env[QUEUE_AUTH_ENV]?.trim().toLowerCase() === "off";
}
function isQueueAuthEnforced(world) {
  if (!isLoopbackChecked(world))
    return false;
  return !isQueueAuthOffRequested() || isDynamicWorkflowsEnabled();
}
var settingLogs = () => globalSingleton("@workflow/core//queueAuthSettingLogs", 1, () => ({
  off: createLogLimiter(),
  refusedOff: createLogLimiter(),
  unrecognized: createLogLimiter()
}));
var refusalLog = () => globalSingleton("@workflow/core//queueAuthRefusalLog", 1, () => ({
  limit: createLogLimiter()
}));
var undeclaredModeWarning = () => globalSingleton("@workflow/core//undeclaredQueueAuthModeWarning", 1, () => ({
  limit: createLogLimiter()
}));
function warnUndeclaredQueueAuthMode() {
  undeclaredModeWarning().limit((routesSinceLastLog) => {
    runtimeLogger.warn("This World declares no queueAuthMode, so the runtime does not authenticate deliveries to the flow route (POST /.well-known/workflow/v1/flow): a request from outside the app can start runs, fail a running one, or re-trigger its steps. Protect that route at the network edge. Declaring a queueAuthMode becomes required in Workflow SDK v6.", { routesSinceLastLog });
  });
}
function logQueueAuthSetting(world) {
  if (world.queueAuthMode === void 0) {
    warnUndeclaredQueueAuthMode();
    return;
  }
  if (!isLoopbackChecked(world))
    return;
  const raw = process.env[QUEUE_AUTH_ENV];
  const log = settingLogs();
  if (isQueueAuthOffRequested()) {
    if (isDynamicWorkflowsEnabled()) {
      log.refusedOff((routesSinceLastLog) => runtimeLogger.error(`${QUEUE_AUTH_ENV}=off is refused because dynamic workflows are enabled (WORKFLOW_EXPERIMENTAL_DYNAMIC_WORKFLOWS). Queue deliveries are still authenticated: a delivery that does not carry the app\u2019s queue key is refused with a 401.`, { routesSinceLastLog }));
      return;
    }
    log.off((routesSinceLastLog) => runtimeLogger.warn(`QUEUE DELIVERY AUTHENTICATION IS OFF (${QUEUE_AUTH_ENV}=off). The workflow queue routes accept unauthenticated requests: anyone who can reach this server can start runs, fail a running one, or re-trigger its steps. Only use this for local development or on a trusted network.`, { routesSinceLastLog }));
    return;
  }
  if (raw !== void 0 && raw.trim() !== "" && raw.trim().toLowerCase() !== "on") {
    log.unrecognized((routesSinceLastLog) => runtimeLogger.warn(`Unrecognized ${QUEUE_AUTH_ENV} value "${raw}"; expected "on" or "off". Queue deliveries stay authenticated.`, { routesSinceLastLog }));
  }
}
async function authorizeQueueDelivery(world, req) {
  if (!isQueueAuthEnforced(world))
    return void 0;
  const presented = req.headers.get(QUEUE_AUTH_HEADER);
  if (await verifyQueueAuthKey(presented))
    return void 0;
  return {
    reason: presented ? "wrong-key" : "no-key",
    response: Response.json({ error: "Unauthorized queue delivery", code: QUEUE_AUTH_REFUSED_CODE }, { status: 401, headers: { [QUEUE_AUTH_REFUSED_HEADER]: "1" } })
  };
}
function createQueueAuthRefusalLogger() {
  return () => refusalLog().limit((refusedSinceLastLog) => {
    runtimeLogger.warn(`Refused a queue delivery with a 401: it did not carry the app\u2019s current queue key. No run was touched. Right after the app, the CLI or a script starts, this is expected: it wrote a new key, and the sender reloads it and retries on its own. If refusals persist, the sender cannot get the app\u2019s key (another data directory, user or release); only then, and on a trusted network only, set ${QUEUE_AUTH_ENV}=off on this app.`, { refusedSinceLastLog });
  });
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/runtime/spec8/delivery.js
import assert from "node:assert/strict";
import { types } from "node:util";

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/runtime/spec8/count-step-started-events.js
var ownerOf = (e) => "eventData" in e && e.eventData && "ownerMessageId" in e.eventData && typeof e.eventData.ownerMessageId === "string" ? e.eventData.ownerMessageId : void 0;
function countStepStartedEvents(events, stepId, scope) {
  if (!events) {
    return 0;
  }
  let bare = 0;
  const byOwner = /* @__PURE__ */ new Map();
  for (const e of events) {
    if (e.eventType !== "step_started" || e.correlationId !== stepId) {
      continue;
    }
    const owner = ownerOf(e);
    if (owner === void 0) {
      bare++;
    } else {
      byOwner.set(owner, (byOwner.get(owner) ?? 0) + 1);
    }
  }
  if (scope === void 0) {
    let total = bare;
    for (const count of byOwner.values()) {
      total += count;
    }
    return total;
  }
  if (scope.type === "ownedBy") {
    return byOwner.get(scope.messageId) ?? 0;
  }
  let maxOwner = 0;
  for (const count of byOwner.values()) {
    if (count > maxOwner) {
      maxOwner = count;
    }
  }
  return bare + maxOwner;
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/runtime/spec8/inline-steps-in-flight.js
var InlineStepsInFlight = class {
  #entries = /* @__PURE__ */ new Map();
  #ids = /* @__PURE__ */ new Set();
  /**
   * Correlation ids of every tracked step, settled or not, until a settlement
   * round takes it. A replay pass must leave these steps alone: one whose
   * execution settled after the pass loaded its log still reads as pending
   * there, owned by this delivery.
   */
  get ids() {
    return this.#ids;
  }
  get size() {
    return this.#entries.size;
  }
  /** Tracked steps whose execution has not settled yet. */
  get running() {
    let running = 0;
    for (const entry of this.#entries.values()) {
      if (!entry.outcome)
        running++;
    }
    return running;
  }
  track(step, execution, startSettled) {
    const entry = {
      step,
      done: execution.then((value) => {
        entry.outcome = { status: "fulfilled", value };
      }, (reason) => {
        entry.outcome = { status: "rejected", reason };
      }),
      startSettled: Promise.race([startSettled, execution]).then(() => {
      }, () => {
      })
    };
    this.#entries.set(step.correlationId, entry);
    this.#ids.add(step.correlationId);
  }
  /**
   * Wait until at least one tracked step settled. Return early when every
   * settled step passes `isClean` and some step is still running; otherwise
   * wait for every tracked step.
   *
   * Before returning early, waits for every running step's claim to settle,
   * so a step this delivery is executing is durably started before the next
   * pass can create a hook or wait and let a concurrent delivery replay.
   */
  async settle(isClean) {
    if (this.#entries.size === 0)
      return { early: false, settled: [] };
    await Promise.race([...this.#entries.values()].map((e) => e.done));
    if (this.#canAdvanceEarly(isClean)) {
      await Promise.all([...this.#entries.values()].map((e) => e.startSettled));
      if (this.#canAdvanceEarly(isClean)) {
        return { early: true, settled: this.#take((e) => !!e.outcome) };
      }
    }
    return { early: false, settled: await this.settleAll() };
  }
  /** Wait for every tracked step and remove them all from tracking. */
  async settleAll() {
    await Promise.all([...this.#entries.values()].map((e) => e.done));
    return this.#take(() => true);
  }
  #canAdvanceEarly(isClean) {
    let settled = 0;
    for (const entry of this.#entries.values()) {
      if (!entry.outcome)
        continue;
      if (!isClean(entry.outcome))
        return false;
      settled++;
    }
    return settled > 0 && settled < this.#entries.size;
  }
  #take(predicate) {
    const taken = [];
    for (const [id, entry] of this.#entries) {
      if (!predicate(entry) || !entry.outcome)
        continue;
      taken.push({ step: entry.step, outcome: entry.outcome });
      this.#entries.delete(id);
      this.#ids.delete(id);
    }
    return taken;
  }
};

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/runtime/spec8/open-hook-wait-state.js
function openHookAndWaitState(events) {
  const hooks = /* @__PURE__ */ new Set();
  const waits = /* @__PURE__ */ new Map();
  for (const event of events) {
    switch (event.eventType) {
      case "hook_created":
        hooks.add(event.correlationId);
        break;
      case "hook_disposed":
        hooks.delete(event.correlationId);
        break;
      case "wait_created":
        waits.set(event.correlationId, resumeAtMs(event.eventData?.resumeAt));
        break;
      case "wait_completed":
        waits.delete(event.correlationId);
        break;
    }
  }
  let earliestOpenWaitResumeAtMs;
  for (const at of waits.values()) {
    if (earliestOpenWaitResumeAtMs === void 0 || at < earliestOpenWaitResumeAtMs) {
      earliestOpenWaitResumeAtMs = at;
    }
  }
  return {
    openHook: hooks.size > 0,
    openWait: waits.size > 0,
    earliestOpenWaitResumeAtMs
  };
}
function resumeAtMs(resumeAt) {
  let ms;
  if (resumeAt instanceof Date) {
    ms = resumeAt.getTime();
  } else if (typeof resumeAt === "number") {
    ms = resumeAt;
  } else if (typeof resumeAt === "string") {
    ms = new Date(resumeAt).getTime();
  } else {
    return -Infinity;
  }
  return Number.isFinite(ms) ? ms : -Infinity;
}
function hasOpenWaitDueBy(state, deadlineMs) {
  return state.earliestOpenWaitResumeAtMs !== void 0 && state.earliestOpenWaitResumeAtMs <= deadlineMs;
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/runtime/spec8/step-ownership.js
function isStepOwnershipActive(step) {
  return step.hasCreatedEvent === true && step.ownerMessageId !== void 0 && step.sawRetrying !== true;
}
function stepLeaseRemainingSeconds(step, nowMs) {
  if (step.lastStartedAt === void 0)
    return 0;
  const leaseSeconds = getInlineOwnershipLeaseSeconds();
  const remainingMs = step.lastStartedAt + leaseSeconds * 1e3 - nowMs;
  return Math.min(leaseSeconds, Math.max(0, Math.ceil(remainingMs / 1e3)));
}
function backstopIdempotencyKey(step) {
  return `${step.correlationId}:backstop:${step.lastStartedAt}`;
}
function hasPendingStepOwnedByMessage(events, pendingCorrelationIds, messageId) {
  const latestOwner = /* @__PURE__ */ new Map();
  const sawRetrying = /* @__PURE__ */ new Set();
  for (const e of events) {
    if (e.correlationId === void 0)
      continue;
    if (e.eventType === "step_started") {
      const owner = "eventData" in e && e.eventData && "ownerMessageId" in e.eventData && typeof e.eventData.ownerMessageId === "string" ? e.eventData.ownerMessageId : void 0;
      latestOwner.set(e.correlationId, owner);
    } else if (e.eventType === "step_retrying") {
      sawRetrying.add(e.correlationId);
    }
  }
  for (const id of pendingCorrelationIds) {
    if (id !== void 0 && !sawRetrying.has(id) && latestOwner.get(id) === messageId) {
      return true;
    }
  }
  return false;
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/runtime/spec8/suspension-handler.js
async function handleSuspension({ suspension, world, run, span, requestId, eventLog, terminalDrain, runReadyBarrier, replayRecoveryReporter, stepDispatch, ownerMessageId, allowDeferredBatchWork, forceClaimVictimWakes, inFlightStepCorrelationIds }) {
  const runId = run.runId;
  const owedVictimWakes = republishOwedForceClaimVictimWakes(world, runId, eventLog?.events, { alreadyWoken: forceClaimVictimWakes });
  const ensureRunReady = async () => {
    if (runReadyBarrier) {
      try {
        await runReadyBarrier;
      } catch {
      }
    }
  };
  const reporter = replayRecoveryReporter ?? ReplayRecoveryReporter.inert();
  const createEvent = (data, params) => reporter.withEventCreate(params, (p) => world.events.create(runId, data, p));
  let reportedEvents = 0;
  let eventWrites = 0;
  let deltaAbsorbed = false;
  const createGuarded = async (data, params) => {
    eventWrites++;
    if (!eventLog) {
      return createEvent(data, params);
    }
    const log = eventLog;
    const result = await createEvent(data, {
      ...params,
      ...slotSnapshotParams(log.events)
    });
    if (typeof params?.sinceCursor === "string") {
      if (log.cursor === params.sinceCursor && result.events !== void 0 && result.hasMore !== true) {
        mergeReportedEvents(log.events, result.events);
        log.cursor = result.cursor ?? log.cursor;
        deltaAbsorbed = true;
      }
      return result;
    }
    const report = absorbSkippedSlotReport(log.events, result);
    reportedEvents += report.added;
    if (report.truncated) {
      runtimeLogger.debug("Dropped a truncated skipped-slot report", {
        workflowRunId: runId,
        eventType: data.eventType,
        eventId: result.event?.eventId,
        offered: report.offered
      });
    } else if (report.added > 0) {
      runtimeLogger.debug("Suspension write skipped occupied slots", {
        workflowRunId: runId,
        eventType: data.eventType,
        eventId: result.event?.eventId,
        reported: report.added
      });
    }
    return result;
  };
  const stepItems = suspension.items.filter((item) => item.type === "step" && !inFlightStepCorrelationIds?.has(item.correlationId));
  const allHookItems = suspension.items.filter((item) => item.type === "hook" && !(terminalDrain && item.isSystem && !item.hasCreatedEvent && !item.abortRequested));
  const waitItems = suspension.items.filter((item) => item.type === "wait");
  const attributeItems = suspension.items.filter((item) => item.type === "attribute");
  const hooksNeedingCreation = allHookItems.filter((item) => !item.hasCreatedEvent);
  const hookItemsPerToken = /* @__PURE__ */ new Map();
  for (const item of allHookItems) {
    if (item.hasCreatedEvent && !item.disposed)
      continue;
    hookItemsPerToken.set(item.token, (hookItemsPerToken.get(item.token) ?? 0) + 1);
  }
  const hasOtherSuspensionWrites = stepItems.some((item) => !item.hasCreatedEvent) || waitItems.some((item) => !item.hasCreatedEvent) || attributeItems.length > 0 || allHookItems.some((item) => item.disposed || item.abortRequested);
  const concurrentHookIneligibility = !eventLog ? "no_event_log" : (run.specVersion ?? 0) < SPEC_VERSION_SUPPORTS_SLOT_IDENTITY ? "unsupported_spec" : hasOtherSuspensionWrites ? "other_suspension_writes" : hooksNeedingCreation.some((item) => item.force || hookItemsPerToken.get(item.token) !== 1) ? "dependent_hooks" : void 0;
  const concurrentHooks = concurrentHookIneligibility ? [] : hooksNeedingCreation;
  const hookFrontier = concurrentHooks.length > 1 && eventLog ? maxEventSlot(eventLog.events) : void 0;
  const concurrentHookIds = new Set(hookFrontier === void 0 ? [] : concurrentHooks.map((item) => item.correlationId));
  const hookResults = /* @__PURE__ */ new Map();
  const createConcurrentHook = async (data, params) => {
    eventWrites++;
    const result = await createEvent(data, { ...params, resolveData: "all" });
    if (data.correlationId)
      hookResults.set(data.correlationId, result);
    return result;
  };
  const hookWrites = await startSuspensionHookWrites({
    suspension,
    world,
    run,
    runId,
    requestId,
    allHookItems,
    hooksNeedingCreation,
    eventLog,
    forceClaimVictimWakes,
    createGuarded,
    hookCreateEvent: (queueItem) => concurrentHookIds.has(queueItem.correlationId) ? createConcurrentHook : void 0,
    eventSpecVersion: SPEC8_EVENT_SPEC_VERSION,
    beforeWrites: ensureRunReady,
    terminalDrain
  });
  const { encryptionKey, compression, dehydrateInput, blockers, hookConflictCorrelationIds, awaitedHookCorrelationIds, hookOp } = hookWrites;
  let hookCreationMs = 0;
  const stepsNeedingCreation = new Set(stepItems.filter((queueItem) => !queueItem.hasCreatedEvent).map((queueItem) => queueItem.correlationId));
  const createdStepCorrelationIds = /* @__PURE__ */ new Set();
  const failedStepCorrelationIds = /* @__PURE__ */ new Set();
  const finalizeUnserializableStep = async (queueItem, error) => {
    runtimeLogger.warn("Step arguments failed to serialize; failing the step so the workflow can observe the error", {
      workflowRunId: runId,
      correlationId: queueItem.correlationId,
      stepName: queueItem.stepName,
      error: error.message
    });
    await ensureRunReady();
    const placeholderInput = await dehydrateStepArguments(unserializableStepInputPlaceholder(), runId, encryptionKey, suspension.globalThis, false, compression);
    try {
      await createGuarded({
        eventType: "step_created",
        specVersion: SPEC8_EVENT_SPEC_VERSION,
        correlationId: queueItem.correlationId,
        eventData: {
          stepName: queueItem.stepName,
          workflowName: run.workflowName,
          input: placeholderInput
        }
      }, { requestId });
    } catch (createErr) {
      if (EntityConflictError.is(createErr)) {
        runtimeLogger.info("Step already exists, continuing", {
          workflowRunId: runId,
          correlationId: queueItem.correlationId,
          message: createErr.message
        });
      } else if (RunExpiredError.is(createErr)) {
        return;
      } else {
        throw createErr;
      }
    }
    try {
      await createGuarded({
        eventType: "step_failed",
        specVersion: SPEC8_EVENT_SPEC_VERSION,
        correlationId: queueItem.correlationId,
        eventData: {
          stepName: queueItem.stepName,
          // The error itself is a plain WorkflowError (name, message with
          // framed hint, cause chain), serializable even though the step
          // input was not. Error detection is realm-independent
          // (types.isNativeError), so the host-created error serializes
          // the same under either global; the VM global is passed for
          // consistency with every other dehydration in this file and so
          // any VM-realm values guest code threw into the cause chain
          // (getters/proxies executed during the failed dehydration) are
          // detected by the realm-sensitive reducers.
          error: await dehydrateStepError(error, runId, encryptionKey, [], suspension.globalThis, compression)
        }
      }, { requestId });
    } catch (failErr) {
      if (EntityConflictError.is(failErr) || RunExpiredError.is(failErr)) {
        runtimeLogger.info("Tried failing step, but step or run has already finished.", {
          workflowRunId: runId,
          correlationId: queueItem.correlationId,
          message: failErr.message
        });
      } else {
        throw failErr;
      }
    }
    failedStepCorrelationIds.add(queueItem.correlationId);
    lazyInlineCorrelationIds.delete(queueItem.correlationId);
  };
  const hasHookConflictAwaiter = hooksNeedingCreation.some((item) => item.hasConflictAwaiter === true);
  const inlineCandidates = stepItems.filter((item) => stepsNeedingCreation.has(item.correlationId));
  const inlineSlots = Math.max(0, getMaxInlineSteps() - (inFlightStepCorrelationIds?.size ?? 0));
  const lazyInlineCorrelationIds = new Set(inlineCandidates.slice(0, inlineSlots).map((item) => item.correlationId));
  const inlineSlotsHeldBack = Math.min(inlineCandidates.length, getMaxInlineSteps()) - lazyInlineCorrelationIds.size;
  const lazyInlineByCorrelationId = /* @__PURE__ */ new Map();
  const ops = [];
  if (hookOp)
    ops.push(hookOp);
  const queuedStepCorrelationIds = /* @__PURE__ */ new Set();
  const batchFanoutEligible = typeof world.events.createBatch === "function" && (run.specVersion ?? 0) >= SPEC_VERSION_SUPPORTS_SLOT_IDENTITY && attributeItems.length === 0;
  const batchQueue = [];
  const batchPreps = [];
  const inlinePairFoldEligible = batchFanoutEligible && ownerMessageId !== void 0 && !hasHookConflictAwaiter && (lazyInlineCorrelationIds.size >= 2 || lazyInlineCorrelationIds.size === 1 && hooksNeedingCreation.length > 0);
  const inlineClaims = /* @__PURE__ */ new Map();
  let stepDispatchTraceCarrier;
  const getStepDispatchTraceCarrier = () => {
    stepDispatchTraceCarrier ??= stepDispatch?.getTraceCarrier() ?? Promise.resolve({});
    return stepDispatchTraceCarrier;
  };
  let batchOrderCounter = 0;
  for (const queueItem of stepItems) {
    if (stepsNeedingCreation.has(queueItem.correlationId)) {
      const pairFolded = inlinePairFoldEligible && lazyInlineCorrelationIds.has(queueItem.correlationId);
      const stepOrder = batchOrderCounter;
      batchOrderCounter += pairFolded ? 2 : 1;
      const stepOp = (async () => {
        let dehydratedInput;
        try {
          dehydratedInput = await dehydrateInput({
            args: queueItem.args,
            closureVars: queueItem.closureVars,
            thisVal: queueItem.thisVal
          }, {
            source: "step_input",
            correlationId: queueItem.correlationId
          });
        } catch (err) {
          if (!SerializationError.is(err)) {
            throw err;
          }
          if (!stepDispatch) {
            throw err;
          }
          await finalizeUnserializableStep(queueItem, err);
          return;
        }
        if (lazyInlineCorrelationIds.has(queueItem.correlationId)) {
          lazyInlineByCorrelationId.set(queueItem.correlationId, {
            correlationId: queueItem.correlationId,
            stepName: queueItem.stepName,
            dehydratedInput
          });
          if (pairFolded) {
            batchQueue.push({
              order: stepOrder,
              kind: "inline-created",
              correlationId: queueItem.correlationId,
              event: {
                eventType: "step_created",
                specVersion: SPEC8_EVENT_SPEC_VERSION,
                correlationId: queueItem.correlationId,
                eventData: {
                  stepName: queueItem.stepName,
                  workflowName: run.workflowName,
                  input: dehydratedInput
                }
              }
            });
            batchQueue.push({
              order: stepOrder + 1,
              kind: "inline-started",
              correlationId: queueItem.correlationId,
              event: {
                eventType: "step_started",
                specVersion: SPEC8_EVENT_SPEC_VERSION,
                correlationId: queueItem.correlationId,
                eventData: {
                  stepName: queueItem.stepName,
                  // Checked by inlinePairFoldEligible; spread keeps the
                  // narrow-through-closure problem away from the type.
                  ...ownerMessageId !== void 0 ? { ownerMessageId } : {}
                }
              }
            });
          }
          return;
        }
        const stepEvent = {
          eventType: "step_created",
          specVersion: SPEC8_EVENT_SPEC_VERSION,
          correlationId: queueItem.correlationId,
          eventData: {
            stepName: queueItem.stepName,
            workflowName: run.workflowName,
            input: dehydratedInput
          }
        };
        if (batchFanoutEligible) {
          batchQueue.push({
            order: stepOrder,
            kind: "step",
            correlationId: queueItem.correlationId,
            stepName: queueItem.stepName,
            event: stepEvent
          });
          return;
        }
        try {
          await ensureRunReady();
          await createGuarded(stepEvent, { requestId });
          createdStepCorrelationIds.add(queueItem.correlationId);
        } catch (err) {
          if (EntityConflictError.is(err)) {
            runtimeLogger.info("Step already exists, continuing", {
              workflowRunId: runId,
              correlationId: queueItem.correlationId,
              message: err.message
            });
          } else {
            throw err;
          }
        }
      })();
      ops.push(stepOp);
      if (batchFanoutEligible) {
        batchPreps.push(stepOp.catch(() => {
        }));
      }
    }
  }
  for (const queueItem of waitItems) {
    if (!queueItem.hasCreatedEvent) {
      const waitEvent = {
        eventType: "wait_created",
        specVersion: SPEC8_EVENT_SPEC_VERSION,
        correlationId: queueItem.correlationId,
        eventData: {
          resumeAt: queueItem.resumeAt
        }
      };
      if (batchFanoutEligible) {
        batchQueue.push({
          order: batchOrderCounter++,
          kind: "wait",
          correlationId: queueItem.correlationId,
          event: waitEvent
        });
        continue;
      }
      ops.push((async () => {
        try {
          await ensureRunReady();
          await createGuarded(waitEvent, { requestId });
        } catch (err) {
          if (EntityConflictError.is(err)) {
            runtimeLogger.info("Wait already exists, continuing", {
              workflowRunId: runId,
              correlationId: queueItem.correlationId,
              message: err.message
            });
          } else {
            throw err;
          }
        }
      })());
    }
  }
  let deferredBatchWork;
  if (batchFanoutEligible) {
    ops.push((async () => {
      await Promise.all(batchPreps);
      if (batchQueue.length === 0) {
        return;
      }
      const entries = [...batchQueue].sort((a, b) => a.order - b.order);
      await ensureRunReady();
      const commitSingle = async (entry) => {
        try {
          await createGuarded(entry.event, { requestId });
          if (entry.kind === "step") {
            createdStepCorrelationIds.add(entry.correlationId);
          }
        } catch (err) {
          if (EntityConflictError.is(err)) {
            runtimeLogger.info(entry.kind === "step" ? "Step already exists, continuing" : "Wait already exists, continuing", {
              workflowRunId: runId,
              correlationId: entry.correlationId,
              message: err.message
            });
          } else {
            throw err;
          }
        }
      };
      if (entries.length === 1) {
        await commitSingle(entries[0]);
        return;
      }
      const expectedFirstSlot = eventLog ? (maxEventSlot(eventLog.events) ?? 0) + 1 : void 0;
      const chunkEntries = (list) => {
        const out = [];
        let current = [];
        for (let index = 0; index < list.length; index++) {
          const entry = list[index];
          const next = list[index + 1];
          const pairLead = entry.kind === "inline-created" && next?.kind === "inline-started" && next.correlationId === entry.correlationId;
          const take = pairLead ? 2 : 1;
          if (current.length > 0 && current.length + take > MAX_BATCH_FANOUT_EVENTS) {
            out.push(current);
            current = [];
          }
          current.push(entry);
          if (pairLead) {
            current.push(next);
            index++;
          }
        }
        if (current.length > 0)
          out.push(current);
        return out;
      };
      const isPairRow = (entry) => entry.kind === "inline-created" || entry.kind === "inline-started";
      const pairChunks = chunkEntries(entries.filter((entry) => isPairRow(entry)));
      const plainEntries = entries.filter((entry) => !isPairRow(entry));
      const plainChunks = plainEntries.length === 1 ? [plainEntries] : chunkEntries(plainEntries);
      const singleChunk = plainEntries.length === 1 ? plainChunks[0] : void 0;
      const chunks = [...pairChunks, ...plainChunks];
      const publishEagerSteps = stepDispatch !== void 0;
      if (publishEagerSteps) {
        for (const entry of entries) {
          if (entry.kind === "step") {
            queuedStepCorrelationIds.add(entry.correlationId);
          }
        }
      }
      let committedCount = 0;
      let maxCommittedSlot;
      const commitChunk = async (chunk) => {
        const batchPostSentAtMs = Date.now();
        eventWrites++;
        const { results } = await world.events.createBatch(
          runId,
          chunk.map((entry) => ({
            event: entry.event,
            // The started row is the step's executing claim, so it carries
            // the compute-instance attribution the single claim sends via
            // CreateEventParams.
            ...entry.kind === "inline-started" ? { computeInstanceId: getComputeInstanceId() } : {}
          })),
          // Per-write request attribution, same as the single path's
          // createGuarded(…, { requestId }).
          { requestId }
        );
        const claimCompletedAtMs = Date.now();
        for (const [index, item] of results.entries()) {
          const entry = chunk[index];
          if (item.error === void 0) {
            if (entry.kind === "step") {
              createdStepCorrelationIds.add(entry.correlationId);
            } else if (entry.kind === "inline-started") {
              const dehydrated = lazyInlineByCorrelationId.get(entry.correlationId);
              if (dehydrated === void 0) {
                throw new WorkflowWorldError(`no dehydrated input for pre-claimed step ${entry.correlationId}`, { status: 500 });
              }
              const now2 = /* @__PURE__ */ new Date();
              const startedStep = item.step?.startedAt ? { ...item.step, startedAt: item.step.startedAt } : {
                runId,
                stepId: entry.correlationId,
                stepName: dehydrated.stepName,
                status: "running",
                attempt: 1,
                createdAt: now2,
                updatedAt: now2,
                startedAt: now2
              };
              inlineClaims.set(entry.correlationId, {
                owned: true,
                step: {
                  ...startedStep,
                  input: dehydrated.dehydratedInput
                },
                batchPostSentAtMs,
                claimCompletedAtMs
              });
            }
            continue;
          }
          if (item.status === 409) {
            if (entry.kind === "inline-created" || entry.kind === "inline-started") {
              inlineClaims.set(entry.correlationId, { owned: false });
              runtimeLogger.info("Inline step pre-claim lost, continuing", {
                workflowRunId: runId,
                correlationId: entry.correlationId,
                message: item.message
              });
              continue;
            }
            runtimeLogger.info(entry.kind === "step" ? "Step already exists, continuing" : "Wait already exists, continuing", {
              workflowRunId: runId,
              correlationId: entry.correlationId,
              message: item.message
            });
            continue;
          }
          throw new WorkflowWorldError(`batched ${entry.event.eventType} for ${entry.correlationId} failed: ${item.error}: ${item.message}`, { status: item.status });
        }
        const chunkMaxSlot = maxEventSlot(results.flatMap((item) => item.error === void 0 && item.event ? [item.event] : []));
        committedCount += results.filter((item) => item.error === void 0).length;
        if (chunkMaxSlot !== void 0 && (maxCommittedSlot === void 0 || chunkMaxSlot > maxCommittedSlot)) {
          maxCommittedSlot = chunkMaxSlot;
        }
      };
      const publishChunkSteps = async (chunk) => {
        if (!publishEagerSteps)
          return;
        const stepEntries = chunk.filter((entry) => entry.kind === "step");
        if (stepEntries.length === 0)
          return;
        const traceCarrier = await getStepDispatchTraceCarrier();
        await queueMessages(
          world,
          // biome-ignore lint/style/noNonNullAssertion: publishEagerSteps implies presence
          stepDispatch.queueName,
          stepEntries.map((entry) => ({
            message: {
              runId,
              stepId: entry.correlationId,
              // biome-ignore lint/style/noNonNullAssertion: set on every 'step' entry at enqueue
              stepName: entry.stepName,
              traceCarrier,
              requestedAt: /* @__PURE__ */ new Date(),
              runContext: runDispatchContext(run)
            },
            opts: {
              idempotencyKey: stepDispatchIdempotencyKey(
                entry.correlationId,
                // biome-ignore lint/style/noNonNullAssertion: set on every 'step' entry at enqueue
                entry.stepName
              )
            }
          }))
        );
      };
      const commits = chunks.map((chunk) => chunk === singleChunk ? commitSingle(chunk[0]) : commitChunk(chunk));
      const publishes = chunks.map(async (chunk, index) => {
        await commits[index];
        await publishChunkSteps(chunk);
      });
      const trailing = (async () => {
        const settled = await Promise.allSettled([...commits, ...publishes]);
        if (expectedFirstSlot !== void 0 && maxCommittedSlot !== void 0) {
          const interleaved = maxCommittedSlot - expectedFirstSlot + 1 - committedCount;
          if (interleaved > 0) {
            runtimeLogger.debug("Batched fan-out committed above snapshot", {
              workflowRunId: runId,
              expectedFirstSlot,
              maxCommittedSlot,
              committedCount,
              interleaved
            });
          }
        }
        const failure = settled.find((outcome) => outcome.status === "rejected");
        if (failure)
          throw failure.reason;
      })();
      const pairCommits = chunks.flatMap((chunk, index) => chunk.some((entry) => entry.kind === "inline-started") ? [commits[index]] : []);
      if (allowDeferredBatchWork) {
        trailing.catch(() => {
        });
        deferredBatchWork = trailing;
        if (pairCommits.length > 0) {
          try {
            await Promise.all(pairCommits);
          } catch (err) {
            await trailing.catch(() => {
            });
            throw err;
          }
        }
      } else {
        await trailing;
      }
    })());
  }
  for (const queueItem of attributeItems) {
    ops.push((async () => {
      try {
        await ensureRunReady();
        await createGuarded({
          eventType: "attr_set",
          specVersion: SPEC8_EVENT_SPEC_VERSION,
          correlationId: queueItem.correlationId,
          eventData: {
            changes: queueItem.changes,
            writer: { type: "workflow" },
            ...queueItem.allowReservedAttributes ? { allowReservedAttributes: true } : {}
          }
        }, { requestId });
      } catch (err) {
        if (EntityConflictError.is(err)) {
          runtimeLogger.info("Workflow attribute event already exists, continuing", {
            workflowRunId: runId,
            correlationId: queueItem.correlationId,
            message: err.message
          });
        } else if (isWorldValidationFailure(err)) {
          const fatal = new FatalError(`setAttributes failed World validation: ${err instanceof Error ? err.message : String(err)}`);
          fatal.cause = err;
          throw fatal;
        } else {
          throw err;
        }
      }
    })());
  }
  const nonHookOpsSettled = Promise.allSettled(ops.filter((op) => op !== hookOp)).then(() => Date.now());
  try {
    await settlePhase(ops);
  } finally {
    await owedVictimWakes;
  }
  const reconcileConcurrentHooks = () => {
    if (concurrentHookIneligibility)
      return concurrentHookIneligibility;
    if (!eventLog || hookFrontier === void 0)
      return "missing_frontier";
    if (hookResults.size !== concurrentHookIds.size)
      return "missing_response";
    if (eventWrites !== hookResults.size)
      return "other_suspension_writes";
    if (maxEventSlot(eventLog.events) !== hookFrontier)
      return "prefix_changed";
    if (findEventSlotGap(eventLog.events) !== void 0)
      return "prefix_gap";
    const committed = [];
    for (const item of concurrentHooks) {
      const result = hookResults.get(item.correlationId);
      const event = result.event;
      if (!event)
        return "missing_event";
      if (result.hasMore === true)
        return "incomplete_response";
      if (event.runId !== runId || event.correlationId !== item.correlationId || event.eventType !== "hook_created" && event.eventType !== "hook_conflict" || event.eventData.token !== item.token) {
        return "event_mismatch";
      }
      if (event.eventType === "hook_created" && (event.eventData.metadata !== void 0 && !(event.eventData.metadata instanceof Uint8Array) || item.metadata !== void 0 && event.eventData.metadata === void 0)) {
        return "unresolved_metadata";
      }
      const slot = eventIdToSlot(event.eventId);
      if (slot === null)
        return "non_slot_event";
      committed.push({ event, slot, cursor: result.eventCursor });
    }
    committed.sort((a, b) => a.slot - b.slot);
    if (!committed.every(({ slot }, index) => slot === hookFrontier + index + 1)) {
      return "nonconsecutive_slots";
    }
    const last = committed.at(-1);
    if (!last?.cursor)
      return "missing_event_cursor";
    eventLog.events.push(...committed.map(({ event }) => event));
    eventLog.cursor = last.cursor;
    return void 0;
  };
  let concurrentHooksCarriedForward = false;
  if (hooksNeedingCreation.length > 1) {
    const fallbackReason = reconcileConcurrentHooks();
    concurrentHooksCarriedForward = fallbackReason === void 0;
    span?.setAttributes({
      "workflow.concurrent_hooks.count": hooksNeedingCreation.length,
      "workflow.concurrent_hooks.carried_forward": concurrentHooksCarriedForward,
      // A span can cover several suspensions; clear a previous fallback when
      // this registration set succeeds instead of leaving a stale reason.
      "workflow.concurrent_hooks.fallback_reason": fallbackReason ?? "none"
    });
    runtimeLogger.debug("Reconciled concurrent hook registrations", {
      workflowRunId: runId,
      hookCount: hooksNeedingCreation.length,
      carriedForward: concurrentHooksCarriedForward,
      ...fallbackReason ? { fallbackReason } : {}
    });
  }
  const hookGroupsWindow = hookWrites.hookGroupsWindow();
  if (hookGroupsWindow?.endMs !== void 0) {
    const blockedFromMs = Math.max(hookGroupsWindow.startMs, await nonHookOpsSettled);
    hookCreationMs += Math.max(0, hookGroupsWindow.endMs - blockedFromMs);
  }
  const lazyInlineSteps = [];
  for (const correlationId of lazyInlineCorrelationIds) {
    const lazyStep = lazyInlineByCorrelationId.get(correlationId);
    if (lazyStep)
      lazyInlineSteps.push(lazyStep);
  }
  const now = Date.now();
  let soonestWait;
  for (const queueItem of waitItems) {
    const resumeAtMs2 = queueItem.resumeAt.getTime();
    const delayMs = Math.max(1e3, resumeAtMs2 - now);
    const timeoutSeconds = Math.ceil(delayMs / 1e3);
    if (!soonestWait || timeoutSeconds < soonestWait.seconds) {
      soonestWait = {
        seconds: timeoutSeconds,
        correlationId: queueItem.correlationId,
        resumeAtMs: resumeAtMs2
      };
    }
  }
  span?.setAttributes({
    ...WorkflowRunStatus("workflow_suspended"),
    ...WorkflowStepsCreated(stepItems.length),
    ...WorkflowHooksCreated(hooksNeedingCreation.length),
    ...WorkflowWaitsCreated(waitItems.length),
    ...failedStepCorrelationIds.size > 0 ? WorkflowStepsFailedSerialization(failedStepCorrelationIds.size) : {}
  });
  return {
    pendingSteps: stepItems,
    createdStepCorrelationIds,
    failedStepCorrelationIds,
    queuedStepCorrelationIds,
    inlineSlotsHeldBack,
    lazyInlineSteps,
    inlineClaims,
    deferredBatchWork,
    // On hook conflict the caller advances the workflow over the conflict
    // before scheduling anything and never reads the wait timeout, so don't
    // report one. The next pass, which sees the conflict settled, reports it.
    waitTimeout: hookConflictCorrelationIds.length > 0 ? void 0 : soonestWait,
    hasHookConflict: hookConflictCorrelationIds.length > 0,
    hookConflictCorrelationIds,
    hasAwaitedHookCreation: awaitedHookCorrelationIds.length > 0,
    awaitedHookCorrelationIds,
    // The delta accounts for the whole log only if the write that returned it
    // was this suspension's only one — any other write may have landed above
    // the delta and be missing from the caller's log.
    // A lone delta or a proven consecutive suffix must account for every
    // suspension write; otherwise the caller reloads before continuing.
    eventLogCarriedForward: deltaAbsorbed && eventWrites === 1 || concurrentHooksCarriedForward,
    hasAttributeEvents: attributeItems.length > 0,
    hasHookEvents: hooksNeedingCreation.length > 0,
    hookCreationMs,
    serializationBlockerCount: blockers.count,
    serializationBlockers: blockers.sample,
    reportedEventCount: reportedEvents
  };
}
function pendingQueueDrain(world, runReadyBarrier, inFlightStepCorrelationIds) {
  return async (suspension, run) => {
    await handleSuspension({
      suspension,
      world,
      run,
      runReadyBarrier,
      terminalDrain: true,
      inFlightStepCorrelationIds
    });
  };
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/runtime/spec8/delivery.js
function countMissingIds(ids, present) {
  let missing = 0;
  for (const id of ids) {
    if (!present.has(id))
      missing++;
  }
  return missing;
}
function nextEventLogLoad(log) {
  if (log.cursor === null) {
    return { type: "loadAll" };
  }
  return {
    type: "loadAfter",
    events: log.events,
    cursor: log.cursor
  };
}
function inlineRetries(settled) {
  return settled.flatMap(({ step, outcome }) => outcome.status === "fulfilled" && outcome.value.type === "retry" ? [{ step, delaySeconds: outcome.value.timeoutSeconds }] : []);
}
function roundRejection(outcomes) {
  const rejected = outcomes.filter((outcome) => outcome.status === "rejected");
  return rejected.find((outcome) => PreconditionFailedError.is(outcome.reason)) ?? rejected[0];
}
function isEarlyAdvanceOutcome(outcome) {
  if (outcome.status !== "fulfilled")
    return false;
  const result = outcome.value;
  return result.type === "completed" && !result.hasPendingOps || result.type === "failed" || result.type === "skipped";
}
var InlineRetryPublications = class {
  #release = /* @__PURE__ */ new Map();
  /** The promise for the execution of `correlationId` about to start. */
  track(correlationId) {
    this.#release.get(correlationId)?.();
    const { promise, resolve } = withResolvers();
    this.#release.set(correlationId, resolve);
    return promise;
  }
  /** The retries of `correlationIds` are published. */
  published(correlationIds) {
    for (const id of correlationIds) {
      this.#release.get(id)?.();
      this.#release.delete(id);
    }
  }
  /** The delivery ended: nothing it did not publish yet will be. */
  releaseAll() {
    for (const release of this.#release.values())
      release();
    this.#release.clear();
  }
};
async function runSpec8Delivery(delivery) {
  const inlineStepsInFlight = new InlineStepsInFlight();
  const inlineRetryPublications = new InlineRetryPublications();
  try {
    return await runDelivery(delivery, inlineStepsInFlight, inlineRetryPublications);
  } finally {
    try {
      await inlineStepsInFlight.settleAll();
    } finally {
      inlineRetryPublications.releaseAll();
    }
  }
}
async function runDelivery(delivery, inlineStepsInFlight, inlineRetryPublications) {
  const { workflowCode, namespace, metadata, activity, world, span, runLogger, workflowName, requestId, nextTraceCarrier, replayBudget, prefetchedRun, runSpecVersion } = delivery;
  let { resumeTracking } = delivery;
  const { runId, stepId: incomingStepId, stepName: incomingStepName, replayDivergence, preconditionReinvocations, deploymentMismatchRetryCount, runInput, hookInput, runContext, hookResumeTiming, waitContinuation } = delivery.message;
  const invocationStartTime = Date.now();
  const noInlineReplayAfterMs = await getMaxInlineDurationMs(world, invocationStartTime);
  const openWaitDueDeadlineMs = invocationStartTime + noInlineReplayAfterMs + getOpenWaitClockSkewMs();
  let eventLogFromInlineDelta = false;
  const outOfBandBoundaries = {
    inert: 0,
    observedHook: 0,
    unknownHook: 0,
    abortSignal: 0,
    systemHook: 0,
    externalStep: 0,
    waitDue: 0
  };
  let loopIteration = 0;
  const forceClaimVictimWakes = /* @__PURE__ */ new Set();
  const replayRecoveryReporter = replayDivergence ? new ReplayRecoveryReporter(replayDivergence.count) : ReplayRecoveryReporter.inert();
  let compiledWorkflowScripts;
  let compiledWorkflowName;
  const startWorkflowCompile = await bindActiveTraceContext((workflow) => {
    if (!workflow || useQuickJSVm(workflow))
      return;
    if (readDynamicWorkflowMetadata(workflow.executionContext)) {
      return;
    }
    if (compiledWorkflowName !== workflow.workflowName) {
      compiledWorkflowName = workflow.workflowName;
      compiledWorkflowScripts = compileWorkflowBundle(workflowCode, workflow.workflowName);
      void compiledWorkflowScripts.catch(() => {
      });
    }
    return compiledWorkflowScripts;
  });
  const encryptionKey = once(() => {
    const result = resolveRunEncryptionKey(world, runId);
    void result.catch(() => {
    });
    return result;
  });
  let replayPayloadCache;
  const startReplayPayloadCache = (workflow) => {
    if (!workflow || useQuickJSVm(workflow))
      return;
    if (!replayPayloadCache) {
      replayPayloadCache = new ReplayPayloadCache(encryptionKey.value);
    }
    return replayPayloadCache;
  };
  const prepareReplayEvent = (event) => {
    if (event.eventType === "run_created") {
      startReplayPayloadCache(event.eventData);
      startWorkflowCompile(event.eventData);
    }
    replayPayloadCache?.prepareEvent(event);
  };
  const createEvent = async (data, params) => {
    const sinceCursor = deltaRequestCursor(data, params);
    const withSnapshot = {
      ...slotSnapshot(),
      resolveData: REPLAY_RESOLVE_DATA,
      ...params
    };
    const result = await replayRecoveryReporter.withEventCreate(sinceCursor === void 0 ? withSnapshot : { ...withSnapshot, sinceCursor }, (p) => world.events.create(runId, data, p));
    if (sinceCursor !== void 0) {
      absorbCreateDelta(sinceCursor, result);
    }
    return result;
  };
  const traceReplayLoad = (source, load) => trace("workflow.replay.load", async (loadSpan) => {
    let eventsCount = 0;
    loadSpan?.setAttributes({
      ...WorkflowRunId(runId),
      ...WorkflowReplayLoadSource(source)
    });
    try {
      const result = await load((event) => {
        eventsCount++;
        prepareReplayEvent(event);
      });
      eventsCount = result.events?.length ?? eventsCount;
      return result;
    } finally {
      loadSpan?.setAttributes(WorkflowEventsCount(eventsCount));
    }
  });
  const slotSnapshot = () => eventLog.type === "loadAll" ? {} : slotSnapshotParams(eventLog.events);
  const deltaRequestCursor = (data, params) => {
    if (turbo || eventLog.type !== "ready" || params?.sinceCursor !== void 0 || params?.preloadEvents === true || isTerminalRunEventType(data.eventType)) {
      return void 0;
    }
    return eventLog.cursor ?? void 0;
  };
  const absorbCreateDelta = (sentCursor, result) => {
    if (eventLog.type !== "ready" || eventLog.cursor !== sentCursor || result.events === void 0 || result.hasMore === true) {
      return;
    }
    appendEventLog(eventLog, {
      events: result.events,
      cursor: result.cursor
    });
  };
  let eventLog = { type: "loadAll" };
  let workflowRun;
  let maxEventsLimit;
  let workflowStartedAt = -1;
  let invocationStartedClean;
  let runStartedReceivedAtMs;
  let preStepBlockingMs = 0;
  let preStepBlockingBeforeAttrMs;
  const turbo = isTurboEnabled() && runInput !== void 0 && admitsTurboStart(runInput) && metadata.attempt === 1 && incomingStepId === void 0 && !replayDivergence;
  span?.setAttributes(WorkflowTurbo(turbo));
  let runReadyBarrier;
  const awaitRunReady = async () => {
    if (runReadyBarrier) {
      try {
        await runReadyBarrier;
      } catch {
      }
    }
  };
  const recordWorkflowSetupFailure = async (err) => {
    const errorCode = getWorkflowSetupErrorCode(err);
    if (!errorCode)
      return false;
    await recordFatalRunError({
      world,
      workflowRun,
      runId,
      workflowName,
      requestId,
      err,
      errorCode,
      logMessage: "Fatal runtime error during workflow setup"
    });
    return true;
  };
  const inFlightOwnedSteps = /* @__PURE__ */ new Set();
  const assertNoInFlightOwnedSteps = (ackPath) => {
    if (inFlightOwnedSteps.size > 0) {
      runtimeLogger.error("Invariant violation: acking the workflow message while owned inline steps are still executing \u2014 crash recovery for these steps is broken", {
        workflowRunId: runId,
        ackPath,
        stepIds: [...inFlightOwnedSteps]
      });
    }
  };
  const publishInlineRetries = async (retries) => {
    if (retries.length === 0)
      return;
    const run = workflowRun;
    assert(run, "Inline steps ran before the run was loaded");
    const retryTraceCarrier = await nextTraceCarrier();
    await Promise.all(retries.map(({ step, delaySeconds }) => queueMessage(world, getWorkflowQueueName(workflowName, namespace), {
      runId,
      stepId: step.correlationId,
      stepName: step.stepName,
      traceCarrier: retryTraceCarrier,
      requestedAt: /* @__PURE__ */ new Date(),
      runContext: runDispatchContext(run)
    }, {
      delaySeconds,
      // Key the delayed retry on the step's
      // dispatch key so it dedupes against the
      // keyed re-dispatch the suspension handler
      // performs on replay (it uses the same
      // stepDispatchIdempotencyKey).
      //
      // Without this, a mixed batch where one step
      // `completed` with unflushed background ops
      // (`anyPendingOps`) and another step is
      // retrying would double-dispatch the retry:
      // the batch's `anyPendingOps` branch queues an
      // immediate plain continuation, whose replay
      // sees the still-`retrying` step as pending
      // and re-dispatches it *immediately* and
      // *with* a key. Since this delayed retry had
      // no key, the two messages wouldn't dedupe:
      // the step would run twice, the configured
      // retry backoff would be ignored (plain
      // `Error` retries persist no `retryAfter`, so
      // the world has no `TooEarly` guard), and the
      // retry body could run early/concurrently.
      // Sharing the key lets the earlier delayed
      // message win, honoring the backoff.
      idempotencyKey: stepDispatchIdempotencyKey(step.correlationId, step.stepName)
    })));
    inlineRetryPublications.published(retries.map(({ step }) => step.correlationId));
  };
  const replayMessage = async () => ({
    runId,
    traceCarrier: await nextTraceCarrier(),
    requestedAt: /* @__PURE__ */ new Date(),
    runSpecVersion
  });
  const reinvoke = async (delaySeconds, extraPayload) => {
    const settled = await inlineStepsInFlight.settleAll();
    await publishInlineRetries(inlineRetries(settled));
    let continuationDelaySeconds = delaySeconds;
    for (const { outcome } of settled) {
      if (outcome.status === "fulfilled" && outcome.value.type === "throttled") {
        continuationDelaySeconds = Math.max(continuationDelaySeconds, outcome.value.timeoutSeconds);
      }
    }
    assertNoInFlightOwnedSteps("reinvoke");
    if (!turbo)
      return { timeoutSeconds: continuationDelaySeconds };
    await queueMessage(world, getWorkflowQueueName(workflowName, namespace), { ...await replayMessage(), ...extraPayload }, continuationDelaySeconds > 0 ? { delaySeconds: continuationDelaySeconds } : void 0);
    return void 0;
  };
  let preconditionRestarts = 0;
  let preconditionRestartBaseline = null;
  const reportPreconditionRestartReload = (events) => {
    const baseline = preconditionRestartBaseline;
    if (!baseline)
      return;
    preconditionRestartBaseline = null;
    const reloadedIds = new Set(events.map((event) => event.eventId));
    const added = countMissingIds(reloadedIds, baseline.ids);
    const dropped = countMissingIds(baseline.ids, reloadedIds);
    const outcome = dropped > 0 ? "shrank" : added > 0 ? "grew" : "unchanged";
    runtimeLogger.warn("Restarted replay reloaded its event log after a stale-snapshot rejection", {
      workflowRunId: runId,
      outcome,
      added,
      dropped,
      eventsBefore: baseline.ids.size,
      eventsAfter: reloadedIds.size,
      preconditionRestarts: baseline.restart,
      reason: baseline.reason,
      source: baseline.source,
      loopIteration
    });
  };
  const restartReplayInProcess = (reason, error, { allowDelta = true } = {}) => {
    if (preconditionRestarts >= getPreconditionMaxInProcessRestarts()) {
      return false;
    }
    preconditionRestarts++;
    retainedSession = null;
    const delta = allowDelta && preconditionRestarts === 1 ? preconditionEventDelta(error, runId) : null;
    const usedDelta = delta !== null && eventLog.type !== "loadAll";
    preconditionRestartBaseline = eventLog.type !== "loadAll" ? {
      ids: new Set(eventLog.events.map((event) => event.eventId)),
      restart: preconditionRestarts,
      reason,
      source: usedDelta ? "inline-delta" : "full-reload"
    } : null;
    if (delta && eventLog.type !== "loadAll") {
      appendEventLog(eventLog, delta);
      eventLog = { ...eventLog, type: "ready" };
    } else {
      eventLog = { type: "loadAll" };
      replayPayloadCache?.resetScan();
    }
    runtimeLogger.warn("Event creation rejected as stale; restarting replay in-process", {
      workflowRunId: runId,
      reason,
      loopIteration,
      preconditionRestarts,
      source: usedDelta ? "inline-delta" : "full-reload"
    });
    span?.setAttributes({
      "workflow.precondition_restarts": preconditionRestarts
    });
    return true;
  };
  const reinvokeAfterStaleRejection = async (reason, error) => {
    const attempt = (preconditionReinvocations ?? 0) + 1;
    const maxReinvocations = getPreconditionMaxReinvocations();
    if (attempt > maxReinvocations) {
      return {
        reinvoked: false,
        error: new WorkflowRuntimeError(`Event creation was rejected as stale after ${maxReinvocations} re-invocations of ${getPreconditionMaxInProcessRestarts()} in-process replay restarts each: this run cannot observe its own event log completely enough to make progress. Last rejection (${reason}): ${error instanceof Error ? error.message : String(error)}`, { cause: error })
      };
    }
    runtimeLogger.warn("Event creation rejected as stale after in-process restarts; re-invoking run for a fresh replay", {
      workflowRunId: runId,
      reason,
      loopIteration,
      preconditionReinvocations: attempt,
      maxReinvocations
    });
    span?.setAttributes({
      "workflow.precondition_reinvocations": attempt
    });
    return {
      reinvoked: true,
      result: await reinvoke(getPreconditionReinvokeDelaySeconds(), {
        preconditionReinvocations: attempt
      })
    };
  };
  const guardDeployment = async (run, reenqueuePayload, beforeStop) => {
    const { outcome, spanAttributes } = await guardDeploymentAffinity({
      world,
      run,
      workflowName,
      requestId,
      retryCount: deploymentMismatchRetryCount,
      beforeStop,
      isDeploymentUnavailableError: world.isDeploymentUnavailableError,
      reenqueue: async ({ deploymentId, specVersion, deploymentMismatchRetryCount: retryCount, delaySeconds }) => {
        await queueMessage(world, getWorkflowQueueName(workflowName, namespace), {
          ...await reenqueuePayload(),
          deploymentMismatchRetryCount: retryCount
        }, {
          deploymentId,
          specVersion: specVersion ?? runSpecVersion,
          delaySeconds
        });
      }
    });
    if (spanAttributes)
      span?.setAttributes(spanAttributes);
    return outcome;
  };
  if (incomingStepId && incomingStepName) {
    try {
      let bgRun;
      let runIdentity;
      span?.setAttributes(StepDispatchPrologue(runContext ? "run_context" : "runs_get"));
      if (runContext) {
        runIdentity = runContext;
      } else {
        const fetched = prefetchedRun ?? await world.runs.get(runId, {
          resolveData: "none"
        });
        if (fetched.status !== "running") {
          runtimeLogger.debug("Run already finished, skipping background step", { workflowRunId: runId, status: fetched.status });
          return;
        }
        bgRun = fetched;
        runIdentity = {
          deploymentId: fetched.deploymentId,
          specVersion: fetched.specVersion ?? 0,
          ...fetched.startedAt ? { startedAt: +fetched.startedAt } : {},
          rootRunId: rootRunIdFrom(fetched.attributes, runId)
        };
      }
      if (await guardDeployment({
        runId,
        deploymentId: runIdentity.deploymentId,
        specVersion: runIdentity.specVersion
      }, async () => ({
        ...await replayMessage(),
        stepId: incomingStepId,
        stepName: incomingStepName,
        ...runContext ? { runContext } : {},
        // Keep the re-routed hop in the TTR decomposition.
        ...hookResumeTiming ? { hookResumeTiming } : {}
      })) !== "continue") {
        return;
      }
      const bgStartedAt = runIdentity.startedAt ?? Date.now();
      let bgAuthoritativeAttempt = metadata.attempt;
      const bgMaxRetries = getStepFunction(incomingStepName)?.maxRetries ?? DEFAULT_STEP_MAX_RETRIES;
      if (metadata.attempt > bgMaxRetries + 1) {
        const loaded = await loadWorkflowRunEvents(runId);
        bgAuthoritativeAttempt = countStepStartedEvents(loaded.events, incomingStepId, {
          type: "totalAttempts"
        }) + 1;
      }
      const bgResumeTracking = resumeTracking;
      resumeTracking = void 0;
      replayBudget.pause();
      let stepResult;
      try {
        const executeQueuedStep = () => executeStep({
          world,
          workflowRunId: runId,
          workflowDeploymentId: runIdentity.deploymentId,
          workflowName,
          workflowStartedAt: bgStartedAt,
          rootRunId: runIdentity.rootRunId ?? runId,
          requestId,
          stepId: incomingStepId,
          stepName: incomingStepName,
          runSpecVersion: runIdentity.specVersion,
          // Retry ceiling: the queue delivery count as a fast
          // gate, verified against the recorded step_started
          // count once it crosses the ceiling (see above).
          authoritativeAttempt: bgAuthoritativeAttempt,
          ...bgResumeTracking ? { resumeTracking: bgResumeTracking } : {}
        });
        stepResult = await runStepSingleFlight(
          runId,
          incomingStepId,
          executeQueuedStep,
          // This message may be the one an inline winner's retry was
          // folded into; if so, carry it.
          { carryFoldedRetry: true }
        );
      } finally {
        replayBudget.resume();
      }
      if (stepResult.type === "retry") {
        return { timeoutSeconds: stepResult.timeoutSeconds };
      }
      if (stepResult.type === "throttled") {
        return { timeoutSeconds: stepResult.timeoutSeconds };
      }
      if (world.capabilities?.invoke && stepResult.type !== "gone") {
        await queueMessage(world, getWorkflowQueueName(workflowName, namespace), {
          runId,
          traceCarrier: await nextTraceCarrier(),
          requestedAt: /* @__PURE__ */ new Date(),
          runSpecVersion
        });
        return;
      }
      if (stepResult.type === "completed" && stepResult.hasPendingOps) {
        await queueMessage(world, getWorkflowQueueName(workflowName, namespace), {
          runId,
          traceCarrier: await nextTraceCarrier(),
          requestedAt: /* @__PURE__ */ new Date(),
          runSpecVersion
        });
        return;
      }
      if (stepResult.type === "completed" || stepResult.type === "failed" || stepResult.type === "skipped") {
        const loaded = await loadWorkflowRunEvents(runId);
        eventLog = nextEventLogLoad(loaded);
        const stepCreatedIds = /* @__PURE__ */ new Set();
        const stepTerminalIds = /* @__PURE__ */ new Set();
        for (const e of loaded.events) {
          if (e.eventType === "step_created" || e.eventType === "step_started") {
            stepCreatedIds.add(e.correlationId);
          } else if (e.eventType === "step_completed" || e.eventType === "step_failed") {
            stepTerminalIds.add(e.correlationId);
          }
        }
        const pendingStepIds = /* @__PURE__ */ new Set();
        for (const id of stepCreatedIds) {
          if (!stepTerminalIds.has(id)) {
            pendingStepIds.add(id);
          }
        }
        if (pendingStepIds.size > 0) {
          if (hasPendingStepOwnedByMessage(loaded.events, pendingStepIds, metadata.messageId)) {
            runtimeLogger.debug("Background step done; falling through to recover an inline step owned by this message", { workflowRunId: runId });
          } else {
            runtimeLogger.debug("Background step done but other steps pending, returning", { workflowRunId: runId });
            return;
          }
        }
        runtimeLogger.debug("All parallel steps done, replaying inline after background step", { workflowRunId: runId });
        const replayRunRow = bgRun ?? prefetchedRun ?? await world.runs.get(runId, {
          resolveData: "none"
        });
        if (isTerminalWorkflowRunStatus(replayRunRow.status)) {
          runtimeLogger.debug("Run already finished, skipping inline replay after background step", {
            workflowRunId: runId,
            status: replayRunRow.status
          });
          return;
        }
        startWorkflowCompile(replayRunRow);
        const runCreatedEvent = loaded.events.find((event) => event.eventType === "run_created");
        let replayInput;
        if (runCreatedEvent) {
          replayInput = runCreatedEvent.eventData.input;
        } else {
          if (!isLegacySpecVersion(replayRunRow.specVersion)) {
            throw new WorkflowRuntimeError(`Workflow run "${runId}" has no "run_created" event`);
          }
          const legacyRun = await world.runs.get(runId, {
            resolveData: "all"
          });
          if (legacyRun.status !== "running") {
            return;
          }
          replayInput = legacyRun.input;
        }
        workflowRun = {
          ...replayRunRow,
          input: replayInput,
          status: "running",
          output: void 0,
          error: void 0,
          completedAt: void 0
        };
        workflowStartedAt = bgStartedAt;
      } else {
        return;
      }
    } catch (err) {
      const errorCode = getWorkflowSetupErrorCode(err);
      if (!errorCode) {
        throw err;
      }
      await recordFatalRunError({
        world,
        workflowRun,
        runId,
        workflowName,
        requestId,
        err,
        errorCode,
        logMessage: "Fatal error while preparing background workflow step"
      });
      return;
    }
  }
  if (!workflowRun && hookInput?.deploymentId !== void 0 && // Same eligibility as guardDeploymentAffinity: without
  // atomic, immutable deployments the ids legitimately
  // differ (e.g. dpl_local@<version>) and comparing them
  // would trigger spurious run fetches.
  world.capabilities?.deploymentAffinity === true) {
    const pinnedDeploymentId = hookInput.deploymentId;
    let currentDeploymentId;
    try {
      currentDeploymentId = await world.getDeploymentId();
    } catch {
      currentDeploymentId = void 0;
    }
    if (currentDeploymentId !== void 0 && currentDeploymentId !== pinnedDeploymentId) {
      const run = await world.runs.get(runId, {
        resolveData: "none"
      });
      if (await guardDeployment(run, async () => ({
        ...await replayMessage(),
        hookInput,
        // Forwarded UNMODIFIED (in particular without
        // this delivery's entry time) so the misrouted
        // hop is attributed to `queue_delivery` and T2
        // ends up being the final consumer's entry.
        ...hookResumeTiming ? { hookResumeTiming } : {}
      }), awaitRunReady) !== "continue") {
        return;
      }
    }
  }
  let hookEnsured = false;
  if (!workflowRun && hookInput && hookInput.resumeId !== void 0 && hookInput.payloadDigest !== void 0) {
    const hookResumeInput = hookInput;
    let occurredAt;
    try {
      occurredAt = new Date(decodeTime(hookResumeInput.resumeId));
    } catch {
      occurredAt = void 0;
    }
    try {
      span?.addEvent("workflow.hook_received.create.start", {
        "workflow.hook_received.preload_events": true
      });
      const replayLoad = traceReplayLoad("hook_preload", (replayEventObserver) => createEvent({
        eventType: "hook_received",
        specVersion: SPEC8_EVENT_SPEC_VERSION,
        correlationId: hookResumeInput.hookId,
        eventData: {
          token: hookResumeInput.token,
          payload: hookResumeInput.payload
        }
      }, {
        requestId,
        occurredAt,
        resumeId: hookResumeInput.resumeId,
        resumePayloadDigest: hookResumeInput.payloadDigest,
        preloadEvents: true,
        replayEventObserver
      }));
      const result = await replayLoad;
      hookEnsured = true;
      const usableReplayPreload = result.run !== void 0 && result.run.startedAt !== void 0 && result.event !== void 0 && result.events !== void 0 && result.events.length > 0 && result.cursor != null && result.hasMore === false && typeof result.maxEvents === "number" && result.events.some((e) => e.eventType === "run_created") && result.events.some((e) => e.eventType === "run_started") && result.events.some((e) => e.eventType === "hook_received" && e.resumeId === hookResumeInput.resumeId);
      if (usableReplayPreload && result.run?.startedAt && result.events) {
        const terminalEvent = result.events.find((e) => e.runId === runId && (e.eventType === "run_completed" || e.eventType === "run_failed" || e.eventType === "run_cancelled"));
        if (terminalEvent) {
          span?.setAttributes({
            ...WorkflowRunStatus(terminalEvent.eventType === "run_completed" ? "completed" : terminalEvent.eventType === "run_failed" ? "failed" : "cancelled"),
            ...HookResumeSetupSource("hook_received_stream")
          });
          runtimeLogger.info("Run already finished during lazy hook setup, skipping", {
            workflowRunId: runId,
            eventType: terminalEvent.eventType
          });
          return;
        }
        if (await handOffToRunOrchestrator({
          world,
          message: delivery.message,
          metadata,
          run: result.run,
          singleOrchestrator: false
        })) {
          return;
        }
        workflowRun = result.run;
        startWorkflowCompile(workflowRun);
        maxEventsLimit = clampMaxEvents(result.maxEvents);
        runStartedReceivedAtMs = Date.now();
        if (resumeTracking) {
          resumeTracking.setupSource = "hook_preload";
        }
        eventLog = {
          type: "ready",
          events: result.events,
          cursor: result.cursor
        };
        workflowStartedAt = +result.run.startedAt;
        span?.setAttributes({
          ...WorkflowRunStatus(result.run.status),
          ...WorkflowStartedAt(workflowStartedAt),
          ...HookResumeSetupSource("hook_received_stream")
        });
      } else {
        span?.setAttributes(HookResumeSetupSource("hook_received_fallback"));
      }
    } catch (err) {
      if (HookNotFoundError.is(err) || RunExpiredError.is(err)) {
        runtimeLogger.info("Run already finished during lazy hook setup, skipping", { workflowRunId: runId, message: err.message });
        return;
      }
      if (await recordWorkflowSetupFailure(err))
        return;
      throw err;
    }
  }
  if (!workflowRun) {
    const runStartedEvent = {
      eventType: "run_started",
      // Use the spec version from the original start() call
      // when available, so the resilient start path creates
      // the run with the correct version (not always current).
      specVersion: runInput?.specVersion ?? SPEC8_EVENT_SPEC_VERSION,
      // Pass run input from queue so the server can
      // create the run if run_created was missed.
      // Uint8Array values survive the queue natively
      // (CBOR on world-vercel, JSON reviver on world-local).
      ...runInput ? {
        eventData: {
          input: runInput.input,
          deploymentId: runInput.deploymentId,
          workflowName: runInput.workflowName,
          executionContext: runInput.executionContext,
          attributes: runInput.attributes,
          allowReservedAttributes: runInput.allowReservedAttributes,
          // Resilient start: this event is what creates
          // the run when `run_created` never landed, so a
          // dynamic run's code has to come with it or the
          // run is created unable to replay.
          dynamicWorkflowCode: runInput.dynamicWorkflowCode,
          dynamicWorkflowCodeRef: runInput.dynamicWorkflowCodeRef,
          // Without the key, a run this event creates could never
          // receive sealed writes.
          encryptionPublicKey: runInput.encryptionPublicKey,
          // The queued copy of `start({ experimental_hook })`: this
          // write may be the one that admits or refuses
          // the candidate.
          startHook: runInput.startHook
        }
      } : {}
    };
    if (turbo && runInput) {
      span?.addEvent("workflow.run_started.create.start", {
        "workflow.run_started.skip_preload": true
      });
      const startedPromise = createEvent(
        runStartedEvent,
        // We background this purely as a write barrier and
        // never read its preloaded events, so skip the
        // run_started event-log preload. That trims the
        // run_started request the chained first step_started
        // waits on (shortening time-to-second-step) and the
        // wasted list+resolve it would otherwise compute.
        { requestId, skipPreload: true }
      );
      runReadyBarrier = startedPromise;
      try {
        startWorkflowCompile(runInput);
        startReplayPayloadCache(runInput);
      } catch (err) {
        await awaitRunReady();
        if (!await recordWorkflowSetupFailure(err)) {
          throw err;
        }
        return;
      }
      void startedPromise.then((r) => {
        const limit = clampMaxEvents(r.maxEvents);
        if (limit !== void 0)
          maxEventsLimit = limit;
      }).catch(() => {
      });
      eventLog = {
        type: "ready",
        events: [],
        cursor: null
      };
      const now = /* @__PURE__ */ new Date();
      workflowRun = {
        runId,
        status: "running",
        deploymentId: runInput.deploymentId,
        workflowName: runInput.workflowName,
        specVersion: runInput.specVersion,
        executionContext: runInput.executionContext,
        input: runInput.input,
        // A dynamic run's code rides the queue message for
        // exactly this: turbo synthesizes the run snapshot
        // instead of waiting for the `run_started` response,
        // and without the code there would be nothing to
        // execute on the first delivery. Absent when the
        // definition was too large to send inline, in which
        // case `resolveWorkflowCodeForRun` reads it back from
        // the run instead.
        ...runInput.dynamicWorkflowCode ? {
          dynamicWorkflowCode: runInput.dynamicWorkflowCode
        } : {},
        // Seed attributes from start() ride along in `runInput`
        // (they live in `run_created`'s eventData, not separate
        // `attr_set` events), so the synthesized snapshot carries
        // them even though we skip the initial events.list. This
        // is correct ONLY while attributes are write-only:
        // there is no in-workflow read API today (see workflow.ts
        // "structural until a read API is introduced"), so the
        // empty preloaded log can't diverge on a read. If a read
        // API is ever added it MUST read from this snapshot, not
        // by replaying run_created/attr_set events, otherwise
        // turbo's empty initial log would surface seed attributes
        // as `{}` on the first delivery only.
        attributes: runInput.attributes ?? {},
        startedAt: now,
        createdAt: now,
        updatedAt: now
      };
      workflowStartedAt = +now;
      runStartedReceivedAtMs = +now;
      span?.setAttributes({
        ...WorkflowRunStatus("running"),
        ...WorkflowStartedAt(workflowStartedAt)
      });
    } else {
      try {
        span?.addEvent("workflow.run_started.create.start", {
          "workflow.run_started.skip_preload": false
        });
        const replayLoad = traceReplayLoad("run_started", (replayEventObserver) => createEvent(runStartedEvent, {
          requestId,
          replayEventObserver
        }));
        try {
          startWorkflowCompile(runInput);
          startReplayPayloadCache(runInput);
        } catch (setupError) {
          try {
            await replayLoad;
          } catch {
          }
          throw setupError;
        }
        const result = await replayLoad;
        recordAcceptedStartHookCandidate(runInput, result.run, span);
        if (await handOffToRunOrchestrator({
          world,
          message: delivery.message,
          metadata,
          run: result.run,
          singleOrchestrator: false
        })) {
          return;
        }
        workflowRun = result.run;
        maxEventsLimit = clampMaxEvents(result.maxEvents);
        runStartedReceivedAtMs = Date.now();
        if (resumeTracking) {
          resumeTracking.setupSource = "run_started";
        }
        if (result.events?.length) {
          const loaded = {
            events: [...result.events],
            cursor: result.cursor ?? null
          };
          eventLog = result.hasMore ? nextEventLogLoad(loaded) : { ...loaded, type: "ready" };
        }
        workflowStartedAt = +result.run.startedAt;
        span?.setAttributes({
          ...WorkflowRunStatus(result.run.status),
          ...WorkflowStartedAt(workflowStartedAt)
        });
        if (result.run.status !== "running") {
          runtimeLogger.info("Workflow already completed or failed, skipping", {
            workflowRunId: runId,
            status: result.run.status
          });
          return;
        }
        startWorkflowCompile(workflowRun);
      } catch (err) {
        if (ackRefusedStartHookCandidate(err, runInput, runId, span)) {
          return;
        }
        if (EntityConflictError.is(err) || RunExpiredError.is(err)) {
          runtimeLogger.info("Run already finished during setup, skipping", {
            workflowRunId: runId,
            message: err.message
          });
          return;
        } else {
          if (!await recordWorkflowSetupFailure(err)) {
            throw err;
          }
          return;
        }
      }
    }
  }
  assert(workflowRun, "Workflow run must be loaded before replay");
  if (resumeTracking && resumeTracking.setupSource === void 0) {
    resumeTracking.setupSource = "event_load";
  }
  if (await guardDeployment(workflowRun, async () => ({
    ...await replayMessage(),
    ...hookInput ? { hookInput } : {},
    // See the pre-check re-route above: forwarded as
    // received, so the extra hop is queue delivery.
    ...hookResumeTiming ? { hookResumeTiming } : {}
  }), awaitRunReady) !== "continue") {
    return;
  }
  if (hookInput && !hookEnsured) {
    const alreadyPreloaded = hookInput.resumeId !== void 0 && eventLog.type !== "loadAll" && eventLog.events.some((e) => e.eventType === "hook_received" && e.resumeId === hookInput.resumeId);
    if (alreadyPreloaded) {
    } else {
      let occurredAt;
      try {
        occurredAt = hookInput.resumeId !== void 0 ? new Date(decodeTime(hookInput.resumeId)) : void 0;
      } catch {
        occurredAt = void 0;
      }
      let ensuredEvent;
      try {
        const ensured = await world.events.create(runId, {
          eventType: "hook_received",
          specVersion: SPEC8_EVENT_SPEC_VERSION,
          correlationId: hookInput.hookId,
          eventData: {
            token: hookInput.token,
            payload: hookInput.payload
          }
        }, {
          requestId,
          occurredAt,
          resumeId: hookInput.resumeId,
          resumePayloadDigest: hookInput.payloadDigest
        });
        span?.setAttributes(HookResilientResumeMaterialized(true));
        const base = ensured.event;
        ensuredEvent = base ? {
          ...base,
          eventData: {
            token: hookInput.token,
            payload: hookInput.payload
          }
        } : void 0;
      } catch (err) {
        if (HookNotFoundError.is(err) || RunExpiredError.is(err)) {
          return;
        }
        throw err;
      }
      if (eventLog.type !== "loadAll" && ensuredEvent) {
        insertEventByEventId(eventLog.events, ensuredEvent);
        prepareReplayEvent(ensuredEvent);
      } else {
        eventLog = { type: "loadAll" };
      }
    }
  }
  let resolvedWorkflowCode;
  try {
    resolvedWorkflowCode = await resolveWorkflowCodeForRun(workflowCode, workflowRun, () => encryptionKey.value, world, awaitRunReady);
  } catch (err) {
    await awaitRunReady();
    if (!await recordWorkflowSetupFailure(err)) {
      throw err;
    }
    return;
  }
  const effectiveWorkflowCode = resolvedWorkflowCode.code;
  const dynamicWorkflowMetadata = resolvedWorkflowCode.dynamicWorkflow;
  if (dynamicWorkflowMetadata) {
    span?.setAttributes({
      ...WorkflowDynamic(true),
      ...WorkflowDynamicSourceHash(dynamicWorkflowMetadata.sourceHash)
    });
    runLogger.info("Executing stored dynamic workflow code", {
      sourceHash: dynamicWorkflowMetadata.sourceHash
    });
  }
  const dynamicWorkflowScripts = dynamicWorkflowMetadata && !useQuickJSVm(workflowRun) ? compileDynamicWorkflowBundle(effectiveWorkflowCode, workflowRun.workflowName) : void 0;
  let retainedSession = null;
  const continuedHookIds = /* @__PURE__ */ new Set();
  const publishedStepCorrelationIds = /* @__PURE__ */ new Set();
  const actOnInlineOutcomes = async (steps, results) => {
    const toRetry = [];
    let anyPendingOps = false;
    let throttleTimeout;
    for (let i = 0; i < steps.length; i++) {
      const r = results[i];
      const s = steps[i];
      if (r.type === "retry") {
        toRetry.push({
          step: s,
          delaySeconds: r.timeoutSeconds
        });
      } else if (r.type === "throttled") {
        throttleTimeout = Math.max(throttleTimeout ?? 0, r.timeoutSeconds);
      } else if (r.type === "completed" && r.hasPendingOps) {
        anyPendingOps = true;
      }
    }
    if (throttleTimeout !== void 0) {
      return { done: true, value: await reinvoke(throttleTimeout) };
    }
    await publishInlineRetries(toRetry);
    if (anyPendingOps) {
      runtimeLogger.debug("Breaking loop: inline step has pending ops", {
        workflowRunId: runId,
        loopIteration
      });
      await queueMessage(world, getWorkflowQueueName(workflowName, namespace), {
        runId,
        traceCarrier: await nextTraceCarrier(),
        requestedAt: /* @__PURE__ */ new Date(),
        runSpecVersion
      });
      return { done: true, value: void 0 };
    }
    if (toRetry.length > 0) {
      return { done: true, value: void 0 };
    }
    return { done: false };
  };
  const settleInlineStepsInFlight = async () => {
    replayBudget.pause();
    let settled;
    try {
      settled = await inlineStepsInFlight.settleAll();
    } finally {
      replayBudget.resume();
    }
    const rejection = roundRejection(settled.map(({ outcome }) => outcome));
    if (rejection) {
      if (!PreconditionFailedError.is(rejection.reason)) {
        throw rejection.reason;
      }
      await publishInlineRetries(inlineRetries(settled));
      if (restartReplayInProcess("inline-claim", rejection.reason, {
        allowDelta: false
      })) {
        return { done: false };
      }
      const escalation = await reinvokeAfterStaleRejection("inline-claim", rejection.reason);
      if (escalation.reinvoked) {
        return { done: true, value: escalation.result };
      }
      throw escalation.error;
    }
    const inlineAction = await actOnInlineOutcomes(settled.map(({ step }) => step), settled.map(({ outcome }) => outcome.value));
    if (!inlineAction.done && eventLog.type === "ready") {
      eventLog = nextEventLogLoad(eventLog);
    }
    return inlineAction;
  };
  const settleInlineStepsAfterTerminal = async (terminal) => {
    const running = inlineStepsInFlight.running;
    if (inlineStepsInFlight.size === 0)
      return;
    if (running > 0) {
      span?.setAttributes(WorkflowInlineRunningAtTerminal(running));
    }
    const discarded = (await inlineStepsInFlight.settleAll()).filter(({ outcome }) => outcome.status === "fulfilled" && (outcome.value.type === "retry" || outcome.value.type === "throttled"));
    if (discarded.length === 0)
      return;
    span?.setAttributes(WorkflowInlineDiscardedOutcomes(discarded.length));
    runtimeLogger.info(`Inline step settled after ${terminal}; its remaining attempts will not run`, {
      workflowRunId: runId,
      stepIds: discarded.map(({ step }) => step.correlationId),
      outcomes: discarded.map(({ outcome }) => outcome.status === "fulfilled" ? outcome.value.type : "rejected")
    });
  };
  let inlineEarlyAdvances = 0;
  let inlineSlotsHeldBack = 0;
  while (true) {
    const invocationRevision = activity?.revision ?? 0;
    loopIteration++;
    if (inlineStepsInFlight.size > 0 && (replayBudget.isExhausted() || Date.now() - invocationStartTime >= noInlineReplayAfterMs)) {
      runtimeLogger.info("Handing off the run: waiting for every inline step still running", {
        workflowRunId: runId,
        loopIteration,
        running: inlineStepsInFlight.running,
        reason: replayBudget.isExhausted() ? "replay-budget" : "inline-window"
      });
      const inlineAction = await settleInlineStepsInFlight();
      if (inlineAction.done)
        return inlineAction.value;
    }
    if (replayBudget.isExhausted()) {
      await handleReplayBudgetExhausted({
        runId,
        workflowName,
        requestId,
        attempt: metadata.attempt,
        limitMs: replayBudget.configuredLimitMs,
        slotSnapshot: slotSnapshot(),
        runSpecVersion: workflowRun?.specVersion
      });
      return;
    }
    if (Date.now() - invocationStartTime >= noInlineReplayAfterMs) {
      runtimeLogger.info("V2 timeout reached, re-scheduling workflow", {
        workflowRunId: runId,
        loopIteration,
        elapsedMs: Date.now() - invocationStartTime
      });
      await queueMessage(world, getWorkflowQueueName(workflowName, namespace), {
        runId,
        traceCarrier: await nextTraceCarrier(),
        requestedAt: /* @__PURE__ */ new Date(),
        runSpecVersion
      });
      return;
    }
    let replayStart = 0;
    let servedByRetainedSession = false;
    try {
      if (useQuickJSVm(workflowRun)) {
        runtimeLogger.debug("Using QuickJS VM engine", {
          workflowRunId: runId,
          loopIteration
        });
        await awaitRunReady();
        if (eventLog.type === "loadAfter") {
          appendEventLog(eventLog, await loadWorkflowRunEvents(runId, eventLog.cursor));
          eventLog = { ...eventLog, type: "ready" };
        }
        const { runWorkflowWithQuickJS } = await import("./quickjs-entrypoint-3EUXWNSC.mjs");
        const quickjsResult = await runWorkflowWithQuickJS({
          workflowCode: effectiveWorkflowCode,
          workflowName,
          workflowRun,
          preloadedEvents: eventLog.type === "ready" ? eventLog.events : void 0,
          preloadedEventsComplete: eventLog.type === "ready",
          // Where that log was read to, so the engine reads
          // forward from it and can ask for an inline delta
          // against it.
          preloadedCursor: eventLog.type === "ready" ? eventLog.cursor : void 0,
          runInput,
          parentSpan: span,
          maxEventsLimit,
          namespace,
          nextTraceCarrier,
          // Lets the entrypoint recognize itself as the
          // continuation for a specific wait, so a delivery
          // that arrives before its wait elapses re-arms
          // under a fresh key instead of losing the timer.
          waitContinuation,
          // Inline-step ownership plumbing: redeliveries of
          // this message drive crash recovery for steps an
          // earlier invocation claimed inline (see the
          // backstop pass in the entrypoint's loop), and
          // the message id is stamped as `ownerMessageId`
          // on inline lazy step claims so wake replays
          // defer to the in-flight body instead of
          // requeueing the step.
          deliveryAttempt: metadata.attempt,
          ownerMessageId: metadata.messageId,
          requestId
        });
        if (quickjsResult?.timeoutSeconds !== void 0) {
          return await reinvoke(quickjsResult.timeoutSeconds);
        }
        return;
      }
      if (eventLog.type !== "ready") {
        eventLogFromInlineDelta = false;
        const page = await loadWorkflowRunEvents(runId, eventLog.type === "loadAfter" ? eventLog.cursor : void 0);
        if (eventLog.type === "loadAfter") {
          appendEventLog(eventLog, page);
          eventLog = { ...eventLog, type: "ready" };
        } else {
          eventLog = {
            ...page,
            type: "ready"
          };
        }
      }
      assert(eventLog.type === "ready");
      reportPreconditionRestartReload(eventLog.events);
      if (hasRecordedTerminalRunEvent(eventLog.events, runId)) {
        return;
      }
      const now = Date.now();
      const completedWaitIds = new Set(eventLog.events.filter((e) => e.eventType === "wait_completed").map((e) => e.correlationId));
      const waitsToComplete = eventLog.events.filter((e) => e.eventType === "wait_created" && e.correlationId !== void 0 && !completedWaitIds.has(e.correlationId) && now >= e.eventData.resumeAt.getTime()).map((e) => ({
        eventType: "wait_completed",
        specVersion: SPEC8_EVENT_SPEC_VERSION,
        correlationId: e.correlationId,
        eventData: {
          resumeAt: e.eventData.resumeAt
        }
      }));
      for (const waitEvent of waitsToComplete) {
        try {
          const created = await createEvent(waitEvent, {
            requestId
          });
          absorbSkippedSlotReport(eventLog.events, created);
        } catch (err) {
          if (EntityConflictError.is(err)) {
            runtimeLogger.info("Wait already completed, skipping", {
              workflowRunId: runId,
              correlationId: waitEvent.correlationId
            });
            continue;
          }
          throw err;
        }
      }
      assert(eventLog.type === "ready");
      const completedWaitIdsAfterWrites = new Set(eventLog.events.filter((e) => e.eventType === "wait_completed").map((e) => e.correlationId));
      const missingWaitCompletions = waitsToComplete.filter((waitEvent) => !completedWaitIdsAfterWrites.has(waitEvent.correlationId));
      if (missingWaitCompletions.length > 0) {
        eventLogFromInlineDelta = false;
        if (eventLog.cursor) {
          const page = await loadWorkflowRunEvents(runId, eventLog.cursor);
          const completedWaitIdsAfterCursor = new Set(page.events.filter((e) => e.eventType === "wait_completed").map((e) => e.correlationId));
          const sawAllWaitCompletions = missingWaitCompletions.every((waitEvent) => completedWaitIdsAfterCursor.has(waitEvent.correlationId));
          if (sawAllWaitCompletions) {
            appendEventLog(eventLog, page);
          } else {
            eventLog = {
              ...await loadWorkflowRunEvents(runId),
              type: "ready"
            };
          }
        } else {
          eventLog = {
            ...await loadWorkflowRunEvents(runId),
            type: "ready"
          };
        }
      }
      const settled = await settleEventSlotGap(runId, {
        events: eventLog.events,
        cursor: eventLog.cursor
      });
      eventLog = {
        ...settled.log,
        type: "ready"
      };
      if (settled.gap !== void 0) {
        throw new CorruptedEventLogError(`Event log for run ${runId} has a hole at slot ${settled.gap.firstMissingSlot}: ${settled.gap.missingCount} of the ${settled.gap.maxSlot} slots up to the log's maximum hold no event.`);
      }
      if (hasRecordedTerminalRunEvent(eventLog.events, runId)) {
        return;
      }
      if (maxEventsLimit !== void 0) {
        const workflowEventCount = eventLog.events.reduce((n, e) => isSealedNoopEvent(e) ? n : n + 1, 0);
        if (workflowEventCount >= maxEventsLimit) {
          throw new MaxEventsExceededError(workflowEventCount, maxEventsLimit);
        }
        maybeWarnApproachingEventLimit({
          runId,
          workflowName,
          eventCount: workflowEventCount,
          limit: maxEventsLimit,
          isQuickJS: false
        });
      }
      invocationStartedClean ??= eventLog.events.every((e) => e.eventType === "run_created" || e.eventType === "run_started" || e.eventType === "attr_set" || isSealedNoopEvent(e));
      runtimeLogger.debug("Starting workflow execution", {
        workflowRunId: runId,
        loopIteration,
        eventCount: eventLog.events.length,
        executionMode: retainedSession ? "retained" : "replay"
      });
      replayStart = Date.now();
      if (resumeTracking) {
        resumeTracking.replayStartedAtMs ??= replayStart;
      }
      const replayPayloadCache2 = startReplayPayloadCache(workflowRun);
      assert(replayPayloadCache2, "Node workflow replay requires payload preparation");
      const payloadPrewarm = replayPayloadCache2.prewarm(workflowRun, eventLog.events);
      let workflowResult = retainedSession ? await resumeWorkflow(retainedSession, eventLog.events) : { type: "replay" };
      servedByRetainedSession = retainedSession !== null && workflowResult.type !== "replay";
      if (workflowResult.type === "replay") {
        retainedSession = null;
        const compiled = startWorkflowCompile(workflowRun);
        assert(compiled || dynamicWorkflowScripts, "Node workflow replay requires compiled scripts");
        workflowResult = await replayWorkflow({
          workflowCode: effectiveWorkflowCode,
          workflowRun,
          events: eventLog.events,
          encryptionKey: await encryptionKey.value,
          replayPayloadCache: replayPayloadCache2,
          ...compiled ?? dynamicWorkflowScripts ? {
            compiledWorkflowScripts: await (compiled ?? dynamicWorkflowScripts)
          } : {},
          // Turbo: the end-of-run drain inside workflow
          // execution commits fire-and-forget `*_created`
          // events before the terminal `awaitRunReady()` below.
          drainPendingQueue: pendingQueueDrain(world, runReadyBarrier, inlineStepsInFlight.ids),
          worldCapabilities: world.capabilities,
          // `start({ experimental_hook })` runs: the body's createHook with the start
          // token binds to the Hook the admission created. Undefined for
          // every other run.
          startHook: resolveRunStartHook({
            events: eventLog.events,
            workflowRun,
            runInput
          })
        });
      }
      await payloadPrewarm;
      if (workflowResult.type === "suspended") {
        retainedSession = workflowResult.session;
        throw workflowResult.suspension;
      }
      const result = workflowResult.output;
      runtimeLogger.debug("Workflow execution completed", {
        workflowRunId: runId,
        loopIteration,
        replayMs: Date.now() - replayStart,
        executionMode: retainedSession ? "retained" : "replay"
      });
      replayRecoveryReporter.activate();
      try {
        await awaitRunReady();
        await createEvent({
          eventType: "run_completed",
          specVersion: SPEC8_EVENT_SPEC_VERSION,
          eventData: { output: result }
        }, { requestId });
      } catch (err) {
        if (EntityConflictError.is(err) || RunExpiredError.is(err)) {
          runtimeLogger.info("Tried completing workflow run, but run has already finished.", { workflowRunId: runId, message: err.message });
          return;
        }
        throw err;
      }
      await afterRunCompleted(world, workflowRun ?? runId, workflowName);
      span?.setAttributes({
        ...WorkflowRunStatus("completed")
      });
      await settleInlineStepsAfterTerminal("run_completed");
      return;
    } catch (err) {
      if (WorkflowSuspension.is(err)) {
        replayRecoveryReporter.activate();
        const suspendedAtMs = Date.now();
        const replayDurationMs = suspendedAtMs - replayStart;
        if (resumeTracking && err.stepCount > 0) {
          resumeTracking.nextStepEncounteredAtMs ??= suspendedAtMs;
        }
        runtimeLogger.debug("Workflow suspended", {
          workflowRunId: runId,
          loopIteration,
          replayMs: replayDurationMs,
          steps: err.stepCount,
          hooks: err.hookCount,
          waits: err.waitCount
        });
        const suspensionMessage = buildWorkflowSuspensionMessage(err.stepCount, err.hookCount, err.waitCount);
        if (suspensionMessage) {
          runtimeLogger.debug(suspensionMessage);
        }
        const suspensionStart = Date.now();
        assert(eventLog.type === "ready", "Workflow suspended before its event log was loaded");
        let suspensionResult;
        try {
          suspensionResult = await handleSuspension({
            suspension: err,
            world,
            run: workflowRun,
            span,
            requestId,
            eventLog,
            runReadyBarrier,
            replayRecoveryReporter,
            forceClaimVictimWakes,
            // Lets the batched fan-out publish each eagerly
            // created step's execution message after its
            // chunk commits. Steps queued there are reported
            // back in `queuedStepCorrelationIds` and skipped
            // by the dispatch pass below.
            stepDispatch: {
              queueName: getWorkflowQueueName(workflowName, namespace),
              getTraceCarrier: nextTraceCarrier
            },
            // Inline pre-claims: lets the batched fan-out
            // fold the lazy-inline steps' step_created +
            // step_started pairs (stamped with this
            // message's ownership) into the one commit, so
            // the bodies below start straight off it. See
            // SuspensionHandlerResult.inlineClaims.
            ownerMessageId: metadata.messageId,
            // Let the fold return once the pair chunk has
            // committed: trailing chunks and the per-chunk
            // step-message publishes ride
            // `deferredBatchWork`, which this invocation
            // joins before it can ack (below, next to the
            // dispatch join), so the durability contract
            // is unchanged while the bodies start earlier.
            allowDeferredBatchWork: true,
            // Steps still running inline from an earlier pass: their own
            // executions write their events.
            inFlightStepCorrelationIds: inlineStepsInFlight.ids
          });
          if (suspensionResult.inlineSlotsHeldBack > 0) {
            inlineSlotsHeldBack += suspensionResult.inlineSlotsHeldBack;
            span?.setAttributes(WorkflowInlineSlotsHeldBack(inlineSlotsHeldBack));
          }
        } catch (suspensionError) {
          if (PreconditionFailedError.is(suspensionError)) {
            if (restartReplayInProcess("suspension-create", suspensionError)) {
              continue;
            }
            const escalation = await reinvokeAfterStaleRejection("suspension-create", suspensionError);
            if (escalation.reinvoked)
              return escalation.result;
            throw escalation.error;
          }
          if (!FatalError.is(suspensionError)) {
            throw suspensionError;
          }
          const errorCode = classifyRunError(suspensionError);
          runtimeLogger.error("Non-retryable error while committing workflow suspension; failing run", {
            workflowRunId: runId,
            errorCode,
            errorName: suspensionError.name,
            errorMessage: suspensionError.message
          });
          let failureKey;
          let dehydratedError;
          try {
            await awaitRunReady();
            failureKey = await encryptionKey.value;
            dehydratedError = await dehydrateRunError(suspensionError, runId, failureKey, globalThis, (workflowRun?.specVersion ?? 0) >= SPEC_VERSION_SUPPORTS_COMPRESSION);
            await createEvent({
              eventType: "run_failed",
              specVersion: SPEC8_EVENT_SPEC_VERSION,
              eventData: {
                error: dehydratedError,
                errorCode
              }
            }, { requestId });
          } catch (failErr) {
            if (EntityConflictError.is(failErr) || RunExpiredError.is(failErr)) {
              runtimeLogger.info("Tried failing workflow run, but run has already finished.", {
                workflowRunId: runId,
                message: failErr.message
              });
              return;
            }
            throw failErr;
          }
          await afterRunFailed(world, workflowRun ?? runId, workflowName, dehydratedError, failureKey, errorCode);
          span?.setAttributes({
            ...WorkflowRunStatus("failed"),
            ...WorkflowErrorCode(errorCode),
            ...WorkflowErrorName(suspensionError.name),
            ...WorkflowErrorMessage(suspensionError.message),
            ...ErrorType(suspensionError.name)
          });
          await settleInlineStepsAfterTerminal("run_failed");
          return;
        }
        const openHookWait = once(() => {
          assert(eventLog.type === "ready");
          return openHookAndWaitState(eventLog.events);
        });
        const retentionDecision = retainedSession ? getRetentionDecision({
          suspension: err,
          serializationBlockerCount: suspensionResult.serializationBlockerCount,
          // This suspension committed the event a hook's
          // own awaiter is parked on; the continuation
          // below drives the next iteration in-process.
          hookContinuation: suspensionResult.hasAwaitedHookCreation || suspensionResult.hasHookConflict,
          invocationContinuation: activity !== void 0
        }) : void 0;
        if (retentionDecision?.retain === false) {
          retainedSession = null;
        }
        if (suspensionResult.hasAttributeEvents && preStepBlockingBeforeAttrMs === void 0) {
          preStepBlockingBeforeAttrMs = preStepBlockingMs;
        }
        preStepBlockingMs += suspensionResult.hookCreationMs;
        runtimeLogger.debug("Suspension handled", {
          workflowRunId: runId,
          suspensionMs: Date.now() - suspensionStart,
          pendingSteps: suspensionResult.pendingSteps.length,
          timeoutSeconds: suspensionResult.waitTimeout?.seconds,
          hasHookConflict: suspensionResult.hasHookConflict,
          hasAwaitedHookCreation: suspensionResult.hasAwaitedHookCreation,
          hasAttributeEvents: suspensionResult.hasAttributeEvents,
          ...retentionDecision ? {
            workflowVmRetention: retentionDecision.retain ? "retained" : "replay"
          } : {},
          ...retentionDecision?.retain === false ? {
            workflowVmRetentionReason: retentionDecision.reason
          } : {},
          ...suspensionResult.serializationBlockerCount > 0 ? serializationBlockerLogMetadata(suspensionResult.serializationBlockers, suspensionResult.serializationBlockerCount) : {}
        });
        const continueOverHookWrite = (hookIds, settles, options) => {
          const coldReplay = !retainedSession && options?.allowColdReplay === true;
          if (!retainedSession && !coldReplay)
            return false;
          const fresh = hookIds.filter((id) => !continuedHookIds.has(id));
          if (fresh.length === 0)
            return false;
          for (const id of fresh) {
            continuedHookIds.add(id);
          }
          const resumeWithoutRead = !coldReplay && suspensionResult.eventLogCarriedForward && !openHookWait.value.openWait;
          if (!resumeWithoutRead) {
            assert(eventLog.type === "ready");
            eventLog = nextEventLogLoad(eventLog);
          }
          runtimeLogger.debug("Continuing over a hook write in-process", {
            workflowRunId: runId,
            loopIteration,
            settles,
            hookIds: fresh,
            carriedForward: suspensionResult.eventLogCarriedForward,
            readBeforeResume: !resumeWithoutRead,
            coldReplay
          });
          span?.setAttributes({
            "workflow.hook_write_continuations": continuedHookIds.size
          });
          return true;
        };
        if (suspensionResult.hasHookConflict) {
          await suspensionResult.deferredBatchWork;
          if (continueOverHookWrite(suspensionResult.hookConflictCorrelationIds, "hook_conflict")) {
            continue;
          }
          if ([...suspensionResult.inlineClaims.values()].some((claim) => claim.owned)) {
            eventLog = nextEventLogLoad(eventLog);
            continue;
          }
          return await reinvoke(0);
        }
        if (suspensionResult.hasAttributeEvents) {
          eventLog = nextEventLogLoad(eventLog);
          continue;
        }
        if (suspensionResult.failedStepCorrelationIds.size > 0) {
          await suspensionResult.deferredBatchWork;
          retainedSession = null;
          eventLog = nextEventLogLoad(eventLog);
          continue;
        }
        const pendingSteps = suspensionResult.pendingSteps;
        if (eventLogFromInlineDelta && suspensionResult.waitTimeout !== void 0 && pendingSteps.length === 0 && !suspensionResult.hasAwaitedHookCreation && openHookWait.value.openWait) {
          runtimeLogger.debug("Re-reading the event log before parking on a wait over an inline delta", {
            workflowRunId: runId,
            loopIteration,
            waitCorrelationId: suspensionResult.waitTimeout.correlationId
          });
          span?.setAttributes({
            "workflow.wait_park_reread": true
          });
          eventLog = nextEventLogLoad(eventLog);
          continue;
        }
        const lazyInlineSteps = suspensionResult.lazyInlineSteps;
        const inlineCorrelationIds = new Set(lazyInlineSteps.map((s) => s.correlationId));
        const traceCarrier = await nextTraceCarrier();
        const dispatches = [];
        const dispatchNowMs = Date.now();
        const ownedRecoverySteps = [];
        let backstopWakesArmed = 0;
        let republishesSkipped = 0;
        for (const correlationId of suspensionResult.queuedStepCorrelationIds) {
          publishedStepCorrelationIds.add(correlationId);
        }
        let handOffResumeTiming = resumeTracking !== void 0 && lazyInlineSteps.length === 0 && !pendingSteps.some((step) => !inlineCorrelationIds.has(step.correlationId) && isStepOwnershipActive(step) && step.ownerMessageId === metadata.messageId);
        for (const step of pendingSteps) {
          if (inlineCorrelationIds.has(step.correlationId)) {
            continue;
          }
          if (suspensionResult.queuedStepCorrelationIds.has(step.correlationId)) {
            continue;
          }
          const ownershipActive = isStepOwnershipActive(step);
          if (ownershipActive && step.ownerMessageId === metadata.messageId) {
            ownedRecoverySteps.push(step);
            continue;
          }
          const backstopDelaySeconds = ownershipActive ? stepLeaseRemainingSeconds(step, dispatchNowMs) : 0;
          if (backstopDelaySeconds > 0) {
            backstopWakesArmed++;
            runtimeLogger.debug("Pending step is inline-owned by a live invocation; ensuring delayed backstop wake instead of immediate requeue", {
              workflowRunId: runId,
              stepId: step.correlationId,
              ownerMessageId: step.ownerMessageId,
              backstopDelaySeconds
            });
            dispatches.push(queueMessage(world, getWorkflowQueueName(workflowName, namespace), {
              runId,
              traceCarrier,
              requestedAt: /* @__PURE__ */ new Date(),
              runSpecVersion
            }, {
              delaySeconds: backstopDelaySeconds,
              idempotencyKey: backstopIdempotencyKey(step)
            }));
            continue;
          }
          if (publishedStepCorrelationIds.has(step.correlationId) && step.sawRetrying !== true) {
            republishesSkipped++;
            continue;
          }
          publishedStepCorrelationIds.add(step.correlationId);
          const stepResumeTiming = handOffResumeTiming ? resumeTimingForMessage(resumeTracking) : void 0;
          if (stepResumeTiming) {
            handOffResumeTiming = false;
            resumeTracking = void 0;
          }
          dispatches.push(queueMessage(world, getWorkflowQueueName(workflowName, namespace), {
            runId,
            stepId: step.correlationId,
            stepName: step.stepName,
            traceCarrier,
            requestedAt: /* @__PURE__ */ new Date(),
            // Immutable run identity so the consumer can
            // start the step without a blocking runs.get
            // — see RunDispatchContextSchema.
            runContext: runDispatchContext(workflowRun),
            ...stepResumeTiming ? { hookResumeTiming: stepResumeTiming } : {}
          }, {
            // Step-identity-scoped: dedupes against every
            // other dispatch of THIS step (concurrent
            // handlers, crash-recovery re-dispatch, the
            // suspension handler's batched publish)
            // without absorbing a dispatch of a different
            // step under a reassigned correlation id.
            // See stepDispatchIdempotencyKey.
            idempotencyKey: stepDispatchIdempotencyKey(step.correlationId, step.stepName)
          }));
        }
        if (suspensionResult.waitTimeout) {
          const waitAttempt = waitContinuation?.correlationId === suspensionResult.waitTimeout.correlationId ? waitContinuation.attempt + 1 : 0;
          dispatches.push(queueMessage(world, getWorkflowQueueName(workflowName, namespace), {
            runId,
            traceCarrier,
            requestedAt: /* @__PURE__ */ new Date(),
            runSpecVersion,
            waitContinuation: {
              correlationId: suspensionResult.waitTimeout.correlationId,
              attempt: waitAttempt
            }
          }, getWaitContinuationDispatch(suspensionResult.waitTimeout.seconds, suspensionResult.waitTimeout.correlationId, Date.now(), waitAttempt)));
        }
        const dispatchesSettled = Promise.all(dispatches);
        dispatchesSettled.catch(() => {
        });
        const inlineExecutions = [
          ...lazyInlineSteps.map((s) => {
            const claim = suspensionResult.inlineClaims.get(s.correlationId);
            return claim ? {
              correlationId: s.correlationId,
              stepName: s.stepName,
              preclaimedStart: claim
            } : {
              correlationId: s.correlationId,
              stepName: s.stepName,
              lazyStepInput: s.dehydratedInput
            };
          }),
          ...ownedRecoverySteps.map((s) => ({
            correlationId: s.correlationId,
            stepName: s.stepName
          }))
        ];
        if (backstopWakesArmed > 0 || ownedRecoverySteps.length > 0 || republishesSkipped > 0) {
          span?.setAttributes({
            ...ownedRecoverySteps.length > 0 ? WorkflowOwnedRecoverySteps(ownedRecoverySteps.length) : {},
            ...backstopWakesArmed > 0 ? WorkflowBackstopWakesArmed(backstopWakesArmed) : {},
            ...republishesSkipped > 0 ? WorkflowDispatchRepublishSkipped(republishesSkipped) : {}
          });
        }
        if (republishesSkipped > 0) {
          runtimeLogger.debug("Skipped re-publishing step messages this invocation already published on an earlier replay pass", {
            workflowRunId: runId,
            loopIteration,
            republishesSkipped
          });
        }
        if (ownedRecoverySteps.length > 0) {
          runtimeLogger.warn("Re-executing inline steps owned by this queue message \u2014 a previous delivery crashed mid-body and this redelivery is recovering them", {
            workflowRunId: runId,
            stepIds: ownedRecoverySteps.map((s) => s.correlationId)
          });
        }
        if (suspensionResult.hasAwaitedHookCreation) {
          await Promise.all([
            dispatchesSettled,
            suspensionResult.deferredBatchWork
          ]);
          if (continueOverHookWrite(
            suspensionResult.awaitedHookCorrelationIds,
            "hook_created",
            // With bodies to hold back, a cold replay beats
            // running them first even with no session to
            // resume: one of them may be waiting on work the
            // settled awaiter starts, which running it first
            // would stall until this invocation's inline
            // budget ran out. See `allowColdReplay`.
            { allowColdReplay: lazyInlineSteps.length > 0 }
          )) {
            continue;
          }
          if (inlineExecutions.length === 0 && inlineStepsInFlight.size === 0) {
            return await reinvoke(0);
          }
        }
        if (inlineExecutions.length === 0 && inlineStepsInFlight.size === 0) {
          await Promise.all([
            dispatchesSettled,
            suspensionResult.deferredBatchWork
          ]);
          if (activity && Date.now() - invocationStartTime < noInlineReplayAfterMs && await activity.waitForActivity(invocationRevision)) {
            eventLog = nextEventLogLoad(eventLog);
            continue;
          }
          return;
        }
        const openHookWaitState = openHookWait.value;
        const waitDueThisInvocation = hasOpenWaitDueBy(openHookWaitState, openWaitDueDeadlineMs) || suspensionResult.waitTimeout !== void 0 && !(suspensionResult.waitTimeout.resumeAtMs > openWaitDueDeadlineMs);
        const requestInlineDelta = inlineStepsInFlight.size === 0 && typeof eventLog.cursor === "string" && err.stepCount === 1 && pendingSteps.length === 1 && lazyInlineSteps.length === 1 && ownedRecoverySteps.length === 0 && !waitDueThisInvocation;
        if (requestInlineDelta && (openHookWaitState.openWait || suspensionResult.waitTimeout !== void 0)) {
          span?.setAttributes({
            "workflow.inline_delta_over_pending_wait": true
          });
        }
        const outOfBandObservation = lazyInlineSteps.length > 0 ? observeOutOfBandWriters({
          items: err.items,
          observedHookIds: err.observedHookIds,
          selfExecutedStepIds: /* @__PURE__ */ new Set([
            ...inlineStepsInFlight.ids,
            ...inlineCorrelationIds,
            ...ownedRecoverySteps.map((s) => s.correlationId)
          ]),
          waitDue: waitDueThisInvocation
        }) : void 0;
        if (outOfBandObservation) {
          if (outOfBandObservation.inert) {
            outOfBandBoundaries.inert++;
          } else {
            if (outOfBandObservation.observedHookCount > 0) {
              outOfBandBoundaries.observedHook++;
            }
            if (outOfBandObservation.unknownHookCount > 0) {
              outOfBandBoundaries.unknownHook++;
            }
            if (outOfBandObservation.abortSignalHookCount > 0) {
              outOfBandBoundaries.abortSignal++;
            }
            if (outOfBandObservation.systemHookCount > 0) {
              outOfBandBoundaries.systemHook++;
            }
            if (outOfBandObservation.externalStepCount > 0) {
              outOfBandBoundaries.externalStep++;
            }
            if (outOfBandObservation.waitDue) {
              outOfBandBoundaries.waitDue++;
            }
          }
          span?.setAttributes({
            "workflow.out_of_band.inert_boundaries": outOfBandBoundaries.inert,
            "workflow.out_of_band.observed_hook_boundaries": outOfBandBoundaries.observedHook,
            "workflow.out_of_band.unknown_hook_boundaries": outOfBandBoundaries.unknownHook,
            "workflow.out_of_band.abort_signal_boundaries": outOfBandBoundaries.abortSignal,
            "workflow.out_of_band.system_hook_boundaries": outOfBandBoundaries.systemHook,
            "workflow.out_of_band.external_step_boundaries": outOfBandBoundaries.externalStep,
            "workflow.out_of_band.wait_due_boundaries": outOfBandBoundaries.waitDue
          });
        }
        const suppressOptimisticStart = openHookWaitState.openHook || err.hookCount > 0 || suspensionResult.hasHookEvents;
        const forceOptimisticStart = turbo && !suspensionResult.hasAttributeEvents && !suspensionResult.waitTimeout && !suspensionResult.hasHookEvents && !suspensionResult.hasAwaitedHookCreation && !openHookWaitState.openHook && !openHookWaitState.openWait;
        const latencyTracking = computeStepLatencyTracking({
          events: eventLog.events,
          invocationStartedClean: invocationStartedClean === true,
          runCreatedAtMs: runIdCreatedAt(runId) ?? (turbo ? void 0 : +workflowRun.createdAt),
          runStartedReceivedAtMs,
          replayMs: replayDurationMs,
          preStepBlockingMs,
          preStepBlockingBeforeAttrMs,
          // This suspension's own hook/wait writes are not in
          // the loaded event log yet, so report them explicitly.
          suspensionHasWaits: err.waitCount > 0 || suspensionResult.waitTimeout !== void 0,
          suspensionCreatedHooks: err.hookCount > 0 || suspensionResult.hasHookEvents,
          turbo,
          retained: servedByRetainedSession
        });
        const batchResumeTracking = resumeTracking;
        resumeTracking = void 0;
        replayBudget.pause();
        let batchSteps = [];
        const stepResults = [];
        let roundSettled = [];
        const stepExecutionPromises = inlineExecutions.map((s, stepIndex) => {
          let markStartSettled;
          const startSettled = new Promise((resolve) => {
            markStartSettled = resolve;
          });
          const run = () => {
            assert(eventLog.type === "ready");
            return executeStep({
              world,
              workflowRunId: runId,
              workflowDeploymentId: workflowRun.deploymentId,
              workflowName,
              workflowStartedAt,
              requestId,
              rootRunId: rootRunIdFrom(workflowRun.attributes, runId),
              stepId: s.correlationId,
              stepName: s.stepName,
              runSpecVersion: workflowRun.specVersion,
              // Attempt number = prior step_started count + 1
              // (this execution's start), counting only THIS
              // message's own starts: the owned-recovery
              // ceiling bounds how many times this owning
              // message re-runs a step it crashed/timed out
              // on, and each of those (re)starts stamps
              // metadata.messageId. Starts written by racing
              // invocations (stale/wake replays, a step
              // message dispatched off a lost create-claim)
              // carry other IDs (or none) and must not
              // count, or the ceiling falsely exhausts a
              // healthy step (see countStepStartedEvents).
              // A lazy step is brand-new by construction (it
              // enters the batch only when it has no
              // step_created yet), so it has zero prior
              // starts and is always attempt 1, so skip the
              // log scan entirely. Only an owned-recovery
              // re-run can have prior starts, and that path
              // is uncommon, so reserve the O(n) scan for it
              // rather than walking the growing log for
              // every inline step (which would be O(n²)
              // across a long sequential workflow).
              authoritativeAttempt: s.lazyStepInput !== void 0 || s.preclaimedStart !== void 0 ? 1 : countStepStartedEvents(eventLog.events, s.correlationId, {
                type: "ownedBy",
                messageId: metadata.messageId
              }) + 1,
              // Lazy inline start: send the deferred step's
              // input on step_started so the world creates
              // the step on the fly. Absent for
              // owned-recovery steps, whose input hydrates
              // from the existing step entity, and for
              // pre-claimed steps, whose pair already
              // carried it.
              stateContext: replayPayloadCache?.stateContext,
              lazyStepInput: s.lazyStepInput,
              // Pre-claimed inline start: the suspension
              // batch settled this step's create + claim;
              // the executor runs (or skips) the body off
              // that verdict with no start write of its own.
              preclaimedStart: s.preclaimedStart,
              // Inline ownership: stamp (or re-stamp) this
              // invocation's queue message ID on the
              // step_started, so wake replays see the body
              // as in flight here and suppress the
              // immediate requeue (workflow#2780).
              ownerMessageId: metadata.messageId,
              // Turbo: force optimistic start and hold the
              // lazy step_started until the backgrounded
              // run_started lands (the body still runs
              // immediately). Both are undefined/false
              // outside turbo.
              forceOptimisticStart,
              // Guard-enforced batches with an open hook
              // await the claim before running the body, so
              // a 412-fenced step never executes user code.
              // See suppressOptimisticStart above.
              suppressOptimisticStart,
              runReadyBarrier,
              ...stepIndex === 0 && (s.lazyStepInput !== void 0 || s.preclaimedStart !== void 0) && latencyTracking ? { latencyTracking } : {},
              ...batchResumeTracking ? { resumeTracking: batchResumeTracking } : {},
              ...requestInlineDelta && eventLog.cursor ? {
                inlineDeltaSinceCursor: eventLog.cursor
              } : {},
              replayRecoveryReporter,
              onStartSettled: markStartSettled
            });
          };
          inFlightOwnedSteps.add(s.correlationId);
          const isFreshClaim = s.lazyStepInput !== void 0 || s.preclaimedStart !== void 0;
          const executed = runStepSingleFlight(runId, s.correlationId, run, {
            logLevel: isFreshClaim ? "debug" : "warn",
            // A `retry` is published under the step's dispatch key
            // (publishInlineRetries), or the delivery ends without it.
            retryPublishedUnderDispatchKeyAfter: inlineRetryPublications.track(s.correlationId)
          });
          const tracked = executed.finally(() => inFlightOwnedSteps.delete(s.correlationId));
          inlineStepsInFlight.track({ correlationId: s.correlationId, stepName: s.stepName }, tracked, startSettled);
          return tracked;
        });
        for (const promise of stepExecutionPromises) {
          promise.catch(() => {
          });
        }
        try {
          try {
            await Promise.all([
              dispatchesSettled,
              suspensionResult.deferredBatchWork
            ]);
          } catch (dispatchErr) {
            roundSettled = await inlineStepsInFlight.settleAll();
            throw dispatchErr;
          }
          const round = await inlineStepsInFlight.settle(isEarlyAdvanceOutcome);
          if (round.early) {
            runtimeLogger.debug("Inline step settled; replaying while sibling inline steps run", {
              workflowRunId: runId,
              loopIteration,
              settled: round.settled.length,
              running: inlineStepsInFlight.size
            });
            span?.setAttributes(WorkflowInlineEarlyAdvances(++inlineEarlyAdvances));
            eventLog = nextEventLogLoad(eventLog);
            continue;
          }
          roundSettled = round.settled;
          batchSteps = round.settled.map((settled) => settled.step);
          const rejection = roundRejection(round.settled.map((settled) => settled.outcome));
          if (rejection)
            throw rejection.reason;
          for (const { outcome } of round.settled) {
            stepResults.push(outcome.value);
          }
        } catch (stepErr) {
          if (PreconditionFailedError.is(stepErr)) {
            const settled = roundSettled.map((settled2) => settled2.outcome);
            await publishInlineRetries(inlineRetries(roundSettled));
            const siblingWrote = settled.some((outcome) => outcome.status === "fulfilled" && (outcome.value.type === "completed" || outcome.value.type === "failed" || outcome.value.type === "retry"));
            if (restartReplayInProcess("inline-claim", stepErr, {
              allowDelta: !siblingWrote
            })) {
              continue;
            }
            const escalation = await reinvokeAfterStaleRejection("inline-claim", stepErr);
            if (escalation.reinvoked)
              return escalation.result;
            throw escalation.error;
          }
          throw stepErr;
        } finally {
          replayBudget.resume();
        }
        const inlineAction = await actOnInlineOutcomes(batchSteps, stepResults);
        if (inlineAction.done)
          return inlineAction.value;
        if (batchSteps.length === 1) {
          const only = stepResults[0];
          if (only.type === "completed" && only.inlineDelta) {
            appendEventLog(eventLog, only.inlineDelta);
            eventLogFromInlineDelta = !only.inlineDelta.hasMore;
            eventLog = only.inlineDelta.hasMore ? nextEventLogLoad(eventLog) : { ...eventLog, type: "ready" };
            continue;
          }
        }
        eventLog = nextEventLogLoad(eventLog);
      } else {
        let terminalError = err;
        if (PreconditionFailedError.is(err)) {
          if (restartReplayInProcess("replay-write", err)) {
            continue;
          }
          const escalation = await reinvokeAfterStaleRejection("replay-write", err);
          if (escalation.reinvoked)
            return escalation.result;
          terminalError = escalation.error;
        }
        if (isRetryableWorldError(err)) {
          runLogger.warn("Transient world error during replay; redelivering via queue instead of failing the run", {
            errorName: err instanceof Error ? err.name : "UnknownError",
            errorMessage: err instanceof Error ? err.message : String(err),
            deliveryAttempt: metadata.attempt
          });
          throw err;
        }
        let replayDivergenceCountForFailure;
        let divergenceFields = {};
        if (ReplayDivergenceError.is(err)) {
          const divergenceCount = (replayDivergence?.count ?? 0) + 1;
          const maxRecoveryReplays = getReplayDivergenceMaxRetries();
          const divergenceEventIds = [
            ...replayDivergence?.eventIds ?? (replayDivergence ? [replayDivergence.eventId] : []),
            err.eventId
          ].slice(-(maxRecoveryReplays + 1));
          divergenceFields = {
            errorCode: RUN_ERROR_CODES.REPLAY_DIVERGENCE,
            divergenceEventId: err.eventId,
            priorDivergenceEventId: replayDivergence?.eventId,
            divergenceEventIds,
            divergenceCount,
            deliveryAttempt: metadata.attempt,
            maxRecoveryReplays,
            loopIteration,
            servedByRetainedSession,
            eventLogState: eventLog.type,
            eventLogLength: eventLog.type === "loadAll" ? void 0 : eventLog.events.length,
            eventLogLastEventId: eventLog.type === "loadAll" ? void 0 : eventLog.events.at(-1)?.eventId,
            cursor: eventLog.type === "ready" ? eventLog.cursor ?? void 0 : eventLog.type === "loadAfter" ? eventLog.cursor : void 0,
            hasHookInput: hookInput !== void 0,
            hasWaitContinuation: waitContinuation !== void 0,
            isRecoveryReplay: replayDivergence !== void 0,
            setupSource: resumeTracking?.setupSource
          };
          if (divergenceCount <= maxRecoveryReplays) {
            runLogger.warn("Workflow replay diverged; queueing a recovery replay before declaring the event log corrupted", { ...divergenceFields, errorMessage: err.message });
            await queueMessage(world, getWorkflowQueueName(workflowName, namespace), {
              runId,
              traceCarrier: await nextTraceCarrier(),
              requestedAt: /* @__PURE__ */ new Date(),
              runSpecVersion,
              replayDivergence: {
                eventId: err.eventId,
                count: divergenceCount,
                eventIds: divergenceEventIds
              }
            });
            return;
          }
          replayDivergenceCountForFailure = divergenceCount;
          terminalError = new CorruptedEventLogError(`Workflow replay diverged ${divergenceCount} times after ${maxRecoveryReplays} recovery replays; latest divergent event was ${err.eventId}; divergent event ids: ${divergenceEventIds.join(", ")}. Last divergence: ${err.message}`, { cause: err });
        } else if (replayStart > 0) {
          replayRecoveryReporter.activate();
        }
        if (terminalError instanceof Error) {
          span?.recordException?.(terminalError);
        }
        const normalizedError = await normalizeUnknownError(terminalError);
        const errorName = normalizedError.name || getErrorName(terminalError);
        const errorMessage = normalizedError.message;
        let errorStack = normalizedError.stack || getErrorStack(terminalError);
        if (errorStack) {
          const parsedName = parseWorkflowName(workflowName);
          const filename = parsedName?.moduleSpecifier || workflowName;
          errorStack = remapErrorStack(errorStack, filename, effectiveWorkflowCode);
        }
        const errorCode = classifyRunError(terminalError);
        runtimeLogger.error("Error while running workflow", {
          // Divergence context first so the classified code
          // and name of the terminal error win.
          ...divergenceFields,
          workflowRunId: runId,
          errorCode,
          errorName,
          // This message has no body, so the console
          // renderer promotes `errorStack` into one and
          // shows `errorMessage` on its own row when the
          // throw produced no stack to carry it.
          errorMessage,
          errorStack,
          // Neither of those reaches a wrapped error's
          // reason: `TypeError: fetch failed` carries an
          // empty message by design and a stack of pure
          // `node:internal/` frames, and the world layer's
          // own wrappers name the request that failed
          // rather than what failed about it. Undefined
          // when there is no cause, so the row disappears
          // for an ordinary user throw.
          errorCause: formatErrorCauseChain(terminalError) || void 0
        });
        if (types.isNativeError(terminalError) && errorStack) {
          setErrorStack(terminalError, errorStack);
        }
        let failureKey;
        let dehydratedError;
        try {
          await awaitRunReady();
          failureKey = await encryptionKey.value;
          dehydratedError = await dehydrateRunError(terminalError, runId, failureKey, globalThis, (workflowRun?.specVersion ?? 0) >= SPEC_VERSION_SUPPORTS_COMPRESSION);
          await createEvent({
            eventType: "run_failed",
            specVersion: SPEC8_EVENT_SPEC_VERSION,
            eventData: {
              error: dehydratedError,
              errorCode
            }
          }, {
            requestId,
            ...replayDivergenceCountForFailure !== void 0 ? {
              replayDivergenceCount: replayDivergenceCountForFailure
            } : {}
          });
        } catch (failErr) {
          if (EntityConflictError.is(failErr) || RunExpiredError.is(failErr)) {
            runtimeLogger.info("Tried failing workflow run, but run has already finished.", {
              workflowRunId: runId,
              message: failErr.message
            });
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
        await afterRunFailed(world, workflowRun ?? runId, workflowName, dehydratedError, failureKey, errorCode);
        span?.setAttributes({
          ...WorkflowRunStatus("failed"),
          ...WorkflowErrorCode(errorCode),
          ...WorkflowErrorName(errorName),
          ...WorkflowErrorMessage(errorMessage),
          ...ErrorType(errorName)
        });
        await settleInlineStepsAfterTerminal("run_failed");
        return;
      }
    }
  }
}
var spec8Orchestrator = {
  countsTowardMaxDeliveries: () => true,
  async writeMaxDeliveriesFailure(world, runId, eventData, requestId) {
    const written = await world.events.create(runId, {
      eventType: "run_failed",
      specVersion: SPEC8_EVENT_SPEC_VERSION,
      eventData
    }, { requestId });
    return { run: written?.run };
  },
  runDelivery: runSpec8Delivery
};

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/runtime.js
var spec9OrchestratorModule;
async function orchestratorForSpecVersion(specVersion) {
  if (specVersion < SPEC_VERSION_SINGLE_ORCHESTRATOR)
    return spec8Orchestrator;
  spec9OrchestratorModule ??= import("./delivery-IJS5O5OL.mjs").then((module) => module.spec9Orchestrator, (error) => {
    spec9OrchestratorModule = void 0;
    throw error;
  });
  return spec9OrchestratorModule;
}
function refuseCrossEnvironmentDelivery({ world, runInput, runId, runLogger }) {
  const creatorEnvironment = runInput?.environment;
  if (!creatorEnvironment)
    return false;
  const currentEnvironment = world.getEnvironment?.();
  if (!currentEnvironment || currentEnvironment === creatorEnvironment) {
    return false;
  }
  runLogger.error(`Refusing to run this workflow: it was created in the "${creatorEnvironment}" environment but this deployment runs in "${currentEnvironment}". Executing it here would create a second copy of the same run id in both environments \u2014 one pending forever, one running \u2014 so the queue message is being discarded without executing and without retrying. The client that called start() wrote the run to its own environment but addressed the queue message to a deployment in another one. Check that the environment that client authenticates as (WORKFLOW_VERCEL_ENV for CLI and CI clients, or the OIDC token's environment inside a deployment) matches the environment of the deployment it targets. The run it created is still pending in "${creatorEnvironment}" and will not run.`, {
    workflowRunId: runId,
    creatorEnvironment,
    currentEnvironment,
    pinnedDeploymentId: runInput?.deploymentId
  });
  return true;
}
async function warnOnDeploymentPinningMismatch({ world, runInput, runId, runLogger }) {
  const pinnedDeploymentId = runInput?.deploymentId;
  if (!pinnedDeploymentId)
    return;
  let currentDeploymentId;
  try {
    currentDeploymentId = await world.getDeploymentId();
  } catch {
    return;
  }
  if (!currentDeploymentId || currentDeploymentId === pinnedDeploymentId) {
    return;
  }
  runLogger.error("Queue message was delivered to a deployment it was not pinned to. The run was created targeting a different deployment, so this invocation may be replaying against code the run was not started on. Continuing \u2014 this is expected if the Workflow SDK version changed mid-run in local development, where the deployment id is derived from that version.", {
    workflowRunId: runId,
    pinnedDeploymentId,
    currentDeploymentId
  });
}
function workflowEntrypoint(workflowCode, options) {
  setWorkflowBasePath(options?.basePath);
  const flowRoute = `${options?.basePath ?? ""}${WORKFLOW_FLOW_ROUTE}`;
  const namespace = resolveQueueNamespace(options?.namespace);
  const workflowPrefix = getQueueTopicPrefix("workflow", namespace);
  const handler = (worldHandlers) => worldHandlers.createQueueHandler(workflowPrefix, withRunInputs(worldHandlers)(async (message_, metadata, activity) => {
    const handlerEnteredAtMs = Date.now();
    const healthCheck2 = parseHealthCheckPayload(message_);
    if (healthCheck2) {
      await handleHealthCheckMessage(healthCheck2, worldHandlers.specVersion);
      return;
    }
    const message = WorkflowInvokePayloadSchema.parse(message_);
    const { runId, traceCarrier: incomingTraceCarrier, requestedAt, stepId: incomingStepId, runInput, hookResumeTiming } = message;
    let resumeTracking = resumeTrackingFromMessage(hookResumeTiming, incomingStepId !== void 0 ? "dispatched" : "inline");
    if (resumeTracking && incomingStepId === void 0) {
      resumeTracking.consumerStartedAtMs = handlerEnteredAtMs;
    }
    if (resumeTracking && !Number.isFinite(resumeTracking.consumerStartedAtMs)) {
      resumeTracking = void 0;
    }
    const traceContext = isUsableTraceCarrier(incomingTraceCarrier) ? incomingTraceCarrier : void 0;
    const { requestId } = metadata;
    const workflowName = metadata.queueName.slice(workflowPrefix.length);
    const runLogger = runtimeLogger.forRun(runId, workflowName);
    const runSpec = await resolveRunSpec(message);
    const maxQueueDeliveries = getMaxQueueDeliveries();
    let orchestrator;
    try {
      orchestrator = await orchestratorForSpecVersion(runSpec.specVersion);
    } catch (err) {
      const pastCap = metadata.attempt > maxQueueDeliveries;
      runLogger.error(pastCap ? `Failed to load the orchestrator for spec version ${runSpec.specVersion} after ${metadata.attempt} delivery attempts. The message is being acknowledged, and the run will remain in its current state until manually resolved. This points to a broken deployment bundle.` : `Failed to load the orchestrator for spec version ${runSpec.specVersion}; retrying via queue redelivery (${metadata.attempt}/${maxQueueDeliveries})`, {
        attempt: metadata.attempt,
        specVersion: runSpec.specVersion,
        errorName: err instanceof Error ? err.name : "UnknownError",
        errorMessage: err instanceof Error ? err.message : String(err),
        errorStack: err instanceof Error ? err.stack : void 0
      });
      if (pastCap)
        return;
      throw err;
    }
    if (metadata.attempt > maxQueueDeliveries && orchestrator.countsTowardMaxDeliveries(message)) {
      const maxDeliveriesDescription = describeError(void 0, RUN_ERROR_CODES.MAX_DELIVERIES_EXCEEDED);
      runLogger.error(`Workflow handler exceeded max deliveries (${metadata.attempt}/${maxQueueDeliveries})`, {
        attempt: metadata.attempt,
        errorCode: maxDeliveriesDescription.errorCode,
        errorAttribution: maxDeliveriesDescription.attribution
      });
      let encryptionKey;
      let dehydratedError;
      let failedRun;
      const fenceRefused = new Error(`Max-deliveries failure of run "${runId}" was refused by the in-band fence; redelivering to retry it`);
      try {
        const world = await getWorld();
        const getEncryptionKey = memoizeEncryptionKey(world, runId);
        const err = new FatalError(`Workflow exceeded maximum queue deliveries (${metadata.attempt}/${maxQueueDeliveries})`);
        encryptionKey = await getEncryptionKey();
        dehydratedError = await dehydrateRunError(err, runId, encryptionKey);
        const written = await orchestrator.writeMaxDeliveriesFailure(world, runId, {
          error: dehydratedError,
          errorCode: RUN_ERROR_CODES.MAX_DELIVERIES_EXCEEDED
        }, requestId);
        if (written === "superseded") {
          runLogger.warn("Max-deliveries failure refused by the in-band fence; retrying via queue redelivery", { attempt: metadata.attempt });
          throw fenceRefused;
        }
        failedRun = written.run;
      } catch (err) {
        if (err === fenceRefused)
          throw err;
        if (EntityConflictError.is(err) || RunExpiredError.is(err)) {
          return;
        }
        if (isRetryableWorldError(err)) {
          runLogger.warn("Transient error marking run as failed after max deliveries, retrying via queue redelivery", {
            attempt: metadata.attempt,
            errorName: err instanceof Error ? err.name : "UnknownError",
            errorMessage: err instanceof Error ? err.message : String(err)
          });
          throw err;
        }
        runLogger.error(`Failed to mark run as failed after ${metadata.attempt} delivery attempts. A persistent error is preventing the run from being terminated. The run will remain in its current state until manually resolved. This is most likely due to a persistent outage of the workflow backend or a bug in the workflow runtime and should be reported to the Workflow team.`, {
          attempt: metadata.attempt,
          errorName: err instanceof Error ? err.name : "UnknownError",
          errorMessage: err instanceof Error ? err.message : String(err),
          errorStack: err instanceof Error ? err.stack : void 0
        });
        return;
      }
      await afterRunFailed(await getWorld(), failedRun ?? runId, workflowName, dehydratedError, encryptionKey, RUN_ERROR_CODES.MAX_DELIVERIES_EXCEEDED);
      return;
    }
    const traceMode = getWorkflowTraceMode();
    const nextTraceCarrier = () => getNextTraceCarrier(traceMode, traceContext);
    const spanLinks = await buildInvocationSpanLinks(traceMode, traceContext);
    const replayBudget = new ReplayBudget();
    const parentTraceCarrier = traceMode === "continuous" ? traceContext : void 0;
    const spanKind = await getSpanKind("CONSUMER");
    return await withTraceContext(parentTraceCarrier, async () => {
      return await withWorkflowBaggage({ workflowRunId: runId, workflowName }, async () => {
        const world = await trace("workflow.route.get_world", async () => getWorld());
        if (refuseCrossEnvironmentDelivery({
          world,
          runInput,
          runId,
          runLogger
        })) {
          return;
        }
        await warnOnDeploymentPinningMismatch({
          world,
          runInput,
          runId,
          runLogger
        });
        return trace(`workflow.execute ${workflowDisplayName(workflowName)}`, { kind: spanKind, links: spanLinks }, async (span) => {
          span?.setAttributes({
            ...WorkflowName(workflowName),
            ...WorkflowOperation("execute_v2"),
            ...MessagingSystem("vercel-queue"),
            ...MessagingDestinationName(metadata.queueName),
            ...MessagingMessageId(metadata.messageId),
            ...MessagingOperationType("process"),
            ...getQueueOverhead({ requestedAt }),
            ...WorkflowRunId(runId),
            ...WorkflowTracePropagated(!!traceContext),
            ...WorkflowTraceMode(traceMode),
            // Which orchestrator handles the delivery, and how the
            // queue counts it: a coalesced re-run or a handoff
            // keeps `attempt` and advances `deliveryCount`.
            ...WorkflowRunSpecVersion(runSpec.specVersion),
            ...WorkflowDeliveryAttempt(metadata.attempt),
            ...metadata.deliveryCount !== void 0 ? WorkflowDeliveryCount(metadata.deliveryCount) : {}
          });
          return orchestrator.runDelivery({
            message,
            metadata,
            activity,
            workflowCode,
            namespace,
            world,
            span,
            runLogger,
            workflowName,
            requestId,
            resumeTracking,
            nextTraceCarrier,
            replayBudget,
            prefetchedRun: runSpec.run,
            runSpecVersion: runSpec.specVersion
          });
        });
      });
    });
  }));
  let cachedRoute;
  let invocationCount = 0;
  const entrypointCreatedAt = Date.now();
  const routeModuleBodyInitMs = typeof options?.routeModuleBodyStartedAt === "number" ? entrypointCreatedAt - options.routeModuleBodyStartedAt : void 0;
  return withHealthCheck(async (req) => {
    invocationCount += 1;
    const handlerCached = cachedRoute !== void 0;
    const spanKind = await getSpanKind("SERVER");
    return trace("workflow.route.flow", {
      kind: spanKind,
      attributes: {
        ...WorkflowRouteType("flow"),
        ...FaasInstance(getComputeInstanceId()),
        ...WorkflowRouteHandlerCached(handlerCached),
        ...WorkflowRouteInvocationCount(invocationCount),
        ...WorkflowRouteEntrypointAgeMs(Date.now() - entrypointCreatedAt),
        ...routeModuleBodyInitMs === void 0 ? {} : WorkflowRouteModuleBodyInitMs(routeModuleBodyInitMs),
        ...HttpRequestMethod(req.method),
        ...HttpRoute(flowRoute)
      }
    }, async (span) => {
      if (!cachedRoute) {
        cachedRoute = await trace("workflow.route.init", async () => {
          const worldHandlers = await trace("workflow.route.get_world_handlers", async () => getWorld());
          logQueueAuthSetting(worldHandlers);
          return {
            handler: handler(worldHandlers),
            world: worldHandlers,
            logQueueAuthRefusal: createQueueAuthRefusalLogger()
          };
        });
      }
      const refusal = await authorizeQueueDelivery(cachedRoute.world, req);
      if (refusal) {
        cachedRoute.logQueueAuthRefusal();
        void recordQueueDeliveryRefused({
          world: resolveWorkflowTargetWorld(),
          route: WORKFLOW_FLOW_ROUTE,
          reason: refusal.reason
        });
        span?.setAttributes(HttpResponseStatusCode(refusal.response.status));
        return refusal.response;
      }
      const response = await cachedRoute.handler(req);
      if (response instanceof Response) {
        span?.setAttributes(HttpResponseStatusCode(response.status));
      }
      return response;
    });
  });
}

export {
  workflowEntrypoint
};
