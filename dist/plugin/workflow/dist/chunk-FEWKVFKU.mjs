import {createRequire as umpireBundleRequire} from "node:module"; var require=umpireBundleRequire(import.meta.url);
import {
  CorruptedEventLogError,
  EncryptionKeyLookupError,
  FatalError,
  HookConflictError,
  HookForceClaimedError,
  MaxEventsExceededError,
  RUN_ENTITY_KEY,
  RUN_ERROR_CODES,
  ReplayDivergenceError,
  RetryableError,
  RuntimeDecryptionError,
  SPEC_VERSION_MAX_SUPPORTED,
  SPEC_VERSION_SINGLE_ORCHESTRATOR,
  SPEC_VERSION_SUPPORTS_SLOT_IDENTITY,
  SerializationError,
  StepNotRegisteredError,
  StreamError,
  StreamExpiredError,
  TERMINAL_EVENT_CLASSES,
  ThrottleError,
  WorkflowDeploymentMismatchError,
  WorkflowNotRegisteredError,
  WorkflowRuntimeError,
  WorkflowStartError,
  WorkflowWorldError,
  classifyEntityEvent,
  envNumber,
  formatStepName,
  formatWorkflowName,
  globalSingleton,
  isRunCreationEvent,
  isSealedNoopEvent,
  monotonicFactory,
  once,
  parseStepName,
  parseWorkflowName,
  pluralize,
  startHookId,
  withResolvers
} from "./chunk-QBANBNIP.mjs";

// node_modules/.bun/devalue@6.0.3/node_modules/devalue/src/constants.js
var UNDEFINED = -1;
var HOLE = -2;
var NAN = -3;
var POSITIVE_INFINITY = -4;
var NEGATIVE_INFINITY = -5;
var NEGATIVE_ZERO = -6;
var SPARSE = -7;
var MAX_ARRAY_LEN = 2 ** 32 - 1;
var MAX_ARRAY_INDEX = MAX_ARRAY_LEN - 1;

// node_modules/.bun/devalue@6.0.3/node_modules/devalue/src/utils.js
var DevalueError = class extends Error {
  /**
   * @param {string} message
   * @param {string[]} keys
   * @param {any} [value] - The value that failed to be serialized
   * @param {any} [root] - The root value being serialized
   */
  constructor(message, keys, value, root) {
    super(message);
    this.name = "DevalueError";
    this.path = keys.join("");
    this.value = value;
    this.root = root;
  }
};
var MAP_KEY = /* @__PURE__ */ Symbol();
function format_path(keys, format_map_key) {
  const path = [];
  for (let i = 0; i < keys.length; i += 1) {
    const segment = keys[i];
    if (segment === MAP_KEY) {
      path.push(`.get(${format_map_key(keys[++i])})`);
    } else if (typeof segment === "number") {
      path.push(`[${segment}]`);
    } else {
      path.push(stringify_key(segment));
    }
  }
  return path;
}
var object_proto_names = /* @__PURE__ */ Object.getOwnPropertyNames(Object.prototype).sort().join("\0");
function is_plain_object(thing) {
  const proto = Object.getPrototypeOf(thing);
  return proto === Object.prototype || proto === null || Object.getPrototypeOf(proto) === null || Object.getOwnPropertyNames(proto).sort().join("\0") === object_proto_names;
}
function get_type(thing) {
  return Object.prototype.toString.call(thing).slice(8, -1);
}
function is_buffer(thing) {
  return typeof Buffer !== "undefined" && Buffer.isBuffer(thing);
}
var needs_escape = /["<\\\u0000-\u001f\u2028\u2029]/;
var json_leaves_raw = /[<\u2028\u2029]/g;
var raw_escapes = { "<": "\\u003C", "\u2028": "\\u2028", "\u2029": "\\u2029" };
function escape_raw(char) {
  return raw_escapes[char];
}
function stringify_string(str) {
  if (!needs_escape.test(str) && str.isWellFormed()) return `"${str}"`;
  return JSON.stringify(str).replace(json_leaves_raw, escape_raw);
}
var MAX_CACHED_KEY_LENGTH = 64;
var quoted_keys = /* @__PURE__ */ new Map();
function quote_key(key) {
  if (key.length > MAX_CACHED_KEY_LENGTH) return stringify_string(key);
  let quoted = quoted_keys.get(key);
  if (quoted === void 0) {
    if (quoted_keys.size >= 1024) quoted_keys.clear();
    quoted = stringify_string(key);
    quoted_keys.set(key, quoted);
  }
  return quoted;
}
function enumerable_symbols(object) {
  const symbols = Object.getOwnPropertySymbols(object);
  return symbols.length === 0 ? symbols : symbols.filter((symbol) => Object.getOwnPropertyDescriptor(object, symbol)?.enumerable);
}
var is_identifier = /^[a-zA-Z_$][a-zA-Z_$0-9]*$/;
function stringify_key(key) {
  return is_identifier.test(key) ? "." + key : "[" + JSON.stringify(key) + "]";
}
function is_valid_array_index(n) {
  if (!Number.isInteger(n)) return false;
  if (n < 0) return false;
  if (n > MAX_ARRAY_INDEX) return false;
  return true;
}
function is_valid_array_len(n) {
  if (!Number.isInteger(n)) return false;
  if (n < 0) return false;
  if (n > MAX_ARRAY_LEN) return false;
  return true;
}
function is_valid_array_index_string(s) {
  if (s.length === 0) return false;
  if (s.length > 1 && s.charCodeAt(0) === 48) return false;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c < 48 || c > 57) return false;
  }
  return is_valid_array_index(+s);
}
function array_index_cut(keys) {
  for (var i = keys.length - 1; i >= 0; i--) {
    if (is_valid_array_index_string(keys[i])) {
      break;
    }
  }
  return i + 1;
}
function valid_array_indices(array) {
  const keys = Object.keys(array);
  keys.length = array_index_cut(keys);
  return keys;
}
function filter_array_indices(keys) {
  return keys.slice(0, array_index_cut(keys));
}

// node_modules/.bun/devalue@6.0.3/node_modules/devalue/src/base64.js
function encode_native(array_buffer) {
  return new Uint8Array(array_buffer).toBase64();
}
function decode_native(base64) {
  return Uint8Array.fromBase64(base64).buffer;
}
function encode_buffer(array_buffer) {
  return Buffer.from(array_buffer).toString("base64");
}
function decode_buffer(base64) {
  return Uint8Array.from(Buffer.from(base64, "base64")).buffer;
}
function encode_legacy(array_buffer) {
  const array = new Uint8Array(array_buffer);
  let binary = "";
  const chunk_size = 32768;
  for (let i = 0; i < array.length; i += chunk_size) {
    const chunk = array.subarray(i, i + chunk_size);
    binary += String.fromCharCode.apply(
      null,
      /** @type {number[]} */
      /** @type {unknown} */
      chunk
    );
  }
  return btoa(binary);
}
function decode_legacy(base64) {
  const binary_string = atob(base64);
  const len = binary_string.length;
  const array = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    array[i] = binary_string.charCodeAt(i);
  }
  return array.buffer;
}
var native = typeof Uint8Array.fromBase64 === "function";
var buffer = typeof process === "object" && process.versions?.node !== void 0;
var encode64 = native ? encode_native : buffer ? encode_buffer : encode_legacy;
var decode64 = native ? decode_native : buffer ? decode_buffer : decode_legacy;

// node_modules/.bun/devalue@6.0.3/node_modules/devalue/src/operations.js
function merge_operations(defaults, overrides) {
  if (!overrides) return defaults;
  const merged = (
    /** @type {T} */
    {}
  );
  for (
    const key of
    /** @type {(keyof T)[]} */
    Object.keys(defaults)
  ) {
    merged[key] = overrides[key] ?? defaults[key];
  }
  return merged;
}
var NOT_PLAIN = /* @__PURE__ */ Object.freeze({ kind: "not-plain" });
var SYMBOL_KEYS = /* @__PURE__ */ Object.freeze({ kind: "symbol-keys" });
var stringify_operations = {
  identify: (value) => value,
  typeOf: (value) => value === null ? "null" : typeof value,
  toPrimitive: (value) => value,
  tagOf: (value) => get_type(value),
  isThenable: (value) => typeof value.then === "function",
  toPromise: (thenable) => Promise.resolve(thenable),
  unbox: (boxed) => boxed.valueOf(),
  toISOString: (date) => isNaN(date.getDate()) ? "" : date.toISOString(),
  toStringValue: (value) => value.toString(),
  regExpInfo: (regexp) => ({ source: regexp.source, flags: regexp.flags }),
  valuesOf: (set) => set,
  entriesOf: (map) => map,
  viewInfo: (view) => {
    if (is_buffer(view)) view = new Uint8Array(view);
    return {
      buffer: view.buffer,
      byteOffset: view.byteOffset,
      byteLength: view.byteLength,
      length: view.length,
      bufferByteLength: view.buffer.byteLength
    };
  },
  toArrayBuffer: (buffer2) => buffer2,
  lengthOf: (array) => array.length,
  hasOwn: (value, key) => Object.hasOwn(value, key),
  indicesOf: (array) => valid_array_indices(array),
  shapeOf: (value) => {
    if (!is_plain_object(value)) return NOT_PLAIN;
    if (enumerable_symbols(value).length > 0) return SYMBOL_KEYS;
    return {
      kind: Object.getPrototypeOf(value) === null ? "null-proto" : "plain",
      keys: Object.keys(value)
    };
  },
  get: (value, key) => value[key]
};
var default_stringify_operations = /* @__PURE__ */ Object.freeze(stringify_operations);
var array_buffer_byte_length = (
  /** @type {() => number} */
  Object.getOwnPropertyDescriptor(ArrayBuffer.prototype, "byteLength")?.get
);
var shared_array_buffer_byte_length = typeof SharedArrayBuffer === "undefined" ? void 0 : Object.getOwnPropertyDescriptor(SharedArrayBuffer.prototype, "byteLength")?.get;
var parse_operations = {
  fromPrimitive: (primitive) => primitive,
  fromISOString: (iso) => new Date(iso),
  fromStringValue: (tag, text) => {
    if (tag === "URL") return new URL(text);
    if (tag === "URLSearchParams") return new URLSearchParams(text);
    return Temporal[tag.slice(9)].from(text);
  },
  fromArrayBuffer: (buffer2) => buffer2,
  fromRegExpInfo: (source, flags) => new RegExp(source, flags),
  fromViewInfo: (tag, buffer2, byteOffset, length) => {
    try {
      array_buffer_byte_length.call(buffer2);
    } catch (error) {
      if (!shared_array_buffer_byte_length) throw error;
      shared_array_buffer_byte_length.call(buffer2);
    }
    const Constructor = (
      /** @type {any} */
      globalThis[tag]
    );
    return byteOffset !== void 0 ? new Constructor(buffer2, byteOffset, length) : new Constructor(buffer2);
  },
  box: (value) => Object(value),
  createArray: (length) => new Array(length),
  createSparseArray: (length) => {
    const array = [];
    array[MAX_ARRAY_INDEX] = void 0;
    delete array[MAX_ARRAY_INDEX];
    array.length = length;
    return array;
  },
  createObject: () => ({}),
  createNullPrototypeObject: () => /* @__PURE__ */ Object.create(null),
  createSet: () => /* @__PURE__ */ new Set(),
  createMap: () => /* @__PURE__ */ new Map(),
  set: (target, key, value) => {
    target[key] = value;
  },
  addValue: (set, value) => {
    set.add(value);
  },
  addEntry: (map, key, value) => {
    map.set(key, value);
  }
};
var default_parse_operations = /* @__PURE__ */ Object.freeze(parse_operations);

// node_modules/.bun/devalue@6.0.3/node_modules/devalue/src/parse.js
function invalid() {
  throw new Error("Invalid input");
}
function parse(serialized, revivers, options) {
  return unflatten(JSON.parse(serialized), revivers, options);
}
function unflatten(parsed, revivers, options) {
  const ops = merge_operations(default_parse_operations, options?.operations);
  if (typeof parsed === "number") return hydrate(parsed, true);
  if (!Array.isArray(parsed) || parsed.length === 0) {
    invalid();
  }
  const values = (
    /** @type {any[]} */
    parsed
  );
  const hydrated = Array(values.length);
  let hydrating = null;
  function get_raw(index) {
    if (!is_valid_array_index(index) || index >= values.length) {
      invalid();
    }
    return values[index];
  }
  function hydrate(index, standalone = false) {
    if (index === UNDEFINED) return ops.fromPrimitive(void 0);
    if (index === NAN) return ops.fromPrimitive(NaN);
    if (index === POSITIVE_INFINITY) return ops.fromPrimitive(Infinity);
    if (index === NEGATIVE_INFINITY) return ops.fromPrimitive(-Infinity);
    if (index === NEGATIVE_ZERO) return ops.fromPrimitive(-0);
    if (standalone || typeof index !== "number") {
      invalid();
    }
    if (index in hydrated) return hydrated[index];
    if (index >= values.length) {
      invalid();
    }
    const value = values[index];
    if (!value || typeof value !== "object") {
      hydrated[index] = ops.fromPrimitive(value);
    } else if (Array.isArray(value)) {
      if (typeof value[0] === "string") {
        const type = value[0];
        const reviver = revivers && Object.hasOwn(revivers, type) ? revivers[type] : void 0;
        if (reviver) {
          let i = value[1];
          if (typeof i !== "number") {
            i = values.push(value[1]) - 1;
          }
          if (Object.hasOwn(hydrated, i)) {
            return hydrated[index] = reviver(hydrated[i]);
          }
          hydrating ??= /* @__PURE__ */ new Set();
          if (hydrating.has(i)) {
            throw new Error("Invalid circular reference");
          }
          hydrating.add(i);
          hydrated[index] = reviver(hydrate(i));
          hydrating.delete(i);
          return hydrated[index];
        }
        switch (type) {
          case "Date":
            hydrated[index] = ops.fromISOString(value[1]);
            break;
          case "Set":
            const set = ops.createSet();
            hydrated[index] = set;
            for (let i = 1; i < value.length; i += 1) {
              ops.addValue(set, hydrate(value[i]));
            }
            break;
          case "Map":
            const map = ops.createMap();
            hydrated[index] = map;
            for (let i = 1; i < value.length; i += 2) {
              ops.addEntry(map, hydrate(value[i]), hydrate(value[i + 1]));
            }
            break;
          case "RegExp":
            hydrated[index] = ops.fromRegExpInfo(value[1], value[2]);
            break;
          case "Object": {
            const wrapped_index = value[1];
            const is_boxable_sentinel = wrapped_index === NAN || wrapped_index === POSITIVE_INFINITY || wrapped_index === NEGATIVE_INFINITY || wrapped_index === NEGATIVE_ZERO;
            if (!is_boxable_sentinel) {
              const wrapped = get_raw(wrapped_index);
              const is_bigint = Array.isArray(wrapped) && wrapped[0] === "BigInt";
              if ((wrapped === void 0 || typeof wrapped === "object") && !is_bigint) {
                invalid();
              }
            }
            hydrated[index] = ops.box(hydrate(wrapped_index));
            break;
          }
          case "BigInt":
            hydrated[index] = ops.fromPrimitive(BigInt(value[1]));
            break;
          case "null":
            const obj = ops.createNullPrototypeObject();
            hydrated[index] = obj;
            for (let i = 1; i < value.length; i += 2) {
              const key = value[i];
              if (typeof key !== "string") {
                throw new Error("Cannot parse an object with a non-string key");
              }
              if (key === "__proto__") {
                throw new Error("Cannot parse an object with a `__proto__` property");
              }
              ops.set(obj, key, hydrate(value[i + 1]));
            }
            break;
          case "Int8Array":
          case "Uint8Array":
          case "Uint8ClampedArray":
          case "Int16Array":
          case "Uint16Array":
          case "Float16Array":
          case "Int32Array":
          case "Uint32Array":
          case "Float32Array":
          case "Float64Array":
          case "BigInt64Array":
          case "BigUint64Array":
          case "DataView": {
            const buffer_index = value[1];
            const raw = get_raw(buffer_index);
            if (!Array.isArray(raw) || raw[0] !== "ArrayBuffer") {
              invalid();
            }
            const buffer2 = hydrate(buffer_index);
            hydrated[index] = ops.fromViewInfo(type, buffer2, value[2], value[3]);
            break;
          }
          case "ArrayBuffer": {
            const base64 = value[1];
            if (typeof base64 !== "string") {
              throw new Error("Invalid ArrayBuffer encoding");
            }
            hydrated[index] = ops.fromArrayBuffer(decode64(base64));
            break;
          }
          case "URL":
          case "URLSearchParams":
          case "Temporal.Duration":
          case "Temporal.Instant":
          case "Temporal.PlainDate":
          case "Temporal.PlainTime":
          case "Temporal.PlainDateTime":
          case "Temporal.PlainMonthDay":
          case "Temporal.PlainYearMonth":
          case "Temporal.ZonedDateTime": {
            hydrated[index] = ops.fromStringValue(type, value[1]);
            break;
          }
          default:
            throw new Error(`Unknown type ${type}`);
        }
      } else if (value[0] === SPARSE) {
        const len = value[1];
        if (!is_valid_array_len(len)) {
          invalid();
        }
        const array = ops.createSparseArray(len);
        hydrated[index] = array;
        for (let i = 2; i < value.length; i += 2) {
          const idx = value[i];
          if (!is_valid_array_index(idx) || idx >= len) {
            invalid();
          }
          ops.set(array, idx, hydrate(value[i + 1]));
        }
      } else {
        const array = ops.createArray(value.length);
        hydrated[index] = array;
        for (let i = 0; i < value.length; i += 1) {
          const n = value[i];
          if (n === HOLE) continue;
          ops.set(array, i, hydrate(n));
        }
      }
    } else {
      const object = ops.createObject();
      hydrated[index] = object;
      for (const key of Object.keys(value)) {
        if (key === "__proto__") {
          throw new Error("Cannot parse an object with a `__proto__` property");
        }
        ops.set(object, key, hydrate(value[key]));
      }
    }
    return hydrated[index];
  }
  return hydrate(0);
}

// node_modules/.bun/devalue@6.0.3/node_modules/devalue/src/stringify.js
function stringify(value, reducers, options) {
  const stringified = run(false, value, reducers, options);
  return typeof stringified === "string" ? stringified : `[${stringified.join(",")}]`;
}
function run(async, value, reducers, options) {
  const ops = merge_operations(default_stringify_operations, options?.operations);
  const stringified = [];
  const indexes = /* @__PURE__ */ new Map();
  const custom = [];
  if (reducers) {
    for (const key of Object.getOwnPropertyNames(reducers)) {
      custom.push({ key, fn: reducers[key] });
    }
  }
  let keys = [];
  let p = 0;
  function error(message, thing) {
    const path = format_path(keys, (key) => {
      const key_type = ops.typeOf(key);
      const key_is_primitive = key_type !== "object" && key_type !== "function" && key_type !== "symbol";
      return key_is_primitive ? stringify_primitive(ops.toPrimitive(key)) : "...";
    });
    throw new DevalueError(message, path, thing, value);
  }
  function flatten(thing, index2) {
    const type = ops.typeOf(thing);
    if (type === "undefined") return UNDEFINED;
    let number;
    if (type === "number") {
      number = /** @type {number} */
      ops.toPrimitive(thing);
      if (Number.isNaN(number)) return NAN;
      if (number === Infinity) return POSITIVE_INFINITY;
      if (number === -Infinity) return NEGATIVE_INFINITY;
      if (number === 0 && 1 / number < 0) return NEGATIVE_ZERO;
    }
    const id = ops.identify(thing);
    if (indexes.has(id)) return (
      /** @type {number} */
      indexes.get(id)
    );
    index2 ??= p++;
    indexes.set(id, index2);
    for (const { key, fn } of custom) {
      const value2 = fn(thing);
      if (value2) {
        stringified[index2] = `["${key}",${flatten(value2)}]`;
        return index2;
      }
    }
    if (type === "function") {
      error(`Cannot stringify a function`, thing);
    } else if (type === "symbol") {
      error(`Cannot stringify a Symbol primitive`, thing);
    }
    let str = "";
    if (type !== "object") {
      str = stringify_primitive(type === "number" ? number : ops.toPrimitive(thing));
    } else if (ops.isThenable(thing)) {
      if (!async) {
        error(`Cannot stringify a Promise or thenable \u2014 use stringifyAsync instead`, thing);
      }
      const prev_keys = keys.slice();
      str = ops.toPromise(thing).then((value2) => {
        keys = prev_keys;
        const i = flatten(value2, index2);
        if (i < 0) stringified[index2] = i;
      });
      str.catch(() => {
      });
    } else {
      const tag = ops.tagOf(thing);
      switch (tag) {
        case "Number":
        case "String":
        case "Boolean":
        case "BigInt":
          str = `["Object",${flatten(ops.unbox(thing))}]`;
          break;
        case "Date":
          str = `["Date","${ops.toISOString(thing)}"]`;
          break;
        case "URL":
          str = `["URL",${stringify_string(ops.toStringValue(thing))}]`;
          break;
        case "URLSearchParams":
          str = `["URLSearchParams",${stringify_string(ops.toStringValue(thing))}]`;
          break;
        case "RegExp":
          const { source, flags } = ops.regExpInfo(thing);
          str = flags ? `["RegExp",${stringify_string(source)},"${flags}"]` : `["RegExp",${stringify_string(source)}]`;
          break;
        case "Array": {
          let mostly_dense = false;
          const length = ops.lengthOf(thing);
          str = "[";
          for (let i = 0; i < length; i += 1) {
            if (i > 0) str += ",";
            if (ops.hasOwn(thing, i)) {
              keys.push(i);
              str += flatten(ops.get(thing, i));
              keys.pop();
            } else if (mostly_dense) {
              str += HOLE;
            } else {
              const populated_keys = ops.indicesOf(thing);
              const population = populated_keys.length;
              const d = String(length).length;
              const hole_cost = (length - population) * 3;
              const sparse_cost = 4 + d + population * (d + 1);
              if (hole_cost > sparse_cost) {
                str = "[" + SPARSE + "," + length;
                for (let j = 0; j < populated_keys.length; j++) {
                  const key = populated_keys[j];
                  keys.push(+key);
                  str += "," + key + "," + flatten(ops.get(thing, key));
                  keys.pop();
                }
                break;
              } else {
                mostly_dense = true;
                str += HOLE;
              }
            }
          }
          str += "]";
          break;
        }
        case "Set":
          str = '["Set"';
          for (const value2 of ops.valuesOf(thing)) {
            str += `,${flatten(value2)}`;
          }
          str += "]";
          break;
        case "Map":
          str = '["Map"';
          for (const [key, value2] of ops.entriesOf(thing)) {
            keys.push(MAP_KEY, key);
            str += `,${flatten(key)},${flatten(value2)}`;
            keys.pop();
            keys.pop();
          }
          str += "]";
          break;
        case "Int8Array":
        case "Uint8Array":
        case "Uint8ClampedArray":
        case "Int16Array":
        case "Uint16Array":
        case "Float16Array":
        case "Int32Array":
        case "Uint32Array":
        case "Float32Array":
        case "Float64Array":
        case "BigInt64Array":
        case "BigUint64Array": {
          const info = ops.viewInfo(thing);
          str = '["' + tag + '",' + flatten(info.buffer);
          if (info.byteLength !== info.bufferByteLength) {
            str += `,${info.byteOffset},${info.length}`;
          }
          str += "]";
          break;
        }
        case "DataView": {
          const info = ops.viewInfo(thing);
          str = '["' + tag + '",' + flatten(info.buffer);
          if (info.byteLength !== info.bufferByteLength) {
            str += `,${info.byteOffset},${info.byteLength}`;
          }
          str += "]";
          break;
        }
        case "ArrayBuffer": {
          const base64 = encode64(ops.toArrayBuffer(thing));
          str = `["ArrayBuffer","${base64}"]`;
          break;
        }
        case "Temporal.Duration":
        case "Temporal.Instant":
        case "Temporal.PlainDate":
        case "Temporal.PlainTime":
        case "Temporal.PlainDateTime":
        case "Temporal.PlainMonthDay":
        case "Temporal.PlainYearMonth":
        case "Temporal.ZonedDateTime":
          str = `["${tag}",${stringify_string(ops.toStringValue(thing))}]`;
          break;
        default: {
          const shape = ops.shapeOf(thing);
          if (shape.kind === "not-plain") {
            error(`Cannot stringify arbitrary non-POJOs`, thing);
          }
          if (shape.kind === "symbol-keys") {
            error(`Cannot stringify POJOs with symbolic keys`, thing);
          }
          if (shape.kind === "null-proto") {
            str = '["null"';
            for (const key of shape.keys) {
              if (key === "__proto__") {
                error(`Cannot stringify objects with __proto__ keys`, thing);
              }
              keys.push(key);
              str += `,${quote_key(key)},${flatten(ops.get(thing, key))}`;
              keys.pop();
            }
            str += "]";
          } else {
            str = "{";
            let started = false;
            for (const key of shape.keys) {
              if (key === "__proto__") {
                error(`Cannot stringify objects with __proto__ keys`, thing);
              }
              if (started) str += ",";
              started = true;
              keys.push(key);
              str += `${quote_key(key)}:${flatten(ops.get(thing, key))}`;
              keys.pop();
            }
            str += "}";
          }
        }
      }
    }
    stringified[index2] = str;
    return index2;
  }
  const index = flatten(value);
  if (index < 0) return `${index}`;
  return stringified;
}
function stringify_primitive(thing) {
  const type = typeof thing;
  if (type === "string") return stringify_string(thing);
  if (thing === void 0) return UNDEFINED.toString();
  if (thing === 0 && 1 / thing < 0) return NEGATIVE_ZERO.toString();
  if (type === "bigint") return `["BigInt","${thing}"]`;
  return String(thing);
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/classify-error.js
var WORLD_CONTRACT_ERROR_CODES = /* @__PURE__ */ new Set([
  "PARSE_ERROR",
  "SCHEMA_VALIDATION",
  RUN_ERROR_CODES.WORLD_CONTRACT_ERROR
]);
var RETRYABLE_WORLD_ERROR_CODES = /* @__PURE__ */ new Set([
  "TRANSPORT",
  "TIMEOUT",
  RUN_ERROR_CODES.STREAM_ERROR
]);
var RUNTIME_ERROR_CHECKS = [
  WorkflowRuntimeError.is,
  StepNotRegisteredError.is,
  // SDK-level encryption failures (most notably AES-GCM auth-tag
  // mismatches surfacing as a native `OperationError` from
  // `AESCipherJob.onDone`) are wrapped in `RuntimeDecryptionError` at
  // the encryption module boundary.
  RuntimeDecryptionError.is,
  EncryptionKeyLookupError.is
];
function isWorldContractError(err) {
  if (!WorkflowWorldError.is(err) || err.status !== void 0) {
    return false;
  }
  const cause = "cause" in err ? err.cause : void 0;
  return err.code !== void 0 && WORLD_CONTRACT_ERROR_CODES.has(err.code) || err.message.startsWith("Failed to parse response body for ") || err.message.startsWith("Schema validation failed for ") || typeof cause === "object" && cause !== null && "name" in cause && cause.name === "ZodError";
}
function isRetryableWorldError(err) {
  if (ThrottleError.is(err)) {
    return true;
  }
  if (StreamError.is(err)) {
    return err.status === void 0 || err.status >= 500;
  }
  if (!WorkflowWorldError.is(err)) {
    return false;
  }
  if (err.status !== void 0 && err.status >= 500) {
    return true;
  }
  return err.code !== void 0 && RETRYABLE_WORLD_ERROR_CODES.has(err.code);
}
function classifyRunError(err) {
  if (ReplayDivergenceError.is(err)) {
    return RUN_ERROR_CODES.REPLAY_DIVERGENCE;
  }
  if (CorruptedEventLogError.is(err)) {
    return RUN_ERROR_CODES.CORRUPTED_EVENT_LOG;
  }
  if (MaxEventsExceededError.is(err)) {
    return RUN_ERROR_CODES.MAX_EVENTS_EXCEEDED;
  }
  if (WorkflowDeploymentMismatchError.is(err)) {
    return RUN_ERROR_CODES.DEPLOYMENT_MISMATCH;
  }
  if (WorkflowNotRegisteredError.is(err)) {
    return RUN_ERROR_CODES.WORKFLOW_NOT_REGISTERED;
  }
  if (StreamError.is(err)) {
    return RUN_ERROR_CODES.STREAM_ERROR;
  }
  if (isWorldContractError(err) || isRetryableWorldError(err)) {
    return RUN_ERROR_CODES.WORLD_CONTRACT_ERROR;
  }
  for (const isMatch of RUNTIME_ERROR_CHECKS) {
    if (isMatch(err)) {
      return RUN_ERROR_CODES.RUNTIME_ERROR;
    }
  }
  return RUN_ERROR_CODES.USER_ERROR;
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/encryption.js
var NONCE_LENGTH = 12;
var TAG_LENGTH = 128;
var TAG_BYTES = TAG_LENGTH / 8;
var KEY_LENGTH = 32;
async function importKey(raw, usages = ["encrypt", "decrypt"]) {
  if (raw.byteLength !== KEY_LENGTH) {
    throw new WorkflowRuntimeError(`Encryption key must be exactly ${KEY_LENGTH} bytes, got ${raw.byteLength}`);
  }
  return globalThis.crypto.subtle.importKey(
    "raw",
    raw,
    "AES-GCM",
    false,
    // `KeyUsage` is a DOM-lib type that's not in scope under `es2022`.
    // The `ReadonlyArray<'encrypt' | 'decrypt'>` parameter type matches
    // a strict subset of `KeyUsage[]`, so this cast is sound.
    usages
  );
}
async function encrypt(key, data, aad) {
  const nonce = globalThis.crypto.getRandomValues(new Uint8Array(NONCE_LENGTH));
  let ciphertext;
  try {
    ciphertext = await globalThis.crypto.subtle.encrypt({
      name: "AES-GCM",
      iv: nonce,
      tagLength: TAG_LENGTH,
      ...aad ? { additionalData: aad } : {}
    }, key, data);
  } catch (cause) {
    throw new RuntimeDecryptionError(`AES-256-GCM encryption failed: ${cause instanceof Error ? cause.message : String(cause)}`, {
      cause,
      context: {
        operation: "encrypt",
        byteLength: data.byteLength
      }
    });
  }
  const result = new Uint8Array(NONCE_LENGTH + ciphertext.byteLength);
  result.set(nonce, 0);
  result.set(new Uint8Array(ciphertext), NONCE_LENGTH);
  return result;
}
async function decrypt(key, data, aad) {
  const minLength = NONCE_LENGTH + TAG_LENGTH / 8;
  if (data.byteLength < minLength) {
    throw new RuntimeDecryptionError(`Encrypted data too short: expected at least ${minLength} bytes, got ${data.byteLength}`, {
      context: {
        operation: "decrypt",
        byteLength: data.byteLength
      }
    });
  }
  const nonce = data.subarray(0, NONCE_LENGTH);
  const ciphertext = data.subarray(NONCE_LENGTH);
  let plaintext;
  try {
    plaintext = await globalThis.crypto.subtle.decrypt({
      name: "AES-GCM",
      iv: nonce,
      tagLength: TAG_LENGTH,
      ...aad ? { additionalData: aad } : {}
    }, key, ciphertext);
  } catch (cause) {
    const causeMsg = cause instanceof Error ? cause.message : String(cause);
    throw new RuntimeDecryptionError(`AES-256-GCM decryption failed: ${causeMsg}`, {
      cause,
      context: {
        operation: "decrypt",
        byteLength: data.byteLength
      }
    });
  }
  return new Uint8Array(plaintext);
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/symbols.js
var WORKFLOW_USE_STEP = /* @__PURE__ */ Symbol.for("WORKFLOW_USE_STEP");
var WORKFLOW_SET_ATTRIBUTES = /* @__PURE__ */ Symbol.for("WORKFLOW_SET_ATTRIBUTES");
var WORKFLOW_CREATE_HOOK = /* @__PURE__ */ Symbol.for("WORKFLOW_CREATE_HOOK");
var WORKFLOW_SLEEP = /* @__PURE__ */ Symbol.for("WORKFLOW_SLEEP");
var WORKFLOW_GET_STREAM_ID = /* @__PURE__ */ Symbol.for("WORKFLOW_GET_STREAM_ID");
var STABLE_ULID = /* @__PURE__ */ Symbol.for("WORKFLOW_STABLE_ULID");
var STREAM_NAME_SYMBOL = /* @__PURE__ */ Symbol.for("WORKFLOW_STREAM_NAME");
var STREAM_TYPE_SYMBOL = /* @__PURE__ */ Symbol.for("WORKFLOW_STREAM_TYPE");
var STREAM_FRAMING_SYMBOL = /* @__PURE__ */ Symbol.for("WORKFLOW_STREAM_FRAMING");
var STREAM_SERVER_RUN_ID_SYMBOL = /* @__PURE__ */ Symbol.for("WORKFLOW_STREAM_SERVER_RUN_ID");
var STREAM_SERVER_DEPLOYMENT_ID_SYMBOL = /* @__PURE__ */ Symbol.for("WORKFLOW_STREAM_SERVER_DEPLOYMENT_ID");
var STREAM_SERVER_PUBLIC_KEY_SYMBOL = /* @__PURE__ */ Symbol.for("WORKFLOW_STREAM_SERVER_PUBLIC_KEY");
var STREAM_DRAIN_SYMBOL = /* @__PURE__ */ Symbol.for("WORKFLOW_STREAM_DRAIN");
var STREAM_RELEASE_SYMBOL = /* @__PURE__ */ Symbol.for("WORKFLOW_STREAM_RELEASE");
var BODY_INIT_SYMBOL = /* @__PURE__ */ Symbol.for("BODY_INIT");
var WEBHOOK_RESPONSE_WRITABLE = /* @__PURE__ */ Symbol.for("WEBHOOK_RESPONSE_WRITABLE");
var WORKFLOW_CLASS_REGISTRY = /* @__PURE__ */ Symbol.for("workflow-class-registry");
var ABORT_STREAM_NAME = /* @__PURE__ */ Symbol.for("WORKFLOW_ABORT_STREAM_NAME");
var ABORT_HOOK_TOKEN = /* @__PURE__ */ Symbol.for("WORKFLOW_ABORT_HOOK_TOKEN");
var ABORT_LISTENER_ATTACHED = /* @__PURE__ */ Symbol.for("WORKFLOW_ABORT_LISTENER_ATTACHED");
var ABORT_READER_CANCEL = /* @__PURE__ */ Symbol.for("WORKFLOW_ABORT_READER_CANCEL");

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/flushable-stream.js
var MAX_INFLIGHT_CHUNKS = 1e3;
var getMaxInflightChunks = () => envNumber("WORKFLOW_STREAM_MAX_INFLIGHT_CHUNKS", MAX_INFLIGHT_CHUNKS, {
  integer: true,
  min: 1
});
var MAX_CHUNKS_PER_BATCH = 1e3;
var getMaxChunksPerBatch = () => envNumber("WORKFLOW_STREAM_MAX_CHUNKS_PER_BATCH", MAX_CHUNKS_PER_BATCH, {
  integer: true,
  min: 1
});
var MAX_BYTES_PER_BATCH = 1024 * 1024;
var getMaxBytesPerBatch = () => envNumber("WORKFLOW_STREAM_MAX_BYTES_PER_BATCH", MAX_BYTES_PER_BATCH, {
  integer: true,
  min: 1
});
var MAX_BUFFERED_BYTES = 8 * 1024 * 1024;
var getMaxBufferedBytes = () => envNumber("WORKFLOW_STREAM_MAX_BUFFERED_BYTES", MAX_BUFFERED_BYTES, {
  integer: true,
  min: 1
});
var LOCK_POLL_INTERVAL_MS = 10;
var getLockPollIntervalMs = () => envNumber("WORKFLOW_LOCK_POLL_INTERVAL_MS", LOCK_POLL_INTERVAL_MS, {
  integer: true,
  min: 1
});
function createFlushableState() {
  const state = {
    ...withResolvers(),
    pendingOps: 0,
    producedFrames: 0,
    acceptedFrames: 0,
    frameWaiters: [],
    doneResolved: false,
    streamEnded: false
  };
  state.promise.catch(() => {
  });
  return state;
}
function isWritableUnlockedNotClosed(writable) {
  if (writable.locked)
    return false;
  let writer;
  try {
    writer = writable.getWriter();
  } catch {
    return false;
  }
  try {
    writer.releaseLock();
  } catch {
    return false;
  }
  return true;
}
function isReadableUnlockedNotClosed(readable) {
  if (readable.locked)
    return false;
  let reader;
  try {
    reader = readable.getReader();
  } catch {
    return false;
  }
  try {
    reader.releaseLock();
  } catch {
    return false;
  }
  return true;
}
function resolveAfterDrain(state) {
  const release = async () => {
    await state.drainBarrier?.();
    await state.releaseTransport?.();
  };
  release().then(() => state.resolve(), (err) => state.reject(err));
}
function markFlushableFrameProduced(state) {
  state.producedFrames++;
}
async function drainFlushableSnapshot(state) {
  const drainBeforeThrow = async (error) => {
    await state.drainBarrier?.().catch(() => {
    });
    throw error;
  };
  const target = state.producedFrames;
  if (state.acceptedFrames < target) {
    if (state.pipeError !== void 0) {
      return drainBeforeThrow(state.pipeError);
    }
    try {
      await new Promise((resolve, reject) => {
        state.frameWaiters.push({ target, resolve, reject });
      });
    } catch (error) {
      return drainBeforeThrow(error);
    }
  }
  if (state.pipeError !== void 0) {
    return drainBeforeThrow(state.pipeError);
  }
  await state.drainBarrier?.();
}
function trackFlushableWritable(writable, state, WritableStreamConstructor = WritableStream) {
  const targetWriter = writable.getWriter();
  const checkpoint = /* @__PURE__ */ Symbol("workflow-stream-release-checkpoint");
  let trackedController;
  const tracked = new WritableStreamConstructor({
    start(controller) {
      trackedController = controller;
    },
    async write(chunk) {
      if (chunk === checkpoint)
        return;
      markFlushableFrameProduced(state);
      await targetWriter.write(chunk);
    },
    async close() {
      state.userWritableClosing = true;
      try {
        await targetWriter.close();
      } finally {
        targetWriter.releaseLock();
      }
    },
    async abort(reason) {
      try {
        await targetWriter.abort(reason);
      } finally {
        targetWriter.releaseLock();
      }
    }
  });
  targetWriter.closed.catch((error) => {
    trackedController.error(error);
  });
  let settlement;
  state.settleReleasedWrites = () => {
    state.releaseSettlementArmed = true;
    if (settlement)
      return settlement;
    if (tracked.locked)
      return Promise.resolve(false);
    if (state.userWritableClosing) {
      settlement = state.promise.then(() => true);
      return settlement;
    }
    let checkpointWriter;
    try {
      checkpointWriter = tracked.getWriter();
    } catch {
      return Promise.resolve(false);
    }
    settlement = (async () => {
      try {
        try {
          await checkpointWriter.write(checkpoint);
        } catch (checkpointError) {
          try {
            await state.promise;
            return true;
          } catch (pipeError) {
            throw pipeError ?? checkpointError;
          }
        }
        await drainFlushableSnapshot(state);
        await state.releaseTransport?.();
        if (!state.doneResolved) {
          state.doneResolved = true;
          state.resolve();
        }
        return true;
      } catch (error) {
        if (!state.doneResolved) {
          state.doneResolved = true;
          state.reject(error);
        }
        throw error;
      } finally {
        checkpointWriter.releaseLock();
      }
    })();
    return settlement;
  };
  return tracked;
}
function pollWritableLock(writable, state) {
  if (state.writablePollingInterval !== void 0) {
    return;
  }
  const intervalId = setInterval(() => {
    if (state.doneResolved || state.streamEnded) {
      clearInterval(intervalId);
      state.writablePollingInterval = void 0;
      return;
    }
    if (state.settleReleasedWrites) {
      if ((!state.deferReleaseSettlement || state.releaseSettlementArmed) && !writable.locked) {
        clearInterval(intervalId);
        state.writablePollingInterval = void 0;
        void state.settleReleasedWrites().catch(() => {
        });
      }
      return;
    }
    if (isWritableUnlockedNotClosed(writable) && state.pendingOps === 0) {
      state.doneResolved = true;
      clearInterval(intervalId);
      state.writablePollingInterval = void 0;
      resolveAfterDrain(state);
    }
  }, getLockPollIntervalMs());
  state.writablePollingInterval = intervalId;
}
function pollReadableLock(readable, state) {
  if (state.readablePollingInterval !== void 0) {
    return;
  }
  const intervalId = setInterval(() => {
    if (state.doneResolved || state.streamEnded) {
      clearInterval(intervalId);
      state.readablePollingInterval = void 0;
      return;
    }
    if (isReadableUnlockedNotClosed(readable) && state.pendingOps === 0) {
      state.doneResolved = true;
      clearInterval(intervalId);
      state.readablePollingInterval = void 0;
      resolveAfterDrain(state);
    }
  }, getLockPollIntervalMs());
  state.readablePollingInterval = intervalId;
}
function flushablePipe(source, sink, state) {
  const drain = sink[STREAM_DRAIN_SYMBOL];
  if (typeof drain === "function") {
    state.drainBarrier = drain;
  }
  const release = sink[STREAM_RELEASE_SYMBOL];
  if (typeof release === "function") {
    state.releaseTransport = release;
  }
  return flushablePipePerChunk(source, sink, state);
}
async function flushablePipePerChunk(source, sink, state) {
  const reader = source.getReader();
  const writer = sink.getWriter();
  let cancelReason;
  try {
    while (true) {
      if (state.streamEnded) {
        return;
      }
      const readResult = await Promise.race([
        reader.read(),
        writer.closed.then(() => {
          throw new WorkflowRuntimeError("Writable stream closed prematurely");
        })
      ]);
      if (state.streamEnded) {
        return;
      }
      if (readResult.done) {
        state.streamEnded = true;
        try {
          await writer.close();
        } catch (error) {
          throw await writer.closed.then(() => error, (reason) => reason ?? error);
        }
        if (!state.doneResolved) {
          state.doneResolved = true;
          state.resolve();
        }
        return;
      }
      state.pendingOps++;
      try {
        await writer.write(readResult.value);
        state.acceptedFrames++;
        const ready = state.frameWaiters.filter((waiter) => waiter.target <= state.acceptedFrames);
        state.frameWaiters = state.frameWaiters.filter((waiter) => waiter.target > state.acceptedFrames);
        for (const waiter of ready)
          waiter.resolve();
      } finally {
        state.pendingOps--;
      }
    }
  } catch (err) {
    state.streamEnded = true;
    state.pipeError = err;
    cancelReason = err;
    const frameWaiters = state.frameWaiters;
    state.frameWaiters = [];
    for (const waiter of frameWaiters)
      waiter.reject(err);
    if (state.drainBarrier) {
      await state.drainBarrier().catch(() => {
      });
    }
    await writer.abort(err).catch(() => {
    });
    if (!state.doneResolved) {
      state.doneResolved = true;
      state.reject(err);
    }
    throw err;
  } finally {
    reader.cancel(cancelReason).catch(() => {
    });
    reader.releaseLock();
    writer.releaseLock();
  }
}

// node_modules/.bun/@workflow+errors@5.1.3/node_modules/@workflow/errors/dist/internal-chalk.js
var colorEnabled = (() => {
  const p = globalThis.process;
  if (!p?.env)
    return false;
  if (p.env.FORCE_COLOR && p.env.FORCE_COLOR !== "0")
    return true;
  if (p.env.NO_COLOR)
    return false;
  return Boolean(p.stdout?.isTTY);
})();
var sgr = (open2, close) => (s) => colorEnabled ? `\x1B[${open2}m${s}\x1B[${close}m` : s;
var chalk = {
  bold: sgr(1, 22),
  dim: sgr(2, 22),
  italic: sgr(3, 23),
  red: sgr(31, 39),
  blue: sgr(34, 39),
  cyan: sgr(36, 39),
  yellow: sgr(33, 39),
  magenta: sgr(35, 39)
};
var internal_chalk_default = chalk;

// node_modules/.bun/@workflow+errors@5.1.3/node_modules/@workflow/errors/dist/ansi.js
var styles = {
  info: internal_chalk_default.blue,
  help: internal_chalk_default.cyan,
  warn: internal_chalk_default.yellow,
  error: internal_chalk_default.red
};
function hint(messages) {
  const message = Array.isArray(messages) ? messages.join("\n") : messages;
  return styles.info(`${internal_chalk_default.bold("hint:")} ${message}`);
}
function docs(url) {
  return styles.info(`${internal_chalk_default.bold("docs:")} ${url}`);
}
function code(str) {
  return internal_chalk_default.italic(`${internal_chalk_default.dim("`")}${str}${internal_chalk_default.dim("`")}`);
}
function dim(str) {
  return internal_chalk_default.dim(str);
}
function bold(str) {
  return internal_chalk_default.bold(str);
}
function red(str) {
  return internal_chalk_default.red(str);
}
function magenta(str) {
  return internal_chalk_default.magenta(str);
}
function frame(title, contents) {
  const result = [title];
  contents.forEach((content, index) => {
    const lines = content.split("\n");
    const isLastContent = index === contents.length - 1;
    const firstLinePrefix = isLastContent ? "\u2570\u25B6 " : "\u251C\u25B6 ";
    const continuationPrefix = isLastContent ? "   " : "\u2502  ";
    const framedLines = lines.map((line, lineIndex) => {
      const prefix = lineIndex === 0 ? firstLinePrefix : continuationPrefix;
      return `${prefix}${line}`;
    });
    result.push(...framedLines);
  });
  return result.join("\n");
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/log-format.js
function composeLogLine(prefix, message, metadata) {
  const [framing, ...rest] = message.split("\n");
  const embeddedBody = rest.join("\n");
  const body = embeddedBody.trim() ? embeddedBody : pickString(metadata ?? {}, "errorStack") ?? "";
  const fields = renderStructuredFields(framing ?? "", body, metadata);
  const trimmedBody = trimStackBody(body);
  const lines = [`${prefix} ${framing ?? ""}`];
  if (fields)
    lines.push(fields);
  if (trimmedBody)
    lines.push(trimmedBody);
  return lines.join("\n");
}
function renderStructuredFields(framing, body, metadata) {
  if (!metadata || Object.keys(metadata).length === 0)
    return null;
  const redundant = /* @__PURE__ */ new Set();
  redundant.add("errorStack");
  const errorMessage = pickString(metadata, "errorMessage");
  if (errorMessage && (framing.includes(errorMessage) || body.includes(errorMessage))) {
    redundant.add("errorMessage");
  }
  const wellKnown = /* @__PURE__ */ new Set([
    "workflowRunId",
    "workflowName",
    "stepId",
    "stepName",
    "errorAttribution",
    "errorCode",
    "errorName",
    "errorMessage",
    "errorStack",
    "errorCause",
    "hint",
    "attempt",
    "retryCount"
  ]);
  const lines = [];
  const errorName = pickString(metadata, "errorName");
  const attribution = pickString(metadata, "errorAttribution");
  const nameEchoedByStack = errorName !== null && stackHeaderNames(body, errorName);
  if (attribution || errorName && !nameEchoedByStack) {
    const badge = attribution ? attribution === "sdk" ? magenta("sdk error") : red("user error") : "";
    const cls = errorName ? bold(errorName) : "";
    const sep = badge && cls ? dim(" \xB7 ") : "";
    lines.push(`  ${badge}${sep}${cls}`);
  }
  const runId = pickString(metadata, "workflowRunId");
  const wfName = pickString(metadata, "workflowName");
  if (runId) {
    lines.push(formatIdRow("run", runId, wfName, formatWorkflowName));
  } else if (wfName) {
    lines.push(formatIdRow("run", null, wfName, formatWorkflowName));
  }
  const stepId = pickString(metadata, "stepId");
  const stepName = pickString(metadata, "stepName");
  if (stepId || stepName) {
    lines.push(formatIdRow("step", stepId, stepName, formatStepName));
  }
  if (metadata.attempt !== void 0 || metadata.retryCount !== void 0) {
    const a = metadata.attempt;
    const r = metadata.retryCount;
    if (a !== void 0 && r !== void 0) {
      lines.push(`  ${kvKey("retry")} ${a} ${dim("attempts \xB7")} ${r} ${dim("max retries")}`);
    } else if (a !== void 0) {
      lines.push(`  ${kvKey("retry")} ${a} ${dim("attempts")}`);
    }
  }
  const errorCode = pickString(metadata, "errorCode");
  if (errorCode && errorCode !== errorName) {
    lines.push(`  ${kvKey("code")} ${dim(errorCode)}`);
  }
  if (errorMessage && !redundant.has("errorMessage")) {
    lines.push(`  ${kvKey("error")} ${formatPassthroughValue(errorMessage)}`);
  }
  const errorCause = pickString(metadata, "errorCause");
  if (errorCause && !body.includes(errorCause)) {
    lines.push(`  ${kvKey("cause")} ${formatPassthroughValue(errorCause)}`);
  }
  const hint2 = pickString(metadata, "hint");
  if (hint2) {
    lines.push(`  ${hint(hint2)}`);
  }
  const passThrough = Object.entries(metadata).filter(([k, v]) => !wellKnown.has(k) && !redundant.has(k) && v !== void 0 && v !== null).sort(([a], [b]) => a.localeCompare(b));
  for (const [k, v] of passThrough) {
    lines.push(`  ${kvKey(k)} ${formatPassthroughValue(v)}`);
  }
  return lines.length ? lines.join("\n") : null;
}
var MAX_VISIBLE_FRAMES = 6;
function trimStackBody(body) {
  if (!body)
    return null;
  const lines = body.split("\n");
  const out = [];
  let droppedRun = 0;
  let visibleFrameCount = 0;
  let cappedFrames = 0;
  const flushDropped = () => {
    if (droppedRun > 0) {
      out.push(dim(`        \u2026 ${droppedRun} more ${droppedRun === 1 ? "frame" : "frames"} in framework internals`));
      droppedRun = 0;
    }
  };
  for (const line of lines) {
    const isFrame = line.trimStart().startsWith("at ");
    if (isFrame && isFrameworkFrame(line)) {
      droppedRun++;
      continue;
    }
    if (isFrame && visibleFrameCount >= MAX_VISIBLE_FRAMES) {
      cappedFrames++;
      continue;
    }
    flushDropped();
    out.push(line);
    if (isFrame)
      visibleFrameCount++;
  }
  flushDropped();
  if (cappedFrames > 0) {
    out.push(dim(`        \u2026 ${cappedFrames} more ${cappedFrames === 1 ? "frame" : "frames"} (run \`pnpm wf inspect run <id>\` for the full stack)`));
  }
  return out.join("\n");
}
function isFrameworkFrame(line) {
  const trimmed = line.trimStart();
  if (!trimmed.startsWith("at "))
    return false;
  if (trimmed.includes("node:internal/"))
    return true;
  if (trimmed.includes("node_modules/.pnpm/"))
    return true;
  if (trimmed.includes("node_modules__pnpm_"))
    return true;
  if (trimmed.includes("_next_dist_"))
    return true;
  if (trimmed.includes("node_modules/next/") || trimmed.includes("node_modules/@opentelemetry/") || trimmed.includes("node_modules/vitest/") || trimmed.includes("node_modules/@vitest/")) {
    return true;
  }
  return false;
}
function stackHeaderNames(body, errorName) {
  const header = body.split("\n", 1)[0]?.trim() ?? "";
  return header === errorName || header.startsWith(`${errorName}:`);
}
function pickString(metadata, key) {
  const v = metadata[key];
  return typeof v === "string" && v.length > 0 ? v : null;
}
function kvKey(key) {
  return dim(key.padEnd(6));
}
function formatIdRow(label, id, name, formatName) {
  const idCell = id ? id : dim("\u2014");
  const parsed = name ? label === "run" ? parseWorkflowName(name) : parseStepName(name) : null;
  const nameCell = parsed ? `${dim("\xB7")} ${formatName(name)}` : "";
  return `  ${kvKey(label)} ${idCell}${nameCell ? " " + nameCell : ""}`;
}
function formatPassthroughValue(v) {
  if (typeof v === "string") {
    if (v.includes("\n")) {
      return v.split("\n").map((line, i) => i === 0 ? line : `         ${line}`).join("\n");
    }
    return v;
  }
  if (typeof v === "number" || typeof v === "boolean")
    return String(v);
  try {
    return JSON.stringify(v);
  } catch {
    return String(v);
  }
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/global.js
var WorkflowSuspension = class _WorkflowSuspension extends Error {
  items;
  /** @deprecated Use `items` instead. */
  steps;
  globalThis;
  stepCount;
  hookCount;
  waitCount;
  attributeCount;
  hookDisposedCount;
  abortCount;
  /**
   * Correlation ids of the open hooks that workflow code was waiting on a
   * payload for when the VM went idle, i.e. the hooks whose `hook_received`
   * could change what this suspension leads to. A hook absent from the set has
   * no waiting consumer, so a payload landing for it is buffered and inert
   * until the first `await`. `undefined` when the suspension was built without
   * the workflow context that tracks awaiters, which callers must read as
   * "every open hook is observed". See `runtime/out-of-band-observation.ts`.
   */
  observedHookIds;
  constructor(itemsInput, global) {
    const items = [...itemsInput.values()];
    let stepCount = 0;
    let hookCount = 0;
    let waitCount = 0;
    let attributeCount = 0;
    let hookDisposedCount = 0;
    let abortCount = 0;
    for (const item of items) {
      if (item.type === "step")
        stepCount++;
      else if (item.type === "hook") {
        if (item.disposed)
          hookDisposedCount++;
        else if (item.abortRequested)
          abortCount++;
        else
          hookCount++;
      } else if (item.type === "wait")
        waitCount++;
      else if (item.type === "attribute")
        attributeCount++;
    }
    const parts = [];
    if (stepCount > 0) {
      parts.push(`${stepCount} ${pluralize("step", "steps", stepCount)}`);
    }
    if (hookCount > 0) {
      parts.push(`${hookCount} ${pluralize("hook", "hooks", hookCount)}`);
    }
    if (waitCount > 0) {
      parts.push(`${waitCount} ${pluralize("wait", "waits", waitCount)}`);
    }
    if (attributeCount > 0) {
      parts.push(`${attributeCount} ${pluralize("attribute write", "attribute writes", attributeCount)}`);
    }
    if (hookDisposedCount > 0) {
      parts.push(`${hookDisposedCount} hook ${pluralize("disposal", "disposals", hookDisposedCount)}`);
    }
    const totalCount = stepCount + hookCount + waitCount + attributeCount + hookDisposedCount;
    const hasOrHave = pluralize("has", "have", totalCount);
    const typeCount = (stepCount > 0 ? 1 : 0) + (hookCount > 0 ? 1 : 0) + (waitCount > 0 ? 1 : 0) + (attributeCount > 0 ? 1 : 0) + (hookDisposedCount > 0 ? 1 : 0);
    let action;
    if (typeCount > 1) {
      action = "processed";
    } else if (stepCount > 0) {
      action = "run";
    } else if (hookCount > 0) {
      action = "created";
    } else if (waitCount > 0) {
      action = "created";
    } else if (attributeCount > 0) {
      action = "written";
    } else if (hookDisposedCount > 0) {
      action = "processed";
    } else {
      action = "received";
    }
    const description = parts.length > 0 ? `${parts.join(" and ")} ${hasOrHave} not been ${action} yet` : "0 steps have not been run yet";
    super(description);
    this.name = "WorkflowSuspension";
    this.items = items;
    this.steps = items;
    this.globalThis = global;
    this.stepCount = stepCount;
    this.hookCount = hookCount;
    this.waitCount = waitCount;
    this.attributeCount = attributeCount;
    this.hookDisposedCount = hookDisposedCount;
    this.abortCount = abortCount;
  }
  static is(value) {
    return value instanceof _WorkflowSuspension;
  }
};
function ENOTSUP() {
  throw new WorkflowRuntimeError("This API is not available inside a workflow function. Workflow functions run in a deterministic VM; move the call to a step function for full Node.js access.");
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/telemetry/semantic-conventions.js
function SemanticConvention(...names) {
  return (value) => Object.fromEntries(names.map((name) => [name, value]));
}
var WorkflowName = SemanticConvention("workflow.name");
var WorkflowOperation = SemanticConvention("workflow.operation");
var WorkflowRunId = SemanticConvention("workflow.run.id");
var WorkflowRunStatus = SemanticConvention("workflow.run.status");
var WorkflowStartedAt = SemanticConvention("workflow.started_at");
var WorkflowEventsCount = SemanticConvention("workflow.events.count");
var WorkflowExecutionMode = SemanticConvention("workflow.execution.mode");
var WorkflowDynamic = SemanticConvention("workflow.dynamic");
var WorkflowStartHook = SemanticConvention("workflow.start_hook");
var WorkflowStartHookRetentionUntil = SemanticConvention("workflow.start_hook.retention_until");
var WorkflowStartHookOutcome = SemanticConvention("workflow.start_hook.outcome");
var WorkflowStartHookConflictingRunId = SemanticConvention("workflow.start_hook.conflicting_run_id");
var WorkflowStartHookRejectionReason = SemanticConvention("workflow.start_hook.rejection_reason");
var WorkflowStartHookErrorCode = SemanticConvention("workflow.start_hook.error_code");
var WorkflowStartHookConfirmAttempts = SemanticConvention("workflow.start_hook.confirm_attempts");
var WorkflowStartHookEnqueueFailed = SemanticConvention("workflow.start_hook.enqueue_failed");
var WorkflowStartHookTrigger = SemanticConvention("workflow.start_hook.trigger");
var WorkflowDynamicSourceHash = SemanticConvention("workflow.dynamic.source_hash");
var WorkflowDynamicCodeBytes = SemanticConvention("workflow.dynamic.code_bytes");
var WorkflowDynamicCodeStorage = SemanticConvention("workflow.dynamic.code_storage");
var WorkflowBundleCompileCacheHit = SemanticConvention("workflow.bundle.compile.cache_hit");
var WorkflowReplayLoadSource = SemanticConvention("workflow.replay.load.source");
var WorkflowParkedEventsCount = SemanticConvention("workflow.events.parked.count");
var WorkflowParkedEventId = SemanticConvention("workflow.events.parked.event_id");
var WorkflowParkedEventType = SemanticConvention("workflow.events.parked.event_type");
var WorkflowParkedStartHookEventsCount = SemanticConvention("workflow.events.parked.start_hook_count");
var WorkflowArgumentsCount = SemanticConvention("workflow.arguments.count");
var WorkflowResultType = SemanticConvention("workflow.result.type");
var WorkflowTracePropagated = SemanticConvention("workflow.trace.propagated");
var WorkflowVm = SemanticConvention("workflow.vm");
var QuickJSOutcome = SemanticConvention("workflow.vm.outcome");
var QuickJSEventsPreloaded = SemanticConvention("workflow.vm.events.preloaded");
var QuickJSEventsFetchedCount = SemanticConvention("workflow.vm.events.fetched_count");
var QuickJSEventsFetchedPages = SemanticConvention("workflow.vm.events.fetched_pages");
var QuickJSPendingOpsCount = SemanticConvention("workflow.vm.pending_ops_count");
var QuickJSInlineSteps = SemanticConvention("quickjs.inline_steps");
var QuickJSSnapshotRestored = SemanticConvention("workflow.quickjs.snapshot.restored");
var QuickJSSnapshotDeltaEvents = SemanticConvention("workflow.quickjs.snapshot.delta_events");
var QuickJSSnapshotRestoreMs = SemanticConvention("workflow.quickjs.snapshot.restore_ms");
var QuickJSSnapshotFallbackReason = SemanticConvention("workflow.quickjs.snapshot.fallback_reason");
var QuickJSSnapshotSaveMs = SemanticConvention("workflow.quickjs.snapshot.save_ms");
var QuickJSSnapshotPlaintextBytes = SemanticConvention("workflow.quickjs.snapshot.plaintext_bytes");
var QuickJSSnapshotStoredBytes = SemanticConvention("workflow.quickjs.snapshot.stored_bytes");
var WorkflowTraceMode = SemanticConvention("workflow.trace.mode");
var WorkflowTurbo = SemanticConvention("workflow.turbo");
var WorkflowNoopDelivery = SemanticConvention("workflow.noop_delivery");
var WorkflowSuperseded = SemanticConvention("workflow.superseded");
var WorkflowDeliveryAttempt = SemanticConvention("workflow.delivery.attempt");
var WorkflowDeliveryCount = SemanticConvention("workflow.delivery.count");
var WorkflowDeliveryExitReason = SemanticConvention("workflow.delivery.exit_reason");
var WorkflowDeliveryHandoff = SemanticConvention("workflow.delivery.handoff");
var WorkflowConsecutiveFenceRefusals = SemanticConvention("workflow.consecutive_fence_refusals");
var WorkflowReenqueueCount = SemanticConvention("workflow.reenqueue.count");
var WorkflowReenqueueSkippedTooOld = SemanticConvention("workflow.reenqueue.skipped_too_old");
var WorkflowReenqueueRecovery = SemanticConvention("workflow.reenqueue.recovery");
var WorkflowErrorName = SemanticConvention("workflow.error.name");
var WorkflowErrorMessage = SemanticConvention("workflow.error.message");
var WorkflowErrorCode = SemanticConvention("workflow.error.code");
var WorkflowStepsCreated = SemanticConvention("workflow.steps.created");
var WorkflowHooksCreated = SemanticConvention("workflow.hooks.created");
var WorkflowWaitsCreated = SemanticConvention("workflow.waits.created");
var WorkflowStepsFailedSerialization = SemanticConvention("workflow.steps.failed_serialization");
var WorkflowOwnedRecoverySteps = SemanticConvention("workflow.inline_ownership.owned_recovery_steps");
var WorkflowBackstopWakesArmed = SemanticConvention("workflow.inline_ownership.backstop_wakes_armed");
var WorkflowInlineEarlyAdvances = SemanticConvention("workflow.inline.early_advances");
var WorkflowInlineRunningAtTerminal = SemanticConvention("workflow.inline.running_at_terminal");
var WorkflowInlineDiscardedOutcomes = SemanticConvention("workflow.inline.discarded_outcomes");
var WorkflowInlineSlotsHeldBack = SemanticConvention("workflow.inline.slots_held_back");
var WorkflowDispatchRepublishSkipped = SemanticConvention("workflow.dispatch.republish_skipped");
var WorkflowRouteType = SemanticConvention("workflow.route.type");
var WorkflowRouteHandlerCached = SemanticConvention("workflow.route.handler_cached");
var WorkflowRouteInvocationCount = SemanticConvention("workflow.route.invocation_count");
var WorkflowRouteEntrypointAgeMs = SemanticConvention("workflow.route.entrypoint_age_ms");
var WorkflowRouteModuleBodyInitMs = SemanticConvention("workflow.route.module_body_init_ms");
var FaasInstance = SemanticConvention("faas.instance");
var StepName = SemanticConvention("step.name");
var StepId = SemanticConvention("step.id");
var StepAttempt = SemanticConvention("step.attempt");
var StepStatus = SemanticConvention("step.status");
var StepMaxRetries = SemanticConvention("step.max_retries");
var StepTracePropagated = SemanticConvention("step.trace.propagated");
var StepTtfsMs = SemanticConvention("step.ttfs_ms");
var StepStsoMs = SemanticConvention("step.stso_ms");
var StepRsfsMs = SemanticConvention("step.rsfs_ms");
var StepFinalSchedulingReplayMs = SemanticConvention("step.final_scheduling_replay_ms");
var StepLatencyOptimizations = SemanticConvention("step.latency_optimizations");
var StepStartStrategy = SemanticConvention("workflow.step_start.strategy");
var StepSkipped = SemanticConvention("step.skipped");
var StepSkipReason = SemanticConvention("step.skip_reason");
var StepArgumentsCount = SemanticConvention("step.arguments.count");
var StepResultType = SemanticConvention("step.result.type");
var StepErrorName = SemanticConvention("step.error.name");
var StepErrorMessage = SemanticConvention("step.error.message");
var StepFatalError = SemanticConvention("step.fatal_error");
var StepRetryExhausted = SemanticConvention("step.retry.exhausted");
var StepRetryTimeoutSeconds = SemanticConvention("step.retry.timeout_seconds");
var StepRetryWillRetry = SemanticConvention("step.retry.will_retry");
var MessagingSystem = SemanticConvention("messaging.system");
var MessagingDestinationName = SemanticConvention("messaging.destination.name");
var MessagingMessageId = SemanticConvention("messaging.message.id");
var MessagingOperationType = SemanticConvention("messaging.operation.type");
var MessagingBatchMessageCount = SemanticConvention("messaging.batch.message_count");
var QueueOverheadMs = SemanticConvention("workflow.queue.overhead_ms");
var DeploymentId = SemanticConvention("deployment.id");
var WorkflowRunPinnedDeploymentId = SemanticConvention("workflow.deployment.pinned_id");
var WorkflowDeploymentMismatchRetryCount = SemanticConvention("workflow.deployment_mismatch.retry_count");
var WorkflowDeploymentMismatchRecovered = SemanticConvention("workflow.deployment_mismatch.recovered");
var WorkflowRunSpecVersion = SemanticConvention("workflow.run.spec_version");
var WorkflowRunSpecVersionSource = SemanticConvention("workflow.run.spec_version_source");
var WorkflowCapabilityProbeLatencyMs = SemanticConvention("workflow.capability_probe.latency_ms");
var WorkflowCapabilityProbeCached = SemanticConvention("workflow.capability_probe.cached");
var WorkflowCapabilityProbeError = SemanticConvention("workflow.capability_probe.error");
var HookToken = SemanticConvention("workflow.hook.token");
var HookId = SemanticConvention("workflow.hook.id");
var HookFound = SemanticConvention("workflow.hook.found");
var HookResilientResume = SemanticConvention("workflow.hook.resilient_resume");
var HookLookupResult = SemanticConvention("workflow.hook.lookup_result");
var HookResumeCommitted = SemanticConvention("workflow.hook.resume_committed");
var HookWakePublished = SemanticConvention("workflow.hook.wake_published");
var HookResilientResumeMaterialized = SemanticConvention("workflow.hook.resilient_resume_materialized");
var HookResumeSetupSource = SemanticConvention("workflow.resume_setup_source");
var StepDispatchPrologue = SemanticConvention("workflow.step.dispatch_prologue");
var StepDeliveryDecision = SemanticConvention("step.delivery.decision");
var StepDeliveryReason = SemanticConvention("step.delivery.reason");
var StepDeliveryLogRead = SemanticConvention("step.delivery.log_read");
var StepDeliveryTimeoutSeconds = SemanticConvention("step.delivery.timeout_seconds");
var ResumeTotalMs = SemanticConvention("workflow.resume.total_ms");
var ResumeProducerPrepMs = SemanticConvention("workflow.resume.phase.producer_prep_ms");
var ResumeQueueDeliveryMs = SemanticConvention("workflow.resume.phase.queue_delivery_ms");
var ResumeSetupMs = SemanticConvention("workflow.resume.phase.resume_setup_ms");
var ResumeReplayMs = SemanticConvention("workflow.resume.phase.replay_ms");
var ResumeStepDispatchMs = SemanticConvention("workflow.resume.phase.step_dispatch_ms");
var ResumeStepClaimMs = SemanticConvention("workflow.resume.phase.step_claim_ms");
var ResumeStepPrepareMs = SemanticConvention("workflow.resume.phase.step_prepare_ms");
var ResumeTrigger = SemanticConvention("workflow.resume.trigger");
var ResumeStrategy = SemanticConvention("workflow.resume.strategy");
var ResumeSetupSource = SemanticConvention("workflow.resume.setup_source");
var ResumeStepExecution = SemanticConvention("workflow.resume.step_execution");
var WebhookHandlersTriggered = SemanticConvention("webhook.handlers.triggered");
var WorkflowSuspensionState = SemanticConvention("workflow.suspension.state");
var WorkflowSuspensionHookCount = SemanticConvention("workflow.suspension.hook_count");
var WorkflowSuspensionStepCount = SemanticConvention("workflow.suspension.step_count");
var WorkflowSuspensionWaitCount = SemanticConvention("workflow.suspension.wait_count");
var HttpRequestMethod = SemanticConvention("http.request.method");
var HttpRoute = SemanticConvention("http.route");
var UrlFull = SemanticConvention("url.full");
var ServerAddress = SemanticConvention("server.address");
var ServerPort = SemanticConvention("server.port");
var HttpResponseStatusCode = SemanticConvention("http.response.status_code");
var ErrorType = SemanticConvention("error.type");
var WorldParseFormat = SemanticConvention("workflow.world.parse.format");
var WorkflowEventsPagesLoaded = SemanticConvention("workflow.events.pages_loaded");
var WorkflowEventsLoadStoppedAtLimit = SemanticConvention("workflow.events.load_stopped_at_limit");
var WorkflowEventsLimit = SemanticConvention("workflow.events.limit");
var QueueDeserializeTimeMs = SemanticConvention("workflow.queue.deserialize_time_ms");
var QueueExecutionTimeMs = SemanticConvention("workflow.queue.execution_time_ms");
var QueueSerializeTimeMs = SemanticConvention("workflow.queue.serialize_time_ms");
var SerializationOperation = SemanticConvention("workflow.serialization.operation");
var SerializationCompressed = SemanticConvention("workflow.serialization.compressed");
var SerializationCodec = SemanticConvention("workflow.serialization.codec");
var SerializationUncompressedBytes = SemanticConvention("workflow.serialization.uncompressed_bytes");
var SerializationStoredBytes = SemanticConvention("workflow.serialization.stored_bytes");
var SerializationCompressionRatio = SemanticConvention("workflow.serialization.compression_ratio");
var SerializationGuestCodeExecutions = SemanticConvention("workflow.serialization.guest_code_executions");
var SerializationGuestCodeDetails = SemanticConvention("workflow.serialization.guest_code_details");
var PeerService = SemanticConvention("peer.service");
var RpcSystem = SemanticConvention("rpc.system");
var RpcService = SemanticConvention("rpc.service");
var RpcMethod = SemanticConvention("rpc.method");
var ErrorRetryable = SemanticConvention("error.retryable");
var ErrorCategory = SemanticConvention("error.category");

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/telemetry.js
var traceModeWarnings = globalSingleton("@workflow/core//traceModeWarnings", 1, () => ({ unrecognized: /* @__PURE__ */ new Set() }));
function getWorkflowTraceMode() {
  const value = process.env.WORKFLOW_TRACE_MODE;
  if (value === "continuous")
    return "continuous";
  if (value && value !== "linked" && !traceModeWarnings.unrecognized.has(value)) {
    traceModeWarnings.unrecognized.add(value);
    runtimeLogger.warn(`Unrecognized WORKFLOW_TRACE_MODE value "${value}"; expected "linked" or "continuous". Falling back to "linked".`);
  }
  return "linked";
}
function isUsableTraceCarrier(carrier) {
  return carrier !== void 0 && Object.keys(carrier).length > 0;
}
function getNextTraceCarrier(traceMode, incomingCarrier) {
  return traceMode === "linked" && isUsableTraceCarrier(incomingCarrier) ? Promise.resolve(incomingCarrier) : serializeTraceCarrier();
}
async function buildInvocationSpanLinks(traceMode, incomingCarrier) {
  if (traceMode !== "linked")
    return linkToCurrentContext();
  const originLink = await linkToTraceCarrier(isUsableTraceCarrier(incomingCarrier) ? incomingCarrier : void 0);
  return originLink ? [originLink] : void 0;
}
async function serializeTraceCarrier() {
  const otel = await OtelApi.value;
  if (!otel)
    return {};
  const carrier = {};
  otel.propagation.inject(otel.context.active(), carrier);
  return carrier;
}
async function deserializeTraceCarrier(traceCarrier) {
  const otel = await OtelApi.value;
  if (!otel)
    return;
  return otel.propagation.extract(otel.context.active(), traceCarrier);
}
async function withTraceContext(traceCarrier, fn) {
  if (!traceCarrier) {
    return fn();
  }
  const otel = await OtelApi.value;
  if (!otel)
    return fn();
  const extractedContext = await deserializeTraceCarrier(traceCarrier);
  if (!extractedContext) {
    return fn();
  }
  return otel.context.with(extractedContext, async () => await fn());
}
var OtelApi = once(async () => {
  try {
    return await import("./dist-MD27IV33.mjs");
  } catch {
    runtimeLogger.info("OpenTelemetry not available, tracing will be disabled");
    return null;
  }
});
var Tracer = once(async () => {
  const api = await OtelApi.value;
  if (!api)
    return null;
  const tracer = api.trace.getTracer("workflow");
  logOtelDiagnosticOnce(api, tracer);
  return tracer;
});
var StepExecutionDurationHistogram = once(async () => {
  const otel = await OtelApi.value;
  if (!otel)
    return null;
  return otel.metrics.getMeter("workflow").createHistogram("workflow.step.execute.duration", {
    description: "Duration of user step execution",
    unit: "ms"
  });
});
var QueueDeliveryRefusedCounter = once(async () => {
  const otel = await OtelApi.value;
  if (!otel)
    return null;
  return otel.metrics.getMeter("workflow").createCounter("workflow.queue.delivery.refused", {
    description: "Queue deliveries a route refused because they did not carry the process queue key",
    unit: "{delivery}"
  });
});
var otelDiagLogged = false;
function describeThrownValue(value) {
  try {
    if (typeof value === "object" && value !== null && "message" in value && typeof value.message === "string") {
      return value.message;
    }
    return String(value);
  } catch {
    return "Unknown error";
  }
}
function logOtelDiagnosticOnce(otel, tracer) {
  const debugEnabled = typeof process !== "undefined" && typeof process.env.DEBUG === "string" && (process.env.DEBUG.includes("workflow:") || process.env.DEBUG === "*");
  if (otelDiagLogged || !debugEnabled)
    return;
  otelDiagLogged = true;
  try {
    const g = globalThis[/* @__PURE__ */ Symbol.for("opentelemetry.js.api.1")];
    const provider = otel.trace.getTracerProvider();
    const delegate = provider.getDelegate?.() ?? provider;
    const probe = tracer.startSpan("workflow.otel.probe.core");
    console.warn("[workflow:otel-diag] core", JSON.stringify({
      globalRegistrationVersion: g?.version ?? null,
      providerCtor: provider?.constructor?.name ?? null,
      delegateCtor: delegate?.constructor?.name ?? null,
      tracerCtor: tracer?.constructor?.name ?? null,
      probeCtor: probe?.constructor?.name ?? null,
      probeRecording: probe.isRecording()
    }));
    probe.end();
  } catch (error) {
    console.warn("[workflow:otel-diag] core failed:", error instanceof Error ? error.message : error);
  }
}
async function trace(spanName, ...args) {
  const [tracer, otel] = await Promise.all([Tracer.value, OtelApi.value]);
  const { fn, opts } = typeof args[0] === "function" ? { fn: args[0], opts: {} } : { fn: args[1], opts: args[0] };
  if (!fn)
    throw new Error("Function to trace must be provided");
  if (!tracer || !otel) {
    return await fn();
  }
  return tracer.startActiveSpan(spanName, opts, async (span) => {
    try {
      const result = await fn(span);
      span.setStatus({ code: otel.SpanStatusCode.OK });
      return result;
    } catch (e) {
      if (WorkflowSuspension.is(e)) {
        span.setStatus({ code: otel.SpanStatusCode.OK });
        applyWorkflowSuspensionToSpan(e, span);
      } else {
        span.setStatus({
          code: otel.SpanStatusCode.ERROR,
          message: describeThrownValue(e)
        });
      }
      throw e;
    } finally {
      span.end();
    }
  });
}
async function startTraceSpan(spanName) {
  const [tracer, otel] = await Promise.all([Tracer.value, OtelApi.value]);
  if (!tracer || !otel)
    return { end() {
    }, fail() {
    } };
  const span = tracer.startSpan(spanName);
  let ended = false;
  const finish = (status) => {
    if (ended)
      return;
    ended = true;
    span.setStatus(status);
    span.end();
  };
  return {
    end: () => finish({ code: otel.SpanStatusCode.OK }),
    fail: (error) => finish({
      code: otel.SpanStatusCode.ERROR,
      message: describeThrownValue(error)
    })
  };
}
async function bindActiveTraceContext(fn) {
  const otel = await OtelApi.value;
  return otel ? otel.context.bind(otel.context.active(), fn) : fn;
}
async function createRefreshableTraceContext() {
  const otel = await OtelApi.value;
  if (!otel) {
    return { refresh() {
    }, run: (fn) => fn() };
  }
  let current = otel.context.active();
  const context = {
    getValue: (key) => current.getValue(key),
    setValue: (key, value) => current.setValue(key, value),
    deleteValue: (key) => current.deleteValue(key)
  };
  return {
    refresh: () => {
      current = otel.context.active();
    },
    run: (fn) => otel.context.with(context, fn)
  };
}
async function recordElapsedSpan(spanName, startEpochMs, opts) {
  const tracer = await Tracer.value;
  if (!tracer)
    return;
  tracer.startSpan(spanName, { ...opts, startTime: startEpochMs }).end();
}
async function recordStepExecutionDuration(durationMs, status) {
  const histogram = await StepExecutionDurationHistogram.value;
  histogram?.record(durationMs, { "workflow.step.status": status });
}
async function recordQueueDeliveryRefused(attributes) {
  const counter = await QueueDeliveryRefusedCounter.value;
  counter?.add(1, {
    "workflow.world": attributes.world,
    "http.route": attributes.route,
    "workflow.queue.refusal_reason": attributes.reason
  });
}
function applyWorkflowSuspensionToSpan(error, span) {
  span.setAttributes({
    ...WorkflowSuspensionState("suspended"),
    ...WorkflowSuspensionStepCount(error.stepCount),
    ...WorkflowSuspensionHookCount(error.hookCount),
    ...WorkflowSuspensionWaitCount(error.waitCount)
  });
}
async function getSpanContextForTraceCarrier(carrier) {
  const [deserialized, otel] = await Promise.all([
    deserializeTraceCarrier(carrier),
    OtelApi.value
  ]);
  if (!deserialized || !otel)
    return;
  return otel.trace.getSpanContext(deserialized);
}
async function getActiveSpan() {
  return await withOtel((otel) => otel.trace.getActiveSpan());
}
async function getSpanKind(field) {
  return withOtel((x) => x.SpanKind[field]);
}
async function withOtel(fn) {
  const otel = await OtelApi.value;
  if (!otel)
    return void 0;
  return await fn(otel);
}
function linkToCurrentContext() {
  return withOtel((otel) => {
    const context = otel.trace.getActiveSpan()?.spanContext();
    if (!context)
      return;
    return [{ context }];
  });
}
async function linkToTraceCarrier(carrier) {
  if (!carrier)
    return;
  const [context, otel] = await Promise.all([
    getSpanContextForTraceCarrier(carrier),
    OtelApi.value
  ]);
  if (!context || !otel)
    return;
  if (!otel.trace.isSpanContextValid(context))
    return;
  return { context };
}
async function withWorkflowBaggage(context, fn) {
  const otel = await OtelApi.value;
  if (!otel)
    return fn();
  const baggage = otel.propagation.createBaggage({
    "workflow.run_id": { value: context.workflowRunId },
    "workflow.name": { value: context.workflowName }
  });
  const contextWithBaggage = otel.propagation.setBaggage(otel.context.active(), baggage);
  return otel.context.with(contextWithBaggage, () => fn());
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/logger.js
function matchesDebugNamespace(namespace, patternList) {
  if (typeof patternList !== "string" || !patternList) {
    return false;
  }
  let enabled = false;
  for (const rawPattern of patternList.split(",")) {
    const pattern = rawPattern.trim();
    if (!pattern) {
      continue;
    }
    const isNegated = pattern.startsWith("-");
    const candidate = isNegated ? pattern.slice(1) : pattern;
    const regex = new RegExp(`^${candidate.replace(/[|\\{}()[\]^$+?.]/g, "\\$&").replace(/\*/g, ".*")}$`);
    if (regex.test(namespace)) {
      enabled = !isNegated;
    }
  }
  return enabled;
}
function mergeMetadata(parent, metadata) {
  const hasParent = Object.keys(parent).length > 0;
  const hasCallSite = metadata && Object.keys(metadata).length > 0;
  return hasParent || hasCallSite ? { ...parent, ...metadata ?? {} } : void 0;
}
function emitDebug(debugNamespace, spanEventName, message, merged) {
  console.debug(`[${debugNamespace}] ${message}`, merged ?? "");
  getActiveSpan().then((span) => {
    span?.addEvent(spanEventName, { message, ...merged });
  }).catch(() => {
  });
}
function createLogFn(namespace, level, debugNamespace, parentMetadata) {
  const alwaysPrints = level === "error" || level === "warn";
  let matchedDebug;
  let matchedEnabled = false;
  const isDebugEnabled = () => {
    const raw = process.env.DEBUG;
    if (!raw)
      return false;
    if (raw !== matchedDebug) {
      matchedDebug = raw;
      matchedEnabled = matchesDebugNamespace(debugNamespace, raw);
    }
    return matchedEnabled;
  };
  return (message, metadata) => {
    const debugEnabled = isDebugEnabled();
    if (!alwaysPrints && !debugEnabled)
      return;
    const merged = mergeMetadata(parentMetadata, metadata);
    if (alwaysPrints) {
      (level === "error" ? console.error : console.warn)(composeLogLine("[workflow-sdk]", message, merged));
    }
    if (debugEnabled) {
      emitDebug(debugNamespace, `${level}.${namespace}`, message, merged);
    }
  };
}
function createLogger(namespace, options = {}) {
  const build = (parentMetadata) => {
    const getDebugNamespace = (level) => options.debugNamespace ?? `workflow:${namespace}:${level}`;
    const logger = (level) => createLogFn(namespace, level, getDebugNamespace(level), parentMetadata);
    return {
      debug: logger("debug"),
      info: logger("info"),
      warn: logger("warn"),
      error: logger("error"),
      child: (metadata) => build({ ...parentMetadata, ...metadata }),
      forRun: (workflowRunId, workflowName, extra) => build({
        ...parentMetadata,
        workflowRunId,
        ...workflowName !== void 0 ? { workflowName } : {},
        ...extra ?? {}
      })
    };
  };
  return build({});
}
var stepLogger = createLogger("step");
var runtimeLogger = createLogger("runtime");
var webhookLogger = createLogger("webhook");
var eventsLogger = createLogger("events");
var adapterLogger = createLogger("adapter");
var buildLogger = createLogger("build", {
  debugNamespace: "workflow:build"
});

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/private.js
var RegisteredStepsKey = /* @__PURE__ */ Symbol.for("@workflow/core//registeredSteps");
var globalSymbols = globalThis;
var registeredSteps = globalSymbols[RegisteredStepsKey] ??= /* @__PURE__ */ new Map();
var BUILTIN_RESPONSE_STEP_NAMES = /* @__PURE__ */ new Set([
  "__builtin_response_array_buffer",
  "__builtin_response_json",
  "__builtin_response_text"
]);
function getStepIdAliasCandidates(stepId) {
  const parts = stepId.split("//");
  if (parts.length !== 3 || parts[0] !== "step") {
    return [];
  }
  const modulePath = parts[1];
  const fnName = parts[2];
  const modulePathAliases = /* @__PURE__ */ new Set();
  const addAlias = (aliasModulePath) => {
    if (aliasModulePath !== modulePath) {
      modulePathAliases.add(aliasModulePath);
    }
  };
  if (modulePath.startsWith("./workflows/")) {
    const workflowRelativePath = modulePath.slice("./".length);
    addAlias(`./example/${workflowRelativePath}`);
    addAlias(`./src/${workflowRelativePath}`);
  } else if (modulePath.startsWith("./example/workflows/")) {
    const workflowRelativePath = modulePath.slice("./example/".length);
    addAlias(`./${workflowRelativePath}`);
    addAlias(`./src/${workflowRelativePath}`);
  } else if (modulePath.startsWith("./src/workflows/")) {
    const workflowRelativePath = modulePath.slice("./src/".length);
    addAlias(`./${workflowRelativePath}`);
    addAlias(`./example/${workflowRelativePath}`);
  }
  return Array.from(modulePathAliases, (aliasModulePath) => `step//${aliasModulePath}//${fnName}`);
}
function getBuiltinResponseStepAlias(stepId) {
  if (!BUILTIN_RESPONSE_STEP_NAMES.has(stepId)) {
    return void 0;
  }
  for (const [registeredStepId, stepFn] of registeredSteps.entries()) {
    if (registeredStepId.endsWith(`//${stepId}`)) {
      return stepFn;
    }
  }
  return void 0;
}
function getStepFunction(stepId) {
  const directMatch = registeredSteps.get(stepId);
  if (directMatch) {
    return directMatch;
  }
  for (const aliasStepId of getStepIdAliasCandidates(stepId)) {
    const aliasMatch = registeredSteps.get(aliasStepId);
    if (aliasMatch) {
      return aliasMatch;
    }
  }
  const builtinAliasMatch = getBuiltinResponseStepAlias(stepId);
  if (builtinAliasMatch) {
    return builtinAliasMatch;
  }
  return void 0;
}
var DEFER_BEHIND = {
  hook: ["hook", "wait", "step", "attribute"],
  wait: ["hook", "step", "attribute"],
  step: ["wait", "hook", "step", "attribute"],
  attribute: ["hook", "wait", "step", "attribute"]
};
function gatesOn(kind, index, otherIndex, other) {
  if (otherIndex >= index || !DEFER_BEHIND[kind].includes(other.kind)) {
    return false;
  }
  return !((kind === "step" || kind === "attribute") && !other.armed);
}
function resolvesOnItsOwn(barriers, index, entry, memo) {
  const cached = memo.get(index);
  if (cached !== void 0) {
    return cached;
  }
  const result = computeResolvesOnItsOwn(barriers, index, entry, memo);
  memo.set(index, result);
  return result;
}
function computeResolvesOnItsOwn(barriers, index, entry, memo) {
  if (!entry.armed) {
    return false;
  }
  for (const [otherIndex, other] of barriers) {
    if (!gatesOn(entry.kind, index, otherIndex, other)) {
      continue;
    }
    if (!resolvesOnItsOwn(barriers, otherIndex, other, memo)) {
      return false;
    }
  }
  return true;
}
function quiescenceTurn(delayMs) {
  if (delayMs === 0 && typeof setImmediate === "function") {
    return new Promise((resolve) => setImmediate(resolve));
  }
  return new Promise((resolve) => setTimeout(resolve, delayMs));
}
async function quiesceEarlierCascades(ctx, eventIndex) {
  for (; ; ) {
    const mintsBefore = ctx.mintCount ?? 0;
    const pendingBefore = ctx.pendingDeliveries;
    const queueRejected = await ctx.promiseQueue.then(() => false, () => true);
    await quiescenceTurn(queueRejected ? 50 : 0);
    if ((ctx.mintCount ?? 0) !== mintsBefore || pendingBefore !== 0 || ctx.pendingDeliveries !== 0) {
      continue;
    }
    let lowerArmed = false;
    for (const [index, entry] of ctx.pendingDeliveryBarriers ?? []) {
      if (index < eventIndex && entry.armed) {
        lowerArmed = true;
        break;
      }
    }
    if (!lowerArmed) {
      return;
    }
  }
}
async function awaitEarlierDeliveries(ctx, eventIndex, kind) {
  if (eventIndex === void 0 || !ctx.pendingDeliveryBarriers) {
    return;
  }
  const barriers = ctx.pendingDeliveryBarriers;
  const earlier = [];
  for (const [index, entry] of barriers) {
    if (!gatesOn(kind, eventIndex, index, entry)) {
      continue;
    }
    earlier.push(entry.released);
  }
  if (earlier.length > 0) {
    await Promise.all(earlier);
  }
  await quiesceEarlierCascades(ctx, eventIndex);
}
function registerDeliveryBarrier(ctx, eventIndex, kind, options) {
  let deliveredToWorkflow = false;
  const deliver = () => {
    if (deliveredToWorkflow) {
      return false;
    }
    deliveredToWorkflow = true;
    if (options.deliveredAt !== null) {
      ctx.advanceClock?.(options.deliveredAt);
    }
    return true;
  };
  const barriers = ctx.pendingDeliveryBarriers;
  if (!barriers || eventIndex === void 0) {
    return {
      markDelivered: () => {
        deliver();
      },
      arm: () => {
      }
    };
  }
  const install = (armed) => {
    if (barriers.has(eventIndex)) {
      throw new WorkflowRuntimeError(`Delivery barrier already registered at event index ${eventIndex}`);
    }
    const { promise, resolve } = withResolvers();
    const entry2 = {
      kind,
      released: promise,
      armed,
      retired: false,
      retire: () => {
        if (entry2.retired) {
          return;
        }
        entry2.retired = true;
        if (barriers.get(eventIndex) === entry2) {
          barriers.delete(eventIndex);
        }
        resolve();
      }
    };
    barriers.set(eventIndex, entry2);
    ensureBarrierSafetyNet(ctx);
    return entry2;
  };
  let entry = install(options.armed ?? true);
  return {
    markDelivered: () => {
      if (!deliver()) {
        return;
      }
      entry.retire();
    },
    arm: () => {
      if (deliveredToWorkflow) {
        return;
      }
      if (entry.retired) {
        entry = install(true);
        return;
      }
      if (barriers.get(eventIndex) !== entry) {
        throw new WorkflowRuntimeError(`Delivery barrier lost ownership of event index ${eventIndex}`);
      }
      entry.armed = true;
    }
  };
}
var activeBarrierSafetyNets = /* @__PURE__ */ new WeakSet();
function ensureBarrierSafetyNet(ctx) {
  const barriers = ctx.pendingDeliveryBarriers;
  if (!barriers || activeBarrierSafetyNets.has(ctx)) {
    return;
  }
  activeBarrierSafetyNets.add(ctx);
  const rearm = () => {
    setTimeout(check, 0);
  };
  const rearmAfterRejection = () => {
    setTimeout(check, 50);
  };
  const check = () => {
    if (barriers.size === 0) {
      activeBarrierSafetyNets.delete(ctx);
      return;
    }
    if (!canRetireAbandonedBarriers(ctx)) {
      ctx.promiseQueue.then(rearm, rearmAfterRejection);
      return;
    }
    while (barriers.size > 0 && canRetireAbandonedBarriers(ctx)) {
      let lowestIndex;
      let lowestEntry;
      for (const [index, entry] of barriers) {
        if (lowestIndex === void 0 || index < lowestIndex) {
          lowestIndex = index;
          lowestEntry = entry;
        }
      }
      lowestEntry?.retire();
    }
    setTimeout(check, 0);
  };
  setTimeout(check, 0);
}
function canRetireAbandonedBarriers(ctx) {
  return ctx.pendingDeliveries === 0 && !hasParkedCommittedDelivery(ctx);
}
function hasParkedCommittedDelivery(ctx) {
  const barriers = ctx.pendingDeliveryBarriers;
  if (!barriers || barriers.size === 0) {
    return false;
  }
  const selfResolving = /* @__PURE__ */ new Map();
  for (const [index, entry] of barriers) {
    if (resolvesOnItsOwn(barriers, index, entry, selfResolving)) {
      return true;
    }
  }
  return false;
}
function isDeliveryIdle(ctx) {
  return ctx.pendingDeliveries === 0 && (!ctx.pendingDeliveryBarriers || ctx.pendingDeliveryBarriers.size === 0);
}
function scheduleWhenIdle(ctx, fn, isStale) {
  const check = () => {
    if (isStale?.())
      return;
    if (!isDeliveryIdle(ctx)) {
      ctx.promiseQueue.then(() => {
        setTimeout(check, 0);
      });
    } else {
      fn();
    }
  };
  setTimeout(check, 0);
}
function scheduleWorkflowSuspension(ctx) {
  const generation = ctx.suspensionGeneration;
  if (generation !== void 0 && ctx.suspensionPollGeneration === generation) {
    return;
  }
  ctx.suspensionPollGeneration = generation;
  const release = () => {
    if (ctx.suspensionPollGeneration === generation) {
      ctx.suspensionPollGeneration = void 0;
    }
  };
  const isStale = () => {
    if (generation === ctx.suspensionGeneration)
      return false;
    release();
    return true;
  };
  scheduleWhenIdle(ctx, () => {
    release();
    if (generation !== ctx.suspensionGeneration)
      return;
    const suspension = new WorkflowSuspension(ctx.invocationsQueue, ctx.globalThis);
    if (ctx.hookPayloadAwaiters) {
      const observed = /* @__PURE__ */ new Set();
      for (const [correlationId, isAwaited] of ctx.hookPayloadAwaiters) {
        if (isAwaited())
          observed.add(correlationId);
      }
      suspension.observedHookIds = observed;
    }
    ctx.onWorkflowError(suspension);
  }, isStale);
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/runtime/world-compatibility.js
function assertWorldSupportsRuntimeProtocol(world) {
  const declared = world.specVersion;
  if (declared !== void 0 && declared !== null && declared >= SPEC_VERSION_SUPPORTS_SLOT_IDENTITY && declared <= SPEC_VERSION_MAX_SUPPORTED) {
    return;
  }
  const supportedVersion = declared ?? "none";
  throw new WorkflowRuntimeError(`This Workflow runtime supports Worlds with spec version ${SPEC_VERSION_SUPPORTS_SLOT_IDENTITY} through ${SPEC_VERSION_MAX_SUPPORTED}, but the configured World declares spec version ${supportedVersion}. Install a World package version compatible with the current Workflow runtime.`);
}
function assertWorldSupportsInBandFence(world) {
  if (world.capabilities?.inBandFence === true)
    return;
  throw new WorkflowRuntimeError(`Spec version ${SPEC_VERSION_SINGLE_ORCHESTRATOR} runs require the in-band writer fence (\`capabilities.inBandFence\`), which the configured World does not declare. A World that has not implemented the fence should declare \`specVersion: mintedSpecVersion()\`, which creates spec 8 runs. Once it returns \`snapshot: { seq, seqInBand }\` from \`events.list\` and refuses a stale in-band write with \`InBandSupersededError\` (412), it can declare \`capabilities.inBandFence: true\` and \`specVersion: mintedSpecVersion(process.env, { inBandFence: true })\`, which creates spec 9 runs when \`WORKFLOW_SPEC_VERSION=9\` is set. See "Building a World" in the Workflow docs.`);
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/runtime/get-world-lazy.js
var WorldCacheKey = /* @__PURE__ */ Symbol.for("@workflow/world//cache");
var WorldCachePromiseKey = /* @__PURE__ */ Symbol.for("@workflow/world//cachePromise");
var GetWorldFnKey = /* @__PURE__ */ Symbol.for("@workflow/world//getWorldFn");
async function getWorldLazy() {
  const g = globalThis;
  if (g[WorldCacheKey]) {
    assertWorldSupportsRuntimeProtocol(g[WorldCacheKey]);
    return g[WorldCacheKey];
  }
  if (g[WorldCachePromiseKey]) {
    g[WorldCacheKey] = await g[WorldCachePromiseKey];
    assertWorldSupportsRuntimeProtocol(g[WorldCacheKey]);
    return g[WorldCacheKey];
  }
  const getWorldFn = g[GetWorldFnKey];
  if (getWorldFn) {
    const world = await getWorldFn();
    assertWorldSupportsRuntimeProtocol(world);
    return world;
  }
  throw new Error("Workflow world runtime was not initialized. Import from the host workflow entrypoints (`workflow`, `workflow/api`, or `workflow/runtime`) so @workflow/core/runtime/world-init can register getWorld before getWorldLazy() is used.");
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/sealed-box.js
var X25519_KEY_LENGTH = 32;
var CONTENT_KEY_LENGTH = 32;
var SCALAR_INFO = "workflow/encp/x25519/v1";
var CONTENT_KEY_INFO = "workflow/encp/aes256gcm/v1";
var PKCS8_X25519_PREFIX = new Uint8Array([
  48,
  46,
  2,
  1,
  0,
  48,
  5,
  6,
  3,
  43,
  101,
  110,
  4,
  34,
  4,
  32
]);
var infoEncoder = new TextEncoder();
function assertKeyMaterialLength(runKeyMaterial) {
  if (runKeyMaterial.byteLength !== CONTENT_KEY_LENGTH) {
    throw new WorkflowRuntimeError(`Run key material must be exactly ${CONTENT_KEY_LENGTH} bytes, got ${runKeyMaterial.byteLength}`);
  }
}
function assertPublicKeyLength(publicKey, label) {
  if (publicKey.byteLength !== X25519_KEY_LENGTH) {
    throw new WorkflowRuntimeError(`${label} must be exactly ${X25519_KEY_LENGTH} bytes, got ${publicKey.byteLength}`);
  }
}
async function deriveRunKeyPair(runKeyMaterial) {
  assertKeyMaterialLength(runKeyMaterial);
  const hkdfKey = await globalThis.crypto.subtle.importKey("raw", runKeyMaterial, "HKDF", false, ["deriveBits"]);
  const scalarBits = await globalThis.crypto.subtle.deriveBits({
    name: "HKDF",
    hash: "SHA-256",
    salt: new Uint8Array(32),
    info: infoEncoder.encode(SCALAR_INFO)
  }, hkdfKey, X25519_KEY_LENGTH * 8);
  const scalar = new Uint8Array(scalarBits);
  const publicKey = await derivePublicKeyFromScalar(scalar);
  return { scalar, publicKey };
}
async function derivePublicKeyFromScalar(scalar) {
  const privateKey = await importScalar(
    scalar,
    /* extractable */
    true
  );
  const jwk = await globalThis.crypto.subtle.exportKey("jwk", privateKey);
  if (!jwk.x) {
    throw new WorkflowRuntimeError('X25519 JWK export did not include a public key component ("x")');
  }
  const publicKey = base64UrlToBytes(jwk.x);
  if (publicKey.byteLength !== X25519_KEY_LENGTH) {
    throw new WorkflowRuntimeError(`X25519 JWK export produced a ${publicKey.byteLength}-byte public key, expected ${X25519_KEY_LENGTH}`);
  }
  return publicKey;
}
async function importScalar(scalar, extractable) {
  const pkcs8 = new Uint8Array(PKCS8_X25519_PREFIX.length + scalar.byteLength);
  pkcs8.set(PKCS8_X25519_PREFIX, 0);
  pkcs8.set(scalar, PKCS8_X25519_PREFIX.length);
  return globalThis.crypto.subtle.importKey("pkcs8", pkcs8, { name: "X25519" }, extractable, ["deriveBits"]);
}
function importPublicKey(publicKey) {
  return globalThis.crypto.subtle.importKey(
    "raw",
    publicKey,
    { name: "X25519" },
    /* extractable */
    true,
    // Public keys carry no usages for X25519: the private key does the
    // deriving; the public key is only ever an argument to it.
    []
  );
}
var BASE64_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
var BASE64URL_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
function bytesToBase64(bytes) {
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const b1 = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const b2 = i + 2 < bytes.length ? bytes[i + 2] : 0;
    out += BASE64_CHARS[b0 >> 2 & 63];
    out += BASE64_CHARS[(b0 & 3) << 4 | b1 >> 4 & 15];
    out += i + 1 < bytes.length ? BASE64_CHARS[(b1 & 15) << 2 | b2 >> 6 & 3] : "=";
    out += i + 2 < bytes.length ? BASE64_CHARS[b2 & 63] : "=";
  }
  return out;
}
function base64ToBytes(value) {
  let end = value.length;
  while (end > 0 && value[end - 1] === "=")
    end--;
  const body = value.slice(0, end);
  if (body.includes("="))
    return void 0;
  if (body.length % 4 === 1)
    return void 0;
  if (end !== value.length && value.length % 4 !== 0)
    return void 0;
  let accumulator = 0;
  let bitCount = 0;
  const bytes = [];
  for (let i = 0; i < body.length; i++) {
    const index = BASE64_CHARS.indexOf(body[i]);
    if (index === -1)
      return void 0;
    accumulator = accumulator << 6 | index;
    bitCount += 6;
    if (bitCount >= 8) {
      bitCount -= 8;
      bytes.push(accumulator >> bitCount & 255);
    }
  }
  if (bitCount > 0 && (accumulator & (1 << bitCount) - 1) !== 0) {
    return void 0;
  }
  return new Uint8Array(bytes);
}
function base64UrlToBytes(value) {
  let accumulator = 0;
  let bitCount = 0;
  const bytes = [];
  for (let i = 0; i < value.length; i++) {
    const char = value[i];
    if (char === "=")
      break;
    const index = BASE64URL_CHARS.indexOf(char);
    if (index === -1) {
      throw new WorkflowRuntimeError(`Invalid base64url character "${char}" in X25519 JWK key component`);
    }
    accumulator = accumulator << 6 | index;
    bitCount += 6;
    if (bitCount >= 8) {
      bitCount -= 8;
      bytes.push(accumulator >> bitCount & 255);
    }
  }
  return new Uint8Array(bytes);
}
async function deriveContentKey(sharedSecret, ephemeralPublicKey, recipientPublicKey, usages) {
  const label = infoEncoder.encode(CONTENT_KEY_INFO);
  const info = new Uint8Array(label.length + ephemeralPublicKey.length + recipientPublicKey.length);
  info.set(label, 0);
  info.set(ephemeralPublicKey, label.length);
  info.set(recipientPublicKey, label.length + ephemeralPublicKey.length);
  const hkdfKey = await globalThis.crypto.subtle.importKey("raw", sharedSecret, "HKDF", false, ["deriveBits"]);
  const contentKeyBits = await globalThis.crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt: new Uint8Array(32), info }, hkdfKey, CONTENT_KEY_LENGTH * 8);
  return globalThis.crypto.subtle.importKey(
    "raw",
    new Uint8Array(contentKeyBits),
    "AES-GCM",
    false,
    // `KeyUsage` is a DOM-lib type that is not in scope under `es2022`; the
    // parameter type is a strict subset of it, so this cast is sound.
    usages
  );
}
async function encapsulate(recipientPublicKey) {
  assertPublicKeyLength(recipientPublicKey, "Recipient public key");
  let recipientKey;
  try {
    recipientKey = await importPublicKey(recipientPublicKey);
  } catch (cause) {
    throw new WorkflowRuntimeError(`Invalid X25519 recipient public key: ${cause instanceof Error ? cause.message : String(cause)}`, { cause });
  }
  const ephemeral = await globalThis.crypto.subtle.generateKey(
    { name: "X25519" },
    /* extractable */
    true,
    ["deriveBits"]
  );
  const ephemeralPublicKey = new Uint8Array(await globalThis.crypto.subtle.exportKey("raw", ephemeral.publicKey));
  let sharedSecretBits;
  try {
    sharedSecretBits = await globalThis.crypto.subtle.deriveBits({ name: "X25519", public: recipientKey }, ephemeral.privateKey, X25519_KEY_LENGTH * 8);
  } catch (cause) {
    throw new WorkflowRuntimeError("X25519 key agreement failed: the recipient public key is not a valid curve point (low-order point or corrupted key material)", { cause });
  }
  const contentKey = await deriveContentKey(new Uint8Array(sharedSecretBits), ephemeralPublicKey, recipientPublicKey, ["encrypt"]);
  return { ephemeralPublicKey, contentKey };
}
async function decapsulate(keyPair, ephemeralPublicKey) {
  if (ephemeralPublicKey.byteLength !== X25519_KEY_LENGTH) {
    throw new RuntimeDecryptionError(`Sealed payload has a malformed ephemeral public key: expected ${X25519_KEY_LENGTH} bytes, got ${ephemeralPublicKey.byteLength}`, {
      context: {
        operation: "decrypt",
        byteLength: ephemeralPublicKey.byteLength
      }
    });
  }
  let sharedSecretBits;
  try {
    const [privateKey, senderKey] = await Promise.all([
      importScalar(
        keyPair.scalar,
        /* extractable */
        false
      ),
      importPublicKey(ephemeralPublicKey)
    ]);
    sharedSecretBits = await globalThis.crypto.subtle.deriveBits({ name: "X25519", public: senderKey }, privateKey, X25519_KEY_LENGTH * 8);
  } catch (cause) {
    throw new RuntimeDecryptionError(`X25519 key agreement failed while opening a sealed payload: ${cause instanceof Error ? cause.message : String(cause)}`, {
      cause,
      context: {
        operation: "decrypt",
        byteLength: ephemeralPublicKey.byteLength
      }
    });
  }
  return deriveContentKey(new Uint8Array(sharedSecretBits), ephemeralPublicKey, keyPair.publicKey, ["decrypt"]);
}
async function seal(recipientPublicKey, data, aad) {
  const { ephemeralPublicKey, contentKey } = await encapsulate(recipientPublicKey);
  const encrypted = await encrypt(contentKey, data, aad);
  const result = new Uint8Array(ephemeralPublicKey.byteLength + encrypted.byteLength);
  result.set(ephemeralPublicKey, 0);
  result.set(encrypted, ephemeralPublicKey.byteLength);
  return result;
}
async function open(keyPair, sealed, aad) {
  const minLength = X25519_KEY_LENGTH + NONCE_LENGTH + TAG_BYTES;
  if (sealed.byteLength < minLength) {
    throw new RuntimeDecryptionError(`Sealed payload too short: expected at least ${minLength} bytes, got ${sealed.byteLength}`, { context: { operation: "decrypt", byteLength: sealed.byteLength } });
  }
  const ephemeralPublicKey = sealed.subarray(0, X25519_KEY_LENGTH);
  const encrypted = sealed.subarray(X25519_KEY_LENGTH);
  const contentKey = await decapsulate(keyPair, ephemeralPublicKey);
  return decrypt(contentKey, encrypted, aad);
}
function createSealSession(recipientPublicKey, aad) {
  let encapsulation;
  return {
    async seal(data) {
      encapsulation ??= encapsulate(recipientPublicKey);
      const { ephemeralPublicKey, contentKey } = await encapsulation;
      const encrypted = await encrypt(contentKey, data, aad);
      const result = new Uint8Array(ephemeralPublicKey.byteLength + encrypted.byteLength);
      result.set(ephemeralPublicKey, 0);
      result.set(encrypted, ephemeralPublicKey.byteLength);
      return result;
    }
  };
}
function createOpenSession(keyPair, aad) {
  let cachedSender;
  let cachedKey;
  return {
    async open(sealed) {
      const minLength = X25519_KEY_LENGTH + NONCE_LENGTH + TAG_BYTES;
      if (sealed.byteLength < minLength) {
        throw new RuntimeDecryptionError(`Sealed payload too short: expected at least ${minLength} bytes, got ${sealed.byteLength}`, { context: { operation: "decrypt", byteLength: sealed.byteLength } });
      }
      const ephemeralPublicKey = sealed.subarray(0, X25519_KEY_LENGTH);
      const encrypted = sealed.subarray(X25519_KEY_LENGTH);
      const sender = keyCacheId(ephemeralPublicKey);
      if (sender !== cachedSender || !cachedKey) {
        cachedSender = sender;
        cachedKey = decapsulate(keyPair, ephemeralPublicKey);
      }
      let contentKey;
      try {
        contentKey = await cachedKey;
      } catch (error) {
        cachedSender = void 0;
        cachedKey = void 0;
        throw error;
      }
      return decrypt(contentKey, encrypted, aad);
    }
  };
}
function keyCacheId(publicKey) {
  let id = "";
  for (let i = 0; i < publicKey.length; i++) {
    id += publicKey[i].toString(16).padStart(2, "0");
  }
  return id;
}
function decodeRunPublicKey(value) {
  if (!value)
    return void 0;
  const bytes = base64ToBytes(value);
  if (!bytes || bytes.byteLength !== X25519_KEY_LENGTH)
    return void 0;
  return bytes;
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/serialization/types.js
function isFormatPrefix(value) {
  return value.length === 4 && /^[a-z0-9]{4}$/.test(value);
}
var SerializationFormat = {
  /** devalue stringify/parse with TextEncoder/TextDecoder */
  DEVALUE_V1: "devl",
  /** Encrypted payload (inner payload has its own format prefix) */
  ENCRYPTED: "encr",
  /**
   * Sealed payload: asymmetrically encrypted to a run's X25519 public key
   * (inner payload has its own format prefix).
   *
   * Used for *cross-run* writes (hook payloads, forwarded stream frames),
   * where the writer holds only the recipient run's public key and therefore
   * cannot decrypt. A run's own payloads continue to use {@link ENCRYPTED}.
   * See `sealed-box.ts` for the construction.
   */
  SEALED: "encp",
  /** Gzip-compressed payload (inner payload has its own format prefix) */
  GZIP: "gzip",
  /** Zstandard-compressed payload (inner payload has its own format prefix) */
  ZSTD: "zstd"
};

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/serialization/format.js
var FORMAT_PREFIX_LENGTH = 4;
var formatEncoder = new TextEncoder();
var formatDecoder = new TextDecoder();
function encodeWithFormatPrefix(format, payload) {
  if (!(payload instanceof Uint8Array)) {
    return payload;
  }
  const prefixBytes = formatEncoder.encode(format);
  const result = new Uint8Array(FORMAT_PREFIX_LENGTH + payload.length);
  result.set(prefixBytes, 0);
  result.set(payload, FORMAT_PREFIX_LENGTH);
  return result;
}
function peekFormatPrefix(data) {
  if (!(data instanceof Uint8Array) || data.length < FORMAT_PREFIX_LENGTH) {
    return null;
  }
  const prefixBytes = data.subarray(0, FORMAT_PREFIX_LENGTH);
  const str = formatDecoder.decode(prefixBytes);
  return isFormatPrefix(str) ? str : null;
}
function isEncrypted(data) {
  return peekFormatPrefix(data) === SerializationFormat.ENCRYPTED;
}
function decodeFormatPrefix(data) {
  if (!(data instanceof Uint8Array)) {
    return {
      format: SerializationFormat.DEVALUE_V1,
      payload: new TextEncoder().encode(JSON.stringify(data))
    };
  }
  if (data.length < FORMAT_PREFIX_LENGTH) {
    throw new Error(`Data too short to contain format prefix: expected at least ${FORMAT_PREFIX_LENGTH} bytes, got ${data.length}`);
  }
  const prefixBytes = data.subarray(0, FORMAT_PREFIX_LENGTH);
  const str = formatDecoder.decode(prefixBytes);
  if (!isFormatPrefix(str)) {
    throw new Error(`Invalid format prefix: "${str}". Must be 4 characters of [a-z0-9].`);
  }
  const payload = data.subarray(FORMAT_PREFIX_LENGTH);
  return { format: str, payload };
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/serialization/abort-stream.js
var HEADER_SIZE = 4;
var MAX_PACKET_SIZE = 1e8;
function frameAbortStreamPayload(payload) {
  if (payload.length < HEADER_SIZE || payload.length > MAX_PACKET_SIZE) {
    throw new StreamError("Invalid abort stream packet length");
  }
  const frame2 = new Uint8Array(HEADER_SIZE + payload.length);
  new DataView(frame2.buffer).setUint32(0, payload.length, false);
  frame2.set(payload, HEADER_SIZE);
  return frame2;
}
async function readAbortStreamPacket(reader, tryDecode) {
  const chunks = [];
  const header = new Uint8Array(HEADER_SIZE);
  let size = 0;
  let packetLength;
  let raw = false;
  function packet(offset, length) {
    const bytes = new Uint8Array(size);
    let position = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, position);
      position += chunk.length;
    }
    return bytes.subarray(offset, offset + length);
  }
  for (; ; ) {
    const { value, done } = await reader.read();
    if (done) {
      if (size === 0)
        return void 0;
      if (raw)
        return packet(0, size);
      throw new StreamError("Abort stream ended with an incomplete frame");
    }
    if (!value.length)
      continue;
    if (size < HEADER_SIZE) {
      header.set(value.subarray(0, HEADER_SIZE - size), size);
    }
    chunks.push(value);
    size += value.length;
    if (size > MAX_PACKET_SIZE + HEADER_SIZE) {
      throw new StreamError("Abort stream packet exceeds maximum size");
    }
    if (size < HEADER_SIZE)
      continue;
    if (packetLength === void 0 && !raw) {
      if (peekFormatPrefix(header)) {
        raw = true;
      } else {
        packetLength = new DataView(header.buffer).getUint32(0, false);
        if (packetLength < HEADER_SIZE || packetLength > MAX_PACKET_SIZE) {
          throw new StreamError("Invalid abort stream frame length");
        }
      }
    }
    if (packetLength !== void 0 && size >= HEADER_SIZE + packetLength) {
      return packet(HEADER_SIZE, packetLength);
    }
    if (raw && tryDecode) {
      const candidate = packet(0, size);
      try {
        await tryDecode(candidate);
        return candidate;
      } catch {
      }
    }
  }
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/serialization/hardened.js
import { types } from "node:util";
var GUEST_CODE_EXECUTION_SAMPLE_LIMIT = 5;
var activeStats = null;
var reportedProxies = null;
function withGuestCodeStats(stats, fn) {
  const previousStats = activeStats;
  const previousProxies = reportedProxies;
  activeStats = stats ?? null;
  reportedProxies = stats ? /* @__PURE__ */ new WeakSet() : null;
  try {
    return fn();
  } finally {
    activeStats = previousStats;
    reportedProxies = previousProxies;
  }
}
var useStepClosures = globalSingleton("@workflow/core//useStepClosures.fns", 1, () => ({ fns: /* @__PURE__ */ new WeakSet() }));
function markUseStepClosureFn(fn) {
  useStepClosures.fns.add(fn);
  return fn;
}
function isUseStepClosureFn(fn) {
  return typeof fn === "function" && useStepClosures.fns.has(fn);
}
function recordGuestCode(kind, detail) {
  if (!activeStats)
    return;
  activeStats.totalExecutions = (activeStats.totalExecutions ?? activeStats.executions.length) + 1;
  if (activeStats.executions.length >= GUEST_CODE_EXECUTION_SAMPLE_LIMIT) {
    return;
  }
  const execution = { kind };
  if (detail !== void 0)
    execution.detail = detail;
  activeStats.executions.push(execution);
}
function recordProxy(value) {
  if (!activeStats || !reportedProxies)
    return;
  if (reportedProxies.has(value))
    return;
  reportedProxies.add(value);
  recordGuestCode("proxy");
}
var uncurryThis = Function.prototype.bind.bind(Function.prototype.call);
function protoGetter(prototype, key) {
  const getter = Object.getOwnPropertyDescriptor(prototype, key)?.get;
  if (!getter) {
    throw new Error(`Missing intrinsic getter: ${String(key)}`);
  }
  return uncurryThis(getter);
}
var dateGetDate = uncurryThis(Date.prototype.getDate);
var dateGetTime = uncurryThis(Date.prototype.getTime);
var dateToISOString = uncurryThis(Date.prototype.toISOString);
var regExpSource = protoGetter(RegExp.prototype, "source");
var regExpFlags = protoGetter(RegExp.prototype, "flags");
var arrayBufferByteLength = protoGetter(ArrayBuffer.prototype, "byteLength");
var mapEntries = uncurryThis(Map.prototype.entries);
var setValues = uncurryThis(Set.prototype.values);
var numberValueOf = uncurryThis(Number.prototype.valueOf);
var stringValueOf = uncurryThis(String.prototype.valueOf);
var booleanValueOf = uncurryThis(Boolean.prototype.valueOf);
var bigIntValueOf = uncurryThis(BigInt.prototype.valueOf);
var TypedArrayPrototype = Object.getPrototypeOf(Uint8Array.prototype);
var typedArrayTag = protoGetter(TypedArrayPrototype, Symbol.toStringTag);
var typedArrayBuffer = protoGetter(TypedArrayPrototype, "buffer");
var typedArrayByteOffset = protoGetter(TypedArrayPrototype, "byteOffset");
var typedArrayByteLength = protoGetter(TypedArrayPrototype, "byteLength");
var typedArrayLength = protoGetter(TypedArrayPrototype, "length");
var typedArraySet = uncurryThis(TypedArrayPrototype.set);
var HostArrayBuffer = ArrayBuffer;
var HostUint8Array = Uint8Array;
var dataViewBuffer = protoGetter(DataView.prototype, "buffer");
var dataViewByteOffset = protoGetter(DataView.prototype, "byteOffset");
var dataViewByteLength = protoGetter(DataView.prototype, "byteLength");
var sharedArrayBufferByteLength = protoGetter(SharedArrayBuffer.prototype, "byteLength");
var headersIterator = uncurryThis(Headers.prototype[Symbol.iterator]);
var urlHrefGetter = protoGetter(URL.prototype, "href");
var urlSearchParamsToStringMethod = uncurryThis(URLSearchParams.prototype.toString);
var { isProxy } = types;
var functionToString = uncurryThis(Function.prototype.toString);
function isEngineAccessor(getter) {
  if (isProxy(getter))
    return false;
  const name = Object.getOwnPropertyDescriptor(getter, "name")?.value;
  if (typeof name === "string" && name.startsWith("bound "))
    return false;
  return functionToString(getter).endsWith("{ [native code] }") || Reflect.getPrototypeOf(getter) === Function.prototype;
}
function readProperty(value, key) {
  if (value === null || typeof value !== "object" && typeof value !== "function") {
    return void 0;
  }
  if (isProxy(value)) {
    recordProxy(value);
    return value[key];
  }
  let current = value;
  while (current !== null) {
    if (isProxy(current)) {
      recordProxy(current);
      return value[key];
    }
    const descriptor = Object.getOwnPropertyDescriptor(current, key);
    if (descriptor) {
      if ("value" in descriptor)
        return descriptor.value;
      if (descriptor.get) {
        if (!isEngineAccessor(descriptor.get)) {
          recordGuestCode("getter", String(key));
        }
        return descriptor.get.call(value);
      }
      return void 0;
    }
    current = Reflect.getPrototypeOf(current);
  }
  return void 0;
}
function hasProperty(value, key) {
  if (value === null || typeof value !== "object" && typeof value !== "function") {
    return false;
  }
  if (isProxy(value)) {
    recordProxy(value);
    return key in value;
  }
  let current = value;
  while (current !== null) {
    if (isProxy(current)) {
      recordProxy(current);
      return key in value;
    }
    if (Object.getOwnPropertyDescriptor(current, key))
      return true;
    current = Reflect.getPrototypeOf(current);
  }
  return false;
}
function isInstanceOfPrototype(value, prototype) {
  if (!prototype)
    return false;
  if (value === null || typeof value !== "object")
    return false;
  if (isProxy(value))
    recordProxy(value);
  let current = Reflect.getPrototypeOf(value);
  while (current !== null) {
    if (current === prototype)
      return true;
    if (isProxy(current))
      recordProxy(current);
    current = Reflect.getPrototypeOf(current);
  }
  return false;
}
function urlHref(value) {
  if (isProxy(value)) {
    recordProxy(value);
    return value.href;
  }
  return urlHrefGetter(value);
}
function urlSearchParamsToString(value) {
  if (isProxy(value)) {
    recordProxy(value);
    return String(value);
  }
  return urlSearchParamsToStringMethod(value);
}
function headersToEntries(value) {
  if (isProxy(value)) {
    recordProxy(value);
    return Array.from(value);
  }
  try {
    return [...headersIterator(value)];
  } catch (error) {
    if (!(error instanceof TypeError))
      throw error;
    recordGuestCode("method", "Headers[Symbol.iterator]");
    return Array.from(value);
  }
}
function mapToEntries(value) {
  return [...mapEntries(value)];
}
function setToValues(value) {
  return [...setValues(value)];
}
function viewInfo(value) {
  if (types.isDataView(value)) {
    return {
      buffer: dataViewBuffer(value),
      byteOffset: dataViewByteOffset(value),
      byteLength: dataViewByteLength(value)
    };
  }
  return {
    buffer: typedArrayBuffer(value),
    byteOffset: typedArrayByteOffset(value),
    byteLength: typedArrayByteLength(value)
  };
}
var KNOWN_VIEW_TAGS = /* @__PURE__ */ new Set([
  "Int8Array",
  "Uint8Array",
  "Uint8ClampedArray",
  "Int16Array",
  "Uint16Array",
  "Float16Array",
  "Int32Array",
  "Uint32Array",
  "Float32Array",
  "Float64Array",
  "BigInt64Array",
  "BigUint64Array"
]);
var BRAND_DECIDED_TAGS = /* @__PURE__ */ new Set([
  "Date",
  "RegExp",
  "Map",
  "Set",
  "Array",
  "DataView",
  "ArrayBuffer",
  "SharedArrayBuffer",
  "Number",
  "String",
  "Boolean",
  "BigInt",
  "URL",
  "URLSearchParams",
  ...KNOWN_VIEW_TAGS
]);
function brandOf(value) {
  if (types.isDate(value))
    return "Date";
  if (types.isRegExp(value))
    return "RegExp";
  if (types.isMap(value))
    return "Map";
  if (types.isSet(value))
    return "Set";
  if (Array.isArray(value))
    return "Array";
  if (types.isTypedArray(value)) {
    const tag = typedArrayTag(value);
    return tag !== void 0 && KNOWN_VIEW_TAGS.has(tag) ? tag : void 0;
  }
  if (types.isDataView(value))
    return "DataView";
  if (types.isArrayBuffer(value))
    return "ArrayBuffer";
  if (types.isSharedArrayBuffer(value))
    return "SharedArrayBuffer";
  if (types.isNumberObject(value))
    return "Number";
  if (types.isStringObject(value))
    return "String";
  if (types.isBooleanObject(value))
    return "Boolean";
  if (types.isBigIntObject(value))
    return "BigInt";
  if (isInstanceOfPrototype(value, URL.prototype))
    return "URL";
  if (isInstanceOfPrototype(value, URLSearchParams.prototype)) {
    return "URLSearchParams";
  }
  return void 0;
}
function readToStringTag(value) {
  const tag = readProperty(value, Symbol.toStringTag);
  return typeof tag === "string" ? tag : void 0;
}
var hardenedStringifyOperations = {
  tagOf: (value) => {
    if (isProxy(value)) {
      recordProxy(value);
      return default_stringify_operations.tagOf(value);
    }
    const brand = brandOf(value);
    if (brand !== void 0)
      return brand;
    const tag = readToStringTag(value);
    if (tag === void 0 || BRAND_DECIDED_TAGS.has(tag))
      return "Object";
    return tag;
  },
  isThenable: (value) => {
    if (types.isPromise(value))
      return true;
    return typeof readProperty(value, "then") === "function";
  },
  unbox: (boxed) => {
    if (types.isNumberObject(boxed))
      return numberValueOf(boxed);
    if (types.isStringObject(boxed))
      return stringValueOf(boxed);
    if (types.isBooleanObject(boxed))
      return booleanValueOf(boxed);
    return bigIntValueOf(boxed);
  },
  toISOString: (date) => Number.isNaN(dateGetDate(date)) ? "" : dateToISOString(date),
  toStringValue: (value) => {
    if (isInstanceOfPrototype(value, URL.prototype)) {
      return urlHref(value);
    }
    if (isInstanceOfPrototype(value, URLSearchParams.prototype)) {
      return urlSearchParamsToString(value);
    }
    recordGuestCode("method", `toString (${readToStringTag(value) ?? "unknown"})`);
    return value.toString();
  },
  regExpInfo: (regexp) => ({
    source: regExpSource(regexp),
    flags: regExpFlags(regexp)
  }),
  valuesOf: (set) => setToValues(set),
  entriesOf: (map) => mapToEntries(map),
  viewInfo: (view) => {
    const info = viewInfo(view);
    const length = types.isDataView(view) ? 0 : typedArrayLength(view);
    const bufferByteLength = types.isSharedArrayBuffer(info.buffer) ? sharedArrayBufferByteLength(info.buffer) : arrayBufferByteLength(info.buffer);
    if (info.byteLength === bufferByteLength) {
      return { ...info, length, bufferByteLength };
    }
    const copy = new HostArrayBuffer(info.byteLength);
    typedArraySet(new HostUint8Array(copy), new HostUint8Array(info.buffer, info.byteOffset, info.byteLength));
    return {
      buffer: copy,
      byteOffset: 0,
      byteLength: info.byteLength,
      length,
      bufferByteLength: info.byteLength
    };
  },
  shapeOf: (value) => {
    if (isProxy(value))
      recordProxy(value);
    return default_stringify_operations.shapeOf(value);
  },
  get: (value, key) => readProperty(value, key)
};

// node_modules/.bun/@workflow+serde@5.0.1/node_modules/@workflow/serde/dist/index.js
var WORKFLOW_SERIALIZE = /* @__PURE__ */ Symbol.for("workflow-serialize");
var WORKFLOW_DESERIALIZE = /* @__PURE__ */ Symbol.for("workflow-deserialize");

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/class-serialization.js
function getRegistry(global = globalThis) {
  const g = global;
  let registry = g[WORKFLOW_CLASS_REGISTRY];
  if (!registry) {
    registry = /* @__PURE__ */ new Map();
    g[WORKFLOW_CLASS_REGISTRY] = registry;
  }
  return registry;
}
var RUN_CLASS_ID = "class//workflow//Run";
function getSerializationClass(classId, global) {
  return getRegistry(global).get(classId);
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/serialization/reducers/class.js
function getClassReducers() {
  return {
    // Class and Instance are intentionally placed before Error so that
    // custom Error subclasses with WORKFLOW_SERIALIZE take precedence
    // over the generic Error serialization (devalue uses first-match-wins).
    Class: (value) => {
      if (typeof value !== "function")
        return false;
      const classId = readProperty(value, "classId");
      if (typeof classId !== "string")
        return false;
      return { classId };
    },
    Instance: (value) => {
      if (value === null || typeof value !== "object")
        return false;
      const cls = readProperty(value, "constructor");
      if (!cls || typeof cls !== "function")
        return false;
      const serialize3 = readProperty(cls, WORKFLOW_SERIALIZE);
      if (typeof serialize3 !== "function")
        return false;
      const classId = readProperty(cls, "classId");
      if (typeof classId !== "string") {
        throw new Error(`Class "${String(readProperty(cls, "name"))}" with ${String(WORKFLOW_SERIALIZE)} must have a static "classId" property.`);
      }
      recordGuestCode("method", `[WORKFLOW_SERIALIZE] (${classId})`);
      const data = serialize3.call(cls, value);
      return { classId, data };
    }
  };
}
function getClassRevivers(global = globalThis) {
  return {
    Class: (value) => {
      const classId = value.classId;
      const cls = getSerializationClass(classId, global);
      if (!cls) {
        throw new Error(`Class "${classId}" not found. Make sure the class is registered with registerSerializationClass.`);
      }
      return cls;
    },
    Instance: (value) => {
      const classId = value.classId;
      const data = value.data;
      const cls = getSerializationClass(classId, global);
      if (!cls) {
        throw new Error(`Class "${classId}" not found. Make sure the class is registered with registerSerializationClass.`);
      }
      const deserialize4 = cls[WORKFLOW_DESERIALIZE];
      if (typeof deserialize4 !== "function") {
        throw new Error(`Class "${classId}" does not have a static ${String(WORKFLOW_DESERIALIZE)} method.`);
      }
      return deserialize4.call(cls, data);
    }
  };
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/serialization/reducers/common.js
import { types as types2 } from "node:util";
function arrayBufferToBase64(value, offset, length) {
  if (length === 0)
    return ".";
  const uint8 = new Uint8Array(value, offset, length);
  return Buffer.from(uint8).toString("base64");
}
function viewToBase64(value) {
  const info = viewInfo(value);
  return arrayBufferToBase64(info.buffer, info.byteOffset, info.byteLength);
}
function reviveArrayBuffer(value, global) {
  const base64 = value === "." ? "" : value;
  const buffer2 = Buffer.from(base64, "base64");
  const arrayBuffer = new global.ArrayBuffer(buffer2.length);
  const uint8Array = new global.Uint8Array(arrayBuffer);
  uint8Array.set(buffer2);
  return arrayBuffer;
}
function revive(str) {
  return JSON.parse(str);
}
function readErrorStack(value) {
  const descriptor = Object.getOwnPropertyDescriptor(value, "stack");
  if (descriptor && "value" in descriptor) {
    return descriptor.value;
  }
  recordGuestCode("getter", "stack");
  if (descriptor?.get) {
    return descriptor.get.call(value);
  }
  return readProperty(value, "stack");
}
function reduceErrorBase(value) {
  if (!types2.isNativeError(value))
    return false;
  const reduced = {
    message: readProperty(value, "message"),
    stack: readErrorStack(value)
  };
  if (hasProperty(value, "cause"))
    reduced.cause = readProperty(value, "cause");
  return reduced;
}
function reduceNamedErrorSubclassBase(subclassName, value) {
  if (!types2.isNativeError(value))
    return false;
  if (readProperty(value, "name") !== subclassName)
    return false;
  return reduceErrorBase(value);
}
function makeErrorSubclassReducer(subclassName) {
  return (value) => {
    const base = reduceNamedErrorSubclassBase(subclassName, value);
    if (!base)
      return false;
    return base;
  };
}
function makeErrorSubclassReviver(global, ctorName) {
  return (value) => {
    const v = value;
    const opts = "cause" in v ? { cause: v.cause } : void 0;
    const Ctor = global[ctorName];
    const error = new Ctor(v.message, opts);
    if (v.stack !== void 0)
      error.stack = v.stack;
    return error;
  };
}
function getCommonReducers(_global = globalThis) {
  return {
    ArrayBuffer: (value) => types2.isArrayBuffer(value) && arrayBufferToBase64(value, 0, arrayBufferByteLength(value)),
    BigInt: (value) => (
      // String(bigint) is a spec-internal numeric conversion: unlike
      // `value.toString()`, it never consults BigInt.prototype.
      typeof value === "bigint" && String(value)
    ),
    BigInt64Array: (value) => types2.isBigInt64Array(value) && viewToBase64(value),
    BigUint64Array: (value) => types2.isBigUint64Array(value) && viewToBase64(value),
    // Claims `DataView` for the same reason every typed array is claimed:
    // devalue's built-in `DataView` encoding emits the *whole* backing
    // ArrayBuffer plus the view's offset and length. For a view onto Node's
    // shared `Buffer` pool (`Buffer.allocUnsafe`, and `Buffer.from` below
    // `Buffer.poolSize >>> 1`) that whole buffer is 8 KiB of unrelated
    // allocations, so a four-byte view would persist bytes the workflow
    // never handed us into the run's event log. Base64 of the viewed range
    // keeps the payload to the bytes the view actually spans.
    //
    // The tag deliberately is *not* `DataView`. devalue skips its built-in
    // branch for any tag that has a custom reviver, so registering one under
    // that name would strip the bounds off `["DataView", buf, offset, length]`
    // tuples already in event logs — the o11y UI and CLI read those with
    // current code, and would render the whole pooled slab this reducer
    // exists to keep out. Under a distinct tag the built-in branch stays
    // reachable and those payloads still revive with their bounds.
    DataViewBytes: (value) => types2.isDataView(value) && viewToBase64(value),
    Date: (value) => {
      if (!types2.isDate(value))
        return false;
      const valid = !Number.isNaN(dateGetDate(value));
      return valid ? dateToISOString(value) : ".";
    },
    // DOMException is a special case: it `instanceof Error` is true in Node,
    // but `types.isNativeError()` returns FALSE for it, so the generic Error
    // reducer (which gates on isNativeError) won't match. Check it explicitly
    // by constructor name + Error inheritance so we catch DOMExceptions from
    // any realm (cross-VM safety: instanceof global.DOMException would fail
    // for instances minted in another context).
    DOMException: (value) => {
      if (value === null || typeof value !== "object")
        return false;
      const ctor = readProperty(value, "constructor");
      if (!ctor || readProperty(ctor, "name") !== "DOMException")
        return false;
      const reduced = {
        message: readProperty(value, "message"),
        name: readProperty(value, "name"),
        stack: readErrorStack(value)
      };
      if (hasProperty(value, "cause")) {
        reduced.cause = readProperty(value, "cause");
      }
      return reduced;
    },
    // Error subclass reducers are intentionally placed before the base Error
    // reducer because devalue uses first-match-wins. Subclass-specific reducers
    // must be checked first so that e.g. a TypeError is serialized as "TypeError"
    // rather than falling through to the generic "Error" reducer.
    // See `makeErrorSubclassReducer` for implementation details.
    EvalError: makeErrorSubclassReducer("EvalError"),
    FatalError: makeErrorSubclassReducer("FatalError"),
    HookConflictError: (value) => {
      const base = reduceNamedErrorSubclassBase("HookConflictError", value);
      if (!base)
        return false;
      const reduced = {
        ...base,
        token: readProperty(value, "token")
      };
      const conflictingRunId = readProperty(value, "conflictingRunId");
      if (conflictingRunId !== void 0) {
        reduced.conflictingRunId = conflictingRunId;
      }
      if (readProperty(value, "kind") === "start")
        reduced.kind = "start";
      return reduced;
    },
    HookForceClaimedError: (value) => {
      const base = reduceNamedErrorSubclassBase("HookForceClaimedError", value);
      if (!base)
        return false;
      const reduced = {
        ...base,
        token: readProperty(value, "token"),
        claimedByRunId: readProperty(value, "claimedByRunId")
      };
      const claimedByHookId = readProperty(value, "claimedByHookId");
      if (claimedByHookId !== void 0) {
        reduced.claimedByHookId = claimedByHookId;
      }
      return reduced;
    },
    // WorkflowStartError carries the candidate run and the stage that could
    // not be confirmed; `start()` is a step, so it crosses into workflows.
    WorkflowStartError: (value) => {
      const base = reduceNamedErrorSubclassBase("WorkflowStartError", value);
      if (!base)
        return false;
      const reduced = {
        ...base,
        runId: readProperty(value, "runId"),
        stage: readProperty(value, "stage")
      };
      return reduced;
    },
    RangeError: makeErrorSubclassReducer("RangeError"),
    ReferenceError: makeErrorSubclassReducer("ReferenceError"),
    // RetryableError carries an extra `retryAfter` Date that we serialize as
    // a numeric epoch timestamp. The Date reducer uses `instanceof global.Date`,
    // which fails for Dates from a different VM realm; serializing as a
    // number sidesteps that issue.
    RetryableError: (value) => {
      const base = reduceNamedErrorSubclassBase("RetryableError", value);
      if (!base)
        return false;
      const retryAfterRaw = readProperty(value, "retryAfter");
      let retryAfter;
      if (types2.isDate(retryAfterRaw)) {
        const t = dateGetTime(retryAfterRaw);
        retryAfter = Number.isNaN(t) ? Date.now() + 1e3 : t;
      } else if (retryAfterRaw && typeof retryAfterRaw === "object") {
        const getTime = readProperty(retryAfterRaw, "getTime");
        if (typeof getTime === "function") {
          recordGuestCode("method", "getTime");
          const t = getTime.call(retryAfterRaw);
          retryAfter = Number.isNaN(t) ? Date.now() + 1e3 : t;
        } else {
          retryAfter = Date.now() + 1e3;
        }
      } else if (typeof retryAfterRaw === "string" || typeof retryAfterRaw === "number") {
        const t = new Date(retryAfterRaw).getTime();
        retryAfter = Number.isNaN(t) ? Date.now() + 1e3 : t;
      } else {
        retryAfter = Date.now() + 1e3;
      }
      return {
        ...base,
        retryAfter
      };
    },
    // RuntimeDecryptionError carries an extra `context` object (operation,
    // byteLength, formatPrefix) that the generic Error reducer would drop.
    // Preserve it so the diagnostic data survives the run-error round trip.
    RuntimeDecryptionError: (value) => {
      const base = reduceNamedErrorSubclassBase("RuntimeDecryptionError", value);
      if (!base)
        return false;
      const reduced = {
        ...base
      };
      const context = readProperty(value, "context");
      if (context !== void 0) {
        reduced.context = context;
      }
      return reduced;
    },
    StreamError: (value) => {
      const base = reduceNamedErrorSubclassBase("StreamError", value);
      if (!base)
        return false;
      const reduced = { ...base };
      const status = readProperty(value, "status");
      const url = readProperty(value, "url");
      if (typeof status === "number")
        reduced.status = status;
      if (typeof url === "string")
        reduced.url = url;
      return reduced;
    },
    SyntaxError: makeErrorSubclassReducer("SyntaxError"),
    TypeError: makeErrorSubclassReducer("TypeError"),
    URIError: makeErrorSubclassReducer("URIError"),
    // AggregateError is similar to other subclasses but also preserves the
    // `errors` array. We extend the base helper's output here.
    AggregateError: (value) => {
      const base = reduceNamedErrorSubclassBase("AggregateError", value);
      if (!base)
        return false;
      return {
        ...base,
        errors: readProperty(value, "errors")
      };
    },
    // Base Error reducer: catch-all for any Error instance not matched by a
    // specific subclass reducer above (including user Error subclasses without
    // WORKFLOW_SERIALIZE). Preserves `name` so the error's identity is retained
    // even though the exact class cannot be reconstructed.
    Error: (value) => {
      if (!types2.isNativeError(value))
        return false;
      const reduced = {
        name: readProperty(value, "name"),
        message: readProperty(value, "message"),
        stack: readErrorStack(value)
      };
      if (hasProperty(value, "cause")) {
        reduced.cause = readProperty(value, "cause");
      }
      return reduced;
    },
    Float32Array: (value) => types2.isFloat32Array(value) && viewToBase64(value),
    Float64Array: (value) => types2.isFloat64Array(value) && viewToBase64(value),
    // Headers is a host class injected into the sandbox, so its (shared)
    // prototype is reachable from workflow code; iterate through the
    // boot-captured iterator instead of a live Symbol.iterator lookup.
    Headers: (value) => isInstanceOfPrototype(value, Headers.prototype) && headersToEntries(value),
    Int8Array: (value) => types2.isInt8Array(value) && viewToBase64(value),
    Int16Array: (value) => types2.isInt16Array(value) && viewToBase64(value),
    Int32Array: (value) => types2.isInt32Array(value) && viewToBase64(value),
    // Engine brand check + host-realm iteration: a patched
    // `Map.prototype[Symbol.iterator]` in the sandbox is never consulted.
    Map: (value) => types2.isMap(value) && mapToEntries(value),
    RegExp: (value) => types2.isRegExp(value) && {
      source: regExpSource(value),
      flags: regExpFlags(value)
    },
    // Request and Response are intentionally NOT in common reducers.
    // They require mode-specific revivers (stream handling, etc.) and
    // including them here without matching revivers would cause them
    // to deserialize as plain objects.
    Set: (value) => types2.isSet(value) && setToValues(value),
    URL: (value) => isInstanceOfPrototype(value, URL.prototype) && urlHref(value),
    WorkflowFunction: (value) => {
      if (typeof value !== "function")
        return false;
      const workflowId = readProperty(value, "workflowId");
      if (typeof workflowId !== "string")
        return false;
      return { workflowId };
    },
    URLSearchParams: (value) => {
      if (!isInstanceOfPrototype(value, URLSearchParams.prototype)) {
        return false;
      }
      const text = urlSearchParamsToString(value);
      return text === "" ? "." : text;
    },
    Uint8Array: (value) => types2.isUint8Array(value) && viewToBase64(value),
    Uint8ClampedArray: (value) => types2.isUint8ClampedArray(value) && viewToBase64(value),
    Uint16Array: (value) => types2.isUint16Array(value) && viewToBase64(value),
    Uint32Array: (value) => types2.isUint32Array(value) && viewToBase64(value)
  };
}
function getCommonRevivers(global = globalThis) {
  return {
    ArrayBuffer: (value) => reviveArrayBuffer(value, global),
    BigInt: (value) => global.BigInt(value),
    BigInt64Array: (value) => new global.BigInt64Array(reviveArrayBuffer(value, global)),
    BigUint64Array: (value) => new global.BigUint64Array(reviveArrayBuffer(value, global)),
    // No `DataView` reviver: see the `DataViewBytes` reducer. Older payloads
    // tagged `DataView` must keep reaching devalue's built-in branch.
    DataViewBytes: (value) => new global.DataView(reviveArrayBuffer(value, global)),
    Date: (value) => new global.Date(value),
    DOMException: (value) => {
      const error = new global.DOMException(value.message, value.name);
      if (value.stack !== void 0)
        error.stack = value.stack;
      if ("cause" in value)
        error.cause = value.cause;
      return error;
    },
    // Error subclass revivers reconstruct the correct built-in Error type.
    // See `makeErrorSubclassReviver` for implementation details.
    EvalError: makeErrorSubclassReviver(global, "EvalError"),
    // `FatalError` and `RetryableError` are not built-ins, so we resolve them
    // from the consumer's `globalThis` via a `Symbol.for(...)` key registered
    // by `@workflow/errors` on load. This makes `instanceof FatalError` work
    // in user code that lives in a different realm than this reducer module
    // (e.g. when the host hydrates a value destined for a workflow VM
    // context). See the registration block at the bottom of
    // `packages/errors/src/index.ts` for details. Falls back to the imported
    // class for environments where no bundled `@workflow/errors` has loaded
    // in the consumer realm.
    FatalError: (value) => {
      const Ctor = global[/* @__PURE__ */ Symbol.for("@workflow/errors//FatalError")] ?? FatalError;
      const error = new Ctor(value.message);
      if (value.stack !== void 0)
        error.stack = value.stack;
      if ("cause" in value)
        error.cause = value.cause;
      return error;
    },
    HookConflictError: (value) => {
      const Ctor = global[/* @__PURE__ */ Symbol.for("@workflow/errors//HookConflictError")] ?? HookConflictError;
      const error = new Ctor(value.token, value.conflictingRunId, value.kind === "start" ? { kind: "start" } : void 0);
      if (value.stack !== void 0)
        error.stack = value.stack;
      if ("cause" in value) {
        error.cause = value.cause;
      }
      return error;
    },
    HookForceClaimedError: (value) => {
      const Ctor = global[/* @__PURE__ */ Symbol.for("@workflow/errors//HookForceClaimedError")] ?? HookForceClaimedError;
      const error = new Ctor(value.token, value.claimedByRunId, value.claimedByHookId);
      if (value.stack !== void 0)
        error.stack = value.stack;
      if ("cause" in value) {
        error.cause = value.cause;
      }
      return error;
    },
    WorkflowStartError: (value) => {
      const Ctor = global[/* @__PURE__ */ Symbol.for("@workflow/errors//WorkflowStartError")] ?? WorkflowStartError;
      const error = new Ctor(value.runId, value.stage, value.cause);
      error.message = value.message;
      if (value.stack !== void 0)
        error.stack = value.stack;
      return error;
    },
    RangeError: makeErrorSubclassReviver(global, "RangeError"),
    ReferenceError: makeErrorSubclassReviver(global, "ReferenceError"),
    RetryableError: (value) => {
      const Ctor = global[/* @__PURE__ */ Symbol.for("@workflow/errors//RetryableError")] ?? RetryableError;
      const error = new Ctor(value.message, {
        retryAfter: new global.Date(value.retryAfter)
      });
      if (value.stack !== void 0)
        error.stack = value.stack;
      if ("cause" in value)
        error.cause = value.cause;
      return error;
    },
    RuntimeDecryptionError: (value) => {
      const Ctor = global[/* @__PURE__ */ Symbol.for("@workflow/errors//RuntimeDecryptionError")] ?? RuntimeDecryptionError;
      const opts = {};
      if ("cause" in value)
        opts.cause = value.cause;
      if (value.context !== void 0)
        opts.context = value.context;
      const error = new Ctor(value.message, opts);
      if (value.stack !== void 0)
        error.stack = value.stack;
      return error;
    },
    StreamError: (value) => {
      const Ctor = global[/* @__PURE__ */ Symbol.for("@workflow/errors//StreamError")] ?? StreamError;
      const error = new Ctor(value.message, {
        ..."cause" in value ? { cause: value.cause } : {},
        status: value.status,
        url: value.url
      });
      if (value.stack !== void 0)
        error.stack = value.stack;
      return error;
    },
    SyntaxError: makeErrorSubclassReviver(global, "SyntaxError"),
    TypeError: makeErrorSubclassReviver(global, "TypeError"),
    URIError: makeErrorSubclassReviver(global, "URIError"),
    AggregateError: (value) => {
      const opts = "cause" in value ? { cause: value.cause } : void 0;
      const error = new global.AggregateError(value.errors, value.message, opts);
      if (value.stack !== void 0)
        error.stack = value.stack;
      return error;
    },
    // Base Error reviver: used for plain Error instances and unrecognized
    // Error subclasses. Preserves `name` so the error's identity is retained.
    Error: (value) => {
      const opts = "cause" in value ? { cause: value.cause } : void 0;
      const error = new global.Error(value.message, opts);
      error.name = value.name;
      if (value.stack !== void 0)
        error.stack = value.stack;
      return error;
    },
    Float32Array: (value) => new global.Float32Array(reviveArrayBuffer(value, global)),
    Float64Array: (value) => new global.Float64Array(reviveArrayBuffer(value, global)),
    Headers: (value) => new global.Headers(value),
    Int8Array: (value) => new global.Int8Array(reviveArrayBuffer(value, global)),
    Int16Array: (value) => new global.Int16Array(reviveArrayBuffer(value, global)),
    Int32Array: (value) => new global.Int32Array(reviveArrayBuffer(value, global)),
    Map: (value) => new global.Map(value),
    RegExp: (value) => new global.RegExp(value.source, value.flags),
    Set: (value) => new global.Set(value),
    URL: (value) => new global.URL(value),
    WorkflowFunction: (value) => Object.assign(() => {
      throw new Error("Workflow functions cannot be called directly. Use start() to invoke them.");
    }, { workflowId: value.workflowId }),
    URLSearchParams: (value) => new global.URLSearchParams(value === "." ? "" : value),
    Uint8Array: (value) => new global.Uint8Array(reviveArrayBuffer(value, global)),
    Uint8ClampedArray: (value) => new global.Uint8ClampedArray(reviveArrayBuffer(value, global)),
    Uint16Array: (value) => new global.Uint16Array(reviveArrayBuffer(value, global)),
    Uint32Array: (value) => new global.Uint32Array(reviveArrayBuffer(value, global))
  };
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/serialization/reducers/step-function.js
function getStepFunctionReducer() {
  return {
    StepFunction: (value) => {
      if (typeof value !== "function")
        return false;
      const stepId = readProperty(value, "stepId");
      if (typeof stepId !== "string")
        return false;
      const closureVarsFn = readProperty(value, "__closureVarsFn");
      let closureVars;
      if (typeof closureVarsFn === "function") {
        if (!isUseStepClosureFn(closureVarsFn)) {
          recordGuestCode("method", "__closureVarsFn");
        }
        closureVars = closureVarsFn();
      }
      const hasBoundThis = hasProperty(value, "__boundThis");
      const boundThis = hasBoundThis ? readProperty(value, "__boundThis") : void 0;
      const boundArgs = readProperty(value, "__boundArgs");
      const payload = { stepId };
      if (closureVars !== void 0)
        payload.closureVars = closureVars;
      if (hasBoundThis)
        payload.boundThis = boundThis;
      if (Array.isArray(boundArgs) && boundArgs.length > 0) {
        payload.boundArgs = boundArgs;
      }
      return payload;
    }
  };
}
function getStepFunctionReviver(global = globalThis) {
  const useStep = global[/* @__PURE__ */ Symbol.for("WORKFLOW_USE_STEP")];
  return {
    StepFunction: (value) => {
      const stepId = value.stepId;
      const closureVars = value.closureVars;
      if (!useStep) {
        throw new Error("WORKFLOW_USE_STEP not found on global object. Step functions cannot be deserialized outside workflow context.");
      }
      const proxy = closureVars ? useStep(stepId, () => closureVars) : useStep(stepId);
      if ("boundThis" in value) {
        const boundArgs = Array.isArray(value.boundArgs) ? value.boundArgs : [];
        return proxy.bind(value.boundThis, ...boundArgs);
      }
      return proxy;
    }
  };
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/state.js
function isPlainObject(value) {
  if (typeof value !== "object" || value === null || Array.isArray(value))
    return false;
  const proto = Object.getPrototypeOf(value);
  return proto === null || Object.getPrototypeOf(proto) === null;
}
function sameKind(a, b) {
  return Object.getPrototypeOf(a) === null === (Object.getPrototypeOf(b) === null);
}
function sameState(a, b) {
  if (Object.is(a, b))
    return true;
  if (a instanceof Date && b instanceof Date)
    return a.getTime() === b.getTime();
  if (a instanceof Uint8Array && b instanceof Uint8Array)
    return a.length === b.length && a.every((byte, i) => byte === b[i]);
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length)
      return false;
    for (let i = 0; i < a.length; i++)
      if (i in a !== i in b || !sameState(a[i], b[i]))
        return false;
    return true;
  }
  if (isPlainObject(a) && isPlainObject(b)) {
    const keys = Object.keys(a);
    const otherKeys = Object.keys(b);
    return sameKind(a, b) && keys.length === otherKeys.length && keys.every((k, i) => otherKeys[i] === k && sameState(a[k], b[k]));
  }
  return false;
}
function diffState(base, next, path = [], out = []) {
  if (Object.is(base, next))
    return out;
  if (Array.isArray(base) && Array.isArray(next)) {
    if (hasHoles(base) || hasHoles(next)) {
      out.push({ op: "set", path, value: next });
      return out;
    }
    if (next.length >= base.length && base.every((value, i) => sameState(value, next[i]))) {
      if (next.length > base.length)
        out.push({ op: "append", path, items: next.slice(base.length) });
    } else if (next.length === base.length) {
      for (let i = 0; i < next.length; i++)
        diffState(base[i], next[i], [...path, i], out);
    } else {
      out.push({ op: "set", path, value: next });
    }
    return out;
  }
  if (isPlainObject(base) && isPlainObject(next) && sameKind(base, next)) {
    const baseKeys = Object.keys(base);
    const nextKeys = Object.keys(next);
    for (const key of baseKeys)
      if (!Object.hasOwn(next, key))
        out.push({ op: "del", path: [...path, key] });
    for (const key of nextKeys) {
      if (!Object.hasOwn(base, key))
        out.push({ op: "set", path: [...path, key], value: next[key] });
      else
        diffState(base[key], next[key], [...path, key], out);
    }
    const expected = [
      ...baseKeys.filter((key) => Object.hasOwn(next, key)),
      ...nextKeys.filter((key) => !Object.hasOwn(base, key))
    ];
    if (expected.some((key, index) => key !== nextKeys[index]))
      out.push({ op: "order", path, keys: nextKeys });
    return out;
  }
  if (!sameState(base, next))
    out.push({ op: "set", path, value: next });
  return out;
}
function hasHoles(array) {
  for (let i = 0; i < array.length; i++)
    if (!(i in array))
      return true;
  return false;
}
function opsBytes(ops) {
  try {
    return JSON.stringify(ops)?.length ?? 0;
  } catch {
    return Number.MAX_SAFE_INTEGER;
  }
}
function ownValue(object, key) {
  return Object.hasOwn(object, key) ? object[key] : void 0;
}
function setOwn(object, key, value) {
  if (!Object.hasOwn(object, key) && key in object) {
    Object.defineProperty(object, key, {
      value,
      enumerable: true,
      writable: true,
      configurable: true
    });
  } else {
    object[key] = value;
  }
}
function copyObject(object) {
  const copy = Object.getPrototypeOf(object) === null ? /* @__PURE__ */ Object.create(null) : {};
  for (const key of Object.keys(object))
    setOwn(copy, key, object[key]);
  return copy;
}
function updateIn(value, path, at, update, fresh) {
  if (at === path.length)
    return update(value);
  const key = path[at];
  if (Array.isArray(value)) {
    const copy2 = fresh.has(value) ? value : value.slice();
    fresh.add(copy2);
    copy2[Number(key)] = updateIn(value[Number(key)], path, at + 1, update, fresh);
    return copy2;
  }
  if (!isPlainObject(value))
    throw new Error("State change does not match its base");
  const copy = fresh.has(value) ? value : copyObject(value);
  fresh.add(copy);
  setOwn(copy, String(key), updateIn(ownValue(value, String(key)), path, at + 1, update, fresh));
  return copy;
}
function applyStateOps(base, ops) {
  const fresh = /* @__PURE__ */ new WeakSet();
  let value = base;
  for (const change of ops) {
    if (change.op === "set")
      value = updateIn(value, change.path, 0, () => change.value, fresh);
    else if (change.op === "append")
      value = updateIn(value, change.path, 0, (array) => {
        if (!Array.isArray(array))
          throw new Error("State append does not match its base");
        if (fresh.has(array)) {
          for (const item of change.items)
            array.push(item);
          return array;
        }
        const grown = [...array, ...change.items];
        fresh.add(grown);
        return grown;
      }, fresh);
    else if (change.op === "order")
      value = updateIn(value, change.path, 0, (object) => {
        if (!isPlainObject(object) || change.keys.length !== Object.keys(object).length || !change.keys.every((key) => Object.hasOwn(object, key)))
          throw new Error("State key order does not match its base");
        const copy = Object.getPrototypeOf(object) === null ? /* @__PURE__ */ Object.create(null) : {};
        for (const key of change.keys)
          setOwn(copy, key, object[key]);
        fresh.add(copy);
        return copy;
      }, fresh);
    else {
      const parent = change.path.slice(0, -1);
      const key = change.path[change.path.length - 1];
      value = updateIn(value, parent, 0, (object) => {
        if (!isPlainObject(object))
          throw new Error("State delete does not match its base");
        const copy = fresh.has(object) ? object : copyObject(object);
        fresh.add(copy);
        delete copy[String(key)];
        return copy;
      }, fresh);
    }
  }
  return value;
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/serialization/state-refs.js
var STATE_REF_REDUCER = "StateRefV1";
var STATE_SOURCE_REDUCER = "StateSrcV1";
var SNAPSHOT_MIN_BYTES = 64 * 1024;
var SNAPSHOT_MAX_RECORDS = 1e3;
var SOURCE_STRING_MIN = 128;
var MAX_ID = 256;
var MAX_PATH = 64;
var MAX_DEPTH = 256;
var MAX_RECENT_INPUTS = 4;
var WorkflowStateMissingError = class extends Error {
  name = "WorkflowStateMissingError";
};
var STATE_REFS_FIELD = "stateRefs";
function stateSourceId(event) {
  if (event === "run-input")
    return "run";
  return event.eventType === "hook_received" && event.eventId ? `hook:${event.eventId}` : void 0;
}
var StateSourceRef = class {
  id;
  path;
  constructor(id, path) {
    this.id = id;
    this.path = path;
  }
};
var OPAQUE = /* @__PURE__ */ Symbol.for("@workflow/core//state-refs-opaque");
var DEVALUE_BUILTIN_TAGS = /* @__PURE__ */ new Set([
  "null",
  "Object",
  "DataView",
  "Float16Array",
  "Temporal.Duration",
  "Temporal.Instant",
  "Temporal.PlainDate",
  "Temporal.PlainTime",
  "Temporal.PlainDateTime",
  "Temporal.PlainMonthDay",
  "Temporal.PlainYearMonth",
  "Temporal.ZonedDateTime"
]);
function base64Bytes(value) {
  const text = globalThis.atob(value === "." ? "" : value);
  const bytes = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++)
    bytes[i] = text.charCodeAt(i);
  return bytes.buffer;
}
var typedArray = (Ctor) => (value) => new Ctor(base64Bytes(value));
var VALUE_REVIVERS = {
  ArrayBuffer: base64Bytes,
  BigInt: (value) => BigInt(value),
  BigInt64Array: typedArray(BigInt64Array),
  BigUint64Array: typedArray(BigUint64Array),
  DataViewBytes: typedArray(DataView),
  Date: (value) => new Date(value),
  Float32Array: typedArray(Float32Array),
  Float64Array: typedArray(Float64Array),
  Int8Array: typedArray(Int8Array),
  Int16Array: typedArray(Int16Array),
  Int32Array: typedArray(Int32Array),
  Map: (value) => new Map(value),
  RegExp: (value) => new RegExp(value.source, value.flags),
  Set: (value) => new Set(value),
  URL: (value) => new URL(value),
  URLSearchParams: (value) => new URLSearchParams(value === "." ? "" : value),
  Uint8Array: typedArray(Uint8Array),
  Uint8ClampedArray: typedArray(Uint8ClampedArray),
  Uint16Array: typedArray(Uint16Array),
  Uint32Array: typedArray(Uint32Array)
};
function deepFreeze(value) {
  if (!value || typeof value !== "object" || Object.isFrozen(value))
    return;
  if (ArrayBuffer.isView(value))
    return;
  Object.freeze(value);
  for (const key of Object.keys(value))
    deepFreeze(value[key]);
}
function shallowCopy(value) {
  if (Array.isArray(value))
    return value.slice();
  return Object.getPrototypeOf(value) === null ? Object.assign(/* @__PURE__ */ Object.create(null), value) : { ...value };
}
function jsonBytes(value) {
  try {
    return JSON.stringify(value)?.length ?? 0;
  } catch {
    return 0;
  }
}
function checkedId(id, what) {
  if (typeof id !== "string" || id.length === 0 || id.length > MAX_ID)
    throw new Error(`Invalid ${what}`);
  return id;
}
function isTrustedLeaf(value) {
  if (ArrayBuffer.isView(value))
    return true;
  switch (Object.prototype.toString.call(value)) {
    case "[object Date]":
      return hasBrand(() => Date.prototype.getTime.call(value));
    case "[object Map]":
      return hasBrand(() => Map.prototype.has.call(value, void 0));
    case "[object Set]":
      return hasBrand(() => Set.prototype.has.call(value, void 0));
    case "[object ArrayBuffer]":
      return hasBrand(() => Reflect.apply(Object.getOwnPropertyDescriptor(ArrayBuffer.prototype, "byteLength")?.get, value, []));
    default:
      return false;
  }
}
function hasBrand(check) {
  try {
    check();
    return true;
  } catch {
    return false;
  }
}
function holdsOnlyState(leaf, depth) {
  const tag = Object.prototype.toString.call(leaf);
  if (tag !== "[object Map]" && tag !== "[object Set]")
    return true;
  if (depth > MAX_DEPTH)
    return false;
  let ok = true;
  const check = (entry) => {
    if (!ok)
      return;
    if (entry === null || typeof entry !== "object") {
      if (typeof entry === "function" || typeof entry === "symbol")
        ok = false;
      return;
    }
    if (frozenState.has(entry))
      return;
    if (isTrustedLeaf(entry)) {
      if (!holdsOnlyState(entry, depth + 1))
        ok = false;
      return;
    }
    if (!isFrozenState(entry, depth + 1))
      ok = false;
  };
  if (tag === "[object Map]")
    Map.prototype.forEach.call(leaf, (value, key) => {
      check(key);
      check(value);
    });
  else
    Set.prototype.forEach.call(leaf, (value) => check(value));
  return ok;
}
var frozenState = globalSingleton("@workflow/core//frozen-state", 1, () => /* @__PURE__ */ new WeakSet());
function isFrozenState(value, depth = 0) {
  if (value === null || typeof value !== "object")
    return false;
  if (frozenState.has(value))
    return true;
  if (depth > MAX_DEPTH || !Object.isFrozen(value))
    return false;
  if (!Array.isArray(value) && !isPlainObject(value))
    return false;
  for (const key of Object.keys(value)) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (descriptor === void 0 || !("value" in descriptor))
      return false;
  }
  const children = Array.isArray(value) ? value : Object.keys(value).map((key) => value[key]);
  for (const child of children) {
    if (child === null || typeof child !== "object") {
      if (typeof child === "function" || typeof child === "symbol")
        return false;
      continue;
    }
    if (frozenState.has(child))
      continue;
    if (isTrustedLeaf(child)) {
      if (!holdsOnlyState(child, depth + 1))
        return false;
      continue;
    }
    if (!isFrozenState(child, depth + 1))
      return false;
  }
  frozenState.add(value);
  return true;
}
function childrenOf(value) {
  const out = [];
  const tag = Object.prototype.toString.call(value);
  if (tag === "[object Map]" || tag === "[object Set]") {
    try {
      if (tag === "[object Map]")
        Map.prototype.forEach.call(value, (v, k) => {
          out.push(k, v);
        });
      else
        Set.prototype.forEach.call(value, (v) => {
          out.push(v);
        });
      return out;
    } catch {
    }
  }
  for (const key of Object.keys(value))
    out.push(value[key]);
  return out;
}
function newId() {
  return globalThis.crypto.randomUUID();
}
var StateContext = class _StateContext {
  versions = /* @__PURE__ */ new Map();
  /** The version each known value is, for writing references. */
  versionOf = /* @__PURE__ */ new WeakMap();
  /**
   * The newest version each known object is part of, for finding which
   * version a new frozen value was made from: its unchanged parts are objects
   * a known version already holds.
   */
  owners = /* @__PURE__ */ new WeakMap();
  /**
   * Known versions read most recently as step inputs. A step's output is
   * usually made from its input, so when a new value shares no objects with
   * a known version (state of strings and numbers, say), it is compared with
   * these by value instead.
   */
  recentInputs = [];
  /** Registration order of versions, to prefer the newest when choosing a base. */
  order = /* @__PURE__ */ new Map();
  /** Objects inside a record being written, which are not records themselves. */
  inside = /* @__PURE__ */ new WeakSet();
  /**
   * Payloads read without this run's log (run inputs and return values, hook
   * payloads) are written as plain values, so any reader can read them.
   */
  standalone = false;
  /**
   * Whether changes refer to hook-payload strings. A context rebuilt by cold
   * recovery registers every hook payload in the log, but replay registers
   * only those it delivers, so only replay's context may refer to them.
   */
  writesSourceRefs = true;
  /**
   * Whether this context writes state records at all. Off for a step whose
   * run's workflow can't read them (a QuickJS run): see `STATE_REFS_FIELD`.
   */
  writesRecords = true;
  /**
   * A context for writing one step's output. It sees every version this
   * context knows, but the versions the step writes stay its own: they join
   * this context only when replay reads the step's committed `step_completed`.
   * Steps running side by side therefore never build on each other's
   * uncommitted output, which a reader of the log might not find.
   */
  forStep() {
    const child = new _StateContext();
    child.parent = this;
    child.registrations = this.registrations;
    child.sources = this.sources;
    child.strings = this.strings;
    child.recentInputs = [...this.recentInputs];
    child.standalone = this.standalone;
    child.writesSourceRefs = this.writesSourceRefs;
    child.writesRecords = this.writesRecords;
    Object.assign(child.stats, this.stats);
    return child;
  }
  version(id) {
    return this.versions.get(id) ?? this.parent?.version(id);
  }
  versionOfValue(value) {
    return this.versionOf.get(value) ?? this.parent?.versionOfValue(value);
  }
  ownerOf(value) {
    return this.owners.get(value) ?? this.parent?.ownerOf(value);
  }
  rank(version) {
    return this.order.get(version) ?? this.parent?.rank(version) ?? 0;
  }
  /** A context for payloads read without the run's log: it writes no records. */
  static standalone() {
    const context = new _StateContext();
    context.standalone = true;
    return context;
  }
  /**
   * Each source's referenceable strings by path, captured when the source is
   * first seen. Code may edit a revived hook payload or run input later; state
   * changes must still resolve to the strings that were stored.
   */
  sources = /* @__PURE__ */ new Map();
  strings = /* @__PURE__ */ new Map();
  /**
   * The context a step's output is written against (see `forStep`): its
   * versions can be bases and references; this context's own versions are
   * the step's, until replay reads them back from the committed log.
   */
  parent;
  /**
   * Registration order, shared with the layers made from this context, so a
   * step's versions rank after the ones it can see.
   */
  registrations = { count: 0 };
  stats = {
    refs: 0,
    patches: 0,
    full: 0,
    sourceRefs: 0,
    recoveryFetches: 0,
    recoveryBytes: 0,
    recoveryMs: 0
  };
  /** Starts writing one payload: what counted as inside its records is forgotten. */
  beginWrite() {
    this.inside = /* @__PURE__ */ new WeakSet();
  }
  /** devalue reducer: returns a record for tracked values, `false` otherwise. */
  reduce = (value) => this.reduceValue(value, true);
  /**
   * devalue reducer for a step input. Its versions are written like any
   * other, but not remembered: no reader reads step inputs back, so a later
   * payload must not refer to them.
   */
  reduceInput = (value) => this.reduceValue(value, false);
  reduceValue(value, register) {
    if (value === null || typeof value !== "object")
      return false;
    if (this.inside.has(value)) {
      this.markInside(value);
      return false;
    }
    if (this.standalone || !this.writesRecords || !stateRefsEnabled() || !isFrozenState(value))
      return false;
    return this.reduceTracked(value, register);
  }
  /** Marks a value's children as part of the record being written. */
  markInside(value) {
    if (isTrustedLeaf(value))
      return;
    const children = Array.isArray(value) ? value : Object.keys(value).map((key) => value[key]);
    for (const child of children)
      if (child !== null && typeof child === "object" && !this.isKnown(child))
        this.inside.add(child);
  }
  /** A version this context can write a reference to. */
  isKnown(value) {
    const version = this.versionOfValue(value);
    return version !== void 0 && this.version(version) !== void 0;
  }
  /** Marks the values a change carries as part of the record being written. */
  markOps(ops) {
    for (const op of ops) {
      const carried = op.op === "set" ? [op.value] : op.op === "append" ? op.items : [];
      for (const value of carried)
        if (value !== null && typeof value === "object" && !this.isKnown(value))
          this.inside.add(value);
    }
  }
  /**
   * The known version a new frozen value was most likely made from: the one
   * most of its unchanged parts belong to, newest first on a tie. Only the
   * value's new objects are walked, down to the first known object on each
   * path. A known version held whole is contained, not built on: it is
   * written as its own reference inside the record.
   */
  findBase(value) {
    const counts = /* @__PURE__ */ new Map();
    const stack = [value];
    while (stack.length > 0) {
      const node = stack.pop();
      if (node === null || typeof node !== "object")
        continue;
      if (node !== value && this.versionOfValue(node) !== void 0)
        continue;
      const owner = node === value ? void 0 : this.ownerOf(node);
      if (owner !== void 0) {
        counts.set(owner, (counts.get(owner) ?? 0) + 1);
        continue;
      }
      if (isTrustedLeaf(node))
        continue;
      if (Array.isArray(node))
        for (const child of node)
          stack.push(child);
      else
        for (const key of Object.keys(node))
          stack.push(node[key]);
    }
    if (counts.size === 0)
      return this.closestInput(value);
    let best;
    for (const [version, count] of counts) {
      if (this.version(version) === void 0)
        continue;
      const bestCount = best === void 0 ? -1 : counts.get(best);
      if (count > bestCount || count === bestCount && this.rank(version) > this.rank(best))
        best = version;
    }
    return best;
  }
  /**
   * Of the versions recently read as step inputs, the one a new value differs
   * least from, unless every one would be replaced whole.
   */
  closestInput(value) {
    let best;
    let bestBytes = Number.POSITIVE_INFINITY;
    for (const version of this.recentInputs) {
      const entry = this.version(version);
      if (entry === void 0)
        continue;
      const ops = diffState(entry.value, value);
      if (ops.some((op) => op.op === "set" && op.path.length === 0))
        continue;
      const bytes = opsBytes(ops);
      if (bytes < bestBytes) {
        best = version;
        bestBytes = bytes;
      }
    }
    return best;
  }
  /** Remembers a version, its value, and which objects it holds. */
  register(version, entry) {
    this.versions.set(version, entry);
    this.order.set(version, ++this.registrations.count);
    const { value } = entry;
    if (value === null || typeof value !== "object")
      return;
    this.versionOf.set(value, version);
    const stack = [value];
    while (stack.length > 0) {
      const node = stack.pop();
      if (node === null || typeof node !== "object")
        continue;
      const known = this.ownerOf(node) !== void 0;
      this.owners.set(node, version);
      if (known || isTrustedLeaf(node))
        continue;
      if (Array.isArray(node))
        for (const child of node)
          stack.push(child);
      else
        for (const key of Object.keys(node))
          stack.push(node[key]);
    }
  }
  /** devalue reducer for the strings inside a state change that a source already holds. */
  reduceSourceRef = (value) => value instanceof StateSourceRef ? [value.id, value.path] : false;
  reviveSourceRef = ([id, path]) => new StateSourceRef(checkedId(id, "state source id"), path);
  revive = (d) => this.reviveRecord(d, true);
  /** devalue reviver for a step input: rebuilds its values without remembering them (see `reduceInput`). */
  reviveInput = (d) => this.reviveRecord(d, false);
  reviveRecord(d, register) {
    switch (d.kind) {
      case "source":
        return this.reviveSource(d);
      case "ref":
      case "patch":
      case "full":
        return this.reviveTracked(d, register);
      default:
        throw new Error("Unknown workflow state record");
    }
  }
  reduceTracked(value, register) {
    const known = this.versionOfValue(value);
    const knownEntry = known === void 0 ? void 0 : this.version(known);
    if (known !== void 0 && knownEntry !== void 0) {
      this.stats.refs++;
      return { kind: "ref", logId: knownEntry.logId, version: known };
    }
    const baseVersion = this.findBase(value);
    const base = baseVersion === void 0 ? void 0 : this.version(baseVersion);
    if (baseVersion !== void 0 && base !== void 0) {
      const ops = diffState(base.value, value);
      if (ops.length === 0) {
        if (register)
          this.versionOf.set(value, baseVersion);
        this.stats.refs++;
        return { kind: "ref", logId: base.logId, version: baseVersion };
      }
      const bytesSinceFull = base.bytesSinceFull + opsBytes(ops);
      const recordsSinceFull = base.recordsSinceFull + 1;
      const rule = this.snapshotRule(value, bytesSinceFull, base.measured);
      const { measured } = rule;
      const snapshot = rule.snapshot || recordsSinceFull >= SNAPSHOT_MAX_RECORDS;
      const replacesWhole = ops.some((op) => op.op === "set" && op.path.length === 0);
      if (!snapshot && !replacesWhole) {
        const version = newId();
        if (register)
          this.register(version, {
            logId: base.logId,
            value,
            bytesSinceFull,
            recordsSinceFull,
            measured
          });
        this.stats.patches++;
        this.markOps(ops);
        return {
          kind: "patch",
          logId: base.logId,
          base: baseVersion,
          version,
          ops: this.withSourceRefs(ops)
        };
      }
      return this.writeFull(value, base.logId, register, measured);
    }
    return this.writeFull(value, newId(), register, void 0);
  }
  writeFull(value, logId, register, measured) {
    const version = newId();
    if (register)
      this.register(version, {
        logId,
        value,
        bytesSinceFull: 0,
        recordsSinceFull: 0,
        measured: measured && { bytes: measured.bytes, at: 0 }
      });
    this.stats.full++;
    this.markInside(value);
    return { kind: "full", logId, version, value: shallowCopy(value) };
  }
  /**
   * Whether to write the value whole: its changes since the last whole value
   * exceed {@link SNAPSHOT_MIN_BYTES} and half its size. Measuring the size
   * serializes the whole value, so a measurement is reused while the changes
   * since it cannot have grown enough for the rule to fire.
   */
  snapshotRule(value, bytesSinceFull, measured) {
    if (bytesSinceFull <= SNAPSHOT_MIN_BYTES)
      return { snapshot: false, measured };
    if (measured !== void 0 && bytesSinceFull >= measured.at) {
      const atLeast = measured.bytes - (bytesSinceFull - measured.at);
      if (2 * bytesSinceFull <= atLeast)
        return { snapshot: false, measured };
    }
    const bytes = jsonBytes(value);
    return {
      snapshot: 2 * bytesSinceFull > bytes,
      measured: { bytes, at: bytesSinceFull }
    };
  }
  reviveTracked(d, register) {
    const logId = checkedId(d.logId, "workflow state log");
    const version = checkedId(d.version, "workflow state version");
    const known = this.version(version);
    if (d.kind === "ref") {
      if (known?.logId !== logId)
        throw new WorkflowStateMissingError(`Missing workflow state version ${logId}:${version}`);
      if (!register) {
        this.recentInputs = [
          version,
          ...this.recentInputs.filter((v) => v !== version)
        ].slice(0, MAX_RECENT_INPUTS);
      }
      return known.value;
    }
    if (known !== void 0)
      return known.value;
    let value;
    let fresh;
    let bytesSinceFull = 0;
    let recordsSinceFull = 0;
    if (d.kind === "full") {
      value = d.value;
      fresh = value;
      this.assertKnownTypes(value);
    } else {
      const base = typeof d.base === "string" ? this.version(d.base) : void 0;
      if (base?.logId !== logId)
        throw new WorkflowStateMissingError(`Missing workflow state base ${logId}:${String(d.base)}`);
      if (!Array.isArray(d.ops))
        throw new Error("Invalid workflow state change");
      const ops = this.resolveSourceRefs(d.ops);
      this.assertKnownTypes(ops);
      fresh = ops;
      value = applyStateOps(base.value, ops);
      bytesSinceFull = base.bytesSinceFull + opsBytes(ops);
      recordsSinceFull = base.recordsSinceFull + 1;
    }
    if (this.placeholders.size > 0 && this.holdsPlaceholder(fresh))
      return value;
    deepFreeze(value);
    if (register)
      this.register(version, {
        logId,
        value,
        bytesSinceFull,
        recordsSinceFull
      });
    return value;
  }
  /**
   * Registers the long strings of a payload later state may refer to: a hook
   * payload or the run input, as read, under its `stateSourceId`. Every
   * reader of the log registers the same payloads under the same ids.
   */
  addSource(id, value) {
    checkedId(id, "state source id");
    if (this.sources.has(id))
      return;
    const captured = /* @__PURE__ */ new Map();
    this.sources.set(id, captured);
    const walk = (v, path) => {
      if (path.length > MAX_PATH)
        return;
      if (typeof v === "string") {
        if (v.length < SOURCE_STRING_MIN)
          return;
        captured.set(JSON.stringify(path), v);
        if (!this.strings.has(v))
          this.strings.set(v, { id, path });
      } else if (Array.isArray(v)) {
        for (let i = 0; i < v.length; i++)
          walk(v[i], [...path, i]);
      } else if (isPlainObject(v)) {
        for (const key of Object.keys(v))
          walk(v[key], [...path, key]);
      }
    };
    walk(value, []);
  }
  reviveSource(d) {
    const id = checkedId(d.id, "state source id");
    this.addSource(id, d.value);
    return d.value;
  }
  /** Replaces long strings a source already holds; the result is serialized, never kept. */
  withSourceRefs(ops) {
    if (!this.writesSourceRefs || this.strings.size === 0)
      return [...ops];
    const replace = (v) => {
      if (typeof v === "string") {
        const at = v.length >= SOURCE_STRING_MIN ? this.strings.get(v) : void 0;
        if (at === void 0)
          return v;
        this.stats.sourceRefs++;
        return new StateSourceRef(at.id, at.path);
      }
      if (Array.isArray(v))
        return v.map(replace);
      if (isPlainObject(v)) {
        const out = Object.getPrototypeOf(v) === null ? /* @__PURE__ */ Object.create(null) : {};
        for (const key of Object.keys(v))
          out[key] = replace(v[key]);
        return out;
      }
      return v;
    };
    return ops.map(replace);
  }
  resolveSourceRefs(v) {
    if (v instanceof StateSourceRef) {
      const captured = this.sources.get(v.id);
      if (captured === void 0)
        throw new WorkflowStateMissingError(`Missing workflow state source ${v.id}`);
      const value = captured.get(JSON.stringify(v.path));
      if (value === void 0)
        throw new WorkflowStateMissingError("Missing workflow state source field");
      return value;
    }
    if (Array.isArray(v))
      return v.map((x) => this.resolveSourceRefs(x));
    if (v?.[OPAQUE] === true)
      return v;
    if (isPlainObject(v)) {
      const out = Object.getPrototypeOf(v) === null ? /* @__PURE__ */ Object.create(null) : {};
      for (const key of Object.keys(v))
        out[key] = this.resolveSourceRefs(v[key]);
      return out;
    }
    return v;
  }
  /** Inspection tools display values that recovery would refuse to rebuild. */
  allowPlaceholders = false;
  /** Placeholders handed out for records this context could not rebuild (inspection only). */
  placeholders = /* @__PURE__ */ new Set();
  /** The display placeholder for a record that could not be rebuilt yet. */
  placeholderFor(record) {
    if (record.kind === "source" || record.kind === "full")
      return record.value;
    const text = `<state ${String(record.version)}>`;
    this.placeholders.add(text);
    return text;
  }
  holdsPlaceholder(value, depth = 0) {
    if (typeof value === "string")
      return this.placeholders.has(value);
    if (depth > 256 || value === null || typeof value !== "object")
      return false;
    for (const child of childrenOf(value))
      if (this.holdsPlaceholder(child, depth + 1))
        return true;
    return false;
  }
  assertKnownTypes(value, depth = 0) {
    if (this.allowPlaceholders)
      return;
    if (depth > 256 || value === null || typeof value !== "object")
      return;
    if (value[OPAQUE] === true)
      throw new Error("Workflow state holds a value that cannot be recovered without running workflow code");
    const tag = Object.prototype.toString.call(value);
    if (tag === "[object Map]")
      Map.prototype.forEach.call(value, (entry, key) => {
        this.assertKnownTypes(key, depth + 1);
        this.assertKnownTypes(entry, depth + 1);
      });
    else if (tag === "[object Set]")
      Set.prototype.forEach.call(value, (entry) => this.assertKnownTypes(entry, depth + 1));
    else
      for (const key of Object.keys(value))
        this.assertKnownTypes(value[key], depth + 1);
  }
  /**
   * Cold recovery: reads the state records of one decoded payload (JSON text after
   * the format prefix) without running workflow code. Other custom types become
   * placeholders, which fail loudly if they end up inside tracked state.
   */
  ingest(payload, common = {}, source) {
    const text = new TextDecoder().decode(payload);
    if (source === void 0 && !text.includes(STATE_REF_REDUCER))
      return;
    const opaque = () => ({ [OPAQUE]: true });
    const pick = (key) => typeof key !== "string" ? void 0 : key === STATE_REF_REDUCER ? this.revive : key === STATE_SOURCE_REDUCER ? this.reviveSourceRef : Object.hasOwn(common, key) ? common[key] : Object.hasOwn(VALUE_REVIVERS, key) ? VALUE_REVIVERS[key] : DEVALUE_BUILTIN_TAGS.has(key) ? void 0 : opaque;
    const revivers = new Proxy({}, {
      get: (_t, key) => pick(key),
      has: (_t, key) => pick(key) !== void 0,
      getOwnPropertyDescriptor: (_t, key) => {
        const value2 = pick(key);
        return value2 === void 0 ? void 0 : { value: value2, enumerable: true, configurable: true };
      }
    });
    const value = parse(text, revivers);
    if (source !== void 0)
      this.addSource(source, value);
  }
  /**
   * Whether reading this decoded payload needs records this context lacks.
   * Reads it like `ingest`, into a scratch copy, so nothing is remembered.
   */
  needsRecovery(payload) {
    const text = new TextDecoder().decode(payload);
    if (!text.includes(STATE_REF_REDUCER))
      return false;
    const scratch = new _StateContext();
    for (const [id, version] of this.versions)
      scratch.versions.set(id, version);
    for (const [id, strings] of this.sources)
      scratch.sources.set(id, strings);
    try {
      scratch.ingest(payload);
      return false;
    } catch {
      return true;
    }
  }
};
function stateRefsEnabled() {
  return process.env.WORKFLOW_VM !== "quickjs";
}
var bindings = globalSingleton("@workflow/core//state-ref-contexts", 1, () => ({
  globals: /* @__PURE__ */ new WeakMap(),
  data: /* @__PURE__ */ new WeakMap()
}));
function bindStateContext(global, context) {
  bindings.globals.set(global, context);
}
function stateContextForGlobal(global) {
  return bindings.globals.get(global);
}
function registerStateSource(global, source, value) {
  if (source !== void 0)
    bindings.globals.get(global)?.addSource(source, value);
}
function bindStateContextData(data, context) {
  if (data !== null && typeof data === "object" && context)
    bindings.data.set(data, context);
}
function stateContextForData(data) {
  return data !== null && typeof data === "object" ? bindings.data.get(data) : void 0;
}
function stateHydrateAttributes(context) {
  if (context === void 0)
    return {};
  const { recoveryFetches, recoveryBytes, recoveryMs } = context.stats;
  return {
    "workflow.state_refs.recovery_fetches": recoveryFetches,
    "workflow.state_refs.recovery_bytes": recoveryBytes,
    "workflow.state_refs.recovery_ms": recoveryMs
  };
}
function stateWriteCounts(context) {
  if (context === void 0)
    return void 0;
  const { refs, patches, full, sourceRefs } = context.stats;
  return { refs, patches, full, sourceRefs };
}
function stateDehydrateAttributes(context, before) {
  const after = stateWriteCounts(context);
  if (after === void 0 || before === void 0)
    return {};
  return {
    "workflow.state_refs.refs": after.refs - before.refs,
    "workflow.state_refs.patches": after.patches - before.patches,
    "workflow.state_refs.full": after.full - before.full,
    "workflow.state_refs.source_refs": after.sourceRefs - before.sourceRefs
  };
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/serialization/codec-devalue.js
var encoder = new TextEncoder();
var decoder = new TextDecoder();
var MAX_SPARSE_ARRAY_LENGTH = 1e5;
var parseOptions = {
  operations: {
    createSparseArray(length) {
      if (length > MAX_SPARSE_ARRAY_LENGTH) {
        throw new RangeError(`Sparse array length ${length} exceeds the maximum of ${MAX_SPARSE_ARRAY_LENGTH}`);
      }
      return default_parse_operations.createSparseArray(length);
    }
  }
};
function getReducersForMode(mode, global = globalThis, extraReducers) {
  let base;
  switch (mode) {
    case "workflow":
      base = {
        ...getClassReducers(),
        ...getStepFunctionReducer(),
        ...getCommonReducers(global)
      };
      break;
    case "step":
      base = {
        ...getClassReducers(),
        ...getCommonReducers(global)
      };
      break;
    case "client":
      base = {
        ...getClassReducers(),
        ...getCommonReducers(global)
      };
      break;
  }
  if (extraReducers) {
    return { ...base, ...extraReducers };
  }
  return base;
}
function getReviversForMode(mode, global = globalThis, extraRevivers) {
  let base;
  switch (mode) {
    case "workflow":
      base = {
        ...getClassRevivers(global),
        ...getStepFunctionReviver(global),
        ...getCommonRevivers(global)
      };
      break;
    case "step":
      base = {
        ...getClassRevivers(global),
        ...getCommonRevivers(global)
      };
      break;
    case "client":
      base = {
        ...getClassRevivers(global),
        ...getCommonRevivers(global),
        StepFunction: () => {
          throw new Error("Step functions cannot be deserialized in client context.");
        }
      };
      break;
  }
  if (extraRevivers) {
    return { ...base, ...extraRevivers };
  }
  return base;
}
function stateContextFor(options) {
  return options?.stateContext ?? stateContextForGlobal(options?.global ?? globalThis) ?? StateContext.standalone();
}
var devalueCodec = {
  formatPrefix: SerializationFormat.DEVALUE_V1,
  serialize(value, mode, options) {
    const reducers = getReducersForMode(mode, options?.global, options?.extraReducers);
    const state = stateContextFor(options);
    state.beginWrite();
    reducers[STATE_REF_REDUCER] = options?.stateInput ? state.reduceInput : state.reduce;
    reducers[STATE_SOURCE_REDUCER] = state.reduceSourceRef;
    const str = withGuestCodeStats(options?.guestCodeStats, () => stringify(value, reducers, { operations: hardenedStringifyOperations }));
    return encoder.encode(str);
  },
  deserialize(data, mode, options) {
    const revivers = getReviversForMode(mode, options?.global, options?.extraRevivers);
    if (!options?.extraRevivers?.[STATE_REF_REDUCER]) {
      const state = stateContextFor(options);
      revivers[STATE_REF_REDUCER] = options?.stateInput ? state.reviveInput : state.revive;
      revivers[STATE_SOURCE_REDUCER] = state.reviveSourceRef;
    }
    const str = decoder.decode(data);
    return parse(str, revivers, parseOptions);
  },
  deserializeLegacy(data, mode, options) {
    const revivers = getReviversForMode(mode, options?.global, options?.extraRevivers);
    return unflatten(data, revivers, parseOptions);
  }
};

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/serialization/compression.js
var COMPRESSION_MIN_BYTES = 1024;
var COMPRESSION_MIN_SAVINGS_RATIO = 0.05;
var COMPRESSION_ASYNC_MIN_BYTES = 256 * 1024;
var ZSTD_LEVEL = 3;
function isCompressionDisabledByEnv() {
  try {
    return typeof process !== "undefined" && process.env?.WORKFLOW_DISABLE_COMPRESSION === "1";
  } catch {
    return false;
  }
}
function codecOverrideFromEnv() {
  try {
    const v = process.env?.WORKFLOW_COMPRESSION_CODEC;
    return v === "gzip" || v === "zstd" ? v : void 0;
  } catch {
    return void 0;
  }
}
function getNodeZlib() {
  try {
    return globalThis.process?.getBuiltinModule?.("node:zlib");
  } catch {
    return void 0;
  }
}
function isZstdAvailable() {
  const z = getNodeZlib();
  return typeof z?.zstdCompressSync === "function" && typeof z?.zstdDecompressSync === "function";
}
function isGzipAvailable() {
  return typeof CompressionStream === "function" && typeof DecompressionStream === "function";
}
async function pipeThroughTransform(data, transform, maxOutputBytes) {
  const writer = transform.writable.getWriter();
  const writePromise = writer.write(data).then(() => writer.close());
  writePromise.catch(() => {
  });
  const chunks = [];
  let total = 0;
  const reader = transform.readable.getReader();
  for (; ; ) {
    const { done, value } = await reader.read();
    if (done)
      break;
    chunks.push(value);
    total += value.length;
    if (maxOutputBytes !== void 0 && total > maxOutputBytes) {
      await reader.cancel().catch(() => {
      });
      throw new DecompressedSizeLimitError(maxOutputBytes);
    }
  }
  await writePromise;
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out;
}
async function gzipBytes(data) {
  return pipeThroughTransform(data, new CompressionStream("gzip"));
}
async function gunzipBytes(data, maxOutputBytes) {
  return pipeThroughTransform(data, new DecompressionStream("gzip"), maxOutputBytes);
}
var DecompressedSizeLimitError = class extends Error {
  maxOutputBytes;
  constructor(maxOutputBytes) {
    super(`Decompressed payload exceeds ${maxOutputBytes} bytes`);
    this.maxOutputBytes = maxOutputBytes;
    this.name = "DecompressedSizeLimitError";
  }
};
function zstdOpts(z) {
  const level = z?.constants?.ZSTD_c_compressionLevel;
  return level !== void 0 ? { params: { [level]: ZSTD_LEVEL } } : void 0;
}
function zstdBytes(data) {
  const z = getNodeZlib();
  return new Uint8Array(z.zstdCompressSync(data, zstdOpts(z)));
}
function zstdBytesAsync(data) {
  const z = getNodeZlib();
  if (typeof z?.zstdCompress !== "function") {
    return Promise.resolve(zstdBytes(data));
  }
  return new Promise((resolve, reject) => {
    z.zstdCompress(data, zstdOpts(z), (err, result) => {
      if (err)
        reject(err);
      else
        resolve(new Uint8Array(result));
    });
  });
}
function unzstdBytes(data, maxOutputBytes) {
  const z = getNodeZlib();
  if (!z?.zstdDecompressSync) {
    throw new Error("Compressed (zstd) workflow data encountered but node:zlib zstd support is not available in this runtime (requires Node.js 22.15+). In the browser, register a zstd decoder via registerZstdDecoder (serialization-format.ts).");
  }
  if (maxOutputBytes === void 0) {
    return new Uint8Array(z.zstdDecompressSync(data));
  }
  try {
    return new Uint8Array(z.zstdDecompressSync(data, { maxOutputLength: maxOutputBytes }));
  } catch (err) {
    if (err?.code === "ERR_BUFFER_TOO_LARGE") {
      throw new DecompressedSizeLimitError(maxOutputBytes);
    }
    throw err;
  }
}
function recordStats(stats, codec, uncompressedBytes, storedBytes) {
  if (!stats)
    return;
  stats.recorded = true;
  stats.compressed = codec !== "none";
  stats.codec = codec;
  stats.uncompressedBytes = uncompressedBytes;
  stats.storedBytes = storedBytes;
}
function selectWriteCodec(mode) {
  const override = codecOverrideFromEnv();
  if (mode === "gzip" || override === "gzip") {
    return isGzipAvailable() ? "gzip" : "none";
  }
  if (isZstdAvailable())
    return "zstd";
  if (isGzipAvailable())
    return "gzip";
  return "none";
}
async function compress(data, mode, stats, opts) {
  if (!(data instanceof Uint8Array))
    return data;
  if (!mode || data.length < COMPRESSION_MIN_BYTES || isCompressionDisabledByEnv()) {
    recordStats(stats, "none", data.length, data.length);
    return data;
  }
  const codec = selectWriteCodec(mode);
  if (codec === "none") {
    recordStats(stats, "none", data.length, data.length);
    return data;
  }
  const compressed = codec === "zstd" ? opts?.preferAsync && data.length >= COMPRESSION_ASYNC_MIN_BYTES ? await zstdBytesAsync(data) : zstdBytes(data) : await gzipBytes(data);
  const format = codec === "zstd" ? SerializationFormat.ZSTD : SerializationFormat.GZIP;
  const wrappedLength = 4 + compressed.length;
  if (wrappedLength >= data.length * (1 - COMPRESSION_MIN_SAVINGS_RATIO)) {
    recordStats(stats, "none", data.length, data.length);
    return data;
  }
  recordStats(stats, codec, data.length, wrappedLength);
  return encodeWithFormatPrefix(format, compressed);
}
async function decompress(data, stats, opts) {
  if (!(data instanceof Uint8Array))
    return data;
  const prefix = peekFormatPrefix(data);
  if (prefix === SerializationFormat.ZSTD) {
    const { payload } = decodeFormatPrefix(data);
    const inflated = unzstdBytes(payload, opts?.maxOutputBytes);
    recordStats(stats, "zstd", inflated.length, data.length);
    return inflated;
  }
  if (prefix === SerializationFormat.GZIP) {
    if (!isGzipAvailable()) {
      throw new Error("Compressed (gzip) workflow data encountered but DecompressionStream is not available in this runtime. Node.js 18+, browsers, and edge runtimes all support it.");
    }
    const { payload } = decodeFormatPrefix(data);
    const inflated = await gunzipBytes(payload, opts?.maxOutputBytes);
    recordStats(stats, "gzip", inflated.length, data.length);
    return inflated;
  }
  recordStats(stats, "none", data.length, data.length);
  return data;
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/serialization/encryption.js
var SEAL_TARGET_BRAND = /* @__PURE__ */ Symbol.for("workflow.serialization.sealTarget");
var RUN_KEYS_BRAND = /* @__PURE__ */ Symbol.for("workflow.serialization.runKeys");
function sealTo(recipientPublicKey, aad) {
  return { [SEAL_TARGET_BRAND]: true, recipientPublicKey, aad };
}
function runPayloadKeys(aes, keyPair, aad) {
  return { [RUN_KEYS_BRAND]: true, aes, keyPair, aad };
}
async function deriveRunPayloadKeys(runKeyMaterial) {
  const [aes, keyPair] = await Promise.all([
    importKey(runKeyMaterial),
    deriveRunKeyPair(runKeyMaterial)
  ]);
  return runPayloadKeys(aes, keyPair);
}
function isSealTarget(value) {
  return typeof value === "object" && value !== null && value[SEAL_TARGET_BRAND] === true;
}
function isRunPayloadKeys(value) {
  return typeof value === "object" && value !== null && value[RUN_KEYS_BRAND] === true;
}
function aesKeyOf(key) {
  if (!key)
    return void 0;
  if (isRunPayloadKeys(key))
    return key.aes;
  if (isSealTarget(key))
    return void 0;
  return key;
}
async function resolveEncryptionKey(key) {
  return typeof key === "function" ? key() : key;
}
async function encrypt2(data, key) {
  if (!key || !(data instanceof Uint8Array))
    return data;
  if (isSealTarget(key)) {
    const sealed = await seal(key.recipientPublicKey, data, key.aad);
    return encodeWithFormatPrefix(SerializationFormat.SEALED, sealed);
  }
  const aesKey = isRunPayloadKeys(key) ? key.aes : key;
  const encrypted = await encrypt(aesKey, data);
  return encodeWithFormatPrefix(SerializationFormat.ENCRYPTED, encrypted);
}
async function openSealedEnvelope(data, key) {
  if (!isRunPayloadKeys(key)) {
    throw new RuntimeDecryptionError("Sealed data encountered but no run keypair is available. Opening a sealed payload requires the run's own encryption key material; a symmetric key or a seal-only target cannot decrypt it.", {
      context: {
        operation: "decrypt",
        byteLength: data.byteLength,
        formatPrefix: "encp"
      }
    });
  }
  const { payload } = decodeFormatPrefix(data);
  try {
    return await open(key.keyPair, payload, key.aad);
  } catch (error) {
    if (RuntimeDecryptionError.is(error) && error.context) {
      error.context.formatPrefix = SerializationFormat.SEALED;
    }
    throw error;
  }
}
async function decrypt2(data, key) {
  if (!(data instanceof Uint8Array))
    return data;
  const format = peekFormatPrefix(data);
  if (format === SerializationFormat.SEALED) {
    return openSealedEnvelope(data, key);
  }
  if (format !== SerializationFormat.ENCRYPTED)
    return data;
  const aesKey = aesKeyOf(key);
  if (!aesKey) {
    throw new RuntimeDecryptionError("Encrypted data encountered but no encryption key is available. Encryption is not configured or no key was provided for this run.", {
      context: {
        operation: "decrypt",
        byteLength: data.byteLength,
        formatPrefix: "encr"
      }
    });
  }
  const { payload } = decodeFormatPrefix(data);
  try {
    return await decrypt(aesKey, payload);
  } catch (error) {
    if (RuntimeDecryptionError.is(error) && error.context) {
      error.context.formatPrefix = format;
    }
    throw error;
  }
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/serialization/errors.js
function rethrowIfRuntimeError(error) {
  if (RuntimeDecryptionError.is(error)) {
    throw error;
  }
}
function formatSerializationError(context, error) {
  const verb = context.includes("return value") ? "returning" : "passing";
  let message = `Failed to serialize ${context}`;
  if (error instanceof DevalueError && error.path) {
    message += ` at path "${error.path}"`;
  }
  const hint2 = `Ensure you're ${verb} workflow serializable types. Check the serialization docs to see what's serializable: https://workflow-sdk.dev/docs/foundations/serialization`;
  if (error instanceof DevalueError && error.value !== void 0) {
    runtimeLogger.error("Serialization failed", {
      context,
      problematicValue: error.value
    });
  }
  return { message, hint: hint2 };
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/serialization/client.js
async function serialize(value, encryptionKey, options) {
  try {
    const payload = devalueCodec.serialize(value, "client", options);
    const prefixed = encodeWithFormatPrefix(SerializationFormat.DEVALUE_V1, payload);
    const compressed = await compress(prefixed, options?.compression ?? false, options?.compressionStats, { preferAsync: true });
    return encrypt2(compressed, encryptionKey);
  } catch (error) {
    rethrowIfRuntimeError(error);
    const { message, hint: hint2 } = formatSerializationError("client value", error);
    throw new SerializationError(message, { hint: hint2, cause: error });
  }
}
async function deserialize(data, encryptionKey, options) {
  const decrypted = await decompress(await decrypt2(data, encryptionKey), options?.compressionStats);
  if (!(decrypted instanceof Uint8Array)) {
    if (devalueCodec.deserializeLegacy) {
      return devalueCodec.deserializeLegacy(decrypted, "client", options);
    }
    throw new Error("Cannot deserialize non-binary data without legacy support");
  }
  const { format, payload } = decodeFormatPrefix(decrypted);
  if (format === SerializationFormat.DEVALUE_V1) {
    return devalueCodec.deserialize(payload, "client", options);
  }
  throw new Error(`Unsupported serialization format: ${format}`);
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/serialization/state-recovery.js
var MAX_PAGES = 1e3;
var MAX_BYTES = 256 * 1024 * 1024;
var WorkflowStateRecoveryError = class extends Error {
  name = "WorkflowStateRecoveryError";
  static is(value) {
    return value instanceof Error && value.name === "WorkflowStateRecoveryError";
  }
};
function fatal(message) {
  return new FatalError(`Cannot rebuild the frozen state in this step's input: ${message}`);
}
async function read(what, fetch) {
  try {
    return await fetch();
  } catch (cause) {
    throw Object.assign(new WorkflowStateRecoveryError(`Could not read the run's ${what} to rebuild frozen state: ${cause instanceof Error ? cause.message : String(cause)}`), { cause });
  }
}
async function recoverStateContext(runId, key, data) {
  if (!(data instanceof Uint8Array) || peekFormatPrefix(data) !== "devl")
    return void 0;
  const startedAt = Date.now();
  const world = await getWorldLazy();
  const context = new StateContext();
  context.writesSourceRefs = false;
  const { prepareReplayPayload: prepareReplayPayload2 } = await import("./serialization-S2YLGRF2.mjs");
  const ingest = async (value, source) => {
    if (value === void 0)
      return;
    const prepared = (await prepareReplayPayload2(value, key)).data;
    if (!(prepared instanceof Uint8Array) || peekFormatPrefix(prepared) !== "devl")
      return;
    const payload = decodeFormatPrefix(prepared).payload;
    if (source === void 0 && !new TextDecoder().decode(payload).includes(STATE_REF_REDUCER))
      return;
    context.stats.recoveryBytes += prepared.byteLength;
    if (context.stats.recoveryBytes > MAX_BYTES)
      throw fatal("the run log is larger than the 256 MiB recovery limit");
    context.ingest(payload, getCommonRevivers(globalThis), source);
  };
  const run2 = await read("input", () => world.runs.get(runId, { resolveData: "all" }));
  await ingest(run2.input, stateSourceId("run-input"));
  let cursor;
  const seen = /* @__PURE__ */ new Set();
  for (let page = 0; page < MAX_PAGES; page++) {
    const events = await read("events", () => world.events.list({
      runId,
      resolveData: "skip-step-inputs",
      pagination: { cursor, sortOrder: "asc", limit: 1e3 }
    }));
    context.stats.recoveryFetches++;
    for (const event of events.data) {
      if (event.eventType === "hook_received")
        await ingest(event.eventData?.payload, stateSourceId(event));
      else if (event.eventType === "step_completed")
        await ingest(event.eventData?.result);
    }
    if (!events.hasMore) {
      context.stats.recoveryMs = Date.now() - startedAt;
      runtimeLogger.debug("Rebuilt frozen state from the run log", {
        workflowRunId: runId,
        pages: context.stats.recoveryFetches,
        bytes: context.stats.recoveryBytes,
        durationMs: context.stats.recoveryMs
      });
      return context;
    }
    if (!events.cursor || seen.has(events.cursor))
      throw new WorkflowStateRecoveryError("The run log cursor did not advance while rebuilding frozen state");
    seen.add(events.cursor);
    cursor = events.cursor;
  }
  throw fatal("the run log has more than 1000 pages");
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/serialization/step.js
async function serialize2(value, encryptionKey, options) {
  try {
    const payload = devalueCodec.serialize(value, "step", options);
    const prefixed = encodeWithFormatPrefix(SerializationFormat.DEVALUE_V1, payload);
    const compressed = await compress(prefixed, options?.compression ?? false, options?.compressionStats);
    return encrypt2(compressed, encryptionKey);
  } catch (error) {
    rethrowIfRuntimeError(error);
    const { message, hint: hint2 } = formatSerializationError("step value", error);
    throw new SerializationError(message, { hint: hint2, cause: error });
  }
}
async function deserialize2(data, encryptionKey, options) {
  const decrypted = await decompress(await decrypt2(data, encryptionKey), options?.compressionStats);
  if (options?.recoverStateContext && !options.stateContext && decrypted instanceof Uint8Array && peekFormatPrefix(decrypted) === SerializationFormat.DEVALUE_V1 && new StateContext().needsRecovery(decodeFormatPrefix(decrypted).payload)) {
    options.stateContext = await options.recoverStateContext(decrypted);
  }
  if (!(decrypted instanceof Uint8Array)) {
    if (devalueCodec.deserializeLegacy) {
      return devalueCodec.deserializeLegacy(decrypted, "step", options);
    }
    throw new Error("Cannot deserialize non-binary data without legacy support");
  }
  const { format, payload } = decodeFormatPrefix(decrypted);
  if (format === SerializationFormat.DEVALUE_V1) {
    try {
      return devalueCodec.deserialize(payload, "step", options);
    } catch (error) {
      if (error instanceof WorkflowStateMissingError)
        throw Object.assign(new FatalError(`Cannot read the frozen state in this step's input: ${error.message}`), { cause: error });
      throw error;
    }
  }
  throw new Error(`Unsupported serialization format: ${format}`);
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/state-resolver.js
function createStateResolver(revivers = {}) {
  const context = new StateContext();
  context.allowPlaceholders = true;
  let unresolved = 0;
  return {
    get unresolved() {
      return unresolved;
    },
    add(data, source) {
      if (!(data instanceof Uint8Array) || peekFormatPrefix(data) !== "devl")
        return;
      try {
        context.ingest(decodeFormatPrefix(data).payload, revivers, source);
      } catch {
      }
    },
    revivers: {
      [STATE_REF_REDUCER]: (record) => {
        try {
          return context.revive(record);
        } catch {
          unresolved++;
          return context.placeholderFor(record);
        }
      },
      [STATE_SOURCE_REDUCER]: context.reviveSourceRef
    }
  };
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/serialization/workflow.js
function deserialize3(data, options) {
  if (!(data instanceof Uint8Array)) {
    if (devalueCodec.deserializeLegacy) {
      return devalueCodec.deserializeLegacy(data, "workflow", options);
    }
    throw new Error("Cannot deserialize non-binary data without legacy support");
  }
  const { format, payload } = decodeFormatPrefix(data);
  if (format === SerializationFormat.DEVALUE_V1) {
    return devalueCodec.deserialize(payload, "workflow", options);
  }
  throw new Error(`Unsupported serialization format: ${format}`);
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/step/context-storage.js
import { AsyncLocalStorage } from "node:async_hooks";
var CONTEXT_STORAGE_SYMBOL = /* @__PURE__ */ Symbol.for("WORKFLOW_STEP_CONTEXT_STORAGE");
var contextStorage = (() => {
  const store = globalThis;
  store[CONTEXT_STORAGE_SYMBOL] ??= new AsyncLocalStorage();
  return store[CONTEXT_STORAGE_SYMBOL];
})();

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/util.js
function buildWorkflowSuspensionMessage(stepCount, hookCount, waitCount) {
  if (stepCount === 0 && hookCount === 0 && waitCount === 0) {
    return null;
  }
  const parts = [];
  if (stepCount > 0) {
    parts.push(`${stepCount} ${pluralize("step", "steps", stepCount)}`);
  }
  if (hookCount > 0) {
    parts.push(`${hookCount} ${pluralize("hook", "hooks", hookCount)}`);
  }
  if (waitCount > 0) {
    parts.push(`${waitCount} ${pluralize("timer", "timers", waitCount)}`);
  }
  const resumeMsgParts = [];
  if (stepCount > 0) {
    resumeMsgParts.push("steps are completed");
  }
  if (hookCount > 0) {
    resumeMsgParts.push("hooks are received");
  }
  if (waitCount > 0) {
    resumeMsgParts.push("timers have elapsed");
  }
  const resumeMsg = resumeMsgParts.join(" and ");
  return `${parts.join(" and ")} to be enqueued
  Workflow will suspend and resume when ${resumeMsg}`;
}
function getWorkflowRunStreamId(runId, namespace) {
  const streamId = `${runId.replace("wrun_", "strm_")}_user`;
  if (!namespace) {
    return streamId;
  }
  const encodedNamespace = Buffer.from(namespace, "utf-8").toString("base64url");
  return `${streamId}_${encodedNamespace}`;
}
function getAbortStreamId(id) {
  return `strm_${id}_system_abort`;
}
var ABORT_TOKEN_PREFIX = "abrt_";
function getAbortStreamIdFromToken(hookToken) {
  if (!hookToken.startsWith(ABORT_TOKEN_PREFIX)) {
    throw new Error(`Invalid abort hook token format: expected "abrt_" prefix, got "${hookToken}"`);
  }
  return getAbortStreamId(hookToken.slice(ABORT_TOKEN_PREFIX.length));
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/events-consumer.js
var DEFERRED_CHECK_DELAY_MS = 100;
var MIN_DEFERRED_CHECK_DELAY_MS = 10;
var getDeferredCheckDelayMs = () => envNumber("WORKFLOW_DEFERRED_CHECK_DELAY_MS", DEFERRED_CHECK_DELAY_MS, {
  integer: true,
  min: MIN_DEFERRED_CHECK_DELAY_MS
});
var PARKABLE_EVENT_TYPES = /* @__PURE__ */ new Set([
  "hook_received",
  "hook_conflict",
  "wait_completed",
  "attr_set",
  "run_cancelled"
]);
var ONE_SHOT_EVENT_TYPES = /* @__PURE__ */ new Set([
  "wait_completed"
]);
function resolutionKey(eventType, correlationId) {
  return `${eventType}:${correlationId}`;
}
var TERMINAL_EVENT_TYPES = /* @__PURE__ */ new Set([
  "run_completed",
  "run_failed",
  "run_cancelled"
]);
var EventConsumerResult;
(function(EventConsumerResult2) {
  EventConsumerResult2[EventConsumerResult2["Consumed"] = 0] = "Consumed";
  EventConsumerResult2[EventConsumerResult2["NotConsumed"] = 1] = "NotConsumed";
  EventConsumerResult2[EventConsumerResult2["Finished"] = 2] = "Finished";
})(EventConsumerResult || (EventConsumerResult = {}));
var EventsConsumer = class {
  eventIndex;
  events;
  callbacks = [];
  /**
   * {@link callbacks}' registrations, index for index, with the correlation
   * id each one was keyed to (see {@link EventsConsumer.subscribe}).
   */
  registrations = [];
  /** Unkeyed registrations, in registration order. */
  unkeyed = [];
  /** Keyed registrations by correlation id, each in registration order. */
  keyed = /* @__PURE__ */ new Map();
  nextRegistrationSeq = 0;
  /**
   * Events the ordered walk stepped over because nobody claimed them and their
   * type carries no ordering claim. Each keeps the index it held in the log:
   * consumers read {@link eventIndex} at consumption time to order their
   * delivery against the rest of the log, and a late delivery must still make
   * the claim its position gave it.
   *
   * Held in log order, drained in log order, and drained before every offer so
   * a consumer registered after the walk passed the event still receives it.
   */
  parked = [];
  /**
   * Correlation ids of the {@link ONE_SHOT_EVENT_TYPES} events consumed so
   * far, so a second resolution for one of them is recognized as unclaimable
   * rather than parked for a consumer that cannot exist.
   */
  resolved = /* @__PURE__ */ new Set();
  /**
   * `<class>:<correlationId>` for every event class the walk has already
   * consumed, mapped to the event type that recorded it. The type is kept so a
   * repeat that decided the same class *differently* (a `step_failed` behind a
   * `step_completed`) can be reported as more than a re-commit. See
   * {@link EventsConsumer.firstEventTypeOfClass}.
   */
  seenEventClasses = /* @__PURE__ */ new Map();
  /** Correlation ids whose terminal event was consumed, with its type. */
  closedEntities = /* @__PURE__ */ new Map();
  onConsumedEvent;
  onUnconsumedEvent;
  onDuplicateEvent;
  getPromiseQueue;
  isDeliveryIdle;
  eagerParkCorrelationId;
  /**
   * Whether the body has opened the start Hook: until then nothing can claim
   * its parked deliveries, so the drain does not offer them (see
   * {@link startHookOpened}).
   */
  startHookOpen = false;
  pendingUnconsumedCheck = null;
  pendingUnconsumedTimeout = null;
  unconsumedCheckVersion = 0;
  /**
   * The event a callback most recently claimed, for {@link describe}. Tracked
   * separately from {@link eventIndex} because the walk also steps over events
   * (parked, sealed no-ops, duplicates) without anyone consuming them, so
   * `events[eventIndex - 1]` does not say what replay last acted on.
   */
  lastConsumed;
  constructor(events, options) {
    this.events = [...events];
    this.eventIndex = 0;
    this.onConsumedEvent = options.onConsumedEvent;
    this.onUnconsumedEvent = options.onUnconsumedEvent;
    this.onDuplicateEvent = options.onDuplicateEvent;
    this.getPromiseQueue = options.getPromiseQueue;
    this.isDeliveryIdle = options.isDeliveryIdle;
    this.eagerParkCorrelationId = options.eagerParkCorrelationId;
  }
  /**
   * The body opened the start Hook (its `createHook({ token })` bound to it).
   * Its parked deliveries are offered from the next drain on; before this,
   * offering each of them to every callback on every pass would cost the
   * whole replay for a run that never opens the Hook.
   */
  startHookOpened() {
    this.startHookOpen = true;
  }
  /**
   * Whether `event` is a delivery for the run's start Hook that may wait,
   * parked, for a `createHook` the body has not reached, or never reaches.
   * See {@link EventsConsumerOptions.eagerParkCorrelationId}.
   */
  isStartHookEvent(event) {
    if (this.eagerParkCorrelationId === void 0 || event.correlationId !== this.eagerParkCorrelationId) {
      return false;
    }
    if (event.eventType === "hook_received")
      return true;
    return event.eventType === "hook_disposed" && event.eventData?.forceClaimedBy !== void 0;
  }
  /** The oldest parked event that is not an unclaimed start Hook delivery. */
  oldestStrandable() {
    if (this.eagerParkCorrelationId === void 0) {
      return this.parked[0]?.event;
    }
    return this.parked.find((entry) => !this.isStartHookEvent(entry.event))?.event;
  }
  /**
   * The oldest event the walk stepped over that no consumer has claimed yet,
   * if any. Parking is a bet that a consumer will be registered later, so at
   * any point where no consumer ever will be again (the replay finishing is
   * the definitive one), this answers which event the bet lost on.
   */
  get strandedEvent() {
    return this.oldestStrandable();
  }
  /**
   * What the walk is still holding, or `undefined` when it holds nothing.
   *
   * Read at every point a replay stops, including the suspensions that are not
   * settling points, so the held state reaches telemetry. A replay cannot tell
   * a delivery awaiting a later consumer from one no consumer will ever
   * register, so it reports rather than decides: the same `eventId` reported on
   * suspension after suspension of one run is the shape that says the bet
   * parking made is not going to pay off, and that shape is only visible across
   * replays.
   */
  get parkedSummary() {
    if (this.eagerParkCorrelationId === void 0) {
      const oldest2 = this.parked[0]?.event;
      if (!oldest2) {
        return void 0;
      }
      return {
        count: this.parked.length,
        eventId: oldest2.eventId,
        eventType: oldest2.eventType
      };
    }
    let unclaimedStartHook = 0;
    let oldest;
    for (const { event } of this.parked) {
      if (this.isStartHookEvent(event)) {
        unclaimedStartHook++;
      } else {
        oldest ??= event;
      }
    }
    if (!oldest && unclaimedStartHook === 0) {
      return void 0;
    }
    return {
      count: this.parked.length - unclaimedStartHook,
      ...oldest ? { eventId: oldest.eventId, eventType: oldest.eventType } : {},
      ...unclaimedStartHook > 0 ? { unclaimedStartHook } : {}
    };
  }
  /**
   * Where the walk stands, for a divergence message. Everything here is
   * already known to the consumer; the point of the method is that the
   * orchestrator can print it without reaching into private state.
   *
   * `index` is the ordered walk's position (the offset of the event it is
   * stuck on, when it is stuck), `length` the log as this consumer holds it,
   * `parked` how many events the walk stepped over and still holds, and
   * `lastConsumedEventId` the id of the event a callback most recently
   * claimed, `undefined` before the first claim.
   */
  describe() {
    return {
      index: this.eventIndex,
      length: this.events.length,
      parked: this.parked.length,
      lastConsumedEventId: this.lastConsumed?.eventId
    };
  }
  append(events) {
    for (const event of events)
      this.events.push(event);
    process.nextTick(this.consume);
  }
  /**
   * Registers a callback function to be called after an event has been consumed
   * by a different callback. The callback can return:
   *  - `EventConsumerResult.Consumed` the event is considered consumed and will not be passed to any other callback, but the callback will remain in the callbacks list
   *  - `EventConsumerResult.NotConsumed` the event is passed to the next callback
   *  - `EventConsumerResult.Finished` the event is considered consumed and the callback is removed from the callbacks list
   *
   * @param fn - The callback function to register.
   * @param options - See {@link SubscribeOptions}.
   */
  subscribe(fn, options = {}) {
    this.register(fn, options.correlationId);
  }
  /**
   * {@link subscribe} keyed to `correlationId` (see
   * `SubscribeOptions.correlationId`).
   */
  subscribeFor(correlationId, fn) {
    this.register(fn, correlationId);
  }
  register(fn, correlationId) {
    const registration = {
      fn,
      correlationId,
      seq: this.nextRegistrationSeq++
    };
    this.callbacks.push(fn);
    this.registrations.push(registration);
    if (registration.correlationId === void 0) {
      this.unkeyed.push(registration);
    } else {
      const list = this.keyed.get(registration.correlationId);
      if (list)
        list.push(registration);
      else
        this.keyed.set(registration.correlationId, [registration]);
    }
    if (this.pendingUnconsumedCheck !== null) {
      this.unconsumedCheckVersion++;
      this.pendingUnconsumedCheck = null;
      if (this.pendingUnconsumedTimeout !== null) {
        clearTimeout(this.pendingUnconsumedTimeout);
        this.pendingUnconsumedTimeout = null;
      }
    }
    process.nextTick(this.consume);
  }
  notifyConsumedEvent(event) {
    if (!this.onConsumedEvent) {
      return;
    }
    try {
      this.onConsumedEvent(event);
    } catch (error) {
      eventsLogger.error("onConsumedEvent callback threw an error", {
        error
      });
    }
  }
  consume = () => {
    while (true) {
      this.drainParked();
      const currentEvent = this.events[this.eventIndex] ?? null;
      if (currentEvent !== null && isSealedNoopEvent(currentEvent)) {
        this.skipSealedNoop(currentEvent);
        continue;
      }
      const consumed = this.offer(currentEvent);
      if (consumed) {
        this.eventIndex++;
      }
      if (currentEvent === null) {
        if (!consumed) {
          this.handleEndOfLog();
        }
        return;
      }
      if (!consumed) {
        const firstType = this.firstEventTypeOfClass(currentEvent);
        if (firstType !== void 0) {
          this.skipDuplicateEvent(currentEvent, firstType);
          continue;
        }
        if (this.isStartHookEvent(currentEvent)) {
          this.parkStartHookEvent(currentEvent);
          continue;
        }
        this.scheduleUnconsumedCheck(currentEvent, true);
        return;
      }
    }
  };
  /**
   * Offer `currentEvent` to each registered callback in turn. Returns true
   * when a callback consumed it. Does not move {@link eventIndex}: the ordered
   * walk and the parked drain advance differently, so each does its own.
   */
  offer(currentEvent) {
    const candidates = this.candidatesFor(currentEvent);
    for (let i = 0; i < candidates.length; i++) {
      const registration = candidates[i];
      let handled = EventConsumerResult.NotConsumed;
      try {
        handled = registration.fn(currentEvent);
      } catch (error) {
        eventsLogger.error("EventConsumer callback threw an error", { error });
      }
      if (handled !== EventConsumerResult.Consumed && handled !== EventConsumerResult.Finished) {
        continue;
      }
      if (currentEvent !== null) {
        if (currentEvent.correlationId && ONE_SHOT_EVENT_TYPES.has(currentEvent.eventType)) {
          this.resolved.add(resolutionKey(currentEvent.eventType, currentEvent.correlationId));
        }
        this.recordEventClass(currentEvent);
        this.lastConsumed = currentEvent;
        this.notifyConsumedEvent(currentEvent);
      }
      if (handled === EventConsumerResult.Finished) {
        this.unregister(registration);
      }
      return true;
    }
    return false;
  }
  /** The registrations that may consume `event`, in registration order. */
  candidatesFor(event) {
    if (event === null || this.keyed.size === 0)
      return this.registrations;
    const keyed = event.correlationId === void 0 ? void 0 : this.keyed.get(event.correlationId);
    return mergeBySeq(this.unkeyed, keyed ?? []);
  }
  /** Removes a finished callback from every index. */
  unregister(registration) {
    const index = this.registrations.indexOf(registration);
    if (index !== -1) {
      this.registrations.splice(index, 1);
      this.callbacks.splice(index, 1);
    }
    const list = registration.correlationId === void 0 ? this.unkeyed : this.keyed.get(registration.correlationId);
    if (!list)
      return;
    const at = list.indexOf(registration);
    if (at !== -1)
      list.splice(at, 1);
    if (list.length === 0 && registration.correlationId !== void 0) {
      this.keyed.delete(registration.correlationId);
    }
  }
  /**
   * Offer everything parked, oldest first, until a pass claims nothing.
   *
   * Each offer runs with {@link eventIndex} moved back to the position the
   * parked event held in the log, because that is the position its consumer
   * will register a delivery barrier under. Restoring the walk pointer
   * afterwards is what keeps the two pointers from interfering.
   */
  drainParked() {
    let progressed = this.parked.length > 0;
    while (progressed) {
      progressed = false;
      this.dropParkedDuplicates();
      for (let i = 0; i < this.parked.length; i++) {
        const entry = this.parked[i];
        if (!this.startHookOpen && this.isStartHookEvent(entry.event)) {
          continue;
        }
        const walkIndex = this.eventIndex;
        this.eventIndex = entry.index;
        let consumed;
        try {
          consumed = this.offer(entry.event);
        } finally {
          this.eventIndex = walkIndex;
        }
        if (consumed) {
          this.parked.splice(i, 1);
          progressed = this.parked.length > 0;
          break;
        }
      }
    }
  }
  /**
   * Release anything parked whose class a consumption has since recorded for
   * the same entity, on the same terms as {@link skipDuplicateEvent}.
   *
   * The ordered walk decides a straggler at the event, but only for one of the
   * two orders the copies can arrive in. When neither copy has a consumer yet,
   * both park — the walk steps over the first and re-enters immediately, so
   * the second is offered in the same tick, with no class recorded because
   * nothing has been *consumed*. The drain then claims the first and the
   * second is left held by a consumer list that will never grow the callback
   * it needs, which the workflow function returning reports through
   * {@link strandedEvent} as a replay divergence.
   *
   * Run before each offer pass rather than once, because the consumption that
   * records the class happens inside the drain itself.
   *
   * Not specific to `attr_set`: `wait_completed` reaches the same state, and
   * {@link ONE_SHOT_EVENT_TYPES} only covers it in the order where the
   * consumption came first.
   */
  dropParkedDuplicates() {
    for (let i = this.parked.length - 1; i >= 0; i--) {
      const event = this.parked[i].event;
      const firstType = this.firstEventTypeOfClass(event);
      if (firstType === void 0) {
        continue;
      }
      this.parked.splice(i, 1);
      eventsLogger.debug("Releasing a parked event that repeats a class already in the log", {
        eventId: event.eventId,
        eventType: event.eventType,
        firstEventType: firstType,
        correlationId: event.correlationId
      });
      try {
        this.onDuplicateEvent?.(event, firstType);
      } catch (error) {
        eventsLogger.error("onDuplicateEvent callback threw an error", {
          error
        });
      }
    }
  }
  /**
   * Step the ordered walk over an event nobody claimed, holding on to it for a
   * later consumer. Returns false when the event's type makes its position a
   * decision record, which is the one case where nobody claiming it means the
   * replay diverged.
   */
  park(event) {
    if (!PARKABLE_EVENT_TYPES.has(event.eventType)) {
      return false;
    }
    if (event.correlationId && this.resolved.has(resolutionKey(event.eventType, event.correlationId))) {
      return false;
    }
    this.parked.push({ event, index: this.eventIndex });
    this.eventIndex++;
    eventsLogger.debug("Parked an unclaimed event for later delivery", {
      eventId: event.eventId,
      eventType: event.eventType,
      correlationId: event.correlationId,
      parked: this.parked.length
    });
    return true;
  }
  /**
   * Park a start Hook delivery at once, at its log index, without waiting out
   * the deferred check: no consumer can be on its way for it, since the only
   * one is the body's `createHook` with the start token, which may come much
   * later. Covers `hook_disposed{forceClaimedBy}` too, which {@link park}
   * refuses for every other id. See
   * {@link EventsConsumerOptions.eagerParkCorrelationId}.
   */
  parkStartHookEvent(event) {
    this.parked.push({ event, index: this.eventIndex });
    this.eventIndex++;
    eventsLogger.debug("Parked a start Hook delivery for later claim", {
      eventId: event.eventId,
      eventType: event.eventType,
      correlationId: event.correlationId,
      parked: this.parked.length
    });
  }
  /**
   * The key `event`'s class is tracked under, or `undefined` for the events
   * that belong to no class and are therefore never skipped: the types with no
   * entry at all (`hook_received`, `hook_conflict`, `run_created`), and a
   * classed type carrying no entity to track it under.
   *
   * {@link classifyEntityEvent} owns that rule, because the observability UI
   * decides the same question about the same log and the two must not drift.
   */
  eventClassKey(event) {
    const classification = classifyEntityEvent(event);
    return classification === void 0 ? void 0 : `${classification.eventClass}:${classification.entity}`;
  }
  /**
   * Remembers that `event`'s class is now decided for its entity, if the type
   * belongs to a class. First writer wins: the recorded type is the one the
   * workflow observed, and a later repeat is measured against it.
   */
  recordEventClass(event) {
    const key = this.eventClassKey(event);
    if (key !== void 0 && !this.seenEventClasses.has(key)) {
      this.seenEventClasses.set(key, event.eventType);
    }
    const classification = classifyEntityEvent(event);
    if (classification !== void 0 && classification.entity !== RUN_ENTITY_KEY && TERMINAL_EVENT_CLASSES.has(classification.eventClass) && !this.closedEntities.has(classification.entity)) {
      this.closedEntities.set(classification.entity, event.eventType);
    }
  }
  /**
   * The type that already decided `event`'s class for the same entity, or
   * `undefined` when nothing has: a second `step_created` for one step, a
   * second terminal outcome, a second `step_started` after the step's result is
   * already in the log.
   *
   * Such an event is committed but inert. Concurrent replays write into one
   * log without a currency guard, so a replay working from a prefix that
   * predates another replay's write can commit its own copy of work the log
   * already records. That copy cannot change what the workflow observed: the
   * outcome was decided by the first event of the class and every later replay
   * reads that same event at the same log position, so ignoring the straggler
   * is deterministic across replays.
   *
   * Classes are tracked separately, so passing one does not suppress another.
   * A step whose result is in the log still reaches its `step_created` and
   * `step_started` consumers if it has yet to see those classes.
   *
   * Consulted only after every registered callback has declined the event, so
   * it can never take an event a consumer wanted. A retry's `step_started` is
   * claimed by the step's live consumer and counts as an attempt exactly as
   * before, and a second `step_created` reaching a step that has not finished
   * is likewise consumed rather than skipped; only the copies nobody claims are
   * skipped.
   *
   * Unlike the divergence report, this does *not* wait out the deferred window
   * first, and it does not need to. The window buys time for a consumer that
   * has yet to register, and no such consumer can want this event: the class
   * was recorded by a consumption in this same replay, which means the entity's
   * consumer was registered and took an event of this class, and correlation
   * ids are minted from a monotonic ULID per body position, so nothing later in
   * the body registers a second consumer under this id. Waiting would cost
   * `getDeferredCheckDelayMs()` per straggler per replay for information that
   * cannot arrive: 0.75% of production runs carry at least one straggler, and
   * the p99 among those carries 155.
   *
   * The invariant to preserve if hook identity ever becomes caller-supplied
   * (an idempotency key rather than a minted id): two `createHook` calls in one
   * body could then share a correlation id, and the second consumer's
   * `hook_created` would be a repeat of a class this replay already recorded.
   * That would make skipping wrong for `hook_created`, and is the reason the
   * class map lives next to the event types rather than being inferred.
   */
  firstEventTypeOfClass(event) {
    const key = this.eventClassKey(event);
    const firstOfClass = key === void 0 ? void 0 : this.seenEventClasses.get(key);
    if (firstOfClass !== void 0)
      return firstOfClass;
    return event.correlationId ? this.closedEntities.get(event.correlationId) : void 0;
  }
  /**
   * Steps the walk over a sealed-log `noop` (specVersion >= 7): the World's
   * backend wrote it to occupy a slot whose writer allocated the position and
   * died, so the log's density arithmetic holds. It is invisible to the
   * workflow: no consumer is offered it, no event class is recorded, and the
   * deterministic clock does not advance, exactly as with
   * {@link skipDuplicateEvent}, so a log that happens to contain one produces the same
   * timestamps as a log that does not. (Its `createdAt` is the seal time,
   * which can even postdate later slots' events; letting it touch the clock
   * would leak the sealer's wall clock into replay.)
   */
  skipSealedNoop(event) {
    this.eventIndex++;
    eventsLogger.debug("Skipping sealed-log noop event", {
      eventId: event.eventId
    });
  }
  /** Steps the walk over a repeat of an already-consumed class. */
  skipDuplicateEvent(event, firstType) {
    this.eventIndex++;
    eventsLogger.debug("Skipping event that repeats a class already in the log", {
      eventId: event.eventId,
      eventType: event.eventType,
      firstEventType: firstType,
      correlationId: event.correlationId
    });
    try {
      this.onDuplicateEvent?.(event, firstType);
    } catch (error) {
      eventsLogger.error("onDuplicateEvent callback threw an error", {
        error
      });
    }
  }
  handleEndOfLog() {
    if (this.parked.length === 0) {
      return;
    }
    const strandable = this.oldestStrandable();
    if (!strandable) {
      return;
    }
    const last = this.events.at(-1);
    if (!last || !TERMINAL_EVENT_TYPES.has(last.eventType)) {
      eventsLogger.debug("Reached the end of the log still holding events", {
        eventId: this.parked[0].event.eventId,
        eventType: this.parked[0].event.eventType,
        correlationId: this.parked[0].event.correlationId,
        parked: this.parked.length
      });
      return;
    }
    this.scheduleUnconsumedCheck(strandable, false);
  }
  scheduleUnconsumedCheck(currentEvent, mayPark) {
    const checkVersion = ++this.unconsumedCheckVersion;
    this.pendingUnconsumedCheck = this.getPromiseQueue().then(
      // Yield once after the first queue drain so promise chains resumed by
      // that drain can run across the VM boundary and append any follow-up
      // async work (for example: step_completed resolves -> for-await loop
      // resumes -> the next hook payload starts hydrating).
      () => new Promise((resolve) => setTimeout(resolve, 0))
    ).then(() => this.getPromiseQueue()).then(() => {
      this.whenDeliveryIdle(checkVersion, () => {
        this.pendingUnconsumedTimeout = setTimeout(() => {
          this.pendingUnconsumedTimeout = null;
          if (this.unconsumedCheckVersion !== checkVersion) {
            return;
          }
          this.pendingUnconsumedCheck = null;
          this.resolveUnconsumedEvent(currentEvent, mayPark);
        }, getDeferredCheckDelayMs());
      });
    });
  }
  /**
   * Decide what a still-unconsumed event is, now that the promise queue has
   * drained and the delivery gate says the VM is not mid-reaction.
   *
   * `mayPark` is false only for the end-of-log recheck of an event {@link park}
   * already holds. Nothing in the first branch applies to one of those: it is
   * not the event at the cursor, so the identity guard is not meaningful, and
   * it is parked already.
   *
   * A duplicate class never arrives here. {@link consume} steps over one in the
   * pass that offered it, before this check is ever scheduled, and a class
   * recorded while the check was in flight can only have been recorded by a
   * consumption inside {@link consume}, whose next pass re-offers this event
   * and steps over it there, leaving the identity guard above to drop the
   * in-flight check. One that parks before any consumption records its class
   * is released later by {@link dropParkedDuplicates} instead.
   */
  resolveUnconsumedEvent(currentEvent, mayPark) {
    if (mayPark) {
      if (this.events[this.eventIndex] !== currentEvent) {
        return;
      }
      if (this.park(currentEvent)) {
        this.consume();
        return;
      }
    }
    this.onUnconsumedEvent(currentEvent);
  }
  /**
   * Run `fn` once no data delivery is in flight, polling the way
   * `scheduleWhenIdle` does: let the promise queue drain, re-check a timer
   * tick later, repeat.
   *
   * Without this the check is a bet that every delivery the walk is running
   * ahead of lands inside a fixed window. Consumption is synchronous while the
   * resolution it triggers is not: a step result hydrates in the host, resolves
   * from a detached continuation behind `awaitEarlierDeliveries`, and only then
   * does VM code run far enough to subscribe the next consumer. Replaying a
   * batch of N parallel step results leaves N-1 of them on that detached path
   * with the queue already drained, so the walk sits on the ordered event the
   * VM is about to draw and the window is the only thing standing between a
   * healthy run and `ReplayDivergenceError`.
   *
   * Shortening the window shows that mechanism directly: on identical event logs
   * the local race repro corrupts 34 of 42 runs at a 10ms window and 0 of 114 at
   * the 100ms default. That measures how the bet loses, not that the default
   * loses it, and no measurement of a delivery outrunning 100ms exists either
   * way. So read this as retiring the bet rather than as repairing an observed
   * failure of that number: the delay is a user-settable env override, which
   * leaves the old behavior one configuration away from losing on any backend.
   *
   * Termination is `hasParkedCommittedDelivery`'s: it counts only deliveries
   * that resolve on their own, so nothing here can gate its own retirement. A
   * genuinely orphaned event has no delivery to wait on and reaches `fn` on the
   * first poll.
   *
   * What the gate gives up: for the ordered events that still reach
   * `onUnconsumedEvent` rather than {@link park}, this stops being the thing
   * that catches a diverged log while a delivery is in flight. The suspension
   * and this check now wake from the same `isDeliveryIdle` edge, and
   * `scheduleWhenIdle` fires on the first timer tick after idle while this waits
   * a further `getDeferredCheckDelayMs()`. So a run with a pending `sleep()`
   * suspends first, and `onWorkflowError` drops the divergence arriving second
   * (its `'suspended'` branch demotes to `'replay'` and surfaces nothing),
   * leaving a later `resume()` to decline into a cold replay. Pre-gate the
   * suspension already won that race whenever the delivery landed inside the
   * fixed window, so what changed is that the outcome stopped depending on
   * timing. Nothing should treat this check as the mechanism that reports
   * divergence on a log the run is still delivering into.
   */
  whenDeliveryIdle(checkVersion, fn) {
    const poll = () => {
      this.pendingUnconsumedTimeout = null;
      if (this.unconsumedCheckVersion !== checkVersion) {
        return;
      }
      if (this.isDeliveryIdle()) {
        fn();
        return;
      }
      this.getPromiseQueue().then(() => {
        if (this.unconsumedCheckVersion !== checkVersion) {
          return;
        }
        this.pendingUnconsumedTimeout = setTimeout(poll, 0);
      });
    };
    poll();
  }
};
function mergeBySeq(a, b) {
  if (b.length === 0)
    return a;
  if (a.length === 0)
    return b;
  const merged = [];
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    merged.push(a[i].seq < b[j].seq ? a[i++] : b[j++]);
  }
  while (i < a.length)
    merged.push(a[i++]);
  while (j < b.length)
    merged.push(b[j++]);
  return merged;
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/replay-payload-cache.js
function replayPayloadEventKey(event) {
  return `${event.eventId}:${event.correlationId ?? ""}`;
}
function isMemoizablePrimitive(value) {
  if (value === null)
    return true;
  const type = typeof value;
  if (type === "object" || type === "function")
    return false;
  return true;
}
var ReplayPayloadCache = class {
  preparer;
  /** frozen state versions and sources this invocation's replay has seen. */
  stateContext = new StateContext();
  preparedPayloads = /* @__PURE__ */ new Map();
  primitiveStepResults = /* @__PURE__ */ new Map();
  encryptionKey;
  nextUnscannedEventIndex = 0;
  constructor(encryptionKey, preparer = prepareReplayPayload) {
    this.preparer = preparer;
    this.encryptionKey = Promise.resolve(encryptionKey);
  }
  /** Start preparing an event payload as soon as its frame is decoded. */
  prepareEvent(event) {
    const preparation = this.prepareEventIfMissing(event);
    void preparation?.catch(() => {
    });
  }
  /**
   * Start every missing binary preparation before workflow execution. Failures
   * are intentionally retained: the ordered event consumer must observe the
   * original rejection before that entry becomes retryable.
   */
  async prewarm(workflowRun, events) {
    const preparations = [];
    const workflowInput = this.startPreparation(this.workflowInputKey(workflowRun.runId), workflowRun.input);
    if (workflowInput)
      preparations.push(workflowInput);
    for (let index = this.nextUnscannedEventIndex; index < events.length; index++) {
      const event = events[index];
      const preparation = this.prepareEventIfMissing(event);
      if (preparation)
        preparations.push(preparation);
    }
    this.nextUnscannedEventIndex = events.length;
    await Promise.allSettled(preparations);
  }
  /** Rescan the next event log after an authoritative replacement. */
  resetScan() {
    this.nextUnscannedEventIndex = 0;
  }
  /** Return the workflow input after shared host-side preparation. */
  prepareWorkflowInput(workflowRun) {
    return this.consumePreparation(this.workflowInputKey(workflowRun.runId), workflowRun.input);
  }
  /**
   * Return an event payload after shared host-side preparation. A rejected
   * preparation is evicted only after this ordered consumer requests it, so a
   * later replay can retry without hiding the original failure.
   */
  prepareEventPayload(eventKey, field, value) {
    return this.consumePreparation(this.eventPayloadKey(eventKey, field), value);
  }
  /**
   * Reuse final step values only when sharing them across VMs is unobservable.
   * Objects always run `hydrate` again to produce a fresh VM-specific value;
   * every primitive is safe to reuse directly.
   */
  async getStepResult(eventKey, hydrate) {
    if (this.primitiveStepResults.has(eventKey)) {
      return this.primitiveStepResults.get(eventKey);
    }
    const value = await hydrate();
    if (isMemoizablePrimitive(value)) {
      this.primitiveStepResults.set(eventKey, value);
    }
    return value;
  }
  /**
   * Consumer-facing lookup. Binary payloads share preparation; legacy values
   * bypass the cache because their flattened representation may be mutated.
   */
  consumePreparation(cacheKey, value) {
    if (!(value instanceof Uint8Array))
      return this.runPreparation(value);
    const preparation = this.ensurePreparation(cacheKey, value);
    void preparation.catch(() => {
      if (this.preparedPayloads.get(cacheKey) === preparation) {
        this.preparedPayloads.delete(cacheKey);
      }
    });
    return preparation;
  }
  /** Start preparation once and share the exact in-flight promise. */
  ensurePreparation(cacheKey, value) {
    const cached = this.preparedPayloads.get(cacheKey);
    if (cached)
      return cached;
    const preparation = this.runPreparation(value);
    this.preparedPayloads.set(cacheKey, preparation);
    return preparation;
  }
  /** Normalize synchronous and asynchronous preparers to one promise contract. */
  async runPreparation(value) {
    return this.preparer(value, await this.encryptionKey);
  }
  /** Start one event's binary payload unless another path already did. */
  prepareEventIfMissing(event) {
    let field;
    let value;
    switch (event.eventType) {
      case "run_created":
        return this.startPreparation(this.workflowInputKey(event.runId), event.eventData.input);
      case "run_started":
        return this.startPreparation(this.workflowInputKey(event.runId), event.eventData?.input);
      case "step_completed":
        field = "result";
        value = event.eventData?.result;
        break;
      case "step_failed":
        field = "error";
        value = event.eventData?.error;
        break;
      case "hook_received":
        field = "payload";
        value = event.eventData?.payload;
        break;
      default:
        return void 0;
    }
    return this.startPreparation(this.eventPayloadKey(replayPayloadEventKey(event), field), value);
  }
  startPreparation(cacheKey, value) {
    if (!(value instanceof Uint8Array) || this.preparedPayloads.has(cacheKey)) {
      return void 0;
    }
    return this.ensurePreparation(cacheKey, value);
  }
  workflowInputKey(runId) {
    return `run:${runId}:input`;
  }
  eventPayloadKey(eventKey, field) {
    return `event:${eventKey}:${field}`;
  }
};

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/runtime/start-hook-binding.js
function sourceOf(value) {
  if (value === null || typeof value !== "object")
    return void 0;
  const { token, tokenRetentionUntil } = value;
  if (typeof token !== "string" || token.length === 0)
    return void 0;
  if (tokenRetentionUntil instanceof Date || typeof tokenRetentionUntil === "string" || typeof tokenRetentionUntil === "number") {
    const at = new Date(tokenRetentionUntil);
    if (!Number.isNaN(+at))
      return { token, tokenRetentionUntil: at };
  }
  return { token };
}
function resolveRunStartHook({ events, workflowRun, runInput }) {
  const runCreated = events?.find(isRunCreationEvent);
  const sources = [
    [
      runCreated?.eventType ?? "run_created",
      sourceOf(runCreated && "eventData" in runCreated ? runCreated.eventData?.startHook : void 0)
    ],
    ["runInput", sourceOf(runInput?.startHook)],
    ["run", sourceOf(workflowRun.startHook)]
  ];
  let found;
  let from;
  for (const [source, candidate] of sources) {
    if (candidate === void 0)
      continue;
    if (found === void 0) {
      found = candidate;
      from = source;
    } else if (candidate.token !== found.token) {
      throw new WorkflowRuntimeError(`Workflow run "${workflowRun.runId}" has conflicting start Hook tokens: ${from} and ${source} carry different ones.`);
    } else if (found.tokenRetentionUntil === void 0 && candidate.tokenRetentionUntil !== void 0) {
      found = { ...found, tokenRetentionUntil: candidate.tokenRetentionUntil };
    }
  }
  if (found === void 0)
    return void 0;
  return {
    token: found.token,
    hookId: startHookId(workflowRun.runId),
    ...found.tokenRetentionUntil !== void 0 ? { tokenRetentionUntil: found.tokenRetentionUntil } : {}
  };
}
function mintHookCorrelationId(generateUlid, startHook) {
  let id = `hook_${generateUlid()}`;
  while (startHook !== void 0 && id === startHook.hookId) {
    id = `hook_${generateUlid()}`;
  }
  return id;
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/workflow/abort-controller.js
var WorkflowAbortSignal = class {
  aborted = false;
  reason = void 0;
  [ABORT_STREAM_NAME];
  [ABORT_HOOK_TOKEN];
  #listeners = [];
  #onabort = null;
  get onabort() {
    return this.#onabort;
  }
  set onabort(handler) {
    this.#onabort = handler;
    if (handler && this.aborted) {
      handler.call(this);
    }
  }
  constructor(streamName, hookToken) {
    this[ABORT_STREAM_NAME] = streamName;
    this[ABORT_HOOK_TOKEN] = hookToken;
  }
  /**
   * @internal Sets aborted state and fires listeners.
   * Called by abort() on first-run, or by the events consumer on replay.
   * Idempotent: second call is a no-op.
   */
  _setAborted(reason) {
    if (this.aborted)
      return;
    this.aborted = true;
    this.reason = reason;
    if (this.#onabort) {
      this.#onabort.call(this);
    }
    for (const listener of this.#listeners) {
      listener();
    }
    this.#listeners = [];
  }
  addEventListener(type, listener) {
    if (type !== "abort")
      return;
    if (this.aborted) {
      listener();
      return;
    }
    this.#listeners.push(listener);
  }
  removeEventListener(type, listener) {
    if (type !== "abort")
      return;
    this.#listeners = this.#listeners.filter((l) => l !== listener);
  }
  throwIfAborted() {
    if (this.aborted) {
      throw this.reason ?? new DOMException("The operation was aborted.", "AbortError");
    }
  }
};
function createCreateAbortController(ctx) {
  return class WorkflowAbortController {
    signal;
    [ABORT_STREAM_NAME];
    [ABORT_HOOK_TOKEN];
    constructor() {
      const id = ctx.generateUlid();
      const streamName = getAbortStreamId(id);
      const hookToken = `abrt_${id}`;
      this[ABORT_STREAM_NAME] = streamName;
      this[ABORT_HOOK_TOKEN] = hookToken;
      this.signal = new WorkflowAbortSignal(streamName, hookToken);
      const correlationId = mintHookCorrelationId(ctx.generateUlid, ctx.startHook);
      ctx.invocationsQueue.set(correlationId, {
        type: "hook",
        correlationId,
        token: hookToken,
        isWebhook: false,
        isSystem: true
      });
      ctx.eventsConsumer.subscribe((event) => {
        if (!event) {
          return EventConsumerResult.NotConsumed;
        }
        if (event.correlationId !== correlationId) {
          return EventConsumerResult.NotConsumed;
        }
        const eventToken = "eventData" in event && event.eventData && "token" in event.eventData ? event.eventData.token : void 0;
        if (typeof eventToken === "string" && eventToken !== this[ABORT_HOOK_TOKEN]) {
          ctx.promiseQueue = ctx.promiseQueue.then(() => {
            ctx.onWorkflowError(new ReplayDivergenceError(`Replay divergence: abort hook event ${event.eventType} for ${correlationId} belongs to token "${eventToken}", but the current abort hook expects "${this[ABORT_HOOK_TOKEN]}"`, { eventId: event.eventId }));
          });
          return EventConsumerResult.Finished;
        }
        if (event.eventType === "hook_created") {
          const queueItem = ctx.invocationsQueue.get(correlationId);
          if (queueItem && queueItem.type === "hook") {
            queueItem.hasCreatedEvent = true;
          }
          return EventConsumerResult.Consumed;
        }
        if (event.eventType === "hook_received") {
          const rawPayload = event.eventData?.payload;
          const eventIndex = ctx.eventsConsumer.eventIndex;
          const barrier = registerDeliveryBarrier(ctx, eventIndex, "hook", {
            deliveredAt: +event.createdAt
          });
          const earlierDelivered = awaitEarlierDeliveries(ctx, eventIndex, "hook");
          ctx.pendingDeliveries++;
          ctx.promiseQueue = ctx.promiseQueue.then(async () => {
            let reason;
            try {
              if (rawPayload !== void 0) {
                try {
                  const prepared = await ctx.replayPayloadCache.prepareEventPayload(replayPayloadEventKey(event), "payload", rawPayload);
                  const hydrated = await hydrateStepReturnValue(rawPayload, ctx.runId, ctx.encryptionKey, ctx.globalThis, {}, prepared);
                  if (hydrated && typeof hydrated === "object" && "reason" in hydrated) {
                    reason = hydrated.reason;
                  }
                } catch {
                }
              }
            } finally {
              ctx.pendingDeliveries--;
            }
            void earlierDelivered.then(() => {
              barrier.markDelivered();
              this.signal._setAborted(reason);
            });
          });
          ctx.invocationsQueue.delete(correlationId);
          return EventConsumerResult.Consumed;
        }
        if (event.eventType === "hook_disposed") {
          ctx.invocationsQueue.delete(correlationId);
          return EventConsumerResult.Finished;
        }
        return EventConsumerResult.NotConsumed;
      });
    }
    abort(reason) {
      if (this.signal.aborted)
        return;
      this.signal._setAborted(reason);
      for (const [, item] of ctx.invocationsQueue) {
        if (item.type === "hook" && item.token === this[ABORT_HOOK_TOKEN]) {
          item.abortRequested = true;
          item.abortReason = reason;
          break;
        }
      }
    }
  };
}
function createAbortSignalStatics() {
  return {
    abort(reason) {
      const signal = new WorkflowAbortSignal("", "");
      signal._setAborted(reason ?? new DOMException("The operation was aborted.", "AbortError"));
      return signal;
    },
    any(signals) {
      const composite = new WorkflowAbortSignal("", "");
      const arr = Array.from(signals);
      for (const signal of arr) {
        if (signal.aborted) {
          composite._setAborted(signal.reason);
          return composite;
        }
      }
      const listeners = [];
      const cleanup = () => {
        for (const { signal, listener } of listeners) {
          if (signal.removeEventListener) {
            signal.removeEventListener("abort", listener);
          }
        }
        listeners.length = 0;
      };
      for (const signal of arr) {
        if (!signal.addEventListener)
          continue;
        const listener = () => {
          if (!composite.aborted) {
            composite._setAborted(signal.reason);
            cleanup();
          }
        };
        listeners.push({ signal, listener });
        signal.addEventListener("abort", listener);
      }
      return composite;
    },
    timeout() {
      throw new Error("AbortSignal.timeout() is not supported in workflow functions. Use sleep() with an AbortController instead. See: /docs/errors/abort-signal-timeout-in-workflow");
    }
  };
}

// node_modules/.bun/@workflow+core@5.6.1+492199367fc89039/node_modules/@workflow/core/dist/serialization.js
var defaultUlid = monotonicFactory();
function getStreamType(stream) {
  try {
    const reader = stream.getReader({ mode: "byob" });
    reader.releaseLock();
    return "bytes";
  } catch {
  }
}
var FRAME_HEADER_SIZE = 4;
function unwrapSerializationCause(error) {
  rethrowIfRuntimeError(error);
  if (error instanceof SerializationError && error.cause !== void 0) {
    return error.cause;
  }
  if (error instanceof WorkflowRuntimeError && error.cause !== void 0) {
    return error.cause;
  }
  return error;
}
async function recordCompression(stats, operation) {
  if (!stats.recorded)
    return;
  try {
    const span = await getActiveSpan();
    if (!span)
      return;
    const uncompressedBytes = stats.uncompressedBytes ?? 0;
    const storedBytes = stats.storedBytes ?? 0;
    span.setAttributes({
      ...SerializationOperation(operation),
      ...SerializationCompressed(stats.compressed ?? false),
      ...SerializationCodec(stats.codec ?? "none"),
      ...SerializationUncompressedBytes(uncompressedBytes),
      ...SerializationStoredBytes(storedBytes),
      ...stats.compressed && uncompressedBytes > 0 ? SerializationCompressionRatio(1 - storedBytes / uncompressedBytes) : {}
    });
  } catch {
  }
}
async function recordGuestCodeExecutions(stats) {
  const totalExecutions = stats.totalExecutions ?? stats.executions.length;
  if (totalExecutions === 0)
    return;
  try {
    const span = await getActiveSpan();
    if (!span)
      return;
    const details = [
      ...new Set(stats.executions.map((e) => e.detail ? `${e.kind} (${e.detail})` : e.kind))
    ];
    span.setAttributes({
      ...SerializationGuestCodeExecutions(totalExecutions),
      ...SerializationGuestCodeDetails(details)
    });
  } catch {
  }
}
function isTransientKeyLookupError(error) {
  if (isRetryableWorldError(error)) {
    return true;
  }
  const status = typeof error === "object" && error !== null ? error.status : void 0;
  return typeof status === "number" && (status === 429 || status >= 500);
}
function getSerializeStream(reducers, cryptoKey) {
  const encoder2 = new TextEncoder();
  const keyState = {
    resolved: false,
    key: void 0
  };
  let sealSession;
  const stream = new TransformStream({
    async transform(chunk, controller) {
      try {
        if (!keyState.resolved) {
          keyState.key = await resolveEncryptionKey(cryptoKey);
          keyState.resolved = true;
          if (isSealTarget(keyState.key)) {
            sealSession = createSealSession(keyState.key.recipientPublicKey, keyState.key.aad);
          }
        }
        const serialized = stringify(chunk, reducers);
        const payload = encoder2.encode(serialized);
        let prefixed = encodeWithFormatPrefix(SerializationFormat.DEVALUE_V1, payload);
        if (sealSession) {
          prefixed = encodeWithFormatPrefix(SerializationFormat.SEALED, await sealSession.seal(prefixed));
        } else if (keyState.key) {
          prefixed = await encrypt2(prefixed, keyState.key);
        }
        const frame2 = new Uint8Array(FRAME_HEADER_SIZE + prefixed.length);
        new DataView(frame2.buffer).setUint32(0, prefixed.length, false);
        frame2.set(prefixed, FRAME_HEADER_SIZE);
        controller.enqueue(frame2);
      } catch (error) {
        if (RuntimeDecryptionError.is(error)) {
          controller.error(error);
          return;
        }
        if (!keyState.resolved) {
          controller.error(isTransientKeyLookupError(error) ? error : new EncryptionKeyLookupError(`Failed to resolve the encryption key for stream writes (owner run key lookup failed: ${error instanceof Error ? error.message : String(error)})`, { cause: error }));
          return;
        }
        const { message, hint: hint2 } = formatSerializationError("stream chunk", error);
        controller.error(new SerializationError(message, { hint: hint2, cause: error }));
      }
    }
  });
  return stream;
}
function getDeserializeStream(revivers, cryptoKey) {
  const decoder2 = new TextDecoder();
  let buffer2 = new Uint8Array(0);
  const keyState = {
    resolved: false,
    key: void 0
  };
  let openSession;
  function appendToBuffer(data) {
    const newBuffer = new Uint8Array(buffer2.length + data.length);
    newBuffer.set(buffer2, 0);
    newBuffer.set(data, buffer2.length);
    buffer2 = newBuffer;
  }
  async function processFrames(controller) {
    if (!keyState.resolved) {
      keyState.key = await resolveEncryptionKey(cryptoKey);
      keyState.resolved = true;
      if (isRunPayloadKeys(keyState.key)) {
        openSession = createOpenSession(keyState.key.keyPair, keyState.key.aad);
      }
    }
    while (buffer2.length >= FRAME_HEADER_SIZE) {
      const frameLength = new DataView(buffer2.buffer, buffer2.byteOffset, buffer2.byteLength).getUint32(0, false);
      if (buffer2.length < FRAME_HEADER_SIZE + frameLength) {
        break;
      }
      const frameData = buffer2.slice(FRAME_HEADER_SIZE, FRAME_HEADER_SIZE + frameLength);
      buffer2 = buffer2.slice(FRAME_HEADER_SIZE + frameLength);
      let { format, payload } = decodeFormatPrefix(frameData);
      if (format === SerializationFormat.ENCRYPTED || format === SerializationFormat.SEALED) {
        const sealed = format === SerializationFormat.SEALED;
        const usable = sealed ? isRunPayloadKeys(keyState.key) : aesKeyOf(keyState.key) !== void 0;
        if (!usable) {
          controller.error(new RuntimeDecryptionError(sealed ? "Sealed stream data encountered but no run keypair is available. Opening a sealed frame requires the run's own encryption key material." : "Encrypted stream data encountered but no encryption key is available. Encryption is not configured or no key was provided for this run.", {
            context: {
              operation: "decrypt",
              byteLength: payload.byteLength,
              formatPrefix: sealed ? "encp" : "encr"
            }
          }));
          return;
        }
        let decrypted;
        try {
          decrypted = sealed ? await openSession.open(decodeFormatPrefix(frameData).payload) : await decrypt2(frameData, keyState.key);
        } catch (error) {
          if (RuntimeDecryptionError.is(error) && error.context) {
            error.context.formatPrefix = format;
          }
          throw error;
        }
        ({ format, payload } = decodeFormatPrefix(decrypted));
      }
      if (format === SerializationFormat.DEVALUE_V1) {
        const text = decoder2.decode(payload);
        controller.enqueue(parse(text, revivers));
      }
    }
  }
  const stream = new TransformStream({
    async transform(chunk, controller) {
      if (buffer2.length === 0 && chunk.length >= FRAME_HEADER_SIZE) {
        const possibleLength = new DataView(chunk.buffer, chunk.byteOffset, chunk.byteLength).getUint32(0, false);
        if (possibleLength > 0 && possibleLength < 1e8) {
          appendToBuffer(chunk);
          await processFrames(controller);
          return;
        }
      } else if (buffer2.length > 0) {
        appendToBuffer(chunk);
        await processFrames(controller);
        return;
      }
      const text = decoder2.decode(chunk);
      const lines = text.split("\n");
      for (const line of lines) {
        if (line.length > 0) {
          controller.enqueue(parse(line, revivers));
        }
      }
    },
    async flush(controller) {
      if (buffer2.length > 0) {
        await processFrames(controller);
      }
    }
  });
  return stream;
}
var MAX_FRAME_SIZE = 1e8;
function getByteFramingStream() {
  return new TransformStream({
    transform(chunk, controller) {
      if (chunk.length === 0)
        return;
      if (chunk.length > MAX_FRAME_SIZE) {
        controller.error(new WorkflowRuntimeError(`Byte-stream chunk of ${chunk.length} bytes exceeds the maximum framed chunk size (${MAX_FRAME_SIZE}). Split the data into smaller chunks before writing.`, { slug: "serialization-failed" }));
        return;
      }
      const frame2 = new Uint8Array(FRAME_HEADER_SIZE + chunk.length);
      new DataView(frame2.buffer).setUint32(0, chunk.length, false);
      frame2.set(chunk, FRAME_HEADER_SIZE);
      controller.enqueue(frame2);
    }
  });
}
function getByteUnframingStream() {
  let buffer2 = new Uint8Array(0);
  function appendToBuffer(data) {
    const next = new Uint8Array(buffer2.length + data.length);
    next.set(buffer2, 0);
    next.set(data, buffer2.length);
    buffer2 = next;
  }
  return new TransformStream({
    transform(chunk, controller) {
      if (chunk.length > 0)
        appendToBuffer(chunk);
      while (buffer2.length >= FRAME_HEADER_SIZE) {
        const frameLength = new DataView(buffer2.buffer, buffer2.byteOffset, buffer2.byteLength).getUint32(0, false);
        if (frameLength > MAX_FRAME_SIZE) {
          controller.error(new WorkflowRuntimeError(`Byte-stream frame length ${frameLength} exceeds maximum (${MAX_FRAME_SIZE}). This usually means a non-framed byte stream is being read as framed.`, { slug: "serialization-failed" }));
          return;
        }
        const total = FRAME_HEADER_SIZE + frameLength;
        if (buffer2.length < total)
          break;
        controller.enqueue(buffer2.slice(FRAME_HEADER_SIZE, total));
        buffer2 = buffer2.slice(total);
      }
    },
    flush(controller) {
      if (buffer2.length > 0) {
        controller.error(new WorkflowRuntimeError(`Byte-stream ended with ${buffer2.length} bytes of incomplete frame data. The stream was truncated mid-frame.`, { slug: "serialization-failed" }));
      }
    }
  });
}
function recordReadTimeToFirstChunk(startEpochMs, runId, name, startIndex, connectMs) {
  void (async () => {
    await recordElapsedSpan("workflow.stream.read", startEpochMs, {
      kind: await getSpanKind("CLIENT"),
      attributes: {
        "workflow.run.id": runId,
        "workflow.stream.name": name,
        "workflow.stream.operation": "read",
        "workflow.stream.read.ttfc_ms": Date.now() - startEpochMs,
        ...typeof connectMs === "number" ? { "workflow.stream.read.connect_ms": connectMs } : {},
        ...typeof startIndex === "number" ? { "workflow.stream.start_index": startIndex } : {}
      }
    });
  })();
}
function recordStreamReadKeyResolution(startEpochMs, runId, name, succeeded) {
  void (async () => {
    await recordElapsedSpan("workflow.stream.read.resolve_key", startEpochMs, {
      kind: await getSpanKind("CLIENT"),
      attributes: {
        "workflow.run.id": runId,
        "workflow.stream.name": name,
        "workflow.stream.read.key_succeeded": succeeded
      }
    });
  })();
}
function recordStreamReadComplete(startEpochMs, runId, name, chunkCount, byteCount, reconnects) {
  void (async () => {
    await recordElapsedSpan("workflow.stream.read.complete", startEpochMs, {
      kind: await getSpanKind("CLIENT"),
      attributes: {
        "workflow.run.id": runId,
        "workflow.stream.name": name,
        "workflow.stream.operation": "read_complete",
        "workflow.stream.read.total_ms": Date.now() - startEpochMs,
        "workflow.stream.read.chunks": chunkCount,
        "workflow.stream.read.bytes": byteCount,
        ...typeof reconnects === "number" ? { "workflow.stream.read.reconnects": reconnects } : {}
      }
    });
  })();
}
var WorkflowServerReadableStream = class extends ReadableStream {
  #reader;
  #cancelled = false;
  constructor(runId, name, startIndex) {
    if (typeof name !== "string" || name.length === 0) {
      throw new WorkflowRuntimeError(`"name" is required, got "${name}"`);
    }
    let readStart;
    let firstChunkReported = false;
    let connectMs;
    let chunksDelivered = 0;
    let bytesDelivered = 0;
    super({
      // @ts-expect-error Not sure why TypeScript is complaining about this
      type: "bytes",
      pull: async (controller) => {
        let reader = this.#reader;
        if (!reader) {
          if (readStart === void 0)
            readStart = Date.now();
          const world = await getWorldLazy();
          if (this.#cancelled)
            return;
          const connectStart = Date.now();
          const stream = await world.streams.get(runId, name, startIndex);
          connectMs = Date.now() - connectStart;
          if (this.#cancelled) {
            await stream.cancel().catch(() => {
            });
            return;
          }
          reader = this.#reader = stream.getReader();
        }
        if (!reader) {
          controller.error(new Error("Failed to get reader"));
          return;
        }
        const result = await reader.read();
        if (result.done) {
          this.#reader = void 0;
          if (readStart !== void 0) {
            recordStreamReadComplete(readStart, runId, name, chunksDelivered, bytesDelivered);
          }
          controller.close();
        } else {
          if (!firstChunkReported && result.value.byteLength > 0 && readStart !== void 0) {
            firstChunkReported = true;
            recordReadTimeToFirstChunk(readStart, runId, name, startIndex, connectMs);
          }
          chunksDelivered += 1;
          bytesDelivered += result.value.byteLength;
          controller.enqueue(result.value);
        }
      },
      cancel: async (reason) => {
        this.#cancelled = true;
        if (this.#reader) {
          await this.#reader.cancel(reason).catch(() => {
          });
          this.#reader = void 0;
        }
      }
    });
  }
};
var FRAMED_STREAM_MAX_RECONNECTS = 50;
var getFramedStreamMaxReconnects = () => envNumber("WORKFLOW_FRAMED_STREAM_MAX_RECONNECTS", FRAMED_STREAM_MAX_RECONNECTS, {
  integer: true,
  min: 1
});
var FRAMED_STREAM_MAX_TOTAL_RECONNECTS = 1e3;
var getFramedStreamMaxTotalReconnects = () => envNumber("WORKFLOW_FRAMED_STREAM_MAX_TOTAL_RECONNECTS", FRAMED_STREAM_MAX_TOTAL_RECONNECTS, { integer: true, min: 1 });
var FRAMED_STREAM_MAX_STALLS_BELOW_TAIL = 3;
var FRAMED_STREAM_MIN_STALL_SESSION_MS = 1e4;
function createReconnectingFramedStream(runId, name, startIndex, prefetchEncryptionKey = async () => void 0) {
  const reconnectSupported = startIndex === void 0 || startIndex >= 0;
  let currentStartIndex = startIndex ?? 0;
  let consumedFrames = 0;
  let reconnectCount = 0;
  let totalReconnectCount = 0;
  let stallsBelowTail = 0;
  let sessionStartedAt = 0;
  let reader;
  let canceled = false;
  let cancelReason;
  let buffer2 = new Uint8Array(0);
  let readStart;
  let connectMs;
  let firstChunkReported = false;
  let chunksDelivered = 0;
  let bytesDelivered = 0;
  let keyPrefetched = false;
  function prefetchKey() {
    if (keyPrefetched)
      return;
    keyPrefetched = true;
    const keyStart = Date.now();
    void prefetchEncryptionKey().then((key) => {
      if (key)
        recordStreamReadKeyResolution(keyStart, runId, name, true);
    }, () => recordStreamReadKeyResolution(keyStart, runId, name, false));
  }
  async function connect() {
    if (canceled)
      return false;
    const world = await getWorldLazy();
    if (canceled)
      return false;
    const effectiveStartIndex = reconnectSupported ? currentStartIndex + consumedFrames : startIndex;
    const connectStart = Date.now();
    const stream = await world.streams.get(runId, name, effectiveStartIndex);
    if (canceled) {
      await stream.cancel(cancelReason).catch(() => {
      });
      return false;
    }
    if (connectMs === void 0)
      connectMs = Date.now() - connectStart;
    sessionStartedAt = Date.now();
    reader = stream.getReader();
    return true;
  }
  async function getStreamInfo() {
    try {
      const world = await getWorldLazy();
      return await world.streams.getInfo(runId, name);
    } catch {
      return void 0;
    }
  }
  function isVerifiedComplete(info) {
    if (!info)
      return true;
    return info.done && currentStartIndex + consumedFrames > info.tailIndex;
  }
  async function assertNotStalledAtHole(info) {
    if (consumedFrames > 0 || buffer2.length > 0) {
      stallsBelowTail = 0;
      return;
    }
    if (Date.now() - sessionStartedAt < FRAMED_STREAM_MIN_STALL_SESSION_MS) {
      return;
    }
    const resolved = info ?? await getStreamInfo();
    if (!resolved)
      return;
    if (resolved.tailIndex < currentStartIndex) {
      stallsBelowTail = 0;
      return;
    }
    stallsBelowTail++;
    if (stallsBelowTail >= FRAMED_STREAM_MAX_STALLS_BELOW_TAIL) {
      throw new StreamError(`Stream "${name}" of run "${runId}" has no readable chunk at index ${currentStartIndex}, below its tail index ${resolved.tailIndex}: ${stallsBelowTail} consecutive reads from that index delivered nothing. The chunk is missing from storage; read from startIndex ${currentStartIndex + 1} or later to continue past it.`);
    }
  }
  async function reconnect() {
    if (canceled)
      return false;
    if (reader) {
      await reader.cancel().catch(() => {
      });
      reader = void 0;
    }
    if (canceled)
      return false;
    currentStartIndex += consumedFrames;
    consumedFrames = 0;
    buffer2 = new Uint8Array(0);
    const maxReconnects = getFramedStreamMaxReconnects();
    const maxTotalReconnects = getFramedStreamMaxTotalReconnects();
    for (; ; ) {
      reconnectCount++;
      totalReconnectCount++;
      if (reconnectCount > maxReconnects) {
        throw new StreamError(`Stream "${name}" exceeded maximum reconnection attempts (${maxReconnects})`);
      }
      if (totalReconnectCount > maxTotalReconnects) {
        throw new StreamError(`Stream "${name}" exceeded maximum total reconnection attempts (${maxTotalReconnects})`);
      }
      try {
        if (!await connect())
          return false;
        return true;
      } catch (error) {
        if (canceled)
          return false;
        if (StreamExpiredError.is(error))
          throw error;
      }
    }
  }
  return new ReadableStream({
    pull: async (controller) => {
      if (canceled)
        return;
      if (readStart === void 0)
        readStart = Date.now();
      prefetchKey();
      for (; ; ) {
        if (!reader) {
          try {
            if (!await connect())
              return;
          } catch (err) {
            if (canceled)
              return;
            controller.error(err);
            return;
          }
        }
        let result;
        try {
          result = await reader.read();
        } catch (err) {
          if (canceled)
            return;
          if (!reconnectSupported) {
            controller.error(err);
            return;
          }
          try {
            await assertNotStalledAtHole();
            if (canceled)
              return;
            if (!await reconnect())
              return;
          } catch (reconnectErr) {
            controller.error(reconnectErr);
            return;
          }
          continue;
        }
        if (canceled)
          return;
        if (result.done || !result.value) {
          reader = void 0;
          const info = reconnectSupported ? await getStreamInfo() : void 0;
          if (canceled)
            return;
          if (reconnectSupported && !isVerifiedComplete(info)) {
            try {
              await assertNotStalledAtHole(info);
              if (!await reconnect())
                return;
            } catch (reconnectErr) {
              controller.error(reconnectErr);
              return;
            }
            continue;
          }
          if (readStart !== void 0) {
            recordStreamReadComplete(readStart, runId, name, chunksDelivered, bytesDelivered, totalReconnectCount);
          }
          controller.close();
          return;
        }
        const incoming = result.value;
        if (incoming.length > 0) {
          const combined = new Uint8Array(buffer2.length + incoming.length);
          combined.set(buffer2, 0);
          combined.set(incoming, buffer2.length);
          buffer2 = combined;
        }
        let emitted = false;
        while (buffer2.length >= FRAME_HEADER_SIZE) {
          const frameLength = new DataView(buffer2.buffer, buffer2.byteOffset, buffer2.byteLength).getUint32(0, false);
          const total = FRAME_HEADER_SIZE + frameLength;
          if (buffer2.length < total)
            break;
          controller.enqueue(buffer2.slice(0, total));
          buffer2 = buffer2.slice(total);
          consumedFrames++;
          chunksDelivered++;
          bytesDelivered += total;
          if (!firstChunkReported && readStart !== void 0) {
            firstChunkReported = true;
            recordReadTimeToFirstChunk(readStart, runId, name, startIndex, connectMs);
          }
          emitted = true;
        }
        if (emitted) {
          reconnectCount = 0;
          return;
        }
      }
    },
    cancel: async (reason) => {
      canceled = true;
      cancelReason = reason;
      const currentReader = reader;
      reader = void 0;
      if (currentReader) {
        await currentReader.cancel(reason).catch((err) => {
          console.warn("Error closing ReadableStream reader:", err);
        });
      }
    }
  });
}
var STREAM_FLUSH_INTERVAL_MS = 0;
var getEnvStreamFlushIntervalMs = () => {
  const value = envNumber("WORKFLOW_STREAM_FLUSH_INTERVAL_MS", Number.NaN, {
    integer: true
  });
  return Number.isNaN(value) ? void 0 : value;
};
function recordStreamWriteFlush(startEpochMs, dispatchEpochMs, runId, name, chunkCount, byteCount, rpcMs) {
  void (async () => {
    await recordElapsedSpan("workflow.stream.flush", startEpochMs, {
      kind: await getSpanKind("CLIENT"),
      attributes: {
        "workflow.run.id": runId,
        "workflow.stream.name": name,
        "workflow.stream.operation": "flush",
        "workflow.stream.flush.buffer_dwell_ms": dispatchEpochMs - startEpochMs,
        "workflow.stream.flush.chunks": chunkCount,
        "workflow.stream.flush.bytes": byteCount,
        // Client-observed World write RPC duration (network hop included).
        // Same key as world-vercel's per-request span attribute so queries
        // work regardless of which layer emitted it.
        "workflow.stream.write.chunk_rtt": rpcMs
      }
    });
  })();
}
function recordStreamClose(startEpochMs, runId, name) {
  void (async () => {
    await recordElapsedSpan("workflow.stream.close", startEpochMs, {
      kind: await getSpanKind("CLIENT"),
      attributes: {
        "workflow.run.id": runId,
        "workflow.stream.name": name,
        "workflow.stream.operation": "close",
        "workflow.stream.close.rpc_ms": Date.now() - startEpochMs
      }
    });
  })();
}
var WorkflowServerWritableStream = class extends WritableStream {
  /**
   * @param runReadyBarrier Turbo mode only: a promise that resolves once the
   * backgrounded `run_started` has landed. When the step body runs
   * optimistically (before `run_started` is durable), the first chunk write to
   * a brand-new stream would otherwise reach the World before the run exists
   * and be rejected as run-not-found. Awaiting this once before the first
   * flush/close orders the write after the run's creation. If it rejects,
   * every write and the close fail with its error instead of reaching the
   * World: a refused `run_started` can mean another orchestrator holds the
   * run, and this body's chunks would land on a stream whose run never
   * records the step that wrote them. `undefined` outside turbo and on the
   * await path, where the run was already durable.
   */
  constructor(runId, name, runReadyBarrier) {
    if (typeof runId !== "string") {
      throw new WorkflowRuntimeError(`"runId" must be a string, got "${typeof runId}"`);
    }
    if (typeof name !== "string" || name.length === 0) {
      throw new WorkflowRuntimeError(`"name" is required, got "${name}"`);
    }
    const worldPromise = getWorldLazy();
    let pendingRunReady = runReadyBarrier;
    const ensureRunReady = async () => {
      if (pendingRunReady) {
        await pendingRunReady;
        pendingRunReady = void 0;
      }
    };
    const writerId = `wrtr_${defaultUlid()}`;
    const writeSessionPromise = ensureRunReady().then(async () => {
      const world = await worldPromise;
      return world.streams.createWriteSession?.(runId, name, { writerId });
    });
    writeSessionPromise.catch(() => {
    });
    let nextChunkSeq = 0;
    let buffer2 = [];
    let bufferBytes = 0;
    let inFlightChunks = 0;
    let inFlightBytes = 0;
    let flushTimer = null;
    let inFlight = null;
    let sinkError;
    let resolvedFlushIntervalMs = getEnvStreamFlushIntervalMs();
    let _flushIntervalResolution = null;
    const maxChunksPerRequest = getMaxChunksPerBatch();
    const maxBytesPerRequest = getMaxBytesPerBatch();
    const maxBufferedChunks = getMaxInflightChunks();
    const maxBufferedBytes = getMaxBufferedBytes();
    let bufferT0;
    let capacityWaiters = [];
    let drainWaiters = [];
    const rejectWaiters = (err) => {
      const all = [...capacityWaiters, ...drainWaiters];
      capacityWaiters = [];
      drainWaiters = [];
      for (const w of all)
        w.reject(err);
    };
    const takeGroup = () => {
      let count = 0;
      let bytes = 0;
      for (const chunk of buffer2) {
        if (count >= maxChunksPerRequest)
          break;
        if (count > 0 && bytes + chunk.byteLength > maxBytesPerRequest)
          break;
        count++;
        bytes += chunk.byteLength;
      }
      const group = buffer2.slice(0, count);
      buffer2 = buffer2.slice(count);
      bufferBytes -= bytes;
      return { group, bytes };
    };
    const sendGroup = async (group, bytes, groupT0) => {
      await ensureRunReady();
      const world = await worldPromise;
      const session = await writeSessionPromise;
      const dispatchAt = Date.now();
      if (session) {
        await session.write(nextChunkSeq, group);
      } else if (typeof world.streams.writeMulti === "function" && group.length > 1) {
        await world.streams.writeMulti(runId, name, group);
      } else {
        for (const chunk of group) {
          await world.streams.write(runId, name, chunk);
        }
      }
      nextChunkSeq += group.length;
      if (groupT0 !== void 0) {
        recordStreamWriteFlush(groupT0, dispatchAt, runId, name, group.length, bytes, Date.now() - dispatchAt);
      }
    };
    const dispatchLoop = async () => {
      while (buffer2.length > 0) {
        if (flushTimer) {
          clearTimeout(flushTimer);
          flushTimer = null;
        }
        const groupT0 = bufferT0;
        const groupTakenAt = Date.now();
        const { group, bytes } = takeGroup();
        inFlightChunks = group.length;
        inFlightBytes = bytes;
        bufferT0 = buffer2.length > 0 ? groupTakenAt : void 0;
        try {
          await sendGroup(group, bytes, groupT0);
          inFlightChunks = 0;
          inFlightBytes = 0;
        } catch (error) {
          buffer2 = group.concat(buffer2);
          bufferBytes += bytes;
          inFlightChunks = 0;
          inFlightBytes = 0;
          bufferT0 = groupT0 !== void 0 && bufferT0 !== void 0 ? Math.min(groupT0, bufferT0) : groupT0 ?? bufferT0;
          throw error;
        }
        const relieved = capacityWaiters;
        capacityWaiters = [];
        for (const w of relieved)
          w.resolve();
      }
    };
    const startDispatch = () => {
      if (inFlight || sinkError !== void 0 || buffer2.length === 0)
        return;
      inFlight = dispatchLoop().then(() => {
        inFlight = null;
        if (buffer2.length > 0) {
          startDispatch();
          return;
        }
        const settled = drainWaiters;
        drainWaiters = [];
        for (const w of settled)
          w.resolve();
      }, (error) => {
        inFlight = null;
        sinkError ??= error;
        rejectWaiters(sinkError);
      });
    };
    const scheduleGroupCommit = () => {
      if (flushTimer || inFlight)
        return;
      if (resolvedFlushIntervalMs === void 0) {
        _flushIntervalResolution ??= Promise.resolve(worldPromise).then((world) => {
          resolvedFlushIntervalMs = world.streamFlushIntervalMs ?? STREAM_FLUSH_INTERVAL_MS;
        }, () => {
          resolvedFlushIntervalMs = STREAM_FLUSH_INTERVAL_MS;
        }).then(() => {
          if (buffer2.length > 0)
            scheduleGroupCommit();
        });
        return;
      }
      if (resolvedFlushIntervalMs <= 0) {
        startDispatch();
        return;
      }
      flushTimer = setTimeout(() => {
        flushTimer = null;
        startDispatch();
      }, resolvedFlushIntervalMs);
    };
    const drain = async () => {
      while (true) {
        if (sinkError !== void 0)
          throw sinkError;
        if (buffer2.length === 0 && !inFlight)
          return;
        startDispatch();
        await new Promise((resolve, reject) => {
          drainWaiters.push({ resolve, reject });
        });
      }
    };
    super({
      async write(chunk) {
        if (sinkError !== void 0)
          throw sinkError;
        if (bufferT0 === void 0)
          bufferT0 = Date.now();
        buffer2.push(chunk);
        bufferBytes += chunk.byteLength;
        if (buffer2.length >= maxChunksPerRequest || bufferBytes >= maxBytesPerRequest) {
          startDispatch();
        } else {
          scheduleGroupCommit();
        }
        while (sinkError === void 0 && (buffer2.length + inFlightChunks >= maxBufferedChunks || bufferBytes + inFlightBytes >= maxBufferedBytes)) {
          startDispatch();
          await new Promise((resolve, reject) => {
            capacityWaiters.push({ resolve, reject });
          });
        }
        if (sinkError !== void 0)
          throw sinkError;
      },
      async close() {
        await drain();
        await ensureRunReady();
        const world = await worldPromise;
        const session = await writeSessionPromise;
        const closeStart = Date.now();
        if (session) {
          await session.close();
        } else {
          await world.streams.close(runId, name);
        }
        recordStreamClose(closeStart, runId, name);
      },
      async abort(reason) {
        try {
          await drain();
        } catch {
        }
        if (flushTimer) {
          clearTimeout(flushTimer);
          flushTimer = null;
        }
        buffer2 = [];
        bufferBytes = 0;
        sinkError ??= reason ?? new Error("Stream aborted");
        rejectWaiters(sinkError);
        const session = await writeSessionPromise.catch(() => void 0);
        await session?.dispose?.();
      }
    });
    Object.defineProperty(this, STREAM_DRAIN_SYMBOL, {
      value: drain,
      enumerable: false,
      writable: false
    });
    Object.defineProperty(this, STREAM_RELEASE_SYMBOL, {
      value: async () => {
        const session = await writeSessionPromise.catch(() => void 0);
        await session?.release?.();
      },
      enumerable: false,
      writable: false
    });
  }
};
function getAllBaseReducers(global = globalThis) {
  const requestPrototype = once(() => getHostClassPrototype(global, "Request"));
  const responsePrototype = once(() => getHostClassPrototype(global, "Response"));
  return {
    ...getClassReducers(),
    ...getStepFunctionReducer(),
    ...getCommonReducers(global),
    // Request and Response reducers are mode-specific and added by
    // getExternalReducers / getWorkflowReducers / getStepReducers below.
    Request: (value) => {
      if (!isInstanceOfPrototype(value, requestPrototype.value))
        return false;
      const data = {
        method: readProperty(value, "method"),
        url: readProperty(value, "url"),
        headers: readProperty(value, "headers"),
        body: readProperty(value, "body"),
        duplex: readProperty(value, "duplex")
      };
      const responseWritable = readProperty(value, WEBHOOK_RESPONSE_WRITABLE);
      if (responseWritable) {
        data.responseWritable = responseWritable;
      }
      const signal = readProperty(value, "signal");
      if (signal && (readProperty(signal, "aborted") || readProperty(signal, ABORT_STREAM_NAME))) {
        data.signal = signal;
      }
      return data;
    },
    Response: (value) => {
      if (!isInstanceOfPrototype(value, responsePrototype.value))
        return false;
      return {
        type: readProperty(value, "type"),
        url: readProperty(value, "url"),
        status: readProperty(value, "status"),
        statusText: readProperty(value, "statusText"),
        headers: readProperty(value, "headers"),
        body: readProperty(value, "body"),
        redirected: readProperty(value, "redirected")
      };
    }
  };
}
function reduceAbortWithListener(signal, holder, global, ops, runId, cryptoKey, framedAbortStreams) {
  let streamName = holder[ABORT_STREAM_NAME];
  let hookToken = holder[ABORT_HOOK_TOKEN];
  if (!streamName) {
    const id = (global[STABLE_ULID] || defaultUlid)();
    streamName = getAbortStreamId(id);
    hookToken = `abrt_${id}`;
    holder[ABORT_STREAM_NAME] = streamName;
    holder[ABORT_HOOK_TOKEN] = hookToken;
    if (holder.signal) {
      holder.signal[ABORT_STREAM_NAME] = streamName;
      holder.signal[ABORT_HOOK_TOKEN] = hookToken;
    }
  }
  attachAbortListenerOnce(signal, streamName, runId, cryptoKey, ops, framedAbortStreams);
  return {
    streamName,
    hookToken,
    aborted: signal.aborted,
    reason: signal.aborted ? signal.reason : void 0
  };
}
function reduceAbortBySymbol(signal, holder) {
  const streamName = holder[ABORT_STREAM_NAME] ?? holder.signal?.[ABORT_STREAM_NAME];
  const hookToken = holder[ABORT_HOOK_TOKEN] ?? holder.signal?.[ABORT_HOOK_TOKEN];
  if (!streamName) {
    throw new Error("AbortController/AbortSignal stream name is not set");
  }
  return {
    streamName,
    hookToken,
    aborted: signal.aborted,
    reason: signal.aborted ? signal.reason : void 0
  };
}
function attachAbortListenerOnce(signal, streamName, runId, cryptoKey, ops, framedAbortStreams) {
  if (signal.aborted)
    return;
  if (signal[ABORT_LISTENER_ATTACHED])
    return;
  signal[ABORT_LISTENER_ATTACHED] = true;
  signal.addEventListener("abort", () => {
    ops.push((async () => {
      try {
        const key = await resolveEncryptionKey(cryptoKey);
        const payload = await dehydrateStepArguments({ aborted: true, reason: signal.reason }, runId, key);
        const writable = new WorkflowServerWritableStream(runId, streamName);
        const writer = writable.getWriter();
        await writer.write(framedAbortStreams ? frameAbortStreamPayload(payload) : payload);
        await writer.close();
      } catch {
      }
    })());
  }, { once: true });
}
function pushPipeOp(ops, pipe) {
  pipe.catch((err) => {
    try {
      runtimeLogger.debug("Stream pipe failed", {
        errorName: err instanceof Error ? err.name : void 0,
        errorMessage: err instanceof Error ? err.message : String(err),
        cause: err instanceof Error && err.cause instanceof Error ? err.cause.message : void 0
      });
    } catch {
    }
  });
  ops.push(pipe);
}
function afterStreamStartGate(gate, pipe) {
  if (!gate)
    return pipe();
  return gate.then((open2) => open2 ? pipe() : void 0, () => void 0);
}
function getExternalReducers(global = globalThis, ops, runId, cryptoKey, framedByteStreams = false, runReadyBarrier, readbackOps = ops, framedAbortStreams = false, streamStartGate) {
  return {
    ...getAllBaseReducers(global),
    ReadableStream: (value) => {
      if (!(value instanceof global.ReadableStream))
        return false;
      if (value.locked) {
        throw new SerializationError("ReadableStream is locked and cannot be passed across a workflow boundary.", {
          hint: "Pass the stream before calling .getReader() / .pipeThrough() / .pipeTo(), or tee it with .tee() and pass one of the branches."
        });
      }
      const streamId = (global[STABLE_ULID] || defaultUlid)();
      const name = `strm_${streamId}`;
      const type = getStreamType(value);
      const pipe = () => {
        const writable = new WorkflowServerWritableStream(runId, name, runReadyBarrier);
        if (type === "bytes") {
          return framedByteStreams ? value.pipeThrough(getByteFramingStream()).pipeTo(writable) : value.pipeTo(writable);
        }
        return value.pipeThrough(getSerializeStream(getExternalReducers(global, ops, runId, cryptoKey, framedByteStreams, runReadyBarrier, readbackOps, framedAbortStreams, streamStartGate), cryptoKey)).pipeTo(writable);
      };
      pushPipeOp(ops, afterStreamStartGate(streamStartGate, pipe));
      const s = { name };
      if (type)
        s.type = type;
      if (type === "bytes" && framedByteStreams)
        s.framing = "framed-v1";
      return s;
    },
    WritableStream: (value) => {
      if (!(value instanceof global.WritableStream))
        return false;
      const existingName = value[STREAM_NAME_SYMBOL];
      const existingRunId = value[STREAM_SERVER_RUN_ID_SYMBOL];
      if (typeof existingName === "string" && typeof existingRunId === "string") {
        const descriptor = {
          name: existingName,
          runId: existingRunId
        };
        const existingPublicKey = value[STREAM_SERVER_PUBLIC_KEY_SYMBOL];
        if (typeof existingPublicKey === "string") {
          descriptor.encryptionPublicKey = existingPublicKey;
        }
        const existingDeploymentId = value[STREAM_SERVER_DEPLOYMENT_ID_SYMBOL];
        if (typeof existingDeploymentId === "string") {
          descriptor.deploymentId = existingDeploymentId;
        }
        return descriptor;
      }
      const streamId = (global[STABLE_ULID] || defaultUlid)();
      const name = `strm_${streamId}`;
      pushPipeOp(readbackOps, afterStreamStartGate(streamStartGate, () => new WorkflowServerReadableStream(runId, name).pipeTo(value)));
      return { name };
    },
    AbortController: (value) => {
      if (!global.AbortController || typeof global.AbortController !== "function" || !(value instanceof global.AbortController))
        return false;
      return reduceAbortWithListener(value.signal, value, global, ops, runId, cryptoKey, framedAbortStreams);
    },
    AbortSignal: (value) => {
      if (!global.AbortSignal || typeof global.AbortSignal !== "function" || !(value instanceof global.AbortSignal))
        return false;
      return reduceAbortWithListener(value, value, global, ops, runId, cryptoKey, framedAbortStreams);
    }
  };
}
function getHostClassPrototype(global, name) {
  const ctor = readProperty(global, name) ?? readProperty(globalThis, name);
  if (typeof ctor !== "function")
    return void 0;
  return readProperty(ctor, "prototype");
}
function getWorkflowReducers(global = globalThis) {
  const readableStreamPrototype = once(() => getHostClassPrototype(global, "ReadableStream"));
  const writableStreamPrototype = once(() => getHostClassPrototype(global, "WritableStream"));
  const abortControllerPrototype = once(() => getHostClassPrototype(global, "AbortController"));
  const abortSignalPrototype = once(() => getHostClassPrototype(global, "AbortSignal"));
  return {
    ...getAllBaseReducers(global),
    // Readable/Writable streams from within the workflow execution environment
    // are "handles" that can be passed around to other steps.
    ReadableStream: (value) => {
      if (!isInstanceOfPrototype(value, readableStreamPrototype.value))
        return false;
      const bodyInit = readProperty(value, BODY_INIT_SYMBOL);
      if (bodyInit !== void 0) {
        return { bodyInit };
      }
      const name = readProperty(value, STREAM_NAME_SYMBOL);
      if (!name) {
        throw new WorkflowRuntimeError("ReadableStream `name` is not set");
      }
      const s = { name };
      const type = readProperty(value, STREAM_TYPE_SYMBOL);
      if (type)
        s.type = type;
      const framing = readProperty(value, STREAM_FRAMING_SYMBOL);
      if (framing)
        s.framing = framing;
      return s;
    },
    WritableStream: (value) => {
      if (!isInstanceOfPrototype(value, writableStreamPrototype.value))
        return false;
      const name = readProperty(value, STREAM_NAME_SYMBOL);
      if (!name) {
        throw new WorkflowRuntimeError("WritableStream `name` is not set");
      }
      const s = { name };
      const foreignRunId = readProperty(value, STREAM_SERVER_RUN_ID_SYMBOL);
      if (typeof foreignRunId === "string")
        s.runId = foreignRunId;
      const foreignDeploymentId = readProperty(value, STREAM_SERVER_DEPLOYMENT_ID_SYMBOL);
      if (typeof foreignDeploymentId === "string") {
        s.deploymentId = foreignDeploymentId;
      }
      const foreignPublicKey = readProperty(value, STREAM_SERVER_PUBLIC_KEY_SYMBOL);
      if (typeof foreignPublicKey === "string") {
        s.encryptionPublicKey = foreignPublicKey;
      }
      return s;
    },
    // AbortController/AbortSignal in workflow context: read only symbols (handles).
    // In the workflow VM, global.AbortController is a class but global.AbortSignal
    // is a plain object (not a class), so instanceof checks won't work for signals.
    // Detect instances by the presence of the ABORT_STREAM_NAME symbol instead.
    AbortController: (value) => {
      if (value === null || typeof value !== "object")
        return false;
      const holder = value;
      const ownSymbol = readProperty(value, ABORT_STREAM_NAME);
      const isNativeAbortController = isInstanceOfPrototype(value, abortControllerPrototype.value);
      if (ownSymbol === void 0 && !isNativeAbortController) {
        const maybeSignal = readProperty(value, "signal");
        if (maybeSignal === null || typeof maybeSignal !== "object" || readProperty(maybeSignal, ABORT_STREAM_NAME) === void 0) {
          return false;
        }
      }
      const signal = readProperty(value, "signal");
      if (!signal)
        return false;
      return reduceAbortBySymbol(signal, holder);
    },
    AbortSignal: (value) => {
      if (value === null || typeof value !== "object")
        return false;
      const hasAbortSymbol = readProperty(value, ABORT_STREAM_NAME) !== void 0;
      const isNativeAbortSignal = isInstanceOfPrototype(value, abortSignalPrototype.value);
      if (!hasAbortSymbol && !isNativeAbortSignal)
        return false;
      return reduceAbortBySymbol(value, value);
    }
  };
}
function getStepReducers(global = globalThis, ops, runId, cryptoKey, framedByteStreams = false, runReadyBarrier, readbackOps = ops, framedAbortStreams = false) {
  return {
    ...getAllBaseReducers(global),
    ReadableStream: (value) => {
      if (!(value instanceof global.ReadableStream))
        return false;
      if (value.locked) {
        throw new SerializationError("ReadableStream is locked and cannot be passed across a workflow boundary.", {
          hint: "Pass the stream before calling .getReader() / .pipeThrough() / .pipeTo(), or tee it with .tee() and pass one of the branches."
        });
      }
      let name = value[STREAM_NAME_SYMBOL];
      let type = value[STREAM_TYPE_SYMBOL];
      let framing = value[STREAM_FRAMING_SYMBOL];
      if (!name) {
        const streamId = (global[STABLE_ULID] || defaultUlid)();
        name = `strm_${streamId}`;
        type = getStreamType(value);
        framing = type === "bytes" && framedByteStreams ? "framed-v1" : framing;
        const writable = new WorkflowServerWritableStream(runId, name, runReadyBarrier);
        if (type === "bytes") {
          if (framing === "framed-v1") {
            pushPipeOp(ops, value.pipeThrough(getByteFramingStream()).pipeTo(writable));
          } else {
            pushPipeOp(ops, value.pipeTo(writable));
          }
        } else {
          pushPipeOp(ops, value.pipeThrough(getSerializeStream(getStepReducers(global, ops, runId, cryptoKey, framedByteStreams, runReadyBarrier, readbackOps, framedAbortStreams), cryptoKey)).pipeTo(writable));
        }
      }
      const s = { name };
      if (type)
        s.type = type;
      if (framing)
        s.framing = framing;
      return s;
    },
    WritableStream: (value) => {
      if (!(value instanceof global.WritableStream))
        return false;
      let name = value[STREAM_NAME_SYMBOL];
      const foreignRunId = value[STREAM_SERVER_RUN_ID_SYMBOL];
      if (!name) {
        const streamId = (global[STABLE_ULID] || defaultUlid)();
        name = `strm_${streamId}`;
        pushPipeOp(readbackOps, new WorkflowServerReadableStream(runId, name).pipeThrough(getDeserializeStream(getStepRevivers(global, readbackOps, runId, cryptoKey), cryptoKey)).pipeTo(value));
      }
      const s = { name };
      if (typeof foreignRunId === "string")
        s.runId = foreignRunId;
      const foreignPublicKey = value[STREAM_SERVER_PUBLIC_KEY_SYMBOL];
      if (typeof foreignPublicKey === "string") {
        s.encryptionPublicKey = foreignPublicKey;
      }
      const foreignDeploymentId = value[STREAM_SERVER_DEPLOYMENT_ID_SYMBOL];
      if (typeof foreignDeploymentId === "string") {
        s.deploymentId = foreignDeploymentId;
      }
      return s;
    },
    AbortController: (value) => {
      if (!global.AbortController || typeof global.AbortController !== "function" || !(value instanceof global.AbortController))
        return false;
      return reduceAbortWithListener(value.signal, value, global, ops, runId, cryptoKey, framedAbortStreams);
    },
    AbortSignal: (value) => {
      if (!global.AbortSignal || typeof global.AbortSignal !== "function" || !(value instanceof global.AbortSignal))
        return false;
      return reduceAbortWithListener(value, value, global, ops, runId, cryptoKey, framedAbortStreams);
    }
  };
}
function cancelAbortReaders(...values) {
  const visited = /* @__PURE__ */ new WeakSet();
  function cancelIfPresent(val) {
    const cancel = val[ABORT_READER_CANCEL];
    if (cancel && !cancel.signal.aborted) {
      cancel.abort();
    }
  }
  function walk(val) {
    if (val == null || typeof val !== "object")
      return;
    if (visited.has(val))
      return;
    visited.add(val);
    if (val instanceof AbortController) {
      cancelIfPresent(val);
      cancelIfPresent(val.signal);
      return;
    }
    if (val instanceof AbortSignal) {
      cancelIfPresent(val);
      return;
    }
    if (Array.isArray(val)) {
      for (const item of val)
        walk(item);
      return;
    }
    if (val instanceof Map) {
      for (const v of val.values())
        walk(v);
      return;
    }
    if (val instanceof Set) {
      for (const v of val)
        walk(v);
      return;
    }
    if (typeof Request !== "undefined" && val instanceof Request) {
      walk(val.signal);
      return;
    }
    for (const v of Object.values(val))
      walk(v);
  }
  for (const v of values)
    walk(v);
}
function setupAbortStreamReader(controller, runId, streamName, ops) {
  const readerCancel = new AbortController();
  ops.push((async () => {
    let reader;
    try {
      const readable = new WorkflowServerReadableStream(runId, streamName);
      reader = readable.getReader();
      const ctxForKey = contextStorage.getStore();
      let decoded;
      const decodePacket = async (packet) => {
        decoded = await hydrateStepArguments(packet, runId, ctxForKey?.encryptionKey);
      };
      const result = await Promise.race([
        readAbortStreamPacket(reader, decodePacket),
        new Promise((resolve) => {
          if (readerCancel.signal.aborted) {
            resolve(void 0);
            return;
          }
          readerCancel.signal.addEventListener("abort", () => resolve(void 0), { once: true });
        })
      ]);
      if (result) {
        try {
          if (decoded === void 0)
            await decodePacket(result);
          controller.abort(decoded?.reason);
        } catch {
          controller.abort();
        }
      }
    } catch {
    } finally {
      void reader?.cancel().catch(() => {
      });
    }
  })());
  return readerCancel;
}
function tagAbortPair(controller, value, readerCancel) {
  const taggedController = controller;
  const taggedSignal = controller.signal;
  taggedController[ABORT_STREAM_NAME] = value.streamName;
  taggedController[ABORT_HOOK_TOKEN] = value.hookToken;
  taggedSignal[ABORT_STREAM_NAME] = value.streamName;
  taggedSignal[ABORT_HOOK_TOKEN] = value.hookToken;
  if (readerCancel) {
    taggedController[ABORT_READER_CANCEL] = readerCancel;
    taggedSignal[ABORT_READER_CANCEL] = readerCancel;
  }
}
function copyAbortInternals(src, dest) {
  const s = src;
  const d = dest;
  if (s[ABORT_STREAM_NAME] !== void 0) {
    d[ABORT_STREAM_NAME] = s[ABORT_STREAM_NAME];
  }
  if (s[ABORT_HOOK_TOKEN] !== void 0) {
    d[ABORT_HOOK_TOKEN] = s[ABORT_HOOK_TOKEN];
  }
  if (s[ABORT_READER_CANCEL] !== void 0) {
    d[ABORT_READER_CANCEL] = s[ABORT_READER_CANCEL];
  }
}
function reviveAbortController(value, ops, runId) {
  const controller = new AbortController();
  if (value.aborted) {
    tagAbortPair(controller, value);
    controller.abort(value.reason);
  } else if (value.streamName) {
    const readerCancel = setupAbortStreamReader(controller, runId, value.streamName, ops);
    tagAbortPair(controller, value, readerCancel);
  } else {
    tagAbortPair(controller, value);
  }
  const originalAbort = controller.abort.bind(controller);
  controller.abort = (reason) => {
    if (controller.signal.aborted)
      return;
    originalAbort(reason);
    const ctx = contextStorage.getStore();
    if (ctx) {
      ctx.ops.push((async () => {
        try {
          const payload = await dehydrateStepArguments({ aborted: true, reason }, ctx.workflowMetadata.workflowRunId, ctx.encryptionKey);
          const writable = new WorkflowServerWritableStream(ctx.workflowMetadata.workflowRunId, value.streamName);
          const writer = writable.getWriter();
          await writer.write(frameAbortStreamPayload(payload));
          await writer.close();
        } catch {
        }
      })());
      if (value.hookToken) {
        const hookResume = (async () => {
          try {
            const { resumeHook } = await import("./resume-hook-4YRIPIUA.mjs");
            await resumeHook(value.hookToken, {
              aborted: true,
              reason
            });
          } catch {
          }
        })();
        ctx.preCompletionOps.push(hookResume);
      }
    }
  };
  return controller;
}
function reviveAbortSignal(value, ops, runId) {
  const controller = new AbortController();
  if (value.aborted) {
    tagAbortPair(controller, value);
    controller.abort(value.reason);
  } else if (value.streamName) {
    const readerCancel = setupAbortStreamReader(controller, runId, value.streamName, ops);
    tagAbortPair(controller, value, readerCancel);
  } else {
    tagAbortPair(controller, value);
  }
  return controller.signal;
}
function getCommonRevivers2(global = globalThis) {
  return {
    ...getClassRevivers(global),
    ...getCommonRevivers(global)
  };
}
async function getForwardedWritableEncryptionKey(runId, deploymentId, encryptionPublicKey) {
  const ownerPublicKey = decodeRunPublicKey(encryptionPublicKey);
  if (ownerPublicKey)
    return sealTo(ownerPublicKey);
  const world = await getWorldLazy();
  if (!world.getEncryptionKeyForRun)
    return void 0;
  const ownerDeploymentId = deploymentId ?? (await world.runs.get(runId, { resolveData: "none" })).deploymentId;
  const rawKey = await world.getEncryptionKeyForRun(runId, {
    deploymentId: ownerDeploymentId
  });
  return rawKey ? await importKey(rawKey, ["encrypt"]) : void 0;
}
function lazyForwardedWritableEncryptionKey(runId, deploymentId, encryptionPublicKey) {
  let keyPromise;
  return () => {
    keyPromise ??= getForwardedWritableEncryptionKey(runId, deploymentId, encryptionPublicKey);
    return keyPromise;
  };
}
function tagForwardedWritableTarget(writable, { deploymentId, encryptionPublicKey }) {
  if (typeof deploymentId === "string") {
    Object.defineProperty(writable, STREAM_SERVER_DEPLOYMENT_ID_SYMBOL, {
      value: deploymentId,
      writable: false
    });
  }
  if (typeof encryptionPublicKey === "string") {
    Object.defineProperty(writable, STREAM_SERVER_PUBLIC_KEY_SYMBOL, {
      value: encryptionPublicKey,
      writable: false
    });
  }
}
function createForwardedWritable({ global, ops, runId, name, key, deploymentId, encryptionPublicKey, runReadyBarrier }) {
  const serialize3 = getSerializeStream(getExternalReducers(global, ops, runId, key), key);
  const serverWritable = new WorkflowServerWritableStream(runId, name, runReadyBarrier);
  const state = createFlushableState();
  ops.push(state.promise);
  flushablePipe(serialize3.readable, serverWritable, state).catch(() => {
  });
  pollWritableLock(serialize3.writable, state);
  Object.defineProperty(serialize3.writable, STREAM_NAME_SYMBOL, {
    value: name,
    writable: false
  });
  Object.defineProperty(serialize3.writable, STREAM_SERVER_RUN_ID_SYMBOL, {
    value: runId,
    writable: false
  });
  tagForwardedWritableTarget(serialize3.writable, {
    deploymentId,
    encryptionPublicKey
  });
  return serialize3.writable;
}
function getRunReadableStream(global, ops, runId, name, startIndex, cryptoKey) {
  return getLazyReadableStream((onReadableState) => getExternalRevivers(global, ops, runId, cryptoKey, {
    onReadableState
  }).ReadableStream({ name, startIndex }));
}
function getLazyReadableStream(reviveReadable, onReadableState) {
  let reader;
  let lockState;
  let lockPollingStarted = false;
  let userReadable;
  userReadable = new ReadableStream(
    {
      async pull(controller) {
        try {
          if (!reader) {
            const stream = reviveReadable((state) => {
              lockState = state;
            });
            reader = stream.getReader();
            if (lockState && !lockPollingStarted) {
              lockPollingStarted = true;
              if (onReadableState)
                onReadableState(lockState);
              else
                pollReadableLock(userReadable, lockState);
            }
          }
          const result = await reader.read();
          if (result.done)
            controller.close();
          else
            controller.enqueue(result.value);
        } catch (error) {
          controller.error(error);
        }
      },
      async cancel(reason) {
        await reader?.cancel(reason).catch(() => {
        });
      }
    },
    // A positive default high-water mark would run pull at construction to
    // fill the queue, turning an unread Run.getReadable() into I/O.
    { highWaterMark: 0 }
  );
  return userReadable;
}
function getExternalRevivers(global = globalThis, ops, runId, cryptoKey, options) {
  function reviveReadableStream(value, onReadableState = options?.onReadableState) {
    if (value.type === "bytes") {
      const readable2 = new WorkflowServerReadableStream(runId, value.name, value.startIndex);
      const state2 = createFlushableState();
      ops.push(state2.promise);
      const { readable: userReadable, writable } = value.framing === "framed-v1" ? getByteUnframingStream() : new global.TransformStream();
      flushablePipe(readable2, writable, state2).catch(() => {
      });
      if (onReadableState)
        onReadableState(state2);
      else
        pollReadableLock(userReadable, state2);
      return userReadable;
    }
    let keyPromise;
    const resolveKey = () => {
      keyPromise ??= resolveEncryptionKey(cryptoKey);
      return keyPromise;
    };
    const readable = createReconnectingFramedStream(runId, value.name, value.startIndex, resolveKey);
    const transform = getDeserializeStream(getExternalRevivers(global, ops, runId, resolveKey, {
      lazyStreams: options?.lazyStreams,
      liveAbortSignals: options?.liveAbortSignals
    }), resolveKey);
    const state = createFlushableState();
    ops.push(state.promise);
    flushablePipe(readable, transform.writable, state).catch(() => {
    });
    if (onReadableState)
      onReadableState(state);
    else
      pollReadableLock(transform.readable, state);
    return transform.readable;
  }
  function reviveAbortSnapshot(value) {
    const controller = new AbortController();
    if (value.aborted)
      controller.abort(value.reason);
    return controller;
  }
  return {
    ...getCommonRevivers2(global),
    // StepFunction should not be returned from workflows to clients
    StepFunction: () => {
      throw new SerializationError("Step functions cannot be deserialized in client context. Step functions should not be returned from workflows.", {
        hint: "A step function reference reached the client. Return a serializable value (e.g. the step result) instead of the step itself."
      });
    },
    WorkflowFunction: (value) => Object.assign(() => {
      throw new SerializationError("Workflow functions cannot be called directly. Use start() to invoke them.", {
        hint: "Wrap the workflow with `start(workflowFn, { ... })` from `workflow` to begin a run instead of invoking it like a normal function."
      });
    }, { workflowId: value.workflowId }),
    Request: (value) => {
      const init = {
        method: value.method,
        headers: new global.Headers(value.headers),
        body: value.body,
        duplex: value.duplex
      };
      if (value.signal)
        init.signal = value.signal;
      const request = new global.Request(value.url, init);
      if (value.signal)
        copyAbortInternals(value.signal, request.signal);
      return request;
    },
    Response: (value) => {
      return new global.Response(value.body, {
        status: value.status,
        statusText: value.statusText,
        headers: new global.Headers(value.headers)
      });
    },
    ReadableStream: (value) => {
      if ("bodyInit" in value) {
        const bodyInit = value.bodyInit;
        const response = new global.Response(bodyInit);
        return response.body;
      }
      return options?.lazyStreams ? getLazyReadableStream((onReadableState) => reviveReadableStream(value, onReadableState), options.onReadableState) : reviveReadableStream(value);
    },
    WritableStream: (value) => {
      const targetRunId = typeof value.runId === "string" ? value.runId : runId;
      const targetKey = targetRunId === runId ? cryptoKey : lazyForwardedWritableEncryptionKey(targetRunId, value.deploymentId, value.encryptionPublicKey);
      return createForwardedWritable({
        global,
        ops,
        runId: targetRunId,
        name: value.name,
        key: targetKey,
        deploymentId: value.deploymentId,
        encryptionPublicKey: value.encryptionPublicKey
      });
    },
    AbortController: (value) => options?.liveAbortSignals === false ? reviveAbortSnapshot(value) : reviveAbortController(value, ops, runId),
    AbortSignal: (value) => options?.liveAbortSignals === false ? reviveAbortSnapshot(value).signal : reviveAbortSignal(value, ops, runId)
  };
}
function getWorkflowRevivers(global = globalThis) {
  return {
    ...getCommonRevivers2(global),
    // StepFunction reviver for workflow context - uses the modular reviver
    // which calls WORKFLOW_USE_STEP from global to reconstruct step proxies
    ...getStepFunctionReviver(global),
    Request: (value) => {
      Object.setPrototypeOf(value, global.Request.prototype);
      const responseWritable = value.responseWritable;
      if (responseWritable) {
        value[WEBHOOK_RESPONSE_WRITABLE] = responseWritable;
        delete value.responseWritable;
        value.respondWith = () => {
          throw new SerializationError("`respondWith()` must be called from within a step function.", {
            hint: 'Move the `respondWith(...)` call inside a `"use step"` function \u2014 it cannot be invoked from a workflow context.'
          });
        };
      }
      return value;
    },
    // Workflow function reviver for workflow context: returns a function-like
    // object with .workflowId that mimics what the SWC compiler produces,
    WorkflowFunction: (value) => Object.assign(() => {
      throw new SerializationError("Workflow functions cannot be called directly. Use start() to invoke them.", {
        hint: "Wrap the workflow with `start(workflowFn, { ... })` from `workflow` to begin a run instead of invoking it like a normal function."
      });
    }, { workflowId: value.workflowId }),
    Response: (value) => {
      Object.setPrototypeOf(value, global.Response.prototype);
      return value;
    },
    ReadableStream: (value) => {
      if ("bodyInit" in value) {
        return Object.create(global.ReadableStream.prototype, {
          [BODY_INIT_SYMBOL]: {
            value: value.bodyInit,
            writable: false
          }
        });
      }
      return Object.create(global.ReadableStream.prototype, {
        [STREAM_NAME_SYMBOL]: {
          value: value.name,
          writable: false
        },
        [STREAM_TYPE_SYMBOL]: {
          value: value.type,
          writable: false
        },
        // Carry the wire-framing decision through the workflow VM so
        // that when the handle is later passed to a step (which reads
        // the actual bytes from the server) we know whether to unframe.
        // Defaults to undefined for streams whose serialized ref didn't
        // carry the field; those are treated as legacy raw bytes.
        [STREAM_FRAMING_SYMBOL]: {
          value: value.framing,
          writable: false
        }
      });
    },
    WritableStream: (value) => {
      const descriptor = {
        [STREAM_NAME_SYMBOL]: {
          value: value.name,
          writable: false
        }
      };
      if (typeof value.runId === "string") {
        descriptor[STREAM_SERVER_RUN_ID_SYMBOL] = {
          value: value.runId,
          writable: false
        };
      }
      if (typeof value.deploymentId === "string") {
        descriptor[STREAM_SERVER_DEPLOYMENT_ID_SYMBOL] = {
          value: value.deploymentId,
          writable: false
        };
      }
      if (typeof value.encryptionPublicKey === "string") {
        descriptor[STREAM_SERVER_PUBLIC_KEY_SYMBOL] = {
          value: value.encryptionPublicKey,
          writable: false
        };
      }
      return Object.create(global.WritableStream.prototype, descriptor);
    },
    // AbortController/AbortSignal revived inside the workflow VM. Use the
    // real WorkflowAbortSignal class so addEventListener('abort', fn) actually
    // fires when the signal aborts (the previous no-op stub silently dropped
    // listener registrations, a silent correctness bug for natural patterns
    // like `signal.addEventListener('abort', fn)` after receiving a deserialized
    // signal). The signal does not own a hook subscription here; abort state
    // is delivered via the existing replay machinery on the source side.
    AbortController: (value) => {
      const signal = new WorkflowAbortSignal(value.streamName, value.hookToken);
      if (value.aborted)
        signal._setAborted(value.reason);
      return {
        [ABORT_STREAM_NAME]: value.streamName,
        [ABORT_HOOK_TOKEN]: value.hookToken,
        signal,
        abort: () => {
        }
      };
    },
    AbortSignal: (value) => {
      const signal = new WorkflowAbortSignal(value.streamName, value.hookToken);
      if (value.aborted)
        signal._setAborted(value.reason);
      return signal;
    }
  };
}
function getStepRevivers(global = globalThis, ops, runId, cryptoKey, deploymentId, streamStates, runReadyBarrier) {
  return {
    ...getCommonRevivers2(global),
    // StepFunction reviver for step context - returns raw step function
    // with closure variable support via AsyncLocalStorage.
    //
    // Handles four independent flags from the serialized payload:
    //   - `closureVars`: invoke the body inside an AsyncLocalStorage frame
    //     so the SWC-emitted `WORKFLOW_STEP_CONTEXT_STORAGE` IIFE in the
    //     hoisted body can pull the closure variables back out.
    //   - `boundThis`:   a `this` value captured by
    //     `useStep(...).bind(this)` in the workflow bundle (lexical-`this`
    //     arrow steps). The wrapper invokes the body via
    //     `stepFn.apply(boundThis, args)` so the body sees the same
    //     `this` it would have had in the workflow bundle. Property
    //     presence, not truthiness, is significant because
    //     `bind(null)` and `bind(undefined)` are both legal and should
    //     round-trip faithfully.
    //   - `boundArgs`:   prefilled args from
    //     `useStep(...).bind(thisArg, x, y)`. Prepended to the call args
    //     so partial application survives serialization.
    StepFunction: (value) => {
      const stepId = value.stepId;
      const closureVars = value.closureVars;
      const hasBoundThis = "boundThis" in value;
      const boundThis = hasBoundThis ? value.boundThis : void 0;
      const boundArgs = Array.isArray(value.boundArgs) ? value.boundArgs : [];
      const stepFn = getStepFunction(stepId);
      if (!stepFn) {
        throw new SerializationError(`Step function "${stepId}" not found. Make sure the step function is registered.`, {
          hint: "Make sure the step file is included in your build (i.e. it is listed in the workflow manifest), and that the SWC plugin is configured for the file."
        });
      }
      if (!closureVars && !hasBoundThis && boundArgs.length === 0) {
        return stepFn;
      }
      const wrappedStepFn = function(...args) {
        const callThis = hasBoundThis ? boundThis : this;
        const callArgs = boundArgs.length > 0 ? [...boundArgs, ...args] : args;
        if (closureVars) {
          const currentContext = contextStorage.getStore();
          if (!currentContext) {
            throw new WorkflowRuntimeError("Cannot call step function with closure variables outside step context");
          }
          const newContext = {
            ...currentContext,
            closureVars
          };
          return contextStorage.run(newContext, () => stepFn.apply(callThis, callArgs));
        }
        return stepFn.apply(callThis, callArgs);
      };
      Object.defineProperty(wrappedStepFn, "name", {
        value: stepFn.name
      });
      Object.defineProperty(wrappedStepFn, "stepId", {
        value: stepId,
        writable: false,
        enumerable: false,
        configurable: false
      });
      if (stepFn.maxRetries !== void 0) {
        wrappedStepFn.maxRetries = stepFn.maxRetries;
      }
      return wrappedStepFn;
    },
    WorkflowFunction: (value) => Object.assign(() => {
      throw new SerializationError("Workflow functions cannot be called directly. Use start() to invoke them.", {
        hint: "Wrap the workflow with `start(workflowFn, { ... })` from `workflow` to begin a run instead of invoking it like a normal function."
      });
    }, { workflowId: value.workflowId }),
    Request: (value) => {
      const responseWritable = value.responseWritable;
      const init = {
        method: value.method,
        headers: new global.Headers(value.headers),
        body: value.body,
        duplex: value.duplex
      };
      if (value.signal)
        init.signal = value.signal;
      const request = new global.Request(value.url, init);
      if (value.signal)
        copyAbortInternals(value.signal, request.signal);
      if (responseWritable) {
        request.respondWith = async (response) => {
          const writer = responseWritable.getWriter();
          await writer.write(response);
          await writer.close();
        };
      }
      return request;
    },
    Response: (value) => {
      return new global.Response(value.body, {
        status: value.status,
        statusText: value.statusText,
        headers: new global.Headers(value.headers)
      });
    },
    ReadableStream: (value) => {
      if ("bodyInit" in value) {
        const bodyInit = value.bodyInit;
        const response = new global.Response(bodyInit);
        return response.body;
      }
      const readable = new WorkflowServerReadableStream(runId, value.name);
      if (value.type === "bytes") {
        const state = createFlushableState();
        ops.push(state.promise);
        const { readable: userReadable, writable } = value.framing === "framed-v1" ? getByteUnframingStream() : new global.TransformStream();
        flushablePipe(readable, writable, state).catch(() => {
        });
        pollReadableLock(userReadable, state);
        return userReadable;
      } else {
        const transform = getDeserializeStream(getStepRevivers(global, ops, runId, cryptoKey, deploymentId, streamStates, runReadyBarrier), cryptoKey);
        const state = createFlushableState();
        ops.push(state.promise);
        flushablePipe(readable, transform.writable, state).catch(() => {
        });
        pollReadableLock(transform.readable, state);
        return transform.readable;
      }
    },
    WritableStream: (value) => {
      const targetRunId = typeof value.runId === "string" ? value.runId : runId;
      const targetDeploymentId = typeof value.deploymentId === "string" ? value.deploymentId : targetRunId === runId ? deploymentId : void 0;
      const targetKey = targetRunId === runId ? cryptoKey : lazyForwardedWritableEncryptionKey(targetRunId, targetDeploymentId, value.encryptionPublicKey);
      const targetRunReady = targetRunId === runId ? runReadyBarrier : void 0;
      const serialize3 = getSerializeStream(getStepReducers(global, ops, targetRunId, targetKey, false, targetRunReady), targetKey);
      const serverWritable = new WorkflowServerWritableStream(targetRunId, value.name, targetRunReady);
      const state = createFlushableState();
      state.deferReleaseSettlement = streamStates !== void 0;
      streamStates?.push(state);
      ops.push(state.promise);
      flushablePipe(serialize3.readable, serverWritable, state).catch(() => {
      });
      const writable = trackFlushableWritable(serialize3.writable, state, global.WritableStream);
      pollWritableLock(writable, state);
      Object.defineProperty(writable, STREAM_NAME_SYMBOL, {
        value: value.name,
        writable: false
      });
      Object.defineProperty(writable, STREAM_SERVER_RUN_ID_SYMBOL, {
        value: targetRunId,
        writable: false
      });
      if (targetDeploymentId) {
        Object.defineProperty(writable, STREAM_SERVER_DEPLOYMENT_ID_SYMBOL, {
          value: targetDeploymentId,
          writable: false
        });
      }
      if (typeof value.encryptionPublicKey !== "string" && targetRunId === runId && isRunPayloadKeys(cryptoKey)) {
        Object.defineProperty(writable, STREAM_SERVER_PUBLIC_KEY_SYMBOL, {
          value: bytesToBase64(cryptoKey.keyPair.publicKey),
          writable: false
        });
      }
      if (typeof value.encryptionPublicKey === "string") {
        Object.defineProperty(writable, STREAM_SERVER_PUBLIC_KEY_SYMBOL, {
          value: value.encryptionPublicKey,
          writable: false
        });
      }
      return writable;
    },
    AbortController: (value) => reviveAbortController(value, ops, runId),
    AbortSignal: (value) => reviveAbortSignal(value, ops, runId)
  };
}
async function maybeEncrypt(data, key) {
  return await encrypt2(data, key);
}
async function maybeDecrypt(data, key) {
  return decrypt2(data, key);
}
var prepareReplayPayload = async (value, key) => {
  const compressionStats = {};
  const prepared = await decompress(await decrypt2(value, key), compressionStats);
  await recordCompression(compressionStats, "deserialize");
  return { data: prepared };
};
function deserializePreparedReplayPayload(prepared, global = globalThis, extraRevivers = {}) {
  return deserialize3(prepared.data, {
    global,
    extraRevivers: {
      ...getStreamAndRequestRevivers(getWorkflowRevivers(global)),
      ...extraRevivers
    }
  });
}
function deserializePreparedStepError(prepared, global = globalThis, extraRevivers = {}) {
  const { data } = prepared;
  if (!(data instanceof Uint8Array)) {
    return unflatten(data, {
      ...getWorkflowRevivers(global),
      ...extraRevivers
    });
  }
  const { format, payload } = decodeFormatPrefix(data);
  if (format === SerializationFormat.DEVALUE_V1) {
    const str = new TextDecoder().decode(payload);
    return parse(str, {
      ...getWorkflowRevivers(global),
      ...extraRevivers
    });
  }
  throw new Error(`Unsupported serialization format: ${format}`);
}
async function dehydrateWorkflowArguments(value, runId, key, ops = [], global = globalThis, v1Compat = false, framedByteStreams = false, compression = false, readbackOps = ops, framedAbortStreams = false, streamStartGate) {
  if (v1Compat) {
    const str = stringify(value, getExternalReducers(global, ops, runId, key, framedByteStreams, void 0, readbackOps, framedAbortStreams, streamStartGate));
    return revive(str);
  }
  try {
    const compressionStats = {};
    const result = await serialize(value, key, {
      global,
      // A run's input is read outside this run's log (by the new run before it
      // replays, and by the dashboard), so frozen state values are written
      // whole rather than as references to versions only this run holds.
      stateContext: StateContext.standalone(),
      extraReducers: getStreamAndRequestReducers(getExternalReducers(global, ops, runId, key, framedByteStreams, void 0, readbackOps, framedAbortStreams, streamStartGate)),
      compression,
      compressionStats
    });
    await recordCompression(compressionStats, "serialize");
    return result;
  } catch (error) {
    const cause = unwrapSerializationCause(error);
    const { message, hint: hint2 } = formatSerializationError("workflow arguments", cause);
    throw new SerializationError(message, { hint: hint2, cause });
  }
}
async function hydrateWorkflowArguments(value, _runId, key, global = globalThis, extraRevivers = {}, prepared) {
  return deserializePreparedReplayPayload(prepared ?? await prepareReplayPayload(value, key), global, extraRevivers);
}
async function dehydrateWorkflowReturnValue(value, _runId, key, global = globalThis, v1Compat = false, compression = false, guestCodeStatsOut) {
  if (v1Compat) {
    const str = stringify(value, getWorkflowReducers(global));
    return revive(str);
  }
  try {
    const compressionStats = {};
    const guestCodeStats = guestCodeStatsOut ?? {
      executions: []
    };
    const result = await serialize2(value, key, {
      global,
      // Read by `run.returnValue` without this run's log, so frozen state
      // values are written whole rather than as references.
      stateContext: StateContext.standalone(),
      extraReducers: getStreamAndRequestReducers(getWorkflowReducers(global)),
      compression,
      compressionStats,
      guestCodeStats
    });
    await recordCompression(compressionStats, "serialize");
    await recordGuestCodeExecutions(guestCodeStats);
    return result;
  } catch (error) {
    const cause = unwrapSerializationCause(error);
    const { message, hint: hint2 } = formatSerializationError("workflow return value", cause);
    throw new SerializationError(message, { hint: hint2, cause });
  }
}
async function hydrateWorkflowReturnValue(value, runId, key, ops = [], global = globalThis, extraRevivers = {}) {
  const compressionStats = {};
  const result = await deserialize(value, key, {
    global,
    extraRevivers: {
      ...getStreamAndRequestRevivers(getExternalRevivers(global, ops, runId, key)),
      ...extraRevivers
    },
    compressionStats
  });
  await recordCompression(compressionStats, "deserialize");
  return result;
}
async function dehydrateStepArguments(value, _runId, key, global = globalThis, v1Compat = false, compression = false, guestCodeStatsOut) {
  if (v1Compat) {
    const str = stringify(value, getWorkflowReducers(global));
    return revive(str);
  }
  try {
    const compressionStats = {};
    const guestCodeStats = guestCodeStatsOut ?? {
      executions: []
    };
    const envelope = stateContextForGlobal(global) !== void 0 ? markedStepInvocation(value) : void 0;
    const result = await serialize2(envelope ?? value, key, {
      global,
      stateInput: true,
      extraReducers: getStreamAndRequestReducers(getWorkflowReducers(global)),
      compression,
      compressionStats,
      guestCodeStats
    });
    bindStateContextData(result, stateContextForGlobal(global));
    await recordCompression(compressionStats, "serialize");
    await recordGuestCodeExecutions(guestCodeStats);
    return result;
  } catch (error) {
    const cause = unwrapSerializationCause(error);
    const { message, hint: hint2 } = formatSerializationError("step arguments", cause);
    throw new SerializationError(message, { hint: hint2, cause });
  }
}
function markedStepInvocation(value) {
  if (value === null || typeof value !== "object" || Array.isArray(value))
    return void 0;
  const keys = ["args", "closureVars", "thisVal"];
  const out = {};
  for (const key of Object.keys(value)) {
    if (!keys.includes(key))
      return void 0;
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (descriptor === void 0 || !("value" in descriptor))
      return void 0;
    out[key] = descriptor.value;
  }
  if (!("args" in out))
    return void 0;
  out[STATE_REFS_FIELD] = 1;
  return out;
}
async function hydrateStepArguments(value, runId, key, ops = [], global = globalThis, extraRevivers = {}, deploymentId, streamStates, runReadyBarrier, stateContext) {
  const compressionStats = {};
  const options = {
    global,
    stateContext: stateContext ?? stateContextForData(value),
    stateInput: true,
    recoverStateContext: (data) => recoverStateContext(runId, key, data),
    extraRevivers: {
      ...getStreamAndRequestRevivers(getStepRevivers(global, ops, runId, key, deploymentId, streamStates, runReadyBarrier)),
      ...extraRevivers
    },
    compressionStats
  };
  const result = await deserialize2(value, key, options);
  const outputContext = (options.stateContext ?? new StateContext()).forStep();
  if (result?.[STATE_REFS_FIELD] !== 1)
    outputContext.writesRecords = false;
  bindStateContextData(result, outputContext);
  await recordCompression(compressionStats, "deserialize");
  return result;
}
async function dehydrateStepReturnValue(value, runId, key, ops = [], global = globalThis, v1Compat = false, framedByteStreams = false, compression = false, runReadyBarrier, readbackOps = ops, framedAbortStreams = false, stateContext) {
  if (v1Compat) {
    const str = stringify(value, getStepReducers(global, ops, runId, key, framedByteStreams, runReadyBarrier, readbackOps, framedAbortStreams));
    return revive(str);
  }
  try {
    const compressionStats = {};
    const result = await serialize2(value, key, {
      global,
      stateContext,
      extraReducers: getStreamAndRequestReducers(getStepReducers(global, ops, runId, key, framedByteStreams, runReadyBarrier, readbackOps, framedAbortStreams)),
      compression,
      compressionStats
    });
    await recordCompression(compressionStats, "serialize");
    return result;
  } catch (error) {
    const cause = unwrapSerializationCause(error);
    const { message, hint: hint2 } = formatSerializationError("step return value", cause);
    throw new SerializationError(message, { hint: hint2, cause });
  }
}
async function dehydrateStepError(value, runId, key, ops = [], global = globalThis, compression = false) {
  try {
    const str = stringify(value, getStepReducers(global, ops, runId, key));
    const payload = new TextEncoder().encode(str);
    const serialized = encodeWithFormatPrefix(SerializationFormat.DEVALUE_V1, payload);
    const compressionStats = {};
    const compressed = await compress(serialized, compression, compressionStats);
    const encrypted = await maybeEncrypt(compressed, key);
    await recordCompression(compressionStats, "serialize");
    return encrypted;
  } catch (error) {
    const cause = unwrapSerializationCause(error);
    const { message, hint: hint2 } = formatSerializationError("step error", cause);
    throw new SerializationError(message, { hint: hint2, cause });
  }
}
async function hydrateStepError(value, _runId, key, global = globalThis, extraRevivers = {}, prepared) {
  return deserializePreparedStepError(prepared ?? await prepareReplayPayload(value, key), global, extraRevivers);
}
async function dehydrateDynamicWorkflowCode(code2, key, compression = false) {
  try {
    const payload = new TextEncoder().encode(stringify(code2));
    const serialized = encodeWithFormatPrefix(SerializationFormat.DEVALUE_V1, payload);
    const compressionStats = {};
    const compressed = await compress(serialized, compression, compressionStats);
    const encrypted = await maybeEncrypt(compressed, key);
    await recordCompression(compressionStats, "serialize");
    return encrypted;
  } catch (error) {
    const cause = unwrapSerializationCause(error);
    const { message, hint: hint2 } = formatSerializationError("dynamic workflow code", cause);
    throw new SerializationError(message, { hint: hint2, cause });
  }
}
async function hydrateDynamicWorkflowCode(value, key, options = {}) {
  if (key !== void 0 || options.encryptionRequired === true) {
    const envelope = peekFormatPrefix(value);
    if (envelope !== SerializationFormat.ENCRYPTED) {
      throw new SerializationError(`Dynamic workflow code must be encrypted with the run's key ("${SerializationFormat.ENCRYPTED}"), but the stored payload is ${envelope ? `"${envelope}"` : "not a recognized format"}.`);
    }
  }
  const compressionStats = {};
  const decrypted = await decompress(await decrypt2(value, key), compressionStats);
  await recordCompression(compressionStats, "deserialize");
  if (!(decrypted instanceof Uint8Array)) {
    throw new SerializationError("Dynamic workflow code did not decode to binary data.");
  }
  const { format, payload } = decodeFormatPrefix(decrypted);
  if (format !== SerializationFormat.DEVALUE_V1) {
    throw new SerializationError(`Unsupported serialization format for dynamic workflow code: ${format}`);
  }
  let code2;
  try {
    code2 = parse(new TextDecoder().decode(payload));
  } catch (cause) {
    throw new SerializationError("Dynamic workflow code payload is not valid devalue.", { cause });
  }
  if (typeof code2 !== "string") {
    throw new SerializationError(`Dynamic workflow code decoded to ${typeof code2}, expected a string.`);
  }
  return code2;
}
async function dehydrateRunError(value, _runId, key, global = globalThis, compression = false) {
  try {
    const str = stringify(value, getWorkflowReducers(global));
    const payload = new TextEncoder().encode(str);
    const serialized = encodeWithFormatPrefix(SerializationFormat.DEVALUE_V1, payload);
    const compressionStats = {};
    const compressed = await compress(serialized, compression, compressionStats);
    const encrypted = await maybeEncrypt(compressed, key);
    await recordCompression(compressionStats, "serialize");
    return encrypted;
  } catch (error) {
    const cause = unwrapSerializationCause(error);
    const { message, hint: hint2 } = formatSerializationError("run error", cause);
    throw new SerializationError(message, { hint: hint2, cause });
  }
}
async function hydrateRunError(value, runId, key, ops = [], global = globalThis, extraRevivers = {}, options) {
  const compressionStats = {};
  const decrypted = await decompress(await decrypt2(value, key), compressionStats);
  await recordCompression(compressionStats, "deserialize");
  if (!(decrypted instanceof Uint8Array)) {
    return unflatten(decrypted, {
      ...getExternalRevivers(global, ops, runId, key, options),
      ...extraRevivers
    });
  }
  const { format, payload } = decodeFormatPrefix(decrypted);
  if (format === SerializationFormat.DEVALUE_V1) {
    const str = new TextDecoder().decode(payload);
    return parse(str, {
      ...getExternalRevivers(global, ops, runId, key, options),
      ...extraRevivers
    });
  }
  throw new Error(`Unsupported serialization format: ${format}`);
}
async function hydrateStepReturnValue(value, _runId, key, global = globalThis, extraRevivers = {}, prepared) {
  return deserializePreparedReplayPayload(prepared ?? await prepareReplayPayload(value, key), global, extraRevivers);
}
var STREAM_AND_REQUEST_KEYS = [
  "ReadableStream",
  "WritableStream",
  "Request",
  "Response",
  "StepFunction",
  // Wire AbortController/AbortSignal through the client serialization path so
  // signals reachable via Request.signal (or as direct arguments) get their
  // dedicated reducer. Without this, devalue falls back to its arbitrary-POJO
  // path and fails for any signal the Request reducer forwards.
  "AbortController",
  "AbortSignal"
];
function getStreamAndRequestReducers(allReducers) {
  const extra = {};
  for (const key of STREAM_AND_REQUEST_KEYS) {
    if (key in allReducers) {
      extra[key] = allReducers[key];
    }
  }
  return extra;
}
function getStreamAndRequestRevivers(allRevivers) {
  const extra = {};
  for (const key of STREAM_AND_REQUEST_KEYS) {
    if (key in allRevivers) {
      extra[key] = allRevivers[key];
    }
  }
  return extra;
}

export {
  assertWorldSupportsRuntimeProtocol,
  assertWorldSupportsInBandFence,
  docs,
  code,
  dim,
  frame,
  WorkflowSuspension,
  ENOTSUP,
  WorkflowName,
  WorkflowOperation,
  WorkflowRunId,
  WorkflowRunStatus,
  WorkflowStartedAt,
  WorkflowEventsCount,
  WorkflowExecutionMode,
  WorkflowDynamic,
  WorkflowStartHook,
  WorkflowStartHookRetentionUntil,
  WorkflowStartHookOutcome,
  WorkflowStartHookConflictingRunId,
  WorkflowStartHookRejectionReason,
  WorkflowStartHookErrorCode,
  WorkflowStartHookConfirmAttempts,
  WorkflowStartHookEnqueueFailed,
  WorkflowStartHookTrigger,
  WorkflowDynamicSourceHash,
  WorkflowDynamicCodeBytes,
  WorkflowDynamicCodeStorage,
  WorkflowBundleCompileCacheHit,
  WorkflowReplayLoadSource,
  WorkflowParkedEventsCount,
  WorkflowParkedEventId,
  WorkflowParkedEventType,
  WorkflowParkedStartHookEventsCount,
  WorkflowArgumentsCount,
  WorkflowResultType,
  WorkflowTracePropagated,
  WorkflowVm,
  QuickJSOutcome,
  QuickJSEventsPreloaded,
  QuickJSEventsFetchedCount,
  QuickJSEventsFetchedPages,
  QuickJSPendingOpsCount,
  QuickJSInlineSteps,
  QuickJSSnapshotRestored,
  QuickJSSnapshotDeltaEvents,
  QuickJSSnapshotRestoreMs,
  QuickJSSnapshotFallbackReason,
  QuickJSSnapshotSaveMs,
  QuickJSSnapshotPlaintextBytes,
  QuickJSSnapshotStoredBytes,
  WorkflowTraceMode,
  WorkflowTurbo,
  WorkflowNoopDelivery,
  WorkflowSuperseded,
  WorkflowDeliveryAttempt,
  WorkflowDeliveryCount,
  WorkflowDeliveryExitReason,
  WorkflowDeliveryHandoff,
  WorkflowConsecutiveFenceRefusals,
  WorkflowReenqueueCount,
  WorkflowReenqueueSkippedTooOld,
  WorkflowReenqueueRecovery,
  WorkflowErrorName,
  WorkflowErrorMessage,
  WorkflowErrorCode,
  WorkflowStepsCreated,
  WorkflowHooksCreated,
  WorkflowWaitsCreated,
  WorkflowStepsFailedSerialization,
  WorkflowOwnedRecoverySteps,
  WorkflowBackstopWakesArmed,
  WorkflowInlineEarlyAdvances,
  WorkflowInlineRunningAtTerminal,
  WorkflowInlineDiscardedOutcomes,
  WorkflowInlineSlotsHeldBack,
  WorkflowDispatchRepublishSkipped,
  WorkflowRouteType,
  WorkflowRouteHandlerCached,
  WorkflowRouteInvocationCount,
  WorkflowRouteEntrypointAgeMs,
  WorkflowRouteModuleBodyInitMs,
  FaasInstance,
  StepName,
  StepId,
  StepAttempt,
  StepStatus,
  StepMaxRetries,
  StepTtfsMs,
  StepStsoMs,
  StepRsfsMs,
  StepFinalSchedulingReplayMs,
  StepLatencyOptimizations,
  StepStartStrategy,
  StepSkipped,
  StepSkipReason,
  StepArgumentsCount,
  StepResultType,
  StepErrorName,
  StepErrorMessage,
  StepFatalError,
  StepRetryExhausted,
  StepRetryTimeoutSeconds,
  StepRetryWillRetry,
  MessagingSystem,
  MessagingDestinationName,
  MessagingMessageId,
  MessagingOperationType,
  MessagingBatchMessageCount,
  QueueOverheadMs,
  DeploymentId,
  WorkflowRunPinnedDeploymentId,
  WorkflowDeploymentMismatchRetryCount,
  WorkflowDeploymentMismatchRecovered,
  WorkflowRunSpecVersion,
  WorkflowRunSpecVersionSource,
  WorkflowCapabilityProbeLatencyMs,
  WorkflowCapabilityProbeCached,
  WorkflowCapabilityProbeError,
  HookToken,
  HookId,
  HookFound,
  HookLookupResult,
  HookResumeCommitted,
  HookWakePublished,
  HookResilientResumeMaterialized,
  HookResumeSetupSource,
  StepDispatchPrologue,
  StepDeliveryDecision,
  StepDeliveryReason,
  StepDeliveryLogRead,
  StepDeliveryTimeoutSeconds,
  ResumeTotalMs,
  ResumeProducerPrepMs,
  ResumeQueueDeliveryMs,
  ResumeSetupMs,
  ResumeReplayMs,
  ResumeStepDispatchMs,
  ResumeStepClaimMs,
  ResumeStepPrepareMs,
  ResumeTrigger,
  ResumeStrategy,
  ResumeSetupSource,
  ResumeStepExecution,
  HttpRequestMethod,
  HttpRoute,
  HttpResponseStatusCode,
  ErrorType,
  WorkflowEventsPagesLoaded,
  WorkflowEventsLoadStoppedAtLimit,
  WorkflowEventsLimit,
  QueueDeserializeTimeMs,
  QueueExecutionTimeMs,
  QueueSerializeTimeMs,
  PeerService,
  RpcSystem,
  RpcService,
  RpcMethod,
  ErrorRetryable,
  ErrorCategory,
  getWorkflowTraceMode,
  isUsableTraceCarrier,
  getNextTraceCarrier,
  buildInvocationSpanLinks,
  serializeTraceCarrier,
  withTraceContext,
  trace,
  startTraceSpan,
  bindActiveTraceContext,
  createRefreshableTraceContext,
  recordStepExecutionDuration,
  recordQueueDeliveryRefused,
  applyWorkflowSuspensionToSpan,
  getSpanKind,
  linkToTraceCarrier,
  withWorkflowBaggage,
  stepLogger,
  runtimeLogger,
  webhookLogger,
  filter_array_indices,
  default_stringify_operations,
  parse,
  stringify,
  isWorldContractError,
  isRetryableWorldError,
  classifyRunError,
  importKey,
  WORKFLOW_USE_STEP,
  WORKFLOW_SET_ATTRIBUTES,
  WORKFLOW_CREATE_HOOK,
  WORKFLOW_SLEEP,
  WORKFLOW_GET_STREAM_ID,
  STABLE_ULID,
  BODY_INIT_SYMBOL,
  WEBHOOK_RESPONSE_WRITABLE,
  getStepFunction,
  awaitEarlierDeliveries,
  registerDeliveryBarrier,
  isDeliveryIdle,
  scheduleWorkflowSuspension,
  getWorldLazy,
  deriveRunKeyPair,
  bytesToBase64,
  decodeRunPublicKey,
  isFormatPrefix,
  SerializationFormat,
  encodeWithFormatPrefix,
  peekFormatPrefix,
  isEncrypted,
  decodeFormatPrefix,
  frameAbortStreamPayload,
  GUEST_CODE_EXECUTION_SAMPLE_LIMIT,
  markUseStepClosureFn,
  WORKFLOW_SERIALIZE,
  WORKFLOW_DESERIALIZE,
  RUN_CLASS_ID,
  getSerializationClass,
  stateSourceId,
  StateContext,
  bindStateContext,
  registerStateSource,
  stateContextForData,
  stateHydrateAttributes,
  stateWriteCounts,
  stateDehydrateAttributes,
  DecompressedSizeLimitError,
  compress,
  decompress,
  sealTo,
  runPayloadKeys,
  deriveRunPayloadKeys,
  isSealTarget,
  isRunPayloadKeys,
  aesKeyOf,
  encrypt2 as encrypt,
  decrypt2 as decrypt,
  formatSerializationError,
  WorkflowStateRecoveryError,
  createStateResolver,
  contextStorage,
  buildWorkflowSuspensionMessage,
  getWorkflowRunStreamId,
  getAbortStreamIdFromToken,
  EventConsumerResult,
  EventsConsumer,
  replayPayloadEventKey,
  ReplayPayloadCache,
  resolveRunStartHook,
  mintHookCorrelationId,
  createCreateAbortController,
  createAbortSignalStatics,
  getStreamType,
  getSerializeStream,
  getDeserializeStream,
  getByteFramingStream,
  getByteUnframingStream,
  WorkflowServerReadableStream,
  FRAMED_STREAM_MAX_RECONNECTS,
  FRAMED_STREAM_MAX_TOTAL_RECONNECTS,
  FRAMED_STREAM_MAX_STALLS_BELOW_TAIL,
  FRAMED_STREAM_MIN_STALL_SESSION_MS,
  createReconnectingFramedStream,
  WorkflowServerWritableStream,
  getExternalReducers,
  getWorkflowReducers,
  cancelAbortReaders,
  getCommonRevivers2 as getCommonRevivers,
  getForwardedWritableEncryptionKey,
  tagForwardedWritableTarget,
  createForwardedWritable,
  getRunReadableStream,
  getExternalRevivers,
  getWorkflowRevivers,
  maybeEncrypt,
  maybeDecrypt,
  prepareReplayPayload,
  deserializePreparedReplayPayload,
  deserializePreparedStepError,
  dehydrateWorkflowArguments,
  hydrateWorkflowArguments,
  dehydrateWorkflowReturnValue,
  hydrateWorkflowReturnValue,
  dehydrateStepArguments,
  hydrateStepArguments,
  dehydrateStepReturnValue,
  dehydrateStepError,
  hydrateStepError,
  dehydrateDynamicWorkflowCode,
  hydrateDynamicWorkflowCode,
  dehydrateRunError,
  hydrateRunError,
  hydrateStepReturnValue
};
