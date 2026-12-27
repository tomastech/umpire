import {createRequire as umpireBundleRequire} from "node:module"; var require=umpireBundleRequire(import.meta.url);
import {
  getComputeInstanceId,
  unserializableStepInputPlaceholder
} from "./chunk-TN4UKPR2.mjs";
import {
  CREATION_EVENT_META_ALLOWANCE_BYTES,
  MAX_IN_BAND_CREATION_BATCH_BYTES,
  MAX_IN_BAND_CREATION_BATCH_EVENTS
} from "./chunk-DGZJEK4O.mjs";
import {
  GUEST_CODE_EXECUTION_SAMPLE_LIMIT,
  dehydrateStepArguments,
  dehydrateStepError,
  runtimeLogger
} from "./chunk-FEWKVFKU.mjs";
import {
  RunExpiredError,
  SPEC_VERSION_SINGLE_ORCHESTRATOR,
  SerializationError,
  ThrottleError,
  WorkflowWorldError
} from "./chunk-QBANBNIP.mjs";

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/runtime/spec9/step-wait-creation.js
async function planStepsAndWaits(params) {
  const { suspension, run, encryptionKey, compression } = params;
  const runId = run.runId;
  const stepItems = suspension.items.filter((item) => item.type === "step" && !item.hasCreatedEvent);
  const waitItems = suspension.items.filter((item) => item.type === "wait" && !item.hasCreatedEvent);
  let serializationBlockerCount = 0;
  const serializationBlockers = [];
  const prepared = await Promise.all(stepItems.map(async (item) => {
    const stats = { executions: [] };
    try {
      const input = await dehydrateStepArguments({
        args: item.args,
        closureVars: item.closureVars,
        thisVal: item.thisVal
      }, runId, encryptionKey, suspension.globalThis, false, compression, stats);
      return { item, input };
    } catch (error) {
      if (!SerializationError.is(error))
        throw error;
      return { item, error };
    } finally {
      serializationBlockerCount += stats.totalExecutions ?? stats.executions.length;
      serializationBlockers.push(...stats.executions.slice(0, GUEST_CODE_EXECUTION_SAMPLE_LIMIT - serializationBlockers.length).map((execution) => ({
        source: "step_input",
        correlationId: item.correlationId,
        ...execution
      })));
    }
  }));
  const events = [];
  const createdSteps = [];
  let inlineLeft = params.inlineSlots;
  for (const entry of prepared) {
    if ("error" in entry)
      continue;
    const inline = inlineLeft > 0;
    if (inline)
      inlineLeft--;
    createdSteps.push({
      correlationId: entry.item.correlationId,
      stepName: entry.item.stepName,
      inline,
      input: entry.input
    });
    if (inline) {
      events.push({
        eventType: "step_started",
        specVersion: SPEC_VERSION_SINGLE_ORCHESTRATOR,
        correlationId: entry.item.correlationId,
        eventData: {
          stepName: entry.item.stepName,
          workflowName: run.workflowName,
          input: entry.input,
          inline: true,
          attempt: 1
        }
      });
    } else {
      events.push({
        eventType: "step_created",
        specVersion: SPEC_VERSION_SINGLE_ORCHESTRATOR,
        correlationId: entry.item.correlationId,
        eventData: {
          stepName: entry.item.stepName,
          workflowName: run.workflowName,
          input: entry.input,
          inline: false,
          creatorMessageId: params.creatorMessageId
        }
      });
    }
  }
  for (const item of waitItems) {
    events.push({
      eventType: "wait_created",
      specVersion: SPEC_VERSION_SINGLE_ORCHESTRATOR,
      correlationId: item.correlationId,
      eventData: {
        resumeAt: item.resumeAt,
        creatorMessageId: params.creatorMessageId
      }
    });
  }
  return {
    steps: createdSteps,
    waitCount: waitItems.length,
    failedCount: prepared.length - createdSteps.length,
    serializationBlockerCount,
    serializationBlockers,
    events,
    commit: () => commitPlan(params, prepared, events, createdSteps, {
      serializationBlockerCount,
      serializationBlockers
    }),
    commitInChunks: (onLaterBatch) => commitPlanInChunks(params, events, createdSteps, {
      serializationBlockerCount,
      serializationBlockers
    }, onLaterBatch)
  };
}
function commitPlanInChunks(params, events, createdSteps, stats, onLaterBatch) {
  const postSentAtMs = Date.now();
  const resultOf = (written, steps) => ({
    ...stepResults(steps, written, postSentAtMs, Date.now()),
    failedStepCorrelationIds: /* @__PURE__ */ new Set(),
    ...stats
  });
  let resolveFirst;
  const firstBatch = new Promise((resolve) => {
    resolveFirst = resolve;
  });
  let resolveQueued;
  const queued = new Promise((resolve) => {
    resolveQueued = resolve;
  });
  const rest = writeAll(params, events, (written) => resolveFirst(resultOf(written, createdSteps)), resolveQueued, onLaterBatch && ((written) => onLaterBatch(resultOf(written, createdSteps)))).then(async (written) => {
    resolveFirst(resultOf(written, createdSteps));
    const reported = new Set((await firstBatch).createdSteps.map((step) => step.correlationId));
    return resultOf(written, createdSteps.filter((step) => !reported.has(step.correlationId)));
  });
  const first = Promise.race([firstBatch, rest.then(() => firstBatch)]);
  first.catch(() => {
  });
  rest.catch(() => {
  });
  void rest.then(resolveQueued, resolveQueued);
  return { first, rest, queued };
}
function stepResults(steps, written, postSentAtMs, completedAtMs) {
  const stepEvents = /* @__PURE__ */ new Map();
  const createdWaits = [];
  for (const event of written.committed) {
    if ((event.eventType === "step_created" || event.eventType === "step_started") && event.correlationId) {
      stepEvents.set(event.correlationId, event);
    } else if (event.eventType === "wait_created") {
      createdWaits.push(event);
    }
  }
  return {
    createdSteps: steps.flatMap((step) => {
      const event = stepEvents.get(step.correlationId);
      if (!event) {
        const startRefusal = written.refusedStarts.get(step.correlationId);
        return startRefusal ? [{ ...step, startRefusal }] : [];
      }
      return [
        {
          ...step,
          event,
          ...event.eventType === "step_started" ? { started: { event, postSentAtMs, completedAtMs } } : {}
        }
      ];
    }),
    createdWaits
  };
}
async function commitPlan(params, prepared, events, createdSteps, stats) {
  const failedStepCorrelationIds = /* @__PURE__ */ new Set();
  const postSentAtMs = Date.now();
  const written = await writeAll(params, events);
  const completedAtMs = Date.now();
  for (const entry of prepared) {
    if (!("error" in entry))
      continue;
    await finalizeUnserializableStep(params, entry.item, entry.error);
    failedStepCorrelationIds.add(entry.item.correlationId);
  }
  return {
    ...stepResults(createdSteps, written, postSentAtMs, completedAtMs),
    failedStepCorrelationIds,
    serializationBlockerCount: stats.serializationBlockerCount,
    serializationBlockers: stats.serializationBlockers
  };
}
async function writeAll(params, events, onFirstBatch, onLastQueued, onLaterBatch) {
  const refusedStarts = /* @__PURE__ */ new Map();
  if (events.length === 0)
    return { committed: [], refusedStarts };
  const { writer } = params;
  if (events.length > 1 && writer.supportsBatch) {
    const committed2 = [];
    let inlineRemaining = events.filter((event) => event.eventType === "step_started").length;
    const chunks = batchChunks(events);
    for (const [index, chunk] of chunks.entries()) {
      const batch = chunk.map((event) => event.eventType === "step_started" ? { event, computeInstanceId: getComputeInstanceId() } : { event });
      const eventCount = params.eventCount();
      const sending = writer.createBatch(batch, {
        ...params.requestId ? { requestId: params.requestId } : {},
        ...eventCount !== void 0 ? { eventCount } : {}
      });
      if (index === chunks.length - 1)
        onLastQueued?.();
      const batchResult = await sending;
      const { results } = batchResult;
      const reportsLater = onFirstBatch === void 0;
      const committedBefore = committed2.length;
      let first = true;
      for (const result of results) {
        if (result.error !== void 0)
          continue;
        params.onCommitted?.({
          event: result.event,
          ...first ? {
            events: batchResult.events,
            hasMore: batchResult.hasMore
          } : {}
        });
        first = false;
      }
      results.forEach((result, index2) => {
        if (result.error === void 0) {
          committed2.push(result.event);
          return;
        }
        runtimeLogger.warn("Suspension batch item was not committed", {
          workflowRunId: params.run.runId,
          eventType: chunk[index2]?.eventType,
          correlationId: chunk[index2]?.correlationId,
          status: result.status,
          error: result.error
        });
        const message = `Suspension batch item failed with ${result.status}: ${result.message}`;
        const event = chunk[index2];
        if (event?.eventType === "step_started" && event.correlationId && (result.status === 429 || result.status === 410)) {
          refusedStarts.set(event.correlationId, result.status === 429 ? new ThrottleError(message) : new RunExpiredError(message));
          return;
        }
        if (result.status === 429)
          throw new ThrottleError(message);
        if (result.status >= 500) {
          throw new WorkflowWorldError(message, { status: result.status });
        }
      });
      inlineRemaining -= chunk.filter((event) => event.eventType === "step_started").length;
      if (reportsLater) {
        onLaterBatch?.({
          committed: committed2.slice(committedBefore),
          refusedStarts: /* @__PURE__ */ new Map()
        });
      } else if (onFirstBatch && inlineRemaining === 0) {
        onFirstBatch({
          committed: [...committed2],
          refusedStarts: new Map(refusedStarts)
        });
        onFirstBatch = void 0;
      }
    }
    return { committed: committed2, refusedStarts };
  }
  const committed = [];
  for (const event of events) {
    const eventCount = params.eventCount();
    let result;
    try {
      result = await writer.create(event, {
        ...event.eventType === "step_started" ? { computeInstanceId: getComputeInstanceId() } : {},
        ...params.requestId ? { requestId: params.requestId } : {},
        ...eventCount !== void 0 ? { eventCount } : {}
      });
    } catch (error) {
      if (event.eventType === "step_started" && event.correlationId && (ThrottleError.is(error) || RunExpiredError.is(error))) {
        refusedStarts.set(event.correlationId, error);
        continue;
      }
      throw error;
    }
    params.onCommitted?.(result);
    if (result.event)
      committed.push(result.event);
  }
  return { committed, refusedStarts };
}
async function finalizeUnserializableStep(params, item, error) {
  const { run, writer, encryptionKey, compression, suspension } = params;
  runtimeLogger.warn("Step arguments failed to serialize; failing the step so the workflow can observe the error", {
    workflowRunId: run.runId,
    correlationId: item.correlationId,
    stepName: item.stepName,
    error: error.message
  });
  const placeholderInput = await dehydrateStepArguments(unserializableStepInputPlaceholder(), run.runId, encryptionKey, suspension.globalThis, false, compression);
  await writer.create({
    eventType: "step_created",
    specVersion: SPEC_VERSION_SINGLE_ORCHESTRATOR,
    correlationId: item.correlationId,
    eventData: {
      stepName: item.stepName,
      workflowName: run.workflowName,
      input: placeholderInput,
      inline: true,
      creatorMessageId: params.creatorMessageId
    }
  });
  await writer.create({
    eventType: "step_failed",
    specVersion: SPEC_VERSION_SINGLE_ORCHESTRATOR,
    correlationId: item.correlationId,
    eventData: {
      stepName: item.stepName,
      attempt: 1,
      error: await dehydrateStepError(error, run.runId, encryptionKey, [], suspension.globalThis, compression)
    }
  });
}
function batchChunks(events) {
  const chunks = [];
  let current = [];
  let currentBytes = 0;
  for (const event of events) {
    const bytes = creationBatchBytes(event);
    if (current.length > 0 && (current.length + 1 > MAX_IN_BAND_CREATION_BATCH_EVENTS || currentBytes + bytes > MAX_IN_BAND_CREATION_BATCH_BYTES)) {
      chunks.push(current);
      current = [];
      currentBytes = 0;
    }
    current.push(event);
    currentBytes += bytes;
  }
  if (current.length > 0)
    chunks.push(current);
  return chunks;
}
function creationBatchBytes(event) {
  let bytes = CREATION_EVENT_META_ALLOWANCE_BYTES;
  const data = event.eventData;
  if (data) {
    for (const value of Object.values(data)) {
      if (ArrayBuffer.isView(value))
        bytes += value.byteLength;
    }
  }
  return bytes;
}

export {
  planStepsAndWaits,
  batchChunks,
  creationBatchBytes
};
