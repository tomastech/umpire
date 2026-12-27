import {createRequire as umpireBundleRequire} from "node:module"; var require=umpireBundleRequire(import.meta.url);
import {
  createNodeHttpAgents,
  nodeHttpFetch,
  require_dist,
  require_undici
} from "./chunk-NHJLXNSZ.mjs";
import {
  EntityConflictError,
  HookConflictError,
  HookForceClaimedError,
  HookNotFoundError,
  IN_BAND_SUPERSEDED_CODE,
  InBandSupersededError,
  PreconditionFailedError,
  RunExpiredError,
  START_HOOK_ADMISSION_DISABLED,
  START_HOOK_ADMISSION_REJECTED,
  START_HOOK_CANDIDATE_CANCELLED,
  START_HOOK_WIRE_CODES,
  StreamError,
  StreamExpiredError,
  ThrottleError,
  TooEarlyError,
  WorkflowWorldError,
  debugLog,
  envNumber,
  external_exports,
  globalSingleton,
  isNodeHttpEnabled
} from "./chunk-QBANBNIP.mjs";
import {
  import_websocket,
  init_wrapper
} from "./chunk-JKRH2QYU.mjs";
import {
  __commonJS,
  __require,
  __toESM
} from "./chunk-BEEX3Q4J.mjs";

// node_modules/.bun/detect-libc@2.1.2/node_modules/detect-libc/lib/process.js
var require_process = __commonJS({
  "node_modules/.bun/detect-libc@2.1.2/node_modules/detect-libc/lib/process.js"(exports, module) {
    "use strict";
    var isLinux = () => process.platform === "linux";
    var report = null;
    var getReport = () => {
      if (!report) {
        if (isLinux() && process.report) {
          const orig = process.report.excludeNetwork;
          process.report.excludeNetwork = true;
          report = process.report.getReport();
          process.report.excludeNetwork = orig;
        } else {
          report = {};
        }
      }
      return report;
    };
    module.exports = { isLinux, getReport };
  }
});

// node_modules/.bun/detect-libc@2.1.2/node_modules/detect-libc/lib/filesystem.js
var require_filesystem = __commonJS({
  "node_modules/.bun/detect-libc@2.1.2/node_modules/detect-libc/lib/filesystem.js"(exports, module) {
    "use strict";
    var fs = __require("fs");
    var LDD_PATH = "/usr/bin/ldd";
    var SELF_PATH = "/proc/self/exe";
    var MAX_LENGTH = 2048;
    var readFileSync = (path) => {
      const fd = fs.openSync(path, "r");
      const buffer = Buffer.alloc(MAX_LENGTH);
      const bytesRead = fs.readSync(fd, buffer, 0, MAX_LENGTH, 0);
      fs.close(fd, () => {
      });
      return buffer.subarray(0, bytesRead);
    };
    var readFile = (path) => new Promise((resolve, reject) => {
      fs.open(path, "r", (err, fd) => {
        if (err) {
          reject(err);
        } else {
          const buffer = Buffer.alloc(MAX_LENGTH);
          fs.read(fd, buffer, 0, MAX_LENGTH, 0, (_, bytesRead) => {
            resolve(buffer.subarray(0, bytesRead));
            fs.close(fd, () => {
            });
          });
        }
      });
    });
    module.exports = {
      LDD_PATH,
      SELF_PATH,
      readFileSync,
      readFile
    };
  }
});

// node_modules/.bun/detect-libc@2.1.2/node_modules/detect-libc/lib/elf.js
var require_elf = __commonJS({
  "node_modules/.bun/detect-libc@2.1.2/node_modules/detect-libc/lib/elf.js"(exports, module) {
    "use strict";
    var interpreterPath = (elf) => {
      if (elf.length < 64) {
        return null;
      }
      if (elf.readUInt32BE(0) !== 2135247942) {
        return null;
      }
      if (elf.readUInt8(4) !== 2) {
        return null;
      }
      if (elf.readUInt8(5) !== 1) {
        return null;
      }
      const offset = elf.readUInt32LE(32);
      const size = elf.readUInt16LE(54);
      const count = elf.readUInt16LE(56);
      for (let i = 0; i < count; i++) {
        const headerOffset = offset + i * size;
        const type = elf.readUInt32LE(headerOffset);
        if (type === 3) {
          const fileOffset = elf.readUInt32LE(headerOffset + 8);
          const fileSize = elf.readUInt32LE(headerOffset + 32);
          return elf.subarray(fileOffset, fileOffset + fileSize).toString().replace(/\0.*$/g, "");
        }
      }
      return null;
    };
    module.exports = {
      interpreterPath
    };
  }
});

// node_modules/.bun/detect-libc@2.1.2/node_modules/detect-libc/lib/detect-libc.js
var require_detect_libc = __commonJS({
  "node_modules/.bun/detect-libc@2.1.2/node_modules/detect-libc/lib/detect-libc.js"(exports, module) {
    "use strict";
    var childProcess = __require("child_process");
    var { isLinux, getReport } = require_process();
    var { LDD_PATH, SELF_PATH, readFile, readFileSync } = require_filesystem();
    var { interpreterPath } = require_elf();
    var cachedFamilyInterpreter;
    var cachedFamilyFilesystem;
    var cachedVersionFilesystem;
    var command = "getconf GNU_LIBC_VERSION 2>&1 || true; ldd --version 2>&1 || true";
    var commandOut = "";
    var safeCommand = () => {
      if (!commandOut) {
        return new Promise((resolve) => {
          childProcess.exec(command, (err, out) => {
            commandOut = err ? " " : out;
            resolve(commandOut);
          });
        });
      }
      return commandOut;
    };
    var safeCommandSync = () => {
      if (!commandOut) {
        try {
          commandOut = childProcess.execSync(command, { encoding: "utf8" });
        } catch (_err) {
          commandOut = " ";
        }
      }
      return commandOut;
    };
    var GLIBC = "glibc";
    var RE_GLIBC_VERSION = /LIBC[a-z0-9 \-).]*?(\d+\.\d+)/i;
    var MUSL = "musl";
    var isFileMusl = (f) => f.includes("libc.musl-") || f.includes("ld-musl-");
    var familyFromReport = () => {
      const report = getReport();
      if (report.header && report.header.glibcVersionRuntime) {
        return GLIBC;
      }
      if (Array.isArray(report.sharedObjects)) {
        if (report.sharedObjects.some(isFileMusl)) {
          return MUSL;
        }
      }
      return null;
    };
    var familyFromCommand = (out) => {
      const [getconf, ldd1] = out.split(/[\r\n]+/);
      if (getconf && getconf.includes(GLIBC)) {
        return GLIBC;
      }
      if (ldd1 && ldd1.includes(MUSL)) {
        return MUSL;
      }
      return null;
    };
    var familyFromInterpreterPath = (path) => {
      if (path) {
        if (path.includes("/ld-musl-")) {
          return MUSL;
        } else if (path.includes("/ld-linux-")) {
          return GLIBC;
        }
      }
      return null;
    };
    var getFamilyFromLddContent = (content) => {
      content = content.toString();
      if (content.includes("musl")) {
        return MUSL;
      }
      if (content.includes("GNU C Library")) {
        return GLIBC;
      }
      return null;
    };
    var familyFromFilesystem = async () => {
      if (cachedFamilyFilesystem !== void 0) {
        return cachedFamilyFilesystem;
      }
      cachedFamilyFilesystem = null;
      try {
        const lddContent = await readFile(LDD_PATH);
        cachedFamilyFilesystem = getFamilyFromLddContent(lddContent);
      } catch (e) {
      }
      return cachedFamilyFilesystem;
    };
    var familyFromFilesystemSync = () => {
      if (cachedFamilyFilesystem !== void 0) {
        return cachedFamilyFilesystem;
      }
      cachedFamilyFilesystem = null;
      try {
        const lddContent = readFileSync(LDD_PATH);
        cachedFamilyFilesystem = getFamilyFromLddContent(lddContent);
      } catch (e) {
      }
      return cachedFamilyFilesystem;
    };
    var familyFromInterpreter = async () => {
      if (cachedFamilyInterpreter !== void 0) {
        return cachedFamilyInterpreter;
      }
      cachedFamilyInterpreter = null;
      try {
        const selfContent = await readFile(SELF_PATH);
        const path = interpreterPath(selfContent);
        cachedFamilyInterpreter = familyFromInterpreterPath(path);
      } catch (e) {
      }
      return cachedFamilyInterpreter;
    };
    var familyFromInterpreterSync = () => {
      if (cachedFamilyInterpreter !== void 0) {
        return cachedFamilyInterpreter;
      }
      cachedFamilyInterpreter = null;
      try {
        const selfContent = readFileSync(SELF_PATH);
        const path = interpreterPath(selfContent);
        cachedFamilyInterpreter = familyFromInterpreterPath(path);
      } catch (e) {
      }
      return cachedFamilyInterpreter;
    };
    var family = async () => {
      let family2 = null;
      if (isLinux()) {
        family2 = await familyFromInterpreter();
        if (!family2) {
          family2 = await familyFromFilesystem();
          if (!family2) {
            family2 = familyFromReport();
          }
          if (!family2) {
            const out = await safeCommand();
            family2 = familyFromCommand(out);
          }
        }
      }
      return family2;
    };
    var familySync = () => {
      let family2 = null;
      if (isLinux()) {
        family2 = familyFromInterpreterSync();
        if (!family2) {
          family2 = familyFromFilesystemSync();
          if (!family2) {
            family2 = familyFromReport();
          }
          if (!family2) {
            const out = safeCommandSync();
            family2 = familyFromCommand(out);
          }
        }
      }
      return family2;
    };
    var isNonGlibcLinux = async () => isLinux() && await family() !== GLIBC;
    var isNonGlibcLinuxSync = () => isLinux() && familySync() !== GLIBC;
    var versionFromFilesystem = async () => {
      if (cachedVersionFilesystem !== void 0) {
        return cachedVersionFilesystem;
      }
      cachedVersionFilesystem = null;
      try {
        const lddContent = await readFile(LDD_PATH);
        const versionMatch = lddContent.match(RE_GLIBC_VERSION);
        if (versionMatch) {
          cachedVersionFilesystem = versionMatch[1];
        }
      } catch (e) {
      }
      return cachedVersionFilesystem;
    };
    var versionFromFilesystemSync = () => {
      if (cachedVersionFilesystem !== void 0) {
        return cachedVersionFilesystem;
      }
      cachedVersionFilesystem = null;
      try {
        const lddContent = readFileSync(LDD_PATH);
        const versionMatch = lddContent.match(RE_GLIBC_VERSION);
        if (versionMatch) {
          cachedVersionFilesystem = versionMatch[1];
        }
      } catch (e) {
      }
      return cachedVersionFilesystem;
    };
    var versionFromReport = () => {
      const report = getReport();
      if (report.header && report.header.glibcVersionRuntime) {
        return report.header.glibcVersionRuntime;
      }
      return null;
    };
    var versionSuffix = (s) => s.trim().split(/\s+/)[1];
    var versionFromCommand = (out) => {
      const [getconf, ldd1, ldd2] = out.split(/[\r\n]+/);
      if (getconf && getconf.includes(GLIBC)) {
        return versionSuffix(getconf);
      }
      if (ldd1 && ldd2 && ldd1.includes(MUSL)) {
        return versionSuffix(ldd2);
      }
      return null;
    };
    var version2 = async () => {
      let version3 = null;
      if (isLinux()) {
        version3 = await versionFromFilesystem();
        if (!version3) {
          version3 = versionFromReport();
        }
        if (!version3) {
          const out = await safeCommand();
          version3 = versionFromCommand(out);
        }
      }
      return version3;
    };
    var versionSync = () => {
      let version3 = null;
      if (isLinux()) {
        version3 = versionFromFilesystemSync();
        if (!version3) {
          version3 = versionFromReport();
        }
        if (!version3) {
          const out = safeCommandSync();
          version3 = versionFromCommand(out);
        }
      }
      return version3;
    };
    module.exports = {
      GLIBC,
      MUSL,
      family,
      familySync,
      isNonGlibcLinux,
      isNonGlibcLinuxSync,
      version: version2,
      versionSync
    };
  }
});

// node_modules/.bun/node-gyp-build-optional-packages@5.1.1/node_modules/node-gyp-build-optional-packages/index.js
var require_node_gyp_build_optional_packages = __commonJS({
  "node_modules/.bun/node-gyp-build-optional-packages@5.1.1/node_modules/node-gyp-build-optional-packages/index.js"(exports, module) {
    var fs = __require("fs");
    var path = __require("path");
    var url = __require("url");
    var vars = process.config && process.config.variables || {};
    var prebuildsOnly = !!process.env.PREBUILDS_ONLY;
    var versions = process.versions;
    var abi = versions.modules;
    if (versions.deno || process.isBun) {
      abi = "unsupported";
    }
    var runtime = isElectron() ? "electron" : "node";
    var arch = process.arch;
    var platform = process.platform;
    var libc = process.env.LIBC || (isMusl(platform) ? "musl" : "glibc");
    var armv = process.env.ARM_VERSION || (arch === "arm64" ? "8" : vars.arm_version) || "";
    var uv = (versions.uv || "").split(".")[0];
    module.exports = load;
    function load(dir) {
      if (typeof __webpack_require__ === "function")
        return __non_webpack_require__(load.path(dir));
      else
        return __require(load.path(dir));
    }
    load.path = function(dir) {
      dir = path.resolve(dir || ".");
      var packageName = "";
      try {
        if (typeof __webpack_require__ === "function")
          packageName = __non_webpack_require__(path.join(dir, "package.json")).name;
        else
          packageName = __require(path.join(dir, "package.json")).name;
        var varName = packageName.toUpperCase().replace(/-/g, "_") + "_PREBUILD";
        if (process.env[varName]) dir = process.env[varName];
      } catch (err) {
      }
      if (!prebuildsOnly) {
        var release = getFirst(path.join(dir, "build/Release"), matchBuild);
        if (release) return release;
        var debug = getFirst(path.join(dir, "build/Debug"), matchBuild);
        if (debug) return debug;
      }
      var prebuild = resolve(dir);
      if (prebuild) return prebuild;
      var nearby = resolve(path.dirname(process.execPath));
      if (nearby) return nearby;
      var platformPackage = (packageName[0] == "@" ? "" : "@" + packageName + "/") + packageName + "-" + platform + "-" + arch;
      try {
        var prebuildPackage = path.dirname(__require("module").createRequire(url.pathToFileURL(path.join(dir, "package.json"))).resolve(platformPackage));
        return resolveFile(prebuildPackage);
      } catch (error) {
      }
      var target2 = [
        "platform=" + platform,
        "arch=" + arch,
        "runtime=" + runtime,
        "abi=" + abi,
        "uv=" + uv,
        armv ? "armv=" + armv : "",
        "libc=" + libc,
        "node=" + process.versions.node,
        process.versions.electron ? "electron=" + process.versions.electron : "",
        typeof __webpack_require__ === "function" ? "webpack=true" : ""
        // eslint-disable-line
      ].filter(Boolean).join(" ");
      throw new Error("No native build was found for " + target2 + "\n    attempted loading from: " + dir + " and package: " + platformPackage + "\n");
      function resolve(dir2) {
        var tuples = readdirSync(path.join(dir2, "prebuilds")).map(parseTuple);
        var tuple = tuples.filter(matchTuple(platform, arch)).sort(compareTuples)[0];
        if (!tuple) return;
        return resolveFile(path.join(dir2, "prebuilds", tuple.name));
      }
      function resolveFile(prebuilds) {
        var parsed = readdirSync(prebuilds).map(parseTags);
        var candidates = parsed.filter(matchTags(runtime, abi));
        var winner = candidates.sort(compareTags(runtime))[0];
        if (winner) return path.join(prebuilds, winner.file);
      }
    };
    function readdirSync(dir) {
      try {
        return fs.readdirSync(dir);
      } catch (err) {
        return [];
      }
    }
    function getFirst(dir, filter) {
      var files = readdirSync(dir).filter(filter);
      return files[0] && path.join(dir, files[0]);
    }
    function matchBuild(name) {
      return /\.node$/.test(name);
    }
    function parseTuple(name) {
      var arr = name.split("-");
      if (arr.length !== 2) return;
      var platform2 = arr[0];
      var architectures = arr[1].split("+");
      if (!platform2) return;
      if (!architectures.length) return;
      if (!architectures.every(Boolean)) return;
      return { name, platform: platform2, architectures };
    }
    function matchTuple(platform2, arch2) {
      return function(tuple) {
        if (tuple == null) return false;
        if (tuple.platform !== platform2) return false;
        return tuple.architectures.includes(arch2);
      };
    }
    function compareTuples(a, b) {
      return a.architectures.length - b.architectures.length;
    }
    function parseTags(file) {
      var arr = file.split(".");
      var extension = arr.pop();
      var tags = { file, specificity: 0 };
      if (extension !== "node") return;
      for (var i = 0; i < arr.length; i++) {
        var tag = arr[i];
        if (tag === "node" || tag === "electron" || tag === "node-webkit") {
          tags.runtime = tag;
        } else if (tag === "napi") {
          tags.napi = true;
        } else if (tag.slice(0, 3) === "abi") {
          tags.abi = tag.slice(3);
        } else if (tag.slice(0, 2) === "uv") {
          tags.uv = tag.slice(2);
        } else if (tag.slice(0, 4) === "armv") {
          tags.armv = tag.slice(4);
        } else if (tag === "glibc" || tag === "musl") {
          tags.libc = tag;
        } else {
          continue;
        }
        tags.specificity++;
      }
      return tags;
    }
    function matchTags(runtime2, abi2) {
      return function(tags) {
        if (tags == null) return false;
        if (tags.runtime !== runtime2 && !runtimeAgnostic(tags)) return false;
        if (tags.abi !== abi2 && !tags.napi) return false;
        if (tags.uv && tags.uv !== uv) return false;
        if (tags.armv && tags.armv !== armv) return false;
        if (tags.libc && tags.libc !== libc) return false;
        return true;
      };
    }
    function runtimeAgnostic(tags) {
      return tags.runtime === "node" && tags.napi;
    }
    function compareTags(runtime2) {
      return function(a, b) {
        if (a.runtime !== b.runtime) {
          return a.runtime === runtime2 ? -1 : 1;
        } else if (a.abi !== b.abi) {
          return a.abi ? -1 : 1;
        } else if (a.specificity !== b.specificity) {
          return a.specificity > b.specificity ? -1 : 1;
        } else {
          return 0;
        }
      };
    }
    function isElectron() {
      if (process.versions && process.versions.electron) return true;
      if (process.env.ELECTRON_RUN_AS_NODE) return true;
      return typeof window !== "undefined" && window.process && window.process.type === "renderer";
    }
    function isMusl(platform2) {
      if (platform2 !== "linux") return false;
      const { familySync, MUSL } = require_detect_libc();
      return familySync() === MUSL;
    }
    load.parseTags = parseTags;
    load.matchTags = matchTags;
    load.compareTags = compareTags;
    load.parseTuple = parseTuple;
    load.matchTuple = matchTuple;
    load.compareTuples = compareTuples;
  }
});

// node_modules/.bun/cbor-extract@2.2.3/node_modules/cbor-extract/index.js
var require_cbor_extract = __commonJS({
  "node_modules/.bun/cbor-extract@2.2.3/node_modules/cbor-extract/index.js"(exports, module) {
    module.exports = require_node_gyp_build_optional_packages()(__dirname);
  }
});

// node_modules/.bun/@workflow+world-vercel@5.6.1+fd0131cfa2565288/node_modules/@workflow/world-vercel/dist/ws-transport.js
var import_oidc3 = __toESM(require_dist(), 1);
init_wrapper();

// node_modules/.bun/cbor-x@1.6.9/node_modules/cbor-x/decode.js
var decoder;
try {
  decoder = new TextDecoder();
} catch (error) {
}
var src;
var srcEnd;
var position = 0;
var EMPTY_ARRAY = [];
var LEGACY_RECORD_INLINE_ID = 105;
var RECORD_DEFINITIONS_ID = 57342;
var RECORD_INLINE_ID = 57343;
var BUNDLED_STRINGS_ID = 57337;
var PACKED_REFERENCE_TAG_ID = 6;
var maxArraySize = 11281e4;
var maxMapSize = 1681e4;
var maxObjectSize = 1671e4;
var objectSizeLimit = maxObjectSize;
var strings = EMPTY_ARRAY;
var stringPosition = 0;
var currentDecoder = {};
var currentStructures;
var srcString;
var srcStringStart = 0;
var srcStringEnd = 0;
var bundledStrings;
var referenceMap;
var currentExtensions = [];
var currentExtensionRanges = [];
var packedValues;
var dataView;
var restoreMapsAsObject;
var defaultOptions = {
  useRecords: false,
  mapsAsObjects: true
};
var sequentialMode = false;
var inlineObjectReadThreshold = 2;
try {
  new Function("");
} catch (error) {
  inlineObjectReadThreshold = Infinity;
}
var Decoder = class _Decoder {
  constructor(options) {
    if (options) {
      if ((options.keyMap || options._keyMap) && !options.useRecords) {
        options.useRecords = false;
        options.mapsAsObjects = true;
      }
      if (options.useRecords === false && options.mapsAsObjects === void 0)
        options.mapsAsObjects = true;
      if (options.getStructures)
        options.getShared = options.getStructures;
      if (options.getShared && !options.structures)
        (options.structures = []).uninitialized = true;
      if (options.keyMap) {
        this.mapKey = /* @__PURE__ */ new Map();
        for (let [k, v] of Object.entries(options.keyMap)) this.mapKey.set(v, k);
      }
    }
    Object.assign(this, options);
  }
  /*
  decodeKey(key) {
  	return this.keyMap
  		? Object.keys(this.keyMap)[Object.values(this.keyMap).indexOf(key)] || key
  		: key
  }
  */
  decodeKey(key) {
    return this.keyMap ? this.mapKey.get(key) || key : key;
  }
  encodeKey(key) {
    return this.keyMap && this.keyMap.hasOwnProperty(key) ? this.keyMap[key] : key;
  }
  encodeKeys(rec) {
    if (!this._keyMap) return rec;
    let map = /* @__PURE__ */ new Map();
    for (let [k, v] of Object.entries(rec)) map.set(this._keyMap.hasOwnProperty(k) ? this._keyMap[k] : k, v);
    return map;
  }
  decodeKeys(map) {
    if (!this._keyMap || map.constructor.name != "Map") return map;
    if (!this._mapKey) {
      this._mapKey = /* @__PURE__ */ new Map();
      for (let [k, v] of Object.entries(this._keyMap)) this._mapKey.set(v, k);
    }
    let res = {};
    map.forEach((v, k) => res[safeKey(this._mapKey.has(k) ? this._mapKey.get(k) : k)] = v);
    return res;
  }
  mapDecode(source, end) {
    let res = this.decode(source);
    if (this._keyMap) {
      switch (res.constructor.name) {
        case "Array":
          return res.map((r) => this.decodeKeys(r));
      }
    }
    return res;
  }
  decode(source, end) {
    if (src) {
      return saveState(() => {
        clearSource();
        return this ? this.decode(source, end) : _Decoder.prototype.decode.call(defaultOptions, source, end);
      });
    }
    srcEnd = end > -1 && end < source.length ? end : source.length;
    position = 0;
    stringPosition = 0;
    srcStringEnd = 0;
    srcString = null;
    strings = EMPTY_ARRAY;
    bundledStrings = null;
    src = source;
    try {
      dataView = source.dataView || (source.dataView = new DataView(source.buffer, source.byteOffset, source.byteLength));
    } catch (error) {
      src = null;
      if (source instanceof Uint8Array)
        throw error;
      throw new Error("Source must be a Uint8Array or Buffer but was a " + (source && typeof source == "object" ? source.constructor.name : typeof source));
    }
    if (this instanceof _Decoder) {
      currentDecoder = this;
      packedValues = this.sharedValues && (this.pack ? new Array(this.maxPrivatePackedValues || 16).concat(this.sharedValues) : this.sharedValues);
      if (this.structures) {
        currentStructures = this.structures;
        return checkedRead();
      } else if (!currentStructures || currentStructures.length > 0) {
        currentStructures = [];
      }
    } else {
      currentDecoder = defaultOptions;
      if (!currentStructures || currentStructures.length > 0)
        currentStructures = [];
      packedValues = null;
    }
    return checkedRead();
  }
  decodeMultiple(source, forEach) {
    if (src) {
      return saveState(() => {
        clearSource();
        return this ? this.decodeMultiple(source, forEach) : defaultDecoder.decodeMultiple(source, forEach);
      });
    }
    let values, lastPosition = 0;
    try {
      let size = source.length;
      sequentialMode = true;
      let value = this ? this.decode(source, size) : defaultDecoder.decode(source, size);
      if (forEach) {
        let end = position;
        if (forEach(value) === false) {
          return;
        }
        while (end < size) {
          lastPosition = end;
          value = checkedRead();
          end = position;
          if (forEach(value) === false) {
            return;
          }
        }
      } else {
        values = [value];
        while (position < size) {
          lastPosition = position;
          values.push(checkedRead());
        }
        return values;
      }
    } catch (error) {
      if (error && (typeof error == "object" || typeof error == "function")) {
        error.lastPosition = lastPosition;
        error.values = values;
      }
      throw error;
    } finally {
      sequentialMode = false;
      clearSource();
    }
  }
};
var nestedDecodeErrors = /* @__PURE__ */ new WeakSet();
var arrayAllocationBudget;
function checkedRead() {
  try {
    arrayAllocationBudget = srcEnd - position;
    let result = read();
    if (bundledStrings) {
      if (position >= bundledStrings.postBundlePosition)
        throw new Error("Unexpected bundle position");
      position = bundledStrings.postBundlePosition;
      bundledStrings = null;
    }
    if (position == srcEnd) {
      currentStructures = null;
      src = null;
      if (referenceMap)
        referenceMap = null;
    } else if (position > srcEnd) {
      let error = new Error("Unexpected end of CBOR data");
      error.incomplete = true;
      throw error;
    } else if (!sequentialMode) {
      throw new Error("Data read, but end of buffer not reached");
    }
    return result;
  } catch (error) {
    clearSource();
    if (nestedDecodeErrors.has(error)) {
      if (error.incomplete)
        error.incomplete = false;
    } else if (error instanceof RangeError && position + 8 > srcEnd || error && typeof error.message == "string" && error.message.startsWith("Unexpected end of buffer")) {
      error.incomplete = true;
    }
    throw error;
  }
}
function readBreak() {
  if (position < srcEnd && src[position] === 255) {
    position++;
    return true;
  }
  return false;
}
function endOfCBORError(neededEnd) {
  let error = new Error("Unexpected end of CBOR data");
  error.incomplete = true;
  if (neededEnd)
    error.neededEnd = neededEnd;
  return error;
}
function read() {
  if (!(position < srcEnd)) throw endOfCBORError();
  let token = src[position++];
  let majorType = token >> 5;
  token = token & 31;
  if (token > 23) {
    switch (token) {
      case 24:
        if (position >= srcEnd) throw endOfCBORError();
        token = src[position++];
        break;
      case 25:
        if (majorType == 7) {
          return getFloat16();
        }
        token = dataView.getUint16(position);
        position += 2;
        break;
      case 26:
        if (majorType == 7) {
          let value = dataView.getFloat32(position);
          if (currentDecoder.useFloat32 > 2) {
            let multiplier = mult10[(src[position] & 127) << 1 | src[position + 1] >> 7];
            position += 4;
            return (multiplier * value + (value > 0 ? 0.5 : -0.5) >> 0) / multiplier;
          }
          position += 4;
          return value;
        }
        token = dataView.getUint32(position);
        position += 4;
        if (majorType === 1) return -1 - token;
        break;
      case 27:
        if (majorType == 7) {
          let value = dataView.getFloat64(position);
          position += 8;
          return value;
        }
        if (majorType > 1) {
          if (dataView.getUint32(position) > 0)
            throw new Error("JavaScript does not support arrays, maps, or strings with length over 4294967295");
          token = dataView.getUint32(position + 4);
        } else if (currentDecoder.int64AsNumber) {
          token = dataView.getUint32(position) * 4294967296;
          token += dataView.getUint32(position + 4);
          position += 8;
          if (majorType === 1) return -1 - token;
          break;
        } else token = dataView.getBigUint64(position);
        position += 8;
        break;
      case 31:
        switch (majorType) {
          case 2:
          // byte string
          case 3:
            throw new Error("Indefinite length not supported for byte or text strings");
          case 4:
            let array = [];
            let i = 0;
            while (!readBreak()) {
              if (i >= maxArraySize) throw new Error(`Array length exceeds ${maxArraySize}`);
              array[i++] = read();
            }
            return majorType == 4 ? array : majorType == 3 ? array.join("") : Buffer.concat(array);
          case 5:
            let key;
            if (currentDecoder.mapsAsObjects) {
              let object = {};
              let i2 = 0;
              if (currentDecoder.keyMap) {
                while (!readBreak()) {
                  key = read();
                  if (i2++ >= objectSizeLimit) throw new Error(`Property count exceeds ${objectSizeLimit}`);
                  object[safeKey(currentDecoder.decodeKey(key))] = read();
                }
              } else {
                while (!readBreak()) {
                  key = read();
                  if (i2++ >= objectSizeLimit) throw new Error(`Property count exceeds ${objectSizeLimit}`);
                  object[safeKey(key)] = read();
                }
              }
              return object;
            } else {
              if (restoreMapsAsObject) {
                currentDecoder.mapsAsObjects = true;
                restoreMapsAsObject = false;
              }
              let map = /* @__PURE__ */ new Map();
              if (currentDecoder.keyMap) {
                let i2 = 0;
                while (!readBreak()) {
                  key = read();
                  if (i2++ >= maxMapSize) {
                    throw new Error(`Map size exceeds ${maxMapSize}`);
                  }
                  map.set(currentDecoder.decodeKey(key), read());
                }
              } else {
                let i2 = 0;
                while (!readBreak()) {
                  key = read();
                  if (i2++ >= maxMapSize) {
                    throw new Error(`Map size exceeds ${maxMapSize}`);
                  }
                  map.set(key, read());
                }
              }
              return map;
            }
          case 7:
            throw new Error("Unexpected break stop code outside of an indefinite-length item");
          default:
            throw new Error("Invalid major type for indefinite length " + majorType);
        }
      default:
        throw new Error("Unknown token " + token);
    }
  }
  switch (majorType) {
    case 0:
      return token;
    case 1:
      return ~token;
    case 2:
      if (token > srcEnd - position) throw endOfCBORError(position + token);
      return readBin(token);
    case 3:
      if (srcStringEnd >= position) {
        return srcString.slice(position - srcStringStart, (position += token) - srcStringStart);
      }
      if (token > srcEnd - position) throw endOfCBORError(position + token);
      if (srcStringEnd == 0 && srcEnd < 140 && token < 32) {
        let string = token < 16 ? shortStringInJS(token) : longStringInJS(token);
        if (string != null)
          return string;
      }
      return readFixedString(token);
    case 4:
      if (token > maxArraySize) throw new Error(`Array length exceeds ${maxArraySize}`);
      if (token > srcEnd - position || (arrayAllocationBudget -= token) < 0) throw endOfCBORError(position + token);
      let array = new Array(token);
      for (let i = 0; i < token; i++) array[i] = read();
      return array;
    case 5:
      if (currentDecoder.mapsAsObjects) {
        if (token > objectSizeLimit) throw new Error(`Property count exceeds ${objectSizeLimit}`);
        if (token > (srcEnd - position) / 2) throw endOfCBORError(position + 2 * token);
        let object = {};
        if (currentDecoder.keyMap) for (let i = 0; i < token; i++) object[safeKey(currentDecoder.decodeKey(read()))] = read();
        else for (let i = 0; i < token; i++) object[safeKey(read())] = read();
        return object;
      } else {
        if (restoreMapsAsObject) {
          currentDecoder.mapsAsObjects = true;
          restoreMapsAsObject = false;
        }
        if (token > maxMapSize) throw new Error(`Map size exceeds ${maxMapSize}`);
        if (token > (srcEnd - position) / 2) throw endOfCBORError(position + 2 * token);
        let map = /* @__PURE__ */ new Map();
        if (currentDecoder.keyMap) for (let i = 0; i < token; i++) map.set(currentDecoder.decodeKey(read()), read());
        else for (let i = 0; i < token; i++) map.set(read(), read());
        return map;
      }
    case 6:
      if (token >= BUNDLED_STRINGS_ID) {
        let structure = currentStructures[token & 8191];
        if (structure) {
          if (!structure.read) structure.read = createStructureReader(structure);
          return structure.read();
        }
        if (token < 65536) {
          if (token == RECORD_INLINE_ID) {
            let length = readJustLength();
            let id = read();
            let structure2 = read();
            recordDefinition(id, structure2);
            let object = {};
            if (currentDecoder.keyMap) for (let i = 2; i < length; i++) {
              let key = currentDecoder.decodeKey(structure2[i - 2]);
              object[safeKey(key)] = read();
            }
            else for (let i = 2; i < length; i++) {
              let key = structure2[i - 2];
              object[safeKey(key)] = read();
            }
            return object;
          } else if (token == RECORD_DEFINITIONS_ID) {
            let length = readJustLength();
            let id = read();
            for (let i = 2; i < length; i++) {
              recordDefinition(id++, read());
            }
            return read();
          } else if (token == BUNDLED_STRINGS_ID) {
            return readBundleExt();
          }
          if (currentDecoder.getShared) {
            loadShared();
            structure = currentStructures[token & 8191];
            if (structure) {
              if (!structure.read)
                structure.read = createStructureReader(structure);
              return structure.read();
            }
          }
        }
      }
      let extension = currentExtensions[token];
      if (extension) {
        if (extension.handlesRead)
          return extension(read);
        else
          return extension(read());
      } else {
        let input = read();
        for (let i = 0; i < currentExtensionRanges.length; i++) {
          let value = currentExtensionRanges[i](token, input);
          if (value !== void 0)
            return value;
        }
        return new Tag(input, token);
      }
    case 7:
      switch (token) {
        case 20:
          return false;
        case 21:
          return true;
        case 22:
          return null;
        case 23:
          return;
        // undefined
        case 31:
        default:
          let packedValue = (packedValues || getPackedValues())[token];
          if (packedValue !== void 0)
            return packedValue;
          throw new Error("Unknown token " + token);
      }
    default:
      if (isNaN(token)) throw endOfCBORError();
      throw new Error("Unknown CBOR token " + token);
  }
}
var validName = /^[a-zA-Z_$][a-zA-Z\d_$]*$/;
function createStructureReader(structure) {
  if (!structure) throw new Error("Structure is required in record definition");
  function readObject() {
    let length = src[position++];
    length = length & 31;
    if (length > 23) {
      switch (length) {
        case 24:
          length = src[position++];
          break;
        case 25:
          length = dataView.getUint16(position);
          position += 2;
          break;
        case 26:
          length = dataView.getUint32(position);
          position += 4;
          break;
        default:
          throw new Error("Expected array header, but got " + src[position - 1]);
      }
    }
    let compiledReader = this.compiledReader;
    while (compiledReader) {
      if (compiledReader.propertyCount === length)
        return compiledReader(read);
      compiledReader = compiledReader.next;
    }
    if (this.slowReads++ >= inlineObjectReadThreshold) {
      let array = this.length == length ? this : this.slice(0, length);
      compiledReader = currentDecoder.keyMap ? new Function("r", "return {" + array.map((k) => currentDecoder.decodeKey(k)).map((k) => validName.test(k) ? safeKey(k) + ":r()" : "[" + JSON.stringify(k) + "]:r()").join(",") + "}") : new Function("r", "return {" + array.map((key) => validName.test(key) ? safeKey(key) + ":r()" : "[" + JSON.stringify(key) + "]:r()").join(",") + "}");
      if (this.compiledReader)
        compiledReader.next = this.compiledReader;
      compiledReader.propertyCount = length;
      this.compiledReader = compiledReader;
      return compiledReader(read);
    }
    let object = {};
    if (currentDecoder.keyMap) for (let i = 0; i < length; i++) object[safeKey(currentDecoder.decodeKey(this[i]))] = read();
    else for (let i = 0; i < length; i++) {
      object[safeKey(this[i])] = read();
    }
    return object;
  }
  structure.slowReads = 0;
  return readObject;
}
function safeKey(key) {
  if (typeof key === "string") return key === "__proto__" ? "__proto_" : key;
  if (typeof key === "number" || typeof key === "boolean" || typeof key === "bigint") return key.toString();
  if (key == null) return key + "";
  throw new Error("Invalid property name type " + typeof key);
}
var readFixedString = readStringJS;
var readString8 = readStringJS;
var readString16 = readStringJS;
var readString32 = readStringJS;
var isNativeAccelerationEnabled = false;
function setExtractor(extractStrings) {
  isNativeAccelerationEnabled = true;
  readFixedString = readString(1);
  readString8 = readString(2);
  readString16 = readString(3);
  readString32 = readString(5);
  function readString(headerLength) {
    return function readString2(length) {
      let string = strings[stringPosition++];
      if (string == null) {
        if (bundledStrings)
          return readStringJS(length);
        let extraction = extractStrings(position, srcEnd, length, src);
        if (typeof extraction == "string") {
          string = extraction;
          strings = EMPTY_ARRAY;
        } else {
          strings = extraction;
          stringPosition = 1;
          srcStringEnd = 1;
          string = strings[0];
          if (string === void 0)
            throw new Error("Unexpected end of buffer");
        }
      }
      let srcStringLength = string.length;
      if (srcStringLength <= length) {
        position += length;
        return string;
      }
      srcString = string;
      srcStringStart = position;
      srcStringEnd = position + srcStringLength;
      position += length;
      return string.slice(0, length);
    };
  }
}
function readStringJS(length) {
  let result;
  if (length < 16) {
    if (result = shortStringInJS(length))
      return result;
  }
  if (length > 64 && decoder)
    return decoder.decode(src.subarray(position, position += length));
  const end = position + length;
  const units = [];
  result = "";
  while (position < end) {
    const byte1 = src[position++];
    if ((byte1 & 128) === 0) {
      units.push(byte1);
    } else if ((byte1 & 224) === 192) {
      if (byte1 < 194 || position >= end || (src[position] & 192) !== 128) {
        units.push(65533);
      } else {
        const byte2 = src[position++] & 63;
        units.push((byte1 & 31) << 6 | byte2);
      }
    } else if ((byte1 & 240) === 224) {
      const byte2 = position < end ? src[position] : 0;
      if (position >= end || (byte2 & 192) !== 128 || byte1 === 224 && byte2 < 160 || byte1 === 237 && byte2 >= 160) {
        units.push(65533);
      } else {
        position++;
        if (position >= end || (src[position] & 192) !== 128) {
          units.push(65533);
        } else {
          const byte3 = src[position++] & 63;
          units.push((byte1 & 31) << 12 | (byte2 & 63) << 6 | byte3);
        }
      }
    } else if ((byte1 & 248) === 240) {
      const byte2 = position < end ? src[position] : 0;
      if (byte1 > 244 || position >= end || (byte2 & 192) !== 128 || byte1 === 240 && byte2 < 144 || byte1 === 244 && byte2 >= 144) {
        units.push(65533);
      } else {
        position++;
        if (position >= end || (src[position] & 192) !== 128) {
          units.push(65533);
        } else {
          const byte3 = src[position++] & 63;
          if (position >= end || (src[position] & 192) !== 128) {
            units.push(65533);
          } else {
            const byte4 = src[position++] & 63;
            let unit = (byte1 & 7) << 18 | (byte2 & 63) << 12 | byte3 << 6 | byte4;
            unit -= 65536;
            units.push(unit >>> 10 & 1023 | 55296);
            units.push(56320 | unit & 1023);
          }
        }
      }
    } else {
      units.push(65533);
    }
    if (units.length >= 4096) {
      result += fromCharCode.apply(String, units);
      units.length = 0;
    }
  }
  if (units.length > 0) {
    result += fromCharCode.apply(String, units);
  }
  return result;
}
var fromCharCode = String.fromCharCode;
function longStringInJS(length) {
  let start = position;
  let bytes = new Array(length);
  for (let i = 0; i < length; i++) {
    const byte = src[position++];
    if ((byte & 128) > 0) {
      position = start;
      return;
    }
    bytes[i] = byte;
  }
  return fromCharCode.apply(String, bytes);
}
function shortStringInJS(length) {
  if (length < 4) {
    if (length < 2) {
      if (length === 0)
        return "";
      else {
        let a = src[position++];
        if ((a & 128) > 1) {
          position -= 1;
          return;
        }
        return fromCharCode(a);
      }
    } else {
      let a = src[position++];
      let b = src[position++];
      if ((a & 128) > 0 || (b & 128) > 0) {
        position -= 2;
        return;
      }
      if (length < 3)
        return fromCharCode(a, b);
      let c = src[position++];
      if ((c & 128) > 0) {
        position -= 3;
        return;
      }
      return fromCharCode(a, b, c);
    }
  } else {
    let a = src[position++];
    let b = src[position++];
    let c = src[position++];
    let d = src[position++];
    if ((a & 128) > 0 || (b & 128) > 0 || (c & 128) > 0 || (d & 128) > 0) {
      position -= 4;
      return;
    }
    if (length < 6) {
      if (length === 4)
        return fromCharCode(a, b, c, d);
      else {
        let e = src[position++];
        if ((e & 128) > 0) {
          position -= 5;
          return;
        }
        return fromCharCode(a, b, c, d, e);
      }
    } else if (length < 8) {
      let e = src[position++];
      let f = src[position++];
      if ((e & 128) > 0 || (f & 128) > 0) {
        position -= 6;
        return;
      }
      if (length < 7)
        return fromCharCode(a, b, c, d, e, f);
      let g = src[position++];
      if ((g & 128) > 0) {
        position -= 7;
        return;
      }
      return fromCharCode(a, b, c, d, e, f, g);
    } else {
      let e = src[position++];
      let f = src[position++];
      let g = src[position++];
      let h = src[position++];
      if ((e & 128) > 0 || (f & 128) > 0 || (g & 128) > 0 || (h & 128) > 0) {
        position -= 8;
        return;
      }
      if (length < 10) {
        if (length === 8)
          return fromCharCode(a, b, c, d, e, f, g, h);
        else {
          let i = src[position++];
          if ((i & 128) > 0) {
            position -= 9;
            return;
          }
          return fromCharCode(a, b, c, d, e, f, g, h, i);
        }
      } else if (length < 12) {
        let i = src[position++];
        let j = src[position++];
        if ((i & 128) > 0 || (j & 128) > 0) {
          position -= 10;
          return;
        }
        if (length < 11)
          return fromCharCode(a, b, c, d, e, f, g, h, i, j);
        let k = src[position++];
        if ((k & 128) > 0) {
          position -= 11;
          return;
        }
        return fromCharCode(a, b, c, d, e, f, g, h, i, j, k);
      } else {
        let i = src[position++];
        let j = src[position++];
        let k = src[position++];
        let l = src[position++];
        if ((i & 128) > 0 || (j & 128) > 0 || (k & 128) > 0 || (l & 128) > 0) {
          position -= 12;
          return;
        }
        if (length < 14) {
          if (length === 12)
            return fromCharCode(a, b, c, d, e, f, g, h, i, j, k, l);
          else {
            let m = src[position++];
            if ((m & 128) > 0) {
              position -= 13;
              return;
            }
            return fromCharCode(a, b, c, d, e, f, g, h, i, j, k, l, m);
          }
        } else {
          let m = src[position++];
          let n = src[position++];
          if ((m & 128) > 0 || (n & 128) > 0) {
            position -= 14;
            return;
          }
          if (length < 15)
            return fromCharCode(a, b, c, d, e, f, g, h, i, j, k, l, m, n);
          let o = src[position++];
          if ((o & 128) > 0) {
            position -= 15;
            return;
          }
          return fromCharCode(a, b, c, d, e, f, g, h, i, j, k, l, m, n, o);
        }
      }
    }
  }
}
function readBin(length) {
  return currentDecoder.copyBuffers ? (
    // specifically use the copying slice (not the node one)
    Uint8Array.prototype.slice.call(src, position, position += length)
  ) : src.subarray(position, position += length);
}
var f32Array = new Float32Array(1);
var u8Array = new Uint8Array(f32Array.buffer, 0, 4);
function getFloat16() {
  let byte0 = src[position++];
  let byte1 = src[position++];
  let exponent = (byte0 & 127) >> 2;
  if (exponent === 31) {
    if (byte1 || byte0 & 3)
      return NaN;
    return byte0 & 128 ? -Infinity : Infinity;
  }
  if (exponent === 0) {
    let abs = ((byte0 & 3) << 8 | byte1) / (1 << 24);
    return byte0 & 128 ? -abs : abs;
  }
  u8Array[3] = byte0 & 128 | // sign bit
  (exponent >> 1) + 56;
  u8Array[2] = (byte0 & 7) << 5 | // last exponent bit and first two mantissa bits
  byte1 >> 3;
  u8Array[1] = byte1 << 5;
  u8Array[0] = 0;
  return f32Array[0];
}
var keyCache = new Array(4096);
var Tag = class {
  constructor(value, tag) {
    this.value = value;
    this.tag = tag;
  }
};
currentExtensions[0] = (dateString) => {
  return new Date(dateString);
};
currentExtensions[1] = (epochSec) => {
  return new Date(Math.round(epochSec * 1e3));
};
currentExtensions[2] = (buffer) => {
  let value = BigInt(0);
  for (let i = 0, l = buffer.byteLength; i < l; i++) {
    value = BigInt(buffer[i]) + (value << BigInt(8));
  }
  return value;
};
currentExtensions[3] = (buffer) => {
  return BigInt(-1) - currentExtensions[2](buffer);
};
currentExtensions[4] = (fraction) => {
  return +(fraction[1] + "e" + fraction[0]);
};
currentExtensions[5] = (fraction) => {
  return fraction[1] * Math.exp(fraction[0] * Math.log(2));
};
var recordDefinition = (id, structure) => {
  id = id - 57344;
  let existingStructure = currentStructures[id];
  if (existingStructure && existingStructure.isShared) {
    (currentStructures.restoreStructures || (currentStructures.restoreStructures = []))[id] = existingStructure;
  }
  currentStructures[id] = structure;
  structure.read = createStructureReader(structure);
};
currentExtensions[LEGACY_RECORD_INLINE_ID] = (data) => {
  let length = data.length;
  let structure = data[1];
  recordDefinition(data[0], structure);
  let object = {};
  for (let i = 2; i < length; i++) {
    let key = structure[i - 2];
    object[safeKey(key)] = data[i];
  }
  return object;
};
var legacyRecordDefinition = currentExtensions[LEGACY_RECORD_INLINE_ID];
currentExtensions[14] = (value) => {
  if (bundledStrings)
    return bundledStrings[0].slice(bundledStrings.position0, bundledStrings.position0 += value);
  return new Tag(value, 14);
};
currentExtensions[15] = (value) => {
  if (bundledStrings)
    return bundledStrings[1].slice(bundledStrings.position1, bundledStrings.position1 += value);
  return new Tag(value, 15);
};
var glbl = { Error, RegExp };
currentExtensions[27] = (data) => {
  return (glbl[data[0]] || Error)(data[1], data[2]);
};
var packedTable = (read2) => {
  if (!(position < srcEnd)) throw endOfCBORError();
  if (src[position++] != 132)
    throw new Error("Packed values structure must be followed by a 4 element array");
  let newPackedValues = read2();
  if (!Array.isArray(newPackedValues) || !newPackedValues.length)
    throw new Error("Packed values structure must be followed by a 4 element array");
  packedValues = packedValues ? newPackedValues.concat(packedValues.slice(newPackedValues.length)) : newPackedValues;
  packedValues.prefixes = read2();
  packedValues.suffixes = read2();
  return read2();
};
packedTable.handlesRead = true;
currentExtensions[51] = packedTable;
currentExtensions[PACKED_REFERENCE_TAG_ID] = (data) => {
  if (!packedValues) {
    if (currentDecoder.getShared)
      loadShared();
    else
      return new Tag(data, PACKED_REFERENCE_TAG_ID);
  }
  if (typeof data == "number")
    return packedValues[16 + (data >= 0 ? 2 * data : -2 * data - 1)];
  throw new Error("No support for non-integer packed references yet");
};
currentExtensions[28] = (read2) => {
  if (!referenceMap) {
    referenceMap = /* @__PURE__ */ new Map();
    referenceMap.id = 0;
  }
  let id = referenceMap.id++;
  let startingPosition = position;
  let token = src[position];
  let target2;
  if (token >> 5 == 4)
    target2 = [];
  else
    target2 = {};
  let refEntry = { target: target2 };
  referenceMap.set(id, refEntry);
  let targetProperties = read2();
  if (refEntry.used) {
    if (Object.getPrototypeOf(target2) !== Object.getPrototypeOf(targetProperties)) {
      position = startingPosition;
      target2 = targetProperties;
      referenceMap.set(id, { target: target2 });
      targetProperties = read2();
    }
    return Object.assign(target2, targetProperties);
  }
  refEntry.target = targetProperties;
  return targetProperties;
};
currentExtensions[28].handlesRead = true;
currentExtensions[29] = (id) => {
  let refEntry = referenceMap.get(id);
  refEntry.used = true;
  return refEntry.target;
};
currentExtensions[258] = (array) => new Set(array);
(currentExtensions[259] = (read2) => {
  let decoder2 = currentDecoder;
  if (decoder2.mapsAsObjects) {
    decoder2.mapsAsObjects = false;
    restoreMapsAsObject = true;
    try {
      return read2();
    } finally {
      if (restoreMapsAsObject) {
        decoder2.mapsAsObjects = true;
        restoreMapsAsObject = false;
      }
    }
  }
  return read2();
}).handlesRead = true;
function combine(a, b) {
  if (typeof a === "string")
    return a + b;
  if (a instanceof Array)
    return a.concat(b);
  return Object.assign({}, a, b);
}
function getPackedValues() {
  if (!packedValues) {
    if (currentDecoder.getShared)
      loadShared();
    else
      throw new Error("No packed values available");
  }
  return packedValues;
}
var SHARED_DATA_TAG_ID = 1399353956;
currentExtensionRanges.push((tag, input) => {
  if (tag >= 225 && tag <= 255)
    return combine(getPackedValues().prefixes[tag - 224], input);
  if (tag >= 28704 && tag <= 32767)
    return combine(getPackedValues().prefixes[tag - 28672], input);
  if (tag >= 1879052288 && tag <= 2147483647)
    return combine(getPackedValues().prefixes[tag - 1879048192], input);
  if (tag >= 216 && tag <= 223)
    return combine(input, getPackedValues().suffixes[tag - 216]);
  if (tag >= 27647 && tag <= 28671)
    return combine(input, getPackedValues().suffixes[tag - 27639]);
  if (tag >= 1811940352 && tag <= 1879048191)
    return combine(input, getPackedValues().suffixes[tag - 1811939328]);
  if (tag == SHARED_DATA_TAG_ID) {
    return {
      packedValues,
      structures: currentStructures.slice(0),
      version: input
    };
  }
  if (tag == 55799)
    return input;
});
var isLittleEndianMachine = new Uint8Array(new Uint16Array([1]).buffer)[0] == 1;
var typedArrays = [
  Uint8Array,
  Uint8ClampedArray,
  Uint16Array,
  Uint32Array,
  typeof BigUint64Array == "undefined" ? { name: "BigUint64Array" } : BigUint64Array,
  Int8Array,
  Int16Array,
  Int32Array,
  typeof BigInt64Array == "undefined" ? { name: "BigInt64Array" } : BigInt64Array,
  Float32Array,
  Float64Array
];
var typedArrayTags = [64, 68, 69, 70, 71, 72, 77, 78, 79, 85, 86];
for (let i = 0; i < typedArrays.length; i++) {
  registerTypedArray(typedArrays[i], typedArrayTags[i]);
}
function registerTypedArray(TypedArray, tag) {
  let dvMethod = "get" + TypedArray.name.slice(0, -5);
  let bytesPerElement;
  if (typeof TypedArray === "function")
    bytesPerElement = TypedArray.BYTES_PER_ELEMENT;
  else
    TypedArray = null;
  for (let littleEndian = 0; littleEndian < 2; littleEndian++) {
    if (!littleEndian && bytesPerElement == 1)
      continue;
    let sizeShift = bytesPerElement == 2 ? 1 : bytesPerElement == 4 ? 2 : bytesPerElement == 8 ? 3 : 0;
    currentExtensions[littleEndian ? tag : tag - 4] = bytesPerElement == 1 || littleEndian == isLittleEndianMachine ? (buffer) => {
      if (!TypedArray)
        throw new Error("Could not find typed array for code " + tag);
      if (!currentDecoder.copyBuffers) {
        if (bytesPerElement === 1 || bytesPerElement === 2 && !(buffer.byteOffset & 1) || bytesPerElement === 4 && !(buffer.byteOffset & 3) || bytesPerElement === 8 && !(buffer.byteOffset & 7))
          return new TypedArray(buffer.buffer, buffer.byteOffset, buffer.byteLength >> sizeShift);
      }
      return new TypedArray(Uint8Array.prototype.slice.call(buffer, 0).buffer);
    } : (buffer) => {
      if (!TypedArray)
        throw new Error("Could not find typed array for code " + tag);
      let dv = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);
      let elements = buffer.length >> sizeShift;
      let ta = new TypedArray(elements);
      let method = dv[dvMethod];
      for (let i = 0; i < elements; i++) {
        ta[i] = method.call(dv, i << sizeShift, littleEndian);
      }
      return ta;
    };
  }
}
function readBundleExt() {
  let length = readJustLength();
  let bundlePosition = position + read();
  for (let i = 2; i < length; i++) {
    let bundleLength = readJustLength();
    position += bundleLength;
  }
  let dataPosition = position;
  position = bundlePosition;
  bundledStrings = [readStringJS(readJustLength()), readStringJS(readJustLength())];
  bundledStrings.position0 = 0;
  bundledStrings.position1 = 0;
  bundledStrings.postBundlePosition = position;
  position = dataPosition;
  return read();
}
function readJustLength() {
  if (!(position < srcEnd)) throw endOfCBORError();
  let token = src[position++] & 31;
  if (token > 23) {
    switch (token) {
      case 24:
        if (position >= srcEnd) throw endOfCBORError();
        token = src[position++];
        break;
      case 25:
        if (position + 2 > srcEnd) throw endOfCBORError();
        token = dataView.getUint16(position);
        position += 2;
        break;
      case 26:
        if (position + 4 > srcEnd) throw endOfCBORError();
        token = dataView.getUint32(position);
        position += 4;
        break;
    }
  }
  return token;
}
function loadShared() {
  if (currentDecoder.getShared) {
    let sharedData = saveState(() => {
      src = null;
      return currentDecoder.getShared();
    }) || {};
    let updatedStructures = sharedData.structures || [];
    currentDecoder.sharedVersion = sharedData.version;
    packedValues = currentDecoder.sharedValues = sharedData.packedValues;
    if (currentStructures === true)
      currentDecoder.structures = currentStructures = updatedStructures;
    else
      currentStructures.splice.apply(currentStructures, [0, updatedStructures.length].concat(updatedStructures));
  }
}
function saveState(callback) {
  let savedFragmentEnd = fragmentEnd;
  let savedFragmentReader = fragmentReadString;
  let savedReadFixedString = readFixedString;
  let savedSrcEnd = srcEnd;
  let savedPosition = position;
  let savedStringPosition = stringPosition;
  let savedSrcStringStart = srcStringStart;
  let savedSrcStringEnd = srcStringEnd;
  let savedSrcString = srcString;
  let savedStrings = strings;
  let savedReferenceMap = referenceMap;
  let savedBundledStrings = bundledStrings;
  let savedPackedValues = packedValues;
  let savedSrc = new Uint8Array(src.slice(0, srcEnd));
  let savedStructures = currentStructures;
  let savedDecoder = currentDecoder;
  let savedSequentialMode = sequentialMode;
  let savedRestoreMapsAsObject = restoreMapsAsObject;
  let savedArrayAllocationBudget = arrayAllocationBudget;
  fragmentEnd = 0;
  if (fragmentReadString) readFixedString = fragmentReadString;
  fragmentReadString = null;
  restoreMapsAsObject = false;
  try {
    return callback();
  } catch (error) {
    if (error && (typeof error == "object" || typeof error == "function"))
      nestedDecodeErrors.add(error);
    throw error;
  } finally {
    fragmentEnd = savedFragmentEnd;
    fragmentReadString = savedFragmentReader;
    readFixedString = savedReadFixedString;
    srcEnd = savedSrcEnd;
    position = savedPosition;
    stringPosition = savedStringPosition;
    srcStringStart = savedSrcStringStart;
    srcStringEnd = savedSrcStringEnd;
    srcString = savedSrcString;
    strings = savedStrings;
    referenceMap = savedReferenceMap;
    bundledStrings = savedBundledStrings;
    packedValues = savedPackedValues;
    src = savedSrc;
    sequentialMode = savedSequentialMode;
    currentStructures = savedStructures;
    currentDecoder = savedDecoder;
    restoreMapsAsObject = savedRestoreMapsAsObject;
    arrayAllocationBudget = savedArrayAllocationBudget;
    dataView = new DataView(src.buffer, src.byteOffset, src.byteLength);
  }
}
function clearSource() {
  src = null;
  referenceMap = null;
  currentStructures = null;
}
var fragmentEnd = 0;
var fragmentReadString;
var builtinScanTags = /* @__PURE__ */ new Map([[LEGACY_RECORD_INLINE_ID, legacyRecordDefinition], [259, currentExtensions[259]]]);
var mult10 = new Array(147);
for (let i = 0; i < 256; i++) {
  mult10[i] = +("1e" + Math.floor(45.15 - i * 0.30103));
}
var defaultDecoder = new Decoder({ useRecords: false });
var decode = defaultDecoder.decode;
var decodeMultiple = defaultDecoder.decodeMultiple;
var FLOAT32_OPTIONS = {
  NEVER: 0,
  ALWAYS: 1,
  DECIMAL_ROUND: 3,
  DECIMAL_FIT: 4
};

// node_modules/.bun/cbor-x@1.6.9/node_modules/cbor-x/encode.js
var textEncoder;
try {
  textEncoder = new TextEncoder();
} catch (error) {
}
var extensions;
var extensionClasses;
var Buffer2 = typeof globalThis === "object" && globalThis.Buffer;
var hasNodeBuffer = typeof Buffer2 !== "undefined";
var ByteArrayAllocate = hasNodeBuffer ? Buffer2.allocUnsafeSlow : Uint8Array;
var ByteArray = hasNodeBuffer ? Buffer2 : Uint8Array;
var MAX_STRUCTURES = 256;
var MAX_BUFFER_SIZE = hasNodeBuffer ? 4294967296 : 2144337920;
var throwOnIterable;
var target;
var targetView;
var position2 = 0;
var safeEnd;
var bundledStrings2 = null;
var MAX_BUNDLE_SIZE = 61440;
var hasNonLatin = /[\u0080-\uFFFF]/;
var RECORD_SYMBOL = /* @__PURE__ */ Symbol("record-id");
var Encoder = class extends Decoder {
  constructor(options) {
    super(options);
    this.offset = 0;
    let typeBuffer;
    let start;
    let sharedStructures;
    let hasSharedUpdate;
    let structures;
    let referenceMap2;
    options = options || {};
    let encodeUtf8 = ByteArray.prototype.utf8Write ? function(string, position3) {
      return target.utf8Write(string, position3, target.byteLength - position3);
    } : textEncoder && textEncoder.encodeInto ? function(string, position3) {
      return textEncoder.encodeInto(string, target.subarray(position3)).written;
    } : false;
    let encoder = this;
    let hasSharedStructures = options.structures || options.saveStructures;
    let maxSharedStructures = options.maxSharedStructures;
    if (maxSharedStructures == null)
      maxSharedStructures = hasSharedStructures ? 128 : 0;
    if (maxSharedStructures > 8190)
      throw new Error("Maximum maxSharedStructure is 8190");
    let isSequential = options.sequential;
    if (isSequential) {
      maxSharedStructures = 0;
    }
    if (!this.structures)
      this.structures = [];
    if (this.saveStructures)
      this.saveShared = this.saveStructures;
    let samplingPackedValues, packedObjectMap2, sharedValues = options.sharedValues;
    let sharedPackedObjectMap2;
    if (sharedValues) {
      sharedPackedObjectMap2 = /* @__PURE__ */ Object.create(null);
      for (let i = 0, l = sharedValues.length; i < l; i++) {
        sharedPackedObjectMap2[sharedValues[i]] = i;
      }
    }
    let recordIdsToRemove = [];
    let transitionsCount = 0;
    let serializationsSinceTransitionRebuild = 0;
    this.mapEncode = function(value, encodeOptions) {
      if (this._keyMap && !this._mapped) {
        switch (value.constructor.name) {
          case "Array":
            value = value.map((r) => this.encodeKeys(r));
            break;
        }
      }
      return this.encode(value, encodeOptions);
    };
    this.encode = function(value, encodeOptions) {
      if (!target) {
        target = new ByteArrayAllocate(8192);
        targetView = new DataView(target.buffer, 0, 8192);
        position2 = 0;
      }
      safeEnd = target.length - 10;
      if (safeEnd - position2 < 2048) {
        target = new ByteArrayAllocate(target.length);
        targetView = new DataView(target.buffer, 0, target.length);
        safeEnd = target.length - 10;
        position2 = 0;
      } else if (encodeOptions === REUSE_BUFFER_MODE)
        position2 = position2 + 7 & 2147483640;
      start = position2;
      if (encoder.useSelfDescribedHeader) {
        targetView.setUint32(position2, 3654940416);
        position2 += 3;
      }
      referenceMap2 = encoder.structuredClone ? /* @__PURE__ */ new Map() : null;
      if (encoder.bundleStrings && typeof value !== "string") {
        bundledStrings2 = [];
        bundledStrings2.size = Infinity;
      } else
        bundledStrings2 = null;
      sharedStructures = encoder.structures;
      if (sharedStructures) {
        if (sharedStructures.uninitialized) {
          let sharedData = encoder.getShared() || {};
          encoder.structures = sharedStructures = sharedData.structures || [];
          encoder.sharedVersion = sharedData.version;
          let sharedValues2 = encoder.sharedValues = sharedData.packedValues;
          if (sharedValues2) {
            sharedPackedObjectMap2 = {};
            for (let i = 0, l = sharedValues2.length; i < l; i++)
              sharedPackedObjectMap2[sharedValues2[i]] = i;
          }
        }
        let sharedStructuresLength = sharedStructures.length;
        if (sharedStructuresLength > maxSharedStructures && !isSequential)
          sharedStructuresLength = maxSharedStructures;
        if (!sharedStructures.transitions) {
          sharedStructures.transitions = /* @__PURE__ */ Object.create(null);
          for (let i = 0; i < sharedStructuresLength; i++) {
            let keys = sharedStructures[i];
            if (!keys)
              continue;
            let nextTransition, transition = sharedStructures.transitions;
            for (let j = 0, l = keys.length; j < l; j++) {
              if (transition[RECORD_SYMBOL] === void 0)
                transition[RECORD_SYMBOL] = i;
              let key = keys[j];
              nextTransition = transition[key];
              if (!nextTransition) {
                nextTransition = transition[key] = /* @__PURE__ */ Object.create(null);
              }
              transition = nextTransition;
            }
            transition[RECORD_SYMBOL] = i | 1048576;
          }
        }
        if (!isSequential)
          sharedStructures.nextId = sharedStructuresLength;
      }
      if (hasSharedUpdate)
        hasSharedUpdate = false;
      structures = sharedStructures || [];
      packedObjectMap2 = sharedPackedObjectMap2;
      if (options.pack) {
        let packedValues2 = /* @__PURE__ */ new Map();
        packedValues2.values = [];
        packedValues2.encoder = encoder;
        packedValues2.maxValues = options.maxPrivatePackedValues || (sharedPackedObjectMap2 ? 16 : Infinity);
        packedValues2.objectMap = sharedPackedObjectMap2 || false;
        packedValues2.samplingPackedValues = samplingPackedValues;
        findRepetitiveStrings(value, packedValues2);
        if (packedValues2.values.length > 0) {
          target[position2++] = 216;
          target[position2++] = 51;
          writeArrayHeader(4);
          let valuesArray = packedValues2.values;
          encode2(valuesArray);
          writeArrayHeader(0);
          writeArrayHeader(0);
          packedObjectMap2 = Object.create(sharedPackedObjectMap2 || null);
          for (let i = 0, l = valuesArray.length; i < l; i++) {
            packedObjectMap2[valuesArray[i]] = i;
          }
        }
      }
      throwOnIterable = encodeOptions & THROW_ON_ITERABLE;
      try {
        if (throwOnIterable)
          return;
        encode2(value);
        if (bundledStrings2 && bundledStrings2.position) {
          writeBundles(start, encode2);
        }
        encoder.offset = position2;
        if (referenceMap2 && referenceMap2.idsToInsert) {
          position2 += referenceMap2.idsToInsert.length * 2;
          if (position2 > safeEnd)
            makeRoom(position2);
          encoder.offset = position2;
          let serialized = insertIds(target.subarray(start, position2), referenceMap2.idsToInsert);
          referenceMap2 = null;
          return serialized;
        }
        if (encodeOptions & REUSE_BUFFER_MODE) {
          target.start = start;
          target.end = position2;
          return target;
        }
        return target.subarray(start, position2);
      } finally {
        if (sharedStructures) {
          if (serializationsSinceTransitionRebuild < 10)
            serializationsSinceTransitionRebuild++;
          if (sharedStructures.length > maxSharedStructures)
            sharedStructures.length = maxSharedStructures;
          if (transitionsCount > 1e4) {
            sharedStructures.transitions = null;
            serializationsSinceTransitionRebuild = 0;
            transitionsCount = 0;
            if (recordIdsToRemove.length > 0)
              recordIdsToRemove = [];
          } else if (recordIdsToRemove.length > 0 && !isSequential) {
            for (let i = 0, l = recordIdsToRemove.length; i < l; i++) {
              recordIdsToRemove[i][RECORD_SYMBOL] = void 0;
            }
            recordIdsToRemove = [];
          }
        }
        if (hasSharedUpdate && encoder.saveShared) {
          if (encoder.structures.length > maxSharedStructures) {
            encoder.structures = encoder.structures.slice(0, maxSharedStructures);
          }
          let returnBuffer = target.subarray(start, position2);
          if (encoder.updateSharedData() === false)
            return encoder.encode(value);
          return returnBuffer;
        }
        if (encodeOptions & RESET_BUFFER_MODE)
          position2 = start;
      }
    };
    this.findCommonStringsToPack = () => {
      samplingPackedValues = /* @__PURE__ */ new Map();
      if (!sharedPackedObjectMap2)
        sharedPackedObjectMap2 = /* @__PURE__ */ Object.create(null);
      return (options2) => {
        let threshold = options2 && options2.threshold || 4;
        let position3 = this.pack ? options2.maxPrivatePackedValues || 16 : 0;
        if (!sharedValues)
          sharedValues = this.sharedValues = [];
        for (let [key, status] of samplingPackedValues) {
          if (status.count > threshold) {
            sharedPackedObjectMap2[key] = position3++;
            sharedValues.push(key);
            hasSharedUpdate = true;
          }
        }
        while (this.saveShared && this.updateSharedData() === false) {
        }
        samplingPackedValues = null;
      };
    };
    const encode2 = (value) => {
      if (position2 > safeEnd)
        target = makeRoom(position2);
      var type = typeof value;
      var length;
      if (type === "string") {
        if (packedObjectMap2) {
          let packedPosition = packedObjectMap2[value];
          if (packedPosition >= 0) {
            if (packedPosition < 16)
              target[position2++] = packedPosition + 224;
            else {
              target[position2++] = 198;
              if (packedPosition & 1)
                encode2(15 - packedPosition >> 1);
              else
                encode2(packedPosition - 16 >> 1);
            }
            return;
          } else if (samplingPackedValues && !options.pack) {
            let status = samplingPackedValues.get(value);
            if (status)
              status.count++;
            else
              samplingPackedValues.set(value, {
                count: 1
              });
          }
        }
        let strLength = value.length;
        if (bundledStrings2 && strLength >= 4 && strLength < 1024) {
          if ((bundledStrings2.size += strLength) > MAX_BUNDLE_SIZE) {
            let extStart;
            let maxBytes2 = (bundledStrings2[0] ? bundledStrings2[0].length * 3 + bundledStrings2[1].length : 0) + 10;
            if (position2 + maxBytes2 > safeEnd)
              target = makeRoom(position2 + maxBytes2);
            target[position2++] = 217;
            target[position2++] = 223;
            target[position2++] = 249;
            target[position2++] = bundledStrings2.position ? 132 : 130;
            target[position2++] = 26;
            extStart = position2 - start;
            position2 += 4;
            if (bundledStrings2.position) {
              writeBundles(start, encode2);
            }
            bundledStrings2 = ["", ""];
            bundledStrings2.size = 0;
            bundledStrings2.position = extStart;
          }
          let twoByte = hasNonLatin.test(value);
          bundledStrings2[twoByte ? 0 : 1] += value;
          target[position2++] = twoByte ? 206 : 207;
          encode2(strLength);
          return;
        }
        let headerSize;
        if (strLength < 32) {
          headerSize = 1;
        } else if (strLength < 256) {
          headerSize = 2;
        } else if (strLength < 65536) {
          headerSize = 3;
        } else {
          headerSize = 5;
        }
        let maxBytes = strLength * 3;
        if (position2 + maxBytes > safeEnd)
          target = makeRoom(position2 + maxBytes);
        if (strLength < 64 || !encodeUtf8) {
          let i, c1, c2, strPosition = position2 + headerSize;
          for (i = 0; i < strLength; i++) {
            c1 = value.charCodeAt(i);
            if (c1 < 128) {
              target[strPosition++] = c1;
            } else if (c1 < 2048) {
              target[strPosition++] = c1 >> 6 | 192;
              target[strPosition++] = c1 & 63 | 128;
            } else if ((c1 & 64512) === 55296 && ((c2 = value.charCodeAt(i + 1)) & 64512) === 56320) {
              c1 = 65536 + ((c1 & 1023) << 10) + (c2 & 1023);
              i++;
              target[strPosition++] = c1 >> 18 | 240;
              target[strPosition++] = c1 >> 12 & 63 | 128;
              target[strPosition++] = c1 >> 6 & 63 | 128;
              target[strPosition++] = c1 & 63 | 128;
            } else {
              target[strPosition++] = c1 >> 12 | 224;
              target[strPosition++] = c1 >> 6 & 63 | 128;
              target[strPosition++] = c1 & 63 | 128;
            }
          }
          length = strPosition - position2 - headerSize;
        } else {
          length = encodeUtf8(value, position2 + headerSize, maxBytes);
        }
        if (length < 24) {
          target[position2++] = 96 | length;
        } else if (length < 256) {
          if (headerSize < 2) {
            target.copyWithin(position2 + 2, position2 + 1, position2 + 1 + length);
          }
          target[position2++] = 120;
          target[position2++] = length;
        } else if (length < 65536) {
          if (headerSize < 3) {
            target.copyWithin(position2 + 3, position2 + 2, position2 + 2 + length);
          }
          target[position2++] = 121;
          target[position2++] = length >> 8;
          target[position2++] = length & 255;
        } else {
          if (headerSize < 5) {
            target.copyWithin(position2 + 5, position2 + 3, position2 + 3 + length);
          }
          target[position2++] = 122;
          targetView.setUint32(position2, length);
          position2 += 4;
        }
        position2 += length;
      } else if (type === "number") {
        if (!this.alwaysUseFloat && value >>> 0 === value) {
          if (value < 24) {
            target[position2++] = value;
          } else if (value < 256) {
            target[position2++] = 24;
            target[position2++] = value;
          } else if (value < 65536) {
            target[position2++] = 25;
            target[position2++] = value >> 8;
            target[position2++] = value & 255;
          } else {
            target[position2++] = 26;
            targetView.setUint32(position2, value);
            position2 += 4;
          }
        } else if (!this.alwaysUseFloat && value >> 0 === value) {
          if (value >= -24) {
            target[position2++] = 31 - value;
          } else if (value >= -256) {
            target[position2++] = 56;
            target[position2++] = ~value;
          } else if (value >= -65536) {
            target[position2++] = 57;
            targetView.setUint16(position2, ~value);
            position2 += 2;
          } else {
            target[position2++] = 58;
            targetView.setUint32(position2, ~value);
            position2 += 4;
          }
        } else if (!this.alwaysUseFloat && value < 0 && value >= -4294967296 && Math.floor(value) === value) {
          target[position2++] = 58;
          targetView.setUint32(position2, -1 - value);
          position2 += 4;
        } else {
          let useFloat32;
          if ((useFloat32 = this.useFloat32) > 0 && value < 4294967296 && value >= -2147483648) {
            target[position2++] = 250;
            targetView.setFloat32(position2, value);
            let xShifted;
            if (useFloat32 < 4 || // this checks for rounding of numbers that were encoded in 32-bit float to nearest significant decimal digit that could be preserved
            (xShifted = value * mult10[(target[position2] & 127) << 1 | target[position2 + 1] >> 7]) >> 0 === xShifted) {
              position2 += 4;
              return;
            } else
              position2--;
          }
          target[position2++] = 251;
          targetView.setFloat64(position2, value);
          position2 += 8;
        }
      } else if (type === "object") {
        if (!value)
          target[position2++] = 246;
        else {
          if (referenceMap2) {
            let referee = referenceMap2.get(value);
            if (referee) {
              target[position2++] = 216;
              target[position2++] = 29;
              target[position2++] = 25;
              if (!referee.references) {
                let idsToInsert = referenceMap2.idsToInsert || (referenceMap2.idsToInsert = []);
                referee.references = [];
                idsToInsert.push(referee);
              }
              referee.references.push(position2 - start);
              position2 += 2;
              return;
            } else
              referenceMap2.set(value, { offset: position2 - start });
          }
          let constructor = value.constructor;
          if (constructor === Object) {
            if (this.skipFunction === true) {
              value = Object.fromEntries([...Object.keys(value).filter((x) => typeof value[x] !== "function").map((x) => [x, value[x]])]);
            }
            writeObject(value);
          } else if (constructor === Array) {
            length = value.length;
            if (length < 24) {
              target[position2++] = 128 | length;
            } else {
              writeArrayHeader(length);
            }
            for (let i = 0; i < length; i++) {
              encode2(value[i]);
            }
          } else if (constructor === Map) {
            if (this.mapsAsObjects ? this.useTag259ForMaps !== false : this.useTag259ForMaps) {
              target[position2++] = 217;
              target[position2++] = 1;
              target[position2++] = 3;
            }
            length = value.size;
            if (length < 24) {
              target[position2++] = 160 | length;
            } else if (length < 256) {
              target[position2++] = 184;
              target[position2++] = length;
            } else if (length < 65536) {
              target[position2++] = 185;
              target[position2++] = length >> 8;
              target[position2++] = length & 255;
            } else {
              target[position2++] = 186;
              targetView.setUint32(position2, length);
              position2 += 4;
            }
            if (encoder.keyMap) {
              for (let [key, entryValue] of value) {
                encode2(encoder.encodeKey(key));
                encode2(entryValue);
              }
            } else {
              for (let [key, entryValue] of value) {
                encode2(key);
                encode2(entryValue);
              }
            }
          } else {
            for (let i = 0, l = extensions.length; i < l; i++) {
              let extensionClass = extensionClasses[i];
              if (value instanceof extensionClass) {
                let extension = extensions[i];
                let tag = extension.tag;
                if (tag == void 0)
                  tag = extension.getTag && extension.getTag.call(this, value);
                if (tag < 24) {
                  target[position2++] = 192 | tag;
                } else if (tag < 256) {
                  target[position2++] = 216;
                  target[position2++] = tag;
                } else if (tag < 65536) {
                  target[position2++] = 217;
                  target[position2++] = tag >> 8;
                  target[position2++] = tag & 255;
                } else if (tag > -1) {
                  target[position2++] = 218;
                  targetView.setUint32(position2, tag);
                  position2 += 4;
                }
                extension.encode.call(this, value, encode2, makeRoom);
                return;
              }
            }
            if (value[Symbol.iterator]) {
              if (throwOnIterable) {
                let error = new Error("Iterable should be serialized as iterator");
                error.iteratorNotHandled = true;
                throw error;
              }
              target[position2++] = 159;
              for (let entry of value) {
                encode2(entry);
              }
              target[position2++] = 255;
              return;
            }
            if (value[Symbol.asyncIterator] || isBlob(value)) {
              let error = new Error("Iterable/blob should be serialized as iterator");
              error.iteratorNotHandled = true;
              throw error;
            }
            if (this.useToJSON && value.toJSON) {
              const json = value.toJSON();
              if (json !== value)
                return encode2(json);
            }
            if (constructor === DataView) {
              writeBuffer(new Uint8Array(value.buffer, value.byteOffset, value.byteLength), makeRoom);
              return;
            }
            writeObject(value);
          }
        }
      } else if (type === "boolean") {
        target[position2++] = value ? 245 : 244;
      } else if (type === "bigint") {
        if (value < BigInt(1) << BigInt(64) && value >= 0) {
          target[position2++] = 27;
          targetView.setBigUint64(position2, value);
        } else if (value > -(BigInt(1) << BigInt(64)) && value < 0) {
          target[position2++] = 59;
          targetView.setBigUint64(position2, -value - BigInt(1));
        } else {
          if (this.largeBigIntToFloat) {
            target[position2++] = 251;
            targetView.setFloat64(position2, Number(value));
          } else {
            if (value >= BigInt(0))
              target[position2++] = 194;
            else {
              target[position2++] = 195;
              value = BigInt(-1) - value;
            }
            let bytes = [];
            while (value) {
              bytes.push(Number(value & BigInt(255)));
              value >>= BigInt(8);
            }
            writeBuffer(new Uint8Array(bytes.reverse()), makeRoom);
            return;
          }
        }
        position2 += 8;
      } else if (type === "undefined") {
        target[position2++] = 247;
      } else {
        throw new Error("Unknown type: " + type);
      }
    };
    const writeObject = this.useRecords === false ? this.variableMapSize ? (object) => {
      let keys = Object.keys(object);
      let vals = Object.values(object);
      let length = keys.length;
      if (length < 24) {
        target[position2++] = 160 | length;
      } else if (length < 256) {
        target[position2++] = 184;
        target[position2++] = length;
      } else if (length < 65536) {
        target[position2++] = 185;
        target[position2++] = length >> 8;
        target[position2++] = length & 255;
      } else {
        target[position2++] = 186;
        targetView.setUint32(position2, length);
        position2 += 4;
      }
      let key;
      if (encoder.keyMap) {
        for (let i = 0; i < length; i++) {
          encode2(encoder.encodeKey(keys[i]));
          encode2(vals[i]);
        }
      } else {
        for (let i = 0; i < length; i++) {
          encode2(keys[i]);
          encode2(vals[i]);
        }
      }
    } : (object) => {
      target[position2++] = 185;
      let objectOffset = position2 - start;
      position2 += 2;
      let size = 0;
      if (encoder.keyMap) {
        for (let key in object) if (typeof object.hasOwnProperty !== "function" || object.hasOwnProperty(key)) {
          encode2(encoder.encodeKey(key));
          encode2(object[key]);
          size++;
        }
      } else {
        for (let key in object) if (typeof object.hasOwnProperty !== "function" || object.hasOwnProperty(key)) {
          encode2(key);
          encode2(object[key]);
          size++;
        }
      }
      if (size < 65536) {
        target[objectOffset++ + start] = size >> 8;
        target[objectOffset + start] = size & 255;
      } else {
        if (position2 + 2 > safeEnd)
          makeRoom(position2 + 2);
        let headerPosition = objectOffset + start;
        target.copyWithin(headerPosition + 4, headerPosition + 2, position2);
        position2 += 2;
        target[headerPosition - 1] = 186;
        targetView.setUint32(headerPosition, size);
      }
    } : (object, skipValues) => {
      let nextTransition, transition = structures.transitions || (structures.transitions = /* @__PURE__ */ Object.create(null));
      let newTransitions = 0;
      let length = 0;
      let parentRecordId;
      let keys;
      if (this.keyMap) {
        keys = Object.keys(object).map((k) => this.encodeKey(k));
        length = keys.length;
        for (let i = 0; i < length; i++) {
          let key = keys[i];
          nextTransition = transition[key];
          if (!nextTransition) {
            nextTransition = transition[key] = /* @__PURE__ */ Object.create(null);
            newTransitions++;
          }
          transition = nextTransition;
        }
      } else {
        for (let key in object) if (typeof object.hasOwnProperty !== "function" || object.hasOwnProperty(key)) {
          nextTransition = transition[key];
          if (!nextTransition) {
            if (transition[RECORD_SYMBOL] & 1048576) {
              parentRecordId = transition[RECORD_SYMBOL] & 65535;
            }
            nextTransition = transition[key] = /* @__PURE__ */ Object.create(null);
            newTransitions++;
          }
          transition = nextTransition;
          length++;
        }
      }
      let recordId = transition[RECORD_SYMBOL];
      if (recordId !== void 0) {
        recordId &= 65535;
        target[position2++] = 217;
        target[position2++] = recordId >> 8 | 224;
        target[position2++] = recordId & 255;
      } else {
        if (!keys)
          keys = transition.__keys__ || (transition.__keys__ = Object.keys(object));
        if (parentRecordId === void 0) {
          recordId = structures.nextId++;
          if (!recordId) {
            recordId = 0;
            structures.nextId = 1;
          }
          if (recordId >= MAX_STRUCTURES) {
            structures.nextId = (recordId = maxSharedStructures) + 1;
          }
        } else {
          recordId = parentRecordId;
        }
        structures[recordId] = keys;
        if (recordId < maxSharedStructures) {
          target[position2++] = 217;
          target[position2++] = recordId >> 8 | 224;
          target[position2++] = recordId & 255;
          transition = structures.transitions;
          for (let i = 0; i < length; i++) {
            if (transition[RECORD_SYMBOL] === void 0 || transition[RECORD_SYMBOL] & 1048576)
              transition[RECORD_SYMBOL] = recordId;
            transition = transition[keys[i]];
          }
          transition[RECORD_SYMBOL] = recordId | 1048576;
          hasSharedUpdate = true;
        } else {
          transition[RECORD_SYMBOL] = recordId;
          targetView.setUint32(position2, 3655335680);
          position2 += 3;
          if (newTransitions)
            transitionsCount += serializationsSinceTransitionRebuild * newTransitions;
          if (recordIdsToRemove.length >= MAX_STRUCTURES - maxSharedStructures)
            recordIdsToRemove.shift()[RECORD_SYMBOL] = void 0;
          recordIdsToRemove.push(transition);
          writeArrayHeader(length + 2);
          encode2(57344 + recordId);
          encode2(keys);
          if (skipValues) return;
          for (let key in object)
            if (typeof object.hasOwnProperty !== "function" || object.hasOwnProperty(key))
              encode2(object[key]);
          return;
        }
      }
      if (length < 24) {
        target[position2++] = 128 | length;
      } else {
        writeArrayHeader(length);
      }
      if (skipValues) return;
      for (let key in object)
        if (typeof object.hasOwnProperty !== "function" || object.hasOwnProperty(key))
          encode2(object[key]);
    };
    const makeRoom = (end) => {
      let newSize;
      if (end > 16777216) {
        if (end - start > MAX_BUFFER_SIZE)
          throw new Error("Encoded buffer would be larger than maximum buffer size");
        newSize = Math.min(
          MAX_BUFFER_SIZE,
          Math.round(Math.max((end - start) * (end > 67108864 ? 1.25 : 2), 4194304) / 4096) * 4096
        );
      } else
        newSize = (Math.max(end - start << 2, target.length - 1) >> 12) + 1 << 12;
      let newBuffer = new ByteArrayAllocate(newSize);
      targetView = new DataView(newBuffer.buffer, 0, newSize);
      if (target.copy)
        target.copy(newBuffer, 0, start, end);
      else
        newBuffer.set(target.slice(start, end));
      position2 -= start;
      start = 0;
      safeEnd = newBuffer.length - 10;
      return target = newBuffer;
    };
    let chunkThreshold = 100;
    let continuedChunkThreshold = 1e3;
    this.encodeAsIterable = function(value, options2) {
      return startEncoding(value, options2, encodeObjectAsIterable);
    };
    this.encodeAsAsyncIterable = function(value, options2) {
      return startEncoding(value, options2, encodeObjectAsAsyncIterable);
    };
    function* encodeObjectAsIterable(object, iterateProperties, finalIterable) {
      let constructor = object.constructor;
      if (constructor === Object) {
        let useRecords = encoder.useRecords !== false;
        if (useRecords)
          writeObject(object, true);
        else
          writeEntityLength(Object.keys(object).length, 160);
        for (let key in object) {
          let value = object[key];
          if (!useRecords) encode2(key);
          if (value && typeof value === "object") {
            if (iterateProperties[key])
              yield* encodeObjectAsIterable(value, iterateProperties[key]);
            else
              yield* tryEncode(value, iterateProperties, key);
          } else encode2(value);
        }
      } else if (constructor === Array) {
        let length = object.length;
        writeArrayHeader(length);
        for (let i = 0; i < length; i++) {
          let value = object[i];
          if (value && (typeof value === "object" || position2 - start > chunkThreshold)) {
            if (iterateProperties.element)
              yield* encodeObjectAsIterable(value, iterateProperties.element);
            else
              yield* tryEncode(value, iterateProperties, "element");
          } else encode2(value);
        }
      } else if (object[Symbol.iterator] && !object.buffer) {
        target[position2++] = 159;
        for (let value of object) {
          if (value && (typeof value === "object" || position2 - start > chunkThreshold)) {
            if (iterateProperties.element)
              yield* encodeObjectAsIterable(value, iterateProperties.element);
            else
              yield* tryEncode(value, iterateProperties, "element");
          } else encode2(value);
        }
        target[position2++] = 255;
      } else if (isBlob(object)) {
        writeEntityLength(object.size, 64);
        yield target.subarray(start, position2);
        yield object;
        restartEncoding();
      } else if (object[Symbol.asyncIterator]) {
        target[position2++] = 159;
        yield target.subarray(start, position2);
        yield object;
        restartEncoding();
        target[position2++] = 255;
      } else {
        encode2(object);
      }
      if (finalIterable && position2 > start) yield target.subarray(start, position2);
      else if (position2 - start > chunkThreshold) {
        yield target.subarray(start, position2);
        restartEncoding();
      }
    }
    function* tryEncode(value, iterateProperties, key) {
      let restart = position2 - start;
      try {
        encode2(value);
        if (position2 - start > chunkThreshold) {
          yield target.subarray(start, position2);
          restartEncoding();
        }
      } catch (error) {
        if (error.iteratorNotHandled) {
          iterateProperties[key] = {};
          position2 = start + restart;
          yield* encodeObjectAsIterable.call(this, value, iterateProperties[key]);
        } else throw error;
      }
    }
    function restartEncoding() {
      chunkThreshold = continuedChunkThreshold;
      encoder.encode(null, THROW_ON_ITERABLE);
    }
    function startEncoding(value, options2, encodeIterable) {
      if (options2 && options2.chunkThreshold)
        chunkThreshold = continuedChunkThreshold = options2.chunkThreshold;
      else
        chunkThreshold = 100;
      if (value && typeof value === "object") {
        encoder.encode(null, THROW_ON_ITERABLE);
        return encodeIterable(value, encoder.iterateProperties || (encoder.iterateProperties = {}), true);
      }
      return [encoder.encode(value)];
    }
    async function* encodeObjectAsAsyncIterable(value, iterateProperties) {
      for (let encodedValue of encodeObjectAsIterable(value, iterateProperties, true)) {
        let constructor = encodedValue.constructor;
        if (constructor === ByteArray || constructor === Uint8Array)
          yield encodedValue;
        else if (isBlob(encodedValue)) {
          let reader = encodedValue.stream().getReader();
          let next;
          while (!(next = await reader.read()).done) {
            yield next.value;
          }
        } else if (encodedValue[Symbol.asyncIterator]) {
          for await (let asyncValue of encodedValue) {
            restartEncoding();
            if (asyncValue)
              yield* encodeObjectAsAsyncIterable(asyncValue, iterateProperties.async || (iterateProperties.async = {}));
            else yield encoder.encode(asyncValue);
          }
        } else {
          yield encodedValue;
        }
      }
    }
  }
  useBuffer(buffer) {
    target = buffer;
    targetView = new DataView(target.buffer, target.byteOffset, target.byteLength);
    position2 = 0;
  }
  clearSharedData() {
    if (this.structures)
      this.structures = [];
    if (this.sharedValues)
      this.sharedValues = void 0;
  }
  updateSharedData() {
    let lastVersion = this.sharedVersion || 0;
    this.sharedVersion = lastVersion + 1;
    let structuresCopy = this.structures.slice(0);
    let sharedData = new SharedData(structuresCopy, this.sharedValues, this.sharedVersion);
    let saveResults = this.saveShared(
      sharedData,
      (existingShared) => (existingShared && existingShared.version || 0) == lastVersion
    );
    if (saveResults === false) {
      sharedData = this.getShared() || {};
      this.structures = sharedData.structures || [];
      this.sharedValues = sharedData.packedValues;
      this.sharedVersion = sharedData.version;
      this.structures.nextId = this.structures.length;
    } else {
      structuresCopy.forEach((structure, i) => this.structures[i] = structure);
    }
    return saveResults;
  }
};
function writeEntityLength(length, majorValue) {
  if (length < 24)
    target[position2++] = majorValue | length;
  else if (length < 256) {
    target[position2++] = majorValue | 24;
    target[position2++] = length;
  } else if (length < 65536) {
    target[position2++] = majorValue | 25;
    target[position2++] = length >> 8;
    target[position2++] = length & 255;
  } else {
    target[position2++] = majorValue | 26;
    targetView.setUint32(position2, length);
    position2 += 4;
  }
}
var SharedData = class {
  constructor(structures, values, version2) {
    this.structures = structures;
    this.packedValues = values;
    this.version = version2;
  }
};
function writeArrayHeader(length) {
  if (length < 24)
    target[position2++] = 128 | length;
  else if (length < 256) {
    target[position2++] = 152;
    target[position2++] = length;
  } else if (length < 65536) {
    target[position2++] = 153;
    target[position2++] = length >> 8;
    target[position2++] = length & 255;
  } else {
    target[position2++] = 154;
    targetView.setUint32(position2, length);
    position2 += 4;
  }
}
var BlobConstructor = typeof Blob === "undefined" ? function() {
} : Blob;
function isBlob(object) {
  if (object instanceof BlobConstructor)
    return true;
  let tag = object[Symbol.toStringTag];
  return tag === "Blob" || tag === "File";
}
function findRepetitiveStrings(value, packedValues2) {
  switch (typeof value) {
    case "string":
      if (value.length > 3) {
        if (packedValues2.objectMap[value] > -1 || packedValues2.values.length >= packedValues2.maxValues)
          return;
        let packedStatus = packedValues2.get(value);
        if (packedStatus) {
          if (++packedStatus.count == 2) {
            packedValues2.values.push(value);
          }
        } else {
          packedValues2.set(value, {
            count: 1
          });
          if (packedValues2.samplingPackedValues) {
            let status = packedValues2.samplingPackedValues.get(value);
            if (status)
              status.count++;
            else
              packedValues2.samplingPackedValues.set(value, {
                count: 1
              });
          }
        }
      }
      break;
    case "object":
      if (value) {
        if (value instanceof Array) {
          for (let i = 0, l = value.length; i < l; i++) {
            findRepetitiveStrings(value[i], packedValues2);
          }
        } else {
          let includeKeys = !packedValues2.encoder.useRecords;
          for (var key in value) {
            if (value.hasOwnProperty(key)) {
              if (includeKeys)
                findRepetitiveStrings(key, packedValues2);
              findRepetitiveStrings(value[key], packedValues2);
            }
          }
        }
      }
      break;
    case "function":
      console.log(value);
  }
}
var isLittleEndianMachine2 = new Uint8Array(new Uint16Array([1]).buffer)[0] == 1;
extensionClasses = [
  Date,
  Set,
  Error,
  RegExp,
  Tag,
  ArrayBuffer,
  Uint8Array,
  Uint8ClampedArray,
  Uint16Array,
  Uint32Array,
  typeof BigUint64Array == "undefined" ? function() {
  } : BigUint64Array,
  Int8Array,
  Int16Array,
  Int32Array,
  typeof BigInt64Array == "undefined" ? function() {
  } : BigInt64Array,
  Float32Array,
  Float64Array,
  SharedData
];
extensions = [
  {
    // Date
    tag: 1,
    encode(date, encode2) {
      let seconds = date.getTime() / 1e3;
      if ((this.useTimestamp32 || date.getMilliseconds() === 0) && seconds >= 0 && seconds < 4294967296) {
        target[position2++] = 26;
        targetView.setUint32(position2, seconds);
        position2 += 4;
      } else {
        target[position2++] = 251;
        targetView.setFloat64(position2, seconds);
        position2 += 8;
      }
    }
  },
  {
    // Set
    tag: 258,
    // https://github.com/input-output-hk/cbor-sets-spec/blob/master/CBOR_SETS.md
    encode(set, encode2) {
      let array = Array.from(set);
      encode2(array);
    }
  },
  {
    // Error
    tag: 27,
    // http://cbor.schmorp.de/generic-object
    encode(error, encode2) {
      encode2([error.name, error.message]);
    }
  },
  {
    // RegExp
    tag: 27,
    // http://cbor.schmorp.de/generic-object
    encode(regex, encode2) {
      encode2(["RegExp", regex.source, regex.flags]);
    }
  },
  {
    // Tag
    getTag(tag) {
      return tag.tag;
    },
    encode(tag, encode2) {
      encode2(tag.value);
    }
  },
  {
    // ArrayBuffer
    encode(arrayBuffer, encode2, makeRoom) {
      writeBuffer(arrayBuffer, makeRoom);
    }
  },
  {
    // Uint8Array
    getTag(typedArray) {
      if (typedArray.constructor === Uint8Array) {
        if (this.tagUint8Array || hasNodeBuffer && this.tagUint8Array !== false)
          return 64;
      }
    },
    encode(typedArray, encode2, makeRoom) {
      writeBuffer(typedArray, makeRoom);
    }
  },
  typedArrayEncoder(68, 1),
  typedArrayEncoder(69, 2),
  typedArrayEncoder(70, 4),
  typedArrayEncoder(71, 8),
  typedArrayEncoder(72, 1),
  typedArrayEncoder(77, 2),
  typedArrayEncoder(78, 4),
  typedArrayEncoder(79, 8),
  typedArrayEncoder(85, 4),
  typedArrayEncoder(86, 8),
  {
    encode(sharedData, encode2) {
      let packedValues2 = sharedData.packedValues || [];
      let sharedStructures = sharedData.structures || [];
      if (packedValues2.values.length > 0) {
        target[position2++] = 216;
        target[position2++] = 51;
        writeArrayHeader(4);
        let valuesArray = packedValues2.values;
        encode2(valuesArray);
        writeArrayHeader(0);
        writeArrayHeader(0);
        packedObjectMap = Object.create(sharedPackedObjectMap || null);
        for (let i = 0, l = valuesArray.length; i < l; i++) {
          packedObjectMap[valuesArray[i]] = i;
        }
      }
      if (sharedStructures) {
        targetView.setUint32(position2, 3655335424);
        position2 += 3;
        let definitions = sharedStructures.slice(0);
        definitions.unshift(57344);
        definitions.push(new Tag(sharedData.version, 1399353956));
        encode2(definitions);
      } else
        encode2(new Tag(sharedData.version, 1399353956));
    }
  }
];
function typedArrayEncoder(tag, size) {
  if (!isLittleEndianMachine2 && size > 1)
    tag -= 4;
  return {
    tag,
    encode: function writeExtBuffer(typedArray, encode2) {
      let length = typedArray.byteLength;
      let offset = typedArray.byteOffset || 0;
      let buffer = typedArray.buffer || typedArray;
      encode2(hasNodeBuffer ? Buffer2.from(buffer, offset, length) : new Uint8Array(buffer, offset, length));
    }
  };
}
function writeBuffer(buffer, makeRoom) {
  let length = buffer.byteLength;
  if (length < 24) {
    target[position2++] = 64 + length;
  } else if (length < 256) {
    target[position2++] = 88;
    target[position2++] = length;
  } else if (length < 65536) {
    target[position2++] = 89;
    target[position2++] = length >> 8;
    target[position2++] = length & 255;
  } else {
    target[position2++] = 90;
    targetView.setUint32(position2, length);
    position2 += 4;
  }
  if (position2 + length >= target.length) {
    makeRoom(position2 + length);
  }
  target.set(buffer.buffer ? buffer : new Uint8Array(buffer), position2);
  position2 += length;
}
function insertIds(serialized, idsToInsert) {
  let nextId;
  let distanceToMove = idsToInsert.length * 2;
  let lastEnd = serialized.length - distanceToMove;
  idsToInsert.sort((a, b) => a.offset > b.offset ? 1 : -1);
  for (let id = 0; id < idsToInsert.length; id++) {
    let referee = idsToInsert[id];
    referee.id = id;
    for (let position3 of referee.references) {
      serialized[position3++] = id >> 8;
      serialized[position3] = id & 255;
    }
  }
  while (nextId = idsToInsert.pop()) {
    let offset = nextId.offset;
    serialized.copyWithin(offset + distanceToMove, offset, lastEnd);
    distanceToMove -= 2;
    let position3 = offset + distanceToMove;
    serialized[position3++] = 216;
    serialized[position3++] = 28;
    lastEnd = offset;
  }
  return serialized;
}
function writeBundles(start, encode2) {
  targetView.setUint32(bundledStrings2.position + start, position2 - bundledStrings2.position - start + 1);
  let writeStrings = bundledStrings2;
  bundledStrings2 = null;
  encode2(writeStrings[0]);
  encode2(writeStrings[1]);
}
var defaultEncoder = new Encoder({ useRecords: false });
var encode = defaultEncoder.encode;
var encodeAsIterable = defaultEncoder.encodeAsIterable;
var encodeAsAsyncIterable = defaultEncoder.encodeAsAsyncIterable;
var { NEVER, ALWAYS, DECIMAL_ROUND, DECIMAL_FIT } = FLOAT32_OPTIONS;
var REUSE_BUFFER_MODE = 512;
var RESET_BUFFER_MODE = 1024;
var THROW_ON_ITERABLE = 2048;

// node_modules/.bun/cbor-x@1.6.9/node_modules/cbor-x/node-index.js
import { createRequire } from "module";
var nativeAccelerationDisabled = process.env.CBOR_NATIVE_ACCELERATION_DISABLED !== void 0 && process.env.CBOR_NATIVE_ACCELERATION_DISABLED.toLowerCase() === "true";
if (!nativeAccelerationDisabled) {
  let extractor;
  try {
    if (typeof __require == "function")
      extractor = require_cbor_extract();
    else
      extractor = createRequire(import.meta.url)("cbor-extract");
    if (extractor)
      setExtractor(extractor.extractStrings);
  } catch (error) {
  }
}

// node_modules/.bun/@workflow+world-vercel@5.6.1+fd0131cfa2565288/node_modules/@workflow/world-vercel/dist/frames.js
var V4_FRAME_CONTENT_TYPE = "application/vnd.workflow.v4-frames";
var IncompleteFrameError = class extends Error {
};
var CborObjectSchema = external_exports.record(external_exports.string(), external_exports.unknown());
function encodeFrame(meta, body) {
  const metaBytes = new Uint8Array(encode(meta));
  const out = new Uint8Array(4 + metaBytes.byteLength + 4 + body.byteLength);
  const view = new DataView(out.buffer);
  view.setUint32(0, metaBytes.byteLength, false);
  out.set(metaBytes, 4);
  view.setUint32(4 + metaBytes.byteLength, body.byteLength, false);
  out.set(body, 4 + metaBytes.byteLength + 4);
  return out;
}
function decodeFrame(raw) {
  const view = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
  if (raw.byteLength < 4) {
    throw new Error("ws frame shorter than the meta length prefix");
  }
  const metaEnd = 4 + view.getUint32(0, false);
  if (raw.byteLength < metaEnd + 4) {
    throw new Error("ws frame too short for meta + body length prefix");
  }
  const meta = decode(raw.subarray(4, metaEnd));
  if (meta === null || typeof meta !== "object" || Array.isArray(meta)) {
    throw new Error("ws frame meta must be a CBOR map");
  }
  const bodyStart = metaEnd + 4;
  const bodyEnd = bodyStart + view.getUint32(metaEnd, false);
  if (raw.byteLength !== bodyEnd) {
    throw new Error(raw.byteLength < bodyEnd ? "ws frame shorter than its declared body length" : `ws frame has ${raw.byteLength - bodyEnd} trailing bytes`);
  }
  return {
    meta,
    body: raw.subarray(bodyStart, bodyEnd)
  };
}
async function* decodeFrames(source) {
  const chunks = Symbol.asyncIterator in source ? source[Symbol.asyncIterator]() : readerToIterator(source.getReader());
  let buffer = new Uint8Array(0);
  const refill = async (needed) => {
    if (buffer.byteLength >= needed)
      return true;
    const parts = [buffer];
    let byteLength = buffer.byteLength;
    while (byteLength < needed) {
      let chunk;
      try {
        chunk = await chunks.next();
      } catch (cause) {
        throw new IncompleteFrameError("decodeFrames: source stream failed", {
          cause
        });
      }
      if (chunk.done)
        return false;
      if (chunk.value.byteLength === 0)
        continue;
      parts.push(chunk.value);
      byteLength += chunk.value.byteLength;
    }
    buffer = new Uint8Array(byteLength);
    let offset = 0;
    for (const part of parts) {
      buffer.set(part, offset);
      offset += part.byteLength;
    }
    return true;
  };
  const take = (n) => {
    const out = buffer.subarray(0, n);
    buffer = buffer.subarray(n);
    return out;
  };
  try {
    while (true) {
      if (!await refill(4))
        return;
      const metaLen = new DataView(buffer.buffer, buffer.byteOffset, 4).getUint32(0, false);
      take(4);
      if (!await refill(metaLen)) {
        throw new IncompleteFrameError("decodeFrames: truncated meta block");
      }
      const meta = CborObjectSchema.parse(decode(take(metaLen)));
      if (!await refill(4)) {
        throw new IncompleteFrameError("decodeFrames: truncated body length");
      }
      const bodyLen = new DataView(buffer.buffer, buffer.byteOffset, 4).getUint32(0, false);
      take(4);
      if (bodyLen > 0 && !await refill(bodyLen)) {
        throw new IncompleteFrameError("decodeFrames: truncated body bytes");
      }
      yield { meta, body: buffer.slice(0, bodyLen) };
      take(bodyLen);
      if (meta._end === 1)
        return;
    }
  } finally {
    closeQuietly(() => chunks.return?.());
  }
}
function closeQuietly(close) {
  try {
    void Promise.resolve(close()).catch(() => {
    });
  } catch {
  }
}
async function* readerToIterator(reader) {
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done)
        return;
      if (value)
        yield value;
    }
  } finally {
    closeQuietly(() => reader.cancel());
  }
}

// node_modules/.bun/@workflow+world-vercel@5.6.1+fd0131cfa2565288/node_modules/@workflow/world-vercel/dist/http-core.js
var import_oidc = __toESM(require_dist(), 1);

// node_modules/.bun/@workflow+world-vercel@5.6.1+fd0131cfa2565288/node_modules/@workflow/world-vercel/dist/get-deadline.js
async function getDeadline() {
  const { getDeadline: getDeadline2 } = await import("./functions-CRFCR6GM.mjs");
  return getDeadline2();
}

// node_modules/.bun/@workflow+world-vercel@5.6.1+fd0131cfa2565288/node_modules/@workflow/world-vercel/dist/event-retry.js
var ReplayEventObserverError = class extends Error {
  error;
  constructor(error) {
    super("Replay event observer failed", { cause: error });
    this.error = error;
    this.name = "ReplayEventObserverError";
  }
};
var AfterCommitError = class extends Error {
  error;
  constructor(error) {
    super("Event log read after a committed write failed", { cause: error });
    this.error = error;
    this.name = "AfterCommitError";
  }
};
var STEP_OUTCOME_EVENT_TYPES = /* @__PURE__ */ new Set([
  "step_completed",
  "step_retrying"
]);
function recordsStepOutcome(eventType) {
  return STEP_OUTCOME_EVENT_TYPES.has(eventType);
}
var EVENT_RETRY_ELIGIBILITY = {
  // Creates: conditional create → 409 EntityConflictError if it already exists.
  run_created: {
    retryable: true,
    reason: "conditional create \u2192 409 if exists"
  },
  step_created: {
    retryable: true,
    reason: "conditional create \u2192 409 if exists"
  },
  wait_created: {
    retryable: true,
    reason: "conditional create \u2192 409 if exists"
  },
  hook_created: {
    retryable: true,
    reason: "transactional token uniqueness \u2192 409 if exists"
  },
  // Run start: early-returns if already running, writes no duplicate row.
  run_started: {
    retryable: true,
    reason: "early-returns if already running, no duplicate row"
  },
  // Terminal transitions: conditional `.where()` excludes terminal states →
  // 409 before the event row is written.
  run_completed: {
    retryable: true,
    reason: "terminal-state guard \u2192 409, no duplicate row"
  },
  run_failed: {
    retryable: true,
    reason: "terminal-state guard \u2192 409, no duplicate row"
  },
  run_cancelled: {
    retryable: true,
    reason: "terminal-state guard \u2192 409, no duplicate row"
  },
  step_completed: {
    retryable: true,
    reason: "terminal-state guard \u2192 409, no duplicate row"
  },
  step_failed: {
    retryable: true,
    reason: "terminal-state guard \u2192 409, no duplicate row"
  },
  wait_completed: {
    retryable: true,
    reason: "waiting-state guard \u2192 409, no duplicate row"
  },
  hook_disposed: {
    retryable: true,
    reason: "conditional delete (exists) \u2192 409, no duplicate row"
  },
  // True idempotency via a correlationId constraint that reuses the eventId.
  attr_set: {
    retryable: true,
    reason: "correlationId constraint reuses eventId (idempotent replay)"
  },
  // NOT safe to retry; see the module comment.
  step_started: {
    retryable: false,
    reason: "unconditional attempt increment \u2192 a retry double-counts attempts"
  },
  step_retrying: {
    retryable: false,
    reason: "no duplicate guard \u2192 a retry appends a second event row"
  },
  hook_received: {
    retryable: false,
    reason: "no server guard \u2192 a retry duplicates the row / re-delivers payload. EXCEPTION: the atomic lazy-resume shape (resumeId + digest) is deduplicated server-side by the (runId, resumeId) claim, so those writes opt in via withEventPostRetry({ idempotentHookResume })"
  },
  // Server-originated; the SDK never POSTs it.
  hook_conflict: {
    retryable: false,
    reason: "server-originated; never POSTed by the SDK"
  },
  // Server-originated sealed-log filler (specVersion 7); the SDK never
  // POSTs it. The server's read path writes it to seal an abandoned slot.
  noop: {
    retryable: false,
    reason: "server-originated; never POSTed by the SDK"
  }
};
var START_HOOK_RUN_PENDING_CODE = "start-hook-run-pending";
var START_HOOK_RUN_PENDING_BUDGET_MS = 3e4;
var DEFAULT_START_HOOK_RUN_PENDING_RETRY_AFTER_SECONDS = 1;
function isStartHookRunPendingError(err) {
  return WorkflowWorldError.is(err) && err.status === 503 && err.code === START_HOOK_RUN_PENDING_CODE;
}
var MAX_EVENT_POST_RETRIES = 2;
var THROTTLE_RETRY_BUDGET_MS = 3e4;
var THROTTLE_DEADLINE_RESERVE_MS = 15e3;
var THROTTLE_RETRY_MAX_BUDGET_MS = 15 * 6e4;
var DEFAULT_THROTTLE_RETRY_AFTER_SECONDS = 1;
var EVENT_POST_RETRY_BASE_MS = 100;
var EVENT_POST_RETRY_JITTER_MS = 50;
var TRANSIENT_CODES = /* @__PURE__ */ new Set([
  "ECONNRESET",
  "ECONNREFUSED",
  "ENOTFOUND",
  "ENETDOWN",
  "ENETUNREACH",
  "EHOSTDOWN",
  "EHOSTUNREACH",
  "EPIPE",
  "ETIMEDOUT",
  "UND_ERR_SOCKET",
  "UND_ERR_REQ_RETRY",
  "UND_ERR_CONNECT_TIMEOUT",
  "UND_ERR_HEADERS_TIMEOUT",
  "UND_ERR_BODY_TIMEOUT",
  // Names (undici/Node surface these on the error or its cause).
  // `TimeoutError` is our own per-request deadline (`AbortSignal.timeout` in
  // makeRequest), a genuinely ambiguous failure worth retrying. We deliberately
  // do NOT include `AbortError`: that is how an external/caller-supplied
  // cancellation surfaces (makeRequest composes the caller's signal via
  // `AbortSignal.any`), and re-issuing a write the caller asked to cancel
  // (stalling the abort by the full backoff budget) would be wrong.
  "TimeoutError",
  "RequestRetryError"
]);
function collectErrorMarkers(err, depth = 0) {
  if (depth > 5 || err === null || typeof err !== "object")
    return [];
  const markers = [];
  const e = err;
  if (typeof e.code === "string")
    markers.push(e.code);
  if (typeof e.name === "string")
    markers.push(e.name);
  if (e.cause)
    markers.push(...collectErrorMarkers(e.cause, depth + 1));
  return markers;
}
function isRetryableEventPostError(err) {
  if (err instanceof ReplayEventObserverError)
    return false;
  if (EntityConflictError.is(err) || // A takeover redirect is definitive for THIS target; the runtime's
  // resume path follows the token instead of re-issuing the write here.
  HookForceClaimedError.is(err) || RunExpiredError.is(err) || TooEarlyError.is(err) || ThrottleError.is(err)) {
    return false;
  }
  if (WorkflowWorldError.is(err) || StreamError.is(err)) {
    if (err.code === "PARSE_ERROR")
      return true;
    if (err.code === "TRANSPORT")
      return true;
    if (typeof err.status === "number") {
      return err.status >= 500 && err.status <= 599;
    }
    if (err.code === "STREAM_ERROR") {
      return !collectErrorMarkers(err).some((marker) => [
        "AbortError",
        "ABORT_ERR",
        "UND_ERR_ABORTED",
        "ERR_HTTP2_STREAM_CANCEL"
      ].includes(marker));
    }
  }
  return collectErrorMarkers(err).some((m) => TRANSIENT_CODES.has(m));
}
var sleep = (ms, signal) => new Promise((resolve, reject) => {
  if (signal?.aborted) {
    reject(signal.reason);
    return;
  }
  const onAbort = () => {
    clearTimeout(timer);
    reject(signal?.reason);
  };
  const timer = setTimeout(() => {
    signal?.removeEventListener("abort", onAbort);
    resolve();
  }, ms);
  signal?.addEventListener("abort", onAbort, { once: true });
});
var RETRY_DEBUG_ENABLED = typeof process !== "undefined" && typeof process.env.DEBUG === "string" && (process.env.DEBUG.includes("workflow:") || process.env.DEBUG === "*");
function logRetry(message, fields) {
  if (!RETRY_DEBUG_ENABLED)
    return;
  const suffix = Object.entries(fields).map(([k, v]) => `${k}=${v}`).join(" ");
  console.debug(`[workflow:world-vercel:event-retry] ${message} ${suffix}`);
}
function errorMarker(err) {
  if (WorkflowWorldError.is(err)) {
    return err.code ?? (err.status != null ? `status_${err.status}` : err.name);
  }
  return collectErrorMarkers(err)[0] ?? (err instanceof Error ? err.name : "unknown");
}
async function resolveDeadlineMs() {
  try {
    const deadline = await getDeadline();
    const ms = deadline?.getTime();
    return ms !== void 0 && Number.isFinite(ms) ? ms : void 0;
  } catch {
    return void 0;
  }
}
function createThrottleWaiter(target2, budget, beforeWait) {
  let waitedMs = 0;
  let limit;
  return async (err, signal) => {
    const waitMs = Math.max(1, typeof err.retryAfter === "number" ? err.retryAfter : DEFAULT_THROTTLE_RETRY_AFTER_SECONDS) * 1e3;
    if (limit === void 0) {
      const deadlineMs = await resolveDeadlineMs();
      limit = {
        budgetMs: budget === "invocation" && deadlineMs !== void 0 ? THROTTLE_RETRY_MAX_BUDGET_MS : THROTTLE_RETRY_BUDGET_MS,
        deadlineMs
      };
    }
    const outlastsInvocation = limit.deadlineMs !== void 0 && Date.now() + waitMs > limit.deadlineMs - THROTTLE_DEADLINE_RESERVE_MS;
    if (waitedMs + waitMs > limit.budgetMs || outlastsInvocation) {
      logRetry("throttle retry budget exhausted; surfacing to the queue", {
        target: target2,
        budget,
        waitedMs,
        retryAfter: err.retryAfter,
        outlastsInvocation
      });
      throw err;
    }
    waitedMs += waitMs;
    console.warn(`[workflow] Throttled (429) ${target2}; retrying in-process in ${waitMs / 1e3}s`);
    await beforeWait?.();
    await sleep(waitMs, signal);
  };
}
function createStartHookRunPendingWaiter(target2, startedAtMs = Date.now()) {
  let waitedMs = 0;
  let deadline;
  return async (err) => {
    err.retryAfter ??= DEFAULT_START_HOOK_RUN_PENDING_RETRY_AFTER_SECONDS;
    const waitMs = Math.max(1, err.retryAfter) * 1e3;
    deadline ??= { ms: await resolveDeadlineMs() };
    const outlastsInvocation = deadline.ms !== void 0 && Date.now() + waitMs > deadline.ms - THROTTLE_DEADLINE_RESERVE_MS;
    if (Date.now() + waitMs - startedAtMs > START_HOOK_RUN_PENDING_BUDGET_MS || outlastsInvocation) {
      logRetry("start Hook run still pending; surfacing as retryable", {
        target: target2,
        waitedMs,
        retryAfter: err.retryAfter,
        outlastsInvocation
      });
      throw err;
    }
    waitedMs += waitMs;
    logRetry("start Hook run pending; retrying in-process", {
      target: target2,
      waitMs,
      waitedMs
    });
    await sleep(waitMs);
  };
}
function throttleBudgetFor(eventType, options) {
  if (options?.batchIdempotent !== void 0)
    return "bounded";
  return options?.afterStepBody === true || recordsStepOutcome(eventType) ? "invocation" : "bounded";
}
function isEligibleForTransientRetry(eventType, options) {
  if (options?.resolvedHookResume === true)
    return false;
  if (options?.inBand === true)
    return false;
  if (options?.batchIdempotent !== void 0) {
    return options.batchIdempotent;
  }
  return eventType === "hook_received" && options?.idempotentHookResume === true || (EVENT_RETRY_ELIGIBILITY[eventType]?.retryable ?? false);
}
function createNoWriteWaiter(eventType, options) {
  const target2 = `writing ${eventType} event`;
  const startedAtMs = Date.now();
  const waitOutThrottle = createThrottleWaiter(target2, throttleBudgetFor(eventType, options));
  let waitOutRunPending;
  return async (err) => {
    if (ThrottleError.is(err) || options?.resolvedHookResume === true && WorkflowWorldError.is(err) && err.status === 503 && err.code === "run-spec-version-changed" && err.retryAfter !== void 0) {
      await waitOutThrottle(err);
      return true;
    }
    if (isStartHookRunPendingError(err)) {
      waitOutRunPending ??= createStartHookRunPendingWaiter(target2, startedAtMs);
      await waitOutRunPending(err);
      return true;
    }
    return false;
  };
}
async function withEventPostRetry(fn, eventType, options) {
  const retryable = isEligibleForTransientRetry(eventType, options);
  const waitOutNoWrite = createNoWriteWaiter(eventType, options);
  let retried = false;
  for (let attempt = 0; ; ) {
    try {
      return await fn();
    } catch (err) {
      if (err instanceof AfterCommitError)
        throw err;
      if (options?.resolvedHookResume === true && retried && (HookNotFoundError.is(err) || HookForceClaimedError.is(err) || RunExpiredError.is(err) || WorkflowWorldError.is(err) && (err.status === 400 || err.status === 404))) {
        throw new WorkflowWorldError("Resolved hook delivery was refused after an earlier send; its outcome may be uncertain", {
          code: "HOOK_RESUME_RETRY_REFUSED",
          status: WorkflowWorldError.is(err) ? err.status : void 0,
          cause: err
        });
      }
      if (await waitOutNoWrite(err)) {
        retried = true;
        continue;
      }
      if (!retryable || !isRetryableEventPostError(err)) {
        throw err;
      }
      if (attempt >= MAX_EVENT_POST_RETRIES) {
        logRetry("exhausted in-process retries; surfacing for queue redelivery", {
          eventType,
          attempts: attempt + 1,
          error: errorMarker(err)
        });
        throw err;
      }
      const backoff = EVENT_POST_RETRY_BASE_MS * 2 ** attempt + Math.floor(Math.random() * EVENT_POST_RETRY_JITTER_MS);
      attempt++;
      logRetry("retrying event POST after transient failure", {
        eventType,
        attempt,
        backoffMs: backoff,
        error: errorMarker(err)
      });
      await sleep(backoff);
      retried = true;
    }
  }
}

// node_modules/.bun/@workflow+world-vercel@5.6.1+fd0131cfa2565288/node_modules/@workflow/world-vercel/dist/http-client.js
var import_undici = __toESM(require_undici(), 1);

// node_modules/.bun/@workflow+world-vercel@5.6.1+fd0131cfa2565288/node_modules/@workflow/world-vercel/dist/queue-request-deadline.js
var QUEUE_REQUEST_DEADLINE_CODE = "WORKFLOW_QUEUE_REQUEST_DEADLINE";

// node_modules/.bun/@workflow+world-vercel@5.6.1+fd0131cfa2565288/node_modules/@workflow/world-vercel/dist/version.js
var version = "5.6.1";

// node_modules/.bun/@workflow+world-vercel@5.6.1+fd0131cfa2565288/node_modules/@workflow/world-vercel/dist/http-client.js
var pools = globalSingleton("@workflow/world-vercel//httpPools", 1, () => ({
  dispatcher: void 0,
  queueDispatcher: void 0,
  streamDispatcher: void 0,
  streamCloseDispatcher: void 0,
  nodeHttpAgents: void 0
}));
var BASE_AGENT_OPTIONS = {
  connections: 8,
  keepAliveTimeout: 1e4
};
var NODE_HTTP_HEADERS_TIMEOUT_MS = 3e5;
var NODE_HTTP_BODY_TIMEOUT_MS = 3e5;
var H2_MAX_IN_FLIGHT_STREAMS = 100;
var H2_STREAM_WINDOW_BYTES = 4 * 1024 * 1024;
var H2_CONNECTION_WINDOW_BYTES = 16 * 1024 * 1024;
var DEFAULT_AGENT_OPTIONS = {
  ...BASE_AGENT_OPTIONS,
  allowH2: false,
  // HTTP/1.1 pipelining is disabled (pipelining: 1) because it causes
  // head-of-line blocking that deadlocks the webhook respondWith mechanism.
  pipelining: 1
};
var QUEUE_AGENT_CONNECTIONS = 64;
var QUEUE_REQUEST_TIMEOUT_MS = 3e4;
var getQueueRequestTimeoutMs = () => envNumber("WORKFLOW_VERCEL_QUEUE_TIMEOUT_MS", QUEUE_REQUEST_TIMEOUT_MS, {
  integer: true,
  min: 5e3,
  max: 12e4
});
var QUEUE_AGENT_KEEP_ALIVE_TIMEOUT_MS = 6e4;
function getQueueAgentOptions() {
  const timeoutMs = getQueueRequestTimeoutMs();
  return {
    ...DEFAULT_AGENT_OPTIONS,
    connections: envNumber("WORKFLOW_VERCEL_QUEUE_CONNECTIONS", QUEUE_AGENT_CONNECTIONS, { integer: true, min: 1, max: 1024 }),
    keepAliveTimeout: envNumber("WORKFLOW_VERCEL_QUEUE_KEEP_ALIVE_MS", QUEUE_AGENT_KEEP_ALIVE_TIMEOUT_MS, { integer: true, min: 1e3, max: 24e4 }),
    headersTimeout: timeoutMs,
    bodyTimeout: timeoutMs
  };
}
var ForwardingHandler = import_undici.DecoratorHandler;
function deadlineInterceptor(timeoutMs) {
  class DeadlineHandler extends ForwardingHandler {
    #expired = false;
    #controller;
    #timer;
    constructor(handler) {
      super(handler);
      this.#timer = setTimeout(() => {
        this.#expired = true;
        this.#abort();
      }, timeoutMs);
      this.#timer.unref?.();
    }
    #abort() {
      this.#controller?.abort(Object.assign(
        new Error(`Queue request exceeded its ${timeoutMs}ms deadline`),
        // Lets a send's retry policy tell it apart (queue-send-retry.ts).
        { code: QUEUE_REQUEST_DEADLINE_CODE }
      ));
    }
    onRequestStart(controller, context) {
      this.#controller = controller;
      super.onRequestStart(controller, context);
      if (this.#expired)
        this.#abort();
    }
    onResponseEnd(controller, trailers) {
      clearTimeout(this.#timer);
      super.onResponseEnd(controller, trailers);
    }
    onResponseError(controller, error) {
      clearTimeout(this.#timer);
      super.onResponseError(controller, error);
    }
  }
  return (dispatch) => (opts, handler) => dispatch(opts, new DeadlineHandler(handler));
}
var EVENTS_REQUEST_TIMEOUT_MS = 6e4;
var EVENTS_AGENT_OPTIONS = {
  ...BASE_AGENT_OPTIONS,
  headersTimeout: EVENTS_REQUEST_TIMEOUT_MS,
  bodyTimeout: EVENTS_REQUEST_TIMEOUT_MS,
  allowH2: true,
  pipelining: H2_MAX_IN_FLIGHT_STREAMS,
  initialWindowSize: H2_STREAM_WINDOW_BYTES,
  connectionWindowSize: H2_CONNECTION_WINDOW_BYTES
};
var EVENTS_AGENT_OPTIONS_NO_H2 = {
  ...BASE_AGENT_OPTIONS,
  headersTimeout: EVENTS_REQUEST_TIMEOUT_MS,
  bodyTimeout: EVENTS_REQUEST_TIMEOUT_MS,
  allowH2: false,
  pipelining: 1
};
var STREAM_AGENT_OPTIONS = {
  ...BASE_AGENT_OPTIONS,
  allowH2: true,
  pipelining: 1
};
var RETRY_AGENT_OPTIONS = {
  // Observe Retry-After header if received
  retryAfter: true,
  // Retry 5xx in-process (genuine transient blips recover fast), but NOT 429.
  // The Vercel firewall issues a challenge as a 429: our server-to-server
  // client cannot solve a challenge, so in-process retries re-trigger it
  // ~5× per request and amplify load against an already-overloaded firewall
  // during an incident. Letting 429 pass through surfaces it immediately to
  // makeRequest, which maps it to a ThrottleError carrying the
  // `x-vercel-mitigated` / `x-vercel-id` headers, and the queue does the
  // (backed-off) retry instead. This is the long-standing "let 429s pass
  // through" intent. (undici default is [500, 502, 503, 504, 429].)
  statusCodes: [500, 502, 503, 504]
};
var EVENTS_RETRY_AGENT_OPTIONS = {
  ...RETRY_AGENT_OPTIONS,
  errorCodes: [
    "ECONNRESET",
    "ECONNREFUSED",
    "ENOTFOUND",
    "ENETDOWN",
    "ENETUNREACH",
    "EHOSTDOWN",
    "EHOSTUNREACH",
    "EPIPE",
    "UND_ERR_SOCKET",
    "ERR_HTTP2_STREAM_ERROR"
  ]
};
var STREAM_RETRY_OPTIONS = {
  maxRetries: 0,
  methods: ["PUT"],
  statusCodes: [],
  errorCodes: []
};
var STREAM_CLOSE_RETRY_OPTIONS = {
  retryAfter: true,
  methods: ["PUT"],
  statusCodes: [429, 500, 502, 503, 504]
};
var H2_REBUFFER_MAX_BYTES = 1 << 20;
function h2EventsEnabled() {
  return process.env.WORKFLOW_H2_MULTIPLEX !== "0";
}
function contentLength(headers) {
  if (!headers || typeof headers !== "object" || Array.isArray(headers)) {
    return Number.NaN;
  }
  const record = headers;
  const raw = record["content-length"] ?? record["Content-Length"];
  return typeof raw === "string" || typeof raw === "number" ? Number(raw) : Number.NaN;
}
function createH2MultiplexInterceptor(fallback) {
  return (dispatch) => (opts, handler) => {
    const body = opts.body;
    const isAsyncIterable = !!body && typeof body !== "string" && !Buffer.isBuffer(body) && typeof body[Symbol.asyncIterator] === "function";
    const length = contentLength(opts.headers);
    if (!isAsyncIterable) {
      return dispatch({ ...opts, idempotent: true }, handler);
    }
    if (!(length >= 0) || length > H2_REBUFFER_MAX_BYTES) {
      return fallback ? fallback.dispatch(opts, handler) : dispatch({ ...opts, idempotent: true }, handler);
    }
    void (async () => {
      try {
        const chunks = [];
        for await (const chunk of body) {
          chunks.push(Buffer.from(chunk));
        }
        dispatch({ ...opts, body: Buffer.concat(chunks), idempotent: true }, handler);
      } catch (error) {
        handler.onError?.(error);
      }
    })();
    return true;
  };
}
var h2MultiplexInterceptor = createH2MultiplexInterceptor();
var EVENTS_RECYCLE_AFTER_CONSECUTIVE_FAILURES = 3;
var RECYCLE_MIN_INTERVAL_MS = 5e3;
var RETIRED_CLOSE_DELAY_MS = 5e3;
var RETIRED_DESTROY_DELAY_MS = 6e4;
var RECYCLABLE_ERROR_CODES = /* @__PURE__ */ new Set([
  // Covers H2 stream timeout, frameError and GOAWAY (undici InformationalError).
  "UND_ERR_INFO",
  "UND_ERR_HEADERS_TIMEOUT",
  "UND_ERR_BODY_TIMEOUT",
  // Node can surface these directly instead of undici's UND_ERR_INFO. Once
  // repeated, retire the pool even when classification used its fallback.
  // Keep this scoped to session/stream failures: ERR_HTTP2_* also contains
  // request-validation and caller-cancellation errors a new pool cannot fix.
  "ERR_HTTP2_GOAWAY_SESSION",
  "ERR_HTTP2_INVALID_SESSION",
  "ERR_HTTP2_SESSION_ERROR",
  "ERR_HTTP2_STREAM_ERROR"
]);
var MAX_CAUSE_DEPTH = 8;
function isRecyclableTransportError(error) {
  let current = error;
  for (let depth = 0; current && depth < MAX_CAUSE_DEPTH; depth++) {
    const code = current.code;
    if (typeof code === "string" && RECYCLABLE_ERROR_CODES.has(code)) {
      return true;
    }
    current = current.cause;
  }
  return false;
}
function createDispatcherRecycler(factory, label) {
  let current;
  let consecutiveFailures = 0;
  let lastRecycledAt = 0;
  function retire(stale) {
    const closeTimer = setTimeout(() => {
      void Promise.resolve(stale.close?.()).catch(() => void 0);
    }, RETIRED_CLOSE_DELAY_MS);
    const destroyTimer = setTimeout(() => {
      void Promise.resolve(stale.destroy?.()).catch(() => void 0);
    }, RETIRED_DESTROY_DELAY_MS);
    closeTimer.unref?.();
    destroyTimer.unref?.();
  }
  return {
    get() {
      current ??= factory();
      return current;
    },
    note(dispatcher, error) {
      if (!current || dispatcher !== current)
        return;
      if (error === void 0) {
        consecutiveFailures = 0;
        return;
      }
      if (!isRecyclableTransportError(error))
        return;
      consecutiveFailures++;
      if (consecutiveFailures < EVENTS_RECYCLE_AFTER_CONSECUTIVE_FAILURES) {
        return;
      }
      const now = Date.now();
      if (now - lastRecycledAt < RECYCLE_MIN_INTERVAL_MS)
        return;
      lastRecycledAt = now;
      consecutiveFailures = 0;
      const stale = current;
      current = void 0;
      console.warn(`[workflow] ${label}: rebuilding connection pool after ${EVENTS_RECYCLE_AFTER_CONSECUTIVE_FAILURES} consecutive transport failures`);
      retire(stale);
    }
  };
}
var eventsRecycler = globalSingleton(
  // Version-keyed for the same reason as the WS registry in `ws-transport.ts`:
  // this holds a recycler closed over *this* copy's `createEventsDispatcher`,
  // so an unversioned key would silently apply one published version's undici
  // and HTTP/2 options, and its failure accounting, to another's requests. The
  // plain connection pools above stay unversioned: sharing a keep-alive pool
  // across copies is the point, and they hold no module-local behavior.
  `@workflow/world-vercel//eventsDispatcherRecycler@${version}`,
  1,
  () => createDispatcherRecycler(() => createEventsDispatcher(), "events transport")
);
function noteEventsTransportOutcome(dispatcher, error) {
  eventsRecycler.note(dispatcher, error);
}
function resolveDispatcher(config, buildDefault) {
  if (config?.dispatcher)
    return config.dispatcher;
  return isNodeHttpEnabled() ? void 0 : buildDefault();
}
function getNodeHttpAgents(config) {
  if (config?.dispatcher)
    return void 0;
  if (!isNodeHttpEnabled())
    return void 0;
  pools.nodeHttpAgents ??= createNodeHttpAgents({
    maxSockets: BASE_AGENT_OPTIONS.connections,
    keepAliveMs: BASE_AGENT_OPTIONS.keepAliveTimeout
  });
  return pools.nodeHttpAgents;
}
function getDispatcher(config) {
  return resolveDispatcher(config, getDefaultDispatcher);
}
function getQueueDispatcher(config) {
  return resolveDispatcher(config, getDefaultQueueDispatcher);
}
function getEventsDispatcher(config) {
  return resolveDispatcher(config, () => eventsRecycler.get());
}
function getStreamDispatcher(config) {
  return resolveDispatcher(config, getDefaultStreamDispatcher);
}
function getStreamCloseDispatcher(config) {
  return resolveDispatcher(config, getDefaultStreamCloseDispatcher);
}
function makeRetryDispatcher(agentOptions, retryOptions) {
  return new import_undici.RetryAgent(new import_undici.Agent(agentOptions), retryOptions);
}
function createEventsDispatcher(agentOverrides) {
  const h2 = h2EventsEnabled();
  const agent = new import_undici.RetryAgent(new import_undici.Agent({
    ...h2 ? EVENTS_AGENT_OPTIONS : EVENTS_AGENT_OPTIONS_NO_H2,
    ...agentOverrides
  }), EVENTS_RETRY_AGENT_OPTIONS);
  if (!h2 || !supportsCompose(agent)) {
    return agent;
  }
  const streamedBodyAgent = new import_undici.RetryAgent(new import_undici.Agent({ ...EVENTS_AGENT_OPTIONS_NO_H2, ...agentOverrides }), EVENTS_RETRY_AGENT_OPTIONS);
  return withBoundLifecycle(agent, agent.compose(createH2MultiplexInterceptor(streamedBodyAgent)), streamedBodyAgent);
}
function supportsCompose(dispatcher) {
  return typeof dispatcher.compose === "function";
}
function withBoundLifecycle(agent, composed, companion) {
  return new Proxy(composed, {
    get: (target2, key) => {
      if (key !== "close" && key !== "destroy") {
        return target2[key];
      }
      const own = agent[key].bind(agent);
      if (!companion)
        return own;
      const other = companion[key].bind(companion);
      return async (...args) => {
        await Promise.all([own(...args), other(...args)]);
      };
    }
  });
}
function createStreamDispatcher(retryOptions, agentOverrides) {
  return new import_undici.RetryAgent(new import_undici.Agent({ ...STREAM_AGENT_OPTIONS, ...agentOverrides }), retryOptions);
}
function createQueueDispatcher() {
  const agent = new import_undici.Agent(getQueueAgentOptions());
  return new import_undici.RetryAgent(supportsCompose(agent) ? agent.compose(deadlineInterceptor(getQueueRequestTimeoutMs())) : agent, RETRY_AGENT_OPTIONS);
}
function getDefaultQueueDispatcher() {
  pools.queueDispatcher ??= createQueueDispatcher();
  return pools.queueDispatcher;
}
function getDefaultDispatcher() {
  pools.dispatcher ??= makeRetryDispatcher(DEFAULT_AGENT_OPTIONS, RETRY_AGENT_OPTIONS);
  return pools.dispatcher;
}
function getDefaultStreamDispatcher() {
  pools.streamDispatcher ??= createStreamDispatcher(STREAM_RETRY_OPTIONS);
  return pools.streamDispatcher;
}
function getDefaultStreamCloseDispatcher() {
  pools.streamCloseDispatcher ??= createStreamDispatcher(STREAM_CLOSE_RETRY_OPTIONS);
  return pools.streamCloseDispatcher;
}

// node_modules/.bun/@workflow+world-vercel@5.6.1+fd0131cfa2565288/node_modules/@workflow/world-vercel/dist/telemetry.js
var otel = globalSingleton("@workflow/world-vercel//telemetry", 1, () => ({
  // Lazy load OpenTelemetry API to make it optional
  apiPromise: null,
  tracerPromise: null
}));
async function getOtelApi() {
  if (!otel.apiPromise) {
    otel.apiPromise = import("./dist-MD27IV33.mjs").catch((error) => {
      if (typeof process !== "undefined" && typeof process.env.DEBUG === "string" && (process.env.DEBUG.includes("workflow:") || process.env.DEBUG === "*")) {
        console.warn("[workflow] @opentelemetry/api unavailable \u2014 world-vercel spans disabled:", error instanceof Error ? error.message : error);
      }
      return null;
    });
  }
  return otel.apiPromise;
}
function workflowDebugEnabled() {
  return typeof process !== "undefined" && typeof process.env.DEBUG === "string" && (process.env.DEBUG.includes("workflow:") || process.env.DEBUG === "*");
}
var otelDiagLogged = false;
function logOtelDiagnosticOnce(otel2, tracer) {
  if (otelDiagLogged || !workflowDebugEnabled())
    return;
  otelDiagLogged = true;
  try {
    const g = globalThis[/* @__PURE__ */ Symbol.for("opentelemetry.js.api.1")];
    const provider = otel2.trace.getTracerProvider();
    const delegate = provider.getDelegate?.() ?? provider;
    const probe = tracer.startSpan("workflow.otel.probe.world_vercel");
    console.warn("[workflow:otel-diag] world-vercel", JSON.stringify({
      globalRegistrationVersion: g?.version ?? null,
      providerCtor: provider?.constructor?.name ?? null,
      delegateCtor: delegate?.constructor?.name ?? null,
      tracerCtor: tracer?.constructor?.name ?? null,
      probeCtor: probe?.constructor?.name ?? null,
      probeRecording: probe.isRecording()
    }));
    probe.end();
  } catch (error) {
    console.warn("[workflow:otel-diag] world-vercel failed:", error instanceof Error ? error.message : error);
  }
}
async function getTracer() {
  if (!otel.tracerPromise) {
    otel.tracerPromise = getOtelApi().then((otelApi) => {
      if (!otelApi)
        return null;
      const tracer = otelApi.trace.getTracer("workflow");
      logOtelDiagnosticOnce(otelApi, tracer);
      return tracer;
    });
  }
  return otel.tracerPromise;
}
async function trace(spanName, ...args) {
  const [tracer, otel2] = await Promise.all([getTracer(), getOtelApi()]);
  const { fn, opts } = typeof args[0] === "function" ? { fn: args[0], opts: {} } : { fn: args[1], opts: args[0] };
  if (!fn)
    throw new Error("Function to trace must be provided");
  if (!tracer || !otel2) {
    return await fn();
  }
  return tracer.startActiveSpan(spanName, opts, async (span) => {
    try {
      const result = await fn(span);
      span.setStatus({ code: otel2.SpanStatusCode.OK });
      return result;
    } catch (e) {
      span.setStatus({
        code: otel2.SpanStatusCode.ERROR,
        message: e.message
      });
      throw e;
    } finally {
      span.end();
    }
  });
}
async function getSpanKind(field) {
  const otel2 = await getOtelApi();
  if (!otel2)
    return void 0;
  return otel2.SpanKind[field];
}
async function injectTraceContextIntoHeaders(headers) {
  for (const [key, value] of Object.entries(await getTraceContextHeaders())) {
    headers.set(key, value);
  }
}
async function getTraceContextHeaders() {
  const otel2 = await getOtelApi();
  if (!otel2)
    return {};
  const carrier = {};
  otel2.propagation.inject(otel2.context.active(), carrier);
  return carrier;
}
function SemanticConvention(...names) {
  return (value) => Object.fromEntries(names.map((name) => [name, value]));
}
var HttpRequestMethod = SemanticConvention("http.request.method");
var UrlFull = SemanticConvention("url.full");
var ServerAddress = SemanticConvention("server.address");
var ServerPort = SemanticConvention("server.port");
var HttpResponseStatusCode = SemanticConvention("http.response.status_code");
var ErrorType = SemanticConvention("error.type");
var NetworkProtocolName = SemanticConvention("network.protocol.name");
var WorldParseFormat = SemanticConvention("workflow.world.parse.format");
var PeerService = SemanticConvention("peer.service");
var RpcSystem = SemanticConvention("rpc.system");
var RpcService = SemanticConvention("rpc.service");
var RpcMethod = SemanticConvention("rpc.method");
var WorkflowRunId = SemanticConvention("workflow.run.id");
var StepId = SemanticConvention("step.id");
var WorkflowStreamName = SemanticConvention("workflow.stream.name");
var WorkflowStreamOperation = SemanticConvention("workflow.stream.operation");
var WorkflowStreamStartIndex = SemanticConvention("workflow.stream.start_index");
var WorkflowEventsTransport = SemanticConvention("workflow.events.transport");
var WorkflowEventsTransportFallback = SemanticConvention("workflow.events.transport_fallback");
var WorkflowHttpTransport = SemanticConvention("workflow.http.transport");
var WorkflowEventType = SemanticConvention("workflow.event.type");
var WorkflowEventInBand = SemanticConvention("workflow.event.in_band");
var WorkflowEventExpectedSeqInBand = SemanticConvention("workflow.event.expected_seq_in_band");
var WorkflowEventSeqInBand = SemanticConvention("workflow.event.seq_in_band");
var WorkflowStepStartMode = SemanticConvention("workflow.step_start.mode");
var WorkflowStepStartOwnerStamped = SemanticConvention("workflow.step_start.owner_stamped");
var WorkflowClientVersion = SemanticConvention("workflow.client.version");
var StepStsoMs = SemanticConvention("step.stso_ms");
var StepLatencyOptimizations = SemanticConvention("step.latency_optimizations");
var WorkflowWsUrl = SemanticConvention("workflow.events.ws.url");
var WorkflowWsRequestId = SemanticConvention("workflow.events.ws.req_id");
var WorkflowWsRequestParts = SemanticConvention("workflow.events.ws.request_parts");
var WorkflowWsReplyParts = SemanticConvention("workflow.events.ws.reply_parts");
var WorkflowWsReconnectAttempt = SemanticConvention("workflow.events.ws.reconnect_attempt");

// node_modules/.bun/@workflow+world-vercel@5.6.1+fd0131cfa2565288/node_modules/@workflow/world-vercel/dist/http-core.js
var REQUEST_TIMEOUT_MS = 6e4;
var TRANSIENT_TRANSPORT_ERROR_CODES = /* @__PURE__ */ new Set([
  "UND_ERR_INFO",
  "UND_ERR_REQ_RETRY",
  "UND_ERR_SOCKET",
  "UND_ERR_CONNECT",
  "UND_ERR_CONNECT_TIMEOUT",
  "UND_ERR_HEADERS_TIMEOUT",
  "UND_ERR_BODY_TIMEOUT",
  "UND_ERR_CLOSED",
  "ECONNRESET",
  "ECONNREFUSED",
  "ENOTFOUND",
  "EAI_AGAIN",
  "EPIPE",
  "ETIMEDOUT",
  // The queue dispatcher's own request deadline (see http-client.ts).
  QUEUE_REQUEST_DEADLINE_CODE
]);
function getTransientTransportCode(error) {
  let current = error;
  for (let depth = 0; current && depth < 8; depth++) {
    const code = current.code;
    if (typeof code === "string" && TRANSIENT_TRANSPORT_ERROR_CODES.has(code)) {
      return code;
    }
    current = current.cause;
  }
  return void 0;
}
function validateHttpUrl(url) {
  const { protocol, username, password } = new URL(url);
  if (protocol !== "http:" && protocol !== "https:") {
    throw new TypeError(`Unsupported URL protocol ${protocol}; expected http: or https:`);
  }
  if (username || password) {
    throw new TypeError("HTTP(S) URLs with embedded credentials are unsupported");
  }
}
var REQUEST_CONSTRUCTION_ERROR_CODES = /* @__PURE__ */ new Set([
  "ERR_INVALID_URL",
  "ERR_INVALID_ARG_TYPE",
  "ERR_INVALID_ARG_VALUE",
  "ERR_INVALID_CHAR",
  "ERR_INVALID_HTTP_TOKEN",
  "ERR_HTTP_INVALID_HEADER_VALUE",
  "ERR_UNESCAPED_CHARACTERS",
  // Undici validates request options and headers during dispatch, after
  // Fetch has constructed the Request (e.g. unsupported Expect headers).
  "UND_ERR_INVALID_ARG",
  "UND_ERR_NOT_SUPPORTED"
]);
function describeTransportFailure(error) {
  const known = getTransientTransportCode(error);
  if (known)
    return known;
  let firstCode;
  let innermostName;
  let current = error;
  for (let depth = 0; current && depth < 8; depth++) {
    const { code, name, message } = current;
    if (name === "Error" && message === "bad port" && code === void 0) {
      return void 0;
    }
    if (typeof code === "string" && code) {
      if (REQUEST_CONSTRUCTION_ERROR_CODES.has(code))
        return void 0;
      firstCode ??= code;
    }
    if (typeof name === "string" && name)
      innermostName = name;
    current = current.cause;
  }
  return firstCode ?? innermostName ?? "unknown";
}
var getRequestTimeoutMs = () => envNumber("WORKFLOW_REQUEST_TIMEOUT_MS", REQUEST_TIMEOUT_MS, {
  integer: true,
  min: 1e4,
  max: 12e4
});
var HTTP_DEBUG_ENABLED = typeof process !== "undefined" && typeof process.env.DEBUG === "string" && (process.env.DEBUG.includes("workflow:") || process.env.DEBUG === "*");
var DIAGNOSTIC_HEADERS = [
  "x-vercel-id",
  "x-vercel-error",
  "x-vercel-mitigated"
];
function getVercelDiagnostics(headers) {
  return DIAGNOSTIC_HEADERS.flatMap((header) => {
    const value = headers.get(header);
    return value ? [`${header}=${value}`] : [];
  });
}
function formatVercelDiagnostics(headers) {
  const diagnostics = getVercelDiagnostics(headers);
  return diagnostics.length > 0 ? ` (${diagnostics.join("; ")})` : "";
}
function httpLog(method, label, response, ms) {
  if (!HTTP_DEBUG_ENABLED)
    return;
  const diagnostics = getVercelDiagnostics(response.headers);
  const suffix = diagnostics.length > 0 ? `; ${diagnostics.join("; ")}` : "";
  console.debug(`[workflow:world-vercel:http] ${method} ${label} -> ${response.status} (${ms}ms${suffix})`);
}
function logCurlRepro(method, url, headers) {
  if (!process.env.DEBUG)
    return;
  const stringifiedHeaders = Array.from(headers.entries()).filter(([key]) => key.toLowerCase() !== "authorization").map(([key, value]) => `-H "${key}: ${value}"`).join(" ");
  console.error(`Failed to fetch, reproduce with:
curl -X ${method} ${stringifiedHeaders} "${url}"`);
}
function parseRetryAfter(value) {
  if (!value)
    return void 0;
  const parsed = parseInt(value, 10);
  if (!Number.isNaN(parsed))
    return parsed;
  const date = Date.parse(value);
  return Number.isNaN(date) ? void 0 : Math.max(0, (date - Date.now()) / 1e3);
}
function headersToRecord(headers) {
  const out = {};
  headers.forEach((value, key) => {
    out[key] = value;
  });
  return out;
}
function recordInBandRefusal(span, error) {
  if (InBandSupersededError.is(error) && error.seqInBand !== void 0) {
    span?.setAttributes(WorkflowEventSeqInBand(error.seqInBand));
  }
}
function inBandCounter(value) {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : void 0;
}
function errorForResponse(status, message, opts = {}) {
  const { retryAfter, code, url, mitigated, details } = opts;
  if (status === 409 && code === "hook-force-claimed") {
    const claimedBy = details && typeof details === "object" ? details.claimedBy : void 0;
    return new HookForceClaimedError("", typeof claimedBy?.runId === "string" ? claimedBy.runId : "unknown", typeof claimedBy?.hookId === "string" ? claimedBy.hookId : void 0);
  }
  if (status === 409 && code === START_HOOK_WIRE_CODES.conflict) {
    const conflict = details && typeof details === "object" ? details : void 0;
    return new HookConflictError(typeof conflict?.token === "string" ? conflict.token : "", typeof conflict?.conflictingRunId === "string" ? conflict.conflictingRunId : void 0);
  }
  if (status === 400 && code === START_HOOK_WIRE_CODES.admissionRejected) {
    const reason = details && typeof details === "object" ? details.reason : void 0;
    return new WorkflowWorldError(message, {
      url,
      status,
      code: START_HOOK_ADMISSION_REJECTED,
      ...typeof reason === "string" ? { reason } : {}
    });
  }
  if (status === 400 && code === START_HOOK_WIRE_CODES.disabled) {
    return new WorkflowWorldError(message, {
      url,
      status,
      code: START_HOOK_ADMISSION_DISABLED,
      reason: "disabled"
    });
  }
  if (status === 409 && code === START_HOOK_WIRE_CODES.candidateCancelled) {
    return new WorkflowWorldError(message, {
      url,
      status,
      code: START_HOOK_CANDIDATE_CANCELLED
    });
  }
  if (status === 409)
    return new EntityConflictError(message);
  if (status === 410) {
    if (code === "stream-expired") {
      const streamDetails = details && typeof details === "object" ? details : void 0;
      const expiredAt = typeof streamDetails?.expiredAt === "string" ? new Date(streamDetails.expiredAt) : void 0;
      return new StreamExpiredError(message, typeof streamDetails?.runId === "string" ? streamDetails.runId : void 0, typeof streamDetails?.streamId === "string" ? streamDetails.streamId : void 0, expiredAt && !Number.isNaN(expiredAt.getTime()) ? expiredAt : void 0);
    }
    return new RunExpiredError(message);
  }
  if (status === 412 && code === IN_BAND_SUPERSEDED_CODE) {
    const counters = details && typeof details === "object" ? details : void 0;
    return new InBandSupersededError(message, {
      seq: inBandCounter(counters?.seq),
      seqInBand: inBandCounter(counters?.seqInBand)
    });
  }
  if (status === 412)
    return new PreconditionFailedError(message, { retryAfter, details });
  if (status === 425)
    return new TooEarlyError(message, { retryAfter });
  if (status === 429) {
    if (isFirewallChallenge429(status, mitigated)) {
      return new WorkflowWorldError(`${message} (x-vercel-mitigated=challenge)`, {
        url,
        status,
        code: "TRANSPORT",
        retryAfter
      });
    }
    return new ThrottleError(message, { retryAfter });
  }
  return new WorkflowWorldError(message, { url, status, code, retryAfter });
}
function isFirewallChallenge429(status, mitigated) {
  return status === 429 && mitigated === "challenge";
}
async function resolveVercelApiToken(opts) {
  return opts?.token ?? process.env.VERCEL_TOKEN ?? await (0, import_oidc.getVercelOidcToken)().catch(() => null);
}
function parseServer(url) {
  try {
    const parsed = new URL(url);
    const secure = parsed.protocol === "https:" || parsed.protocol === "wss:";
    return {
      serverAddress: parsed.hostname,
      serverPort: parsed.port ? parseInt(parsed.port, 10) : secure ? 443 : 80
    };
  } catch {
    return {};
  }
}
function httpClientSpanAttributes(args) {
  const { method, url, peerService } = args;
  const { serverAddress, serverPort } = parseServer(url);
  return {
    ...HttpRequestMethod(method),
    ...UrlFull(url),
    ...serverAddress ? ServerAddress(serverAddress) : {},
    ...serverPort ? ServerPort(serverPort) : {},
    ...PeerService(peerService),
    ...RpcSystem("http"),
    ...RpcService(peerService)
  };
}
async function withHttpClientSpan(opts, fn) {
  const { method, url, peerService = "workflow-server", spanName, attributes } = opts;
  return trace(spanName ?? `http ${method}`, { kind: await getSpanKind("CLIENT") }, async (span) => {
    if (spanName && HTTP_DEBUG_ENABLED && span) {
      const ctx = span.spanContext();
      console.warn("[workflow:otel-diag] span-open", JSON.stringify({
        spanName,
        traceId: ctx.traceId,
        spanId: ctx.spanId,
        recording: span.isRecording()
      }));
    }
    span?.setAttributes(httpClientSpanAttributes({ method, url, peerService }));
    if (attributes)
      span?.setAttributes(attributes);
    return fn(span);
  });
}
function recordClientSpanStatus(span, status) {
  span?.setAttributes({ ...HttpResponseStatusCode(status) });
  if (status < 200 || status >= 300) {
    span?.setAttributes({ ...ErrorType(`HTTP ${status}`) });
  }
}
var STREAM_APPEND_MAX_RETRIES = 5;
var STREAM_APPEND_CONNECT_ERROR_CODES = /* @__PURE__ */ new Set([
  "ECONNREFUSED",
  "ENOTFOUND",
  "EAI_AGAIN",
  "UND_ERR_CONNECT_TIMEOUT"
]);
async function fetchStreamAppend(request, signal) {
  let response;
  const waitOutThrottle = createThrottleWaiter("appending stream chunks", "bounded", async () => {
    await response.body?.cancel().catch(() => {
    });
  });
  for (let retry = 0; ; retry++) {
    try {
      response = await request(retry);
    } catch (error) {
      const code = getTransientTransportCode(error);
      if (retry === STREAM_APPEND_MAX_RETRIES || !code || !STREAM_APPEND_CONNECT_ERROR_CODES.has(code)) {
        throw error;
      }
      await sleep(500 * 2 ** retry, signal);
      continue;
    }
    if (response.status !== 429 || isFirewallChallenge429(response.status, response.headers.get("x-vercel-mitigated")) || retry === STREAM_APPEND_MAX_RETRIES) {
      return response;
    }
    const throttle = {
      retryAfter: parseRetryAfter(response.headers.get("Retry-After"))
    };
    try {
      await waitOutThrottle(throttle, signal);
    } catch (error) {
      if (error === throttle)
        return response;
      throw error;
    }
  }
}
async function instrumentedFetch(opts) {
  const { method, url, headers, body, dispatcher, peerService, timeoutMs = getRequestTimeoutMs(), signal: callerSignal, retryStreamAppend = false, injectTraceContext = true, cacheBust = true, logLabel, buildError, spanName, attributes, durationAttribute, onTransportOutcome, deferTransportSuccessUntilBody = false, onRequestDispatched, transportErrorCode = "TRANSPORT" } = opts;
  const label = logLabel ?? url;
  validateHttpUrl(url);
  const retryAppend = retryStreamAppend && method === "PUT" && !!dispatcher;
  const requestBody = retryAppend && body instanceof Uint8Array ? Uint8Array.from(body) : body;
  return withHttpClientSpan({ method, url, peerService, spanName, attributes }, async (span) => {
    if (injectTraceContext)
      await injectTraceContextIntoHeaders(headers);
    const timeoutSignal = timeoutMs != null ? AbortSignal.timeout(timeoutMs) : void 0;
    const signal = callerSignal && timeoutSignal ? AbortSignal.any([callerSignal, timeoutSignal]) : callerSignal ?? timeoutSignal;
    const nodeAgents = dispatcher ? void 0 : getNodeHttpAgents();
    span?.setAttributes({
      ...WorkflowHttpTransport(nodeAgents ? "node-http" : "undici")
    });
    const start = Date.now();
    let response;
    const request = (retry = 0) => {
      signal?.throwIfAborted();
      if (cacheBust)
        headers.set("X-Request-Time", Date.now().toString());
      const pending = nodeAgents ? nodeHttpFetch(url, {
        method,
        headers,
        body: requestBody,
        signal,
        agents: nodeAgents,
        // Match undici's per-phase defaults (which the undici agents
        // inherit implicitly): without these the node:http path arms no
        // stalled-socket deadline, and a `timeoutMs: null` caller would
        // have no deadline at all.
        headersTimeoutMs: NODE_HTTP_HEADERS_TIMEOUT_MS,
        bodyTimeoutMs: NODE_HTTP_BODY_TIMEOUT_MS
      }) : fetch(url, {
        method,
        headers,
        body: requestBody,
        signal,
        // Every Worlds endpoint answers directly, so a 3xx is a
        // misdirected request, not a hop to take. Following it would
        // re-send `x-vercel-trusted-oidc-idp-token` to whatever host the
        // `Location` names — fetch only strips `Authorization` across
        // origins, not other credential headers. Matches the node:http
        // transport, which never follows redirects.
        redirect: "manual",
        // eslint-disable-next-line @typescript-eslint/no-explicit-any -- undici dispatcher type doesn't match @types/node's RequestInit
        dispatcher
      });
      if (retry === 0)
        onRequestDispatched?.();
      return pending;
    };
    try {
      response = await (retryAppend ? fetchStreamAppend(request, signal) : request());
    } catch (error) {
      const elapsed = Date.now() - start;
      onTransportOutcome?.(error);
      if (error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError")) {
        const message = `${method} ${label} timed out after ${elapsed}ms`;
        const errorCode = transportErrorCode === "STREAM_ERROR" ? "STREAM_ERROR" : "TIMEOUT";
        const timeoutError = errorCode === "STREAM_ERROR" ? new StreamError(message, { url, cause: error }) : new WorkflowWorldError(message, {
          url,
          code: errorCode,
          cause: error
        });
        span?.setAttributes({ ...ErrorType(errorCode) });
        span?.recordException?.(timeoutError);
        throw timeoutError;
      }
      const transportCode = describeTransportFailure(error);
      if (transportCode) {
        const message = `${method} ${label} transport failure after ${elapsed}ms (${transportCode})`;
        const errorCode = transportErrorCode === "STREAM_ERROR" ? "STREAM_ERROR" : "TRANSPORT";
        const transportError = errorCode === "STREAM_ERROR" ? new StreamError(message, { url, cause: error }) : new WorkflowWorldError(message, {
          url,
          code: errorCode,
          cause: error
        });
        span?.setAttributes({ ...ErrorType(errorCode) });
        span?.recordException?.(transportError);
        throw transportError;
      }
      throw error;
    }
    const ms = Date.now() - start;
    if (response.ok && !deferTransportSuccessUntilBody) {
      onTransportOutcome?.(void 0, response);
    }
    httpLog(method, label, response, ms);
    recordClientSpanStatus(span, response.status);
    if (durationAttribute)
      span?.setAttributes({ [durationAttribute]: ms });
    if (!response.ok) {
      logCurlRepro(method, url, headers);
      if (buildError) {
        let error2;
        try {
          error2 = await buildError(response);
        } catch (cause) {
          const transportCode = getTransientTransportCode(cause);
          if (transportCode) {
            onTransportOutcome?.(cause, response);
            const message = `${method} ${label} response body transport failure (${transportCode})`;
            const mappedError = transportErrorCode === "STREAM_ERROR" ? new StreamError(message, { url, cause }) : new WorkflowWorldError(message, {
              url,
              code: "TRANSPORT",
              cause
            });
            span?.setAttributes({ ...ErrorType(transportErrorCode) });
            span?.recordException?.(mappedError);
            throw mappedError;
          }
          onTransportOutcome?.(void 0, response);
          throw cause;
        }
        onTransportOutcome?.(void 0, response);
        recordInBandRefusal(span, error2);
        span?.recordException?.(error2);
        throw error2;
      }
      let text = "";
      try {
        text = await response.text();
        onTransportOutcome?.(void 0, response);
      } catch (cause) {
        onTransportOutcome?.(cause, response);
      }
      const error = errorForResponse(response.status, `${method} ${label} -> HTTP ${response.status}: ${response.statusText}${text ? ` ${text}` : ""}${formatVercelDiagnostics(response.headers)}`, {
        url,
        retryAfter: parseRetryAfter(response.headers.get("Retry-After"))
      });
      span?.recordException?.(error);
      throw error;
    }
    return response;
  });
}

// node_modules/.bun/@workflow+world-vercel@5.6.1+fd0131cfa2565288/node_modules/@workflow/world-vercel/dist/utils.js
var import_oidc2 = __toESM(require_dist(), 1);
import os from "node:os";
import { inspect } from "node:util";
var WORKFLOW_SERVER_URL_OVERRIDE = "";
var IDEMPOTENT_METHODS = /* @__PURE__ */ new Set(["GET", "HEAD"]);
var MAX_BODY_PARSE_RETRIES = 2;
var BODY_PARSE_RETRY_BASE_MS = 100;
var getWorkflowServerUrlOverride = () => WORKFLOW_SERVER_URL_OVERRIDE || process.env.VERCEL_WORKFLOW_SERVER_URL || "";
var DEFAULT_RESOLVE_DATA_OPTION = "all";
function deserializeError(obj) {
  return obj;
}
var joinUserAgentProducts = (...products) => products.filter(Boolean).join(" ");
var getUserAgent = () => {
  const deploymentId = process.env.VERCEL_DEPLOYMENT_ID;
  if (deploymentId) {
    return `@workflow/world-vercel/${version} node-${process.version} ${os.platform()} (${os.arch()}) ${deploymentId}`;
  }
  return `@workflow/world-vercel/${version} node-${process.version} ${os.platform()} (${os.arch()})`;
};
var getHttpUrl = (config) => {
  const projectConfig = config?.projectConfig;
  const defaultHost = getWorkflowServerUrlOverride() || "https://vercel-workflow.com";
  const customProxyUrl = process.env.WORKFLOW_VERCEL_BACKEND_URL;
  const defaultProxyUrl = "https://api.vercel.com/v1/workflow";
  const usingProxy = Boolean(projectConfig?.projectId && projectConfig?.teamId);
  const baseUrl = usingProxy ? customProxyUrl || defaultProxyUrl : `${defaultHost}/api`;
  return { baseUrl, usingProxy };
};
var resolveClientEnvironment = (config) => {
  const projectConfig = config?.projectConfig;
  if (projectConfig) {
    return projectConfig.environment || "production";
  }
  return process.env.VERCEL_TARGET_ENV || process.env.VERCEL_ENV || void 0;
};
var getHeaders = (config, options) => {
  const projectConfig = config?.projectConfig;
  const headers = new Headers(config?.headers);
  headers.set("User-Agent", joinUserAgentProducts(getUserAgent(), headers.get("User-Agent")));
  if (projectConfig) {
    headers.set(
      "x-vercel-environment",
      // biome-ignore lint/style/noNonNullAssertion: projectConfig is present, so the helper always returns a string
      resolveClientEnvironment(config)
    );
    if (projectConfig.projectId) {
      headers.set("x-vercel-project-id", projectConfig.projectId);
    }
    if (projectConfig.teamId) {
      headers.set("x-vercel-team-id", projectConfig.teamId);
    }
  }
  const workflowServerUrlOverride = getWorkflowServerUrlOverride();
  if (workflowServerUrlOverride && options.usingProxy) {
    headers.set("x-vercel-workflow-api-url", workflowServerUrlOverride);
  }
  return headers;
};
async function getHttpConfig(config) {
  const { baseUrl, usingProxy } = getHttpUrl(config);
  const headers = getHeaders(config, { usingProxy });
  if (usingProxy) {
    if (!config?.token) {
      throw new Error(`world-vercel: api-workflow proxy requested (${baseUrl}) but no Vercel auth token was provided. Pass one as \`config.token\` (the SDK reads it from \`WORKFLOW_VERCEL_AUTH_TOKEN\`).`);
    }
    headers.set("Authorization", `Bearer ${config.token}`);
  } else {
    let oidcToken;
    try {
      oidcToken = await (0, import_oidc2.getVercelOidcToken)();
    } catch {
    }
    const authToken = config?.token ?? oidcToken;
    if (authToken) {
      headers.set("Authorization", `Bearer ${authToken}`);
    }
    if (oidcToken) {
      headers.set("x-vercel-trusted-oidc-idp-token", oidcToken);
    }
  }
  return { baseUrl, headers, usingProxy };
}
async function makeRequest({ endpoint, options = {}, config = {}, schema, data, onResponse, retryConnectTimeout = false }) {
  const method = (options.method || "GET").toUpperCase();
  const { baseUrl, headers } = await getHttpConfig(config);
  const url = `${baseUrl}${endpoint}`;
  validateHttpUrl(url);
  return trace(`http ${method}`, { kind: await getSpanKind("CLIENT") }, async (span) => {
    span?.setAttributes(httpClientSpanAttributes({
      method,
      url,
      peerService: "workflow-server"
    }));
    headers.set("Accept", "application/cbor");
    await injectTraceContextIntoHeaders(headers);
    let body;
    if (data !== void 0) {
      headers.set("Content-Type", "application/cbor");
      body = encode(data);
    }
    const canRetryRead = IDEMPOTENT_METHODS.has(method);
    let parseResult;
    let responseDiagnostics = "";
    for (let attempt = 0; ; attempt++) {
      headers.set("X-Request-Time", Date.now().toString());
      const timeoutSignal = AbortSignal.timeout(getRequestTimeoutMs());
      const signal = options.signal ? AbortSignal.any([options.signal, timeoutSignal]) : timeoutSignal;
      const nodeAgents = getNodeHttpAgents(config);
      const undiciRequest = nodeAgents ? void 0 : new Request(url, {
        ...options,
        body,
        headers,
        signal,
        // The workflow API answers directly, so a 3xx is a misdirected
        // request rather than a hop to take. Following it would re-send
        // `x-vercel-trusted-oidc-idp-token` to whatever host the
        // `Location` names — fetch only strips `Authorization` across
        // origins, not other credential headers. Matches the node:http
        // transport, which never follows redirects.
        redirect: "manual"
      });
      const undiciDispatcher = nodeAgents ? void 0 : getDispatcher(config);
      span?.setAttributes({
        ...WorkflowHttpTransport(nodeAgents ? "node-http" : "undici")
      });
      const fetchStart = Date.now();
      let response;
      try {
        response = nodeAgents ? await nodeHttpFetch(url, {
          method,
          headers,
          body,
          signal,
          agents: nodeAgents,
          // Match undici's per-phase defaults (which the undici agents
          // inherit implicitly): without these the node:http path arms
          // no stalled-socket deadline.
          headersTimeoutMs: NODE_HTTP_HEADERS_TIMEOUT_MS,
          bodyTimeoutMs: NODE_HTTP_BODY_TIMEOUT_MS
        }) : await fetch(undiciRequest, {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any -- undici v7 dispatcher types don't match @types/node's RequestInit
          dispatcher: undiciDispatcher
        });
      } catch (error) {
        const elapsed = Date.now() - fetchStart;
        if (error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError")) {
          const timeoutError = new WorkflowWorldError(`${method} ${endpoint} timed out after ${elapsed}ms`, { url, code: "TIMEOUT", cause: error });
          span?.setAttributes({ ...ErrorType("TIMEOUT") });
          span?.recordException?.(timeoutError);
          throw timeoutError;
        }
        const transportCode = describeTransportFailure(error);
        if (transportCode) {
          if (retryConnectTimeout && canRetryRead && transportCode === "UND_ERR_CONNECT_TIMEOUT" && attempt === 0) {
            await new Promise((resolve) => setTimeout(resolve, BODY_PARSE_RETRY_BASE_MS));
            continue;
          }
          const transportError = new WorkflowWorldError(`${method} ${endpoint} transport failure after ${elapsed}ms (${transportCode})`, { url, code: "TRANSPORT", cause: error });
          span?.setAttributes({ ...ErrorType("TRANSPORT") });
          span?.recordException?.(transportError);
          throw transportError;
        }
        throw error;
      }
      const fetchMs = Date.now() - fetchStart;
      responseDiagnostics = formatVercelDiagnostics(response.headers);
      httpLog(method, endpoint, response, fetchMs);
      span?.setAttributes({
        ...HttpResponseStatusCode(response.status)
      });
      if (!response.ok) {
        const errorData = await parseResponseBody(response).then((r) => r.data).catch(() => ({}));
        const errorCode = errorData.code ?? errorData.error;
        logCurlRepro(method, url, headers);
        const retryAfter = parseRetryAfter(response.headers.get("Retry-After"));
        const defaultMessage = (errorData.message || `${method} ${endpoint} -> HTTP ${response.status}: ${response.statusText}`) + responseDiagnostics;
        const error = errorForResponse(response.status, defaultMessage, {
          url,
          code: errorCode,
          retryAfter,
          mitigated: response.headers.get("x-vercel-mitigated"),
          details: errorData.details
        });
        span?.setAttributes({
          ...ErrorType(errorCode || `HTTP ${response.status}`)
        });
        span?.recordException?.(error);
        throw error;
      }
      onResponse?.(response);
      try {
        parseResult = await trace("world.parse", async (parseSpan) => {
          const result2 = await parseResponseBody(response);
          const contentType = response.headers.get("Content-Type") || "";
          const isCbor = contentType.includes("application/cbor");
          parseSpan?.setAttributes({
            ...WorldParseFormat(isCbor ? "cbor" : "json")
          });
          return result2;
        });
        break;
      } catch (error) {
        if (canRetryRead && attempt < MAX_BODY_PARSE_RETRIES) {
          const backoffMs = BODY_PARSE_RETRY_BASE_MS * 2 ** attempt;
          span?.setAttributes({
            ...ErrorType("PARSE_ERROR_RETRYING")
          });
          if (HTTP_DEBUG_ENABLED) {
            console.debug(`[workflow:world-vercel:http] ${method} ${endpoint} body parse failed (attempt ${attempt + 1}/${MAX_BODY_PARSE_RETRIES + 1}); retrying in ${backoffMs}ms: ${error}`);
          }
          await new Promise((resolve) => setTimeout(resolve, backoffMs));
          continue;
        }
        const contentType = response.headers.get("Content-Type") || "unknown";
        throw new WorkflowWorldError(`Failed to parse response body for ${method} ${endpoint}${responseDiagnostics} (Content-Type: ${contentType}):

${error}`, { url, code: "PARSE_ERROR", cause: error });
      }
    }
    const result = await trace("world.validate", async () => {
      const validationResult = schema.safeParse(parseResult.data);
      if (!validationResult.success) {
        const issues = validationResult.error.issues.map((i) => `  ${i.path.length > 0 ? i.path.join(".") : "<root>"}: ${i.message}`).join("\n");
        const debugContext = process.env.DEBUG ? `

Response context: ${parseResult.getDebugContext()}` : "";
        throw new WorkflowWorldError(`Schema validation failed for ${method} ${endpoint}${responseDiagnostics}:
${issues}${debugContext}`, { url, code: "SCHEMA_VALIDATION", cause: validationResult.error });
      }
      return validationResult.data;
    });
    return result;
  });
}
var MAX_PREVIEW_LENGTH = 500;
function createPreview(data) {
  const str = inspect(data, { depth: 3, maxArrayLength: 10, breakLength: 120 });
  return str.length > MAX_PREVIEW_LENGTH ? `${str.slice(0, MAX_PREVIEW_LENGTH)}...` : str;
}
async function parseResponseBody(response) {
  const contentType = response.headers.get("Content-Type") || "";
  if (contentType.includes("application/cbor")) {
    const buffer = await response.arrayBuffer();
    const data2 = decode(new Uint8Array(buffer));
    return {
      data: data2,
      getDebugContext: () => `Content-Type: ${contentType}, ${buffer.byteLength} bytes (CBOR), preview: ${createPreview(data2)}`
    };
  }
  const text = await response.text();
  const data = JSON.parse(text);
  return {
    data,
    getDebugContext: () => `Content-Type: ${contentType}, ${text.length} bytes, preview: ${createPreview(data)}`
  };
}

// node_modules/.bun/@workflow+world-vercel@5.6.1+fd0131cfa2565288/node_modules/@workflow/world-vercel/dist/ws-parts.js
var WS_FLAGS_HEADER = "x-workflow-ws-flags";
var WS_FLAG_FRAME_PARTS = "frame-parts";
var WS_FLAG_RUN_HEARTBEAT = "run-heartbeat";
var WS_CLIENT_FLAGS = [
  WS_FLAG_FRAME_PARTS,
  WS_FLAG_RUN_HEARTBEAT
];
var WS_PART_TYPE = "part";
var DEFAULT_WS_MAX_MESSAGE_BYTES = 12 * 1024 * 1024;
var MAX_WS_MAX_MESSAGE_BYTES = 16 * 1024 * 1024;
var MIN_WS_MAX_MESSAGE_BYTES = 2 * 1024 * 1024;
function wsMaxMessageBytes() {
  return envNumber("WORKFLOW_WS_MAX_MESSAGE_BYTES", DEFAULT_WS_MAX_MESSAGE_BYTES, {
    min: MIN_WS_MAX_MESSAGE_BYTES,
    max: MAX_WS_MAX_MESSAGE_BYTES,
    integer: true
  });
}
function encodeWsFrameMessages(meta, body, maxMessageBytes) {
  const whole = encodeFrame(meta, body);
  if (whole.byteLength <= maxMessageBytes)
    return [whole];
  if (body.byteLength > WS_MAX_FRAME_BYTES) {
    throw new WsFrameTooLargeError(`ws frame body of ${body.byteLength} bytes is over the ${WS_MAX_FRAME_BYTES}-byte limit for a split frame`);
  }
  const reqId = meta.reqId;
  if (!isClientReqId(reqId)) {
    throw new Error(`ws frame of ${whole.byteLength} bytes exceeds the ${maxMessageBytes}-byte message limit and has no reqId to split it under`);
  }
  const bound = body.byteLength + 1;
  const firstHeaderBytes = encodeFrame({ ...meta, partIndex: 0, partCount: bound }, EMPTY).byteLength;
  const continuationHeaderBytes = encodeFrame(continuationMeta(reqId, bound, bound), EMPTY).byteLength;
  const firstSlice = maxMessageBytes - firstHeaderBytes;
  const continuationSlice = maxMessageBytes - continuationHeaderBytes;
  if (firstSlice <= 0 || continuationSlice <= 0) {
    throw new Error(`ws frame meta does not fit in the ${maxMessageBytes}-byte message limit`);
  }
  const rest = body.byteLength - firstSlice;
  const partCount = 1 + Math.ceil(rest / continuationSlice);
  if (partCount > WS_MAX_PART_COUNT) {
    throw new Error(`ws frame of ${whole.byteLength} bytes needs ${partCount} parts at a ${maxMessageBytes}-byte message limit; at most ${WS_MAX_PART_COUNT} are allowed`);
  }
  const messages = [
    encodeFrame({ ...meta, partIndex: 0, partCount }, body.subarray(0, firstSlice))
  ];
  for (let index = 1; index < partCount; index++) {
    const start = firstSlice + (index - 1) * continuationSlice;
    messages.push(encodeFrame(continuationMeta(reqId, index, partCount), body.subarray(start, Math.min(start + continuationSlice, body.byteLength))));
  }
  return messages;
}
var EMPTY = new Uint8Array(0);
function splitEncodedFrame(frame, maxMessageBytes) {
  if (frame.byteLength <= maxMessageBytes)
    return [frame];
  const { meta, body } = decodeFrame(frame);
  return encodeWsFrameMessages(meta, body, maxMessageBytes);
}
function continuationMeta(reqId, partIndex, partCount) {
  return { type: WS_PART_TYPE, reqId, partIndex, partCount };
}
var WsFrameTooLargeError = class extends Error {
  name = "WsFrameTooLargeError";
};
var WsPartProtocolError = class extends Error {
  name = "WsPartProtocolError";
};
var WS_MAX_FRAME_BYTES = 256 * 1024 * 1024;
var WS_MAX_OPEN_FRAMES = 1;
var WS_MAX_PART_COUNT = 257;
var WsPartAssembler = class {
  open = /* @__PURE__ */ new Map();
  maxFrameBytes;
  maxBodyBytes;
  onTooLarge;
  maxOpenFrames;
  maxPartCount;
  wanted;
  onDiscarded;
  constructor(options = {}) {
    this.maxFrameBytes = options.maxFrameBytes ?? WS_MAX_FRAME_BYTES;
    this.maxBodyBytes = Math.min(options.maxBodyBytes ?? this.maxFrameBytes, this.maxFrameBytes);
    this.onTooLarge = options.onTooLarge ?? (() => {
    });
    this.maxOpenFrames = options.maxOpenFrames ?? WS_MAX_OPEN_FRAMES;
    this.maxPartCount = options.maxPartCount ?? WS_MAX_PART_COUNT;
    this.wanted = options.wanted ?? (() => true);
    this.onDiscarded = options.onDiscarded ?? (() => {
    });
  }
  accept(frame) {
    const { meta, body } = frame;
    if (meta.type === WS_PART_TYPE)
      return this.continue(meta, body);
    const { reqId, partIndex, partCount } = meta;
    if (!("partIndex" in meta) && !("partCount" in meta)) {
      if (isClientReqId(reqId) && this.open.has(reqId)) {
        throw new WsPartProtocolError(`whole frame for reqId ${reqId} while its split frame is open`);
      }
      return frame;
    }
    if (!isClientReqId(reqId)) {
      throw new WsPartProtocolError("first part has no valid reqId");
    }
    if (partIndex !== 0) {
      throw new WsPartProtocolError(`first part for reqId ${reqId} has partIndex ${String(partIndex)}, expected 0`);
    }
    if (!isPartCount(partCount) || partCount > this.maxPartCount) {
      throw new WsPartProtocolError(`first part for reqId ${reqId} has invalid partCount ${String(partCount)} (2..${this.maxPartCount})`);
    }
    if (this.open.has(reqId)) {
      throw new WsPartProtocolError(`second first part for reqId ${reqId} while one is open`);
    }
    if (this.open.size >= this.maxOpenFrames) {
      throw new WsPartProtocolError(`more than ${this.maxOpenFrames} split frames open at once`);
    }
    const { partIndex: _index, partCount: _count, ...frameMeta } = meta;
    const entry = {
      meta: frameMeta,
      partCount,
      nextIndex: 1,
      chunks: [],
      bytes: 0,
      discard: !this.wanted(reqId),
      tooLarge: false
    };
    this.open.set(reqId, entry);
    this.addChunk(reqId, entry, body);
    return void 0;
  }
  /** Number of split frames still arriving. */
  get openFrames() {
    return this.open.size;
  }
  continue(meta, body) {
    const keys = Object.keys(meta);
    if (keys.length !== 4 || !("reqId" in meta) || !("partIndex" in meta) || !("partCount" in meta)) {
      throw new WsPartProtocolError(`continuation part must have exactly type, reqId, partIndex and partCount, got ${keys.join(", ")}`);
    }
    const { reqId, partIndex, partCount } = meta;
    if (!isClientReqId(reqId)) {
      throw new WsPartProtocolError("continuation part has no valid reqId");
    }
    const entry = this.open.get(reqId);
    if (!entry) {
      throw new WsPartProtocolError(`continuation part for reqId ${reqId} with no open frame`);
    }
    if (partCount !== entry.partCount) {
      throw new WsPartProtocolError(`continuation part for reqId ${reqId} has partCount ${String(partCount)}, expected ${entry.partCount}`);
    }
    if (partIndex !== entry.nextIndex) {
      throw new WsPartProtocolError(`continuation part for reqId ${reqId} has partIndex ${String(partIndex)}, expected ${entry.nextIndex}`);
    }
    const last = entry.nextIndex === entry.partCount - 1;
    this.addChunk(reqId, entry, body);
    entry.nextIndex++;
    if (!last)
      return void 0;
    this.close(reqId);
    if (entry.tooLarge) {
      this.onTooLarge(reqId, entry.bytes);
      return void 0;
    }
    if (entry.discard) {
      this.onDiscarded(reqId);
      return void 0;
    }
    const joined = new Uint8Array(entry.bytes);
    let offset = 0;
    for (const chunk of entry.chunks) {
      joined.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return { meta: entry.meta, body: joined };
  }
  addChunk(reqId, entry, body) {
    if (entry.bytes + body.byteLength > this.maxFrameBytes) {
      this.close(reqId);
      throw new WsPartProtocolError(`frame for reqId ${reqId} exceeds ${this.maxFrameBytes} bytes`);
    }
    entry.bytes += body.byteLength;
    if (!entry.discard && entry.bytes > this.maxBodyBytes) {
      entry.discard = true;
      entry.tooLarge = true;
      entry.chunks = [];
    }
    if (entry.discard)
      return;
    entry.chunks.push(body.slice());
  }
  /** Forget an open frame, releasing its buffered bytes. */
  close(reqId) {
    this.open.delete(reqId);
  }
};
function isClientReqId(value) {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}
function isPartCount(value) {
  return typeof value === "number" && Number.isInteger(value) && value >= 2;
}

// node_modules/.bun/@workflow+world-vercel@5.6.1+fd0131cfa2565288/node_modules/@workflow/world-vercel/dist/ws-transport-enabled.js
function isWsEventsTransportEnabled() {
  return process.env.WORKFLOW_EVENTS_TRANSPORT?.trim().toLowerCase() !== "http";
}
function wsEventsTransportOverrideWorkflows() {
  const raw = process.env.WORKFLOW_EVENTS_TRANSPORT_WS_OVERRIDE_WORKFLOWS;
  if (!raw)
    return [];
  return raw.split(",").map((token) => token.trim()).filter((token) => token.length > 0);
}
function isWsEventsTransportEnabledForWorkflow(workflowName) {
  if (isWsEventsTransportEnabled())
    return true;
  if (!workflowName)
    return false;
  const functionName = workflowName.slice(workflowName.lastIndexOf("//") + 2);
  return wsEventsTransportOverrideWorkflows().some((token) => token === workflowName || token === functionName);
}
function isWsEventsTransportPossible() {
  return isWsEventsTransportEnabled() || wsEventsTransportOverrideWorkflows().length > 0;
}
function isWsEventsTransportStrict() {
  const raw = process.env.WORKFLOW_INTERNAL_EVENTS_TRANSPORT_STRICT;
  return raw === "1" || raw === "true";
}
function isWsStreamsTransportEnabled() {
  return process.env.WORKFLOW_STREAMS_TRANSPORT?.trim().toLowerCase() !== "http";
}

// node_modules/.bun/@workflow+world-vercel@5.6.1+fd0131cfa2565288/node_modules/@workflow/world-vercel/dist/ws-transport.js
var WsTransportError = class extends Error {
  constructor(message, opts) {
    super(message, { cause: opts?.cause });
    this.name = "WsTransportError";
  }
};
var RUN_EVENT_FRAME_TYPE = "run_event";
var RUN_HEARTBEAT_FRAME_TYPE = "run_heartbeat";
var MALFORMED_FRAME_REQ_ID = -1;
var RECONNECT_MAX_ATTEMPTS = 5;
var RECONNECT_BASE_DELAY_MS = 100;
var RECONNECT_MAX_DELAY_MS = 5e3;
function readAuthorization(headers) {
  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() === "authorization")
      return value;
  }
  return null;
}
function errorFrameMessage(body) {
  if (body.byteLength === 0)
    return "(no message)";
  const text = new TextDecoder().decode(body);
  try {
    const parsed = JSON.parse(text);
    return typeof parsed.message === "string" ? parsed.message : text;
  } catch {
    return text;
  }
}
function describeError(err) {
  return err instanceof Error ? err.message : String(err);
}
var WsEventsTransport = class {
  wsUrl;
  getHeaders;
  connection = null;
  connecting = null;
  reconnectAttempts = 0;
  reconnectTimer = null;
  /** Number of `open()` calls not yet matched by a `release()`. The socket goes
   *  away at zero. A refcount rather than a flag because concurrent invocations
   *  for one run share this instance; see `open`. */
  openCount = 0;
  /** Set by `close()`. Suppresses reconnects so an intentional teardown can't
   *  be undone by the close handler it triggers. */
  closed = false;
  /** Reason from the most recent `drain`, consumed by the close that follows. */
  lastDrainReason = null;
  /** A drain said the *token* expired, not that the socket aged out, so the
   *  next connect must not reuse the same bearer. */
  needsFreshToken = false;
  /** Authorization the current socket was opened with, so a forced refresh can
   *  tell whether it actually produced a new one. */
  lastAuthorization = null;
  /** Live-feed subscribers on the current connection. */
  pushSubscribers = /* @__PURE__ */ new Set();
  constructor(wsUrl, getHeaders2) {
    this.wsUrl = wsUrl;
    this.getHeaders = getHeaders2;
  }
  /** Send one request frame and wait for its matching reply. `buildFrame`
   *  receives the reqId to embed in the meta before framing. */
  async request(buildFrame, options = {}) {
    if (this.closed) {
      throw new WsTransportError(`world-vercel events WS channel for ${this.wsUrl} is closed`);
    }
    const conn = await this.ensureConnected();
    const reqId = conn.nextReqId++;
    const messages = splitEncodedFrame(buildFrame(reqId), wsMaxMessageBytes());
    options.onMessages?.(messages.length);
    const timeoutMs = getRequestTimeoutMs();
    let deadline;
    try {
      const reply = await new Promise((resolve, reject) => {
        conn.pending.set(reqId, { resolve, reject });
        deadline = setTimeout(() => {
          if (!conn.pending.delete(reqId))
            return;
          reject(new WsTransportError(`world-vercel events WS request ${reqId} to ${this.wsUrl} timed out after ${timeoutMs}ms with no reply`));
          this.failConnection(conn, `world-vercel events WS connection to ${this.wsUrl} abandoned after request ${reqId} timed out`);
          this.close("request timed out");
        }, timeoutMs);
        deadline.unref?.();
        const onSent = (err) => {
          if (!err)
            return;
          if (conn.pending.delete(reqId)) {
            reject(new WsTransportError(`world-vercel events WS send failed: ${describeError(err)}`, { cause: err }));
          }
        };
        for (const message of messages)
          conn.ws.send(message, onSent);
      });
      return { ...reply, requestParts: messages.length };
    } finally {
      if (deadline !== void 0)
        clearTimeout(deadline);
    }
  }
  /**
   * Register a live-feed subscriber. Returns its removal, which is idempotent.
   * The subscriber is told once when the connection closes, and is removed
   * then: a subscription does not survive a reconnect.
   */
  addPushSubscriber(subscriber) {
    this.pushSubscribers.add(subscriber);
    return () => {
      this.pushSubscribers.delete(subscriber);
    };
  }
  closePushSubscribers(reason) {
    if (this.pushSubscribers.size === 0)
      return;
    const subscribers = [...this.pushSubscribers];
    this.pushSubscribers.clear();
    const error = new WsTransportError(reason);
    for (const subscriber of subscribers) {
      try {
        subscriber.onClose(error);
      } catch (err) {
        console.error(`world-vercel: ws live-feed subscriber threw on close: ${describeError(err)}`);
      }
    }
  }
  /**
   * Claim the channel and start connecting. Called once per invocation that
   * intends to write, at the point the run id is known. Connecting lazily on
   * the first write instead bills the handshake (plus the OIDC mint riding it)
   * to whichever event happens to be written first; when that's a `step_started`
   * issued as the step body already runs, its server-recorded timestamp lands
   * after the work it timestamps and the step reads as shorter than it was.
   *
   * Fire-and-forget: the connect is unawaited, and `request` awaits the same
   * promise, so a write issued while the handshake is still in flight joins it
   * rather than racing it.
   *
   * A failed connect closes the channel rather than leaving it registered for
   * `request` to retry, which is what keeps this path from being *worse* than
   * HTTP: writes resolve no channel and take the pooled HTTP route instead of
   * paying another handshake attempt each.
   *
   * A write that times out closes the channel too; other failed writes leave it registered.
   */
  open() {
    if (this.closed)
      return;
    this.openCount++;
    if (this.connection !== null || this.connecting !== null)
      return;
    void this.ensureConnected().catch(() => {
      this.close("connect failed");
    });
  }
  /**
   * Give up this invocation's claim, dropping the socket once the last holder
   * does. Concurrent invocations for one run share this instance (a run's
   * step messages ride the flow topic unkeyed, so its steps can be separate
   * invocations of the same container), and the first to finish must
   * not tear the socket out from under the others.
   *
   * Unbalanced calls are inert: without a matching `open` there is nothing to
   * release, and the count floors at zero rather than going negative and
   * pinning the socket for the life of the process.
   */
  release(reason) {
    if (this.openCount === 0)
      return;
    this.openCount--;
    if (this.openCount === 0)
      this.close(reason);
  }
  /**
   * Drop the socket and evict this transport from the cache. Terminal, not a
   * pause: the instance stays closed and a later `openWsChannel` for the same
   * run constructs a fresh one. Idempotent. Safe with work in flight: those
   * requests fail through the socket's own `close` handler, same as any other
   * close.
   */
  close(reason) {
    if (this.closed)
      return;
    this.closed = true;
    this.openCount = 0;
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (wsState.transports.get(this.wsUrl) === this) {
      wsState.transports.delete(this.wsUrl);
    }
    const conn = this.connection;
    this.connection = null;
    this.closePushSubscribers(`world-vercel events WS channel for ${this.wsUrl} closed (${reason})`);
    conn?.ws.close(1e3, reason);
  }
  /**
   * Whether a request now would go out at once: the socket finished its
   * handshake and is open. False while the first handshake (or a reconnect)
   * is still in flight, when a request would wait for it.
   */
  isConnected() {
    return !this.closed && this.connection?.ws.readyState === import_websocket.default.OPEN;
  }
  ensureConnected() {
    const conn = this.connection;
    if (conn && conn.ws.readyState === import_websocket.default.OPEN) {
      return Promise.resolve(conn);
    }
    this.connecting ??= this.connectWithSpan().finally(() => {
      this.connecting = null;
    });
    return this.connecting;
  }
  /**
   * Resolve the headers for one upgrade request, once per socket, since the
   * bearer only rides the upgrade. Re-resolving per socket is what lets a
   * reconnect pick up a fresh token rather than replaying an expired one.
   *
   * Also the only place this transport can carry W3C trace context, which
   * `CLAUDE.md` requires of every outgoing world-vercel request: frames are not
   * HTTP requests and carry no headers of their own, so the server parents its
   * event spans to whichever invocation opened the socket rather than to the
   * individual write.
   */
  async resolveUpgradeHeaders() {
    const forceRefresh = this.needsFreshToken;
    const headers = await this.getHeaders({ forceRefresh });
    const authorization = readAuthorization(headers);
    if (forceRefresh && authorization === this.lastAuthorization) {
      throw new WsTransportError(`world-vercel events WS connection to ${this.wsUrl} drained for auth expiry, but re-resolving the bearer produced the same token. Not reconnecting with a token the server has already rejected; the next event write will retry.`);
    }
    this.lastAuthorization = authorization;
    this.needsFreshToken = false;
    const carrier = new Headers();
    await injectTraceContextIntoHeaders(carrier);
    carrier.forEach((value, key) => {
      headers[key] = value;
    });
    headers[WS_FLAGS_HEADER] = WS_CLIENT_FLAGS.join(", ");
    return headers;
  }
  consumeDrainReason() {
    const reason = this.lastDrainReason;
    this.lastDrainReason = null;
    if (reason === "auth_expiry")
      this.needsFreshToken = true;
  }
  /**
   * The handshake, wrapped in its own CLIENT span.
   *
   * The upgrade is the one genuinely-HTTP request this transport makes, and
   * until it had a span it was the invisible half of every WS write's latency:
   * a write that waits on a handshake shows the wait inside its own span with
   * nothing to attribute it to, and an eager reconnect between two writes shows
   * up nowhere at all. Named for the operation rather than `http GET` so it
   * doesn't land in the same bucket as the event writes it enables.
   *
   * It also puts `resolveUpgradeHeaders`' trace-context injection inside a
   * client span, matching `makeRequest`'s contract (CLAUDE.md): the server's
   * per-event spans parent to *this* span rather than directly to whichever
   * invocation happened to open the socket, so the handshake and everything the
   * server does over the connection hang together.
   */
  connectWithSpan() {
    return withHttpClientSpan({
      method: "GET",
      url: this.wsUrl,
      spanName: "workflow.events.ws.connect",
      attributes: {
        ...WorkflowEventsTransport("ws"),
        ...NetworkProtocolName("websocket"),
        ...WorkflowWsReconnectAttempt(this.reconnectAttempts)
      }
    }, async (span) => {
      try {
        return await this.connect();
      } catch (err) {
        span?.setAttributes({ ...ErrorType("TRANSPORT") });
        if (err instanceof Error)
          span?.recordException?.(err);
        throw err;
      }
    });
  }
  connect() {
    return new Promise((resolve, reject) => {
      void (async () => {
        const handshakeTimeoutMs = getRequestTimeoutMs();
        let timedOut = false;
        let socket;
        const handshakeDeadline = setTimeout(() => {
          timedOut = true;
          const message = `world-vercel events WS handshake to ${this.wsUrl} timed out after ${handshakeTimeoutMs}ms`;
          const log = this.closed ? debugLog : console.error;
          log(`world-vercel: ws events transport ${message}`);
          reject(new WsTransportError(message));
          socket?.terminate();
          this.close("handshake timed out");
        }, handshakeTimeoutMs);
        handshakeDeadline.unref?.();
        let conn;
        try {
          const headers = await this.resolveUpgradeHeaders();
          if (timedOut)
            return;
          const ws2 = new import_websocket.default(this.wsUrl, { headers });
          socket = ws2;
          ws2.binaryType = "nodebuffer";
          const pending = /* @__PURE__ */ new Map();
          conn = {
            ws: ws2,
            nextReqId: 1,
            pending,
            // A split reply for a request that already settled (its deadline
            // or a send error) is read through, not buffered.
            parts: new WsPartAssembler({
              wanted: (reqId) => pending.has(reqId),
              onDiscarded: (reqId) => console.error(`world-vercel: ws events transport received a split reply for unknown reqId ${reqId} from ${this.wsUrl} (already settled); dropping it.`)
            })
          };
        } catch (err) {
          clearTimeout(handshakeDeadline);
          if (timedOut)
            return;
          console.error(`world-vercel: ws events transport could not open a connection to ${this.wsUrl}: ${describeError(err)}`);
          reject(err instanceof WsTransportError ? err : new WsTransportError(`world-vercel events WS connection to ${this.wsUrl} could not be opened: ${describeError(err)}`, { cause: err }));
          return;
        }
        const { ws } = conn;
        let opened = false;
        ws.on("open", () => {
          opened = true;
          clearTimeout(handshakeDeadline);
          if (this.closed) {
            ws.close(1e3, "released while connecting");
            reject(new WsTransportError(`world-vercel events WS connection to ${this.wsUrl} was released while connecting`));
            return;
          }
          this.connection = conn;
          this.reconnectAttempts = 0;
          resolve(conn);
        });
        ws.on("message", (raw) => {
          this.handleMessage(conn, new Uint8Array(raw));
        });
        ws.on("error", (err) => {
          if (timedOut)
            return;
          console.error(`world-vercel: ws events transport socket error (${this.wsUrl}): ${describeError(err)}`);
          if (!opened) {
            reject(err);
            return;
          }
          ws.close();
        });
        ws.on("close", (code) => {
          clearTimeout(handshakeDeadline);
          const wasActive = this.connection === conn;
          if (wasActive)
            this.connection = null;
          this.consumeDrainReason();
          if (!opened) {
            reject(new WsTransportError(`world-vercel events WS connection to ${this.wsUrl} closed before opening (code ${code})`));
          }
          if (wasActive) {
            this.closePushSubscribers(`world-vercel events WS connection closed (code ${code})`);
          }
          this.failAllPending(conn, new WsTransportError(`world-vercel events WS connection closed (code ${code})`));
          if (opened || this.reconnectAttempts > 0) {
            this.scheduleReconnect(code);
          }
        });
      })();
    });
  }
  /**
   * Reconnect eagerly rather than waiting for the next write: an unexpected
   * close mid-run (broken pipe, or the server's drain → 1001) almost always
   * means more writes are coming, and paying the handshake now keeps it off the
   * next write's critical path.
   */
  scheduleReconnect(closeCode) {
    if (this.closed)
      return;
    if (this.connection !== null)
      return;
    if (this.reconnectTimer !== null)
      return;
    if (this.reconnectAttempts >= RECONNECT_MAX_ATTEMPTS) {
      console.error(`world-vercel: ws events transport giving up eager reconnect to ${this.wsUrl} after ${RECONNECT_MAX_ATTEMPTS} attempts (last close code ${closeCode}); the next event write will retry.`);
      return;
    }
    const delayMs = Math.min(RECONNECT_BASE_DELAY_MS * 2 ** this.reconnectAttempts, RECONNECT_MAX_DELAY_MS);
    this.reconnectAttempts++;
    const timer = setTimeout(() => {
      this.reconnectTimer = null;
      void this.ensureConnected().catch(() => {
      });
    }, delayMs);
    timer.unref?.();
    this.reconnectTimer = timer;
  }
  /** Synchronous so parts of a split reply are always assembled in arrival
   *  order. */
  handleMessage(conn, raw) {
    let message;
    try {
      message = decodeFrame(raw);
    } catch (err) {
      const detail = `could not decode a ${raw.byteLength}-byte reply frame from ${this.wsUrl}: ${describeError(err)}`;
      console.error(`world-vercel: ws events transport ${detail}`);
      this.failConnection(conn, `world-vercel events WS transport ${detail}`);
      return;
    }
    const assembled = this.assemble(conn, message);
    if (assembled === void 0)
      return;
    const { frame: decoded, parts: replyParts } = assembled;
    if (decoded.meta.type === "drain") {
      const reason = decoded.meta.reason === "auth_expiry" ? "auth_expiry" : "max_duration";
      this.lastDrainReason = reason;
      debugLog(`world-vercel: ws events transport received a drain notice (reason: ${reason}, graceMs: ${decoded.meta.graceMs ?? "unspecified"}); connection will close soon.`);
      return;
    }
    if (decoded.meta.type === RUN_HEARTBEAT_FRAME_TYPE) {
      for (const subscriber of [...this.pushSubscribers]) {
        try {
          subscriber.onHeartbeat?.(decoded);
        } catch (err) {
          console.error(`world-vercel: ws live-feed subscriber threw on a heartbeat: ${describeError(err)}`);
        }
      }
      return;
    }
    if (decoded.meta.type === RUN_EVENT_FRAME_TYPE) {
      for (const subscriber of [...this.pushSubscribers]) {
        try {
          subscriber.onPush(decoded);
        } catch (err) {
          console.error(`world-vercel: ws live-feed subscriber threw on a pushed event: ${describeError(err)}`);
        }
      }
      return;
    }
    const reqId = decoded.meta.reqId;
    if (reqId === MALFORMED_FRAME_REQ_ID) {
      const detail = `received a malformed-frame error from ${this.wsUrl} (reserved reqId ${MALFORMED_FRAME_REQ_ID}, status ${String(decoded.meta.status ?? "unknown")}): ${errorFrameMessage(decoded.body)}. The server could not parse a frame this client sent, so the originating write cannot be identified`;
      console.error(`world-vercel: ws events transport ${detail}.`);
      this.failConnection(conn, `world-vercel events WS transport ${detail}`);
      return;
    }
    if (typeof reqId !== "number") {
      const detail = `received a reply frame with no numeric reqId from ${this.wsUrl} (type: ${String(decoded.meta.type ?? "absent")})`;
      console.error(`world-vercel: ws events transport ${detail}.`);
      this.failConnection(conn, `world-vercel events WS transport ${detail}`);
      return;
    }
    const pending = conn.pending.get(reqId);
    if (!pending) {
      console.error(`world-vercel: ws events transport received a reply for unknown reqId ${reqId} from ${this.wsUrl} (already settled, or the request was failed by a send error or its deadline); dropping it.`);
      return;
    }
    conn.pending.delete(reqId);
    pending.resolve({ meta: decoded.meta, body: decoded.body, replyParts });
  }
  /**
   * Feed one decoded message to the connection's part assembler. Returns the
   * complete frame with the number of messages it arrived as, or `undefined`
   * while a split frame is still arriving. A part that breaks the protocol
   * leaves the rest of the stream unmatchable, the same as an undecodable
   * frame, so it fails the connection and also returns `undefined`.
   */
  assemble(conn, message) {
    let frame;
    try {
      frame = conn.parts.accept(message);
    } catch (err) {
      const detail = err instanceof WsPartProtocolError ? `received a split reply from ${this.wsUrl} that breaks the part protocol: ${err.message}` : `could not assemble a split reply from ${this.wsUrl}: ${describeError(err)}`;
      console.error(`world-vercel: ws events transport ${detail}`);
      this.failConnection(conn, `world-vercel events WS transport ${detail}`);
      return void 0;
    }
    if (frame === void 0)
      return void 0;
    const { type, partCount } = message.meta;
    const parts = type === "part" && typeof partCount === "number" ? partCount : 1;
    return { frame, parts };
  }
  failAllPending(conn, err) {
    for (const pending of conn.pending.values()) {
      pending.reject(err);
    }
    conn.pending.clear();
  }
  /**
   * Fail every waiter on `conn` and drop the socket, for a reply that can't be
   * correlated to a caller, and for a request that outlived its deadline. The
   * whole connection goes because each case says the stream itself is no longer
   * understood; logging and moving on would leave the originating request in
   * `pending` with nothing able to answer it until the server drains (~680s),
   * well past the waiting invocation's `maxDuration`. The socket's own `close`
   * handler does the teardown and schedules the reconnect; failing the waiters
   * here is what makes callers see this diagnosis, not a bare close code.
   */
  failConnection(conn, message) {
    this.failAllPending(conn, new WsTransportError(message));
    if (this.connection === conn) {
      this.connection = null;
      this.closePushSubscribers(message);
    }
    conn.ws.close();
  }
};
var wsState = globalSingleton(
  // Keyed by package version, unlike the state that holds only plain data.
  // Two different published versions of this package can share one process (a
  // transitive dependency pinning an older `@workflow/core`, which depends on
  // this package by exact version), and this Map holds `WsEventsTransport`
  // instances. An unversioned key would hand one version's write path an object
  // built by the other version's class, and `events-v4.ts` would then frame and
  // parse against a protocol the other copy may not share. There is no version
  // negotiation on this socket to catch that. `shapeVersion` cannot express it:
  // the container shape is stable, the hazard is in the contents. Two versions
  // therefore keep separate registries, which costs a second socket and is what
  // happened before this package was bundled anyway.
  `@workflow/world-vercel//wsEventsTransports@${version}`,
  1,
  () => ({
    transports: /* @__PURE__ */ new Map(),
    loggedWsProxyFallback: false,
    loggedWsInUse: false
  })
);
function getWsEventsTransport(wsUrl, getHeaders2) {
  let transport = wsState.transports.get(wsUrl);
  if (!transport) {
    transport = new WsEventsTransport(wsUrl, getHeaders2);
    wsState.transports.set(wsUrl, transport);
  }
  return transport;
}
function resetWsEventsTransportsForTest() {
  for (const transport of [...wsState.transports.values()]) {
    transport.close("test reset");
  }
  wsState.transports.clear();
  wsState.loggedWsProxyFallback = false;
  wsState.loggedWsInUse = false;
}
function toEventsWsUrl(baseUrl, runId) {
  const url = new URL(baseUrl);
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  url.pathname = `${url.pathname.replace(/\/$/, "")}/websockets/v1/runs/${encodeURIComponent(runId)}`;
  return url.toString();
}
function openWsChannel(runId, config, options = {}) {
  if (!isWsEventsTransportEnabledForWorkflow(options.workflowName)) {
    return void 0;
  }
  const resolved = resolveChannelUrl(runId, config);
  if (!resolved)
    return void 0;
  if (!wsState.loggedWsInUse) {
    wsState.loggedWsInUse = true;
    debugLog(`world-vercel: using ws events transport (${resolved}).`);
  }
  const transport = getWsEventsTransport(resolved, async ({ forceRefresh }) => {
    if (forceRefresh)
      await refreshOidcTokenBestEffort();
    const { headers } = await getHttpConfig(config);
    return headersToRecord(headers);
  });
  transport.open();
  let released = false;
  return () => {
    if (released)
      return;
    released = true;
    transport.release("invocation complete");
  };
}
var OIDC_FORCE_REFRESH_BUFFER_MS = 24 * 60 * 60 * 1e3;
async function refreshOidcTokenBestEffort() {
  try {
    await (0, import_oidc3.getVercelOidcToken)({
      expirationBufferMs: OIDC_FORCE_REFRESH_BUFFER_MS
    });
  } catch {
  }
}
function resolveChannelUrl(runId, config) {
  const { baseUrl, usingProxy } = getHttpUrl(config);
  if (usingProxy) {
    if (!wsState.loggedWsProxyFallback) {
      wsState.loggedWsProxyFallback = true;
      debugLog(`world-vercel: ws events transport unavailable for a World with projectConfig (api-workflow proxy, resolved baseUrl: ${baseUrl}) \u2014 falling back to HTTP.`);
    }
    return null;
  }
  return toEventsWsUrl(baseUrl, runId);
}
function resolveWsTransport(runId, config) {
  const wsUrl = resolveChannelUrl(runId, config);
  if (!wsUrl)
    return { kind: "proxy" };
  const transport = wsState.transports.get(wsUrl);
  return transport ? { kind: "open", transport, wsUrl } : { kind: "no_channel" };
}

export {
  decode,
  encode,
  version,
  noteEventsTransportOutcome,
  getDispatcher,
  getQueueDispatcher,
  getEventsDispatcher,
  getStreamDispatcher,
  getStreamCloseDispatcher,
  getDeadline,
  ReplayEventObserverError,
  AfterCommitError,
  createThrottleWaiter,
  withEventPostRetry,
  trace,
  getSpanKind,
  injectTraceContextIntoHeaders,
  getTraceContextHeaders,
  ErrorType,
  NetworkProtocolName,
  PeerService,
  RpcSystem,
  RpcService,
  RpcMethod,
  WorkflowRunId,
  StepId,
  WorkflowStreamName,
  WorkflowStreamOperation,
  WorkflowStreamStartIndex,
  WorkflowEventsTransport,
  WorkflowEventsTransportFallback,
  WorkflowEventType,
  WorkflowEventInBand,
  WorkflowEventExpectedSeqInBand,
  WorkflowStepStartMode,
  WorkflowStepStartOwnerStamped,
  WorkflowClientVersion,
  StepStsoMs,
  StepLatencyOptimizations,
  WorkflowWsUrl,
  WorkflowWsRequestId,
  WorkflowWsRequestParts,
  WorkflowWsReplyParts,
  getTransientTransportCode,
  describeTransportFailure,
  getRequestTimeoutMs,
  HTTP_DEBUG_ENABLED,
  getVercelDiagnostics,
  httpLog,
  parseRetryAfter,
  headersToRecord,
  recordInBandRefusal,
  inBandCounter,
  errorForResponse,
  resolveVercelApiToken,
  withHttpClientSpan,
  recordClientSpanStatus,
  instrumentedFetch,
  DEFAULT_RESOLVE_DATA_OPTION,
  deserializeError,
  getHttpUrl,
  resolveClientEnvironment,
  getHeaders,
  getHttpConfig,
  makeRequest,
  isWsEventsTransportEnabled,
  isWsEventsTransportEnabledForWorkflow,
  isWsEventsTransportPossible,
  isWsEventsTransportStrict,
  isWsStreamsTransportEnabled,
  V4_FRAME_CONTENT_TYPE,
  IncompleteFrameError,
  encodeFrame,
  decodeFrame,
  decodeFrames,
  wsMaxMessageBytes,
  WsTransportError,
  RUN_EVENT_FRAME_TYPE,
  RUN_HEARTBEAT_FRAME_TYPE,
  getWsEventsTransport,
  resetWsEventsTransportsForTest,
  toEventsWsUrl,
  openWsChannel,
  resolveWsTransport
};
