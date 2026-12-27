import {createRequire as umpireBundleRequire} from "node:module"; var require=umpireBundleRequire(import.meta.url);
import {
  creationBatchBytes
} from "./chunk-GMNVY52H.mjs";
import {
  isAlwaysObservedHook
} from "./chunk-2VZP7QNU.mjs";
import {
  computeResumeTtrAttributes,
  computeStepLatencyEventData,
  getComputeInstanceId,
  getErrorName,
  getErrorStack,
  getPortLazy,
  getWaitContinuationMaxDelaySeconds,
  isClientDisconnectError,
  isUnserializableStepInputPlaceholder,
  normalizeUnknownError,
  promoteAbortErrorToFatal,
  runSingleFlight,
  setErrorStack,
  settleReleasedStepStreams
} from "./chunk-TN4UKPR2.mjs";
import {
  CHILD_RUN_COMPLETION_TOKEN_PREFIX,
  DEFAULT_STEP_MAX_RETRIES,
  MAX_BATCH_EVENTS,
  MAX_IN_BAND_CREATION_BATCH_BYTES,
  REPLAY_RESOLVE_DATA,
  STEP_DISPATCH_QUEUE_BATCH_SIZE,
  isOptimisticInlineStartExplicitlyDisabled,
  memoizeEncryptionKey,
  queueMessages,
  runDispatchContext,
  safeWaitUntil,
  stepDispatchIdempotencyKey
} from "./chunk-DGZJEK4O.mjs";
import {
  ErrorCategory,
  ErrorRetryable,
  ErrorType,
  QueueDeserializeTimeMs,
  QueueExecutionTimeMs,
  QueueSerializeTimeMs,
  StepArgumentsCount,
  StepAttempt,
  StepErrorMessage,
  StepErrorName,
  StepFatalError,
  StepFinalSchedulingReplayMs,
  StepId,
  StepLatencyOptimizations,
  StepMaxRetries,
  StepName,
  StepResultType,
  StepRetryExhausted,
  StepRetryTimeoutSeconds,
  StepRetryWillRetry,
  StepRsfsMs,
  StepStartStrategy,
  StepStatus,
  StepStsoMs,
  StepTtfsMs,
  WorkflowName,
  WorkflowRunId,
  WorkflowStateRecoveryError,
  assertWorldSupportsInBandFence,
  cancelAbortReaders,
  contextStorage,
  dehydrateStepError,
  dehydrateStepReturnValue,
  formatSerializationError,
  getStepFunction,
  hydrateStepArguments,
  recordStepExecutionDuration,
  runtimeLogger,
  stateContextForData,
  stateDehydrateAttributes,
  stateHydrateAttributes,
  stateWriteCounts,
  stepLogger,
  trace
} from "./chunk-FEWKVFKU.mjs";
import {
  FatalError,
  IN_BAND_SEQ_AT_RUN_CREATION,
  InBandSupersededError,
  QUEUE_MIN_STEP_KEY_DEDUPE_WINDOW_MS,
  RUN_ERROR_CODES,
  RetryableError,
  RunExpiredError,
  SPEC_VERSION_SINGLE_ORCHESTRATOR,
  SPEC_VERSION_SUPPORTS_CBOR_QUEUE_TRANSPORT,
  SPEC_VERSION_SUPPORTS_COMPRESSION,
  SerializationError,
  ThrottleError,
  TooEarlyError,
  WorkflowRuntimeError,
  WorkflowWorldError,
  createWorkflowBaseUrl,
  eventIdToSlot,
  globalSingleton,
  pluralize,
  stepDisplayName
} from "./chunk-QBANBNIP.mjs";

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/runtime/spec9/log-state.js
var MAX_STEP_MESSAGE_INPUT_BYTES = 128 * 1024;
function stepCreationOf(event) {
  if (event.eventType === "step_created") {
    return {
      stepName: event.eventData.stepName,
      inline: event.eventData.inline === true,
      creatorMessageId: event.eventData.creatorMessageId
    };
  }
  if (event.eventType === "step_started" && event.eventData?.inline === true && event.eventData.stepName !== void 0) {
    return {
      stepName: event.eventData.stepName,
      inline: true
    };
  }
  return void 0;
}
function analyzeLogSteps(events) {
  const steps = /* @__PURE__ */ new Map();
  const retried = /* @__PURE__ */ new Set();
  for (const event of events) {
    const cid = event.correlationId;
    if (!cid)
      continue;
    if (!steps.has(cid)) {
      const creation = stepCreationOf(event);
      if (creation) {
        steps.set(cid, {
          correlationId: cid,
          stepName: creation.stepName,
          createdEventId: event.eventId,
          ...event.eventType === "step_created" ? { createdAt: new Date(event.createdAt) } : {},
          inline: creation.inline,
          starts: 0,
          terminal: false,
          lastIsRetrying: false,
          runnableInline: false
        });
      }
    }
    if (event.eventType === "step_created")
      continue;
    const step = steps.get(cid);
    if (!step || step.terminal)
      continue;
    switch (event.eventType) {
      case "step_started":
        step.starts++;
        step.firstStartedAt ??= new Date(event.createdAt);
        step.lastStartedAt = new Date(event.createdAt);
        step.lastIsRetrying = false;
        break;
      case "step_retrying":
        step.lastIsRetrying = true;
        retried.add(cid);
        break;
      case "step_completed":
      case "step_failed":
        step.terminal = true;
        break;
      default:
        break;
    }
  }
  const out = [...steps.values()];
  for (const step of out) {
    step.runnableInline = step.inline && !step.terminal && !retried.has(step.correlationId);
  }
  return out;
}
function externalWorkOf(events, observedHookIds) {
  const openHooks = /* @__PURE__ */ new Set();
  const retried = /* @__PURE__ */ new Set();
  for (const event of events) {
    if (!event.correlationId)
      continue;
    if (event.eventType === "hook_created") {
      const token = event.eventData?.token;
      const idleCompletionHook = observedHookIds !== void 0 && typeof token === "string" && token.startsWith(CHILD_RUN_COMPLETION_TOKEN_PREFIX) && !observedHookIds.has(event.correlationId);
      if (!idleCompletionHook)
        openHooks.add(event.correlationId);
    } else if (event.eventType === "hook_disposed") {
      openHooks.delete(event.correlationId);
    } else if (event.eventType === "step_retrying") {
      retried.add(event.correlationId);
    }
  }
  if (analyzeLogSteps(events).some((step) => !step.terminal && (!step.inline || retried.has(step.correlationId)))) {
    return "step";
  }
  return openHooks.size > 0 ? "hook" : void 0;
}
function openWaits(events) {
  const completed = /* @__PURE__ */ new Set();
  for (const event of events) {
    if (event.eventType === "wait_completed" && event.correlationId) {
      completed.add(event.correlationId);
    }
  }
  const seen = /* @__PURE__ */ new Set();
  const out = [];
  for (const event of events) {
    if (event.eventType !== "wait_created" || !event.correlationId)
      continue;
    if (completed.has(event.correlationId) || seen.has(event.correlationId)) {
      continue;
    }
    seen.add(event.correlationId);
    const resumeAt = new Date(event.eventData.resumeAt);
    out.push({
      correlationId: event.correlationId,
      resumeAt,
      resumeAtMs: resumeAt.getTime(),
      event
    });
  }
  return out;
}
function dueWaits(events, nowMs, wakeUp) {
  return openWaits(events).filter((wait) => wait.resumeAtMs <= nowMs || wakeUp?.has(wait.correlationId));
}
function nextTimerAt(events) {
  let earliest;
  for (const wait of openWaits(events)) {
    if (earliest === void 0 || wait.resumeAtMs < earliest) {
      earliest = wait.resumeAtMs;
    }
  }
  return earliest === void 0 ? {} : { nextTimerAtMs: earliest };
}
function stepCreatedAtField(step) {
  if (step.stepAttempt !== void 0 && step.stepAttempt > 1)
    return {};
  const ms = step.stepCreatedAt?.getTime();
  return ms !== void 0 && Number.isFinite(ms) ? { stepCreatedAt: ms } : {};
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/runtime/spec9/creator-rules.js
var STEP_RESEND_DEDUPE_MARGIN_MS = 60 * 60 * 1e3;
var STEP_RESEND_MAX_AGE_MS = QUEUE_MIN_STEP_KEY_DEDUPE_WINDOW_MS - STEP_RESEND_DEDUPE_MARGIN_MS;
function stepsToReenqueue(params) {
  const { events, deliveryCount, nowMs, exclude } = params;
  const recovery = params.recovery === true;
  const out = { resend: [], tooOld: [] };
  if (!recovery && deliveryCount === 1)
    return out;
  const steps = /* @__PURE__ */ new Map();
  for (const event of events) {
    const cid = event.correlationId;
    if (!cid)
      continue;
    if (!steps.has(cid)) {
      const creation = stepCreationOf(event);
      if (creation) {
        steps.set(cid, {
          inline: creation.inline,
          createdAtMs: eventTimeMs(event),
          started: false,
          terminal: false,
          retried: false,
          lastIsRetrying: false
        });
      }
    }
    switch (event.eventType) {
      case "step_started": {
        const step = steps.get(cid);
        if (step) {
          step.started = true;
          step.lastIsRetrying = false;
          step.retryCreator = void 0;
        }
        break;
      }
      case "step_retrying": {
        const step = steps.get(cid);
        if (step) {
          step.retried = true;
          step.lastIsRetrying = true;
          step.retryCreator = retryCreatorMessageId(event);
          step.retriedAtMs = eventTimeMs(event);
        }
        break;
      }
      case "step_completed":
      case "step_failed": {
        const step = steps.get(cid);
        if (step)
          step.terminal = true;
        break;
      }
      default:
        break;
    }
  }
  for (const [cid, step] of steps) {
    if (step.terminal || exclude?.has(cid))
      continue;
    if (recovery) {
      if (!step.inline || step.retried)
        out.resend.push(cid);
      continue;
    }
    let sentAtMs;
    if (!step.inline) {
      if (!step.started)
        sentAtMs = step.createdAtMs;
    } else if (step.lastIsRetrying && step.retryCreator !== void 0) {
      sentAtMs = step.retriedAtMs;
    }
    if (sentAtMs === void 0)
      continue;
    if (!(nowMs - sentAtMs < STEP_RESEND_MAX_AGE_MS)) {
      out.tooOld.push(cid);
      continue;
    }
    out.resend.push(cid);
  }
  return out;
}
function passesResendGate(params) {
  return params.recovery === true || params.deliveryCount !== 1;
}
var invocations = /* @__PURE__ */ new Map();
var MAX_TRACKED_INVOCATIONS = 1e3;
function invocationResends(params) {
  const fresh = () => ({
    sent: /* @__PURE__ */ new Set(),
    tooOld: /* @__PURE__ */ new Set(),
    swept: false
  });
  if (params.invocationStartedAt === void 0)
    return fresh();
  const key = `${params.runId}|${params.messageId}|${params.invocationStartedAt}`;
  let state = invocations.get(key);
  if (!state) {
    state = fresh();
    invocations.set(key, state);
    if (invocations.size > MAX_TRACKED_INVOCATIONS) {
      const oldest = invocations.keys().next().value;
      if (oldest !== void 0)
        invocations.delete(oldest);
    }
  }
  return state;
}
function eventTimeMs(event) {
  const ms = +new Date(event.createdAt);
  return Number.isFinite(ms) ? ms : Number.NEGATIVE_INFINITY;
}
function withRetryCreator(data, messageId) {
  if (data.eventType !== "step_retrying" || messageId === void 0) {
    return data;
  }
  return {
    ...data,
    eventData: {
      ...data.eventData,
      creatorMessageId: messageId
    }
  };
}
function retryCreatorMessageId(event) {
  const creator = event.eventData?.creatorMessageId;
  return typeof creator === "string" ? creator : void 0;
}
function ownedWaitChains(params) {
  const { events, messageId, completedWaits, timerFor, redelivery } = params;
  const owned = /* @__PURE__ */ new Set([messageId]);
  const creatorOf = (correlationId) => waitCreatorMessageId(events.find((event) => event.eventType === "wait_created" && event.correlationId === correlationId));
  for (const correlationId of completedWaits) {
    const creator = creatorOf(correlationId);
    if (creator !== void 0)
      owned.add(creator);
  }
  if (redelivery && timerFor !== void 0) {
    const creator = creatorOf(timerFor);
    if (creator !== void 0)
      owned.add(creator);
  }
  return owned;
}
function schedulesWaitTimer(params) {
  const { wait, correlationId, timerFor, ownedChains } = params;
  if (timerFor === correlationId)
    return true;
  if (wait === void 0) {
    return true;
  }
  const creator = waitCreatorMessageId(wait);
  return creator !== void 0 && ownedChains.has(creator);
}
function chainTimersBeforeCompletion(params) {
  const { openWaits: openWaits2 } = params;
  const completing = new Set(params.completing);
  const next = /* @__PURE__ */ new Map();
  for (const correlationId of completing) {
    const creator = waitCreatorMessageId(openWaits2.find((wait) => wait.correlationId === correlationId)?.event);
    if (creator === void 0 || next.has(creator))
      continue;
    let earliest;
    for (const wait of openWaits2) {
      if (completing.has(wait.correlationId))
        continue;
      if (waitCreatorMessageId(wait.event) !== creator)
        continue;
      if (!earliest || wait.resumeAtMs < earliest.resumeAtMs)
        earliest = wait;
    }
    if (earliest)
      next.set(creator, earliest);
  }
  return [...next.values()];
}
function waitTimersToArm(waits, messageId, timerFor) {
  const earliest = /* @__PURE__ */ new Map();
  const out = [];
  for (const wait of waits) {
    if (wait.correlationId === timerFor)
      out.push(wait);
    const chain = waitCreatorMessageId(wait.event) ?? messageId;
    const current = earliest.get(chain);
    if (!current || wait.resumeAtMs < current.resumeAtMs) {
      earliest.set(chain, wait);
    }
  }
  for (const wait of earliest.values()) {
    if (!out.includes(wait))
      out.push(wait);
  }
  return out;
}
function waitCreatorMessageId(wait) {
  return wait?.eventType === "wait_created" ? wait.eventData.creatorMessageId : void 0;
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/runtime/spec9/deadline.js
var DEFAULT_INLINE_STEP_DEADLINE_MARGIN_MS = 6e4;
function getInlineStepDeadlineMarginMs(env = process.env) {
  const raw = env.WORKFLOW_INLINE_STEP_DEADLINE_MARGIN_MS;
  if (raw === void 0 || raw === "") {
    return DEFAULT_INLINE_STEP_DEADLINE_MARGIN_MS;
  }
  const value = Number(raw);
  return Number.isFinite(value) && value >= 0 ? value : DEFAULT_INLINE_STEP_DEADLINE_MARGIN_MS;
}
function mayStartInlineStep(params) {
  if (params.deadlineMs === void 0)
    return true;
  return params.nowMs < params.deadlineMs - params.marginMs;
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/runtime/spec9/in-band-writer.js
var OrchestratorSupersededError = class extends Error {
  cause;
  constructor(cause) {
    super("This orchestrator invocation was superseded by another invocation of the same run");
    this.cause = cause;
    this.name = "OrchestratorSupersededError";
  }
  static is(value) {
    return value instanceof Error && value.name === "OrchestratorSupersededError";
  }
};
var REFUSAL_ERROR_NAMES = /* @__PURE__ */ new Set([
  "EntityConflictError",
  "RunExpiredError",
  "HookNotFoundError",
  "TooEarlyError",
  "ThrottleError",
  "WorkflowRunNotFoundError",
  "AttributeValidationError"
]);
function isDefiniteRefusal(error) {
  if (typeof error !== "object" || error === null)
    return false;
  const name = error.name;
  if (typeof name === "string" && REFUSAL_ERROR_NAMES.has(name))
    return true;
  const status = error.status;
  return typeof status === "number" && status >= 400 && status < 500;
}
function requireLoadSnapshot(runId, loaded) {
  if (loaded.snapshot)
    return loaded.snapshot;
  if (loaded.events.length === 0)
    return RESILIENT_START_SNAPSHOT;
  throw new WorkflowWorldError(`The World returned no in-band fence snapshot (\`snapshot: { seq, seqInBand }\`) with the event log of run "${runId}". A World that drives spec 9 runs must return it on their logs; see \`WorldCapabilities.inBandFence\`.`, { code: RUN_ERROR_CODES.WORLD_CONTRACT_ERROR });
}
var RESILIENT_START_SNAPSHOT = Object.freeze({
  seq: 0,
  seqInBand: IN_BAND_SEQ_AT_RUN_CREATION
});
var InBandWriter = class {
  world;
  runId;
  expected;
  /**
   * Highest slot this writer knows is allocated: the load snapshot's `seq`,
   * raised by the slots of its own accepted writes. Used to tell a write
   * that allocated nothing (an idempotent replay answered with the existing
   * event) from one that allocated, and as the fallback `eventCount`.
   */
  knownMaxSlot = 0;
  /** `snapshot.seq` of the last full load: an understated position. */
  loadedSlot;
  /**
   * Every event at or below this slot has reached this writer: through a
   * full load, or the complete skipped-slot report of an accepted write
   * (see {@link sendPosition}).
   */
  completeThrough = 0;
  stoppedBy;
  stopped = false;
  /**
   * Set by {@link stopDecisions}: the error every write it does not allow
   * fails with, and the test of what it still allows.
   */
  decisionsStop;
  /**
   * Run-ahead writes waiting for their turn, sent together as one batch when
   * it comes. Closed (unset) once the turn starts or another write queues.
   */
  openGroup;
  tail = Promise.resolve();
  /**
   * Called with every event a write of this writer committed, in commit
   * order, before the write's own checks run: a run-ahead write that fails
   * its check, or a batch whose later items were refused, still committed
   * these. The delivery keeps from them what it owes the queue (a
   * background step's message, a wait's timer) until it sends it.
   */
  onAccepted;
  commitListeners = /* @__PURE__ */ new Set();
  /**
   * Calls `listener` after each write of this writer that committed an event,
   * beside {@link onAccepted}. Returns a function that removes it. The live
   * feed uses it to start its poll backoff over on the delivery's own writes.
   */
  addCommitListener(listener) {
    this.commitListeners.add(listener);
    return () => {
      this.commitListeners.delete(listener);
    };
  }
  /** Throws for a World that does not declare the fence. */
  constructor(world, runId) {
    this.world = world;
    this.runId = runId;
    assertWorldSupportsInBandFence(world);
  }
  accepted(event) {
    if (!event)
      return;
    this.onAccepted?.(event);
    for (const listener of this.commitListeners)
      listener();
  }
  /**
   * Take the snapshot of a full load (see {@link requireLoadSnapshot}). Later
   * full loads replace it.
   */
  adoptSnapshot(snapshot) {
    if (this.stopped)
      return;
    this.expected = snapshot.seqInBand;
    this.loadedSlot = snapshot.seq;
    this.completeThrough = snapshot.seq;
    this.knownMaxSlot = Math.max(this.knownMaxSlot, snapshot.seq);
  }
  /** Whether a snapshot was adopted, so the writer has a count to send. */
  get hasSnapshot() {
    return this.expected !== void 0;
  }
  /** Whether a refusal or an unknown allocation stopped this writer. */
  get isStopped() {
    return this.stopped;
  }
  /**
   * Stops the writer for every write `mayStillWrite` does not allow, and keeps
   * sending the ones it does, in order. Used when the run's path may have
   * changed under decisions this delivery made ahead of their writes: those
   * decisions must not reach the World, while the outcome of a step whose
   * body already ran is a fact about that body and still can. Every refused
   * write, and {@link assertActive}, throws `error`. A later {@link halt} or
   * failed write still stops the writer for good.
   */
  stopDecisions(error, mayStillWrite) {
    if (this.stopped || this.decisionsStop)
      return;
    this.decisionsStop = { error, mayStillWrite };
  }
  /** Throws when the writer may not send these events. */
  assertMayWrite(events) {
    if (this.stopped)
      this.assertActive();
    if (this.decisionsStop && !this.decisionsStop.mayStillWrite(events)) {
      throw this.decisionsStop.error;
    }
  }
  /** Whether the stop came from a fence refusal. */
  get isSuperseded() {
    return this.stopped && InBandSupersededError.is(this.stoppedBy);
  }
  /** Whether the World can take a batch write. */
  get supportsBatch() {
    return typeof this.world.events.createBatch === "function";
  }
  /** The current expected count, for diagnostics and tests. */
  get expectedSeqInBand() {
    return this.expected;
  }
  /**
   * Throws when the writer has stopped; call before starting an inline body.
   * See the comment inside for which error.
   */
  assertActive() {
    if (!this.stopped) {
      if (this.decisionsStop)
        throw this.decisionsStop.error;
      return;
    }
    if (InBandSupersededError.is(this.stoppedBy)) {
      throw new OrchestratorSupersededError(this.stoppedBy);
    }
    throw this.stoppedBy;
  }
  create(data, params) {
    return this.write(data, params, false);
  }
  /**
   * A write every later write of this delivery depends on: turbo mode's
   * backgrounded `run_started`. Writes queue behind it like any other, but
   * any failure stops the writer, a definite refusal included, so nothing
   * this delivery writes afterwards reaches the World, and
   * {@link assertActive} refuses to start further inline bodies. The later
   * writes and {@link assertActive} throw this write's error.
   */
  createRequired(data, params, verify) {
    return this.write(data, params, true, verify);
  }
  /**
   * The slot the next write would take if no other writer appends first:
   * one past every position this writer knows is allocated, including the
   * writes still queued in it. Run-ahead places a speculative event there.
   */
  predictNextSlot() {
    return this.knownMaxSlot + this.pendingPositions + 1;
  }
  /** A position another writer took, seen in a load, a report or the feed. */
  observeSlot(slot) {
    if (slot > this.knownMaxSlot)
      this.knownMaxSlot = slot;
  }
  /**
   * Stops the writer for good with `error`, as a failed write would: every
   * later write and {@link assertActive} throw it.
   */
  halt(error) {
    if (this.stopped)
      return;
    this.stopped = true;
    this.stoppedBy = error;
  }
  /** The error that stopped the writer, if it stopped. */
  get stopCause() {
    return this.stoppedBy;
  }
  /**
   * Runs `read` in the writer's queue: after every write queued before it has
   * settled (its position counted or refused), and before any write queued
   * after it is sent. A full load reads the run's in-band count and adopts it
   * ({@link adoptSnapshot}) inside one, so no write commits between the read
   * and the adoption and is then counted twice, or not at all. Waiting for
   * {@link idle} first is not enough: a write queued while the read is in
   * flight would be sent beside it.
   */
  exclusive(read) {
    return this.serialize(0, read);
  }
  /** Resolves once every write queued so far has settled. */
  idle() {
    return this.tail.then(() => {
    });
  }
  write(data, params, required, verify) {
    return this.serialize(1, () => this.sendSingle(data, params, required, verify));
  }
  async sendSingle(data, params, required, verify) {
    {
      this.assertMayWrite([data]);
      const knownAtSend = this.knownMaxSlot;
      let result;
      try {
        const position = this.sendPosition(params?.eventCount);
        const written = await this.world.events.create(this.runId, data, {
          ...params,
          ...position,
          ...this.fenceParams()
        });
        this.noteComplete(position, written, [written.event]);
        const inferred = this.allocatedBy([written.event], knownAtSend);
        const allocated = written.allocated ?? inferred;
        this.advance(allocated);
        result = written.event ? {
          ...written,
          event: withWrittenEventData(written.event, data, allocated > 0)
        } : written;
      } catch (error) {
        throw this.stop(error, required);
      }
      this.accepted(result.event);
      if (verify) {
        try {
          verify(result);
        } catch (error) {
          throw this.stop(error, true);
        }
      }
      return result;
    }
  }
  createBatch(events, params) {
    return this.writeBatch(events, params, false);
  }
  /**
   * {@link createBatch} as a required write (see {@link createRequired}):
   * any failure stops the writer, and `verify` checks the result before any
   * later write is sent.
   */
  createBatchRequired(events, params, verify) {
    return this.writeBatch(events, params, true, verify);
  }
  /**
   * A run-ahead write: a required write (see {@link createRequired}) that may
   * coalesce with the run-ahead writes queued next to it. `verify` checks the
   * accepted write before any later write is sent.
   */
  createAhead(data, params, verify) {
    if (!this.supportsBatch)
      return this.createRequired(data, params, verify);
    return this.enqueueAhead({
      kind: "single",
      events: [
        {
          event: data,
          ...params.occurredAt !== void 0 ? { occurredAt: new Date(params.occurredAt) } : {},
          ...params.computeInstanceId !== void 0 ? { computeInstanceId: params.computeInstanceId } : {}
        }
      ],
      params,
      verify
    });
  }
  /**
   * A run-ahead batch: {@link createBatchRequired} that may coalesce with the
   * run-ahead writes queued next to it.
   */
  createBatchAhead(events, params, verify) {
    if (!this.supportsBatch) {
      return this.createBatchRequired(events, params, verify);
    }
    return this.enqueueAhead({
      kind: "batch",
      events,
      params,
      verify
    });
  }
  enqueueAhead(write) {
    return new Promise((resolve, reject) => {
      const member = { ...write, resolve, reject };
      this.pendingPositions += member.events.length;
      if (this.openGroup && groupSize(this.openGroup) + member.events.length <= MAX_BATCH_EVENTS && groupBytes(this.openGroup) + groupBytes([member]) <= MAX_IN_BAND_CREATION_BATCH_BYTES) {
        this.openGroup.push(member);
        return;
      }
      const group = [member];
      this.serialize(0, () => this.sendGroup(group)).catch(() => {
      });
      this.openGroup = group;
    });
  }
  /** Sends a group of run-ahead writes as one batch and splits the result. */
  async sendGroup(all) {
    if (this.openGroup === all)
      this.openGroup = void 0;
    const total = all.reduce((sum, write) => sum + write.events.length, 0);
    try {
      const group = [];
      for (const write of all) {
        try {
          this.assertMayWrite(write.events.map(({ event }) => event));
          group.push(write);
        } catch (error) {
          write.reject(error);
        }
      }
      if (group.length === 0)
        return;
      const first = group[0];
      if (group.length === 1 && first.kind === "single") {
        try {
          first.resolve(await this.sendSingle(first.events[0].event, first.params, true, first.verify));
        } catch (error) {
          first.reject(error);
        }
        return;
      }
      if (group.length === 1 && first.events.length === 1) {
        await this.sendBatchOfOne(first);
        return;
      }
      const events = group.flatMap((write) => write.events);
      const resolveData = group.some((write) => write.params.resolveData === "all") ? "all" : void 0;
      const knownAtSend = this.knownMaxSlot;
      const position = this.sendPosition(first.params.eventCount);
      let result;
      try {
        result = await this.world.events.createBatch.call(this.world.events, this.runId, events, {
          ...position,
          ...first.params.requestId !== void 0 ? { requestId: first.params.requestId } : {},
          ...resolveData !== void 0 ? { resolveData } : {},
          ...this.fenceParams()
        });
      } catch (error) {
        const stopped = this.stop(error, true);
        for (const write of group)
          write.reject(stopped);
        return;
      }
      this.noteComplete(position, result, result.results.map((item) => item.error === void 0 ? item.event : void 0));
      const fresh = result.results.map((item) => item.error === void 0 && isNewSlot(item.event.eventId, knownAtSend));
      const replayed = result.results.filter((item, index) => item.error === void 0 && !fresh[index]).length;
      for (const item of result.results) {
        if (item.error === void 0)
          this.noteSlot(item.event.eventId);
      }
      this.advance(result.allocated ?? events.length - replayed);
      let offset = 0;
      let failed;
      for (const [index, write] of group.entries()) {
        const count = write.events.length;
        const slice = result.results.slice(offset, offset + count).map((item, at) => {
          const request = events[offset + at]?.event;
          return item.error === void 0 && request ? {
            ...item,
            event: withWrittenEventData(item.event, request, fresh[offset + at] === true)
          } : item;
        });
        offset += count;
        for (const item of slice) {
          if (item.error === void 0)
            this.accepted(item.event);
        }
        if (failed !== void 0) {
          write.reject(failed);
          continue;
        }
        const report = index === 0 ? {
          ...result.events !== void 0 ? { events: result.events } : {},
          ...result.hasMore ? { hasMore: true } : {}
        } : {};
        try {
          let answer;
          if (write.kind === "single") {
            const item = slice[0];
            if (!item || item.error !== void 0) {
              throw new WorkflowWorldError(`A run-ahead ${write.events[0]?.event.eventType} was refused` + (item ? ` (${item.status}: ${item.message})` : ""), { status: item?.status });
            }
            answer = { event: item.event, ...report };
          } else {
            answer = {
              results: slice,
              ...report,
              allocated: count
            };
          }
          write.verify(answer);
          write.resolve(answer);
        } catch (error) {
          failed = this.stop(error, true);
          write.reject(failed);
        }
      }
    } finally {
      this.pendingPositions -= total;
    }
  }
  /**
   * A lone run-ahead batch of one event goes out as a single write. A
   * definite refusal reaches `verify` as the batch's refused item, the way a
   * batch reports it.
   */
  async sendBatchOfOne(write) {
    const item = write.events[0];
    const params = write.params;
    let answer;
    try {
      const written = await this.sendSingle(item.event, {
        ...params.eventCount !== void 0 ? { eventCount: params.eventCount } : {},
        ...params.requestId !== void 0 ? { requestId: params.requestId } : {},
        ...item.occurredAt !== void 0 ? { occurredAt: item.occurredAt } : {},
        ...item.computeInstanceId !== void 0 ? { computeInstanceId: item.computeInstanceId } : {}
      }, false);
      answer = {
        results: written.event ? [{ status: 200, event: written.event }] : [],
        ...written.events !== void 0 ? { events: written.events } : {},
        ...written.hasMore ? { hasMore: true } : {},
        allocated: written.allocated ?? 1
      };
    } catch (error) {
      if (this.stopped || !isDefiniteRefusal(error)) {
        write.reject(error);
        return;
      }
      const status = error.status;
      answer = {
        results: [
          {
            status: typeof status === "number" ? status : 400,
            error: error.name ?? "refused",
            message: error.message
          }
        ],
        allocated: 0
      };
    }
    try {
      write.verify(answer);
      write.resolve(answer);
    } catch (error) {
      write.reject(this.stop(error, true));
    }
  }
  writeBatch(events, params, required, verify) {
    const createBatch = this.world.events.createBatch;
    if (!createBatch) {
      return Promise.reject(new Error("InBandWriter.createBatch: the World has no createBatch"));
    }
    return this.serialize(events.length, async () => {
      this.assertMayWrite(events.map(({ event }) => event));
      const knownAtSend = this.knownMaxSlot;
      const position = this.sendPosition(params?.eventCount);
      try {
        const result = await createBatch.call(this.world.events, this.runId, events, {
          ...params,
          ...position,
          ...this.fenceParams()
        });
        this.noteComplete(position, result, result.results.map((item) => item.error === void 0 ? item.event : void 0));
        const fresh = result.results.map((item) => item.error === void 0 && isNewSlot(item.event.eventId, knownAtSend));
        const replayed = result.results.filter((item, index) => item.error === void 0 && !fresh[index]).length;
        for (const item of result.results) {
          if (item.error === void 0)
            this.noteSlot(item.event.eventId);
        }
        this.advance(result.allocated ?? events.length - replayed);
        const answered = {
          ...result,
          results: result.results.map((item, index) => {
            const request = events[index]?.event;
            return item.error === void 0 && request ? {
              ...item,
              event: withWrittenEventData(item.event, request, fresh[index] === true)
            } : item;
          })
        };
        for (const item of answered.results) {
          if (item.error === void 0)
            this.accepted(item.event);
        }
        if (verify) {
          try {
            verify(answered);
          } catch (error) {
            throw this.stop(error, true);
          }
        }
        return answered;
      } catch (error) {
        throw this.stop(error, required);
      }
    });
  }
  fenceParams() {
    if (this.expected === void 0) {
      throw new WorkflowRuntimeError(`InBandWriter for run "${this.runId}" wrote before adopting a log snapshot`);
    }
    return { inBand: true, expectedSeqInBand: this.expected };
  }
  advance(positions) {
    if (this.expected !== void 0)
      this.expected += positions;
  }
  /**
   * Positions a single accepted write allocated. The World's response does
   * not state it, so it is inferred: an event at a slot this writer already
   * knew to be allocated when it sent the write is an idempotent replay of
   * an earlier write (for example a deduplicated `hook_received`), which
   * allocated nothing. Slots learned while the write was in flight do not
   * count: the live feed can deliver the write's own events, and later
   * ones, before its response.
   */
  allocatedBy(events, knownAtSend) {
    let allocated = 0;
    for (const event of events) {
      if (!event || isNewSlot(event.eventId, knownAtSend))
        allocated++;
      if (event)
        this.noteSlot(event.eventId);
    }
    return allocated;
  }
  noteSlot(eventId) {
    const slot = eventIdToSlot(eventId);
    if (slot !== null && slot > this.knownMaxSlot)
      this.knownMaxSlot = slot;
  }
  /**
   * The position an in-band write names when it is sent: the one it was
   * decided from (a caller that names none gets the last full load's
   * `snapshot.seq`), raised to {@link completeThrough}. A write queued behind
   * others was decided from a position below theirs, and naming it would
   * have the World report back every event those writes made, which this
   * writer already has from their responses. Naming more than the decision
   * saw is safe because everything up to `completeThrough` has reached this
   * writer: a load, or a response whose report was complete.
   */
  sendPosition(eventCount) {
    const decided = eventCount ?? this.loadedSlot;
    if (decided === void 0)
      return {};
    return { eventCount: Math.max(decided, this.completeThrough) };
  }
  /**
   * Raises {@link completeThrough} past an accepted write whose response
   * reported everything below it: the write named a position, and its
   * skipped-slot report is neither incomplete nor truncated.
   */
  noteComplete(position, response, events) {
    if (position.eventCount === void 0)
      return;
    if (response.hasMore)
      return;
    for (const event of events) {
      const slot = event ? eventIdToSlot(event.eventId) : null;
      if (slot !== null && slot > this.completeThrough) {
        this.completeThrough = slot;
      }
    }
  }
  stop(error, always = false) {
    if (!always && !InBandSupersededError.is(error) && isDefiniteRefusal(error)) {
      return error;
    }
    if (!this.stopped) {
      this.stopped = true;
      this.stoppedBy = error;
    }
    return InBandSupersededError.is(error) ? new OrchestratorSupersededError(error) : error;
  }
  /** Positions of the writes queued in this writer and not yet settled. */
  pendingPositions = 0;
  serialize(positions, fn) {
    this.openGroup = void 0;
    this.pendingPositions += positions;
    const settle = () => {
      this.pendingPositions -= positions;
    };
    const guarded = async () => {
      try {
        return await fn();
      } finally {
        settle();
      }
    };
    const run = this.tail.then(guarded, guarded);
    this.tail = run.catch(() => {
    });
    return run;
  }
};
function groupSize(group) {
  return group.reduce((sum, write) => sum + write.events.length, 0);
}
function groupBytes(group) {
  let bytes = 0;
  for (const write of group) {
    for (const item of write.events)
      bytes += creationBatchBytes(item.event);
  }
  return bytes;
}
function isNewSlot(eventId, knownMaxSlot) {
  const slot = eventIdToSlot(eventId);
  return slot === null || slot > knownMaxSlot;
}
function withWrittenEventData(event, request, fresh) {
  if (event.eventType !== request.eventType)
    return event;
  const sent = request.eventData;
  if (!sent)
    return event;
  const stored = event.eventData ?? {};
  return {
    ...event,
    eventData: fresh ? { ...stored, ...sent } : { ...sent, ...stored }
  };
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/runtime/spec9/read-deadline.js
var DEFAULT_ORCHESTRATOR_READ_TIMEOUT_MS = 5e3;
var ORCHESTRATOR_READ_ATTEMPTS = 3;
function getOrchestratorReadTimeoutMs(env = process.env) {
  const raw = env.WORKFLOW_ORCHESTRATOR_READ_TIMEOUT_MS;
  if (raw === void 0 || raw === "") {
    return DEFAULT_ORCHESTRATOR_READ_TIMEOUT_MS;
  }
  const value = Number(raw);
  return Number.isFinite(value) && value >= 0 ? value : DEFAULT_ORCHESTRATOR_READ_TIMEOUT_MS;
}
var TIMED_OUT = /* @__PURE__ */ Symbol("timed out");
async function readWithDeadline(read, options) {
  const { timeoutMs, label, runId } = options;
  if (timeoutMs <= 0)
    return read(void 0);
  const attempts = Math.max(1, options.attempts ?? ORCHESTRATOR_READ_ATTEMPTS);
  for (let attempt = 1; ; attempt++) {
    const attemptTimeoutMs = timeoutMs * 2 ** (attempt - 1);
    const controller = new AbortController();
    let timer;
    const deadline = new Promise((resolve) => {
      timer = setTimeout(() => resolve(TIMED_OUT), attemptTimeoutMs);
    });
    const pending = read(controller.signal);
    let outcome;
    try {
      outcome = await Promise.race([pending, deadline]);
    } finally {
      clearTimeout(timer);
    }
    if (outcome !== TIMED_OUT)
      return outcome;
    const error = new WorkflowWorldError(`${label} did not answer within ${attemptTimeoutMs}ms (attempt ${attempt} of ${attempts})`, { code: "TIMEOUT" });
    controller.abort(error);
    pending.catch(() => void 0);
    runtimeLogger.warn("Event log read timed out", {
      workflowRunId: runId,
      read: label,
      timeoutMs: attemptTimeoutMs,
      attempt,
      attempts
    });
    if (attempt >= attempts)
      throw error;
  }
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/runtime/spec9/live-feed.js
var DEFAULT_ORCHESTRATOR_POLL_INTERVAL_MS = 2e3;
function getOrchestratorPollIntervalMs(env = process.env) {
  const raw = env.WORKFLOW_ORCHESTRATOR_POLL_INTERVAL_MS;
  if (raw === void 0 || raw === "") {
    return DEFAULT_ORCHESTRATOR_POLL_INTERVAL_MS;
  }
  const value = Number(raw);
  return Number.isFinite(value) && value >= 0 ? value : DEFAULT_ORCHESTRATOR_POLL_INTERVAL_MS;
}
var DEFAULT_ORCHESTRATOR_FEED_POLL_INTERVAL_MS = 1e4;
function getOrchestratorFeedPollIntervalMs(env = process.env) {
  const raw = env.WORKFLOW_ORCHESTRATOR_FEED_POLL_INTERVAL_MS;
  if (raw === void 0 || raw === "") {
    return DEFAULT_ORCHESTRATOR_FEED_POLL_INTERVAL_MS;
  }
  const value = Number(raw);
  return Number.isFinite(value) && value >= 0 ? value : DEFAULT_ORCHESTRATOR_FEED_POLL_INTERVAL_MS;
}
var ORCHESTRATOR_POLL_MAX_BACKOFF_FACTOR = 2;
var ORCHESTRATOR_POLL_MAX_INTERVAL_MS = 1e4;
var DEFAULT_ORCHESTRATOR_LINGER_MS = 3e4;
var DEFAULT_ORCHESTRATOR_HOOK_LINGER_MS = 5e3;
function getOrchestratorLingerMs(env = process.env) {
  const raw = env.WORKFLOW_ORCHESTRATOR_LINGER_MS;
  if (raw === void 0 || raw === "")
    return DEFAULT_ORCHESTRATOR_LINGER_MS;
  const value = Number(raw);
  return Number.isFinite(value) && value >= 0 ? value : DEFAULT_ORCHESTRATOR_LINGER_MS;
}
function getOrchestratorHookLingerMs(env = process.env) {
  const lingerMs = getOrchestratorLingerMs(env);
  const raw = env.WORKFLOW_ORCHESTRATOR_HOOK_LINGER_MS;
  if (raw === void 0 || raw === "") {
    return Math.min(DEFAULT_ORCHESTRATOR_HOOK_LINGER_MS, lingerMs);
  }
  const value = Number(raw);
  return Math.min(Number.isFinite(value) && value >= 0 ? value : DEFAULT_ORCHESTRATOR_HOOK_LINGER_MS, lingerMs);
}
function getOrchestratorLingerMsFor(work, env = process.env) {
  if (work === "step")
    return getOrchestratorLingerMs(env);
  if (work === "hook")
    return getOrchestratorHookLingerMs(env);
  return 0;
}
var LiveLogFeed = class {
  world;
  runId;
  nextSlot;
  unsubscribe;
  timer;
  polling = false;
  stopped = false;
  cursor;
  pending = /* @__PURE__ */ new Map();
  /** Whether the World's push subscription is live. */
  feedLive = false;
  /** The interval the next scheduled poll waits. */
  currentIntervalMs;
  /** When the scheduled poll is due, if one is scheduled. */
  timerDueAtMs;
  constructor(world, runId, options) {
    this.world = world;
    this.runId = runId;
    this.nextSlot = options.afterSlot + 1;
    this.cursor = options.cursor;
    this.pollIntervalMs = options.pollIntervalMs;
    this.feedPollIntervalMs = Math.max(options.feedPollIntervalMs ?? 0, options.pollIntervalMs);
    this.currentIntervalMs = options.pollIntervalMs;
    this.onEvents = options.onEvents;
    this.onFeedDown = options.onFeedDown;
  }
  /**
   * Whether the World's push subscription is live: it was opened and has
   * reported no error, and the feed is not stopped. A subscription that
   * never acknowledges and never errors still counts as live; the capped
   * poll backoff bounds what it can miss.
   */
  get isLive() {
    return this.feedLive && !this.stopped;
  }
  /** The interval the next scheduled poll waits, in milliseconds. */
  get nextPollIntervalMs() {
    return this.currentIntervalMs;
  }
  pollIntervalMs;
  feedPollIntervalMs;
  onEvents;
  onFeedDown;
  start() {
    const subscribe = this.world.events.subscribe;
    if (subscribe) {
      this.feedLive = true;
      try {
        this.unsubscribe = subscribe.call(this.world.events, this.runId, this.nextSlot - 1, (event) => this.offer([event], "push"), {
          onError: (error) => {
            const wasLive = this.feedLive;
            this.feedLive = false;
            this.resetInterval();
            runtimeLogger.debug("Live event feed stopped; polling only", {
              workflowRunId: this.runId,
              error: error instanceof Error ? error.message : String(error)
            });
            if (wasLive)
              this.feedDown();
          }
        });
      } catch (error) {
        const wasLive = this.feedLive;
        this.feedLive = false;
        runtimeLogger.debug("Live event feed unavailable; polling only", {
          workflowRunId: this.runId,
          error: error instanceof Error ? error.message : String(error)
        });
        if (wasLive)
          this.feedDown();
      }
    }
    if (this.feedLive)
      this.currentIntervalMs = this.feedPollIntervalMs;
    this.schedulePoll();
  }
  /** Reports a subscription that went down, unless the feed is stopped. */
  feedDown() {
    if (this.stopped)
      return;
    this.onFeedDown?.();
  }
  stop() {
    this.stopped = true;
    this.feedLive = false;
    this.unsubscribe?.();
    this.unsubscribe = void 0;
    if (this.timer)
      clearTimeout(this.timer);
    this.timer = void 0;
    this.timerDueAtMs = void 0;
  }
  /**
   * Poll once now, outside the schedule. Each page read runs under the
   * orchestrator's read deadline, once: a poll that runs out of time ends,
   * and the next scheduled one asks again from the same cursor, instead of
   * one held read stopping every later poll.
   */
  async pollNow() {
    if (this.polling || this.stopped)
      return;
    this.polling = true;
    let clean = this.feedLive;
    let failed = false;
    let delivered = 0;
    try {
      let hasMore = true;
      while (hasMore && !this.stopped) {
        const cursor = this.cursor ?? void 0;
        const page = await readWithDeadline((signal) => this.world.events.list({
          runId: this.runId,
          pagination: { sortOrder: "asc", cursor },
          resolveData: REPLAY_RESOLVE_DATA,
          specVersion: SPEC_VERSION_SINGLE_ORCHESTRATOR,
          ...signal ? { signal } : {}
        }), {
          timeoutMs: getOrchestratorReadTimeoutMs(),
          attempts: 1,
          label: "Live event feed poll",
          runId: this.runId
        });
        this.cursor = page.cursor ?? this.cursor;
        hasMore = page.hasMore;
        const offered = this.offer(page.data, "poll");
        delivered += offered;
        if (offered > 0)
          clean = false;
      }
    } catch (error) {
      clean = false;
      failed = true;
      runtimeLogger.debug("Live event feed poll failed", {
        workflowRunId: this.runId,
        error: error instanceof Error ? error.message : String(error)
      });
    } finally {
      this.polling = false;
    }
    if (clean && this.feedLive && this.pending.size === 0) {
      this.currentIntervalMs = Math.min(this.currentIntervalMs * 2, this.feedPollIntervalMs * ORCHESTRATOR_POLL_MAX_BACKOFF_FACTOR);
    } else if (!this.feedLive && !failed && delivered === 0 && this.pending.size === 0) {
      this.currentIntervalMs = Math.min(Math.max(this.currentIntervalMs, this.pollIntervalMs) * 2, Math.max(this.pollIntervalMs, ORCHESTRATOR_POLL_MAX_INTERVAL_MS));
    } else {
      this.currentIntervalMs = this.pollIntervalMs;
    }
  }
  schedulePoll(delayMs = this.currentIntervalMs) {
    if (this.stopped || this.pollIntervalMs <= 0)
      return;
    this.timerDueAtMs = Date.now() + delayMs;
    this.timer = setTimeout(async () => {
      this.timer = void 0;
      this.timerDueAtMs = void 0;
      await this.pollNow();
      this.schedulePoll();
    }, delayMs);
    this.timer.unref?.();
  }
  /**
   * The delivery wrote to the log itself. Without a live push, the poll's
   * backoff starts over: what the write started (a background step, a timer
   * due soon) is what makes another writer's event likely. With a push, the
   * push covers it and nothing changes.
   */
  noteActivity() {
    if (this.stopped || this.feedLive)
      return;
    this.resetInterval();
  }
  /**
   * Back to the interval without a push: the push may be missing events, or
   * the delivery's own write makes another writer's event likely soon. A poll
   * scheduled later than one interval from now is moved up to it; one in
   * flight schedules the next at the configured interval when it ends.
   */
  resetInterval() {
    this.currentIntervalMs = this.pollIntervalMs;
    if (this.timer === void 0 || this.timerDueAtMs === void 0 || this.timerDueAtMs <= Date.now() + this.pollIntervalMs) {
      return;
    }
    clearTimeout(this.timer);
    this.schedulePoll(this.pollIntervalMs);
  }
  /** Accepts what continues the slot sequence; returns how many it passed on. */
  offer(events, source) {
    if (this.stopped)
      return 0;
    for (const event of events) {
      const slot = eventIdToSlot(event.eventId);
      if (slot === null || slot < this.nextSlot)
        continue;
      this.pending.set(slot, event);
    }
    const ready = [];
    let next = this.pending.get(this.nextSlot);
    while (next !== void 0) {
      ready.push(next);
      this.pending.delete(this.nextSlot);
      this.nextSlot++;
      next = this.pending.get(this.nextSlot);
    }
    if (source === "push" && this.pending.size > 0)
      this.resetInterval();
    if (ready.length > 0)
      this.onEvents(ready);
    return ready.length;
  }
};

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/runtime/spec9/run-ahead.js
var RunAheadStopError = class extends Error {
  reason;
  constructor(reason) {
    super(`Run-ahead stopped: ${reason}`);
    this.reason = reason;
    this.name = "RunAheadStopError";
  }
  static is(value) {
    return value instanceof Error && value.name === "RunAheadStopError";
  }
};
function runAheadHazard(event, context, isOwn) {
  if (isOwn(event))
    return void 0;
  const id = event.correlationId;
  switch (event.eventType) {
    case "hook_received":
    case "hook_disposed":
    case "hook_conflict":
      return id !== void 0 && context.sensitiveHookIds.has(id) ? `${event.eventType} for a hook the workflow may be waiting on` : void 0;
    case "step_started":
    case "step_completed":
    case "step_failed":
    case "step_retrying":
      return id !== void 0 && context.selfStepIds.has(id) ? void 0 : `${event.eventType} of a step this delivery does not run`;
    case "wait_completed":
      return "wait_completed written by another writer";
    default:
      return void 0;
  }
}
function admitBelowSpeculation(event, sensitiveHookIds) {
  switch (event.eventType) {
    case "hook_received":
    case "hook_disposed":
    case "hook_conflict":
      return event.correlationId !== void 0 && !sensitiveHookIds.has(event.correlationId);
    case "attr_set":
    case "noop":
      return true;
    default:
      return false;
  }
}
function runAheadContextFor(input) {
  const sensitiveHookIds = /* @__PURE__ */ new Set();
  for (const hook of input.hookItems) {
    if (hook.disposed)
      continue;
    if (isAlwaysObservedHook(hook) || input.observedHookIds === void 0 || input.observedHookIds.has(hook.correlationId)) {
      sensitiveHookIds.add(hook.correlationId);
    }
  }
  return { sensitiveHookIds, selfStepIds: input.selfStepIds };
}
var disabled = globalSingleton("@workflow/core//runAheadDisabledWorlds", 1, () => ({ worlds: /* @__PURE__ */ new WeakSet() }));
function isRunAheadDisabledFor(world) {
  return disabled.worlds.has(world);
}
function disableRunAheadFor(world) {
  disabled.worlds.add(world);
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/runtime/spec9/step-executor.js
import { types } from "node:util";
function mayRunBeforeItsStart(stepName) {
  return (getStepFunction(stepName)?.maxRetries ?? DEFAULT_STEP_MAX_RETRIES) > 0;
}
function exceededMaxRetriesMessage(stepName, maxRetries, lastAttempt) {
  const base = `Step "${stepName}" exceeded max retries (${maxRetries} ${pluralize("retry", "retries", maxRetries)})`;
  if (!lastAttempt)
    return base;
  return `${base}: attempt ${lastAttempt.attempt} started at ${lastAttempt.startedAt.toISOString()} and never recorded a result. The invocation running it likely crashed, ran out of memory, hit its timeout, or was stopped before it could record the result. Check that invocation's logs for the cause.`;
}
async function failStepForExhaustedRetries(params) {
  const message = exceededMaxRetriesMessage(params.stepName, params.maxRetries, params.lastStartedAt ? { attempt: params.attempt - 1, startedAt: params.lastStartedAt } : void 0);
  stepLogger.error("Step exceeded max retries", {
    workflowRunId: params.workflowRunId,
    stepName: params.stepName,
    stepId: params.stepId,
    attempt: params.attempt,
    maxRetries: params.maxRetries,
    ...params.lastStartedAt ? { lastStartedAt: params.lastStartedAt.toISOString() } : {}
  });
  try {
    const result = await params.createEvent({
      eventType: "step_failed",
      specVersion: SPEC_VERSION_SINGLE_ORCHESTRATOR,
      correlationId: params.stepId,
      eventData: {
        stepName: params.stepName,
        attempt: params.attempt,
        error: await dehydrateStepError(new FatalError(message), params.workflowRunId, params.encryptionKey, [], globalThis, (params.runSpecVersion ?? 0) >= SPEC_VERSION_SUPPORTS_COMPRESSION)
      }
    });
    return { type: "failed", result };
  } catch (err) {
    if (RunExpiredError.is(err))
      return { type: "gone" };
    throw err;
  }
}
async function failStepForExhaustedDeliveries(params) {
  const message = exceededMaxDeliveriesMessage(params.stepName, params.deliveries, params.maxDeliveries);
  const fields = {
    workflowRunId: params.workflowRunId,
    stepName: params.stepName,
    stepId: params.stepId,
    deliveries: params.deliveries,
    maxDeliveries: params.maxDeliveries,
    errorCode: RUN_ERROR_CODES.MAX_DELIVERIES_EXCEEDED
  };
  stepLogger.error("Step message exceeded max deliveries without starting", fields);
  try {
    const result = await params.createEvent({
      eventType: "step_failed",
      specVersion: SPEC_VERSION_SINGLE_ORCHESTRATOR,
      correlationId: params.stepId,
      eventData: {
        stepName: params.stepName,
        attempt: params.attempt,
        error: await dehydrateStepError(new FatalError(message), params.workflowRunId, params.encryptionKey, [], globalThis, (params.runSpecVersion ?? 0) >= SPEC_VERSION_SUPPORTS_COMPRESSION)
      }
    });
    return { type: "failed", result };
  } catch (err) {
    if (RunExpiredError.is(err))
      return { type: "gone" };
    stepLogger.error("Failed to write step_failed for a step message past max deliveries; the queue redelivers it", {
      ...fields,
      errorName: err instanceof Error ? err.name : "UnknownError",
      errorMessage: err instanceof Error ? err.message : String(err)
    });
    throw err;
  }
}
function exceededMaxDeliveriesMessage(stepName, deliveries, maxDeliveries) {
  return `Step "${stepName}" failed with ${RUN_ERROR_CODES.MAX_DELIVERIES_EXCEEDED}: its queue message was delivered ${deliveries} times (more than ${maxDeliveries}) without the step starting`;
}
async function executeStep(params) {
  const { world, workflowRunId, workflowName, workflowStartedAt, stepId, stepName, attempt } = params;
  const isVercel = Boolean(process.env.VERCEL_URL);
  const compression = (params.runSpecVersion ?? 0) >= SPEC_VERSION_SUPPORTS_COMPRESSION;
  const createEvent = params.createEvent;
  const stepStartedEventParams = {
    computeInstanceId: getComputeInstanceId(),
    ...params.requestId ? { requestId: params.requestId } : {},
    // A step start latency metric covers a background step's first attempt
    // only; a caller-written start (an inline step) never carries it.
    ...params.stepCreatedAt !== void 0 && params.attempt === 1 && params.started === void 0 ? { stepCreatedAt: params.stepCreatedAt } : {}
  };
  const spanName = `step.execute ${stepDisplayName(stepName)}`;
  return trace(spanName, {}, async (span) => {
    span?.setAttributes({
      ...StepName(stepName),
      ...WorkflowName(workflowName),
      ...WorkflowRunId(workflowRunId),
      ...StepId(stepId),
      ...StepAttempt(attempt)
    });
    const getEncryptionKey = memoizeEncryptionKey(world, workflowRunId);
    const stepFn = getStepFunction(stepName);
    if (!stepFn || typeof stepFn !== "function") {
      const errorMessage = `Step "${stepName}" is not registered in the current deployment. This usually indicates a build or bundling issue that caused the step to not be included in the deployment.`;
      runtimeLogger.error("Step function not registered, failing step", {
        workflowRunId,
        stepName,
        stepId
      });
      try {
        if (params.runReadyBarrier)
          await params.runReadyBarrier;
        if (params.startAfter)
          await params.startAfter;
        const result2 = await createEvent({
          eventType: "step_failed",
          specVersion: SPEC_VERSION_SINGLE_ORCHESTRATOR,
          correlationId: stepId,
          eventData: {
            stepName,
            attempt,
            error: await dehydrateStepError(new FatalError(errorMessage), workflowRunId, await getEncryptionKey(), [], globalThis, compression)
          }
        }, params.terminalEventParams);
        span?.setAttributes({
          ...StepStatus("failed"),
          ...StepFatalError(true)
        });
        return { type: "failed", result: result2 };
      } catch (err) {
        if (RunExpiredError.is(err))
          return { type: "gone" };
        throw err;
      }
    }
    const maxRetries = stepFn.maxRetries ?? DEFAULT_STEP_MAX_RETRIES;
    span?.setAttributes({
      ...StepMaxRetries(maxRetries)
    });
    if (attempt > maxRetries + 1) {
      return await failStepForExhaustedRetries({
        createEvent,
        workflowRunId,
        stepId,
        stepName,
        attempt,
        maxRetries,
        ...params.lastStartedAt ? { lastStartedAt: params.lastStartedAt } : {},
        encryptionKey: params.encryptionKey ?? await getEncryptionKey(),
        runSpecVersion: params.runSpecVersion
      });
    }
    let stepStartPostSentAtMs = params.started?.postSentAtMs;
    let stepClaimCompletedAtMs = params.started?.completedAtMs;
    let stepStartedAt;
    const startEvent = {
      eventType: "step_started",
      specVersion: SPEC_VERSION_SINGLE_ORCHESTRATOR,
      correlationId: stepId,
      eventData: {
        stepName,
        attempt
      }
    };
    const startErrorToResult = (err) => {
      if (ThrottleError.is(err)) {
        const retryAfter = Math.max(1, typeof err.retryAfter === "number" ? err.retryAfter : 1);
        runtimeLogger.info("Throttled on step_started, deferring", {
          retryAfterSeconds: retryAfter
        });
        return { type: "throttled", timeoutSeconds: retryAfter };
      }
      if (TooEarlyError.is(err)) {
        return {
          type: "throttled",
          timeoutSeconds: Math.max(1, err.retryAfter ?? 1)
        };
      }
      if (RunExpiredError.is(err)) {
        runtimeLogger.info(`Workflow run "${workflowRunId}" has already completed, skipping step "${stepId}": ${err.message}`);
        return { type: "gone" };
      }
      return void 0;
    };
    if (params.startRefusal !== void 0) {
      const mapped = startErrorToResult(params.startRefusal);
      if (mapped)
        return mapped;
    }
    const optimisticStart = params.forceOptimisticStart === true && params.started === void 0 && !isOptimisticInlineStartExplicitlyDisabled() && mayRunBeforeItsStart(stepName);
    span?.setAttributes(StepStartStrategy(params.started ? "batch_preclaimed" : optimisticStart ? "optimistic" : "awaited"));
    let optimisticStartSettled;
    if (params.started) {
      stepStartedAt = params.started.startedAt;
    } else if (optimisticStart) {
      const startedPromise = Promise.all([
        params.runReadyBarrier,
        params.startAfter
      ]).then(async ([, callerStart]) => {
        if (callerStart) {
          stepStartPostSentAtMs = callerStart.postSentAtMs;
          stepClaimCompletedAtMs = callerStart.completedAtMs;
          return;
        }
        stepStartPostSentAtMs = Date.now();
        await createEvent(startEvent, stepStartedEventParams);
        stepClaimCompletedAtMs = Date.now();
      });
      optimisticStartSettled = startedPromise.then(() => ({ ok: true }), (err) => ({ ok: false, err }));
      stepStartedAt = /* @__PURE__ */ new Date();
    } else {
      try {
        if (params.runReadyBarrier)
          await params.runReadyBarrier;
        const callerStart = params.startAfter ? await params.startAfter : void 0;
        if (callerStart) {
          stepStartPostSentAtMs = callerStart.postSentAtMs;
          stepClaimCompletedAtMs = callerStart.completedAtMs;
          stepStartedAt = callerStart.startedAt;
        } else {
          stepStartPostSentAtMs = Date.now();
          const startResult = await createEvent(startEvent, stepStartedEventParams);
          stepClaimCompletedAtMs = Date.now();
          stepStartedAt = startResult.event?.createdAt ?? /* @__PURE__ */ new Date();
        }
      } catch (err) {
        const mapped = startErrorToResult(err);
        if (mapped)
          return mapped;
        throw err;
      }
    }
    const reconcileOptimisticStart = async () => {
      if (!optimisticStartSettled)
        return void 0;
      const settled = await optimisticStartSettled;
      if (settled.ok) {
        const anchorMs = params.latencyTracking?.rsfsAnchorMs;
        if (latencyEventData && latencyEventData.rsfs === void 0 && anchorMs !== void 0 && stepStartPostSentAtMs !== void 0) {
          latencyEventData.rsfs = Math.max(0, stepStartPostSentAtMs - anchorMs);
          span?.setAttributes(StepRsfsMs(latencyEventData.rsfs));
        }
        return void 0;
      }
      const mapped = startErrorToResult(settled.err);
      if (!mapped)
        throw settled.err;
      return mapped;
    };
    span?.setAttributes({
      ...StepStatus("running")
    });
    let result;
    const preCompletionOps = [];
    const ops = [];
    const streamStates = [];
    let opsSettled = true;
    let latencyEventData;
    params.beforeBody?.();
    try {
      const encryptionKey = params.encryptionKey ?? await getEncryptionKey();
      let stateContext = params.stateContext ?? stateContextForData(params.input);
      const hydratedInput = await trace("step.hydrate", {}, async (hydrateSpan) => {
        const startTime = Date.now();
        const hydrated = await hydrateStepArguments(
          params.input,
          workflowRunId,
          encryptionKey,
          ops,
          globalThis,
          {},
          params.workflowDeploymentId,
          streamStates,
          // A workflow-created writable passed into an optimistic step can
          // emit chunks before run_started lands, just like getWritable().
          optimisticStart ? params.runReadyBarrier : void 0,
          stateContext
        );
        stateContext = stateContextForData(hydrated) ?? stateContext;
        const durationMs = Date.now() - startTime;
        hydrateSpan?.setAttributes({
          ...stateHydrateAttributes(stateContext),
          ...StepArgumentsCount(hydrated.args.length),
          ...QueueDeserializeTimeMs(durationMs)
        });
        return hydrated;
      });
      if (isUnserializableStepInputPlaceholder(hydratedInput)) {
        const { message, hint } = formatSerializationError("step arguments", void 0);
        throw new SerializationError(message, { hint });
      }
      const args = hydratedInput.args;
      const thisVal = hydratedInput.thisVal ?? null;
      const workflowBaseUrl = createWorkflowBaseUrl(isVercel ? `https://${process.env.VERCEL_URL}` : `http://localhost:${await getPortLazy() ?? 3e3}`);
      let userCodeError;
      let userCodeFailed = false;
      const executionStartTime = Date.now();
      latencyEventData = computeStepLatencyEventData({
        tracking: params.latencyTracking,
        stepCodeStartedAtMs: executionStartTime,
        attempt,
        lazyStepStart: false,
        optimisticStart,
        preclaimedStart: params.started !== void 0,
        stepStartPostSentAtMs
      });
      if (latencyEventData) {
        span?.setAttributes({
          ...latencyEventData.ttfs !== void 0 ? StepTtfsMs(latencyEventData.ttfs) : {},
          ...latencyEventData.stso !== void 0 ? StepStsoMs(latencyEventData.stso) : {},
          ...latencyEventData.rsfs !== void 0 ? StepRsfsMs(latencyEventData.rsfs) : {},
          ...latencyEventData.finalSchedulingReplay !== void 0 ? StepFinalSchedulingReplayMs(latencyEventData.finalSchedulingReplay) : {},
          ...StepLatencyOptimizations(latencyEventData.optimizations ?? [])
        });
      }
      const reportResumeTtr = () => {
        const tracking = params.resumeTracking;
        if (!tracking || tracking.reported)
          return;
        const attributes = computeResumeTtrAttributes({
          tracking,
          attempt,
          stepClaimStartedAtMs: stepStartPostSentAtMs,
          stepClaimCompletedAtMs,
          stepCodeStartedAtMs: Date.now()
        });
        if (!attributes)
          return;
        tracking.reported = true;
        span?.setAttributes(attributes);
      };
      let stepExecutionStatus = "ok";
      const stepExecutionStartTime = performance.now();
      try {
        result = await trace("step.execute", {}, async () => {
          return await contextStorage.run({
            stepMetadata: {
              stepName,
              stepId,
              stepStartedAt: /* @__PURE__ */ new Date(+(params.firstStartedAt ?? stepStartedAt)),
              attempt,
              maxAttempts: maxRetries + 1
            },
            workflowMetadata: {
              workflowName,
              workflowRunId,
              workflowStartedAt: /* @__PURE__ */ new Date(+workflowStartedAt),
              url: workflowBaseUrl,
              features: { encryption: !!encryptionKey }
            },
            workflowDeploymentId: params.workflowDeploymentId,
            rootRunId: params.rootRunId,
            ops,
            preCompletionOps,
            streamStates,
            closureVars: hydratedInput.closureVars,
            encryptionKey,
            // A body can run before turbo's backgrounded `run_started` has
            // landed, an optimistic one and one whose start the creation
            // batch pre-claimed alike, and the World refuses every other
            // event of the run until it has. The body's direct World
            // writes (`setAttributes`) wait on the barrier, which is
            // undefined outside turbo and already settled once it landed.
            runReadyBarrier: params.runReadyBarrier,
            runSpecVersion: params.runSpecVersion
          }, () => {
            reportResumeTtr();
            world.telemetry?.recordStepExecution?.(stepId);
            return stepFn.apply(thisVal, args);
          });
        });
      } catch (err) {
        stepExecutionStatus = "error";
        userCodeError = err;
        userCodeFailed = true;
      } finally {
        void recordStepExecutionDuration(performance.now() - stepExecutionStartTime, stepExecutionStatus);
      }
      const executionTimeMs = Date.now() - executionStartTime;
      cancelAbortReaders(...args, thisVal, hydratedInput.closureVars);
      if (userCodeFailed) {
        await settleReleasedStepStreams(streamStates).catch((error) => {
          runtimeLogger.warn("Failed to drain released streams after step error", {
            workflowRunId,
            stepId,
            error: error instanceof Error ? error.message : String(error)
          });
        });
        throw userCodeError;
      }
      span?.setAttributes({
        ...QueueExecutionTimeMs(executionTimeMs)
      });
      result = await trace("step.dehydrate", {}, async (dehydrateSpan) => {
        const startTime = Date.now();
        const stateBefore = stateWriteCounts(stateContext);
        const dehydrated = await dehydrateStepReturnValue(
          result,
          workflowRunId,
          encryptionKey,
          ops,
          globalThis,
          false,
          false,
          compression,
          // A returned stream is piped to the World after the body, within
          // this step's op flush: gate its first write on the run-ready
          // barrier. Undefined on the awaited path.
          optimisticStart ? params.runReadyBarrier : void 0,
          ops,
          // Step-initiated aborts are read by this deployment's runtime.
          true,
          stateContext
        );
        const durationMs = Date.now() - startTime;
        dehydrateSpan?.setAttributes({
          ...stateDehydrateAttributes(stateContext, stateBefore),
          ...QueueSerializeTimeMs(durationMs),
          ...StepResultType(typeof dehydrated)
        });
        return dehydrated;
      });
      if (ops.length > 0) {
        const opsPromise = Promise.all(ops);
        safeWaitUntil(opsPromise, (err) => {
          runtimeLogger.warn("Background flush of step stream ops failed", {
            workflowRunId,
            stepId,
            error: err instanceof Error ? err.message : String(err)
          });
        });
        opsSettled = false;
        const opsSettledPromise = Promise.race([
          opsPromise.then(() => {
            opsSettled = true;
          }, (err) => {
            if (isClientDisconnectError(err)) {
              opsSettled = true;
              return;
            }
            throw err;
          }),
          new Promise((resolve) => setTimeout(resolve, 500))
        ]);
        opsSettledPromise.catch(() => {
        });
        await settleReleasedStepStreams(streamStates);
        await opsSettledPromise;
      }
      if (preCompletionOps.length > 0) {
        await Promise.all(preCompletionOps).catch(() => {
        });
      }
    } catch (err) {
      if (WorkflowStateRecoveryError.is(err))
        throw err;
      if (preCompletionOps.length > 0) {
        await Promise.all(preCompletionOps).catch(() => {
        });
      }
      const effectiveErr = promoteAbortErrorToFatal(err);
      const normalizedError = await normalizeUnknownError(effectiveErr);
      const normalizedStack = normalizedError.stack || getErrorStack(effectiveErr) || "";
      if (effectiveErr instanceof Error) {
        span?.recordException?.(effectiveErr);
      }
      const isFatal = FatalError.is(effectiveErr);
      span?.setAttributes({
        ...StepErrorName(getErrorName(effectiveErr)),
        ...StepErrorMessage(normalizedError.message),
        ...ErrorType(getErrorName(effectiveErr)),
        ...ErrorCategory(isFatal ? "fatal" : RetryableError.is(effectiveErr) ? "retryable" : "transient"),
        ...ErrorRetryable(!isFatal)
      });
      if (RunExpiredError.is(err)) {
        stepLogger.warn("Workflow run gone, skipping step", {
          workflowRunId,
          stepId,
          during: "body",
          message: err.message,
          status: err.status
        });
        return { type: "gone" };
      }
      const lost2 = await reconcileOptimisticStart();
      if (lost2)
        return lost2;
      const writeFailed = async (error, attributes) => {
        try {
          const failed = await createEvent(
            {
              eventType: "step_failed",
              specVersion: SPEC_VERSION_SINGLE_ORCHESTRATOR,
              correlationId: stepId,
              eventData: {
                stepName,
                attempt,
                error: await dehydrateStepError(error, workflowRunId, await getEncryptionKey(), [], globalThis, compression),
                ...latencyEventData
              }
            },
            // The body ran: losing this write to redelivery would run it again.
            { ...params.terminalEventParams, afterStepBody: true }
          );
          span?.setAttributes({
            ...StepStatus("failed"),
            ...attributes
          });
          return { type: "failed", result: failed };
        } catch (writeErr) {
          if (RunExpiredError.is(writeErr))
            return { type: "gone" };
          throw writeErr;
        }
      };
      if (isFatal) {
        stepLogger.error("Encountered FatalError while executing step, bubbling up to parent workflow", { workflowRunId, stepName, errorStack: normalizedStack });
        if (types.isNativeError(effectiveErr) && normalizedStack) {
          setErrorStack(effectiveErr, normalizedStack);
        }
        return writeFailed(effectiveErr, StepFatalError(true));
      }
      span?.setAttributes({
        ...StepAttempt(attempt),
        ...StepMaxRetries(maxRetries)
      });
      const wrapExhausted = (message) => {
        const wrappedError = new FatalError(message);
        wrappedError.cause = err;
        if (normalizedStack)
          wrappedError.stack = normalizedStack;
        return wrappedError;
      };
      if (attempt >= maxRetries + 1) {
        stepLogger.error("Max retries reached, bubbling error to parent workflow", {
          workflowRunId,
          stepName,
          attempt,
          retryCount: attempt - 1,
          errorStack: normalizedStack
        });
        return writeFailed(wrapExhausted(`Step "${stepName}" failed after ${maxRetries} ${pluralize("retry", "retries", maxRetries)}: ${normalizedError.message}`), StepRetryExhausted(true));
      }
      const retryAt = RetryableError.is(err) ? new Date(err.retryAfter) : new Date(Date.now() + 1e3);
      if (params.retryOutlivesMessage?.(retryAt.getTime())) {
        stepLogger.error("Step retry would outlive its queue message, failing the step", { workflowRunId, stepName, attempt, retryAt: retryAt.toISOString() });
        return writeFailed(wrapExhausted(`Step "${stepName}" could not be retried: its next attempt at ${retryAt.toISOString()} is past the retention of its queue message: ${normalizedError.message}`), StepRetryExhausted(true));
      }
      if (RetryableError.is(err)) {
        stepLogger.info("Encountered RetryableError, step will be retried", {
          workflowRunId,
          stepName,
          attempt,
          message: err.message
        });
      } else {
        stepLogger.info("Encountered Error, step will be retried", {
          workflowRunId,
          stepName,
          attempt,
          errorStack: normalizedStack
        });
      }
      if (types.isNativeError(err) && normalizedStack) {
        setErrorStack(err, normalizedStack);
      }
      let retrying;
      try {
        retrying = await createEvent({
          eventType: "step_retrying",
          specVersion: SPEC_VERSION_SINGLE_ORCHESTRATOR,
          correlationId: stepId,
          eventData: {
            stepName,
            attempt,
            error: await dehydrateStepError(err, workflowRunId, await getEncryptionKey(), [], globalThis, compression),
            retryAfter: retryAt
          }
        });
      } catch (writeErr) {
        if (RunExpiredError.is(writeErr))
          return { type: "gone" };
        throw writeErr;
      }
      const timeoutSeconds = Math.max(1, Math.ceil((retryAt.getTime() - Date.now()) / 1e3));
      span?.setAttributes({
        ...StepRetryTimeoutSeconds(timeoutSeconds),
        ...StepRetryWillRetry(true)
      });
      return { type: "retry", timeoutSeconds, retryAt, result: retrying };
    }
    const lost = await reconcileOptimisticStart();
    if (lost)
      return lost;
    let completedResult;
    try {
      completedResult = await createEvent({
        eventType: "step_completed",
        specVersion: SPEC_VERSION_SINGLE_ORCHESTRATOR,
        correlationId: stepId,
        eventData: {
          stepName,
          workflowName,
          result,
          ...latencyEventData
        }
      }, params.terminalEventParams);
    } catch (err) {
      if (RunExpiredError.is(err)) {
        stepLogger.warn("Workflow run gone, skipping step", {
          workflowRunId,
          stepId,
          during: "outcome",
          message: err.message,
          status: err.status
        });
        return { type: "gone" };
      }
      throw err;
    }
    span?.setAttributes({
      ...StepStatus("completed"),
      ...StepResultType(typeof result)
    });
    if (ops.length > 0) {
      stepLogger.debug("Step has pending ops", {
        workflowRunId,
        stepName,
        opsCount: ops.length
      });
    }
    return {
      type: "completed",
      hasPendingOps: !opsSettled,
      result: completedResult
    };
  });
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/runtime/spec9/step-retention.js
var DAY_SECONDS = 24 * 60 * 60;
var MAX_STEP_MESSAGE_RETENTION_SECONDS = 7 * DAY_SECONDS;
var STEP_RETRY_EXPIRY_SLACK_SECONDS = 30 * 60;
function stepMessageRetentionSeconds(maxRetries) {
  return maxRetries > 0 ? MAX_STEP_MESSAGE_RETENTION_SECONDS : DAY_SECONDS;
}
function retryOutlivesMessage(params) {
  const { messageCreatedAt, retentionSeconds, retryAtMs } = params;
  if (!messageCreatedAt)
    return false;
  const expiresAtMs = messageCreatedAt.getTime() + (retentionSeconds - STEP_RETRY_EXPIRY_SLACK_SECONDS) * 1e3;
  return retryAtMs > expiresAtMs;
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/runtime/spec9/step-single-flight.js
var STEP_SINGLE_FLIGHT_REDELIVERY_SECONDS = 1;
function runStepSingleFlight(runId, correlationId, execute, logLevel = "warn") {
  return runSingleFlight(runId, correlationId, execute, () => ({
    type: "throttled",
    timeoutSeconds: STEP_SINGLE_FLIGHT_REDELIVERY_SECONDS
  }), logLevel);
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/runtime/spec9/step-message.js
function stepDispatchMessage(params) {
  const { run, step, traceCarrier, delaySeconds, hookResumeTiming } = params;
  const carryInput = (run.specVersion ?? 0) >= SPEC_VERSION_SUPPORTS_CBOR_QUEUE_TRANSPORT && step.input instanceof Uint8Array && step.input.byteLength <= MAX_STEP_MESSAGE_INPUT_BYTES;
  return {
    message: {
      runId: run.runId,
      stepId: step.correlationId,
      stepName: step.stepName,
      traceCarrier,
      requestedAt: /* @__PURE__ */ new Date(),
      // Immutable run identity so the consumer can start the step without a
      // blocking runs.get: see RunDispatchContextSchema.
      runContext: runDispatchContext(run),
      ...step.stepCreatedEventId ? { stepCreatedEventId: step.stepCreatedEventId } : {},
      ...stepCreatedAtField(step),
      ...carryInput ? { stepInput: { input: step.input } } : {},
      ...step.stepAttempt !== void 0 && step.stepAttempt > 1 ? { stepAttempt: step.stepAttempt } : {},
      ...step.resent ? { stepResent: true } : {},
      ...hookResumeTiming ? { hookResumeTiming } : {}
    },
    opts: {
      idempotencyKey: stepDispatchIdempotencyKey(step.correlationId, step.stepName),
      retentionSeconds: stepMessageRetentionSeconds(getStepFunction(step.stepName)?.maxRetries ?? DEFAULT_STEP_MAX_RETRIES),
      ...delaySeconds !== void 0 && delaySeconds > 0 ? { delaySeconds } : {}
    }
  };
}
async function sendStepDispatchMessages(world, queueName, items, toMessage, onBatchSent) {
  if (items.length === 0)
    return;
  const messages = items.map(toMessage);
  const sends = [];
  for (let offset = 0; offset < items.length; offset += STEP_DISPATCH_QUEUE_BATCH_SIZE) {
    const end = offset + STEP_DISPATCH_QUEUE_BATCH_SIZE;
    sends.push(queueMessages(world, queueName, messages.slice(offset, end)).then(() => onBatchSent?.(items.slice(offset, end))));
  }
  const sent = await Promise.allSettled(sends);
  const failed = sent.find((outcome) => outcome.status === "rejected");
  if (failed)
    throw failed.reason;
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/runtime/spec9/wait-timer.js
function waitTimerHopAtMs(params) {
  const { resumeAtMs, nowMs, afterHopAtMs } = params;
  const maxMs = getWaitContinuationMaxDelaySeconds() * 1e3;
  const remainingMs = resumeAtMs - nowMs;
  let hopAtMs = remainingMs <= maxMs ? resumeAtMs : resumeAtMs - (Math.ceil(remainingMs / maxMs) - 1) * maxMs;
  if (afterHopAtMs !== void 0) {
    hopAtMs = Math.max(hopAtMs, Math.min(resumeAtMs, afterHopAtMs + maxMs));
  }
  return hopAtMs;
}
function waitTimerMessage(params) {
  const { correlationId, resumeAtMs, seconds, nowMs, attempt = 0, afterHopAtMs } = params;
  const maxSeconds = getWaitContinuationMaxDelaySeconds();
  const hopAtMs = waitTimerHopAtMs({ resumeAtMs, nowMs, afterHopAtMs });
  const intermediate = hopAtMs < resumeAtMs;
  const delaySeconds = Math.min(maxSeconds, intermediate ? Math.max(1, Math.ceil((hopAtMs - nowMs) / 1e3)) : seconds);
  return {
    delaySeconds,
    hopAtMs,
    idempotencyKey: waitTimerIdempotencyKey({
      correlationId,
      resumeAtMs,
      hopAtMs,
      attempt
    }),
    waitContinuation: {
      correlationId,
      attempt,
      ...intermediate ? { resumeAtMs, hopAtMs } : {}
    }
  };
}
function waitTimerIdempotencyKey(params) {
  const { correlationId, resumeAtMs, hopAtMs, attempt = 0 } = params;
  return `wait:${correlationId}:${resumeAtMs}:${hopAtMs}${attempt > 0 ? `:a${attempt}` : ""}`;
}
function rearmsCoalescableTimer(params) {
  return params.mayHoldCoalescedTimer && !params.intermediate && params.attempt === 0;
}
function nearDueTimerIdempotencyKey(params) {
  const { correlationId, resumeAtMs, nowMs } = params;
  return `wait:${correlationId}:${resumeAtMs}:s${Math.floor(nowMs / 1e3)}`;
}
var SENT_NEAR_DUE_TIMER_KEYS_LIMIT = 1e4;
var sentNearDueTimerKeys = globalSingleton("@workflow/core//sentNearDueTimerKeys", 1, () => ({ keys: /* @__PURE__ */ new Set() }));
async function sendNearDueTimerOnce(key, send) {
  const { keys } = sentNearDueTimerKeys;
  if (keys.has(key))
    return false;
  keys.add(key);
  try {
    await send();
  } catch (error) {
    keys.delete(key);
    throw error;
  }
  while (keys.size > SENT_NEAR_DUE_TIMER_KEYS_LIMIT) {
    const oldest = keys.values().next().value;
    if (oldest === void 0)
      break;
    keys.delete(oldest);
  }
  return true;
}

export {
  MAX_STEP_MESSAGE_INPUT_BYTES,
  stepCreationOf,
  analyzeLogSteps,
  externalWorkOf,
  openWaits,
  dueWaits,
  nextTimerAt,
  stepsToReenqueue,
  passesResendGate,
  invocationResends,
  withRetryCreator,
  ownedWaitChains,
  schedulesWaitTimer,
  chainTimersBeforeCompletion,
  waitTimersToArm,
  waitCreatorMessageId,
  getInlineStepDeadlineMarginMs,
  mayStartInlineStep,
  OrchestratorSupersededError,
  requireLoadSnapshot,
  RESILIENT_START_SNAPSHOT,
  InBandWriter,
  getOrchestratorReadTimeoutMs,
  readWithDeadline,
  getOrchestratorPollIntervalMs,
  getOrchestratorFeedPollIntervalMs,
  getOrchestratorLingerMsFor,
  LiveLogFeed,
  RunAheadStopError,
  runAheadHazard,
  admitBelowSpeculation,
  runAheadContextFor,
  isRunAheadDisabledFor,
  disableRunAheadFor,
  mayRunBeforeItsStart,
  failStepForExhaustedRetries,
  failStepForExhaustedDeliveries,
  executeStep,
  stepMessageRetentionSeconds,
  retryOutlivesMessage,
  runStepSingleFlight,
  stepDispatchMessage,
  sendStepDispatchMessages,
  waitTimerMessage,
  rearmsCoalescableTimer,
  nearDueTimerIdempotencyKey,
  sendNearDueTimerOnce
};
