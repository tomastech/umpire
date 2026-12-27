import {createRequire as umpireBundleRequire} from "node:module"; var require=umpireBundleRequire(import.meta.url);
import {
  InBandWriter,
  LiveLogFeed,
  OrchestratorSupersededError,
  RESILIENT_START_SNAPSHOT,
  RunAheadStopError,
  admitBelowSpeculation,
  analyzeLogSteps,
  chainTimersBeforeCompletion,
  disableRunAheadFor,
  dueWaits,
  executeStep,
  externalWorkOf,
  failStepForExhaustedDeliveries,
  failStepForExhaustedRetries,
  getInlineStepDeadlineMarginMs,
  getOrchestratorFeedPollIntervalMs,
  getOrchestratorLingerMsFor,
  getOrchestratorPollIntervalMs,
  getOrchestratorReadTimeoutMs,
  invocationResends,
  isRunAheadDisabledFor,
  mayRunBeforeItsStart,
  mayStartInlineStep,
  nearDueTimerIdempotencyKey,
  nextTimerAt,
  openWaits,
  ownedWaitChains,
  passesResendGate,
  readWithDeadline,
  rearmsCoalescableTimer,
  requireLoadSnapshot,
  retryOutlivesMessage,
  runAheadContextFor,
  runAheadHazard,
  runStepSingleFlight,
  schedulesWaitTimer,
  sendNearDueTimerOnce,
  sendStepDispatchMessages,
  stepCreationOf,
  stepDispatchMessage,
  stepMessageRetentionSeconds,
  stepsToReenqueue,
  waitCreatorMessageId,
  waitTimerMessage,
  waitTimersToArm,
  withRetryCreator
} from "./chunk-HKOFX7CD.mjs";
import {
  creationBatchBytes,
  planStepsAndWaits
} from "./chunk-GMNVY52H.mjs";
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
  afterRunCompleted,
  afterRunFailed,
  computeStepLatencyTracking,
  formatErrorCauseChain,
  getComputeInstanceId,
  getErrorName,
  getErrorStack,
  getNearDueWaitWindowSeconds,
  handleReplayBudgetExhausted,
  maybeWarnApproachingEventLimit,
  normalizeUnknownError,
  readDynamicWorkflowMetadata,
  remapErrorStack,
  resumeTimingForMessage,
  runIdCreatedAt,
  setErrorStack,
  useQuickJSVm
} from "./chunk-TN4UKPR2.mjs";
import {
  DEFAULT_STEP_MAX_RETRIES,
  MAX_BATCH_EVENTS,
  MAX_IN_BAND_CREATION_BATCH_BYTES,
  MAX_RUN_AHEAD_RESTARTS,
  REPLAY_RESOLVE_DATA,
  absorbSkippedSlotReport,
  findEventSlotGap,
  getMaxInlineSteps,
  getMaxQueueDeliveries,
  getOpenWaitClockSkewMs,
  getReplayDivergenceMaxRetries,
  getRunAheadDepth,
  getWorkflowQueueName,
  isOptimisticBackgroundStartEnabled,
  isOptimisticInlineStartExplicitlyDisabled,
  isQueueSendFailure,
  isTurboEnabled,
  loadWorkflowRunEvents,
  maxEventSlot,
  memoizeEncryptionKey,
  mergeReportedEvents,
  queueMessage,
  republishOwedForceClaimVictimWakes,
  resolveRunEncryptionKey,
  rootRunIdFrom,
  settleEventSlotGap,
  slotSnapshotParams
} from "./chunk-DGZJEK4O.mjs";
import "./chunk-XVHPKSQ7.mjs";
import {
  ErrorType,
  GUEST_CODE_EXECUTION_SAMPLE_LIMIT,
  HookResilientResumeMaterialized,
  ReplayPayloadCache,
  StepDeliveryDecision,
  StepDeliveryLogRead,
  StepDeliveryReason,
  StepDeliveryTimeoutSeconds,
  StepDispatchPrologue,
  StepId,
  StepName,
  WorkflowConsecutiveFenceRefusals,
  WorkflowDeliveryExitReason,
  WorkflowDeliveryHandoff,
  WorkflowDynamic,
  WorkflowDynamicSourceHash,
  WorkflowErrorCode,
  WorkflowErrorMessage,
  WorkflowErrorName,
  WorkflowHooksCreated,
  WorkflowNoopDelivery,
  WorkflowReenqueueCount,
  WorkflowReenqueueRecovery,
  WorkflowReenqueueSkippedTooOld,
  WorkflowRunStatus,
  WorkflowStartedAt,
  WorkflowStepsCreated,
  WorkflowSuperseded,
  WorkflowTurbo,
  WorkflowWaitsCreated,
  bindActiveTraceContext,
  buildWorkflowSuspensionMessage,
  classifyRunError,
  dehydrateRunError,
  getStepFunction,
  isRetryableWorldError,
  isWorldContractError,
  resolveRunStartHook,
  runtimeLogger
} from "./chunk-FEWKVFKU.mjs";
import "./chunk-YZHGATMJ.mjs";
import "./chunk-NHJLXNSZ.mjs";
import {
  CorruptedEventLogError,
  EntityConflictError,
  FIRST_EVENT_SLOT,
  FatalError,
  HookNotFoundError,
  IN_BAND_SEQ_AT_RUN_CREATION,
  MaxEventsExceededError,
  QUEUE_MIN_STEP_REDELIVERY_SPAN_MS,
  RUN_ERROR_CODES,
  ReplayDivergenceError,
  RunExpiredError,
  SPEC_VERSION_LEGACY,
  SPEC_VERSION_SINGLE_ORCHESTRATOR,
  SPEC_VERSION_SUPPORTS_COMPRESSION,
  WorkflowRunNotFoundError,
  WorkflowRuntimeError,
  WorkflowWorldError,
  decodeTime,
  eventIdToSlot,
  isRunCreationEvent,
  isSealedNoopEvent,
  isTerminalRunEventType,
  isTerminalWorkflowRunStatus,
  once,
  parseWorkflowName,
  requireEventSlot,
  slotToEventId
} from "./chunk-QBANBNIP.mjs";
import "./chunk-PMAMGW7H.mjs";
import "./chunk-JKRH2QYU.mjs";
import "./chunk-BEEX3Q4J.mjs";

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/runtime/spec9/delivery.js
import assert from "node:assert/strict";
import { types } from "node:util";

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/runtime/spec9/consume-after-commit.js
function consumeOwnResolvingWrite(log, result) {
  if (result.hasMore === true) {
    return { type: "reload" };
  }
  const own = result.event;
  if (!own)
    return { type: "reload" };
  const reported = (result.events ?? []).filter((event) => event.eventId !== own.eventId);
  const merging = [...reported, own];
  const added = Array.isArray(log) ? mergeReportedEvents(log, merging) : log.merge(merging);
  return { type: "merged", added };
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/runtime/spec9/consumed-position.js
var MAX_ENTRIES = 1e4;
var positionsByWorld = /* @__PURE__ */ new WeakMap();
function positionsFor(world) {
  let positions = positionsByWorld.get(world);
  if (!positions) {
    positions = /* @__PURE__ */ new Map();
    positionsByWorld.set(world, positions);
  }
  return positions;
}
function recordConsumedPosition(world, runId, position) {
  const positions = positionsFor(world);
  positions.delete(runId);
  positions.set(runId, position);
  if (positions.size > MAX_ENTRIES) {
    const oldest = positions.keys().next().value;
    if (oldest !== void 0)
      positions.delete(oldest);
  }
}
function hasConsumedPosition(world, runId) {
  return positionsFor(world).has(runId);
}
function forgetConsumedPosition(world, runId) {
  positionsFor(world).delete(runId);
}
function isNoopDelivery(params) {
  const recorded = positionsFor(params.world).get(params.runId);
  if (!recorded || params.tailSlot === void 0)
    return false;
  if (params.tailSlot !== recorded.slot)
    return false;
  return recorded.nextTimerAtMs === void 0 || recorded.nextTimerAtMs > params.nowMs;
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/runtime/spec9/fence-refusals.js
var refusals = /* @__PURE__ */ new Map();
var REPEATED_FENCE_REFUSAL_WARN_THRESHOLD = 3;
var MAX_TRACKED_RUNS = 1e3;
function noteFenceRefusal(runId) {
  const count = (refusals.get(runId) ?? 0) + 1;
  refusals.delete(runId);
  refusals.set(runId, count);
  if (refusals.size > MAX_TRACKED_RUNS) {
    const oldest = refusals.keys().next().value;
    if (oldest !== void 0)
      refusals.delete(oldest);
  }
  return count;
}
function clearFenceRefusals(runId) {
  refusals.delete(runId);
}
function warnsOnFenceRefusal(count) {
  if (count < REPEATED_FENCE_REFUSAL_WARN_THRESHOLD)
    return false;
  return count === REPEATED_FENCE_REFUSAL_WARN_THRESHOLD || (count & count - 1) === 0;
}
var FENCE_REFUSAL_REDELIVERY_SECONDS = 1;

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/runtime/spec9/log-index.js
var MAX_INSERTED_OUT_OF_ORDER = 32;
var byEventId = (a, b) => a.eventId < b.eventId ? -1 : a.eventId > b.eventId ? 1 : 0;
var EventLogIndex = class {
  events;
  ids = /* @__PURE__ */ new Set();
  slots = /* @__PURE__ */ new Set();
  /** Events whose id carries no slot; {@link maxSlot} throws on the first. */
  unslotted;
  max;
  /**
   * Every slot from the first through this one is occupied. The first slot
   * counts as occupied even when absent: it belongs to `run_created`, which
   * may land after a log read that races the run's start (see
   * `findEventSlotGap`).
   */
  denseThrough = FIRST_EVENT_SLOT;
  /** Whether `events` is in event id order. */
  sorted = true;
  trackedLength = 0;
  /** The last event of `events` as of the last change made through the index. */
  trackedTail;
  constructor(events) {
    this.events = events;
    let previous;
    for (const event of events) {
      if (previous !== void 0 && event.eventId < previous) {
        this.sorted = false;
      }
      previous = event.eventId;
      this.track(event);
    }
    this.advanceWatermark();
    this.trackedLength = events.length;
    this.trackedTail = events[events.length - 1];
  }
  /**
   * Whether this index still describes `events`: the same array, with the
   * length and last event the index left it with. A change made outside the
   * index (a run-ahead repair's removals) changes one or the other.
   */
  covers(events) {
    return events === this.events && events.length === this.trackedLength && events[events.length - 1] === this.trackedTail;
  }
  has(eventId) {
    return this.ids.has(eventId);
  }
  /**
   * The highest slot the log occupies, or `undefined` for an empty log
   * (`maxEventSlot`, which throws for an event id that carries no slot).
   */
  maxSlot() {
    if (this.unslotted !== void 0)
      requireEventSlot(this.unslotted);
    return this.max;
  }
  /**
   * The highest slot among the events `skip` does not exclude, or
   * `undefined` when it excludes all of them. Excluded events sit at the top
   * of the log (a run-ahead's speculative events, at their predicted slots),
   * so a sorted log is walked down from its end past them.
   */
  maxSlotExcept(skip) {
    if (this.unslotted !== void 0)
      requireEventSlot(this.unslotted);
    const events = this.events;
    if (this.sorted) {
      for (let i = events.length - 1; i >= 0; i--) {
        const event = events[i];
        if (!skip(event))
          return requireEventSlot(event.eventId);
      }
      return void 0;
    }
    let max;
    for (const event of events) {
      if (skip(event))
        continue;
      const slot = requireEventSlot(event.eventId);
      if (max === void 0 || slot > max)
        max = slot;
    }
    return max;
  }
  /**
   * The log's hole, or `undefined` (`findEventSlotGap`). A log that is dense
   * up to its highest slot answers from the watermark; only one with a hole
   * pays the scan that describes it.
   */
  slotGap() {
    if (this.unslotted !== void 0)
      requireEventSlot(this.unslotted);
    if (this.max === void 0 || this.denseThrough >= this.max) {
      return void 0;
    }
    return findEventSlotGap(this.events);
  }
  /**
   * Merges `events` into the log in event id order, skipping ids it already
   * holds, and returns how many were new (`mergeReportedEvents`).
   */
  merge(events) {
    if (events.length === 0)
      return 0;
    const added = [];
    for (const event of events) {
      if (this.ids.has(event.eventId))
        continue;
      this.track(event);
      added.push(event);
    }
    if (added.length === 0)
      return 0;
    const target = this.events;
    let tail = target.length > 0 ? target[target.length - 1].eventId : "";
    let inOrder = this.sorted;
    if (inOrder) {
      for (const event of added) {
        if (event.eventId < tail) {
          inOrder = false;
          break;
        }
        tail = event.eventId;
      }
    }
    if (inOrder) {
      for (const event of added)
        target.push(event);
    } else if (this.sorted && added.length <= MAX_INSERTED_OUT_OF_ORDER) {
      for (const event of added)
        insertSorted(target, event);
    } else {
      for (const event of added)
        target.push(event);
      target.sort(byEventId);
      this.sorted = true;
    }
    this.advanceWatermark();
    this.trackedLength = target.length;
    this.trackedTail = target[target.length - 1];
    return added.length;
  }
  track(event) {
    this.ids.add(event.eventId);
    const slot = eventIdToSlot(event.eventId);
    if (slot === null) {
      this.unslotted ??= event.eventId;
      return;
    }
    this.slots.add(slot);
    if (this.max === void 0 || slot > this.max)
      this.max = slot;
  }
  advanceWatermark() {
    while (this.slots.has(this.denseThrough + 1))
      this.denseThrough++;
  }
};
function insertSorted(target, event) {
  let low = 0;
  let high = target.length;
  while (low < high) {
    const mid = low + high >>> 1;
    if (target[mid].eventId < event.eventId)
      low = mid + 1;
    else
      high = mid;
  }
  target.splice(low, 0, event);
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/runtime/spec9/step-delivery.js
function stepDeliveryNeedsLogRead(params) {
  return params.deliveryCount !== 1 || (params.stepAttempt ?? 1) > 1 || params.stepResent === true;
}
function firstDeliveryDecision(stepAttempt) {
  return { action: "run", attempt: stepAttempt ?? 1 };
}
function pendingRetryDecision(latestStepEvent, nowMs) {
  if (latestStepEvent?.eventType !== "step_retrying")
    return void 0;
  const retryAfter = latestStepEvent.eventData?.retryAfter;
  const retryAtMs = retryAfter ? new Date(retryAfter).getTime() : Number.NaN;
  if (!Number.isFinite(retryAtMs) || retryAtMs <= nowMs)
    return void 0;
  return {
    action: "redeliver",
    timeoutSeconds: Math.max(1, Math.ceil((retryAtMs - nowMs) / 1e3)),
    reason: "retry-after"
  };
}
function mayBePendingRetry(params) {
  return params.deliveryCount !== 1 || (params.stepAttempt ?? 1) > 1;
}
function decideStepDelivery(params) {
  const { events, stepId, maxRetries, nowMs } = params;
  let starts = 0;
  let firstStartedAt;
  let lastStartedAt;
  let lastStepEvent;
  let lastRetrying;
  for (const event of events) {
    if (isTerminalRunEventType(event.eventType)) {
      return { action: "ack", reason: "run-terminal" };
    }
    if (event.correlationId !== stepId)
      continue;
    switch (event.eventType) {
      case "step_completed":
      case "step_failed":
        return { action: "ack", reason: "step-terminal" };
      case "step_started":
        starts++;
        firstStartedAt ??= new Date(event.createdAt);
        lastStartedAt = new Date(event.createdAt);
        lastStepEvent = event;
        break;
      case "step_retrying":
        lastRetrying = event;
        lastStepEvent = event;
        break;
      default:
        break;
    }
  }
  if (lastStepEvent !== void 0 && lastStepEvent === lastRetrying) {
    const retryAfter = lastRetrying.eventType === "step_retrying" ? lastRetrying.eventData.retryAfter : void 0;
    const retryAtMs = retryAfter ? new Date(retryAfter).getTime() : void 0;
    if (retryAtMs !== void 0 && retryAtMs > nowMs) {
      return {
        action: "redeliver",
        timeoutSeconds: Math.max(1, Math.ceil((retryAtMs - nowMs) / 1e3)),
        reason: "retry-after"
      };
    }
  }
  const attempt = starts + 1;
  if (attempt > maxRetries + 1) {
    return lastStartedAt ? { action: "fail", attempt, reason: "max-retries", lastStartedAt } : { action: "fail", attempt, reason: "max-retries" };
  }
  return firstStartedAt ? { action: "run", attempt, firstStartedAt } : { action: "run", attempt };
}
var STEP_DELIVERY_STALL_WINDOW_MS = QUEUE_MIN_STEP_REDELIVERY_SPAN_MS;
function stepDeliveryStalled(params) {
  const { events, stepId, nowMs } = params;
  const sinceMs = nowMs - (params.windowMs ?? STEP_DELIVERY_STALL_WINDOW_MS);
  let lastActivityMs;
  const note = (ms) => {
    if (Number.isFinite(ms) && (lastActivityMs === void 0 || ms > lastActivityMs)) {
      lastActivityMs = ms;
    }
  };
  for (const event of events) {
    if (event.correlationId !== stepId)
      continue;
    switch (event.eventType) {
      case "step_created":
      case "step_started":
        note(new Date(event.createdAt).getTime());
        break;
      case "step_retrying": {
        note(new Date(event.createdAt).getTime());
        const retryAfter = event.eventData.retryAfter;
        if (retryAfter)
          note(new Date(retryAfter).getTime());
        break;
      }
      default:
        break;
    }
  }
  return lastActivityMs === void 0 || lastActivityMs < sinceMs;
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/runtime/spec9/step-handler.js
async function handleStepMessage(ctx) {
  const { world, runId, workflowName, payload, meta, span } = ctx;
  const { stepId, stepName } = payload;
  const runIdentity = await resolveRunIdentity(ctx);
  if (runIdentity === "terminal")
    return void 0;
  const wakeCtx = { ...ctx, specVersion: runIdentity.specVersion };
  span?.setAttributes(StepDispatchPrologue(payload.runContext ? "run_context" : "runs_get"));
  if (!await ctx.guardDeployment({
    runId,
    deploymentId: runIdentity.deploymentId,
    specVersion: runIdentity.specVersion
  })) {
    return void 0;
  }
  const maxRetries = getStepFunction(stepName)?.maxRetries ?? DEFAULT_STEP_MAX_RETRIES;
  const { log, decision, pastCap, logRead } = await readDeliveryDecision(ctx, maxRetries);
  if (pastCap) {
    return failPastDeliveryCap({
      ctx,
      wakeCtx,
      attempt: pastCap.attempt,
      deliveries: pastCap.deliveries,
      maxDeliveries: pastCap.maxDeliveries,
      runSpecVersion: runIdentity.specVersion
    });
  }
  span?.setAttributes({
    ...StepId(stepId),
    ...StepName(stepName),
    ...StepDeliveryDecision(decision.action),
    ...StepDeliveryLogRead(logRead),
    ..."reason" in decision ? StepDeliveryReason(decision.reason) : {},
    ...decision.action === "redeliver" ? StepDeliveryTimeoutSeconds(decision.timeoutSeconds) : {}
  });
  runtimeLogger.debug("Step delivery decision", {
    workflowRunId: runId,
    stepId,
    deliveryCount: meta.deliveryCount,
    decision: decision.action,
    ..."reason" in decision ? { reason: decision.reason } : {}
  });
  const createEvent = (data, params) => world.events.create(runId, data, {
    ...params,
    inBand: false,
    ...ctx.requestId ? { requestId: ctx.requestId } : {}
  });
  const getEncryptionKey = memoizeEncryptionKey(world, runId);
  switch (decision.action) {
    case "ack":
      if (decision.reason === "step-terminal")
        await wakeOrchestrator(wakeCtx);
      return void 0;
    case "redeliver":
      return { timeoutSeconds: decision.timeoutSeconds };
    case "fail": {
      const failed = await failStepForExhaustedRetries({
        createEvent,
        workflowRunId: runId,
        stepId,
        stepName,
        attempt: decision.attempt,
        maxRetries,
        ...decision.lastStartedAt ? { lastStartedAt: decision.lastStartedAt } : {},
        encryptionKey: await getEncryptionKey(),
        runSpecVersion: runIdentity.specVersion
      });
      if (failed.type !== "gone")
        await wakeOrchestrator(wakeCtx);
      return void 0;
    }
    case "run":
      break;
  }
  const input = await resolveStepInput(ctx, log);
  const stepCreatedAt = resolveStepCreatedAt(ctx, log);
  const retentionSeconds = stepMessageRetentionSeconds(maxRetries);
  const result = await runStepSingleFlight(runId, stepId, () => executeStep({
    world,
    createEvent,
    workflowRunId: runId,
    workflowDeploymentId: runIdentity.deploymentId,
    workflowName,
    workflowStartedAt: runIdentity.startedAt ?? Date.now(),
    rootRunId: runIdentity.rootRunId ?? runId,
    requestId: ctx.requestId,
    stepId,
    stepName,
    runSpecVersion: runIdentity.specVersion,
    attempt: decision.attempt,
    ...decision.firstStartedAt ? { firstStartedAt: decision.firstStartedAt } : {},
    input,
    ...stepCreatedAt !== void 0 ? { stepCreatedAt } : {},
    // The body runs once its `step_started` committed, so a cancelled
    // run's or a throttled start runs no body. With the opt-in
    // `WORKFLOW_OPTIMISTIC_BACKGROUND_START`, a plain first delivery (no
    // log read) starts the body while its start is in flight, for a step
    // that allows retries (see `mayRunBeforeItsStart`); the outcome waits
    // for the start, and a start that did not commit discards it. A
    // redelivery, a retry's message and a `maxRetries: 0` step write the
    // start first either way.
    forceOptimisticStart: log === void 0 && isOptimisticBackgroundStartEnabled(),
    retryOutlivesMessage: (retryAtMs) => retryOutlivesMessage({
      messageCreatedAt: meta.createdAt,
      retentionSeconds,
      retryAtMs
    }),
    ...ctx.resumeTracking ? { resumeTracking: ctx.resumeTracking } : {}
  }));
  switch (result.type) {
    case "gone":
      return void 0;
    case "throttled":
      return { timeoutSeconds: result.timeoutSeconds };
    case "retry":
      await wakeOrchestrator(wakeCtx);
      return { timeoutSeconds: result.timeoutSeconds };
    case "completed":
    case "failed":
      await wakeOrchestrator(wakeCtx);
      return void 0;
  }
}
async function readDeliveryDecision(ctx, maxRetries) {
  const { runId, payload, meta } = ctx;
  const { stepId, stepName } = payload;
  const maxDeliveries = getMaxQueueDeliveries();
  const deliveries = meta.attempt;
  const pastDeliveryCap = deliveries !== void 0 && deliveries > maxDeliveries;
  if (pastDeliveryCap) {
    warnPastDeliveryCap({
      runId,
      stepId,
      stepName,
      attempt: deliveries,
      maxDeliveries
    });
  }
  if (!pastDeliveryCap && !stepDeliveryNeedsLogRead({
    deliveryCount: meta.deliveryCount,
    stepAttempt: payload.stepAttempt,
    stepResent: payload.stepResent
  })) {
    return {
      log: void 0,
      decision: firstDeliveryDecision(payload.stepAttempt),
      logRead: "none"
    };
  }
  if (mayBePendingRetry({
    deliveryCount: meta.deliveryCount,
    stepAttempt: payload.stepAttempt
  })) {
    const deferred = await readPendingRetry(ctx);
    if (deferred) {
      return { log: void 0, decision: deferred, logRead: "step_tail" };
    }
  }
  const log = (await loadWorkflowRunEvents(runId, void 0, {
    specVersion: SPEC_VERSION_SINGLE_ORCHESTRATOR
  })).events;
  const nowMs = Date.now();
  const decision = decideStepDelivery({
    events: log,
    stepId,
    maxRetries,
    nowMs
  });
  if (pastDeliveryCap && decision.action === "run" && stepDeliveryStalled({ events: log, stepId, nowMs })) {
    return {
      log,
      decision,
      pastCap: { attempt: decision.attempt, deliveries, maxDeliveries },
      logRead: "full_log"
    };
  }
  return { log, decision, logRead: "full_log" };
}
async function readPendingRetry(ctx) {
  const { world, runId, payload } = ctx;
  try {
    const page = await world.events.listByCorrelationId({
      correlationId: payload.stepId,
      runId,
      pagination: { sortOrder: "desc", limit: 1 },
      resolveData: "none"
    });
    return pendingRetryDecision(page.data[0], Date.now());
  } catch (error) {
    runtimeLogger.debug("Pending-retry read failed; reading the full log", {
      workflowRunId: runId,
      stepId: payload.stepId,
      error: error instanceof Error ? error.message : String(error)
    });
    return void 0;
  }
}
async function failPastDeliveryCap(params) {
  const { ctx, wakeCtx } = params;
  const { world, runId, span } = ctx;
  const { stepId, stepName } = ctx.payload;
  span?.setAttributes({
    ...StepId(stepId),
    ...StepName(stepName),
    ...StepDeliveryDecision("fail"),
    ...StepDeliveryReason("max-deliveries")
  });
  const failed = await failStepForExhaustedDeliveries({
    createEvent: (data, eventParams) => world.events.create(runId, data, {
      ...eventParams,
      inBand: false,
      ...ctx.requestId ? { requestId: ctx.requestId } : {}
    }),
    workflowRunId: runId,
    stepId,
    stepName,
    attempt: params.attempt,
    deliveries: params.deliveries,
    maxDeliveries: params.maxDeliveries,
    encryptionKey: await memoizeEncryptionKey(world, runId)(),
    runSpecVersion: params.runSpecVersion
  });
  if (failed.type !== "gone")
    await wakeOrchestrator(wakeCtx);
  return void 0;
}
function warnPastDeliveryCap(params) {
  const past = params.attempt - params.maxDeliveries;
  if ((past & past - 1) !== 0)
    return;
  runtimeLogger.warn("Step message delivered past max deliveries", {
    workflowRunId: params.runId,
    stepId: params.stepId,
    stepName: params.stepName,
    attempt: params.attempt,
    maxDeliveries: params.maxDeliveries
  });
}
async function wakeOrchestrator(ctx) {
  await queueMessage(ctx.world, getWorkflowQueueName(ctx.workflowName, ctx.namespace), {
    runId: ctx.runId,
    traceCarrier: await ctx.nextTraceCarrier(),
    requestedAt: /* @__PURE__ */ new Date()
  }, { specVersion: ctx.specVersion });
}
async function resolveRunIdentity(ctx) {
  if (ctx.payload.runContext)
    return ctx.payload.runContext;
  const run = ctx.prefetchedRun ?? await ctx.world.runs.get(ctx.runId, {
    resolveData: "none"
  });
  if (run.status !== "running") {
    runtimeLogger.debug("Run already finished, skipping background step", {
      workflowRunId: ctx.runId,
      status: run.status
    });
    return "terminal";
  }
  return {
    deploymentId: run.deploymentId,
    specVersion: run.specVersion ?? SPEC_VERSION_LEGACY,
    ...run.startedAt ? { startedAt: +run.startedAt } : {},
    rootRunId: rootRunIdFrom(run.attributes, ctx.runId)
  };
}
function resolveStepCreatedAt(ctx, log) {
  if (ctx.payload.stepCreatedAt !== void 0) {
    return ctx.payload.stepCreatedAt;
  }
  const created = log?.find((event) => event.correlationId === ctx.payload.stepId && event.eventType === "step_created");
  const ms = created ? new Date(created.createdAt).getTime() : void 0;
  return ms !== void 0 && Number.isFinite(ms) ? ms : void 0;
}
async function resolveStepInput(ctx, log) {
  if (ctx.payload.stepInput)
    return ctx.payload.stepInput.input;
  let eventId = ctx.payload.stepCreatedEventId;
  if (eventId === void 0) {
    const events = log ?? (await loadWorkflowRunEvents(ctx.runId, void 0, {
      specVersion: SPEC_VERSION_SINGLE_ORCHESTRATOR
    })).events;
    eventId = events.find((event) => event.correlationId === ctx.payload.stepId && stepCreationOf(event) !== void 0)?.eventId;
  }
  if (eventId === void 0) {
    throw new Error(`Step "${ctx.payload.stepId}" of run "${ctx.runId}" has no creation event`);
  }
  const created = await ctx.world.events.get(ctx.runId, eventId, {
    resolveData: "all",
    specVersion: SPEC_VERSION_SINGLE_ORCHESTRATOR
  });
  const input = created.eventType === "step_created" || created.eventType === "step_started" && stepCreationOf(created) !== void 0 ? created.eventData?.input : void 0;
  if (input === void 0) {
    throw new Error(`Event "${eventId}" of run "${ctx.runId}" is not the creation of "${ctx.payload.stepId}"`);
  }
  return input;
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/runtime/spec9/suspension-handler.js
async function handleSuspension({ suspension, world, run, span, requestId, eventLog, replayRecoveryReporter, forceClaimVictimWakes, writeEvent, terminalDrain }) {
  const runId = run.runId;
  const owedVictimWakes = republishOwedForceClaimVictimWakes(world, runId, eventLog?.events, { alreadyWoken: forceClaimVictimWakes });
  const reporter = replayRecoveryReporter ?? ReplayRecoveryReporter.inert();
  const createEvent = (data, params) => reporter.withEventCreate(params, (p) => writeEvent ? writeEvent(data, p) : world.events.create(runId, data, p));
  const createGuarded = async (data, params) => {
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
      }
      return result;
    }
    const report = absorbSkippedSlotReport(log.events, result);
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
  const stepItems = suspension.items.filter((item) => item.type === "step");
  const allHookItems = suspension.items.filter((item) => item.type === "hook" && !(terminalDrain && item.isSystem && !item.hasCreatedEvent && !item.abortRequested));
  const waitItems = suspension.items.filter((item) => item.type === "wait");
  const attributeItems = suspension.items.filter((item) => item.type === "attribute");
  const hooksNeedingCreation = allHookItems.filter((item) => !item.hasCreatedEvent);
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
    eventSpecVersion: SPEC_VERSION_SINGLE_ORCHESTRATOR,
    terminalDrain
  });
  const { dehydrateInput, blockers, hookConflictCorrelationIds, awaitedHookCorrelationIds, hookOp } = hookWrites;
  let hookCreationMs = 0;
  const stepsNeedingCreation = new Set(stepItems.filter((queueItem) => !queueItem.hasCreatedEvent).map((queueItem) => queueItem.correlationId));
  const ops = [];
  if (hookOp)
    ops.push(hookOp);
  for (const queueItem of stepItems) {
    if (!stepsNeedingCreation.has(queueItem.correlationId))
      continue;
    ops.push((async () => {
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
        throw err;
      }
      try {
        await createGuarded({
          eventType: "step_created",
          specVersion: SPEC_VERSION_SINGLE_ORCHESTRATOR,
          correlationId: queueItem.correlationId,
          eventData: {
            stepName: queueItem.stepName,
            workflowName: run.workflowName,
            input: dehydratedInput,
            inline: false
          }
        }, { requestId });
      } catch (err) {
        if (EntityConflictError.is(err) || RunExpiredError.is(err)) {
          runtimeLogger.info("Step not recorded by the drain, continuing", {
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
  for (const queueItem of waitItems) {
    if (queueItem.hasCreatedEvent)
      continue;
    ops.push((async () => {
      try {
        await createGuarded({
          eventType: "wait_created",
          specVersion: SPEC_VERSION_SINGLE_ORCHESTRATOR,
          correlationId: queueItem.correlationId,
          eventData: { resumeAt: queueItem.resumeAt }
        }, { requestId });
      } catch (err) {
        if (EntityConflictError.is(err) || RunExpiredError.is(err)) {
          runtimeLogger.info("Wait not recorded by the drain, continuing", {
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
  for (const queueItem of attributeItems) {
    ops.push((async () => {
      try {
        await createGuarded({
          eventType: "attr_set",
          specVersion: SPEC_VERSION_SINGLE_ORCHESTRATOR,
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
  const hookGroupsWindow = hookWrites.hookGroupsWindow();
  if (hookGroupsWindow?.endMs !== void 0) {
    const blockedFromMs = Math.max(hookGroupsWindow.startMs, await nonHookOpsSettled);
    hookCreationMs += Math.max(0, hookGroupsWindow.endMs - blockedFromMs);
  }
  span?.setAttributes({
    ...WorkflowRunStatus("workflow_suspended"),
    ...WorkflowStepsCreated(stepItems.length),
    ...WorkflowHooksCreated(hooksNeedingCreation.length),
    ...WorkflowWaitsCreated(waitItems.length)
  });
  return {
    hookConflictCorrelationIds,
    awaitedHookCorrelationIds,
    hookCreationMs,
    serializationBlockerCount: blockers.count,
    serializationBlockers: blockers.sample
  };
}
function pendingQueueDrain(world, writeEvent) {
  return async (suspension, run) => {
    await handleSuspension({
      suspension,
      world,
      run,
      writeEvent,
      terminalDrain: true
    });
  };
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/runtime/spec9/delivery.js
function observed(promise) {
  promise.catch(() => {
  });
  return promise;
}
function turboRunCreatedEvent(runId, input) {
  return {
    eventId: slotToEventId(FIRST_EVENT_SLOT),
    runId,
    eventType: "run_created",
    specVersion: input.specVersion ?? SPEC_VERSION_SINGLE_ORCHESTRATOR,
    createdAt: new Date(runIdCreatedAt(runId) ?? Date.now()),
    eventData: {
      deploymentId: input.deploymentId,
      workflowName: input.workflowName,
      input: input.input,
      ...input.executionContext ? { executionContext: input.executionContext } : {},
      ...input.attributes ? { attributes: input.attributes } : {}
    }
  };
}
function startedFromBatch(started) {
  return started ? {
    startedAt: new Date(started.event.createdAt),
    postSentAtMs: started.postSentAtMs,
    completedAtMs: started.completedAtMs
  } : void 0;
}
async function runSpec9Delivery(delivery) {
  const continuation = { handoff: false };
  const result = await runDelivery(delivery, continuation);
  if (continuation.exit !== void 0 || continuation.handoff) {
    delivery.span?.setAttributes({
      ...continuation.exit !== void 0 ? WorkflowDeliveryExitReason(continuation.exit.split(":", 1)[0] ?? continuation.exit) : {},
      ...WorkflowDeliveryHandoff(continuation.handoff)
    });
    runtimeLogger.debug("Spec 9 delivery ended early", {
      workflowRunId: delivery.message.runId,
      exit: continuation.exit,
      handoff: continuation.handoff,
      deliveryCount: delivery.metadata.deliveryCount,
      attempt: delivery.metadata.attempt,
      messageId: delivery.metadata.messageId,
      requestId: delivery.requestId
    });
  }
  return continuation.handoff && result === void 0 ? { timeoutSeconds: 0 } : result;
}
function countWorkflowEvents(events) {
  return events.reduce((n, e) => isSealedNoopEvent(e) ? n : n + 1, 0);
}
async function runDelivery(delivery, continuation) {
  const { workflowCode, namespace, metadata, world, span, runLogger, workflowName, requestId, nextTraceCarrier, replayBudget, prefetchedRun, runSpecVersion } = delivery;
  let { resumeTracking } = delivery;
  const { runId, stepId: incomingStepId, stepName: incomingStepName, deploymentMismatchRetryCount, runInput, hookInput, stepInput, stepAttempt, stepResent, stepCreatedEventId, stepCreatedAt, runContext, hookResumeTiming, waitContinuation, completeWaits, recovery } = delivery.message;
  const wakeUpWaits = new Set(completeWaits ?? []);
  const creatorMessageId = metadata.messageId;
  const creatorDeliveryCount = metadata.deliveryCount === void 0 ? void 0 : Math.min(metadata.deliveryCount, metadata.attempt);
  const mayHoldCoalescedTimer = metadata.deliveryCount !== 1;
  const recoveryDelivery = recovery === true && !incomingStepId;
  const resendGate = passesResendGate({
    deliveryCount: metadata.deliveryCount,
    recovery: recoveryDelivery
  });
  const resends = invocationResends({
    runId,
    messageId: creatorMessageId,
    invocationStartedAt: metadata.invocationStartedAt
  });
  const resendCounts = { sent: 0, tooOld: 0 };
  const reportResends = () => span?.setAttributes({
    ...WorkflowReenqueueCount(resendCounts.sent),
    ...WorkflowReenqueueSkippedTooOld(resendCounts.tooOld),
    ...recoveryDelivery ? WorkflowReenqueueRecovery(true) : {}
  });
  const stepResends = (events) => {
    if (!resendGate)
      return /* @__PURE__ */ new Set();
    const decided = stepsToReenqueue({
      events,
      deliveryCount: metadata.deliveryCount,
      nowMs: Date.now(),
      recovery: recoveryDelivery,
      exclude: {
        has: (id) => resends.sent.has(id) || resends.tooOld.has(id)
      }
    });
    for (const id of decided.tooOld)
      resends.tooOld.add(id);
    resendCounts.tooOld += decided.tooOld.length;
    if (decided.tooOld.length > 0) {
      runtimeLogger.info("Not re-sending step messages whose last send is past the re-send age bound", {
        workflowRunId: runId,
        correlationIds: decided.tooOld.slice(0, 10),
        count: decided.tooOld.length
      });
    }
    resends.swept = true;
    reportResends();
    return new Set(decided.resend);
  };
  const noteResent = (correlationId) => {
    resends.sent.add(correlationId);
    resendCounts.sent++;
    reportResends();
  };
  const invocationStartTime = metadata.invocationStartedAt ?? Date.now();
  const noInlineReplayAfterMs = await getMaxInlineDurationMs(world, invocationStartTime);
  let loopIteration = 0;
  const forceClaimVictimWakes = /* @__PURE__ */ new Set();
  const divergences = [];
  let replayRecoveryReporter = ReplayRecoveryReporter.inert();
  let runAheadRestarts = 0;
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
    if (isRunCreationEvent(event) && "eventData" in event && event.eventData) {
      const creation = event.eventData;
      startReplayPayloadCache(creation);
      startWorkflowCompile(creation);
    }
    replayPayloadCache?.prepareEvent(event);
  };
  const unsentStepMessages = /* @__PURE__ */ new Map();
  const sentStepMessages = /* @__PURE__ */ new Set();
  const ownOpenWaits = /* @__PURE__ */ new Map();
  const ownCreationEventIds = /* @__PURE__ */ new Map();
  const timedWaits = /* @__PURE__ */ new Set();
  const completedWaits = /* @__PURE__ */ new Set();
  const noteCommitted = (event) => {
    const id = event.correlationId;
    if (!id)
      return;
    const creation = stepCreationOf(event);
    if (creation && !ownCreationEventIds.has(id)) {
      ownCreationEventIds.set(id, event.eventId);
    }
    if (event.eventType === "step_created" && creation && !creation.inline) {
      unsentStepMessages.set(id, {
        correlationId: id,
        stepName: creation.stepName,
        stepCreatedEventId: event.eventId,
        stepCreatedAt: new Date(event.createdAt),
        input: event.eventData.input
      });
    } else if (event.eventType === "step_retrying") {
      const data = event.eventData;
      if (data.stepName === void 0)
        return;
      unsentStepMessages.set(id, {
        correlationId: id,
        stepName: data.stepName,
        stepAttempt: (data.attempt ?? 1) + 1,
        ...data.retryAfter !== void 0 ? { retryAfter: new Date(data.retryAfter) } : {}
      });
    } else if (event.eventType === "step_completed" || event.eventType === "step_failed") {
      unsentStepMessages.delete(id);
    } else if (event.eventType === "wait_created") {
      ownOpenWaits.set(id, event);
    } else if (event.eventType === "wait_completed") {
      ownOpenWaits.delete(id);
      completedWaits.add(id);
    }
  };
  const noteStepMessageSent = (correlationId) => {
    unsentStepMessages.delete(correlationId);
    sentStepMessages.add(correlationId);
  };
  const newWriter = () => {
    const created = new InBandWriter(world, runId);
    created.onAccepted = noteCommitted;
    return created;
  };
  let writer = newWriter();
  let sendUnsentMessages;
  let sendHandoffTimers;
  let turbo = isTurboEnabled() && runInput !== void 0 && admitsTurboStart(runInput) && metadata.attempt === 1 && (metadata.deliveryCount ?? 1) === 1 && !incomingStepId && !hookInput && !waitContinuation;
  span?.setAttributes(WorkflowTurbo(turbo));
  let runReadyBarrier;
  let turboRunStarted;
  let turboStartLanded;
  let turboStartFailure;
  let turboOptimistic = turbo && !isOptimisticInlineStartExplicitlyDisabled();
  const awaitRunReady = async () => {
    await runReadyBarrier?.catch(() => {
    });
  };
  let log;
  let logIndex;
  const indexOf = (events) => {
    if (!logIndex?.covers(events))
      logIndex = new EventLogIndex(events);
    return logIndex;
  };
  const slotSnapshot = () => {
    if (!log)
      return {};
    const index = indexOf(log.events);
    const eventCount = speculativeSlots.size === 0 && speculativeEvents.size === 0 ? index.maxSlot() : index.maxSlotExcept((event) => {
      if (speculativeEvents.has(event))
        return true;
      const slot = eventIdToSlot(event.eventId);
      return slot !== null && speculativeSlots.has(slot);
    });
    return eventCount === void 0 ? {} : { eventCount };
  };
  const speculativeEvents = /* @__PURE__ */ new Set();
  const repairWrites = [];
  const speculativeSlots = /* @__PURE__ */ new Set();
  let runAheadRepair = false;
  let logBehind = false;
  const ownSlots = /* @__PURE__ */ new Set();
  let passConsumedSlot = 0;
  const absorbWrite = (result) => {
    const landed = turboStartLanded;
    if (landed && landed !== result) {
      turboStartLanded = void 0;
      absorbWrite(landed);
    } else if (landed) {
      turboStartLanded = void 0;
    }
    if (!log || !result.event)
      return;
    if (runAheadRepair) {
      repairWrites.push(result);
      return;
    }
    if (result.hasMore) {
      logBehind = true;
      return;
    }
    const own = result.event;
    const report = (result.events ?? []).filter((event) => event.eventId !== own.eventId);
    const below = Math.max(indexOf(log.events).maxSlot() ?? 0, maxEventSlot(report) ?? 0);
    const ownSlot = eventIdToSlot(own.eventId);
    if (ownSlot !== null && ownSlot > below + 1) {
      logBehind = true;
      return;
    }
    if (ownSlot !== null)
      ownSlots.add(ownSlot);
    for (const event of report)
      prepareReplayEvent(event);
    prepareReplayEvent(own);
    indexOf(log.events).merge([...report, own]);
  };
  const preparedResult = (result) => {
    for (const event of result.events ?? []) {
      prepareReplayEvent(event);
    }
    if (result.event)
      prepareReplayEvent(result.event);
    return result;
  };
  const writeInBand = async (data, params) => {
    const result = await writer.create(data, params?.eventCount !== void 0 ? params : { ...slotSnapshot(), ...params });
    absorbWrite(result);
    return result;
  };
  const createEvent = async (data, params) => replayRecoveryReporter.withEventCreate({
    ...slotSnapshot(),
    resolveData: REPLAY_RESOLVE_DATA,
    ...params
  }, (p) => writeInBand(data, p));
  const fullLoad = async () => {
    const loaded = await writer.exclusive(async () => {
      const read = await loadWorkflowRunEvents(runId, void 0, {
        specVersion: SPEC_VERSION_SINGLE_ORCHESTRATOR,
        // A run past its ceiling fails on the first `limit` events
        // (the guard in the loop), so the rest are not read.
        eventLimit: clampMaxEvents
      });
      writer.adoptSnapshot(requireLoadSnapshot(runId, read));
      return read;
    });
    if (loaded.maxEvents !== void 0) {
      maxEventsLimit = clampMaxEvents(loaded.maxEvents);
    }
    logStoppedAtEventLimit = loaded.stoppedAtEventLimit !== void 0;
    for (const event of loaded.events) {
      prepareReplayEvent(event);
    }
    logBehind = false;
    log = { events: loaded.events, cursor: loaded.cursor };
    return log;
  };
  const loadAfter = async () => {
    logBehind = false;
    if (!log || log.cursor === null)
      return fullLoad();
    logStoppedAtEventLimit = false;
    const cursor = log.cursor;
    const page = await readWithDeadline((signal) => loadWorkflowRunEvents(runId, cursor, {
      signal,
      specVersion: SPEC_VERSION_SINGLE_ORCHESTRATOR
    }), {
      timeoutMs: getOrchestratorReadTimeoutMs(),
      label: "Incremental event log read",
      runId
    });
    for (const event of page.events) {
      prepareReplayEvent(event);
    }
    indexOf(log.events).merge(page.events);
    log.cursor = page.cursor ?? log.cursor;
    return log;
  };
  let workflowRun;
  let maxEventsLimit = clampMaxEvents(void 0);
  let logStoppedAtEventLimit = false;
  let workflowStartedAt = -1;
  let invocationStartedClean;
  let runStartedReceivedAtMs;
  let preStepBlockingMs = 0;
  const recordWorkflowSetupFailure = async (err) => {
    const errorCode = getWorkflowSetupErrorCode(err);
    if (!errorCode)
      return false;
    if (runReadyBarrier)
      await runReadyBarrier;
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
  const replayMessage = async () => ({
    runId,
    traceCarrier: await nextTraceCarrier(),
    requestedAt: /* @__PURE__ */ new Date()
  });
  const wakeSelf = async (extra, delaySeconds, idempotencyKey) => {
    const delayed = delaySeconds !== void 0 && delaySeconds > 0;
    if (!delayed && extra === void 0) {
      await sendHandoffTimers?.();
      continuation.handoff = true;
      return;
    }
    await queueMessage(world, getWorkflowQueueName(workflowName, namespace), { ...await replayMessage(), ...extra }, {
      specVersion: runSpecVersion,
      ...delayed ? { delaySeconds } : {},
      ...idempotencyKey !== void 0 ? { idempotencyKey } : {}
    });
  };
  const guardDeployment = async (run, reenqueuePayload, beforeStop, writeEvent) => {
    const { outcome, spanAttributes } = await guardDeploymentAffinity({
      world,
      run,
      workflowName,
      requestId,
      retryCount: deploymentMismatchRetryCount,
      beforeStop,
      writeEvent,
      isDeploymentUnavailableError: world.isDeploymentUnavailableError,
      reenqueue: async ({ deploymentId, specVersion, deploymentMismatchRetryCount: retryCount, delaySeconds }) => {
        const payload = await reenqueuePayload();
        await queueMessage(world, getWorkflowQueueName(workflowName, namespace), { ...payload, deploymentMismatchRetryCount: retryCount }, {
          deploymentId,
          specVersion: specVersion ?? runSpecVersion,
          delaySeconds,
          // A step message's copy runs the step's later retries in
          // place, and its handler sizes them by a step message's
          // retention, so the copy gets that retention. It does not
          // take the step's dispatch key: the queue holds that key for
          // the original message's lifetime and would drop the copy as
          // a duplicate of the message this delivery acknowledges.
          ...payload.stepId !== void 0 && payload.stepName !== void 0 ? {
            retentionSeconds: stepMessageRetentionSeconds(getStepFunction(payload.stepName)?.maxRetries ?? DEFAULT_STEP_MAX_RETRIES)
          } : {}
        });
      }
    });
    if (spanAttributes)
      span?.setAttributes(spanAttributes);
    return outcome;
  };
  const hopResumeAtMs = waitContinuation?.resumeAtMs;
  if (waitContinuation && hopResumeAtMs !== void 0) {
    let run = prefetchedRun;
    try {
      run ??= await world.runs.get(runId, { resolveData: "none" });
    } catch (err) {
      if (!WorkflowRunNotFoundError.is(err))
        throw err;
    }
    if (!run || isTerminalWorkflowRunStatus(run.status))
      return void 0;
    const now = Date.now();
    const next = waitTimerMessage({
      correlationId: waitContinuation.correlationId,
      resumeAtMs: hopResumeAtMs,
      seconds: Math.max(0, Math.ceil((hopResumeAtMs - now) / 1e3)),
      nowMs: now,
      attempt: waitContinuation.attempt,
      afterHopAtMs: waitContinuation.hopAtMs
    });
    runtimeLogger.debug("Wait timer hop; sending the next hop", {
      workflowRunId: runId,
      correlationId: waitContinuation.correlationId,
      delaySeconds: next.delaySeconds,
      intermediate: next.waitContinuation.resumeAtMs !== void 0
    });
    span?.setAttributes(WorkflowNoopDelivery(true));
    await wakeSelf({ waitContinuation: next.waitContinuation }, next.delaySeconds, next.idempotencyKey);
    return void 0;
  }
  if (incomingStepId && incomingStepName) {
    const stepResumeTracking = resumeTracking;
    resumeTracking = void 0;
    try {
      return await handleStepMessage({
        world,
        runId,
        workflowName,
        namespace,
        requestId,
        payload: {
          stepId: incomingStepId,
          stepName: incomingStepName,
          stepAttempt,
          stepResent,
          stepInput,
          stepCreatedEventId,
          stepCreatedAt,
          runContext
        },
        prefetchedRun,
        meta: metadata,
        resumeTracking: stepResumeTracking,
        span,
        nextTraceCarrier,
        guardDeployment: async (run) => await guardDeployment(run, async () => ({
          ...await replayMessage(),
          stepId: incomingStepId,
          stepName: incomingStepName,
          ...stepAttempt ? { stepAttempt } : {},
          ...stepResent ? { stepResent } : {},
          ...stepInput ? { stepInput } : {},
          ...stepCreatedEventId ? { stepCreatedEventId } : {},
          ...stepCreatedAt !== void 0 ? { stepCreatedAt } : {},
          ...runContext ? { runContext } : {},
          ...hookResumeTiming ? { hookResumeTiming } : {}
        })) === "continue"
      });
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
  if ((!resendGate || resends.swept) && !runInput && !hookInput && !waitContinuation && wakeUpWaits.size === 0 && hasConsumedPosition(world, runId)) {
    const tail = await world.events.list({
      runId,
      pagination: { sortOrder: "desc", limit: 1 },
      resolveData: "none",
      specVersion: SPEC_VERSION_SINGLE_ORCHESTRATOR
    });
    const tailId = tail.data[0]?.eventId;
    const tailSlot = tailId === void 0 ? void 0 : eventIdToSlot(tailId) ?? void 0;
    if (isNoopDelivery({
      world,
      runId,
      tailSlot,
      nowMs: Date.now()
    })) {
      span?.setAttributes(WorkflowNoopDelivery(true));
      runtimeLogger.debug("Nothing new since the last consumed position; acknowledging without a replay", { workflowRunId: runId, tailSlot });
      return;
    }
  }
  while (true) {
    try {
      const result = await orchestrate();
      clearFenceRefusals(runId);
      return result;
    } catch (caught) {
      const err = turboStartFailure ? turboStartFailure.error : caught;
      if (OrchestratorSupersededError.is(err) || writer.isSuperseded) {
        forgetConsumedPosition(world, runId);
        runtimeLogger.info("Orchestrator write refused by the in-band fence; sending the messages its own writes owe and redelivering the message", {
          workflowRunId: runId,
          loopIteration,
          unsentStepMessages: unsentStepMessages.size,
          expectedSeqInBand: writer.expectedSeqInBand
        });
        span?.setAttributes(WorkflowSuperseded(true));
        const consecutiveRefusals = noteFenceRefusal(runId);
        if (warnsOnFenceRefusal(consecutiveRefusals)) {
          const refusal = writer.stopCause;
          runtimeLogger.warn("Orchestrator writes of this run keep being refused by the in-band fence", {
            workflowRunId: runId,
            consecutiveRefusals,
            deliveryCount: creatorDeliveryCount,
            expectedSeqInBand: writer.expectedSeqInBand,
            refusalSeq: refusal?.seq,
            refusalSeqInBand: refusal?.seqInBand
          });
          span?.setAttributes(WorkflowConsecutiveFenceRefusals(consecutiveRefusals));
        }
        continuation.exit = `superseded:${err?.message?.slice(0, 200)}`;
        await sendUnsentMessages?.();
        continuation.handoff = false;
        return { timeoutSeconds: FENCE_REFUSAL_REDELIVERY_SECONDS };
      }
      if (!turboStartFailure && (RunAheadStopError.is(err) || RunAheadStopError.is(writer.stopCause))) {
        forgetConsumedPosition(world, runId);
        await writer.idle();
        const reason = RunAheadStopError.is(err) ? err.reason : writer.stopCause.reason;
        await sendUnsentMessages?.();
        if (runAheadRestarts >= MAX_RUN_AHEAD_RESTARTS) {
          runtimeLogger.info("Run-ahead stopped again after a restart in place; handing the run to the next delivery", { workflowRunId: runId, reason, runAheadRestarts });
          continuation.exit = `run-ahead-stop-handoff:${reason}`;
          continuation.handoff = true;
          return void 0;
        }
        runAheadRestarts++;
        runtimeLogger.info("Run-ahead stopped before writing from a speculative state; continuing in place from a fresh load", { workflowRunId: runId, reason, runAheadRestarts });
        continuation.exit = `run-ahead-restart:${reason}`;
        restartInPlace();
        continue;
      }
      if (turboStartFailure) {
        if (ackRefusedStartHookCandidate(err, runInput, runId, span)) {
          return void 0;
        }
        if (EntityConflictError.is(err) || RunExpiredError.is(err)) {
          runtimeLogger.info("Run already finished during setup, skipping", {
            workflowRunId: runId,
            message: err.message
          });
          return void 0;
        }
        runReadyBarrier = void 0;
        if (await recordWorkflowSetupFailure(err)) {
          return void 0;
        }
      }
      throw err;
    }
  }
  function restartInPlace() {
    writer = newWriter();
    log = void 0;
    speculativeEvents.clear();
    speculativeSlots.clear();
    repairWrites.length = 0;
    runAheadRepair = false;
    logBehind = false;
    passConsumedSlot = 0;
    turbo = false;
    turboOptimistic = false;
    turboStartLanded = void 0;
    turboRunStarted = void 0;
    runReadyBarrier = void 0;
    sendUnsentMessages = void 0;
    sendHandoffTimers = void 0;
  }
  function runStartedRequest() {
    return {
      eventType: "run_started",
      specVersion: runInput?.specVersion ?? SPEC_VERSION_SINGLE_ORCHESTRATOR,
      ...runInput ? {
        eventData: {
          input: runInput.input,
          deploymentId: runInput.deploymentId,
          workflowName: runInput.workflowName,
          executionContext: runInput.executionContext,
          attributes: runInput.attributes,
          allowReservedAttributes: runInput.allowReservedAttributes,
          dynamicWorkflowCode: runInput.dynamicWorkflowCode,
          dynamicWorkflowCodeRef: runInput.dynamicWorkflowCodeRef,
          // Without the key, a run this event creates could never
          // receive sealed writes.
          encryptionPublicKey: runInput.encryptionPublicKey,
          // The queued copy of `start({ experimental_hook })`: this write may
          // be the one that admits or refuses the candidate.
          startHook: runInput.startHook
        }
      } : {}
    };
  }
  function startTurbo(input) {
    writer.adoptSnapshot({
      seq: FIRST_EVENT_SLOT,
      seqInBand: IN_BAND_SEQ_AT_RUN_CREATION
    });
    log = {
      events: [turboRunCreatedEvent(runId, input)],
      cursor: null
    };
    span?.addEvent("workflow.run_started.create.start", {
      "workflow.run_started.skip_preload": true
    });
    const started = writer.createRequired(runStartedRequest(), {
      requestId,
      skipPreload: true,
      resolveData: REPLAY_RESOLVE_DATA
    });
    turboRunStarted = started;
    runReadyBarrier = started.then((result) => {
      turboStartLanded = result;
      const limit = clampMaxEvents(result.maxEvents);
      if (limit !== void 0)
        maxEventsLimit = limit;
    }, (error) => {
      turboStartFailure = { error };
      throw error;
    });
    runReadyBarrier.catch(() => {
    });
    const now = /* @__PURE__ */ new Date();
    return {
      runId,
      status: "running",
      deploymentId: input.deploymentId,
      workflowName: input.workflowName,
      specVersion: input.specVersion,
      executionContext: input.executionContext,
      input: input.input,
      ...input.dynamicWorkflowCode ? { dynamicWorkflowCode: input.dynamicWorkflowCode } : {},
      attributes: input.attributes ?? {},
      startedAt: now,
      createdAt: now,
      updatedAt: now
    };
  }
  async function orchestrate() {
    let run;
    if (turbo && runInput) {
      run = startTurbo(runInput);
      try {
        startWorkflowCompile(runInput);
        startReplayPayloadCache(runInput);
        for (const event of log?.events ?? []) {
          prepareReplayEvent(event);
        }
      } catch (err) {
        if (!await recordWorkflowSetupFailure(err))
          throw err;
        return void 0;
      }
      runStartedReceivedAtMs = +run.startedAt;
      if (resumeTracking) {
        resumeTracking.setupSource = "run_started";
      }
      if (await guardDeployment(run, replayMessage, awaitRunReady, writeInBand) !== "continue") {
        return void 0;
      }
    } else {
      const [loadOutcome, runOutcome] = await Promise.allSettled([
        fullLoad(),
        prefetchedRun ?? world.runs.get(runId, { resolveData: "none" })
      ]);
      run = runOutcome.status === "fulfilled" ? runOutcome.value : void 0;
      if (!run) {
        if (!runInput) {
          throw runOutcome.status === "rejected" ? runOutcome.reason : new WorkflowRuntimeError(`Workflow run "${runId}" not found`);
        }
        log = { events: [], cursor: null };
        if (!writer.hasSnapshot) {
          writer.adoptSnapshot(RESILIENT_START_SNAPSHOT);
        }
      } else if (loadOutcome.status === "rejected") {
        try {
          const error = loadOutcome.reason;
          if (!WorkflowRunNotFoundError.is(error) && !(WorkflowWorldError.is(error) && error.status === 404)) {
            throw error;
          }
          span?.addEvent("workflow.replay.load.not_found_retry");
          await fullLoad();
        } catch (error) {
          workflowRun ??= run;
          if (await recordWorkflowSetupFailure(error)) {
            return void 0;
          }
          throw error;
        }
      }
      if (run && isTerminalWorkflowRunStatus(run.status)) {
        runtimeLogger.info("Workflow already completed or failed, skipping", {
          workflowRunId: runId,
          status: run.status
        });
        return void 0;
      }
      if (run && await handOffToRunOrchestrator({
        world,
        message: delivery.message,
        metadata,
        run,
        singleOrchestrator: true
      })) {
        return void 0;
      }
      assert(log, "The event log is loaded before setup");
      if (run && await guardDeployment(
        run,
        async () => ({
          ...await replayMessage(),
          ...hookInput ? { hookInput } : {},
          ...hookResumeTiming ? { hookResumeTiming } : {}
        }),
        void 0,
        // The log is loaded, so the orchestrator's own
        // DEPLOYMENT_MISMATCH failure is written in-band.
        writeInBand
      ) !== "continue") {
        return void 0;
      }
      if (logStoppedAtEventLimit) {
        workflowRun ??= run;
        return await failRun(eventLimitError(log.events), "");
      }
      const hasRunStarted = log.events.some((event) => event.eventType === "run_started");
      if (!hasRunStarted) {
        try {
          startWorkflowCompile(runInput);
          startReplayPayloadCache(runInput);
          span?.addEvent("workflow.run_started.create.start", {
            "workflow.run_started.skip_preload": false
          });
          const started = await createEvent(runStartedRequest(), {
            requestId
          });
          recordAcceptedStartHookCandidate(runInput, started.run ?? { runId }, span);
          run = started.run ?? run;
          maxEventsLimit = clampMaxEvents(started.maxEvents);
          runStartedReceivedAtMs = Date.now();
          if (resumeTracking) {
            resumeTracking.setupSource = "run_started";
          }
        } catch (err) {
          if (ackRefusedStartHookCandidate(err, runInput, runId, span)) {
            return void 0;
          }
          if (EntityConflictError.is(err) || RunExpiredError.is(err)) {
            runtimeLogger.info("Run already finished during setup, skipping", {
              workflowRunId: runId,
              message: err.message
            });
            return void 0;
          }
          if (!await recordWorkflowSetupFailure(err)) {
            throw err;
          }
          return void 0;
        }
        await fullLoad();
      } else {
        try {
          recordAcceptedStartHookCandidate(runInput, run ?? { runId }, span, "run_load");
        } catch (err) {
          if (!await recordWorkflowSetupFailure(err)) {
            throw err;
          }
          return void 0;
        }
        if (resumeTracking) {
          resumeTracking.setupSource = "event_load";
        }
      }
    }
    assert(run, "Workflow run must be loaded before replay");
    assert(log, "The event log is loaded before replay");
    invocationStartedClean = log.events.every((e) => e.eventType === "run_created" || e.eventType === "run_started" || e.eventType === "attr_set" || isSealedNoopEvent(e));
    const runCreated = log.events.find(isRunCreationEvent);
    const createdInput = runCreated && "eventData" in runCreated ? runCreated.eventData?.input : void 0;
    let runInputValue;
    try {
      runInputValue = createdInput !== void 0 ? createdInput : turbo && runInput ? runInput.input : (await world.runs.get(runId, {
        resolveData: "all"
      })).input;
    } catch (err) {
      if (!await recordWorkflowSetupFailure(err))
        throw err;
      return void 0;
    }
    const runStarted = log.events.find((event) => event.eventType === "run_started");
    workflowRun = {
      ...run,
      input: runInputValue,
      status: "running",
      output: void 0,
      error: void 0,
      completedAt: void 0,
      startedAt: run.startedAt ?? runStarted?.createdAt ?? /* @__PURE__ */ new Date()
    };
    workflowStartedAt = +workflowRun.startedAt;
    startWorkflowCompile(workflowRun);
    const runForMessages = workflowRun;
    sendUnsentMessages = () => sendOwedMessages(runForMessages);
    sendHandoffTimers = armCreatedWaitTimers;
    span?.setAttributes({
      ...WorkflowRunStatus("running"),
      ...WorkflowStartedAt(workflowStartedAt)
    });
    if (hookInput && !log.events.some((event) => event.eventType === "hook_received" && event.resumeId === hookInput.resumeId)) {
      let occurredAt;
      try {
        occurredAt = new Date(decodeTime(hookInput.resumeId));
      } catch {
        occurredAt = void 0;
      }
      try {
        await createEvent({
          eventType: "hook_received",
          specVersion: SPEC_VERSION_SINGLE_ORCHESTRATOR,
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
      } catch (err) {
        if (HookNotFoundError.is(err) || RunExpiredError.is(err)) {
          return void 0;
        }
        throw err;
      }
      await loadAfter();
    }
    let resolvedWorkflowCode;
    try {
      resolvedWorkflowCode = await resolveWorkflowCodeForRun(workflowCode, workflowRun, () => encryptionKey.value, world, async () => {
      });
    } catch (err) {
      if (!await recordWorkflowSetupFailure(err)) {
        throw err;
      }
      return void 0;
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
    if (useQuickJSVm(workflowRun)) {
      const { runWorkflowWithQuickJS } = await import("./quickjs-entrypoint-MIHVB4PH.mjs");
      try {
        const quickjsResult = await runWorkflowWithQuickJS({
          workflowCode: effectiveWorkflowCode,
          workflowName,
          workflowRun,
          preloadedEvents: log.events,
          preloadedEventsComplete: true,
          preloadedCursor: log.cursor,
          runInput,
          parentSpan: span,
          maxEventsLimit,
          namespace,
          nextTraceCarrier,
          waitContinuation,
          deliveryAttempt: creatorDeliveryCount,
          armsNearDueWaits: mayHoldCoalescedTimer,
          ownerMessageId: creatorMessageId,
          stepResends,
          onStepResent: noteResent,
          recovery: recoveryDelivery,
          inlineDeadlineMs: invocationStartTime + noInlineReplayAfterMs,
          continueInNextDelivery: () => {
            continuation.exit = "quickjs-continue";
            return wakeSelf();
          },
          requestId,
          writer,
          // Off for the rest of a delivery that run-ahead stopped once, as
          // on the node engine below.
          runAheadDepth: isRunAheadDisabledFor(world) || runAheadRestarts > 0 ? 0 : getRunAheadDepth(),
          onStepMessageSent: noteStepMessageSent,
          onWaitTimerSent: (correlationId) => timedWaits.add(correlationId),
          completedWaits,
          ...wakeUpWaits.size > 0 ? { wakeUpWaits } : {},
          ...turboRunStarted && runReadyBarrier ? {
            turbo: {
              runStarted: turboRunStarted,
              runReadyBarrier,
              optimistic: turboOptimistic
            }
          } : {}
        });
        if (quickjsResult?.timeoutSeconds !== void 0) {
          await wakeSelf(void 0, quickjsResult.timeoutSeconds);
        }
        return void 0;
      } catch (err) {
        if (OrchestratorSupersededError.is(err) || turboStartFailure || isRetryableWorldError(err) || isQueueSendFailure(err) || // Run-ahead stopped the pass: the delivery restarts in place.
        RunAheadStopError.is(err) || RunAheadStopError.is(writer.stopCause)) {
          throw err;
        }
        return await failRun(err, effectiveWorkflowCode);
      }
    }
    let session = null;
    const continuedHookIds = /* @__PURE__ */ new Set();
    const inFlight = /* @__PURE__ */ new Map();
    const ranInline = /* @__PURE__ */ new Set();
    const retriedInBackground = /* @__PURE__ */ new Map();
    const isSelfWrittenStep = (id, event) => {
      if (!ranInline.has(id))
        return false;
      const movedAt = retriedInBackground.get(id);
      if (movedAt === void 0)
        return true;
      const attempt = event?.eventData?.attempt;
      return typeof attempt === "number" && attempt <= movedAt;
    };
    const selfWrittenStepIds = () => [...ranInline].filter((id) => isSelfWrittenStep(id));
    const isOwnEvent = (event) => {
      const slot = eventIdToSlot(event.eventId);
      if (slot !== null && ownSlots.has(slot))
        return true;
      if (turbo && (event.eventType === "run_created" || event.eventType === "run_started")) {
        return true;
      }
      if (event.eventType.startsWith("step_") && event.correlationId !== void 0 && isSelfWrittenStep(event.correlationId, event)) {
        return true;
      }
      return log?.events.some((e) => e.eventId === event.eventId) ?? false;
    };
    const settledInline = [];
    const creationsInFlight = /* @__PURE__ */ new Set();
    const creationBatchesQueuing = /* @__PURE__ */ new Set();
    let trailingCreationFailure;
    const trackInFlightCreation = (work) => {
      const inFlightCreation = work.then(() => {
      }, (error) => {
        trailingCreationFailure ??= error;
        notifyProgress();
      });
      creationsInFlight.add(inFlightCreation);
      void inFlightCreation.then(() => creationsInFlight.delete(inFlightCreation));
    };
    let throttledSeconds;
    const pendingAbsorbs = [];
    const pendingFeedEvents = [];
    let liveFeed;
    let stopFeedActivity;
    let pendingStreamOps = false;
    let progressDirty = false;
    let progressWaiter;
    const notifyProgress = () => {
      progressDirty = true;
      const waiter = progressWaiter;
      progressWaiter = void 0;
      waiter?.();
    };
    const flushPending = () => {
      if (!log)
        return;
      if (turboStartLanded)
        absorbWrite(turboStartLanded);
      if (pendingFeedEvents.length > 0) {
        const events = pendingFeedEvents.splice(0).filter((event) => {
          const slot = eventIdToSlot(event.eventId);
          if (slot !== null)
            writer.observeSlot(slot);
          checkRunAheadHazard(event, "live feed");
          if (slot !== null && speculativeSlots.has(slot)) {
            const own = speculationsBySlot.get(slot);
            if (own && (own.event.eventType !== event.eventType || own.event.correlationId !== event.correlationId)) {
              markRunAheadRepair("feed");
            }
            return false;
          }
          return !runAheadRepair;
        });
        for (const event of events)
          prepareReplayEvent(event);
        indexOf(log.events).merge(events);
      }
      if (pendingAbsorbs.length > 0) {
        const results = pendingAbsorbs.splice(0);
        results.sort((a, b) => (eventIdToSlot(a.event?.eventId ?? "") ?? 0) - (eventIdToSlot(b.event?.eventId ?? "") ?? 0));
        for (const result of results)
          absorbWrite(result);
      }
    };
    const waitForProgress = async () => {
      if (progressDirty) {
        progressDirty = false;
        return;
      }
      const timer = log ? nextTimerAt(log.events) : {};
      const delayMs = timer.nextTimerAtMs === void 0 ? void 0 : Math.max(0, timer.nextTimerAtMs - Date.now());
      let handle;
      await new Promise((resolve) => {
        progressWaiter = resolve;
        if (delayMs !== void 0) {
          handle = setTimeout(resolve, delayMs);
        }
      });
      if (handle)
        clearTimeout(handle);
      progressWaiter = void 0;
      progressDirty = false;
    };
    const ensureLiveFeed = () => {
      if (liveFeed || !log)
        return;
      liveFeed = new LiveLogFeed(world, runId, {
        afterSlot: indexOf(log.events).maxSlot() ?? 0,
        cursor: log.cursor,
        pollIntervalMs: getOrchestratorPollIntervalMs(),
        feedPollIntervalMs: getOrchestratorFeedPollIntervalMs(),
        onEvents: (events) => {
          pendingFeedEvents.push(...events);
          notifyProgress();
        },
        // Ends a linger waiting on a push that will not come.
        onFeedDown: notifyProgress
      });
      liveFeed.start();
      const feed = liveFeed;
      stopFeedActivity = writer.addCommitListener(() => feed.noteActivity());
    };
    const drainInline = async () => {
      while (inFlight.size > 0) {
        await Promise.allSettled([...inFlight.values()]);
      }
      while (creationsInFlight.size > 0) {
        await Promise.allSettled([...creationsInFlight]);
      }
      await settleRunAhead();
      stopFeedActivity?.();
      stopFeedActivity = void 0;
      liveFeed?.stop();
      liveFeed = void 0;
      if (trailingCreationFailure !== void 0) {
        throw trailingCreationFailure;
      }
    };
    const hasUnconsumedForeignEvent = (events) => events.some((event) => {
      const slot = eventIdToSlot(event.eventId);
      return slot !== null && slot > passConsumedSlot && !ownSlots.has(slot) && !speculativeSlots.has(slot) && event.eventType !== "noop";
    });
    const runAheadDepth = isRunAheadDisabledFor(world) || runAheadRestarts > 0 ? 0 : getRunAheadDepth();
    const unconfirmedOutcomes = () => new Set([...speculationsBySlot.values()].flatMap((s) => (s.event.eventType === "step_completed" || s.event.eventType === "step_failed") && s.event.correlationId ? [s.event.correlationId] : []));
    const withinRunAheadDepth = (stepIds = []) => {
      if (runAheadRepair || runAheadFailure !== void 0 || writer.isStopped) {
        return false;
      }
      const steps = unconfirmedOutcomes();
      for (const id of stepIds)
        steps.add(id);
      return steps.size <= runAheadDepth;
    };
    const speculationsBySlot = /* @__PURE__ */ new Map();
    let runAheadFailure;
    const runAheadContexts = /* @__PURE__ */ new Map();
    const repairAliases = /* @__PURE__ */ new Map();
    const runAheadSensitiveHookIds = /* @__PURE__ */ new Set();
    let pendingRebase;
    const noteRunAheadContext = (context) => {
      runAheadContexts.set(context, (runAheadContexts.get(context) ?? 0) + 1);
      runAheadStats.contextsMax = Math.max(runAheadStats.contextsMax, runAheadContexts.size);
      for (const id of context.sensitiveHookIds) {
        runAheadSensitiveHookIds.add(id);
      }
      let released = false;
      return () => {
        if (released)
          return;
        released = true;
        const left = (runAheadContexts.get(context) ?? 0) - 1;
        if (left > 0)
          runAheadContexts.set(context, left);
        else
          runAheadContexts.delete(context);
      };
    };
    const runAheadStats = {
      runAhead: 0,
      drained: 0,
      depthCap: 0,
      failureStops: 0,
      hazardStops: 0,
      /**
       * Repairs: another writer took a slot a speculative
       * write was placed at, so its events are re-placed.
       * Counted once per repair, by what found it first.
       */
      repairs: 0,
      repairsByCause: { feed: 0, outcome: 0, creation: 0 },
      /** Wall time spent repairing, in milliseconds. */
      repairMs: 0,
      /** Repairs whose retained session survived them. */
      repairsRetained: 0,
      /** Repairs that had to read the log after all. */
      repairReads: 0,
      /**
       * The most classifications in flight at once: what one
       * hazard check reads. At most one per speculative write
       * in flight, so it stays within the depth however long
       * the delivery runs.
       */
      contextsMax: 0
    };
    const markRunAheadRepair = (cause) => {
      if (runAheadRepair)
        return;
      runAheadRepair = true;
      runAheadStats.repairs++;
      runAheadStats.repairsByCause[cause]++;
      recordRunAheadSpan();
    };
    const outOfBandBoundaries = {
      inert: 0,
      observedHook: 0,
      unknownHook: 0,
      abortSignal: 0,
      systemHook: 0,
      externalStep: 0,
      waitDue: 0
    };
    const recordRunAheadSpan = () => {
      span?.setAttributes({
        "workflow.out_of_band.inert_boundaries": outOfBandBoundaries.inert,
        "workflow.out_of_band.observed_hook_boundaries": outOfBandBoundaries.observedHook,
        "workflow.out_of_band.unknown_hook_boundaries": outOfBandBoundaries.unknownHook,
        "workflow.out_of_band.abort_signal_boundaries": outOfBandBoundaries.abortSignal,
        "workflow.out_of_band.system_hook_boundaries": outOfBandBoundaries.systemHook,
        "workflow.out_of_band.external_step_boundaries": outOfBandBoundaries.externalStep,
        "workflow.out_of_band.wait_due_boundaries": outOfBandBoundaries.waitDue,
        "workflow.run_ahead.depth": runAheadDepth,
        "workflow.run_ahead.boundaries": runAheadStats.runAhead,
        "workflow.run_ahead.drained_boundaries": runAheadStats.drained,
        "workflow.run_ahead.depth_cap_steps": runAheadStats.depthCap,
        "workflow.run_ahead.failure_stops": runAheadStats.failureStops,
        "workflow.run_ahead.hazard_stops": runAheadStats.hazardStops,
        "workflow.run_ahead.repairs": runAheadStats.repairs,
        "workflow.run_ahead.repairs.feed": runAheadStats.repairsByCause.feed,
        "workflow.run_ahead.repairs.outcome": runAheadStats.repairsByCause.outcome,
        "workflow.run_ahead.repairs.creation": runAheadStats.repairsByCause.creation,
        "workflow.run_ahead.repair_ms": runAheadStats.repairMs,
        "workflow.run_ahead.repairs_retained": runAheadStats.repairsRetained,
        "workflow.run_ahead.repair_reads": runAheadStats.repairReads,
        "workflow.run_ahead.contexts_max": runAheadStats.contextsMax
      });
    };
    function checkRunAheadHazard(event, source) {
      if (speculationsBySlot.size === 0)
        return;
      const contexts = [...runAheadContexts.keys()];
      const sensitiveHookIds = {
        has: (id) => contexts.some((context) => context.sensitiveHookIds.has(id))
      };
      const selfStepIds = {
        has: (id) => isSelfWrittenStep(id) || !retriedInBackground.has(id) && contexts.some((context) => context.selfStepIds.has(id))
      };
      const reason = runAheadHazard(event, { sensitiveHookIds, selfStepIds }, (below) => isOwnOrKnownEvent(below) || below.eventType.startsWith("step_") && below.correlationId !== void 0 && isSelfWrittenStep(below.correlationId, below));
      if (!reason)
        return;
      runAheadStats.hazardStops++;
      recordRunAheadSpan();
      runLogger.error("Run-ahead stopped: an event that could change the workflow landed below a speculative write", {
        possibleLogCorruption: true,
        reason,
        source,
        eventType: event.eventType,
        eventId: event.eventId,
        correlationId: event.correlationId,
        speculativeSlots: [...speculativeSlots]
      });
      const stop = new RunAheadStopError(reason);
      writer.stopDecisions(stop, mayStillWriteAfterHazard);
      runAheadFailure ??= stop;
      notifyProgress();
    }
    const committedStarts = /* @__PURE__ */ new Set();
    function mayStillWriteAfterHazard(events) {
      return events.every((event) => {
        if (event.eventType !== "step_completed" && event.eventType !== "step_failed" && event.eventType !== "step_retrying") {
          return false;
        }
        const id = event.correlationId;
        if (id === void 0)
          return false;
        if (committedStarts.has(id))
          return true;
        const committedStart = (e) => e?.eventType === "step_started" && e.correlationId === id && !speculativeEvents.has(e);
        return (log?.events.some(committedStart) ?? false) || pendingAbsorbs.some((r) => committedStart(r.event)) || repairWrites.some((r) => committedStart(r.event));
      });
    }
    function isOwnOrKnownEvent(event) {
      const slot = eventIdToSlot(event.eventId);
      if (slot !== null && speculativeSlots.has(slot)) {
        const own = speculationsBySlot.get(slot)?.event;
        return own !== void 0 && own.eventType === event.eventType && own.correlationId === event.correlationId;
      }
      if (slot !== null && ownSlots.has(slot))
        return true;
      return log?.events.some((e) => e.eventId === event.eventId) ?? false;
    }
    async function settleRunAhead() {
      while (speculationsBySlot.size > 0) {
        await Promise.allSettled([...speculationsBySlot.values()].map((s) => s.settled));
      }
    }
    async function drainRunAhead() {
      await settleRunAhead();
      if (runAheadFailure !== void 0)
        throw runAheadFailure;
      writer.assertActive();
      runAheadContexts.clear();
      return runAheadRepair ? "repair" : "clean";
    }
    async function repairRunAhead() {
      const startedAt = Date.now();
      await writer.idle();
      await settleRunAhead();
      runAheadRepair = false;
      speculativeSlots.clear();
      assert(log, "The event log is loaded to repair run-ahead");
      if (speculativeEvents.size > 0) {
        for (let i = log.events.length - 1; i >= 0; i--) {
          if (speculativeEvents.has(log.events[i])) {
            log.events.splice(i, 1);
          }
        }
      }
      speculativeEvents.clear();
      const writes = [...repairWrites.splice(0), ...pendingAbsorbs.splice(0)];
      let complete = true;
      for (const write of writes) {
        if (write.hasMore) {
          complete = false;
          continue;
        }
        const merged = [
          ...write.events ?? [],
          ...write.event ? [write.event] : []
        ];
        for (const event of merged)
          prepareReplayEvent(event);
        if (write.event) {
          const slot = eventIdToSlot(write.event.eventId);
          if (slot !== null)
            ownSlots.add(slot);
        }
        indexOf(log.events).merge(merged);
      }
      const readLog = !complete || indexOf(log.events).slotGap() !== void 0;
      if (readLog) {
        runAheadStats.repairReads++;
        await loadAfter();
      }
      if (session) {
        const sensitive = new Set(runAheadSensitiveHookIds);
        pendingRebase = {
          aliases: new Map(repairAliases),
          admitBelow: (event) => admitBelowSpeculation(event, sensitive)
        };
      }
      runtimeLogger.debug("Run-ahead repaired", {
        workflowRunId: runId,
        writes: writes.length,
        readLog,
        rebased: pendingRebase !== void 0
      });
      repairAliases.clear();
      runAheadSensitiveHookIds.clear();
      runAheadStats.repairMs += Date.now() - startedAt;
      recordRunAheadSpan();
    }
    function writeOutcomeAhead(data, params, context) {
      const occurredAt = /* @__PURE__ */ new Date();
      const slot = writer.predictNextSlot();
      const event = {
        ...data,
        runId,
        eventId: slotToEventId(slot),
        createdAt: occurredAt
      };
      speculativeSlots.add(slot);
      speculativeEvents.add(event);
      const releaseContext = noteRunAheadContext(context);
      const commit = writer.createAhead(data, {
        ...params,
        ...slotSnapshot(),
        resolveData: REPLAY_RESOLVE_DATA,
        occurredAt
      }, (result) => {
        const committed = result.event;
        for (const below of result.events ?? []) {
          checkRunAheadHazard(below, "skipped-slot report");
        }
        if (!committed || +new Date(committed.createdAt) !== +occurredAt) {
          disableRunAheadFor(world);
          throw new RunAheadStopError("the World does not record an in-band write at its occurredAt");
        }
        if (eventIdToSlot(committed.eventId) !== slot) {
          repairAliases.set(event.eventId, committed.eventId);
          markRunAheadRepair("outcome");
        }
      });
      const settled = commit.then((result) => {
        releaseContext();
        speculativeSlots.delete(slot);
        speculationsBySlot.delete(slot);
        if (!runAheadRepair) {
          speculativeEvents.delete(event);
          pendingAbsorbs.push(result);
        } else {
          repairWrites.push(result);
        }
        notifyProgress();
      }, (error) => {
        releaseContext();
        speculationsBySlot.delete(slot);
        if (runAheadFailure === void 0) {
          runAheadStats.failureStops++;
          recordRunAheadSpan();
        }
        runAheadFailure ??= error;
        notifyProgress();
      });
      speculationsBySlot.set(slot, { event, settled });
      return { event };
    }
    function writeCreationAhead(events, context) {
      assert(log, "The event log is loaded to run ahead");
      const occurredAt = /* @__PURE__ */ new Date();
      const first = writer.predictNextSlot();
      const speculative = events.map((data, index) => ({
        ...data,
        runId,
        eventId: slotToEventId(first + index),
        createdAt: occurredAt
      }));
      const releaseContext = noteRunAheadContext(context);
      const postSentAtMs = Date.now();
      const verifyCreation = (result) => {
        for (const below of result.events ?? []) {
          checkRunAheadHazard(below, "skipped-slot report");
        }
        result.results.forEach((item, index) => {
          if (item.error === void 0 && item.event.eventType === "step_started" && item.event.correlationId) {
            committedStarts.add(item.event.correlationId);
          }
          if (item.error !== void 0) {
            throw new RunAheadStopError(`a speculative ${events[index]?.eventType} was refused (${item.status}: ${item.message})`);
          }
          if (+new Date(item.event.createdAt) !== +occurredAt) {
            disableRunAheadFor(world);
            throw new RunAheadStopError("the World does not record an in-band write at its occurredAt");
          }
          if (eventIdToSlot(item.event.eventId) !== first + index) {
            const predicted = speculative[index];
            if (predicted) {
              repairAliases.set(predicted.eventId, item.event.eventId);
            }
            markRunAheadRepair("creation");
          }
        });
      };
      const commit = writer.createBatchAhead(events.map((event) => ({
        event,
        occurredAt,
        ...event.eventType === "step_started" ? { computeInstanceId: getComputeInstanceId() } : {}
      })), {
        ...slotSnapshot(),
        ...requestId ? { requestId } : {}
      }, verifyCreation);
      const settled = commit.then((result) => {
        releaseContext();
        speculative.forEach((_, index) => {
          speculativeSlots.delete(first + index);
          speculationsBySlot.delete(first + index);
        });
        {
          const items = [];
          let firstItem = true;
          for (const item of result.results) {
            if (item.error !== void 0)
              continue;
            items.push({
              event: item.event,
              ...firstItem ? {
                events: result.events,
                hasMore: result.hasMore
              } : {}
            });
            firstItem = false;
          }
          if (!runAheadRepair) {
            for (const event of speculative) {
              speculativeEvents.delete(event);
            }
            pendingAbsorbs.push(...items);
          } else {
            repairWrites.push(...items);
          }
        }
        notifyProgress();
      }, (error) => {
        releaseContext();
        speculative.forEach((_, index) => {
          speculationsBySlot.delete(first + index);
        });
        if (runAheadFailure === void 0) {
          runAheadStats.failureStops++;
          recordRunAheadSpan();
        }
        runAheadFailure ??= error;
        notifyProgress();
      });
      const starts = /* @__PURE__ */ new Map();
      speculative.forEach((event, index) => {
        speculativeSlots.add(first + index);
        speculativeEvents.add(event);
        speculationsBySlot.set(first + index, {
          event,
          settled
        });
        prepareReplayEvent(event);
        if (event.eventType === "step_started" && event.correlationId) {
          starts.set(event.correlationId, {
            event,
            postSentAtMs,
            completedAtMs: postSentAtMs
          });
        }
      });
      indexOf(log.events).merge(speculative);
      return starts;
    }
    const inlineDeadlineMs = invocationStartTime + noInlineReplayAfterMs;
    const inlineMarginMs = getInlineStepDeadlineMarginMs();
    const lingerForExternalWork = async (observedHookIds) => {
      if (!world.events.subscribe || !log)
        return false;
      const lingerMs = getOrchestratorLingerMsFor(externalWorkOf(log.events, observedHookIds));
      if (lingerMs <= 0)
        return false;
      const untilMs = Math.min(Date.now() + lingerMs, inlineDeadlineMs - inlineMarginMs);
      if (untilMs <= Date.now())
        return false;
      ensureLiveFeed();
      if (!liveFeed?.isLive) {
        runtimeLogger.debug("Not lingering: live event feed is down", {
          workflowRunId: runId
        });
        return false;
      }
      const startedAtMs = Date.now();
      replayBudget.pause();
      try {
        while (true) {
          const remainingMs = untilMs - Date.now();
          if (remainingMs <= 0)
            break;
          let handle;
          await Promise.race([
            waitForProgress(),
            new Promise((resolve) => {
              handle = setTimeout(resolve, remainingMs);
            })
          ]);
          clearTimeout(handle);
          progressWaiter = void 0;
          if (pendingFeedEvents.some((event) => !isOwnEvent(event)) || dueWaits(log.events, Date.now(), wakeUpWaits).length > 0) {
            runtimeLogger.debug("Lingering delivery resumed", {
              workflowRunId: runId,
              lingeredMs: Date.now() - startedAtMs
            });
            return true;
          }
          if (!liveFeed?.isLive) {
            runtimeLogger.debug("Lingering delivery ended: live event feed went down", {
              workflowRunId: runId,
              lingeredMs: Date.now() - startedAtMs
            });
            return false;
          }
        }
      } finally {
        replayBudget.resume();
      }
      runtimeLogger.debug("Lingering delivery found no new work", {
        workflowRunId: runId,
        lingeredMs: Date.now() - startedAtMs
      });
      return false;
    };
    const enforceEventLimit = (events) => {
      if (maxEventsLimit === void 0)
        return;
      const workflowEventCount = countWorkflowEvents(events);
      if (workflowEventCount >= maxEventsLimit) {
        throw eventLimitError(events);
      }
      maybeWarnApproachingEventLimit({
        runId,
        workflowName,
        eventCount: workflowEventCount,
        limit: maxEventsLimit,
        isQuickJS: false
      });
    };
    try {
      while (true) {
        loopIteration++;
        assert(log, "The event log is loaded in the loop");
        if (replayBudget.isExhausted()) {
          await handleReplayBudgetExhausted({
            runId,
            workflowName,
            requestId,
            attempt: metadata.attempt,
            limitMs: replayBudget.configuredLimitMs,
            slotSnapshot: slotSnapshot(),
            runSpecVersion: run.specVersion,
            writeEvent: (data, params) => writeInBand(data, params)
          });
          return void 0;
        }
        if (Date.now() >= inlineDeadlineMs) {
          runtimeLogger.info("Invocation deadline reached, handing the run to the next delivery", {
            workflowRunId: runId,
            loopIteration,
            elapsedMs: Date.now() - invocationStartTime
          });
          continuation.exit = "deadline";
          await wakeSelf();
          return void 0;
        }
        let replayStart = 0;
        try {
          if (runAheadRepair) {
            await settleRunAhead();
            if (runAheadFailure !== void 0) {
              throw runAheadFailure;
            }
            await repairRunAhead();
          }
          flushPending();
          if (logBehind)
            await loadAfter();
          assert(log, "The event log is loaded in the loop");
          if (hasRecordedTerminalRunEvent(log.events, runId)) {
            forgetConsumedPosition(world, runId);
            return void 0;
          }
          const due = dueWaits(log.events, Date.now(), wakeUpWaits);
          if (due.length > 0) {
            for (const next of chainTimersBeforeCompletion({
              openWaits: openWaits(log.events),
              completing: due.map((wait) => wait.correlationId)
            })) {
              if (!timedWaits.has(next.correlationId)) {
                await sendWaitTimer(next);
              }
            }
          }
          for (const wait of due) {
            wakeUpWaits.delete(wait.correlationId);
            const completed = await createEvent({
              eventType: "wait_completed",
              specVersion: SPEC_VERSION_SINGLE_ORCHESTRATOR,
              correlationId: wait.correlationId,
              eventData: { resumeAt: wait.resumeAt }
            }, { requestId });
            if (consumeOwnResolvingWrite(indexOf(log.events), preparedResult(completed)).type === "reload") {
              session = null;
              await fullLoad();
            }
          }
          assert(log, "The event log is loaded in the loop");
          if (due.length > 0)
            await armTimers(log.events, "other-chains");
          if (speculationsBySlot.size > 0 && indexOf(log.events).slotGap() !== void 0) {
            if (await drainRunAhead() === "repair") {
              await repairRunAhead();
            }
            await writer.idle();
            flushPending();
          }
          if (indexOf(log.events).slotGap() !== void 0) {
            const settled = await settleEventSlotGap(runId, { events: log.events, cursor: log.cursor }, { specVersion: SPEC_VERSION_SINGLE_ORCHESTRATOR });
            if (settled.log.events !== log.events) {
              session = null;
            }
            log = {
              events: settled.log.events,
              cursor: settled.log.cursor
            };
            if (settled.gap !== void 0) {
              throw new CorruptedEventLogError(`Event log for run ${runId} has a hole at slot ${settled.gap.firstMissingSlot}: ${settled.gap.missingCount} of the ${settled.gap.maxSlot} slots up to the log's maximum hold no event.`);
            }
          }
          if (hasRecordedTerminalRunEvent(log.events, runId)) {
            forgetConsumedPosition(world, runId);
            return void 0;
          }
          enforceEventLimit(log.events);
          runtimeLogger.debug("Starting workflow execution", {
            workflowRunId: runId,
            loopIteration,
            eventCount: log.events.length,
            executionMode: session ? "retained" : "replay"
          });
          replayStart = Date.now();
          if (resumeTracking) {
            resumeTracking.replayStartedAtMs ??= replayStart;
          }
          const replayPayloadCache2 = startReplayPayloadCache(workflowRun);
          assert(replayPayloadCache2, "Node workflow replay requires payload preparation");
          const payloadPrewarm = replayPayloadCache2.prewarm(workflowRun, log.events);
          passConsumedSlot = indexOf(log.events).maxSlot() ?? 0;
          const rebase = pendingRebase;
          pendingRebase = void 0;
          let workflowResult = session ? await resumeWorkflow(session, log.events, rebase) : { type: "replay" };
          if (rebase && workflowResult.type !== "replay") {
            runAheadStats.repairsRetained++;
            recordRunAheadSpan();
          }
          const servedByRetained = session !== null && workflowResult.type !== "replay";
          if (workflowResult.type === "replay") {
            session = null;
            const compiled = startWorkflowCompile(workflowRun);
            assert(compiled || dynamicWorkflowScripts, "Node workflow replay requires compiled scripts");
            workflowResult = await replayWorkflow({
              workflowCode: effectiveWorkflowCode,
              workflowRun,
              events: log.events,
              encryptionKey: await encryptionKey.value,
              replayPayloadCache: replayPayloadCache2,
              ...compiled ?? dynamicWorkflowScripts ? {
                compiledWorkflowScripts: await (compiled ?? dynamicWorkflowScripts)
              } : {},
              worldCapabilities: world.capabilities,
              drainPendingQueue: pendingQueueDrain(world, (data, params) => writeInBand(data, params)),
              // `start({ experimental_hook })` runs: the body's createHook with the start
              // token binds to the Hook the admission created. Undefined for
              // every other run.
              startHook: resolveRunStartHook({
                events: log.events,
                workflowRun,
                runInput
              })
            });
          }
          await payloadPrewarm;
          if (workflowResult.type === "completed") {
            replayRecoveryReporter.activate();
            let completed;
            try {
              completed = await createEvent({
                eventType: "run_completed",
                specVersion: SPEC_VERSION_SINGLE_ORCHESTRATOR,
                eventData: { output: workflowResult.output }
              }, { requestId });
            } catch (err) {
              if (EntityConflictError.is(err) || RunExpiredError.is(err)) {
                runtimeLogger.info("Tried completing workflow run, but run has already finished.", { workflowRunId: runId, message: err.message });
                return void 0;
              }
              throw err;
            }
            forgetConsumedPosition(world, runId);
            const recordedStatus = completed.run?.status;
            if (recordedStatus !== void 0 && recordedStatus !== "completed") {
              runtimeLogger.info("Run reached another terminal state first; not dispatching completion hooks", { workflowRunId: runId, status: recordedStatus });
              return void 0;
            }
            await afterRunCompleted(world, completed.run ?? workflowRun ?? runId, workflowName);
            span?.setAttributes({
              ...WorkflowRunStatus("completed")
            });
            return void 0;
          }
          replayRecoveryReporter.activate();
          const suspension = workflowResult.suspension;
          session = workflowResult.session;
          if (resumeTracking && suspension.stepCount > 0) {
            resumeTracking.nextStepEncounteredAtMs ??= Date.now();
          }
          const suspensionMessage = buildWorkflowSuspensionMessage(suspension.stepCount, suspension.hookCount, suspension.waitCount);
          if (suspensionMessage) {
            runtimeLogger.debug(suspensionMessage);
          }
          const outcome = await handleOrchestratorSuspension(suspension, workflowRun, log, Date.now() - replayStart, servedByRetained);
          if (outcome.type === "return") {
            return outcome.result;
          }
          if (outcome.type === "reload-full") {
            await settleRunAhead();
            if (runAheadFailure !== void 0) {
              throw runAheadFailure;
            }
            if (runAheadRepair) {
              await repairRunAhead();
            } else {
              session = null;
              await fullLoad();
            }
          } else if (outcome.type === "reload") {
            if (!outcome.retainSession)
              session = null;
            await loadAfter();
          } else if (!outcome.retainSession) {
            session = null;
          }
        } catch (err) {
          if (OrchestratorSupersededError.is(err) || writer.isSuperseded || // A failed turbo `run_started` stopped every
          // write; the delivery ends on its error.
          turboStartFailure || // So did a speculative write that failed or
          // failed its check.
          RunAheadStopError.is(err) || RunAheadStopError.is(writer.stopCause) || runAheadFailure !== void 0) {
            throw err;
          }
          if (isRetryableWorldError(err) || isQueueSendFailure(err)) {
            runLogger.warn("Transient world error during replay; redelivering via queue instead of failing the run", {
              errorName: err instanceof Error ? err.name : "UnknownError",
              errorMessage: err instanceof Error ? err.message : String(err),
              deliveryAttempt: metadata.attempt
            });
            throw err;
          }
          if (ReplayDivergenceError.is(err)) {
            const recovery2 = recordDivergence(err);
            if (recovery2.type === "fail") {
              return await failRun(recovery2.error, effectiveWorkflowCode, recovery2.divergenceCount, recovery2.logFields);
            }
            await settleRunAhead();
            if (runAheadFailure !== void 0)
              throw runAheadFailure;
            if (runAheadRepair)
              await repairRunAhead();
            session = null;
            pendingRebase = void 0;
            await fullLoad();
            continue;
          }
          if (replayStart > 0) {
            replayRecoveryReporter.activate();
          }
          return await failRun(err, effectiveWorkflowCode);
        }
      }
    } finally {
      await drainInline();
    }
    async function handleOrchestratorSuspension(suspension, run2, loaded, replayDurationMs, retained) {
      const compression = (run2.specVersion ?? 0) >= SPEC_VERSION_SUPPORTS_COMPRESSION;
      const hasAttributes = suspension.attributeCount > 0;
      const replayedEvents = loaded.events.slice();
      const otherItems = suspension.items.filter((item) => item.type !== "step" && item.type !== "wait");
      const hookAwaitingConflict = suspension.items.some((item) => item.type === "hook" && !item.hasCreatedEvent && item.hasConflictAwaiter === true);
      if (runAheadFailure !== void 0)
        throw runAheadFailure;
      writer.assertActive();
      const gateRunnable = analyzeLogSteps(replayedEvents).filter((step) => step.runnableInline && !ranInline.has(step.correlationId));
      const gateMayInline = !hookAwaitingConflict && mayStartInlineStep({
        nowMs: Date.now(),
        deadlineMs: inlineDeadlineMs,
        marginMs: inlineMarginMs
      });
      const gateSlots = gateMayInline ? Math.max(0, getMaxInlineSteps() - gateRunnable.length - inFlight.size) : 0;
      const gateNewSteps = suspension.items.flatMap((item) => item.type === "step" && !item.hasCreatedEvent ? [item.correlationId] : []);
      const selfStepIds = /* @__PURE__ */ new Set([
        ...selfWrittenStepIds(),
        ...gateRunnable.map((step) => step.correlationId),
        ...gateNewSteps.slice(0, gateSlots)
      ]);
      const schedulesInline = gateMayInline && (gateRunnable.length > 0 || gateSlots > 0 && gateNewSteps.length > 0);
      const waitWindowEndMs = inlineDeadlineMs + getOpenWaitClockSkewMs();
      const observation = observeOutOfBandWriters({
        items: suspension.items,
        observedHookIds: suspension.observedHookIds,
        selfExecutedStepIds: selfStepIds,
        waitDue: openWaits(replayedEvents).some((wait) => wait.resumeAtMs <= waitWindowEndMs) || suspension.items.some((item) => item.type === "wait" && +new Date(item.resumeAt) <= waitWindowEndMs)
      });
      let boundaryRunAhead;
      if (schedulesInline) {
        if (observation.inert) {
          outOfBandBoundaries.inert++;
        } else {
          if (observation.observedHookCount > 0) {
            outOfBandBoundaries.observedHook++;
          }
          if (observation.unknownHookCount > 0) {
            outOfBandBoundaries.unknownHook++;
          }
          if (observation.abortSignalHookCount > 0) {
            outOfBandBoundaries.abortSignal++;
          }
          if (observation.systemHookCount > 0) {
            outOfBandBoundaries.systemHook++;
          }
          if (observation.externalStepCount > 0) {
            outOfBandBoundaries.externalStep++;
          }
          if (observation.waitDue)
            outOfBandBoundaries.waitDue++;
        }
        if (runAheadDepth > 0 && observation.inert) {
          runAheadStats.runAhead++;
          boundaryRunAhead = runAheadContextFor({
            observation,
            hookItems: suspension.items.flatMap((item) => item.type === "hook" ? [item] : []),
            observedHookIds: suspension.observedHookIds,
            selfStepIds
          });
        } else if (runAheadDepth > 0) {
          runAheadStats.drained++;
        }
        recordRunAheadSpan();
      }
      if (!observation.inert && (speculationsBySlot.size > 0 || runAheadRepair)) {
        if (await drainRunAhead() === "repair") {
          await repairRunAhead();
          return { type: "continue", retainSession: false };
        }
        flushPending();
        if (log && hasUnconsumedForeignEvent(log.events)) {
          return { type: "continue", retainSession: true };
        }
      }
      let hookResult;
      if (otherItems.length > 0) {
        try {
          hookResult = await handleSuspension({
            suspension: Object.assign(Object.create(Object.getPrototypeOf(suspension)), suspension, { items: otherItems, steps: otherItems }),
            world,
            run: run2,
            span,
            requestId,
            eventLog: loaded,
            replayRecoveryReporter,
            forceClaimVictimWakes,
            writeEvent: (data, params) => writeInBand(data, params)
          });
        } catch (suspensionError) {
          if (OrchestratorSupersededError.is(suspensionError) || !FatalError.is(suspensionError)) {
            throw suspensionError;
          }
          return {
            type: "return",
            result: await failRun(suspensionError, effectiveWorkflowCode)
          };
        }
      }
      if (hookResult && hookResult.hookConflictCorrelationIds.length > 0) {
        const fresh = hookResult.hookConflictCorrelationIds.filter((id) => !continuedHookIds.has(id));
        if (fresh.length > 0) {
          for (const id of fresh)
            continuedHookIds.add(id);
          return { type: "continue", retainSession: true };
        }
        continuation.exit = "hook-conflict";
        await wakeSelf();
        return { type: "return", result: void 0 };
      }
      if (hasAttributes) {
        return { type: "reload", retainSession: true };
      }
      if (hookResult && hookResult.awaitedHookCorrelationIds.length > 0) {
        const fresh = hookResult.awaitedHookCorrelationIds.filter((id) => !continuedHookIds.has(id));
        if (fresh.length > 0) {
          for (const id of fresh)
            continuedHookIds.add(id);
          return { type: "continue", retainSession: true };
        }
      }
      const logSteps = analyzeLogSteps(replayedEvents);
      const runnableInline = logSteps.filter((step) => step.runnableInline && !ranInline.has(step.correlationId));
      const mayInline = !hookAwaitingConflict && mayStartInlineStep({
        nowMs: Date.now(),
        deadlineMs: inlineDeadlineMs,
        marginMs: inlineMarginMs
      });
      const inlineSlots = mayInline ? Math.max(0, getMaxInlineSteps() - runnableInline.length - inFlight.size) : 0;
      if (turboOptimistic && suspension.items.some((item) => item.type !== "step" && item.type !== "attribute")) {
        turboOptimistic = false;
      }
      let deferAbsorbs = false;
      const plan = await planStepsAndWaits({
        suspension,
        run: run2,
        writer,
        onCommitted: (result) => {
          if (deferAbsorbs)
            pendingAbsorbs.push(result);
          else
            absorbWrite(result);
        },
        eventCount: () => slotSnapshot().eventCount,
        encryptionKey: await encryptionKey.value,
        compression,
        creatorMessageId,
        inlineSlots,
        requestId
      });
      const startsAhead = plan.steps.every((step) => mayRunBeforeItsStart(step.stepName));
      const optimisticCreation = turboOptimistic && mayInline && startsAhead && plan.steps.length > 0 && plan.failedCount === 0 && plan.waitCount === 0 && plan.steps.every((step) => step.inline);
      const inlinePlanned = plan.steps.filter((step) => step.inline);
      const optimisticFanOut = !optimisticCreation && turboOptimistic && mayInline && plan.failedCount === 0 && plan.waitCount === 0 && inlinePlanned.length > 0 && inlinePlanned.length < plan.steps.length && inlinePlanned.every((step) => mayRunBeforeItsStart(step.stepName));
      const backgroundMessagesOf = (batch) => batch.createdSteps.flatMap((step) => step.inline ? [] : [
        {
          correlationId: step.correlationId,
          stepName: step.stepName,
          stepCreatedEventId: step.event?.eventId,
          ...step.event ? { stepCreatedAt: new Date(step.event.createdAt) } : {},
          input: step.input
        }
      ]);
      let created;
      let newInline;
      let creationGate;
      const speculativeCreation = boundaryRunAhead !== void 0 && mayInline && startsAhead && writer.supportsBatch && plan.steps.length > 0 && plan.failedCount === 0 && plan.waitCount === 0 && plan.steps.every((step) => step.inline) && // One speculative batch; a larger fan-out, by events
      // or by bytes, commits in chunks on the awaited path.
      plan.events.length <= MAX_BATCH_EVENTS && plan.events.reduce((sum, event) => sum + creationBatchBytes(event), 0) <= MAX_IN_BAND_CREATION_BATCH_BYTES && // Every body of the batch starts before it commits, and
      // a stop that refuses it runs each of them again, so its
      // steps count against the depth. The first is the step a
      // sequential loop runs ahead with, which the depth has
      // always allowed beside its unconfirmed outcomes; the
      // rest of a fan-out counts, so one stop runs at most
      // `WORKFLOW_RUN_AHEAD_DEPTH` bodies again.
      withinRunAheadDepth(plan.steps.slice(1).map((step) => step.correlationId));
      if (speculativeCreation && boundaryRunAhead) {
        const starts = writeCreationAhead(plan.events, boundaryRunAhead);
        created = {
          createdSteps: [],
          failedStepCorrelationIds: /* @__PURE__ */ new Set(),
          createdWaits: [],
          serializationBlockerCount: plan.serializationBlockerCount,
          serializationBlockers: plan.serializationBlockers
        };
        newInline = plan.steps.map((step) => {
          const started = starts.get(step.correlationId);
          return started ? { ...step, started } : step;
        });
      } else if (optimisticCreation) {
        deferAbsorbs = true;
        const committing = plan.commit();
        creationGate = committing.then((result) => {
          if (result.createdSteps.length < plan.steps.length) {
            throw new WorkflowWorldError("A step_created of an inline step started ahead of its commit was not committed", { status: 503 });
          }
          return new Map(result.createdSteps.map((step) => [step.correlationId, step]));
        });
        creationGate.catch(() => {
        });
        const inFlightCreation = creationGate.then(() => {
        }, () => {
        });
        creationsInFlight.add(inFlightCreation);
        void inFlightCreation.then(() => creationsInFlight.delete(inFlightCreation));
        created = {
          createdSteps: [],
          failedStepCorrelationIds: /* @__PURE__ */ new Set(),
          createdWaits: [],
          serializationBlockerCount: plan.serializationBlockerCount,
          serializationBlockers: plan.serializationBlockers
        };
        newInline = plan.steps;
      } else if (optimisticFanOut) {
        deferAbsorbs = true;
        const chunks = plan.commitInChunks((batch) => trackInFlightCreation(enqueueStepMessages(run2, backgroundMessagesOf(batch))));
        creationBatchesQueuing.add(chunks.queued);
        void chunks.queued.then(() => creationBatchesQueuing.delete(chunks.queued));
        trackInFlightCreation(chunks.first.then((first) => enqueueStepMessages(run2, backgroundMessagesOf(first))));
        trackInFlightCreation(chunks.rest);
        creationGate = chunks.first.then((first) => {
          const inline = new Map(first.createdSteps.flatMap((step) => step.inline ? [[step.correlationId, step]] : []));
          if (inlinePlanned.some((step) => !inline.has(step.correlationId))) {
            throw new WorkflowWorldError("A step_started of an inline step started ahead of its commit was not committed", { status: 503 });
          }
          return inline;
        });
        creationGate.catch(() => {
        });
        created = {
          createdSteps: [],
          failedStepCorrelationIds: /* @__PURE__ */ new Set(),
          createdWaits: [],
          serializationBlockerCount: plan.serializationBlockerCount,
          serializationBlockers: plan.serializationBlockers
        };
        newInline = inlinePlanned;
      } else if (writer.supportsBatch && plan.events.length > MAX_BATCH_EVENTS && plan.failedCount === 0 && plan.waitCount === 0) {
        const chunks = plan.commitInChunks((batch) => trackInFlightCreation(enqueueStepMessages(run2, backgroundMessagesOf(batch))));
        creationBatchesQueuing.add(chunks.queued);
        void chunks.queued.then(() => creationBatchesQueuing.delete(chunks.queued));
        created = await chunks.first;
        deferAbsorbs = true;
        newInline = created.createdSteps.filter((step) => step.inline);
        trackInFlightCreation(chunks.rest);
      } else {
        await armWaitsBeforeCreation(plan.events);
        created = await plan.commit();
        newInline = created.createdSteps.filter((step) => step.inline);
      }
      if (created.failedStepCorrelationIds.size > 0) {
        return { type: "reload", retainSession: false };
      }
      const serializationBlockerCount = created.serializationBlockerCount + (hookResult?.serializationBlockerCount ?? 0);
      const retention = getRetentionDecision({
        suspension,
        serializationBlockerCount,
        invocationContinuation: true
      });
      const retain = retention.retain;
      if (!retention.retain) {
        runtimeLogger.debug("Retained VM not kept", {
          workflowRunId: runId,
          workflowVmRetentionReason: retention.reason,
          ...serializationBlockerCount > 0 ? serializationBlockerLogMetadata([
            ...created.serializationBlockers,
            ...hookResult?.serializationBlockers ?? []
          ].slice(0, GUEST_CODE_EXECUTION_SAMPLE_LIMIT), serializationBlockerCount) : {}
        });
      }
      const reenqueue = stepResends(replayedEvents);
      const toEnqueue = [];
      for (const step of created.createdSteps) {
        if (step.inline)
          continue;
        toEnqueue.push({
          correlationId: step.correlationId,
          stepName: step.stepName,
          stepCreatedEventId: step.event?.eventId,
          ...step.event ? { stepCreatedAt: new Date(step.event.createdAt) } : {},
          input: step.input
        });
      }
      for (const step of logSteps) {
        if (!reenqueue.has(step.correlationId))
          continue;
        if (sentStepMessages.has(step.correlationId))
          continue;
        noteResent(step.correlationId);
        toEnqueue.push({
          correlationId: step.correlationId,
          stepName: step.stepName,
          resent: true,
          stepCreatedEventId: step.createdEventId,
          ...step.createdAt ? { stepCreatedAt: step.createdAt } : {},
          // A step that started (an inline step's retry, or on recovery a
          // background step whose attempt died) carries its next attempt,
          // so its handler reads the log before it runs the body.
          ...step.inline || step.starts > 0 ? { stepAttempt: step.starts + 1 } : {}
        });
      }
      const willRunInline = mayInline && (newInline.length > 0 || runnableInline.length > 0);
      let dispatchedTiming;
      if (!willRunInline && toEnqueue.length > 0) {
        dispatchedTiming = resumeTimingForMessage(resumeTracking);
        if (dispatchedTiming)
          resumeTracking = void 0;
      }
      const inlineToRun = [];
      if (mayInline) {
        for (const step of newInline) {
          const started = startedFromBatch(step.started);
          const gate = creationGate;
          inlineToRun.push({
            correlationId: step.correlationId,
            stepName: step.stepName,
            input: step.input,
            attempt: 1,
            ...started ? { started } : {},
            ...step.startRefusal ? { startRefusal: step.startRefusal } : {},
            ...gate ? {
              // The creation-bearing start once the
              // batch committed it, or its refusal.
              startAfter: observed(gate.then((steps) => {
                const committed = steps.get(step.correlationId);
                if (committed?.startRefusal) {
                  throw committed.startRefusal;
                }
                return startedFromBatch(committed?.started);
              }))
            } : {}
          });
        }
        for (const step of runnableInline) {
          if (step.starts > 0) {
            runtimeLogger.debug("Re-running an open inline step", {
              workflowRunId: runId,
              correlationId: step.correlationId,
              starts: step.starts,
              messageId: metadata.messageId,
              deliveryCount: metadata.deliveryCount,
              attempt: metadata.attempt,
              requestId,
              loopIteration
            });
          }
          const createdEvent = replayedEvents.find((event) => event.eventId === step.createdEventId);
          const loadedInput = createdEvent?.eventType === "step_created" || createdEvent?.eventType === "step_started" ? createdEvent.eventData?.input : void 0;
          inlineToRun.push({
            correlationId: step.correlationId,
            stepName: step.stepName,
            createdEventId: step.createdEventId,
            // A World may leave step inputs out of replay
            // loads; read it back only then.
            ...loadedInput !== void 0 ? { input: loadedInput } : {},
            attempt: step.starts + 1,
            ...step.firstStartedAt ? { firstStartedAt: step.firstStartedAt } : {},
            ...step.lastStartedAt ? { lastStartedAt: step.lastStartedAt } : {}
          });
        }
      }
      const dispatching = enqueueStepMessages(run2, toEnqueue, void 0, dispatchedTiming);
      if (inlineToRun.length > 0 && toEnqueue.length > 0) {
        trackInFlightCreation(dispatching);
      } else {
        await dispatching;
      }
      if (inlineToRun.length > 0) {
        const latencyTracking = computeStepLatencyTracking({
          events: replayedEvents,
          invocationStartedClean: invocationStartedClean === true,
          // Turbo's synthesized run has a local-clock
          // `createdAt`; only the run id's time is trusted.
          runCreatedAtMs: runIdCreatedAt(runId) ?? (turbo ? void 0 : +run2.createdAt),
          runStartedReceivedAtMs,
          replayMs: replayDurationMs,
          preStepBlockingMs,
          preStepBlockingBeforeAttrMs: void 0,
          suspensionHasWaits: suspension.waitCount > 0,
          suspensionCreatedHooks: suspension.hookCount > 0,
          turbo,
          retained
        });
        preStepBlockingMs += hookResult?.hookCreationMs ?? 0;
        const ran = await runInlineSteps(run2, inlineToRun, latencyTracking, boundaryRunAhead);
        return ran.type === "continue" ? { type: "continue", retainSession: retain } : ran;
      }
      if (inFlight.size > 0 || settledInline.length > 0) {
        const progressed = await awaitInlineProgress(run2);
        return progressed.type === "continue" ? { type: "continue", retainSession: retain } : progressed;
      }
      while (creationsInFlight.size > 0) {
        await Promise.allSettled([...creationsInFlight]);
      }
      if (trailingCreationFailure !== void 0) {
        throw trailingCreationFailure;
      }
      flushPending();
      const wroteSomething = created.createdSteps.length > 0 || created.createdWaits.length > 0 || hookResult !== void 0 && otherItems.length > 0;
      if (speculationsBySlot.size > 0 || runAheadRepair) {
        if (await drainRunAhead() === "repair") {
          await repairRunAhead();
          return { type: "continue", retainSession: false };
        }
        flushPending();
      }
      if (wroteSomething)
        await loadAfter();
      assert(log, "The event log is loaded on suspend");
      if (log.events.some((event) => {
        const slot = eventIdToSlot(event.eventId);
        return slot !== null && slot > passConsumedSlot && !ownSlots.has(slot) && event.eventType !== "noop";
      })) {
        return { type: "continue", retainSession: false };
      }
      if (await lingerForExternalWork(suspension.observedHookIds)) {
        return { type: "continue", retainSession: retain };
      }
      await armNearDueTimers(log.events);
      await armTimers(log.events);
      recordConsumedPosition(world, runId, {
        slot: indexOf(log.events).maxSlot() ?? 0,
        ...nextTimerAt(log.events)
      });
      return { type: "return", result: void 0 };
    }
    async function runInlineSteps(run2, steps, latencyTracking, runAhead) {
      assert(log, "The event log is loaded for inline steps");
      const optimistic = turboOptimistic || runAhead !== void 0;
      ensureLiveFeed();
      const tracking = resumeTracking;
      resumeTracking = void 0;
      const stepEncryptionKey = await encryptionKey.value;
      let first = true;
      for (const step of steps) {
        if (ranInline.has(step.correlationId))
          continue;
        ranInline.add(step.correlationId);
        const isFirst = first;
        first = false;
        const body = (async () => {
          const input = step.input ?? await readStepInput(step.createdEventId);
          return runStepSingleFlight(runId, step.correlationId, () => executeStep({
            stateContext: replayPayloadCache?.stateContext,
            world,
            createEvent: async (data, params) => {
              if (data.eventType === "step_retrying") {
                retriedInBackground.set(step.correlationId, data.eventData.attempt ?? step.attempt);
              }
              if (data.eventType === "step_completed" || data.eventType === "step_failed" || data.eventType === "step_retrying") {
                while (creationBatchesQueuing.size > 0) {
                  await Promise.all([...creationBatchesQueuing]);
                }
              }
              if (runAhead && (data.eventType === "step_completed" || data.eventType === "step_failed")) {
                if (!withinRunAheadDepth([step.correlationId])) {
                  runAheadStats.depthCap++;
                  recordRunAheadSpan();
                  while (!withinRunAheadDepth([step.correlationId]) && !runAheadRepair && runAheadFailure === void 0 && !writer.isStopped && speculationsBySlot.size > 0) {
                    await Promise.race([...speculationsBySlot.values()].map((s) => s.settled));
                  }
                }
                if (withinRunAheadDepth([step.correlationId])) {
                  return writeOutcomeAhead(data, params, runAhead);
                }
              }
              const result = await writer.create(withRetryCreator(data, creatorMessageId), {
                ...params,
                ...slotSnapshot(),
                resolveData: REPLAY_RESOLVE_DATA
              });
              pendingAbsorbs.push(result);
              return result;
            },
            workflowRunId: runId,
            workflowDeploymentId: run2.deploymentId,
            workflowName,
            workflowStartedAt,
            rootRunId: rootRunIdFrom(run2.attributes, runId),
            requestId,
            stepId: step.correlationId,
            stepName: step.stepName,
            encryptionKey: stepEncryptionKey,
            runSpecVersion: run2.specVersion,
            attempt: step.attempt,
            ...step.firstStartedAt ? { firstStartedAt: step.firstStartedAt } : {},
            ...step.lastStartedAt ? { lastStartedAt: step.lastStartedAt } : {},
            input,
            ...step.started ? { started: step.started } : {},
            ...step.startRefusal ? { startRefusal: step.startRefusal } : {},
            // Turbo: optimistic for a step's first
            // attempt while turbo still allows it.
            forceOptimisticStart: optimistic && step.attempt === 1,
            ...runReadyBarrier ? { runReadyBarrier } : {},
            ...step.startAfter ? { startAfter: step.startAfter } : {},
            beforeBody: () => writer.assertActive(),
            // A retry moves the step to a message of its
            // own, sent once the retry is written, with a
            // step message's retention: a retry that would
            // land after it expires fails the step, as it
            // does for a background step.
            retryOutlivesMessage: (retryAtMs) => retryOutlivesMessage({
              messageCreatedAt: /* @__PURE__ */ new Date(),
              retentionSeconds: stepMessageRetentionSeconds(getStepFunction(step.stepName)?.maxRetries ?? DEFAULT_STEP_MAX_RETRIES),
              retryAtMs
            }),
            // Every step of the batch shares it: the
            // first to reach user code reports, so a
            // refused first step does not lose it.
            ...tracking ? { resumeTracking: tracking } : {},
            ...isFirst && latencyTracking ? { latencyTracking } : {}
          }), "debug");
        })();
        const tracked = body.then((value) => {
          settledInline.push({
            spec: step,
            outcome: { status: "fulfilled", value }
          });
        }, (reason) => {
          settledInline.push({
            spec: step,
            outcome: { status: "rejected", reason }
          });
        });
        inFlight.set(step.correlationId, tracked.finally(() => {
          inFlight.delete(step.correlationId);
          notifyProgress();
        }));
      }
      return awaitInlineProgress(run2);
    }
    async function awaitInlineProgress(run2) {
      if (log)
        await armTimers(log.events);
      replayBudget.pause();
      try {
        while (true) {
          await waitForProgress();
          if (settledInline.length > 0)
            break;
          if (runAheadFailure !== void 0)
            break;
          if (pendingFeedEvents.some((e) => !isOwnEvent(e))) {
            break;
          }
          if (log && dueWaits(log.events, Date.now()).length > 0) {
            break;
          }
          if (inFlight.size === 0)
            break;
        }
        while (creationsInFlight.size > 0) {
          await Promise.allSettled([...creationsInFlight]);
        }
        if (trailingCreationFailure !== void 0) {
          throw trailingCreationFailure;
        }
      } finally {
        replayBudget.resume();
      }
      flushPending();
      if (runAheadFailure !== void 0)
        throw runAheadFailure;
      const settled = settledInline.splice(0);
      const failures = settled.flatMap((item) => item.outcome.status === "rejected" ? [item.outcome.reason] : []);
      if (failures.length > 0) {
        throw failures.find((reason) => OrchestratorSupersededError.is(reason)) ?? failures[0];
      }
      let reload = false;
      for (const item of settled) {
        const step = item.spec;
        const result = item.outcome.value;
        if (result.type === "gone") {
          forgetConsumedPosition(world, runId);
          return { type: "return", result: void 0 };
        }
        if (result.type === "throttled") {
          throttledSeconds = Math.max(throttledSeconds ?? 0, result.timeoutSeconds);
          continue;
        }
        if (result.type === "retry") {
          if (!retriedInBackground.has(step.correlationId)) {
            retriedInBackground.set(step.correlationId, step.attempt);
          }
          await enqueueStepMessages(run2, [
            {
              correlationId: step.correlationId,
              stepName: step.stepName,
              stepAttempt: step.attempt + 1,
              ...step.createdEventId ? { stepCreatedEventId: step.createdEventId } : {},
              ...step.input ? { input: step.input } : {}
            }
          ], result.timeoutSeconds);
          continue;
        }
        if (result.type === "completed" && result.hasPendingOps) {
          pendingStreamOps = true;
        }
        assert(log, "The event log is loaded after inline steps");
        if (runAheadRepair) {
          reload = true;
        } else if (consumeOwnResolvingWrite(indexOf(log.events), preparedResult(result.result)).type === "reload") {
          reload = true;
        }
      }
      if (throttledSeconds !== void 0) {
        if (inFlight.size > 0)
          return awaitInlineProgress(run2);
        return {
          type: "return",
          result: { timeoutSeconds: throttledSeconds }
        };
      }
      if (pendingStreamOps && inFlight.size === 0) {
        continuation.exit = "pending-stream-ops";
        await wakeSelf();
        return { type: "return", result: void 0 };
      }
      return reload ? { type: "reload-full" } : { type: "continue", retainSession: true };
    }
    async function readStepInput(createdEventId) {
      if (createdEventId === void 0) {
        throw new WorkflowRuntimeError("An inline step has neither an input nor a creation event");
      }
      const created = await world.events.get(runId, createdEventId, {
        resolveData: "all",
        specVersion: SPEC_VERSION_SINGLE_ORCHESTRATOR
      });
      const input = created.eventType === "step_created" || created.eventType === "step_started" && stepCreationOf(created) !== void 0 ? created.eventData?.input : void 0;
      if (input === void 0) {
        throw new WorkflowRuntimeError(`Event "${createdEventId}" is not a step's creation`);
      }
      return input;
    }
    async function enqueueStepMessages(run2, steps, delaySeconds, hookResumeTiming2) {
      if (steps.length === 0)
        return;
      const traceCarrier = await nextTraceCarrier();
      await sendStepDispatchMessages(world, getWorkflowQueueName(workflowName, namespace), steps, (step, index) => stepDispatchMessage({
        run: run2,
        step,
        traceCarrier,
        delaySeconds,
        ...index === 0 && hookResumeTiming2 ? { hookResumeTiming: hookResumeTiming2 } : {}
      }));
      for (const step of steps)
        noteStepMessageSent(step.correlationId);
    }
    function ownedOpenWaits(events) {
      if (recoveryDelivery)
        return openWaits(events);
      const timerFor = waitContinuation?.correlationId;
      const ownedChains = ownedWaitChains({
        events,
        messageId: creatorMessageId,
        completedWaits,
        timerFor,
        redelivery: creatorDeliveryCount !== 1
      });
      return openWaits(events).filter((wait) => schedulesWaitTimer({
        wait: wait.event,
        correlationId: wait.correlationId,
        timerFor,
        ownedChains
      }));
    }
    async function armTimers(events, scope = "all") {
      const owned = ownedOpenWaits(events).filter((wait) => scope === "all" || wait.event !== void 0 && waitCreatorMessageId(wait.event) !== creatorMessageId);
      for (const wait of waitTimersToArm(owned, creatorMessageId, waitContinuation?.correlationId)) {
        if (!timedWaits.has(wait.correlationId))
          await sendWaitTimer(wait);
      }
    }
    async function armWaitsBeforeCreation(creating) {
      const now = Date.now();
      const created = creating.flatMap((request) => {
        if (request.eventType !== "wait_created" || !request.correlationId) {
          return [];
        }
        const resumeAtMs = +new Date(request.eventData.resumeAt);
        return resumeAtMs > now ? [{ correlationId: request.correlationId, resumeAtMs }] : [];
      });
      if (created.length === 0)
        return;
      const ownChain = openWaits(knownEvents()).filter((wait) => waitCreatorMessageId(wait.event) === creatorMessageId);
      for (const wait of waitTimersToArm([...ownChain, ...created], creatorMessageId, void 0)) {
        if ("event" in wait)
          continue;
        if (!timedWaits.has(wait.correlationId))
          await sendWaitTimer(wait);
      }
    }
    function knownEvents() {
      return [
        ...log?.events ?? [],
        ...[...ownOpenWaits.values()].filter((wait) => !log?.events.some((event) => event.eventId === wait.eventId))
      ];
    }
    async function armCreatedWaitTimers() {
      if (ownOpenWaits.size === 0)
        return;
      const events = [
        ...log?.events ?? [],
        ...[...ownOpenWaits.values()].filter((wait) => !log?.events.some((event) => event.eventId === wait.eventId))
      ];
      const ownChain = openWaits(events).filter((wait) => (waitCreatorMessageId(wait.event) ?? creatorMessageId) === creatorMessageId);
      for (const wait of waitTimersToArm(ownChain, creatorMessageId, void 0)) {
        if (ownOpenWaits.has(wait.correlationId) && !timedWaits.has(wait.correlationId)) {
          await sendWaitTimer(wait);
        }
      }
    }
    async function armNearDueTimers(events) {
      if (!mayHoldCoalescedTimer)
        return;
      const horizonMs = Date.now() + getNearDueWaitWindowSeconds() * 1e3;
      for (const wait of openWaits(events)) {
        if (wait.resumeAtMs > horizonMs)
          continue;
        if (!timedWaits.has(wait.correlationId)) {
          await sendWaitTimer(wait, { nearDue: true });
        }
      }
    }
    async function sendWaitTimer(wait, options = {}) {
      timedWaits.add(wait.correlationId);
      const now = Date.now();
      const attempt = waitContinuation?.correlationId === wait.correlationId ? waitContinuation.attempt + 1 : 0;
      const timer = waitTimerMessage({
        correlationId: wait.correlationId,
        resumeAtMs: wait.resumeAtMs,
        seconds: Math.max(0, Math.ceil((wait.resumeAtMs - now) / 1e3)),
        nowMs: now,
        attempt
      });
      try {
        const send = (idempotencyKey) => wakeSelf({ waitContinuation: timer.waitContinuation }, timer.delaySeconds, idempotencyKey);
        if (options.nearDue || rearmsCoalescableTimer({
          mayHoldCoalescedTimer,
          intermediate: timer.waitContinuation.resumeAtMs !== void 0,
          attempt
        })) {
          const key = nearDueTimerIdempotencyKey({
            correlationId: wait.correlationId,
            resumeAtMs: wait.resumeAtMs,
            nowMs: now
          });
          await sendNearDueTimerOnce(key, () => send(key));
        } else {
          await send(timer.idempotencyKey);
        }
      } catch (error) {
        timedWaits.delete(wait.correlationId);
        throw error;
      }
    }
    async function sendOwedMessages(run2) {
      const owed = new Map(unsentStepMessages);
      if (log) {
        const reenqueue = stepResends(log.events);
        for (const step of analyzeLogSteps(log.events)) {
          const id = step.correlationId;
          if (!reenqueue.has(id) || owed.has(id) || sentStepMessages.has(id)) {
            continue;
          }
          noteResent(id);
          owed.set(id, {
            correlationId: id,
            stepName: step.stepName,
            resent: true,
            stepCreatedEventId: step.createdEventId,
            ...step.createdAt ? { stepCreatedAt: step.createdAt } : {},
            ...step.inline || step.starts > 0 ? { stepAttempt: step.starts + 1 } : {}
          });
        }
      }
      const now = Date.now();
      const immediate = [];
      for (const { retryAfter, ...step } of owed.values()) {
        const spec = {
          ...step,
          stepCreatedEventId: step.stepCreatedEventId ?? ownCreationEventIds.get(step.correlationId) ?? log?.events.find((event) => event.correlationId === step.correlationId && stepCreationOf(event) !== void 0)?.eventId
        };
        const delaySeconds = retryAfter === void 0 ? 0 : Math.max(0, Math.ceil((+retryAfter - now) / 1e3));
        if (delaySeconds > 0) {
          await enqueueStepMessages(run2, [spec], delaySeconds);
        } else {
          immediate.push(spec);
        }
      }
      await enqueueStepMessages(run2, immediate);
      const events = [
        ...log?.events ?? [],
        ...[...ownOpenWaits.values()].filter((wait) => !log?.events.some((event) => event.eventId === wait.eventId))
      ];
      await armTimers(events);
    }
    function recordDivergence(err) {
      const priorDivergenceEventId = divergences.at(-1);
      const isRecoveryReplay = divergences.length > 0;
      divergences.push(err.eventId);
      const divergenceCount = divergences.length;
      const maxRecoveryReplays = getReplayDivergenceMaxRetries();
      const divergenceEventIds = divergences.slice(-(maxRecoveryReplays + 1));
      const logFields = {
        errorCode: RUN_ERROR_CODES.REPLAY_DIVERGENCE,
        divergenceEventId: err.eventId,
        priorDivergenceEventId,
        divergenceEventIds,
        divergenceCount,
        maxRecoveryReplays,
        loopIteration,
        deliveryAttempt: metadata.attempt,
        eventLogLength: log?.events.length,
        eventLogLastEventId: log?.events.at(-1)?.eventId,
        isRecoveryReplay,
        hasHookInput: hookInput !== void 0,
        hasWaitContinuation: waitContinuation !== void 0
      };
      if (divergenceCount <= maxRecoveryReplays) {
        runLogger.warn("Workflow replay diverged; replaying again from a fresh load before declaring the event log corrupted", { ...logFields, errorMessage: err.message });
        replayRecoveryReporter = new ReplayRecoveryReporter(divergenceCount);
        return { type: "recover" };
      }
      return {
        type: "fail",
        divergenceCount,
        logFields,
        error: new CorruptedEventLogError(`Workflow replay diverged ${divergenceCount} times after ${maxRecoveryReplays} recovery replays; latest divergent event was ${err.eventId}; divergent event ids: ${divergenceEventIds.join(", ")}. Last divergence: ${err.message}`, { cause: err })
      };
    }
  }
  function eventLimitError(events) {
    assert(maxEventsLimit !== void 0, "The ceiling is known");
    return new MaxEventsExceededError(countWorkflowEvents(events), maxEventsLimit, { eventCountIsLowerBound: logStoppedAtEventLimit });
  }
  async function failRun(terminalError, effectiveWorkflowCode, replayDivergenceCount, extraLogFields = {}) {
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
      ...extraLogFields,
      workflowRunId: runId,
      errorCode,
      errorName,
      errorMessage,
      errorStack,
      errorCause: formatErrorCauseChain(terminalError) || void 0
    });
    if (types.isNativeError(terminalError) && errorStack) {
      setErrorStack(terminalError, errorStack);
    }
    let failureKey;
    let dehydratedError;
    let failedResult;
    try {
      failureKey = await encryptionKey.value;
      dehydratedError = await dehydrateRunError(terminalError, runId, failureKey, globalThis, (workflowRun?.specVersion ?? 0) >= SPEC_VERSION_SUPPORTS_COMPRESSION);
      failedResult = await createEvent({
        eventType: "run_failed",
        specVersion: SPEC_VERSION_SINGLE_ORCHESTRATOR,
        eventData: { error: dehydratedError, errorCode }
      }, {
        requestId,
        ...replayDivergenceCount !== void 0 ? { replayDivergenceCount } : {}
      });
    } catch (failErr) {
      if (EntityConflictError.is(failErr) || RunExpiredError.is(failErr)) {
        runtimeLogger.info("Tried failing workflow run, but run has already finished.", {
          workflowRunId: runId,
          message: failErr instanceof Error ? failErr.message : String(failErr)
        });
        return void 0;
      }
      if (isWorldContractError(failErr)) {
        runtimeLogger.error("Fatal world contract error while recording workflow failure", {
          workflowRunId: runId,
          errorCode: RUN_ERROR_CODES.WORLD_CONTRACT_ERROR,
          error: failErr instanceof Error ? failErr.message : String(failErr)
        });
        return void 0;
      }
      throw failErr;
    }
    forgetConsumedPosition(world, runId);
    const recordedStatus = failedResult?.run?.status;
    if (recordedStatus !== void 0 && recordedStatus !== "failed") {
      return void 0;
    }
    await afterRunFailed(world, failedResult?.run ?? workflowRun ?? runId, workflowName, dehydratedError, failureKey, errorCode);
    span?.setAttributes({
      ...WorkflowRunStatus("failed"),
      ...WorkflowErrorCode(errorCode),
      ...WorkflowErrorName(errorName),
      ...WorkflowErrorMessage(errorMessage),
      ...ErrorType(errorName)
    });
    return void 0;
  }
}
var spec9Orchestrator = {
  // A step message is exempt from failing the run: it is retried in place
  // for its whole life (each userland retry is a redelivery), so its
  // delivery count is bounded by the step's retries and the message's
  // retention. Past the cap, the step's own handler fails the step instead
  // when no delivery got it started for a long while
  // (`handleStepMessage`).
  countsTowardMaxDeliveries: (message) => message.stepId === void 0,
  async writeMaxDeliveriesFailure(world, runId, eventData, requestId) {
    const loaded = await loadWorkflowRunEvents(runId, void 0, {
      specVersion: SPEC_VERSION_SINGLE_ORCHESTRATOR
    });
    const writer = new InBandWriter(world, runId);
    writer.adoptSnapshot(requireLoadSnapshot(runId, loaded));
    try {
      const written = await writer.create({
        eventType: "run_failed",
        specVersion: SPEC_VERSION_SINGLE_ORCHESTRATOR,
        eventData
      }, { requestId, ...slotSnapshotParams(loaded.events) });
      return { run: written?.run };
    } catch (err) {
      if (OrchestratorSupersededError.is(err))
        return "superseded";
      throw err;
    }
  },
  runDelivery: runSpec9Delivery
};
export {
  runSpec9Delivery,
  spec9Orchestrator
};
