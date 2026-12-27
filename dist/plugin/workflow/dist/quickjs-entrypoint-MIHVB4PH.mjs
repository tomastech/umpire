import {createRequire as umpireBundleRequire} from "node:module"; var require=umpireBundleRequire(import.meta.url);
import {
  BASELINE_BUNDLE_FILENAME,
  MAX_SNAPSHOT_PLAINTEXT_BYTES,
  QuickJSLogView,
  SnapshotRejectedError,
  checkSnapshotMetadataBounds,
  dispatchPendingOps,
  isFirstInvocation,
  latchOversizedSnapshotRun,
  listRunLogFrom,
  noteSnapshotThresholdProgress,
  openSnapshot,
  oversizedSnapshotRuns,
  quickjsWasiVersion,
  runsBelowSnapshotThreshold,
  sealSnapshot,
  startQuickJSWorkflow,
  tick,
  warnOnce
} from "./chunk-MPBSP7EK.mjs";
import {
  LiveLogFeed,
  MAX_STEP_MESSAGE_INPUT_BYTES,
  OrchestratorSupersededError,
  RunAheadStopError,
  analyzeLogSteps,
  chainTimersBeforeCompletion,
  disableRunAheadFor,
  executeStep,
  externalWorkOf,
  getInlineStepDeadlineMarginMs,
  getOrchestratorFeedPollIntervalMs,
  getOrchestratorLingerMsFor,
  getOrchestratorPollIntervalMs,
  getOrchestratorReadTimeoutMs,
  mayRunBeforeItsStart,
  mayStartInlineStep,
  nearDueTimerIdempotencyKey,
  openWaits,
  ownedWaitChains,
  readWithDeadline,
  rearmsCoalescableTimer,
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
  creationBatchBytes
} from "./chunk-GMNVY52H.mjs";
import "./chunk-RV6MDDVO.mjs";
import {
  observeOutOfBandWriters
} from "./chunk-2VZP7QNU.mjs";
import {
  ReplayBudget,
  afterRunCompleted,
  afterRunFailed,
  getComputeInstanceId,
  getNearDueWaitWindowSeconds,
  getPortLazy,
  getSnapshotThresholdForHandler,
  isSnapshotThresholdConfigured,
  isUnencryptedSnapshottingAllowed,
  maybeWarnApproachingEventLimit,
  remapErrorStack,
  stripInlineSourceMap
} from "./chunk-TN4UKPR2.mjs";
import {
  DEFAULT_STEP_MAX_RETRIES,
  MAX_BATCH_EVENTS,
  MAX_IN_BAND_CREATION_BATCH_BYTES,
  REPLAY_RESOLVE_DATA,
  getMaxInlineSteps,
  getOpenWaitClockSkewMs,
  getWorkflowQueueName,
  getWorld,
  isOptimisticInlineStartExplicitlyDisabled,
  maxEventSlot,
  queueMessage,
  republishOwedForceClaimVictimWakes,
  safeWaitUntil
} from "./chunk-DGZJEK4O.mjs";
import "./chunk-XVHPKSQ7.mjs";
import {
  QuickJSEventsFetchedCount,
  QuickJSEventsFetchedPages,
  QuickJSEventsPreloaded,
  QuickJSInlineSteps,
  QuickJSOutcome,
  QuickJSPendingOpsCount,
  QuickJSSnapshotDeltaEvents,
  QuickJSSnapshotFallbackReason,
  QuickJSSnapshotPlaintextBytes,
  QuickJSSnapshotRestoreMs,
  QuickJSSnapshotRestored,
  QuickJSSnapshotSaveMs,
  QuickJSSnapshotStoredBytes,
  WorkflowRunId,
  WorkflowVm,
  classifyRunError,
  dehydrateRunError,
  deriveRunPayloadKeys,
  encrypt,
  getStepFunction,
  hydrateRunError,
  maybeEncrypt,
  runtimeLogger,
  serializeTraceCarrier,
  trace
} from "./chunk-FEWKVFKU.mjs";
import "./chunk-YZHGATMJ.mjs";
import "./chunk-NHJLXNSZ.mjs";
import {
  EntityConflictError,
  MaxEventsExceededError,
  ROOT_RUN_ID_ATTRIBUTE,
  RunExpiredError,
  SNAPSHOT_FORMAT_VERSION,
  SPEC_VERSION_SINGLE_ORCHESTRATOR,
  SPEC_VERSION_SUPPORTS_CBOR_QUEUE_TRANSPORT,
  WorkflowNotRegisteredError,
  WorkflowRuntimeError,
  eventIdToSlot,
  isSealedNoopEvent,
  parseWorkflowName,
  slotToEventId
} from "./chunk-QBANBNIP.mjs";
import "./chunk-PMAMGW7H.mjs";
import "./chunk-JKRH2QYU.mjs";
import "./chunk-BEEX3Q4J.mjs";

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/runtime/spec9/quickjs-entrypoint.js
function stepMessageSpecOf(step, fields) {
  return {
    correlationId: step.correlationId,
    stepName: step.stepId,
    ...fields.resent ? { resent: true } : {},
    ...fields.stepInput !== void 0 ? { input: fields.stepInput } : {},
    ...fields.stepAttempt !== void 0 ? { stepAttempt: fields.stepAttempt } : {},
    ...fields.stepCreatedEventId ? { stepCreatedEventId: fields.stepCreatedEventId } : {},
    ...fields.stepCreatedAt ? { stepCreatedAt: fields.stepCreatedAt } : {}
  };
}
async function queueStepMessages(params) {
  const { world, workflowRun, steps, namespace, wfdiag } = params;
  if (steps.length === 0)
    return;
  const traceCarrier = await params.nextTraceCarrier();
  await sendStepDispatchMessages(world, getWorkflowQueueName(workflowRun.workflowName, namespace), steps, ({ step, stepAttempt, stepCreatedAt, resent }) => stepDispatchMessage({
    run: workflowRun,
    step: stepMessageSpecOf(step, { stepAttempt, stepCreatedAt, resent }),
    traceCarrier
  }), (batch) => {
    for (const { step } of batch) {
      params.onSent?.(step.correlationId);
      wfdiag("step_queued", {
        stepId: step.stepId,
        correlationId: step.correlationId,
        purpose: "dispatch",
        delaySeconds: 0
      });
    }
  });
}
async function queueStepMessage(params) {
  const { world, workflowRun, step, delaySeconds, namespace, nextTraceCarrier, stepInput, wfdiag } = params;
  const traceCarrier = await nextTraceCarrier();
  await sendStepDispatchMessages(world, getWorkflowQueueName(workflowRun.workflowName, namespace), [step], () => stepDispatchMessage({
    run: workflowRun,
    step: stepMessageSpecOf(step, {
      stepInput,
      stepAttempt: params.stepAttempt,
      stepCreatedEventId: params.stepCreatedEventId,
      stepCreatedAt: params.stepCreatedAt
    }),
    traceCarrier,
    delaySeconds
  }));
  params.onSent?.(step.correlationId);
  wfdiag("step_queued", {
    stepId: step.stepId,
    correlationId: step.correlationId,
    purpose: "dispatch",
    delaySeconds: delaySeconds ?? 0
  });
}
async function runWorkflowWithQuickJS(params) {
  const { workflowCode, workflowName, workflowRun, preloadedEvents, preloadedEventsComplete, preloadedCursor, runInput, parentSpan, maxEventsLimit, deliveryAttempt, armsNearDueWaits = true, ownerMessageId, requestId, namespace, waitContinuation, turbo } = params;
  const stepResends = params.stepResends ?? ((events2) => new Set(stepsToReenqueue({
    events: events2,
    deliveryCount: deliveryAttempt,
    nowMs: Date.now()
  }).resend));
  const nextWaitContinuationAttempt = (correlationId) => waitContinuation?.correlationId === correlationId ? waitContinuation.attempt + 1 : 0;
  let armsWaitTimer = () => true;
  let waitChainEvent = () => void 0;
  const completedWaits = params.completedWaits ?? /* @__PURE__ */ new Set();
  const scheduledWaitContinuations = /* @__PURE__ */ new Set();
  const queueWaitTimer = async (correlationId, seconds, resumeAtMs, options = {}) => {
    const nowMs = Date.now();
    const attempt = nextWaitContinuationAttempt(correlationId);
    const timer = waitTimerMessage({
      correlationId,
      resumeAtMs,
      seconds,
      nowMs,
      attempt
    });
    const send = async (idempotencyKey) => queueMessage(world, getWorkflowQueueName(workflowRun.workflowName, namespace), {
      runId,
      traceCarrier: await nextTraceCarrier(),
      requestedAt: /* @__PURE__ */ new Date(),
      waitContinuation: timer.waitContinuation
    }, {
      specVersion: workflowRun.specVersion,
      delaySeconds: timer.delaySeconds,
      idempotencyKey
    });
    if (options.nearDue || rearmsCoalescableTimer({
      mayHoldCoalescedTimer: armsNearDueWaits,
      intermediate: timer.waitContinuation.resumeAtMs !== void 0,
      attempt
    })) {
      const key = nearDueTimerIdempotencyKey({
        correlationId,
        resumeAtMs,
        nowMs
      });
      await sendNearDueTimerOnce(key, () => send(key));
    } else {
      await send(timer.idempotencyKey);
    }
    params.onWaitTimerSent?.(correlationId);
  };
  const armWaitTimers = async (candidates) => {
    const owned = candidates.filter((wait) => !completedWaits.has(wait.correlationId) && armsWaitTimer(wait.correlationId)).map((wait) => ({ ...wait, event: waitChainEvent(wait.correlationId) }));
    for (const wait of waitTimersToArm(owned, ownerMessageId ?? "", waitContinuation?.correlationId)) {
      if (scheduledWaitContinuations.has(wait.correlationId))
        continue;
      scheduledWaitContinuations.add(wait.correlationId);
      await queueWaitTimer(wait.correlationId, wait.seconds, wait.resumeAtMs);
      wfdiag("wait_continuation_scheduled", {
        correlationId: wait.correlationId,
        delaySeconds: wait.seconds
      });
    }
  };
  const armCompletedChains = async (log) => {
    const now2 = Date.now();
    await armWaitTimers(openWaits(log).filter((wait) => {
      const creator = waitCreatorMessageId(wait.event);
      return creator !== void 0 && creator !== ownerMessageId;
    }).map((wait) => ({
      correlationId: wait.correlationId,
      resumeAtMs: wait.resumeAtMs,
      seconds: Math.max(1, Math.ceil((wait.resumeAtMs - now2) / 1e3))
    })));
  };
  const armChainsBeforeCompletion = async (log, completing) => {
    if (completing.length === 0)
      return;
    const now2 = Date.now();
    for (const wait of chainTimersBeforeCompletion({
      openWaits: openWaits(log),
      completing
    })) {
      if (scheduledWaitContinuations.has(wait.correlationId))
        continue;
      scheduledWaitContinuations.add(wait.correlationId);
      const seconds = Math.max(1, Math.ceil((wait.resumeAtMs - now2) / 1e3));
      try {
        await queueWaitTimer(wait.correlationId, seconds, wait.resumeAtMs);
      } catch (err) {
        scheduledWaitContinuations.delete(wait.correlationId);
        throw err;
      }
      wfdiag("wait_continuation_scheduled", {
        correlationId: wait.correlationId,
        delaySeconds: seconds,
        beforeCompletion: true
      });
    }
  };
  const nextTraceCarrier = params.nextTraceCarrier ?? (() => serializeTraceCarrier());
  const world = await getWorld();
  const runId = workflowRun.runId;
  const invocationStart = tick();
  const workflowCodeForVM = stripInlineSourceMap(workflowCode);
  const invocationId = `inv_${Math.random().toString(36).slice(2, 10)}`;
  const wfdiag = (checkpoint, fields) => {
    try {
      runtimeLogger.debug("QUICKJS_VM_DIAG", {
        checkpoint,
        runId,
        invocationId,
        tElapsedMs: Math.round(tick() - invocationStart),
        ...fields
      });
    } catch {
    }
  };
  parentSpan?.setAttributes({
    ...WorkflowVm("quickjs")
  });
  wfdiag("enter", {
    workflowName,
    deliveryAttempt,
    hasPreloadedEvents: Array.isArray(preloadedEvents) && preloadedEvents.length > 0,
    preloadedEventCount: preloadedEvents?.length ?? 0,
    hasRunInput: !!runInput
  });
  const workflowId = workflowName;
  const rawKey = await world.getEncryptionKeyForRun?.(workflowRun);
  const encryptionKey = rawKey ? await deriveRunPayloadKeys(rawKey) : void 0;
  const snapshotsStorage = world.experimental_snapshots;
  let snapshotThreshold = snapshotsStorage ? getSnapshotThresholdForHandler(workflowRun, (message) => warnOnce(`snapshot-threshold:${message}`, () => runtimeLogger.warn("QuickJS runtime: invalid snapshot threshold, snapshotting disabled", { workflowRunId: runId, message }))) : 0;
  const snapshotPolicyThreshold = snapshotThreshold;
  if (snapshotThreshold > 0 && !encryptionKey && !isUnencryptedSnapshottingAllowed()) {
    if (isSnapshotThresholdConfigured(workflowRun)) {
      warnOnce("snapshot-unencrypted", () => runtimeLogger.warn("QuickJS runtime: VM snapshotting is configured but this run has no encryption key; snapshots are disabled. Set WORKFLOW_SNAPSHOT_ALLOW_UNENCRYPTED=1 to store them unencrypted.", { workflowRunId: runId }));
    }
    snapshotThreshold = 0;
  }
  let existingSnapshot = null;
  let snapshotFallbackReason;
  let snapshotStored = false;
  const snapshotLoadStart = tick();
  const preloadBelowThreshold = preloadedEventsComplete === true && Array.isArray(preloadedEvents) && preloadedEvents.length < snapshotThreshold;
  if (snapshotsStorage && snapshotThreshold > 0 && !turbo && !isFirstInvocation(preloadedEvents) && !preloadBelowThreshold && !runsBelowSnapshotThreshold.has(runId)) {
    try {
      const loaded = await snapshotsStorage.load(runId);
      if (loaded) {
        const version = loaded.metadata.formatVersion;
        const outOfBounds = checkSnapshotMetadataBounds(loaded.metadata);
        if (version !== SNAPSHOT_FORMAT_VERSION || loaded.metadata.rngDraws === void 0 || loaded.metadata.serdeRootPtr === void 0 || loaded.metadata.engineVersion !== quickjsWasiVersion) {
          snapshotFallbackReason = "format_mismatch";
          runtimeLogger.warn("QuickJS runtime: snapshot format/engine mismatch, falling back to full replay", {
            workflowRunId: runId,
            snapshotVersion: version,
            expectedVersion: SNAPSHOT_FORMAT_VERSION,
            snapshotEngine: loaded.metadata.engineVersion,
            expectedEngine: quickjsWasiVersion
          });
        } else if (outOfBounds) {
          snapshotFallbackReason = "out_of_bounds";
          runtimeLogger.warn("QuickJS runtime: snapshot metadata out of bounds, falling back to full replay", { workflowRunId: runId, message: outOfBounds });
        } else {
          existingSnapshot = {
            data: await openSnapshot({
              runId,
              stored: loaded.data,
              metadata: loaded.metadata,
              encryptionKey
            }),
            metadata: loaded.metadata
          };
        }
        snapshotStored = true;
      }
    } catch (err) {
      snapshotFallbackReason = err instanceof SnapshotRejectedError ? err.reason : "load_failed";
      runtimeLogger.warn("QuickJS runtime: snapshot load failed, falling back to full replay", {
        workflowRunId: runId,
        reason: snapshotFallbackReason,
        message: err?.message
      });
    }
  }
  const snapshotRestoreMs = Math.round(tick() - snapshotLoadStart);
  wfdiag("snapshot_load", {
    threshold: snapshotThreshold,
    restored: !!existingSnapshot,
    eventsCursor: existingSnapshot?.metadata.eventsCursor ?? null
  });
  let events;
  let eventsFetchedPages = 0;
  const snapshotCursor = existingSnapshot?.metadata.eventsCursor ?? null;
  let loadedCovered = true;
  let loadedCursor = null;
  const usePreloaded = !existingSnapshot && // Turbo: the log holds only the run's creation, and nothing was loaded.
  (turbo !== void 0 || preloadedEventsComplete === true && Array.isArray(preloadedEvents) && preloadedEvents.length > 0 || isFirstInvocation(preloadedEvents));
  if (usePreloaded) {
    events = preloadedEvents ?? [];
    loadedCursor = preloadedCursor ?? null;
  } else {
    const read = await listRunLogFrom(world, runId, snapshotCursor, SPEC_VERSION_SINGLE_ORCHESTRATOR);
    eventsFetchedPages += read.pages;
    events = read.events;
    loadedCursor = read.cursor;
    loadedCovered = read.covered;
  }
  await republishOwedForceClaimVictimWakes(world, runId, events);
  const loadedPosition = !loadedCovered ? void 0 : usePreloaded ? events.length : (existingSnapshot?.metadata.eventCount ?? 0) + events.length;
  const logView = new QuickJSLogView(events, loadedCursor, loadedPosition);
  let screenWrittenEvents = () => {
  };
  void turbo?.runStarted.then((result2) => {
    logView.absorb(result2, { deliverEvent: deliversOwnEvent("run_started") });
  }, () => {
  });
  let turboOptimistic = turbo?.optimistic === true;
  waitChainEvent = (correlationId) => events.find((event) => event.eventType === "wait_created" && event.correlationId === correlationId);
  armsWaitTimer = (correlationId) => ownerMessageId === void 0 || params.recovery === true || schedulesWaitTimer({
    wait: waitChainEvent(correlationId),
    correlationId,
    timerFor: waitContinuation?.correlationId,
    ownedChains: ownedWaitChains({
      events,
      messageId: ownerMessageId,
      completedWaits,
      timerFor: waitContinuation?.correlationId,
      redelivery: deliveryAttempt !== 1
    })
  });
  const inlineCreationEvent = (step, input) => ({
    eventType: "step_started",
    specVersion: SPEC_VERSION_SINGLE_ORCHESTRATOR,
    correlationId: step.correlationId,
    eventData: {
      stepName: step.stepId,
      workflowName: workflowRun.workflowName,
      input,
      inline: true,
      attempt: 1
    }
  });
  const writeEvent = (data, eventParams) => params.writer ? params.writer.create(data, eventParams) : world.events.create(runId, data, eventParams);
  const deliversOwnEvent = (eventType) => eventType === "wait_completed" || params.writer !== void 0 && (eventType === "run_started" || eventType.startsWith("step_") || eventType.startsWith("hook_"));
  const createEvent = async (data, eventParams) => {
    const result2 = await writeEvent(data, {
      // Returned replay events only feed the log; read them the way replay
      // reads the log.
      resolveData: REPLAY_RESOLVE_DATA,
      ...eventParams,
      ...logView.snapshotParams()
    });
    if (typeof eventParams?.sinceCursor === "string" && result2.events !== void 0) {
      screenWrittenEvents(result2.events, "inline delta");
      logView.absorb({ event: result2.event });
      const advanced = logView.absorbDelta(eventParams.sinceCursor, {
        events: result2.events,
        cursor: result2.cursor ?? null,
        hasMore: result2.hasMore ?? false
      });
      wfdiag("inline_delta_absorbed", {
        eventType: data.eventType,
        events: result2.events.length,
        hasMore: result2.hasMore ?? false,
        cursorAdvanced: advanced
      });
      return result2;
    }
    screenWrittenEvents(result2.events, "skipped-slot report");
    const absorbed = logView.absorb(result2, {
      deliverEvent: deliversOwnEvent(data.eventType)
    });
    if (absorbed.truncated) {
      runtimeLogger.debug("QuickJS runtime: dropped a truncated skipped-slot report", {
        workflowRunId: runId,
        eventType: data.eventType,
        eventId: result2.event?.eventId,
        offered: result2.events?.length ?? 0
      });
    }
    return result2;
  };
  const terminalCreateEvent = (data, eventParams) => writeEvent(data, eventParams);
  const writeCreationBatch = params.writer?.supportsBatch ? async (events2) => {
    const written = await params.writer.createBatch(events2.map((event) => ({ event })), {
      ...requestId ? { requestId } : {},
      ...logView.snapshotParams()
    });
    screenWrittenEvents(written.events, "skipped-slot report");
    const report = logView.absorb({
      events: written.events,
      hasMore: written.hasMore
    });
    if (report.truncated) {
      runtimeLogger.debug("QuickJS runtime: dropped a truncated skipped-slot report", {
        workflowRunId: runId,
        eventType: "creation_batch",
        offered: written.events?.length ?? 0
      });
    }
    for (const item of written.results) {
      if (item.error !== void 0)
        continue;
      logView.absorb({ event: item.event }, { deliverEvent: deliversOwnEvent(item.event.eventType) });
    }
    return written;
  } : void 0;
  let restoredEventCount = existingSnapshot?.metadata.eventCount ?? 0;
  const workflowEventCount = events.filter((event) => !isSealedNoopEvent(event)).length;
  if (maxEventsLimit !== void 0 && restoredEventCount + workflowEventCount >= maxEventsLimit) {
    throw new MaxEventsExceededError(restoredEventCount + workflowEventCount, maxEventsLimit);
  }
  maybeWarnApproachingEventLimit({
    runId,
    workflowName,
    eventCount: restoredEventCount + workflowEventCount,
    limit: maxEventsLimit,
    isQuickJS: true
  });
  parentSpan?.setAttributes({
    ...QuickJSEventsPreloaded(usePreloaded),
    ...QuickJSEventsFetchedCount(events.length),
    ...QuickJSEventsFetchedPages(eventsFetchedPages)
  });
  wfdiag("events_fetched", {
    eventCount: events.length,
    eventsFetchedPages,
    usePreloaded,
    eventTypes: events.reduce((acc, e) => {
      acc[e.eventType] = (acc[e.eventType] ?? 0) + 1;
      return acc;
    }, {})
  });
  const now = Date.now();
  const completedWaitIds = new Set(events.filter((e) => e.eventType === "wait_completed").map((e) => e.correlationId));
  const isElapsedWait = (event) => {
    if (event.eventType !== "wait_created" || !event.correlationId || completedWaitIds.has(event.correlationId)) {
      return false;
    }
    const resumeAt = event.eventData?.resumeAt;
    return !!resumeAt && (now >= new Date(resumeAt).getTime() || params.wakeUpWaits?.has(event.correlationId) === true);
  };
  await armChainsBeforeCompletion(events, events.filter(isElapsedWait).map((event) => event.correlationId));
  for (const event of events) {
    if (!isElapsedWait(event) || event.eventType !== "wait_created")
      continue;
    const correlationId = event.correlationId;
    try {
      const result2 = await createEvent({
        eventType: "wait_completed",
        specVersion: SPEC_VERSION_SINGLE_ORCHESTRATOR,
        correlationId,
        eventData: { resumeAt: new Date(event.eventData.resumeAt) }
      });
      completedWaits.add(correlationId);
      if (!logView.tracking && result2.event) {
        events.push(result2.event);
      }
    } catch (err) {
      if (EntityConflictError.is(err))
        continue;
      throw err;
    }
  }
  events.push(...logView.takeContiguous());
  if (completedWaits.size > 0)
    await armCompletedChains(events);
  const isVercel = process.env.VERCEL_URL !== void 0;
  const port = isVercel ? void 0 : await getPortLazy();
  runtimeLogger.debug("QuickJS runtime: invoking VM", {
    workflowRunId: runId,
    workflowId,
    eventCount: events.length
  });
  let session;
  try {
    session = await startQuickJSWorkflow({
      // Pass the STRIPPED bundle to the VM so the inline source map
      // doesn't end up in the QuickJS heap. The original (unstripped)
      // `workflowCode` is still kept in this host-side scope and is used
      // by `remapErrorStack` on workflow failures below.
      workflowCode: workflowCodeForVM,
      workflowId,
      workflowRun,
      events,
      existingSnapshot,
      worldCapabilities: world.capabilities,
      encryptionKey,
      port,
      runInput
    });
  } catch (err) {
    if (!existingSnapshot)
      throw err;
    runtimeLogger.warn("QuickJS runtime: snapshot restore failed, falling back to full replay", { workflowRunId: runId, message: err?.message });
    wfdiag("snapshot_restore_failed", { message: err?.message });
    snapshotFallbackReason = "restore_failed";
    existingSnapshot = null;
    restoredEventCount = 0;
    const read = await listRunLogFrom(world, runId, null, SPEC_VERSION_SINGLE_ORCHESTRATOR);
    eventsFetchedPages += read.pages;
    events = read.events;
    logView.markFed(events);
    if (read.covered)
      logView.setPosition(read.cursor, events.length);
    else
      logView.advanceCursor(read.cursor);
    session = await startQuickJSWorkflow({
      workflowCode: workflowCodeForVM,
      workflowId,
      workflowRun,
      events,
      worldCapabilities: world.capabilities,
      encryptionKey,
      port,
      runInput
    });
  }
  let result = session.result;
  if (existingSnapshot) {
    runtimeLogger.info("QuickJS runtime: restored VM snapshot", {
      workflowRunId: runId,
      deltaEvents: events.length,
      restoreMs: snapshotRestoreMs
    });
  }
  if (snapshotThreshold > 0) {
    parentSpan?.setAttributes({
      ...QuickJSSnapshotRestored(!!existingSnapshot),
      ...existingSnapshot ? {
        ...QuickJSSnapshotDeltaEvents(events.length),
        ...QuickJSSnapshotRestoreMs(snapshotRestoreMs)
      } : {},
      ...snapshotFallbackReason ? QuickJSSnapshotFallbackReason(snapshotFallbackReason) : {}
    });
  }
  runtimeLogger.debug("QuickJS runtime: VM returned", {
    workflowRunId: runId,
    completed: !!result.completed,
    suspended: !!result.suspended,
    failed: !!result.failed,
    pendingOpsCount: result.suspended?.pendingOperations?.length
  });
  wfdiag("vm_returned", {
    outcome: result.completed ? "completed" : result.suspended ? "suspended" : result.failed ? "failed" : "unknown",
    pendingOpsCount: result.suspended?.pendingOperations?.length ?? 0,
    pendingOpSummary: result.suspended?.pendingOperations?.map((p) => ({
      type: p.type,
      correlationId: p.correlationId,
      hasCreatedEvent: p.hasCreatedEvent,
      ...p.type === "step" ? { stepId: p.stepId } : {}
    })),
    failureMessage: result.failed?.message,
    failureName: result.failed?.name
  });
  const seenEventIds = /* @__PURE__ */ new Set();
  const seenNoopIds = /* @__PURE__ */ new Set();
  const noteSeenEvent = (event) => {
    if (!event.eventId)
      return;
    seenEventIds.add(event.eventId);
    if (isSealedNoopEvent(event))
      seenNoopIds.add(event.eventId);
  };
  for (const e of events) {
    noteSeenEvent(e);
  }
  let eventsProcessedSinceSnapshot = events.length;
  const executedStepIds = /* @__PURE__ */ new Set();
  const writtenOpIds = /* @__PURE__ */ new Set();
  const inlineCreatedStepIds = /* @__PURE__ */ new Set();
  const queuedStepIds = /* @__PURE__ */ new Set();
  const recordedAbortIds = /* @__PURE__ */ new Set();
  const completedWaitIds2 = /* @__PURE__ */ new Set();
  const maxInlineSteps = getMaxInlineSteps();
  const inlineMarginMs = getInlineStepDeadlineMarginMs();
  const mayInlineNow = () => mayStartInlineStep({
    nowMs: Date.now(),
    deadlineMs: params.inlineDeadlineMs,
    marginMs: inlineMarginMs
  });
  let deadlineReached = false;
  const budget = new ReplayBudget();
  const workflowStartedAt = workflowRun.startedAt ? +workflowRun.startedAt : Date.now();
  const rootRunId = workflowRun.attributes?.[ROOT_RUN_ID_ATTRIBUTE] ?? runId;
  let inlineStepsExecuted = 0;
  let runGone = false;
  let pendingRequeueSignal = false;
  let capturedSnapshot;
  let throttledReplaySeconds;
  const fedOutcomeStepIds = /* @__PURE__ */ new Set();
  const noteFedOutcomes = (fed) => {
    for (const e of fed) {
      if ((e.eventType === "step_completed" || e.eventType === "step_failed") && e.correlationId) {
        fedOutcomeStepIds.add(e.correlationId);
      }
    }
  };
  const fetchUnseenEvents = async () => {
    const unseen = [];
    let cursor = logView.logCursor;
    let listed = 0;
    let listedWithoutCursor = false;
    let hasMore = true;
    while (hasMore) {
      const pageCursor = cursor ?? void 0;
      const response = await readWithDeadline((signal) => world.events.list({
        runId,
        pagination: {
          sortOrder: "asc",
          cursor: pageCursor,
          limit: 1e3
        },
        resolveData: REPLAY_RESOLVE_DATA,
        specVersion: SPEC_VERSION_SINGLE_ORCHESTRATOR,
        ...signal ? { signal } : {}
      }), {
        timeoutMs: getOrchestratorReadTimeoutMs(),
        label: "Event log read",
        runId
      });
      for (const e of response.data) {
        logView.screen(e);
        screenWrittenEvents([e], "listing");
        if (e.eventId && seenEventIds.has(e.eventId))
          continue;
        noteSeenEvent(e);
        unseen.push(e);
      }
      if (response.cursor) {
        cursor = response.cursor;
        listed += response.data.length;
      } else if (response.data.length > 0) {
        listedWithoutCursor = true;
      }
      hasMore = response.data.length > 0 && response.cursor != null;
    }
    logView.advanceCursor(cursor, listedWithoutCursor ? void 0 : listed);
    logView.markFed(unseen);
    noteFedOutcomes(unseen);
    return unseen;
  };
  const takeQueuedEvents = () => {
    const queued = logView.takeContiguous();
    for (const e of queued) {
      noteSeenEvent(e);
    }
    noteFedOutcomes(queued);
    return queued;
  };
  const inFlightInline = /* @__PURE__ */ new Map();
  const settledInline = [];
  let inlineFeed;
  let stopInlineFeedActivity;
  let fedEventCount = 0;
  const ensureInlineFeed = () => {
    if (inlineFeed || !logView.tracking)
      return;
    inlineFeed = new LiveLogFeed(world, runId, {
      // From what this invocation already knows, its own writes included: a
      // feed started late would otherwise wait on positions it never hears
      // of again, and drop everything after them until a poll fills in.
      afterSlot: Math.max(maxEventSlot(events) ?? 0, logView.highestKnownSlot ?? 0),
      cursor: logView.logCursor,
      pollIntervalMs: getOrchestratorPollIntervalMs(),
      feedPollIntervalMs: getOrchestratorFeedPollIntervalMs(),
      onEvents: (fed) => {
        fedEventCount += fed.length;
        screenWrittenEvents(fed, "live feed");
        logView.absorb({ events: fed });
        notifyProgress();
      },
      // Ends a linger waiting on a push that will not come.
      onFeedDown: () => notifyProgress()
    });
    inlineFeed.start();
    const feed = inlineFeed;
    stopInlineFeedActivity = writer?.addCommitListener(() => feed.noteActivity());
  };
  let progressDirty = false;
  let progressWaiter;
  const notifyProgress = () => {
    progressDirty = true;
    const waiter = progressWaiter;
    progressWaiter = void 0;
    waiter?.();
  };
  const writer = params.writer;
  const runAheadDepth = writer ? Math.max(0, params.runAheadDepth ?? 0) : 0;
  const speculationsBySlot = /* @__PURE__ */ new Map();
  const placedBySlot = /* @__PURE__ */ new Map();
  let runAheadFailure;
  let runAheadDisplaced;
  const runAheadContexts = /* @__PURE__ */ new Set();
  const committedStarts = /* @__PURE__ */ new Set();
  const retriedInBackground = /* @__PURE__ */ new Set();
  const ownEventIds = /* @__PURE__ */ new Set();
  let boundaryInert = false;
  let clockReadOnSpeculation = false;
  const vmHoldsUnconfirmedSpeculation = () => {
    const fed = logView.fedThroughSlot;
    if (fed === void 0)
      return false;
    for (const slot of placedBySlot.keys()) {
      if (slot <= fed)
        return true;
    }
    return false;
  };
  let runEndSeen = false;
  let runStartedLanded = turbo === void 0;
  void turbo?.runReadyBarrier.then(() => {
    runStartedLanded = true;
  }, () => {
  });
  const noteRunEnd = (seen) => {
    if (seen?.some((event) => event.eventType === "run_cancelled" || event.eventType === "run_completed" || event.eventType === "run_failed")) {
      runEndSeen = true;
    }
  };
  noteRunEnd(events);
  const runAheadStats = {
    boundaries: 0,
    drained: 0,
    clockDrained: 0,
    depthCap: 0,
    failureStops: 0,
    hazardStops: 0,
    displaced: 0
  };
  const recordRunAheadSpan = () => {
    if (runAheadDepth <= 0)
      return;
    parentSpan?.setAttributes({
      "workflow.run_ahead.depth": runAheadDepth,
      "workflow.run_ahead.boundaries": runAheadStats.boundaries,
      "workflow.run_ahead.drained_boundaries": runAheadStats.drained,
      "workflow.run_ahead.clock_drained_boundaries": runAheadStats.clockDrained,
      "workflow.run_ahead.depth_cap_steps": runAheadStats.depthCap,
      "workflow.run_ahead.failure_stops": runAheadStats.failureStops,
      "workflow.run_ahead.hazard_stops": runAheadStats.hazardStops,
      // Displaced speculative writes: repaired in place on the node engine,
      // a restart in place here.
      "workflow.run_ahead.repairs": runAheadStats.displaced
    });
  };
  const previousOnAccepted = writer?.onAccepted;
  if (writer && runAheadDepth > 0) {
    writer.onAccepted = (event) => {
      ownEventIds.add(event.eventId);
      previousOnAccepted?.(event);
    };
  }
  const selfWrittenStepIds = () => {
    const ids = /* @__PURE__ */ new Set();
    for (const id of executedStepIds) {
      if (!retriedInBackground.has(id))
        ids.add(id);
    }
    for (const context of runAheadContexts) {
      for (const id of context.selfStepIds) {
        if (!retriedInBackground.has(id))
          ids.add(id);
      }
    }
    return ids;
  };
  const isOwnOrKnownEvent = (event) => {
    if (ownEventIds.has(event.eventId))
      return true;
    const slot = eventIdToSlot(event.eventId);
    const placed = slot === null ? void 0 : placedBySlot.get(slot);
    if (placed) {
      return placed.eventType === event.eventType && placed.correlationId === event.correlationId;
    }
    return seenEventIds.has(event.eventId);
  };
  const mayStillWriteAfterHazard = (events2) => events2.every((event) => (event.eventType === "step_completed" || event.eventType === "step_failed" || event.eventType === "step_retrying") && event.correlationId !== void 0 && committedStarts.has(event.correlationId));
  const stopRunAhead = (reason, fields) => {
    runAheadStats.hazardStops++;
    recordRunAheadSpan();
    const stop = new RunAheadStopError(reason);
    writer?.stopDecisions(stop, mayStillWriteAfterHazard);
    runAheadFailure ??= stop;
    wfdiag("run_ahead_stop", { reason, ...fields });
    notifyProgress();
  };
  const hazardEventIds = /* @__PURE__ */ new Set();
  const checkRunAheadHazard = (event, source) => {
    if (placedBySlot.size === 0)
      return;
    if (hazardEventIds.has(event.eventId))
      return;
    const slot = eventIdToSlot(event.eventId);
    if (slot === null || slot > Math.max(...placedBySlot.keys()))
      return;
    const sensitiveHookIds = /* @__PURE__ */ new Set();
    for (const context of runAheadContexts) {
      for (const id of context.sensitiveHookIds)
        sensitiveHookIds.add(id);
    }
    const selfStepIds = selfWrittenStepIds();
    const reason = runAheadHazard(event, { sensitiveHookIds, selfStepIds }, (below) => isOwnOrKnownEvent(below) || below.eventType.startsWith("step_") && below.correlationId !== void 0 && selfStepIds.has(below.correlationId));
    if (!reason)
      return;
    hazardEventIds.add(event.eventId);
    runtimeLogger.error("Run-ahead stopped: an event that could change the workflow landed below a speculative write", {
      workflowRunId: runId,
      possibleLogCorruption: true,
      reason,
      source,
      eventType: event.eventType,
      eventId: event.eventId,
      correlationId: event.correlationId,
      speculativeSlots: [...placedBySlot.keys()]
    });
    stopRunAhead(reason, { source, eventType: event.eventType });
  };
  const markDisplaced = (why) => {
    if (runAheadDisplaced !== void 0)
      return;
    runAheadDisplaced = why;
    runAheadStats.displaced++;
    recordRunAheadSpan();
    wfdiag("run_ahead_displaced", { why });
    notifyProgress();
  };
  logView.onDisplaced = (event, placed) => {
    checkRunAheadHazard(event, "displacing event");
    markDisplaced(`the speculative ${placed.eventType} placed at ${placed.eventId} was displaced by a ${event.eventType}`);
  };
  const screenWritten = (events2, source) => {
    noteRunEnd(events2);
    for (const event of events2 ?? [])
      checkRunAheadHazard(event, source);
  };
  screenWrittenEvents = screenWritten;
  const unconfirmedOutcomes = () => {
    const steps = /* @__PURE__ */ new Set();
    for (const { event } of speculationsBySlot.values()) {
      if ((event.eventType === "step_completed" || event.eventType === "step_failed") && event.correlationId) {
        steps.add(event.correlationId);
      }
    }
    return steps;
  };
  const withinRunAheadDepth = (stepIds = []) => {
    if (runAheadDepth <= 0 || runEndSeen || runAheadDisplaced !== void 0 || runAheadFailure !== void 0 || writer === void 0 || writer.isStopped) {
      return false;
    }
    const steps = unconfirmedOutcomes();
    for (const id of stepIds)
      steps.add(id);
    return steps.size <= runAheadDepth;
  };
  const settleRunAhead = async () => {
    while (speculationsBySlot.size > 0) {
      await Promise.allSettled([...speculationsBySlot.values()].map((s) => s.settled));
    }
  };
  const throwIfRunAheadStopped = async () => {
    const displaced = runAheadDisplaced;
    if (runAheadFailure === void 0 && displaced === void 0)
      return;
    await settleRunAhead();
    if (runAheadFailure !== void 0)
      throw runAheadFailure;
    throw new RunAheadStopError(displaced ?? "a speculative write was displaced");
  };
  const noteRunAheadContext = (context) => {
    runAheadContexts.add(context);
  };
  const trackSpeculation = (events2, commit) => {
    const placed = events2.flatMap((event) => {
      const slot = eventIdToSlot(event.eventId);
      return slot === null ? [] : [{ slot, event }];
    });
    const slots = placed.map(({ slot }) => slot);
    const settled = commit.then(() => {
      for (const slot of slots)
        speculationsBySlot.delete(slot);
      if (speculationsBySlot.size === 0)
        runAheadContexts.clear();
      notifyProgress();
    }, (error) => {
      for (const slot of slots)
        speculationsBySlot.delete(slot);
      if (runAheadFailure === void 0) {
        runAheadStats.failureStops++;
        recordRunAheadSpan();
      }
      runAheadFailure ??= error;
      notifyProgress();
    });
    for (const { slot, event } of placed) {
      speculationsBySlot.set(slot, { event, settled });
    }
  };
  const confirmPlaced = (committed, placed) => {
    const slot = eventIdToSlot(placed.eventId);
    logView.absorb({ event: committed }, { deliverEvent: true });
    if (slot !== null && eventIdToSlot(committed.eventId) === slot) {
      placedBySlot.delete(slot);
    } else {
      markDisplaced(`the speculative ${placed.eventType} placed at ${placed.eventId} committed at ${committed.eventId}`);
    }
  };
  const writeOutcomeAhead = (data, eventParams, context) => {
    if (!writer)
      return void 0;
    const occurredAt = /* @__PURE__ */ new Date();
    const slot = writer.predictNextSlot();
    const placed = {
      ...data,
      runId,
      eventId: slotToEventId(slot),
      createdAt: occurredAt
    };
    if (!logView.queueSpeculative([placed]))
      return void 0;
    placedBySlot.set(slot, placed);
    noteRunAheadContext(context);
    const commit = writer.createAhead(data, {
      ...eventParams,
      ...logView.snapshotParams(),
      resolveData: REPLAY_RESOLVE_DATA,
      occurredAt
    }, (result2) => {
      screenWritten(result2.events, "skipped-slot report");
      logView.absorb({ events: result2.events, hasMore: result2.hasMore });
      const committed = result2.event;
      if (!committed || +new Date(committed.createdAt) !== +occurredAt) {
        disableRunAheadFor(world);
        throw new RunAheadStopError("the World does not record an in-band write at its occurredAt");
      }
      if (eventIdToSlot(committed.eventId) !== slot && result2.hasMore) {
        stopRunAhead("a speculative write was displaced by events the World did not report", { eventType: data.eventType });
      }
      confirmPlaced(committed, placed);
    });
    trackSpeculation([placed], commit);
    return { event: placed };
  };
  const writeCreationAhead = (creations, context) => {
    if (!writer || !withinRunAheadDepth())
      return void 0;
    const events2 = creations.map(({ step, input }) => inlineCreationEvent(step, input));
    const occurredAt = /* @__PURE__ */ new Date();
    const first = writer.predictNextSlot();
    const placed = events2.map((data, index) => ({
      ...data,
      runId,
      eventId: slotToEventId(first + index),
      createdAt: occurredAt
    }));
    if (!logView.queueSpeculative(placed))
      return void 0;
    placed.forEach((event, index) => {
      placedBySlot.set(first + index, event);
    });
    noteRunAheadContext(context);
    const postSentAtMs = Date.now();
    const commit = writer.createBatchAhead(events2.map((event) => ({
      event,
      occurredAt,
      computeInstanceId: getComputeInstanceId()
    })), {
      ...logView.snapshotParams(),
      ...requestId ? { requestId } : {}
    }, (result2) => {
      screenWritten(result2.events, "skipped-slot report");
      logView.absorb({ events: result2.events, hasMore: result2.hasMore });
      let refusal;
      result2.results.forEach((item, index) => {
        if (item.error !== void 0) {
          refusal ??= new RunAheadStopError(`a speculative ${events2[index]?.eventType} was refused (${item.status}: ${item.message})`);
          return;
        }
        if (+new Date(item.event.createdAt) !== +occurredAt) {
          disableRunAheadFor(world);
          refusal ??= new RunAheadStopError("the World does not record an in-band write at its occurredAt");
        }
        if (item.event.correlationId) {
          committedStarts.add(item.event.correlationId);
        }
        if (eventIdToSlot(item.event.eventId) !== first + index && result2.hasMore) {
          stopRunAhead("a speculative write was displaced by events the World did not report", { eventType: "step_started" });
        }
        const placedEvent = placed[index];
        if (placedEvent)
          confirmPlaced(item.event, placedEvent);
      });
      if (refusal)
        throw refusal;
    });
    trackSpeculation(placed, commit);
    const starts = /* @__PURE__ */ new Map();
    for (const { step } of creations) {
      starts.set(step.correlationId, {
        startedAt: occurredAt,
        postSentAtMs,
        completedAtMs: postSentAtMs
      });
    }
    return starts;
  };
  const classifyBoundary = (pendingOperations, selfStepIds) => {
    const hooks = session.openHooks();
    const observedHookIds = new Set(hooks.filter((hook) => hook.observed).map((hook) => hook.correlationId));
    const waitWindowEndMs = params.inlineDeadlineMs === void 0 ? Number.POSITIVE_INFINITY : params.inlineDeadlineMs + getOpenWaitClockSkewMs();
    const items = [];
    let waitDue = false;
    for (const op of pendingOperations) {
      if (op.type === "step") {
        items.push({
          type: "step",
          correlationId: op.correlationId,
          stepName: op.stepId,
          args: []
        });
      } else if (op.type === "wait") {
        if (completedWaitIds2.has(op.correlationId))
          continue;
        const resumeAtMs = new Date(op.resumeAt).getTime();
        if (resumeAtMs <= waitWindowEndMs || params.wakeUpWaits?.has(op.correlationId) === true) {
          waitDue = true;
        }
      }
    }
    for (const hook of hooks) {
      items.push({
        type: "hook",
        correlationId: hook.correlationId,
        token: hook.token,
        ...hook.isSystem ? { isSystem: true } : {},
        ...hook.disposed ? { disposed: true } : {}
      });
    }
    const observation = observeOutOfBandWriters({
      items,
      observedHookIds,
      selfExecutedStepIds: selfStepIds,
      waitDue
    });
    wfdiag("run_ahead_boundary", {
      inert: observation.inert,
      observedHooks: observation.observedHookCount,
      abortSignalHooks: observation.abortSignalHookCount,
      externalSteps: observation.externalStepCount,
      waitDue: observation.waitDue
    });
    if (!observation.inert)
      return void 0;
    return runAheadContextFor({
      observation,
      hookItems: hooks,
      observedHookIds,
      selfStepIds
    });
  };
  const fullLog = () => {
    const byId = /* @__PURE__ */ new Map();
    for (const e of params.preloadedEventsComplete ? params.preloadedEvents ?? [] : []) {
      byId.set(e.eventId, e);
    }
    for (const e of events)
      byId.set(e.eventId, e);
    return [...byId.values()].sort((a, b) => a.eventId < b.eventId ? -1 : a.eventId > b.eventId ? 1 : 0);
  };
  const logStepStates = () => new Map(analyzeLogSteps(fullLog()).map((s) => [s.correlationId, s]));
  let loggedSteps;
  const stepInputFromLog = async (state) => {
    const created = events.find((e) => e.eventId === state.createdEventId) ?? params.preloadedEvents?.find((e) => e.eventId === state.createdEventId);
    if ((created?.eventType === "step_created" || created?.eventType === "step_started") && created.eventData?.input !== void 0) {
      return created.eventData.input;
    }
    const read = await world.events.get(runId, state.createdEventId, {
      resolveData: "all",
      specVersion: SPEC_VERSION_SINGLE_ORCHESTRATOR
    });
    const input = read.eventType === "step_created" || read.eventType === "step_started" && stepCreationOf(read) !== void 0 ? read.eventData?.input : void 0;
    if (input === void 0) {
      throw new WorkflowRuntimeError(`Event "${state.createdEventId}" is not a step's creation`);
    }
    return input;
  };
  const createInlineStep = async (step, input) => {
    const postSentAtMs = Date.now();
    const written = await createEvent(inlineCreationEvent(step, input), {
      computeInstanceId: getComputeInstanceId(),
      ...requestId ? { requestId } : {}
    });
    return {
      startedAt: written.event ? new Date(written.event.createdAt) : new Date(postSentAtMs),
      postSentAtMs,
      completedAtMs: Date.now()
    };
  };
  const launchInline = (step, options = {}) => {
    const { resume, optimistic = false, ahead, runAhead } = options;
    executedStepIds.add(step.correlationId);
    inlineStepsExecuted++;
    if (inFlightInline.size === 0)
      budget.pause();
    ensureInlineFeed();
    const run = runStepSingleFlight(runId, step.correlationId, async () => {
      let input;
      let startAfter;
      if (resume) {
        input = await stepInputFromLog(resume);
      } else if (ahead) {
        inlineCreatedStepIds.add(step.correlationId);
        input = ahead.input;
      } else {
        input = await encrypt(step.input, encryptionKey);
        inlineCreatedStepIds.add(step.correlationId);
        startAfter = createInlineStep(step, input).then((start) => {
          committedStarts.add(step.correlationId);
          return start;
        });
        startAfter.catch(() => {
        });
      }
      return executeStep({
        world,
        createEvent: async (data, eventParams) => {
          if (data.eventType === "step_retrying") {
            retriedInBackground.add(step.correlationId);
          }
          if (runAhead && (data.eventType === "step_completed" || data.eventType === "step_failed")) {
            if (boundaryInert && !withinRunAheadDepth([step.correlationId])) {
              runAheadStats.depthCap++;
              recordRunAheadSpan();
              while (boundaryInert && !withinRunAheadDepth([step.correlationId]) && runAheadDisplaced === void 0 && runAheadFailure === void 0 && !writer?.isStopped && speculationsBySlot.size > 0) {
                await Promise.race([...speculationsBySlot.values()].map((s) => s.settled));
              }
            }
            if (boundaryInert && withinRunAheadDepth([step.correlationId])) {
              const written2 = writeOutcomeAhead(data, eventParams, runAhead);
              if (written2)
                return written2;
            }
          }
          const written = await writeEvent(withRetryCreator(data, ownerMessageId), {
            ...eventParams,
            ...logView.snapshotParams()
          });
          screenWritten(written.events, "skipped-slot report");
          logView.absorb(written, {
            deliverEvent: deliversOwnEvent(data.eventType)
          });
          if (data.eventType === "step_started") {
            committedStarts.add(step.correlationId);
          }
          return written;
        },
        workflowRunId: runId,
        workflowDeploymentId: workflowRun.deploymentId,
        workflowName: workflowRun.workflowName,
        workflowStartedAt,
        requestId,
        rootRunId,
        stepId: step.correlationId,
        stepName: step.stepId,
        encryptionKey,
        runSpecVersion: workflowRun.specVersion,
        attempt: resume ? resume.starts + 1 : 1,
        ...resume?.firstStartedAt ? { firstStartedAt: resume.firstStartedAt } : {},
        ...resume?.lastStartedAt ? { lastStartedAt: resume.lastStartedAt } : {},
        input,
        ...ahead ? { started: ahead.started } : {},
        forceOptimisticStart: optimistic && !resume,
        ...turbo ? { runReadyBarrier: turbo.runReadyBarrier } : {},
        ...startAfter ? { startAfter } : {},
        beforeBody: () => params.writer?.assertActive(),
        // A retry moves the step to a message of its own, sent once the
        // retry is written, with a step message's retention: a retry that
        // would land after it expires fails the step, as it does for a
        // background step.
        retryOutlivesMessage: (retryAtMs) => retryOutlivesMessage({
          messageCreatedAt: /* @__PURE__ */ new Date(),
          retentionSeconds: stepMessageRetentionSeconds(getStepFunction(step.stepId)?.maxRetries ?? DEFAULT_STEP_MAX_RETRIES),
          retryAtMs
        })
      });
    }, "debug").then((value) => {
      settledInline.push({ step, outcome: { status: "fulfilled", value } });
    }, (reason) => {
      settledInline.push({ step, outcome: { status: "rejected", reason } });
    }).finally(() => {
      inFlightInline.delete(step.correlationId);
      if (inFlightInline.size === 0)
        budget.resume();
      notifyProgress();
    });
    inFlightInline.set(step.correlationId, run);
  };
  const drainInline = async () => {
    while (inFlightInline.size > 0) {
      await Promise.allSettled([...inFlightInline.values()]);
    }
    await settleRunAhead();
    stopInlineFeedActivity?.();
    stopInlineFeedActivity = void 0;
    inlineFeed?.stop();
    inlineFeed = void 0;
  };
  const processSettledInline = async () => {
    const settled = settledInline.splice(0);
    let failure;
    for (const { step, outcome } of settled) {
      if (outcome.status === "rejected") {
        if (failure === void 0 || OrchestratorSupersededError.is(outcome.reason)) {
          failure = { reason: outcome.reason };
        }
        continue;
      }
      const result2 = outcome.value;
      if (result2.type === "throttled") {
        throttledReplaySeconds = Math.max(throttledReplaySeconds ?? 0, result2.timeoutSeconds);
      } else if (result2.type === "retry") {
        queuedStepIds.add(step.correlationId);
        await queueStepMessage({
          world,
          workflowRun,
          step,
          delaySeconds: result2.timeoutSeconds,
          namespace,
          nextTraceCarrier,
          onSent: params.onStepMessageSent,
          stepAttempt: 2,
          wfdiag
        });
      } else if (result2.type === "gone") {
        runGone = true;
      } else {
        if (!fedOutcomeStepIds.has(step.correlationId)) {
          pendingRequeueSignal = true;
        }
      }
    }
    if (settled.length > 0) {
      wfdiag("inline_steps_settled", {
        count: settled.length,
        outcomes: settled.map(({ outcome }) => outcome.status === "fulfilled" ? outcome.value.type : "rejected")
      });
    }
    if (failure !== void 0) {
      await drainInline();
      throw failure.reason;
    }
  };
  const waitForInlineProgress = async (pendingOperations) => {
    if (progressDirty) {
      progressDirty = false;
      return;
    }
    let dueMs;
    for (const op of pendingOperations) {
      if (op.type !== "wait")
        continue;
      const wait = op;
      if (completedWaitIds2.has(wait.correlationId))
        continue;
      const at = new Date(wait.resumeAt).getTime();
      if (dueMs === void 0 || at < dueMs)
        dueMs = at;
    }
    let handle;
    await new Promise((resolve) => {
      progressWaiter = resolve;
      if (dueMs !== void 0) {
        handle = setTimeout(resolve, Math.max(0, dueMs - Date.now()));
      }
    });
    if (handle)
      clearTimeout(handle);
    progressWaiter = void 0;
    progressDirty = false;
  };
  const externalWorkOfPass = (pendingOperations) => {
    if (pendingOperations.some((op) => op.type === "step" && (queuedStepIds.has(op.correlationId) || op.hasCreatedEvent && !executedStepIds.has(op.correlationId)))) {
      return "step";
    }
    const observedHookIds = new Set(session.openHooks?.().filter((hook) => hook.observed).map((hook) => hook.correlationId) ?? []);
    const logged = externalWorkOf(fullLog(), observedHookIds);
    if (logged !== void 0)
      return logged;
    if (pendingOperations.some((op) => op.type === "hook"))
      return "hook";
    return void 0;
  };
  const lingerForExternalWork = async (external, pendingOperations) => {
    const lingerMs = getOrchestratorLingerMsFor(external);
    if (lingerMs <= 0 || params.inlineDeadlineMs === void 0 || !world.events.subscribe || !logView.tracking) {
      return false;
    }
    const untilMs = Math.min(Date.now() + lingerMs, params.inlineDeadlineMs - inlineMarginMs);
    if (untilMs <= Date.now())
      return false;
    ensureInlineFeed();
    if (!inlineFeed?.isLive) {
      wfdiag("linger", { outcome: "feed-down", lingeredMs: 0 });
      return false;
    }
    const fedBefore = fedEventCount;
    const startedAtMs = Date.now();
    budget.pause();
    try {
      while (Date.now() < untilMs) {
        let handle;
        await Promise.race([
          waitForInlineProgress(pendingOperations),
          new Promise((resolve) => {
            handle = setTimeout(resolve, untilMs - Date.now());
          })
        ]);
        clearTimeout(handle);
        progressWaiter = void 0;
        const waitDue = pendingOperations.some((op) => op.type === "wait" && !completedWaitIds2.has(op.correlationId) && new Date(op.resumeAt).getTime() <= Date.now());
        if (fedEventCount > fedBefore || waitDue) {
          wfdiag("linger", {
            outcome: "resumed",
            lingeredMs: Date.now() - startedAtMs
          });
          return true;
        }
        if (!inlineFeed?.isLive) {
          wfdiag("linger", {
            outcome: "feed-down",
            lingeredMs: Date.now() - startedAtMs
          });
          return false;
        }
      }
    } finally {
      budget.resume();
    }
    wfdiag("linger", {
      outcome: "idle",
      lingeredMs: Date.now() - startedAtMs
    });
    return false;
  };
  try {
    let iteration = 0;
    while (result.suspended && !runGone && !budget.isExhausted()) {
      iteration++;
      if (maxEventsLimit !== void 0 && restoredEventCount + seenEventIds.size - seenNoopIds.size >= maxEventsLimit) {
        throw new MaxEventsExceededError(restoredEventCount + seenEventIds.size - seenNoopIds.size, maxEventsLimit);
      }
      if (params.inlineDeadlineMs !== void 0 && Date.now() >= params.inlineDeadlineMs) {
        deadlineReached = true;
        wfdiag("inline_iteration", {
          iteration,
          phase: "deadline",
          inFlight: inFlightInline.size
        });
        break;
      }
      await processSettledInline();
      await throwIfRunAheadStopped();
      if (throttledReplaySeconds !== void 0 || runGone)
        break;
      const pendingOperations = result.suspended.pendingOperations;
      if (turboOptimistic && pendingOperations.some((op) => op.type !== "step" && op.type !== "attribute")) {
        turboOptimistic = false;
      }
      const freshSteps = pendingOperations.filter((op) => op.type === "step" && !op.hasCreatedEvent && !executedStepIds.has(op.correlationId) && !queuedStepIds.has(op.correlationId));
      const healthySteps = freshSteps.filter((step) => !step.serializationError);
      loggedSteps ??= logStepStates();
      const resumedInline = pendingOperations.flatMap((op) => {
        if (op.type !== "step" || !op.hasCreatedEvent)
          return [];
        if (executedStepIds.has(op.correlationId))
          return [];
        if (queuedStepIds.has(op.correlationId))
          return [];
        const state = loggedSteps?.get(op.correlationId);
        if (!state?.runnableInline)
          return [];
        return [{ step: op, state }];
      });
      const inlineCandidates = maxInlineSteps <= 0 || !mayInlineNow() ? [] : healthySteps.slice(0, Math.max(0, maxInlineSteps - resumedInline.length));
      const inlineClaimCids = new Set(inlineCandidates.map((step) => step.correlationId));
      let boundaryRunAhead;
      if (runAheadDepth > 0) {
        if (clockReadOnSpeculation && !vmHoldsUnconfirmedSpeculation()) {
          clockReadOnSpeculation = false;
        }
        const clockGated = clockReadOnSpeculation;
        if (clockGated)
          runAheadStats.clockDrained++;
        boundaryRunAhead = runEndSeen || clockGated ? void 0 : classifyBoundary(pendingOperations, /* @__PURE__ */ new Set([
          ...selfWrittenStepIds(),
          ...inlineCandidates.map((step) => step.correlationId),
          ...resumedInline.map(({ step }) => step.correlationId)
        ]));
        boundaryInert = boundaryRunAhead !== void 0;
        if (boundaryInert)
          runAheadStats.boundaries++;
        if (!boundaryInert && speculationsBySlot.size > 0) {
          runAheadStats.drained++;
          recordRunAheadSpan();
          await settleRunAhead();
          await throwIfRunAheadStopped();
          continue;
        }
        recordRunAheadSpan();
      }
      const opsToDispatch = pendingOperations.map((op) => op.type === "hook" && op.abortRequested && recordedAbortIds.has(op.correlationId) ? { ...op, abortRequested: false } : op);
      for (const op of pendingOperations) {
        if (op.type === "hook" && op.abortRequested) {
          recordedAbortIds.add(op.correlationId);
        }
      }
      const overflowSteps = healthySteps.slice(inlineCandidates.length);
      const overflowCids = new Set(overflowSteps.map((step) => step.correlationId));
      const sendOverflowStep = (step, createdEventId, createdAt, input) => {
        queuedStepIds.add(step.correlationId);
        return queueStepMessage({
          world,
          workflowRun,
          step,
          namespace,
          nextTraceCarrier,
          onSent: params.onStepMessageSent,
          ...createdEventId ? { stepCreatedEventId: createdEventId } : {},
          ...createdAt ? { stepCreatedAt: createdAt } : {},
          ...input && input.byteLength <= MAX_STEP_MESSAGE_INPUT_BYTES && (workflowRun.specVersion ?? 0) >= SPEC_VERSION_SUPPORTS_CBOR_QUEUE_TRANSPORT ? { stepInput: input } : {},
          wfdiag
        });
      };
      const creationBatches = writeCreationBatch ? {
        write: writeCreationBatch,
        onStepsCreated: async (created) => {
          await Promise.all(created.flatMap(({ step, eventId, createdAt, input }) => overflowCids.has(step.correlationId) && !queuedStepIds.has(step.correlationId) ? [sendOverflowStep(step, eventId, createdAt, input)] : []));
        }
      } : void 0;
      if (opsToDispatch.some((op) => op.type === "wait" && !op.hasCreatedEvent && !writtenOpIds.has(op.correlationId))) {
        const now2 = Date.now();
        await armWaitTimers(opsToDispatch.flatMap((op) => {
          if (op.type !== "wait")
            return [];
          if (completedWaitIds2.has(op.correlationId))
            return [];
          const resumeAtMs = new Date(op.resumeAt).getTime();
          if (resumeAtMs <= now2)
            return [];
          return [
            {
              correlationId: op.correlationId,
              resumeAtMs,
              seconds: Math.max(1, Math.ceil((resumeAtMs - now2) / 1e3))
            }
          ];
        }));
      }
      const dispatched = await dispatchPendingOps({
        eventSpecVersion: SPEC_VERSION_SINGLE_ORCHESTRATOR,
        stampCreations: true,
        world,
        runId,
        workflowRun,
        encryptionKey,
        namespace,
        nextTraceCarrier,
        createEvent,
        ...logView.tracking && typeof logView.logCursor === "string" ? { deltaCursor: logView.logCursor } : {},
        pendingOperations: opsToDispatch,
        // Every step whose `step_created` this invocation already wrote,
        // whether or not the VM has been fed it yet: a World that keeps no
        // step rows would append a second one.
        skipStepCreation: /* @__PURE__ */ new Set([
          ...inlineClaimCids,
          ...inlineCreatedStepIds,
          ...queuedStepIds,
          ...executedStepIds
        ]),
        writtenOpIds,
        creatorMessageId: ownerMessageId,
        finalizeUnserializableSteps: true,
        ...creationBatches ? { creationBatches } : {},
        wfdiag
      });
      if (dispatched.createdAttributeEvent || dispatched.createdGetConflictHook || dispatched.createdHookConflict) {
        pendingRequeueSignal = true;
      }
      if (dispatched.failedSerializationStepCids.size > 0) {
        pendingRequeueSignal = true;
        for (const cid of dispatched.failedSerializationStepCids) {
          executedStepIds.add(cid);
        }
      }
      await Promise.all(overflowSteps.flatMap((step) => dispatched.reportedStepCids.has(step.correlationId) ? [] : [
        sendOverflowStep(step, dispatched.createdStepEventIds.get(step.correlationId), dispatched.createdStepCreatedAts.get(step.correlationId), dispatched.createdStepInputs.get(step.correlationId))
      ]));
      const waitCompletePromises = [];
      const elapsedWaits = pendingOperations.filter((op) => op.type === "wait" && !completedWaitIds2.has(op.correlationId) && (new Date(op.resumeAt).getTime() - Date.now() <= 0 || params.wakeUpWaits?.has(op.correlationId) === true));
      await armChainsBeforeCompletion(fullLog(), elapsedWaits.map((wait) => wait.correlationId));
      for (const wait of elapsedWaits) {
        completedWaitIds2.add(wait.correlationId);
        waitCompletePromises.push((async () => {
          try {
            await createEvent({
              eventType: "wait_completed",
              specVersion: SPEC_VERSION_SINGLE_ORCHESTRATOR,
              correlationId: wait.correlationId,
              eventData: { resumeAt: new Date(wait.resumeAt) }
            });
            completedWaits.add(wait.correlationId);
          } catch (err) {
            if (EntityConflictError.is(err))
              return;
            throw err;
          }
        })());
      }
      if (waitCompletePromises.length > 0) {
        await Promise.all(waitCompletePromises);
        await armCompletedChains(fullLog());
      }
      {
        const queued = takeQueuedEvents();
        const newEvents = queued.length > 0 ? queued : logView.behind ? await fetchUnseenEvents() : [];
        if (newEvents.length > 0) {
          pendingRequeueSignal = false;
          eventsProcessedSinceSnapshot += newEvents.length;
          const clockReadsBefore = runAheadDepth > 0 ? session.clockReads() : 0;
          result = await session.continueWithEvents(newEvents);
          if (runAheadDepth > 0 && session.clockReads() > clockReadsBefore && vmHoldsUnconfirmedSpeculation()) {
            clockReadOnSpeculation = true;
          }
          wfdiag("inline_iteration", {
            iteration,
            phase: "feed",
            fedEvents: newEvents.length,
            fedFrom: queued.length > 0 ? "write-response" : "list",
            outcome: result.completed ? "completed" : result.failed ? "failed" : "suspended"
          });
          continue;
        }
      }
      const stepOps = pendingOperations.filter((op) => op.type === "step");
      const reenqueue = stepResends(events);
      const resend = [];
      let starts;
      for (const step of stepOps) {
        if (!step.hasCreatedEvent)
          continue;
        if (executedStepIds.has(step.correlationId))
          continue;
        if (queuedStepIds.has(step.correlationId))
          continue;
        if (!reenqueue.has(step.correlationId))
          continue;
        queuedStepIds.add(step.correlationId);
        params.onStepResent?.(step.correlationId);
        starts ??= new Map(analyzeLogSteps(events).map((logStep) => [
          logStep.correlationId,
          logStep.starts
        ]));
        const started = starts.get(step.correlationId) ?? 0;
        const created = events.find((event) => event.correlationId === step.correlationId && event.eventType === "step_created");
        resend.push({
          step,
          resent: true,
          ...started > 0 ? { stepAttempt: started + 1 } : {},
          ...created ? { stepCreatedAt: new Date(created.createdAt) } : {}
        });
      }
      await queueStepMessages({
        world,
        workflowRun,
        steps: resend,
        namespace,
        nextTraceCarrier,
        onSent: params.onStepMessageSent,
        wfdiag
      });
      if (inlineCandidates.length === 0 && resumedInline.length === 0 && inFlightInline.size === 0) {
        if (settledInline.length > 0)
          continue;
        if (speculationsBySlot.size > 0) {
          await settleRunAhead();
          continue;
        }
        if (await lingerForExternalWork(externalWorkOfPass(pendingOperations), pendingOperations)) {
          continue;
        }
        break;
      }
      const sweep = [];
      for (const op of pendingOperations) {
        if (op.type !== "wait")
          continue;
        const wait = op;
        if (completedWaitIds2.has(wait.correlationId))
          continue;
        const resumeAtMs = new Date(wait.resumeAt).getTime();
        const seconds = Math.max(1, Math.ceil((resumeAtMs - Date.now()) / 1e3));
        sweep.push({ correlationId: wait.correlationId, resumeAtMs, seconds });
      }
      await armWaitTimers(sweep);
      for (const { step, state } of resumedInline) {
        launchInline(step, { resume: state, runAhead: boundaryRunAhead });
      }
      let aheadStarts;
      let aheadInputs;
      if (boundaryRunAhead !== void 0 && runStartedLanded && resumedInline.length === 0 && inlineCandidates.length > 0 && inlineCandidates.length <= MAX_BATCH_EVENTS && params.writer?.supportsBatch === true && !isOptimisticInlineStartExplicitlyDisabled() && inlineCandidates.every((step) => mayRunBeforeItsStart(step.stepId)) && withinRunAheadDepth(inlineCandidates.slice(1).map((step) => step.correlationId))) {
        const creations = await Promise.all(inlineCandidates.map(async (step) => ({
          step,
          input: await encrypt(step.input, encryptionKey)
        })));
        const bytes = creations.reduce((sum, { step, input }) => sum + creationBatchBytes(inlineCreationEvent(step, input)), 0);
        if (bytes <= MAX_IN_BAND_CREATION_BATCH_BYTES) {
          aheadStarts = writeCreationAhead(creations, boundaryRunAhead);
          if (aheadStarts) {
            aheadInputs = new Map(creations.map(({ step, input }) => [step.correlationId, input]));
          }
        }
      }
      for (const step of inlineCandidates) {
        const started = aheadStarts?.get(step.correlationId);
        const input = aheadInputs?.get(step.correlationId);
        launchInline(step, {
          optimistic: turboOptimistic,
          runAhead: boundaryRunAhead,
          ...started && input !== void 0 ? { ahead: { started, input } } : {}
        });
      }
      wfdiag("inline_iteration", {
        iteration,
        phase: "steps",
        launched: inlineCandidates.length + resumedInline.length,
        inFlight: inFlightInline.size
      });
      await waitForInlineProgress(pendingOperations);
    }
    await drainInline();
    await processSettledInline();
    await throwIfRunAheadStopped();
    if (snapshotThreshold > 0 && result.suspended) {
      noteSnapshotThresholdProgress(runId, !existingSnapshot && restoredEventCount + seenEventIds.size < snapshotThreshold);
    }
    const positionCursor = logView.logCursor;
    const positionCount = logView.eventsThroughCursor;
    if (snapshotThreshold > 0 && result.suspended && !runGone && eventsProcessedSinceSnapshot >= snapshotThreshold && positionCursor !== null && positionCount !== void 0 && logView.bufferedCount === 0 && // A heap that consumed a speculative event only once its write
    // confirmed it there.
    logView.speculativeCount === 0 && // Once oversized, always oversized (linear memory never shrinks):
    // skip BEFORE the capture, which costs two full heap copies.
    !oversizedSnapshotRuns.has(runId)) {
      try {
        capturedSnapshot = {
          ...session.snapshot(),
          eventsCursor: positionCursor,
          eventsThroughCursor: positionCount
        };
        if (capturedSnapshot.data.byteLength > MAX_SNAPSHOT_PLAINTEXT_BYTES) {
          latchOversizedSnapshotRun(runId);
          runtimeLogger.warn("QuickJS runtime: snapshot exceeds the size ceiling, skipping persist for the rest of this run", {
            workflowRunId: runId,
            plaintextBytes: capturedSnapshot.data.byteLength,
            maxBytes: MAX_SNAPSHOT_PLAINTEXT_BYTES
          });
          capturedSnapshot = void 0;
        }
      } catch (err) {
        runtimeLogger.warn("QuickJS runtime: snapshot capture failed", {
          workflowRunId: runId,
          message: err?.message
        });
      }
    }
  } finally {
    await drainInline();
    session.dispose();
    if (writer && runAheadDepth > 0)
      writer.onAccepted = previousOnAccepted;
  }
  if (capturedSnapshot && snapshotsStorage) {
    const snapshot = capturedSnapshot;
    const metadata = {
      eventsCursor: snapshot.eventsCursor,
      createdAt: /* @__PURE__ */ new Date(),
      eventCount: snapshot.eventsThroughCursor,
      rngDraws: snapshot.rngDraws,
      lastUlid: snapshot.lastUlid,
      serdeRootPtr: snapshot.serdeRootPtr,
      clockMs: snapshot.clockMs,
      engineVersion: snapshot.engineVersion,
      formatVersion: SNAPSHOT_FORMAT_VERSION
    };
    snapshotStored = true;
    safeWaitUntil(trace("workflow.quickjs.snapshot.save", async (span) => {
      await new Promise((resolve) => setImmediate(resolve));
      const t0 = tick();
      const toStore = await sealSnapshot({
        runId,
        heap: snapshot.data,
        metadata,
        encryptionKey
      });
      await snapshotsStorage.save(runId, toStore, metadata);
      const status = await world.runs.get(runId, { resolveData: "none" }).then((run) => run.status).catch(() => void 0);
      const finished = status === "completed" || status === "failed" || status === "cancelled";
      if (finished)
        await snapshotsStorage.delete(runId);
      const saveMs = Math.round(tick() - t0);
      span?.setAttributes({
        ...WorkflowRunId(runId),
        ...QuickJSSnapshotSaveMs(saveMs),
        ...QuickJSSnapshotPlaintextBytes(snapshot.data.byteLength),
        ...QuickJSSnapshotStoredBytes(toStore.byteLength)
      });
      wfdiag("snapshot_saved", {
        plaintextBytes: snapshot.data.byteLength,
        storedBytes: toStore.byteLength,
        eventsCursor: snapshot.eventsCursor,
        eventsProcessedSinceSnapshot,
        rngDraws: snapshot.rngDraws,
        durationMs: saveMs,
        deletedForFinishedRun: finished
      });
    }), (err) => {
      runtimeLogger.warn("QuickJS runtime: snapshot save failed", {
        workflowRunId: runId,
        message: err?.message
      });
    });
  }
  parentSpan?.setAttributes({
    ...QuickJSInlineSteps(inlineStepsExecuted)
  });
  const scheduleSnapshotDelete = () => {
    if (!snapshotsStorage)
      return;
    const mayExist = snapshotStored || snapshotPolicyThreshold > 0 && restoredEventCount + seenEventIds.size >= snapshotPolicyThreshold;
    if (!mayExist)
      return;
    safeWaitUntil(Promise.resolve().then(() => snapshotsStorage.delete(runId)), (err) => {
      runtimeLogger.debug("QuickJS runtime: snapshot delete failed", {
        workflowRunId: runId,
        message: err?.message
      });
    });
  };
  if (result.completed) {
    runtimeLogger.info("QuickJS runtime: workflow completed", {
      workflowRunId: runId
    });
    parentSpan?.setAttributes({
      ...QuickJSOutcome("completed")
    });
    if (result.completed.drainOperations?.length) {
      try {
        await dispatchPendingOps({
          eventSpecVersion: SPEC_VERSION_SINGLE_ORCHESTRATOR,
          stampCreations: true,
          world,
          runId,
          workflowRun,
          encryptionKey,
          namespace,
          nextTraceCarrier,
          // Plain create: the run is ending, nothing replays its log, so a
          // page handed back here would be read by no one.
          createEvent: terminalCreateEvent,
          skipStepCreation: /* @__PURE__ */ new Set([
            ...inlineCreatedStepIds,
            ...queuedStepIds,
            ...executedStepIds
          ]),
          writtenOpIds,
          pendingOperations: result.completed.drainOperations,
          wfdiag
        });
      } catch (err) {
        runtimeLogger.warn("QuickJS runtime: terminal drain failed", {
          workflowRunId: runId,
          message: err?.message
        });
      }
    }
    try {
      await terminalCreateEvent({
        eventType: "run_completed",
        specVersion: SPEC_VERSION_SINGLE_ORCHESTRATOR,
        eventData: {
          output: await encrypt(result.completed.result, encryptionKey)
        }
      });
      wfdiag("exit_completed", { result: "run_completed_written" });
      scheduleSnapshotDelete();
    } catch (err) {
      if (EntityConflictError.is(err) || RunExpiredError.is(err)) {
        runtimeLogger.warn("Workflow already finished, skipping run_completed", { workflowRunId: runId });
        wfdiag("exit_completed", { result: "already_finished" });
        scheduleSnapshotDelete();
        return;
      }
      wfdiag("exit_completed_error", {
        errorName: err?.name,
        errorMessage: err?.message
      });
      throw err;
    }
    await afterRunCompleted(world, workflowRun, workflowName);
  } else if (result.suspended) {
    const { pendingOperations } = result.suspended;
    runtimeLogger.info("QuickJS runtime: workflow suspended", {
      workflowRunId: runId,
      inlineStepsExecuted,
      pendingSteps: pendingOperations.filter((p) => p.type === "step").length,
      pendingWaits: pendingOperations.filter((p) => p.type === "wait").length,
      pendingOps: pendingOperations.map((p) => ({
        type: p.type,
        correlationId: p.correlationId,
        hasCreatedEvent: p.hasCreatedEvent,
        ...p.type === "step" ? { stepId: p.stepId } : {}
      }))
    });
    parentSpan?.setAttributes({
      ...QuickJSOutcome("suspended"),
      ...QuickJSPendingOpsCount(pendingOperations.length)
    });
    if (runGone) {
      scheduleSnapshotDelete();
      wfdiag("exit_suspended", { action: "run_gone" });
      return;
    }
    if (throttledReplaySeconds !== void 0) {
      wfdiag("exit_suspended", {
        action: "throttled_step_deferred_replay",
        timeoutSeconds: throttledReplaySeconds
      });
      await queueMessage(world, getWorkflowQueueName(workflowRun.workflowName, namespace), {
        runId,
        traceCarrier: await nextTraceCarrier(),
        requestedAt: /* @__PURE__ */ new Date()
      }, {
        specVersion: workflowRun.specVersion,
        delaySeconds: throttledReplaySeconds
      });
      return;
    }
    const requeueImmediately = async () => {
      if (params.continueInNextDelivery) {
        await params.continueInNextDelivery();
        return;
      }
      await queueMessage(world, getWorkflowQueueName(workflowRun.workflowName, namespace), {
        runId,
        traceCarrier: await nextTraceCarrier(),
        requestedAt: /* @__PURE__ */ new Date()
      }, { specVersion: workflowRun.specVersion });
    };
    if (deadlineReached) {
      runtimeLogger.info("Invocation deadline reached, handing the run to the next delivery", { workflowRunId: runId, inlineStepsExecuted });
      wfdiag("exit_suspended", { action: "deadline_handoff" });
      await requeueImmediately();
      return;
    }
    if (budget.isExhausted()) {
      wfdiag("exit_suspended", { action: "budget_exhausted_requeue" });
      await requeueImmediately();
      return;
    }
    const exitSweep = [];
    let hasElapsedWait = false;
    for (const op of pendingOperations) {
      if (op.type !== "wait")
        continue;
      const wait = op;
      const resumeAtMs = new Date(wait.resumeAt).getTime();
      const resumeMs = resumeAtMs - Date.now();
      if (resumeMs <= 0) {
        hasElapsedWait = true;
      } else {
        exitSweep.push({
          correlationId: wait.correlationId,
          resumeAtMs,
          seconds: Math.max(1, Math.ceil(resumeMs / 1e3))
        });
      }
    }
    if (hasElapsedWait) {
      wfdiag("exit_suspended", { action: "wait_elapsed_requeue" });
      await requeueImmediately();
      return;
    }
    if (pendingRequeueSignal) {
      wfdiag("exit_suspended", { action: "unread_self_write_requeue" });
      await requeueImmediately();
      return;
    }
    const nearDueHorizonMs = armsNearDueWaits ? Date.now() + getNearDueWaitWindowSeconds() * 1e3 : Number.NEGATIVE_INFINITY;
    for (const wait of exitSweep) {
      if (wait.resumeAtMs > nearDueHorizonMs)
        continue;
      if (scheduledWaitContinuations.has(wait.correlationId))
        continue;
      scheduledWaitContinuations.add(wait.correlationId);
      await queueWaitTimer(wait.correlationId, wait.seconds, wait.resumeAtMs, {
        nearDue: true
      });
      wfdiag("wait_continuation_scheduled", {
        correlationId: wait.correlationId,
        delaySeconds: wait.seconds,
        nearDue: true
      });
    }
    if (exitSweep.some((wait) => !scheduledWaitContinuations.has(wait.correlationId) && armsWaitTimer(wait.correlationId))) {
      wfdiag("exit_suspended", {
        action: "schedule_wait_timeout",
        waits: exitSweep.length
      });
      await armWaitTimers(exitSweep);
      return;
    }
    wfdiag("exit_suspended", {
      action: "awaiting_external",
      pendingOpsCount: pendingOperations.length
    });
  } else if (result.failed) {
    let errorStack = result.failed.stack;
    if (errorStack) {
      const parsedName = parseWorkflowName(workflowName);
      const filename = parsedName?.moduleSpecifier || workflowName;
      errorStack = remapErrorStack(errorStack, filename, workflowCode);
      errorStack = remapErrorStack(errorStack, BASELINE_BUNDLE_FILENAME, workflowCode);
    }
    const reconstructed = result.failed.name === "WorkflowNotRegisteredError" ? new WorkflowNotRegisteredError(workflowName) : result.failed.name === "Error" ? new Error(result.failed.message) : Object.assign(new Error(result.failed.message), {
      name: result.failed.name
    });
    const errorCode = classifyRunError(reconstructed);
    runtimeLogger.error("QuickJS runtime: workflow failed", {
      workflowRunId: runId,
      errorName: result.failed.name,
      errorMessage: result.failed.message,
      errorStack,
      errorCode
    });
    parentSpan?.setAttributes({
      ...QuickJSOutcome("failed")
    });
    if (result.failed.drainOperations?.length) {
      try {
        await dispatchPendingOps({
          eventSpecVersion: SPEC_VERSION_SINGLE_ORCHESTRATOR,
          stampCreations: true,
          world,
          runId,
          workflowRun,
          encryptionKey,
          namespace,
          nextTraceCarrier,
          createEvent: terminalCreateEvent,
          skipStepCreation: /* @__PURE__ */ new Set([
            ...inlineCreatedStepIds,
            ...queuedStepIds,
            ...executedStepIds
          ]),
          writtenOpIds,
          pendingOperations: result.failed.drainOperations,
          wfdiag
        });
      } catch (err) {
        runtimeLogger.warn("QuickJS runtime: terminal drain failed", {
          workflowRunId: runId,
          message: err?.message
        });
      }
    }
    let dehydratedError;
    if (result.failed.valueBytes) {
      try {
        const hydrated = await hydrateRunError(
          result.failed.valueBytes,
          runId,
          void 0
          // VM bytes are unencrypted
        );
        if (hydrated && typeof hydrated === "object" && "stack" in hydrated && typeof hydrated.stack === "string") {
          const parsedName = parseWorkflowName(workflowName);
          const filename = parsedName?.moduleSpecifier || workflowName;
          hydrated.stack = remapErrorStack(remapErrorStack(hydrated.stack, filename, workflowCode), BASELINE_BUNDLE_FILENAME, workflowCode);
        }
        const seen = /* @__PURE__ */ new WeakSet();
        let node = hydrated?.cause;
        while (node && typeof node === "object" && !seen.has(node)) {
          seen.add(node);
          const nodeStack = node.stack;
          if (typeof nodeStack === "string") {
            const parsedName = parseWorkflowName(workflowName);
            const filename = parsedName?.moduleSpecifier || workflowName;
            node.stack = remapErrorStack(remapErrorStack(nodeStack, filename, workflowCode), BASELINE_BUNDLE_FILENAME, workflowCode);
          }
          node = node.cause;
        }
        dehydratedError = await dehydrateRunError(hydrated, runId, encryptionKey);
      } catch (rehydrateErr) {
        runtimeLogger.warn("QuickJS runtime: failed to remap workflow error stack, passing VM bytes through", {
          workflowRunId: runId,
          message: rehydrateErr?.message
        });
        dehydratedError = await maybeEncrypt(result.failed.valueBytes, encryptionKey);
      }
    } else {
      if (errorStack) {
        reconstructed.stack = errorStack;
      }
      try {
        dehydratedError = await dehydrateRunError(reconstructed, runId, encryptionKey);
      } catch (serErr) {
        runtimeLogger.warn("QuickJS runtime: failed to dehydrate run error, falling back to bare Error", { workflowRunId: runId, message: serErr?.message });
        dehydratedError = await dehydrateRunError(Object.assign(new Error(result.failed.message), {
          name: result.failed.name
        }), runId, encryptionKey);
      }
    }
    try {
      await terminalCreateEvent({
        eventType: "run_failed",
        specVersion: SPEC_VERSION_SINGLE_ORCHESTRATOR,
        eventData: {
          error: dehydratedError,
          errorCode
        }
      });
      scheduleSnapshotDelete();
    } catch (err) {
      if (EntityConflictError.is(err) || RunExpiredError.is(err)) {
        runtimeLogger.warn("Workflow already finished, skipping run_failed", {
          workflowRunId: runId
        });
        wfdiag("exit_failed", { result: "already_finished" });
        scheduleSnapshotDelete();
        return;
      }
      wfdiag("exit_failed_error", {
        errorName: err?.name,
        errorMessage: err?.message
      });
      throw err;
    }
    await afterRunFailed(world, workflowRun, workflowName, dehydratedError, encryptionKey, errorCode);
    wfdiag("exit_failed", { result: "run_failed_written" });
  }
}
export {
  runWorkflowWithQuickJS
};
