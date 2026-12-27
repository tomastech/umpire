import {createRequire as umpireBundleRequire} from "node:module"; var require=umpireBundleRequire(import.meta.url);
import {
  CHILD_RUN_COMPLETION_TOKEN_PREFIX
} from "./chunk-DGZJEK4O.mjs";

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/runtime/out-of-band-observation.js
function isAlwaysObservedHook(item) {
  return item.isSystem === true && !item.token.startsWith(CHILD_RUN_COMPLETION_TOKEN_PREFIX);
}
function observeOutOfBandWriters(input) {
  let observedHookCount = 0;
  let unobservedHookCount = 0;
  let unknownHookCount = 0;
  let abortSignalHookCount = 0;
  let systemHookCount = 0;
  let externalStepCount = 0;
  for (const item of input.items) {
    if (item.type === "step") {
      if (!input.selfExecutedStepIds.has(item.correlationId)) {
        externalStepCount++;
      }
      continue;
    }
    if (item.type !== "hook" || item.disposed)
      continue;
    if (item.isSystem)
      systemHookCount++;
    if (isAlwaysObservedHook(item)) {
      abortSignalHookCount++;
    } else if (input.observedHookIds === void 0) {
      unknownHookCount++;
    } else if (input.observedHookIds.has(item.correlationId)) {
      observedHookCount++;
    } else {
      unobservedHookCount++;
    }
  }
  return {
    observedHookCount,
    unobservedHookCount,
    unknownHookCount,
    abortSignalHookCount,
    systemHookCount,
    externalStepCount,
    waitDue: input.waitDue,
    inert: observedHookCount === 0 && unknownHookCount === 0 && abortSignalHookCount === 0 && externalStepCount === 0 && !input.waitDue
  };
}

export {
  isAlwaysObservedHook,
  observeOutOfBandWriters
};
