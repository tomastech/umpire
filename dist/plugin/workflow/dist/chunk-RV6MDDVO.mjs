import {createRequire as umpireBundleRequire} from "node:module"; var require=umpireBundleRequire(import.meta.url);
import {
  globalSingleton
} from "./chunk-QBANBNIP.mjs";

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/runtime/quickjs-precompiled.js
var provided = globalSingleton("@workflow/core//quickjsPrecompiledModules", 1, () => ({ modules: void 0 }));
function getPrecompiledQuickJSModules() {
  return provided.modules;
}

export {
  getPrecompiledQuickJSModules
};
