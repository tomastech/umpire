import {createRequire as umpireBundleRequire} from "node:module"; var require=umpireBundleRequire(import.meta.url);
import {
  ReplayRecoveryReporter
} from "./chunk-7EFJR7ZM.mjs";
import {
  computeResumeTtrAttributes,
  computeStepLatencyEventData,
  getComputeInstanceId,
  getErrorName,
  getErrorStack,
  getPortLazy,
  isClientDisconnectError,
  isUnserializableStepInputPlaceholder,
  normalizeUnknownError,
  promoteAbortErrorToFatal,
  runSingleFlight,
  setErrorStack,
  settleReleasedStepStreams
} from "./chunk-TN4UKPR2.mjs";
import {
  DEFAULT_STEP_MAX_RETRIES,
  MAX_INLINE_STEPS,
  getMaxInlineSteps,
  isOptimisticInlineStartExplicitlyDisabled,
  memoizeEncryptionKey,
  safeWaitUntil,
  withReplayDelta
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
  StepSkipReason,
  StepSkipped,
  StepStartStrategy,
  StepStatus,
  StepStsoMs,
  StepTtfsMs,
  WorkflowName,
  WorkflowRunId,
  WorkflowStateRecoveryError,
  cancelAbortReaders,
  contextStorage,
  dehydrateStepError,
  dehydrateStepReturnValue,
  formatSerializationError,
  getStepFunction,
  hydrateStepArguments,
  hydrateStepError,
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
  EntityConflictError,
  FatalError,
  RetryableError,
  RunExpiredError,
  SPEC_VERSION_SUPPORTS_COMPRESSION,
  SPEC_VERSION_SUPPORTS_HOOK_FORCE_CLAIM,
  SerializationError,
  ThrottleError,
  TooEarlyError,
  WorkflowRuntimeError,
  createWorkflowBaseUrl,
  envNumber,
  pluralize,
  stepDisplayName
} from "./chunk-QBANBNIP.mjs";

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/runtime/spec8/constants.js
var SPEC8_EVENT_SPEC_VERSION = SPEC_VERSION_SUPPORTS_HOOK_FORCE_CLAIM;
var MAX_BATCH_FANOUT_EVENTS = 16;
function isOptimisticInlineStartEnabled() {
  const raw = process.env.WORKFLOW_OPTIMISTIC_INLINE_START;
  if (raw === void 0 || raw === "")
    return false;
  return raw === "1" || raw.toLowerCase() === "true";
}
var INLINE_OWNERSHIP_LEASE_SECONDS = 860;
var MAX_INLINE_OWNERSHIP_LEASE_SECONDS = 900;
function getInlineOwnershipLeaseSeconds() {
  return envNumber("WORKFLOW_INLINE_OWNERSHIP_LEASE_SECONDS", INLINE_OWNERSHIP_LEASE_SECONDS, { integer: true, min: 1, max: MAX_INLINE_OWNERSHIP_LEASE_SECONDS });
}
var PRECONDITION_MAX_INPROCESS_RESTARTS = 3;
function getPreconditionMaxInProcessRestarts() {
  return envNumber("WORKFLOW_PRECONDITION_MAX_INPROCESS_RESTARTS", PRECONDITION_MAX_INPROCESS_RESTARTS, { integer: true });
}
var PRECONDITION_MAX_REINVOCATIONS = 5;
function getPreconditionMaxReinvocations() {
  return envNumber("WORKFLOW_PRECONDITION_MAX_REINVOCATIONS", PRECONDITION_MAX_REINVOCATIONS, { integer: true });
}
var PRECONDITION_REINVOKE_DELAY_SECONDS = 2;
function getPreconditionReinvokeDelaySeconds() {
  return envNumber("WORKFLOW_PRECONDITION_REINVOKE_DELAY_SECONDS", PRECONDITION_REINVOKE_DELAY_SECONDS, { integer: true });
}
function getMaxInlineSteps2() {
  const maxInlineSteps = getMaxInlineSteps();
  return maxInlineSteps === 0 ? MAX_INLINE_STEPS : maxInlineSteps;
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/runtime/spec8/step-executor.js
import assert from "node:assert/strict";
import { types } from "node:util";
function extractInlineDelta(result, requested) {
  if (!requested)
    return void 0;
  if (!result.events || result.cursor === void 0)
    return void 0;
  return {
    events: result.events,
    cursor: result.cursor,
    hasMore: result.hasMore ?? false
  };
}
async function executeStep(params) {
  const { world, workflowRunId, workflowName, workflowStartedAt, stepId, stepName } = params;
  const isVercel = Boolean(process.env.VERCEL_URL);
  const compression = (params.runSpecVersion ?? 0) >= SPEC_VERSION_SUPPORTS_COMPRESSION;
  const replayRecoveryReporter = params.replayRecoveryReporter ?? ReplayRecoveryReporter.inert();
  const createEvent = async (data, eventParams) => replayRecoveryReporter.withEventCreate(withReplayDelta(eventParams), (p) => world.events.create(workflowRunId, data, p));
  const stepStartedEventParams = {
    computeInstanceId: getComputeInstanceId(),
    ...params.requestId ? { requestId: params.requestId } : {}
  };
  const spanName = `step.execute ${stepDisplayName(stepName)}`;
  return trace(spanName, {}, async (span) => {
    span?.setAttributes({
      ...StepName(stepName),
      ...WorkflowName(workflowName),
      ...WorkflowRunId(workflowRunId),
      ...StepId(stepId)
    });
    assert(!(params.lazyStepInput !== void 0 && params.preclaimedStart), "executeStep: lazyStepInput and preclaimedStart are mutually exclusive");
    if (params.preclaimedStart && params.preclaimedStart.owned === false) {
      runtimeLogger.debug("Pre-claimed step start lost, skipping", {
        stepName,
        stepId,
        workflowRunId
      });
      span?.setAttributes({
        ...StepSkipped(true),
        // `running`, not `completed`: the pair's 409 says the step already
        // EXISTS, and the writer that won the create-claim is executing it.
        // The other skip site below is a genuine terminal-state conflict;
        // tagging both `completed` would make the attribute read 100%
        // `completed` and lose the only distinction worth querying it for.
        ...StepSkipReason("running")
      });
      return { type: "skipped" };
    }
    const getEncryptionKey = memoizeEncryptionKey(world, workflowRunId);
    const stepFn = getStepFunction(stepName);
    if (!stepFn || typeof stepFn !== "function") {
      const errorMessage = `Step "${stepName}" is not registered in the current deployment. This usually indicates a build or bundling issue that caused the step to not be included in the deployment.`;
      runtimeLogger.error("Step function not registered, failing step", {
        workflowRunId,
        stepName,
        stepId
      });
      if (params.lazyStepInput !== void 0) {
        try {
          if (params.runReadyBarrier) {
            await params.runReadyBarrier.catch(() => {
            });
          }
          await createEvent({
            eventType: "step_started",
            specVersion: SPEC8_EVENT_SPEC_VERSION,
            correlationId: stepId,
            eventData: {
              stepName,
              workflowName,
              input: params.lazyStepInput,
              // Stamped for consistency even though this step terminal-fails
              // immediately below; the log should never show an unowned
              // lazy start.
              ...params.ownerMessageId !== void 0 ? { ownerMessageId: params.ownerMessageId } : {}
            }
          }, stepStartedEventParams);
        } catch (startErr) {
          if (EntityConflictError.is(startErr)) {
            return { type: "skipped" };
          }
          if (RunExpiredError.is(startErr)) {
            return { type: "gone" };
          }
          throw startErr;
        }
      }
      try {
        await createEvent({
          eventType: "step_failed",
          specVersion: SPEC8_EVENT_SPEC_VERSION,
          correlationId: stepId,
          eventData: {
            stepName,
            error: await dehydrateStepError(new FatalError(errorMessage), workflowRunId, await getEncryptionKey(), [], globalThis, compression)
          }
        });
      } catch (stepFailErr) {
        if (EntityConflictError.is(stepFailErr)) {
          return { type: "skipped" };
        }
        throw stepFailErr;
      }
      span?.setAttributes({
        ...StepStatus("failed"),
        ...StepFatalError(true)
      });
      return { type: "failed" };
    }
    const maxRetries = stepFn.maxRetries ?? DEFAULT_STEP_MAX_RETRIES;
    span?.setAttributes({
      ...StepMaxRetries(maxRetries)
    });
    if (params.authoritativeAttempt !== void 0 && params.authoritativeAttempt > maxRetries + 1) {
      const retryCount = maxRetries;
      const errorMessage = `Step "${stepName}" exceeded max retries (${retryCount} ${pluralize("retry", "retries", retryCount)})`;
      stepLogger.error("Step exceeded max retries", {
        workflowRunId,
        stepName,
        stepId,
        attempt: params.authoritativeAttempt,
        maxRetries
      });
      try {
        await createEvent({
          eventType: "step_failed",
          specVersion: SPEC8_EVENT_SPEC_VERSION,
          correlationId: stepId,
          eventData: {
            stepName,
            error: await dehydrateStepError(new FatalError(errorMessage), workflowRunId, await getEncryptionKey(), [], globalThis, compression)
          }
        });
      } catch (err) {
        if (EntityConflictError.is(err)) {
          runtimeLogger.info("Tried failing step for exceeded retries, but step has already finished.", {
            workflowRunId,
            stepId,
            stepName,
            message: err instanceof Error ? err.message : String(err)
          });
          return { type: "skipped" };
        }
        if (RunExpiredError.is(err)) {
          return { type: "gone" };
        }
        throw err;
      }
      span?.setAttributes({
        ...StepStatus("failed"),
        ...StepRetryExhausted(true)
      });
      return { type: "failed" };
    }
    const startErrorToResult = (err) => {
      if (ThrottleError.is(err)) {
        const retryAfter = Math.max(1, typeof err.retryAfter === "number" ? err.retryAfter : 1);
        runtimeLogger.info("Throttled on step_started, deferring", {
          retryAfterSeconds: retryAfter
        });
        return { type: "throttled", timeoutSeconds: retryAfter };
      }
      if (RunExpiredError.is(err)) {
        runtimeLogger.info(`Workflow run "${workflowRunId}" has already completed, skipping step "${stepId}": ${err.message}`);
        return { type: "gone" };
      }
      if (EntityConflictError.is(err)) {
        runtimeLogger.debug("Step in terminal state, skipping", {
          stepName,
          stepId,
          workflowRunId,
          error: err instanceof Error ? err.message : String(err)
        });
        span?.setAttributes({
          ...StepSkipped(true),
          ...StepSkipReason("completed")
        });
        return { type: "skipped" };
      }
      if (TooEarlyError.is(err)) {
        const timeoutSeconds = Math.max(1, err.retryAfter ?? 1);
        runtimeLogger.debug("Step retryAfter timestamp not yet reached", {
          stepName,
          stepId,
          timeoutSeconds
        });
        return { type: "retry", timeoutSeconds };
      }
      return void 0;
    };
    const optimisticStart = (
      // A pre-claimed start already settled its claim in the suspension
      // batch; there is nothing to fire optimistically (lazyStepInput is
      // also absent on that path; this term is documentation).
      params.preclaimedStart === void 0 && params.lazyStepInput !== void 0 && // Stale-sensitive guarded batches await the claim so the 412 fence
      // covers the body, not just durable writes; see
      // StepExecutorParams.suppressOptimisticStart.
      params.suppressOptimisticStart !== true && (isOptimisticInlineStartEnabled() || params.forceOptimisticStart === true && !isOptimisticInlineStartExplicitlyDisabled())
    );
    if (params.preclaimedStart) {
      span?.setAttributes(StepStartStrategy("batch_preclaimed"));
    } else if (params.lazyStepInput !== void 0) {
      span?.setAttributes(StepStartStrategy(optimisticStart ? "optimistic" : "awaited"));
    }
    let step;
    const startEventParams = stepStartedEventParams;
    let stepStartPostSentAtMs;
    let stepClaimCompletedAtMs;
    let optimisticStartSettled;
    const reconcileOptimisticStart = async () => {
      if (!optimisticStartSettled)
        return void 0;
      const settled = await optimisticStartSettled;
      if (settled.ok)
        return void 0;
      const mapped = startErrorToResult(settled.err);
      if (!mapped)
        throw settled.err;
      return mapped;
    };
    if (params.preclaimedStart?.owned) {
      step = params.preclaimedStart.step;
      stepStartPostSentAtMs = params.preclaimedStart.batchPostSentAtMs;
      stepClaimCompletedAtMs = params.preclaimedStart.claimCompletedAtMs;
      params.onStartSettled?.();
    } else if (optimisticStart) {
      const startedPromise = (params.runReadyBarrier ?? Promise.resolve()).then(() => {
        stepStartPostSentAtMs = Date.now();
        return createEvent(
          {
            eventType: "step_started",
            specVersion: SPEC8_EVENT_SPEC_VERSION,
            correlationId: stepId,
            eventData: {
              stepName,
              workflowName,
              input: params.lazyStepInput,
              // Inline-ownership stamp; see StepExecutorParams.ownerMessageId.
              ...params.ownerMessageId !== void 0 ? { ownerMessageId: params.ownerMessageId } : {}
            }
          },
          // A 412 rejection from a fencing World surfaces via
          // reconcileOptimisticStart as a non-translatable error: the body
          // result is discarded and the rejection propagates to the caller.
          startEventParams
        );
      });
      optimisticStartSettled = startedPromise.then(() => ({ ok: true }), (err) => ({ ok: false, err }));
      if (params.onStartSettled) {
        void optimisticStartSettled.then(params.onStartSettled);
      }
      const now = /* @__PURE__ */ new Date();
      step = {
        runId: workflowRunId,
        stepId,
        stepName,
        status: "running",
        input: params.lazyStepInput,
        attempt: 1,
        startedAt: now,
        createdAt: now,
        updatedAt: now
      };
    } else {
      try {
        const ownershipStamp = params.ownerMessageId !== void 0 ? { ownerMessageId: params.ownerMessageId } : {};
        if (params.runReadyBarrier) {
          await params.runReadyBarrier.catch(() => {
          });
        }
        stepStartPostSentAtMs = Date.now();
        const startResult = await createEvent(
          {
            eventType: "step_started",
            specVersion: SPEC8_EVENT_SPEC_VERSION,
            correlationId: stepId,
            eventData: params.lazyStepInput !== void 0 ? {
              stepName,
              workflowName,
              input: params.lazyStepInput,
              ...ownershipStamp
            } : { stepName, ...ownershipStamp }
          },
          // A 412 rejection from a fencing World is intentionally NOT
          // translated by startErrorToResult below, so it propagates to the
          // caller for a fresh replay.
          startEventParams
        );
        stepClaimCompletedAtMs = Date.now();
        params.onStartSettled?.();
        if (!startResult.step) {
          throw new WorkflowRuntimeError(`step_started for step "${stepId}" of run "${workflowRunId}" returned no step entity`);
        }
        step = startResult.step;
      } catch (err) {
        params.onStartSettled?.();
        const mapped = startErrorToResult(err);
        if (mapped)
          return mapped;
        throw err;
      }
    }
    runtimeLogger.debug("Step execution details", {
      stepName,
      stepId: step.stepId,
      status: step.status,
      attempt: step.attempt
    });
    span?.setAttributes({
      ...StepStatus(step.status)
    });
    let result;
    if (step.attempt > maxRetries + 1 && step.error) {
      const retryCount = step.attempt - 1;
      const errorMessage = `Step "${stepName}" exceeded max retries (${retryCount} ${pluralize("retry", "retries", retryCount)})`;
      stepLogger.error("Step exceeded max retries", {
        workflowRunId,
        stepName,
        retryCount
      });
      const wrappedError = new FatalError(errorMessage);
      if (step.error != null) {
        try {
          wrappedError.cause = await hydrateStepError(step.error, workflowRunId, await getEncryptionKey());
        } catch {
        }
      }
      try {
        await createEvent({
          eventType: "step_failed",
          specVersion: SPEC8_EVENT_SPEC_VERSION,
          correlationId: stepId,
          eventData: {
            stepName,
            error: await dehydrateStepError(wrappedError, workflowRunId, await getEncryptionKey(), [], globalThis, compression)
          }
        });
      } catch (err) {
        if (EntityConflictError.is(err)) {
          runtimeLogger.info("Tried failing step, but step has already finished.", {
            workflowRunId,
            stepId,
            stepName,
            message: err.message
          });
          return { type: "skipped" };
        }
        throw err;
      }
      span?.setAttributes({
        ...StepStatus("failed"),
        ...StepRetryExhausted(true)
      });
      return { type: "failed" };
    }
    const preCompletionOps = [];
    const ops = [];
    const streamStates = [];
    let opsSettled = true;
    let latencyEventData;
    const backfillOptimisticRsfs = () => {
      if (!latencyEventData || latencyEventData.rsfs !== void 0)
        return;
      const anchorMs = params.latencyTracking?.rsfsAnchorMs;
      if (anchorMs === void 0 || stepStartPostSentAtMs === void 0)
        return;
      latencyEventData.rsfs = Math.max(0, stepStartPostSentAtMs - anchorMs);
      if (span) {
        span.setAttributes({
          ...StepRsfsMs(latencyEventData.rsfs)
        });
      }
    };
    try {
      const attempt = step.attempt;
      if (!step.startedAt) {
        throw new WorkflowRuntimeError(`Step "${stepId}" has no "startedAt" timestamp`);
      }
      const stepStartedAt = step.startedAt;
      const encryptionKey = params.encryptionKey ?? await getEncryptionKey();
      let stateContext = params.stateContext ?? stateContextForData(step.input);
      const hydratedInput = await trace("step.hydrate", {}, async (hydrateSpan) => {
        const startTime = Date.now();
        const hydrated = await hydrateStepArguments(
          step.input,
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
        lazyStepStart: params.lazyStepInput !== void 0,
        optimisticStart,
        preclaimedStart: params.preclaimedStart !== void 0,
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
              stepStartedAt: /* @__PURE__ */ new Date(+stepStartedAt),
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
            // Turbo optimistic start runs this body before `run_started` is
            // durable. Expose the barrier so a direct step-body world write
            // (e.g. `setAttributes`) can order itself after the
            // run exists. Undefined on the await path (run already durable).
            // A rejected barrier is not surfaced here: the body's write
            // fails on its own if the run never came to exist.
            runReadyBarrier: optimisticStart ? params.runReadyBarrier?.then(() => {
            }, () => {
            }) : void 0,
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
          // Turbo optimistic start: a returned stream is piped to the server
          // after the body but within this same op flush, so gate its first
          // write on the run-ready barrier. Undefined on the await path.
          optimisticStart ? params.runReadyBarrier : void 0,
          ops,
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
      if (optimisticStart) {
        const reconcile = await reconcileOptimisticStart();
        if (reconcile)
          return reconcile;
        backfillOptimisticRsfs();
      }
      if (preCompletionOps.length > 0) {
        await Promise.all(preCompletionOps).catch(() => {
        });
      }
    } catch (err) {
      if (WorkflowStateRecoveryError.is(err))
        throw err;
      if (optimisticStart) {
        const reconcile = await reconcileOptimisticStart();
        if (reconcile)
          return reconcile;
        backfillOptimisticRsfs();
      }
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
        stepLogger.info("Workflow run already completed, skipping step", {
          workflowRunId,
          stepId,
          message: err.message
        });
        return { type: "gone" };
      }
      if (isFatal) {
        stepLogger.error("Encountered FatalError while executing step, bubbling up to parent workflow", { workflowRunId, stepName, errorStack: normalizedStack });
        if (types.isNativeError(effectiveErr) && normalizedStack) {
          setErrorStack(effectiveErr, normalizedStack);
        }
        try {
          await createEvent(
            {
              eventType: "step_failed",
              specVersion: SPEC8_EVENT_SPEC_VERSION,
              correlationId: stepId,
              eventData: {
                stepName,
                error: await dehydrateStepError(effectiveErr, workflowRunId, await getEncryptionKey(), [], globalThis, compression),
                ...latencyEventData
              }
            },
            // The body ran: losing this write to redelivery would run it again.
            { afterStepBody: true }
          );
        } catch (stepFailErr) {
          if (EntityConflictError.is(stepFailErr)) {
            runtimeLogger.info("Tried failing step, but step has already finished.", {
              workflowRunId,
              stepId,
              stepName,
              message: stepFailErr.message
            });
            return { type: "skipped" };
          }
          throw stepFailErr;
        }
        span?.setAttributes({
          ...StepStatus("failed"),
          ...StepFatalError(true)
        });
        return { type: "failed" };
      }
      const currentAttempt = step.attempt;
      span?.setAttributes({
        ...StepAttempt(currentAttempt),
        ...StepMaxRetries(maxRetries)
      });
      if (currentAttempt >= maxRetries + 1) {
        const retryCount = step.attempt - 1;
        stepLogger.error("Max retries reached, bubbling error to parent workflow", {
          workflowRunId,
          stepName,
          attempt: step.attempt,
          retryCount,
          errorStack: normalizedStack
        });
        const errorMessage = `Step "${stepName}" failed after ${maxRetries} ${pluralize("retry", "retries", maxRetries)}: ${normalizedError.message}`;
        const wrappedError = new FatalError(errorMessage);
        wrappedError.cause = err;
        if (normalizedStack)
          wrappedError.stack = normalizedStack;
        try {
          await createEvent(
            {
              eventType: "step_failed",
              specVersion: SPEC8_EVENT_SPEC_VERSION,
              correlationId: stepId,
              eventData: {
                stepName,
                error: await dehydrateStepError(wrappedError, workflowRunId, await getEncryptionKey(), [], globalThis, compression),
                ...latencyEventData
              }
            },
            // The body ran: losing this write to redelivery would run it again.
            { afterStepBody: true }
          );
        } catch (stepFailErr) {
          if (EntityConflictError.is(stepFailErr)) {
            runtimeLogger.info("Tried failing step, but step has already finished.", {
              workflowRunId,
              stepId,
              stepName,
              message: stepFailErr.message
            });
            return { type: "skipped" };
          }
          throw stepFailErr;
        }
        span?.setAttributes({
          ...StepStatus("failed"),
          ...StepRetryExhausted(true)
        });
        return { type: "failed" };
      }
      if (RetryableError.is(err)) {
        stepLogger.info("Encountered RetryableError, step will be retried", {
          workflowRunId,
          stepName,
          attempt: currentAttempt,
          message: err.message
        });
      } else {
        stepLogger.info("Encountered Error, step will be retried", {
          workflowRunId,
          stepName,
          attempt: currentAttempt,
          errorStack: normalizedStack
        });
      }
      if (types.isNativeError(err) && normalizedStack) {
        setErrorStack(err, normalizedStack);
      }
      try {
        await createEvent({
          eventType: "step_retrying",
          specVersion: SPEC8_EVENT_SPEC_VERSION,
          correlationId: stepId,
          eventData: {
            stepName,
            error: await dehydrateStepError(err, workflowRunId, await getEncryptionKey(), [], globalThis, compression),
            ...RetryableError.is(err) && { retryAfter: err.retryAfter }
          }
        });
      } catch (stepRetryErr) {
        if (EntityConflictError.is(stepRetryErr)) {
          runtimeLogger.info("Tried retrying step, but step has already finished.", {
            workflowRunId,
            stepId,
            stepName,
            message: stepRetryErr.message
          });
          return { type: "skipped" };
        }
        throw stepRetryErr;
      }
      const timeoutSeconds = Math.max(1, RetryableError.is(err) ? Math.ceil((+err.retryAfter.getTime() - Date.now()) / 1e3) : 1);
      span?.setAttributes({
        ...StepRetryTimeoutSeconds(timeoutSeconds),
        ...StepRetryWillRetry(true)
      });
      return { type: "retry", timeoutSeconds };
    }
    let completedResult;
    try {
      completedResult = await createEvent({
        eventType: "step_completed",
        specVersion: SPEC8_EVENT_SPEC_VERSION,
        correlationId: stepId,
        eventData: {
          stepName,
          workflowName,
          result,
          ...latencyEventData
        }
      }, params.inlineDeltaSinceCursor !== void 0 ? { sinceCursor: params.inlineDeltaSinceCursor } : void 0);
    } catch (err) {
      if (EntityConflictError.is(err)) {
        runtimeLogger.info("Tried completing step, but step has already finished.", {
          workflowRunId,
          stepId,
          stepName,
          message: err.message
        });
        return { type: "skipped" };
      }
      if (RunExpiredError.is(err)) {
        stepLogger.info("Workflow run already completed, skipping step", {
          workflowRunId,
          stepId,
          message: err.message
        });
        return { type: "gone" };
      }
      throw err;
    }
    const inlineDelta = extractInlineDelta(completedResult, params.inlineDeltaSinceCursor !== void 0);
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
    return { type: "completed", hasPendingOps: !opsSettled, inlineDelta };
  });
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/runtime/spec8/step-single-flight.js
function runStepSingleFlight(runId, correlationId, execute, options = {}) {
  return runSingleFlight(runId, correlationId, execute, async (winner) => {
    if (winner?.settled.type === "retry" && options.carryFoldedRetry && winner.state.publishedAfter && !winner.state.carried) {
      winner.state.carried = true;
      await winner.state.publishedAfter;
      return winner.settled;
    }
    return { type: "skipped" };
  }, options.logLevel, (winner) => winner.type === "skipped", {
    publishedAfter: options.retryPublishedUnderDispatchKeyAfter,
    carried: false
  });
}

export {
  SPEC8_EVENT_SPEC_VERSION,
  MAX_BATCH_FANOUT_EVENTS,
  getInlineOwnershipLeaseSeconds,
  getPreconditionMaxInProcessRestarts,
  getPreconditionMaxReinvocations,
  getPreconditionReinvokeDelaySeconds,
  getMaxInlineSteps2 as getMaxInlineSteps,
  executeStep,
  runStepSingleFlight
};
