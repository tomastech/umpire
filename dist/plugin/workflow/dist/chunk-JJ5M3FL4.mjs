import {createRequire as umpireBundleRequire} from "node:module"; var require=umpireBundleRequire(import.meta.url);
import {
  require_dist
} from "./chunk-NHJLXNSZ.mjs";
import {
  $ZodAny,
  $ZodArray,
  $ZodBoolean,
  $ZodCustom,
  $ZodDiscriminatedUnion,
  $ZodEnum,
  $ZodLazy,
  $ZodLiteral,
  $ZodNever,
  $ZodNull,
  $ZodNullable,
  $ZodNumber,
  $ZodNumberFormat,
  $ZodObject,
  $ZodOptional,
  $ZodPipe,
  $ZodRecord,
  $ZodString,
  $ZodStringFormat,
  $ZodTransform,
  $ZodType,
  $ZodURL,
  $ZodUnion,
  $ZodUnknown,
  $constructor,
  NEVER,
  _any,
  _boolean,
  _custom,
  _gte,
  _instanceof,
  _int,
  _length,
  _lte,
  _maxLength,
  _minLength,
  _never,
  _nonnegative,
  _null,
  _null2,
  _number,
  _positive,
  _refine,
  _startsWith,
  _string,
  _unknown,
  _url,
  array,
  boolean,
  clone,
  config,
  custom,
  discriminatedUnion,
  en_default,
  extend,
  globalRegistry,
  installLazyProp,
  lazy,
  literal,
  mergeDefs,
  normalizeParams,
  number,
  object,
  own,
  parse,
  parseAsync,
  record,
  safeParse,
  safeParseAsync,
  safeParseAsync2,
  string,
  toJSONSchema,
  union,
  unknown
} from "./chunk-QBANBNIP.mjs";
import {
  __toESM
} from "./chunk-BEEX3Q4J.mjs";

// node_modules/.bun/@ai-sdk+provider@4.0.38/node_modules/@ai-sdk/provider/dist/index.js
var marker$18 = "vercel.ai.error";
var symbol$18 = Symbol.for(marker$18);
var AISDKError = class AISDKError2 extends Error {
  /**
  * Creates an AI SDK Error.
  *
  * @param {Object} params - The parameters for creating the error.
  * @param {string} params.name - The name of the error.
  * @param {string} params.message - The error message.
  * @param {unknown} [params.cause] - The underlying cause of the error.
  */
  constructor({ name: name5, message, cause }) {
    super(message);
    this[symbol$18] = true;
    this.name = name5;
    this.cause = cause;
  }
  /**
  * Checks if the given error is an AI SDK Error.
  * @param {unknown} error - The error to check.
  * @returns {boolean} True if the error is an AI SDK Error, false otherwise.
  */
  static isInstance(error) {
    return AISDKError2.hasMarker(error, marker$18);
  }
  static hasMarker(error, marker5) {
    const markerSymbol = Symbol.for(marker5);
    return error != null && typeof error === "object" && markerSymbol in error && typeof error[markerSymbol] === "boolean" && error[markerSymbol] === true;
  }
};
var name$17 = "AI_DecisionUnsupportedQuestionTypeError";
var marker$17 = `vercel.ai.error.${name$17}`;
var symbol$17 = Symbol.for(marker$17);
var name$16 = "AI_APICallError";
var marker$16 = `vercel.ai.error.${name$16}`;
var symbol$16 = Symbol.for(marker$16);
var APICallError = class extends AISDKError {
  constructor({ message, url: url2, requestBodyValues, statusCode, responseHeaders, responseBody, cause, isRetryable = statusCode != null && (statusCode === 408 || statusCode === 409 || statusCode === 429 || statusCode >= 500), data }) {
    super({
      name: name$16,
      message,
      cause
    });
    this[symbol$16] = true;
    this.url = url2;
    this.requestBodyValues = requestBodyValues;
    this.statusCode = statusCode;
    this.responseHeaders = responseHeaders;
    this.responseBody = responseBody;
    this.isRetryable = isRetryable;
    this.data = data;
  }
  static isInstance(error) {
    return AISDKError.hasMarker(error, marker$16);
  }
};
var name$15 = "AI_EmptyResponseBodyError";
var marker$15 = `vercel.ai.error.${name$15}`;
var symbol$15 = Symbol.for(marker$15);
var EmptyResponseBodyError = class extends AISDKError {
  constructor({ message = "Empty response body" } = {}) {
    super({
      name: name$15,
      message
    });
    this[symbol$15] = true;
  }
  static isInstance(error) {
    return AISDKError.hasMarker(error, marker$15);
  }
};
var name$14 = "AI_DecisionRefusalError";
var marker$14 = `vercel.ai.error.${name$14}`;
var symbol$14 = Symbol.for(marker$14);
var name$13 = "AI_ExtractionRefusalError";
var marker$13 = `vercel.ai.error.${name$13}`;
var symbol$13 = Symbol.for(marker$13);
var name$12 = "AI_ExtractionUnsupportedFieldTypeError";
var marker$12 = `vercel.ai.error.${name$12}`;
var symbol$12 = Symbol.for(marker$12);
function getErrorMessage(error) {
  if (error == null) return "unknown error";
  if (typeof error === "string") return error;
  if (error instanceof Error) return error.toString();
  return JSON.stringify(error);
}
var name$11 = "AI_InvalidArgumentError";
var marker$11 = `vercel.ai.error.${name$11}`;
var symbol$11 = Symbol.for(marker$11);
var InvalidArgumentError = class extends AISDKError {
  constructor({ message, cause, argument }) {
    super({
      name: name$11,
      message,
      cause
    });
    this[symbol$11] = true;
    this.argument = argument;
  }
  static isInstance(error) {
    return AISDKError.hasMarker(error, marker$11);
  }
};
var name$10 = "AI_InvalidPromptError";
var marker$10 = `vercel.ai.error.${name$10}`;
var symbol$10 = Symbol.for(marker$10);
var InvalidPromptError = class extends AISDKError {
  constructor({ prompt, message, cause }) {
    super({
      name: name$10,
      message: `Invalid prompt: ${message}`,
      cause
    });
    this[symbol$10] = true;
    this.prompt = prompt;
  }
  static isInstance(error) {
    return AISDKError.hasMarker(error, marker$10);
  }
};
var name$9 = "AI_InvalidResponseDataError";
var marker$9 = `vercel.ai.error.${name$9}`;
var symbol$9 = Symbol.for(marker$9);
var InvalidResponseDataError = class extends AISDKError {
  constructor({ data, message = `Invalid response data: ${JSON.stringify(data)}.` }) {
    super({
      name: name$9,
      message
    });
    this[symbol$9] = true;
    this.data = data;
  }
  static isInstance(error) {
    return AISDKError.hasMarker(error, marker$9);
  }
};
var name$8 = "AI_JSONParseError";
var marker$8 = `vercel.ai.error.${name$8}`;
var symbol$8 = Symbol.for(marker$8);
var JSONParseError = class extends AISDKError {
  constructor({ text: text2, cause }) {
    super({
      name: name$8,
      message: `JSON parsing failed: Text: ${text2}.
Error message: ${getErrorMessage(cause)}`,
      cause
    });
    this[symbol$8] = true;
    this.text = text2;
  }
  static isInstance(error) {
    return AISDKError.hasMarker(error, marker$8);
  }
};
var name$7 = "AI_LoadAPIKeyError";
var marker$7 = `vercel.ai.error.${name$7}`;
var symbol$7 = Symbol.for(marker$7);
var LoadAPIKeyError = class extends AISDKError {
  constructor({ message }) {
    super({
      name: name$7,
      message
    });
    this[symbol$7] = true;
  }
  static isInstance(error) {
    return AISDKError.hasMarker(error, marker$7);
  }
};
var name$6 = "AI_LoadSettingError";
var marker$6 = `vercel.ai.error.${name$6}`;
var symbol$6 = Symbol.for(marker$6);
var name$5 = "AI_NoContentGeneratedError";
var marker$5 = `vercel.ai.error.${name$5}`;
var symbol$5 = Symbol.for(marker$5);
var name$4 = "AI_NoSuchModelError";
var marker$4 = `vercel.ai.error.${name$4}`;
var symbol$4 = Symbol.for(marker$4);
var name$3 = "AI_NoSuchProviderReferenceError";
var marker$3 = `vercel.ai.error.${name$3}`;
var symbol$3 = Symbol.for(marker$3);
var NoSuchProviderReferenceError = class extends AISDKError {
  constructor({ provider, reference, message = `No provider reference found for provider '${provider}'. Available providers: ${Object.keys(reference).join(", ")}` }) {
    super({
      name: name$3,
      message
    });
    this[symbol$3] = true;
    this.provider = provider;
    this.reference = reference;
  }
  static isInstance(error) {
    return AISDKError.hasMarker(error, marker$3);
  }
};
var name$2 = "AI_TooManyEmbeddingValuesForCallError";
var marker$2 = `vercel.ai.error.${name$2}`;
var symbol$2 = Symbol.for(marker$2);
var TooManyEmbeddingValuesForCallError = class extends AISDKError {
  constructor(options) {
    super({
      name: name$2,
      message: `Too many values for a single embedding call. The ${options.provider} model "${options.modelId}" can only embed up to ${options.maxEmbeddingsPerCall} values per call, but ${options.values.length} values were provided.`
    });
    this[symbol$2] = true;
    this.provider = options.provider;
    this.modelId = options.modelId;
    this.maxEmbeddingsPerCall = options.maxEmbeddingsPerCall;
    this.values = options.values;
  }
  static isInstance(error) {
    return AISDKError.hasMarker(error, marker$2);
  }
};
var name$1 = "AI_TypeValidationError";
var marker$1 = `vercel.ai.error.${name$1}`;
var symbol$1 = Symbol.for(marker$1);
var TypeValidationError = class TypeValidationError2 extends AISDKError {
  constructor({ value, cause, context }) {
    let contextPrefix = "Type validation failed";
    if (context?.field) contextPrefix += ` for ${context.field}`;
    if (context?.entityName || context?.entityId) {
      contextPrefix += " (";
      const parts = [];
      if (context.entityName) parts.push(context.entityName);
      if (context.entityId) parts.push(`id: "${context.entityId}"`);
      contextPrefix += parts.join(", ");
      contextPrefix += ")";
    }
    super({
      name: name$1,
      message: `${contextPrefix}: Value: ${JSON.stringify(value)}.
Error message: ${getErrorMessage(cause)}`,
      cause
    });
    this[symbol$1] = true;
    this.value = value;
    this.context = context;
  }
  static isInstance(error) {
    return AISDKError.hasMarker(error, marker$1);
  }
  /**
  * Wraps an error into a TypeValidationError.
  * If the cause is already a TypeValidationError with the same value and context, it returns the cause.
  * Otherwise, it creates a new TypeValidationError.
  *
  * @param {Object} params - The parameters for wrapping the error.
  * @param {unknown} params.value - The value that failed validation.
  * @param {unknown} params.cause - The original error or cause of the validation failure.
  * @param {TypeValidationContext} params.context - Optional context about what is being validated.
  * @returns {TypeValidationError} A TypeValidationError instance.
  */
  static wrap({ value, cause, context }) {
    if (TypeValidationError2.isInstance(cause) && cause.value === value && cause.context?.field === context?.field && cause.context?.entityName === context?.entityName && cause.context?.entityId === context?.entityId) return cause;
    return new TypeValidationError2({
      value,
      cause,
      context
    });
  }
};
var name = "AI_UnsupportedFunctionalityError";
var marker = `vercel.ai.error.${name}`;
var symbol = Symbol.for(marker);
var UnsupportedFunctionalityError = class extends AISDKError {
  constructor({ functionality, message = `'${functionality}' functionality not supported.` }) {
    super({
      name,
      message
    });
    this[symbol] = true;
    this.functionality = functionality;
  }
  static isInstance(error) {
    return AISDKError.hasMarker(error, marker);
  }
};

// node_modules/.bun/@workflow+serde@4.1.0/node_modules/@workflow/serde/dist/index.js
var WORKFLOW_SERIALIZE = /* @__PURE__ */ Symbol.for("workflow-serialize");
var WORKFLOW_DESERIALIZE = /* @__PURE__ */ Symbol.for("workflow-deserialize");

// node_modules/.bun/eventsource-parser@3.1.1/node_modules/eventsource-parser/dist/index.js
var ParseError = class extends Error {
  constructor(message, options) {
    super(message), this.name = "ParseError", this.type = options.type, this.field = options.field, this.value = options.value, this.line = options.line;
  }
};
var LF = 10;
var CR = 13;
var SPACE = 32;
function noop(_arg) {
}
function createParser(config2) {
  if (typeof config2 == "function")
    throw new TypeError(
      "`config` must be an object, got a function instead. Did you mean `createParser({onEvent: fn})`?"
    );
  const { onEvent = noop, onError = noop, onRetry = noop, onComment, maxBufferSize } = config2, pendingFragments = [];
  let pendingFragmentsLength = 0, isFirstChunk = true, id, data = "", dataLines = 0, eventType, terminated = false;
  function feed(chunk) {
    if (terminated)
      throw new Error(
        "Cannot feed parser: it was terminated after exceeding the configured max buffer size. Call `reset()` to resume parsing."
      );
    if (isFirstChunk && (isFirstChunk = false, chunk.charCodeAt(0) === 239 && chunk.charCodeAt(1) === 187 && chunk.charCodeAt(2) === 191 && (chunk = chunk.slice(3))), pendingFragments.length === 0) {
      const trailing2 = processLines(chunk);
      trailing2 !== "" && (pendingFragments.push(trailing2), pendingFragmentsLength = trailing2.length), checkBufferSize();
      return;
    }
    if (chunk.indexOf(`
`) === -1 && chunk.indexOf("\r") === -1) {
      pendingFragments.push(chunk), pendingFragmentsLength += chunk.length, checkBufferSize();
      return;
    }
    pendingFragments.push(chunk);
    const input = pendingFragments.join("");
    pendingFragments.length = 0, pendingFragmentsLength = 0;
    const trailing = processLines(input);
    trailing !== "" && (pendingFragments.push(trailing), pendingFragmentsLength = trailing.length), checkBufferSize();
  }
  function checkBufferSize() {
    maxBufferSize !== void 0 && (pendingFragmentsLength + data.length <= maxBufferSize || (terminated = true, pendingFragments.length = 0, pendingFragmentsLength = 0, id = void 0, data = "", dataLines = 0, eventType = void 0, onError(
      new ParseError(`Buffered data exceeded max buffer size of ${maxBufferSize} characters`, {
        type: "max-buffer-size-exceeded"
      })
    )));
  }
  function processLines(chunk) {
    let searchIndex = 0;
    if (chunk.indexOf("\r") === -1) {
      let lfIndex = chunk.indexOf(`
`, searchIndex);
      for (; lfIndex !== -1; ) {
        if (searchIndex === lfIndex) {
          dataLines > 0 && onEvent({ id, event: eventType, data }), id = void 0, data = "", dataLines = 0, eventType = void 0, searchIndex = lfIndex + 1, lfIndex = chunk.indexOf(`
`, searchIndex);
          continue;
        }
        const firstCharCode = chunk.charCodeAt(searchIndex);
        if (isDataPrefix(chunk, searchIndex, firstCharCode)) {
          const valueStart = chunk.charCodeAt(searchIndex + 5) === SPACE ? searchIndex + 6 : searchIndex + 5, value = chunk.slice(valueStart, lfIndex);
          if (dataLines === 0 && chunk.charCodeAt(lfIndex + 1) === LF) {
            onEvent({ id, event: eventType, data: value }), id = void 0, data = "", eventType = void 0, searchIndex = lfIndex + 2, lfIndex = chunk.indexOf(`
`, searchIndex);
            continue;
          }
          data = dataLines === 0 ? value : `${data}
${value}`, dataLines++;
        } else isEventPrefix(chunk, searchIndex, firstCharCode) ? eventType = chunk.slice(
          chunk.charCodeAt(searchIndex + 6) === SPACE ? searchIndex + 7 : searchIndex + 6,
          lfIndex
        ) || void 0 : parseLine(chunk, searchIndex, lfIndex);
        searchIndex = lfIndex + 1, lfIndex = chunk.indexOf(`
`, searchIndex);
      }
      return chunk.slice(searchIndex);
    }
    for (; searchIndex < chunk.length; ) {
      const crIndex = chunk.indexOf("\r", searchIndex), lfIndex = chunk.indexOf(`
`, searchIndex);
      let lineEnd = -1;
      if (crIndex !== -1 && lfIndex !== -1 ? lineEnd = crIndex < lfIndex ? crIndex : lfIndex : crIndex !== -1 ? crIndex === chunk.length - 1 ? lineEnd = -1 : lineEnd = crIndex : lfIndex !== -1 && (lineEnd = lfIndex), lineEnd === -1)
        break;
      parseLine(chunk, searchIndex, lineEnd), searchIndex = lineEnd + 1, chunk.charCodeAt(searchIndex - 1) === CR && chunk.charCodeAt(searchIndex) === LF && searchIndex++;
    }
    return chunk.slice(searchIndex);
  }
  function parseLine(chunk, start, end) {
    if (start === end) {
      dispatchEvent();
      return;
    }
    const firstCharCode = chunk.charCodeAt(start);
    if (isDataPrefix(chunk, start, firstCharCode)) {
      const valueStart = chunk.charCodeAt(start + 5) === SPACE ? start + 6 : start + 5, value2 = chunk.slice(valueStart, end);
      data = dataLines === 0 ? value2 : `${data}
${value2}`, dataLines++;
      return;
    }
    if (isEventPrefix(chunk, start, firstCharCode)) {
      eventType = chunk.slice(chunk.charCodeAt(start + 6) === SPACE ? start + 7 : start + 6, end) || void 0;
      return;
    }
    if (firstCharCode === 105 && chunk.charCodeAt(start + 1) === 100 && chunk.charCodeAt(start + 2) === 58) {
      const value2 = chunk.slice(chunk.charCodeAt(start + 3) === SPACE ? start + 4 : start + 3, end);
      value2.includes("\0") || (id = value2);
      return;
    }
    if (firstCharCode === 58) {
      if (onComment) {
        const line2 = chunk.slice(start, end);
        onComment(line2.slice(chunk.charCodeAt(start + 1) === SPACE ? 2 : 1));
      }
      return;
    }
    const line = chunk.slice(start, end), fieldSeparatorIndex = line.indexOf(":");
    if (fieldSeparatorIndex === -1) {
      processField(line, "", line);
      return;
    }
    const field = line.slice(0, fieldSeparatorIndex), offset = line.charCodeAt(fieldSeparatorIndex + 1) === SPACE ? 2 : 1, value = line.slice(fieldSeparatorIndex + offset);
    processField(field, value, line);
  }
  function processField(field, value, line) {
    switch (field) {
      case "event":
        eventType = value || void 0;
        break;
      case "data":
        data = dataLines === 0 ? value : `${data}
${value}`, dataLines++;
        break;
      case "id":
        value.includes("\0") || (id = value);
        break;
      case "retry":
        /^\d+$/.test(value) ? onRetry(parseInt(value, 10)) : onError(
          new ParseError(`Invalid \`retry\` value: "${value}"`, {
            type: "invalid-retry",
            value,
            line
          })
        );
        break;
      default:
        onError(
          new ParseError(
            `Unknown field "${field.length > 20 ? `${field.slice(0, 20)}\u2026` : field}"`,
            { type: "unknown-field", field, value, line }
          )
        );
        break;
    }
  }
  function dispatchEvent() {
    dataLines > 0 && onEvent({
      id,
      event: eventType,
      data
    }), id = void 0, data = "", dataLines = 0, eventType = void 0;
  }
  function reset(options = {}) {
    if (options.consume && pendingFragments.length > 0) {
      const incompleteLine = pendingFragments.join("");
      parseLine(incompleteLine, 0, incompleteLine.length);
    }
    isFirstChunk = true, id = void 0, data = "", dataLines = 0, eventType = void 0, pendingFragments.length = 0, pendingFragmentsLength = 0, terminated = false;
  }
  return { feed, reset };
}
function isDataPrefix(chunk, i, firstCharCode) {
  return firstCharCode === 100 && chunk.charCodeAt(i + 1) === 97 && chunk.charCodeAt(i + 2) === 116 && chunk.charCodeAt(i + 3) === 97 && chunk.charCodeAt(i + 4) === 58;
}
function isEventPrefix(chunk, i, firstCharCode) {
  return firstCharCode === 101 && chunk.charCodeAt(i + 1) === 118 && chunk.charCodeAt(i + 2) === 101 && chunk.charCodeAt(i + 3) === 110 && chunk.charCodeAt(i + 4) === 116 && chunk.charCodeAt(i + 5) === 58;
}

// node_modules/.bun/eventsource-parser@3.1.1/node_modules/eventsource-parser/dist/stream.js
var EventSourceParserStream = class extends TransformStream {
  constructor({ onError, onRetry, onComment, maxBufferSize } = {}) {
    let parser;
    super({
      start(controller) {
        parser = createParser({
          onEvent: (event) => {
            controller.enqueue(event);
          },
          onError(error) {
            typeof onError == "function" && onError(error), (onError === "terminate" || error.type === "max-buffer-size-exceeded") && controller.error(error);
          },
          onRetry,
          onComment,
          maxBufferSize
        });
      },
      transform(chunk) {
        parser.feed(chunk);
      }
    });
  }
};

// node_modules/.bun/@ai-sdk+provider-utils@5.0.81+969a6d035afea0f4/node_modules/@ai-sdk/provider-utils/dist/index.js
function asArray(value) {
  return value === void 0 ? [] : Array.isArray(value) ? value : [value];
}
function combineHeaders(...headers) {
  return headers.reduce((combinedHeaders, currentHeaders) => ({
    ...combinedHeaders,
    ...currentHeaders
  }), {});
}
function removeUndefinedEntries(record3) {
  return Object.fromEntries(Object.entries(record3).filter(([_key, value]) => value != null));
}
async function delay(delayInMs, options) {
  if (delayInMs == null) return;
  const signal = options?.abortSignal;
  return new Promise((resolve2, reject) => {
    if (signal?.aborted) {
      reject(createAbortError());
      return;
    }
    const timeoutId = setTimeout(() => {
      cleanup();
      resolve2();
    }, delayInMs);
    const cleanup = () => {
      clearTimeout(timeoutId);
      signal?.removeEventListener("abort", onAbort);
    };
    const onAbort = () => {
      cleanup();
      reject(createAbortError());
    };
    signal?.addEventListener("abort", onAbort);
  });
}
function createAbortError() {
  return new DOMException("Delay was aborted", "AbortError");
}
function getWebSocketConstructor(webSocket) {
  const WebSocketConstructor = webSocket ?? globalThis.WebSocket;
  if (WebSocketConstructor == null) throw new Error("No WebSocket implementation available.");
  return WebSocketConstructor;
}
var textDecoder$1 = new TextDecoder();
async function readWebSocketMessageText(data) {
  if (typeof data === "string") return data;
  if (data instanceof ArrayBuffer) return textDecoder$1.decode(data);
  if (ArrayBuffer.isView(data)) return textDecoder$1.decode(data);
  if (typeof Blob !== "undefined" && data instanceof Blob) return data.text();
  return String(data);
}
var WEBSOCKET_OPEN_STATE = 1;
async function waitForWebSocketBufferDrain(socket, { highWaterMark = 1048576, pollIntervalMs = 20, abortSignal } = {}) {
  while (socket.readyState === WEBSOCKET_OPEN_STATE && (socket.bufferedAmount ?? 0) > highWaterMark) {
    if (abortSignal?.aborted === true) return;
    await delay(pollIntervalMs);
  }
}
function connectToWebSocket({ url: url2, protocols, headers, webSocket, abortSignal, onOpen, onMessageText, onProcessingError, onSocketError, onClose, onAbort }) {
  let socket;
  let abortListener;
  const close = (code) => {
    if (abortListener != null) {
      abortSignal?.removeEventListener("abort", abortListener);
      abortListener = void 0;
    }
    try {
      socket?.close(code);
    } catch {
    }
  };
  if (abortSignal?.aborted) {
    onAbort?.(abortSignal.reason ?? /* @__PURE__ */ new Error("Aborted"));
    return {
      socket: void 0,
      close
    };
  }
  try {
    socket = new (getWebSocketConstructor(webSocket))(url2, protocols, { headers: removeUndefinedEntries(headers ?? {}) });
  } catch (error) {
    onProcessingError(error);
    return {
      socket: void 0,
      close
    };
  }
  if (abortSignal != null && onAbort != null) {
    abortListener = () => onAbort(abortSignal.reason ?? /* @__PURE__ */ new Error("Aborted"));
    abortSignal.addEventListener("abort", abortListener, { once: true });
  }
  const openedSocket = socket;
  socket.onopen = () => {
    try {
      onOpen?.(openedSocket);
    } catch (error) {
      onProcessingError(error);
    }
  };
  let tail = Promise.resolve();
  socket.onmessage = (event) => {
    tail = tail.then(() => readWebSocketMessageText(event.data)).then((text2) => onMessageText(text2)).catch(onProcessingError);
  };
  socket.onerror = () => {
    tail = tail.then(() => onSocketError?.()).catch(onProcessingError);
  };
  socket.onclose = (event) => {
    const closeEvent = event;
    const code = typeof closeEvent?.code === "number" ? closeEvent.code : void 0;
    const reason = typeof closeEvent?.reason === "string" ? closeEvent.reason : void 0;
    tail = tail.then(() => onClose?.({
      code,
      reason
    })).catch(onProcessingError);
  };
  return {
    socket,
    close
  };
}
function convertAsyncIteratorToReadableStream(iterator) {
  let cancelled = false;
  return new ReadableStream({
    /**
    * Called when the consumer wants to pull more data from the stream.
    *
    * @param {ReadableStreamDefaultController<T>} controller - The controller to enqueue data into the stream.
    * @returns {Promise<void>}
    */
    async pull(controller) {
      if (cancelled) return;
      try {
        const { value, done } = await iterator.next();
        if (done) controller.close();
        else controller.enqueue(value);
      } catch (error) {
        controller.error(error);
      }
    },
    /**
    * Called when the consumer cancels the stream.
    */
    async cancel(reason) {
      cancelled = true;
      if (iterator.return) try {
        await iterator.return(reason);
      } catch {
      }
    }
  });
}
var { btoa: btoa2, atob: atob2 } = globalThis;
function convertBase64ToUint8Array(base64String) {
  const base64Url = base64String.replace(/-/g, "+").replace(/_/g, "/");
  const latin1string = atob2(base64Url);
  const bytes = new Uint8Array(latin1string.length);
  for (let i = 0; i < latin1string.length; i++) bytes[i] = latin1string.charCodeAt(i);
  return bytes;
}
function convertUint8ArrayToBase64(array3) {
  if (typeof globalThis.Buffer?.from === "function") return globalThis.Buffer.from(array3.buffer, array3.byteOffset, array3.byteLength).toString("base64");
  const chunks = [];
  const chunkSize = 4096;
  for (let i = 0; i < array3.length; i += chunkSize) chunks.push(String.fromCodePoint(...array3.subarray(i, i + chunkSize)));
  return btoa2(chunks.join(""));
}
var typedArrayTag = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(Uint8Array.prototype), Symbol.toStringTag).get;
var arrayBufferByteLength = Object.getOwnPropertyDescriptor(ArrayBuffer.prototype, "byteLength").get;
function isUint8Array(value) {
  return ArrayBuffer.isView(value) && typedArrayTag.call(value) === "Uint8Array";
}
function isArrayBuffer(value) {
  if (typeof value !== "object" || value === null || !("byteLength" in value)) return false;
  try {
    arrayBufferByteLength.call(value);
    return true;
  } catch {
    return false;
  }
}
function convertToBase64(value) {
  return isUint8Array(value) ? convertUint8ArrayToBase64(value) : value;
}
function convertToFormData(input, options = {}) {
  const { useArrayBrackets = true } = options;
  const formData = new FormData();
  for (const [key, value] of Object.entries(input)) {
    if (value == null) continue;
    if (Array.isArray(value)) {
      if (value.length === 1) {
        formData.append(key, value[0]);
        continue;
      }
      const arrayKey = useArrayBrackets ? `${key}[]` : key;
      for (const item of value) formData.append(arrayKey, item);
      continue;
    }
    formData.append(key, value);
  }
  return formData;
}
function createLanguageModelResponseMetadata({ id, model, created }) {
  return {
    id: id ?? void 0,
    modelId: model ?? void 0,
    timestamp: created != null ? /* @__PURE__ */ new Date(created * 1e3) : void 0
  };
}
function createNullLanguageModelUsage() {
  return {
    inputTokens: {
      total: void 0,
      noCache: void 0,
      cacheRead: void 0,
      cacheWrite: void 0
    },
    outputTokens: {
      total: void 0,
      text: void 0,
      reasoning: void 0
    },
    raw: void 0
  };
}
var marker$22 = /* @__PURE__ */ Symbol.for("vercel.ai.providerStreamError");
function isProviderStreamError(error) {
  return typeof error === "object" && error != null && error[marker$22] === true;
}
function extractResponseHeaders(response) {
  return Object.fromEntries([...response.headers]);
}
function getRuntimeEnvironmentUserAgent(globalThisAny = globalThis) {
  if (globalThisAny.navigator?.userAgent) return globalThisAny.navigator.userAgent.toLowerCase();
  if (globalThisAny.process?.versions?.node) return `node.js/${globalThisAny.process.version}`;
  if (globalThisAny.EdgeRuntime) return "vercel-edge";
  return "";
}
function isAbortError(error) {
  return (error instanceof Error || typeof DOMException === "function" && error instanceof DOMException) && (error.name === "AbortError" || error.name === "ResponseAborted" || error.name === "TimeoutError");
}
var FETCH_FAILED_ERROR_MESSAGES = ["fetch failed", "failed to fetch"];
var RETRYABLE_NETWORK_ERROR_CODES = /* @__PURE__ */ new Set([
  "ConnectionRefused",
  "ConnectionClosed",
  "FailedToOpenSocket",
  "ECONNRESET",
  "ECONNREFUSED",
  "ETIMEDOUT",
  "EPIPE",
  "UND_ERR_SOCKET",
  "UND_ERR_HEADERS_TIMEOUT",
  "UND_ERR_BODY_TIMEOUT",
  "UND_ERR_CONNECT_TIMEOUT"
]);
function findNetworkError(error) {
  const visited = /* @__PURE__ */ new Set();
  let current = error;
  while (current instanceof Error && !visited.has(current)) {
    visited.add(current);
    const errorWithCode = current;
    if (typeof errorWithCode.code === "string" && RETRYABLE_NETWORK_ERROR_CODES.has(errorWithCode.code)) return errorWithCode;
    current = current.cause;
  }
}
function handleFetchError({ error, url: url2, requestBodyValues }) {
  if (isAbortError(error)) return error;
  if (error instanceof TypeError && FETCH_FAILED_ERROR_MESSAGES.includes(error.message.toLowerCase())) {
    const cause = error.cause;
    if (cause != null) return new APICallError({
      message: `Cannot connect to API: ${cause.message}`,
      cause,
      url: url2,
      requestBodyValues,
      isRetryable: true
    });
  }
  const networkError = findNetworkError(error);
  if (networkError != null) {
    if (APICallError.isInstance(error)) return new APICallError({
      message: error.message,
      cause: error.cause,
      url: error.url,
      requestBodyValues: error.requestBodyValues,
      statusCode: error.statusCode,
      responseHeaders: error.responseHeaders,
      responseBody: error.responseBody,
      data: error.data,
      isRetryable: true
    });
    return new APICallError({
      message: `Cannot connect to API: ${error instanceof Error ? error.message : networkError.message}`,
      cause: error,
      url: url2,
      requestBodyValues,
      isRetryable: true
    });
  }
  return error;
}
var VERSION = "5.0.81";
function normalizeHeaders(headers) {
  if (headers == null) return {};
  const normalized = {};
  if (headers instanceof Headers) headers.forEach((value, key) => {
    normalized[key.toLowerCase()] = value;
  });
  else {
    if (!Array.isArray(headers)) headers = Object.entries(headers);
    for (const [key, value] of headers) if (value != null) normalized[key.toLowerCase()] = value;
  }
  return normalized;
}
function withUserAgentSuffix(headers, ...userAgentSuffixParts) {
  const normalizedHeaders = new Headers(normalizeHeaders(headers));
  const currentUserAgentHeader = normalizedHeaders.get("user-agent") || "";
  normalizedHeaders.set("user-agent", [currentUserAgentHeader, ...userAgentSuffixParts].filter(Boolean).join(" "));
  return Object.fromEntries(normalizedHeaders.entries());
}
var imageMediaTypeSignatures = [
  {
    mediaType: "image/gif",
    bytesPrefix: [
      71,
      73,
      70,
      56,
      55,
      97
    ]
  },
  {
    mediaType: "image/gif",
    bytesPrefix: [
      71,
      73,
      70,
      56,
      57,
      97
    ]
  },
  {
    mediaType: "image/png",
    bytesPrefix: [
      137,
      80,
      78,
      71
    ]
  },
  {
    mediaType: "image/jpeg",
    bytesPrefix: [255, 216]
  },
  {
    mediaType: "image/webp",
    bytesPrefix: [
      82,
      73,
      70,
      70,
      null,
      null,
      null,
      null,
      87,
      69,
      66,
      80
    ]
  },
  {
    mediaType: "image/bmp",
    bytesPrefix: [
      66,
      77,
      null,
      null,
      null,
      null,
      0,
      0,
      0,
      0
    ]
  },
  {
    mediaType: "image/tiff",
    bytesPrefix: [
      73,
      73,
      42,
      0
    ]
  },
  {
    mediaType: "image/tiff",
    bytesPrefix: [
      77,
      77,
      0,
      42
    ]
  },
  {
    mediaType: "image/avif",
    bytesPrefix: [
      0,
      0,
      0,
      null,
      102,
      116,
      121,
      112,
      97,
      118,
      105,
      102
    ]
  },
  {
    mediaType: "image/heic",
    bytesPrefix: [
      0,
      0,
      0,
      null,
      102,
      116,
      121,
      112,
      104,
      101,
      105,
      99
    ]
  }
];
var documentMediaTypeSignatures = [{
  mediaType: "application/pdf",
  bytesPrefix: [
    37,
    80,
    68,
    70
  ]
}];
var audioMediaTypeSignaturesWithoutMp4 = [
  {
    mediaType: "audio/aac",
    bytesPrefix: [255, 240]
  },
  {
    mediaType: "audio/aac",
    bytesPrefix: [255, 241]
  },
  {
    mediaType: "audio/aac",
    bytesPrefix: [255, 248]
  },
  {
    mediaType: "audio/aac",
    bytesPrefix: [255, 249]
  },
  {
    mediaType: "audio/mpeg",
    bytesPrefix: [255, 251]
  },
  {
    mediaType: "audio/mpeg",
    bytesPrefix: [255, 250]
  },
  {
    mediaType: "audio/mpeg",
    bytesPrefix: [255, 243]
  },
  {
    mediaType: "audio/mpeg",
    bytesPrefix: [255, 242]
  },
  {
    mediaType: "audio/mpeg",
    bytesPrefix: [255, 227]
  },
  {
    mediaType: "audio/mpeg",
    bytesPrefix: [255, 226]
  },
  {
    mediaType: "audio/wav",
    bytesPrefix: [
      82,
      73,
      70,
      70,
      null,
      null,
      null,
      null,
      87,
      65,
      86,
      69
    ]
  },
  {
    mediaType: "audio/ogg",
    bytesPrefix: [
      79,
      103,
      103,
      83
    ]
  },
  {
    mediaType: "audio/flac",
    bytesPrefix: [
      102,
      76,
      97,
      67
    ]
  },
  {
    mediaType: "audio/aac",
    bytesPrefix: [
      64,
      21,
      0,
      0
    ]
  },
  {
    mediaType: "audio/webm",
    bytesPrefix: [
      26,
      69,
      223,
      163
    ]
  }
];
var audioMediaTypeSignatures = [...audioMediaTypeSignaturesWithoutMp4, {
  mediaType: "audio/mp4",
  bytesPrefix: [
    0,
    0,
    0,
    null,
    102,
    116,
    121,
    112
  ]
}];
var videoMediaTypeSignatures = [
  {
    mediaType: "video/mp4",
    bytesPrefix: [
      0,
      0,
      0,
      null,
      102,
      116,
      121,
      112
    ]
  },
  {
    mediaType: "video/webm",
    bytesPrefix: [
      26,
      69,
      223,
      163
    ]
  },
  {
    mediaType: "video/quicktime",
    bytesPrefix: [
      0,
      0,
      0,
      20,
      102,
      116,
      121,
      112,
      113,
      116
    ]
  },
  {
    mediaType: "video/x-msvideo",
    bytesPrefix: [
      82,
      73,
      70,
      70
    ]
  }
];
var DEFAULT_SNIFF_BYTES = 18;
var ID3_SCAN_BYTES = 131084;
function decodePrefix(data, maxBytes) {
  if (typeof data !== "string") return data.length > maxBytes ? data.subarray(0, maxBytes) : data;
  const maxChars = Math.ceil(maxBytes / 3) * 4;
  const bytes = convertBase64ToUint8Array(data.substring(0, Math.min(data.length, maxChars)));
  return bytes.length > maxBytes ? bytes.subarray(0, maxBytes) : bytes;
}
function hasID3(bytes) {
  return bytes.length > 10 && bytes[0] === 73 && bytes[1] === 68 && bytes[2] === 51;
}
var stripID3 = (bytes) => {
  const id3Size = (bytes[6] & 127) << 21 | (bytes[7] & 127) << 14 | (bytes[8] & 127) << 7 | bytes[9] & 127;
  return bytes.subarray(id3Size + 10);
};
function detectMediaTypeBySignatures({ data, signatures }) {
  let bytes = decodePrefix(data, DEFAULT_SNIFF_BYTES);
  if (hasID3(bytes)) bytes = stripID3(decodePrefix(data, ID3_SCAN_BYTES));
  for (const signature of signatures) if (bytes.length >= signature.bytesPrefix.length && signature.bytesPrefix.every((byte, index) => byte === null || bytes[index] === byte)) return signature.mediaType;
}
var topLevelSignatureTables = {
  image: imageMediaTypeSignatures,
  audio: audioMediaTypeSignatures,
  video: videoMediaTypeSignatures,
  application: documentMediaTypeSignatures
};
function detectMediaType({ data, topLevelType }) {
  if (topLevelType === void 0) return detectMediaTypeBySignatures({
    data,
    signatures: [
      ...imageMediaTypeSignatures,
      ...documentMediaTypeSignatures,
      ...audioMediaTypeSignaturesWithoutMp4,
      ...videoMediaTypeSignatures
    ]
  });
  if (!Object.prototype.hasOwnProperty.call(topLevelSignatureTables, topLevelType)) return;
  return detectMediaTypeBySignatures({
    data,
    signatures: topLevelSignatureTables[topLevelType]
  });
}
function getTopLevelMediaType(mediaType) {
  const slashIndex = mediaType.indexOf("/");
  return slashIndex === -1 ? mediaType : mediaType.substring(0, slashIndex);
}
function isFullMediaType(mediaType) {
  const slashIndex = mediaType.indexOf("/");
  if (slashIndex === -1) return false;
  const subtype = mediaType.substring(slashIndex + 1);
  return subtype.length > 0 && subtype !== "*";
}
async function cancelResponseBody(response) {
  try {
    await response.body?.cancel();
  } catch {
  }
}
var name$18 = "AI_DownloadError";
var marker$19 = `vercel.ai.error.${name$18}`;
var symbol$19 = Symbol.for(marker$19);
var DownloadError = class extends AISDKError {
  constructor({ url: url2, statusCode, statusText, cause, message = cause == null ? `Failed to download ${url2}: ${statusCode} ${statusText}` : `Failed to download ${url2}: ${cause}` }) {
    super({
      name: name$18,
      message,
      cause
    });
    this[symbol$19] = true;
    this.url = url2;
    this.statusCode = statusCode;
    this.statusText = statusText;
  }
  static isInstance(error) {
    return AISDKError.hasMarker(error, marker$19);
  }
};
function isBrowserRuntime(globalThisAny = globalThis) {
  return globalThisAny.window != null;
}
function isSameOrigin(url2, baseUrl) {
  try {
    return new URL(url2).origin === new URL(baseUrl).origin;
  } catch {
    return false;
  }
}
var BLOCKED_REQUEST_HEADERS = [
  "connection",
  "keep-alive",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
  "host",
  "forwarded",
  "proxy-authorization",
  "via",
  "x-forwarded-for",
  "x-forwarded-host",
  "x-forwarded-proto",
  "x-real-ip",
  "metadata",
  "metadata-flavor",
  "x-aws-ec2-metadata-token",
  "x-metadata-token",
  "cookie",
  "set-cookie"
];
function sanitizeRequestHeaders(input) {
  const headers = new Headers(input);
  for (const name5 of BLOCKED_REQUEST_HEADERS) headers.delete(name5);
  return headers;
}
function validateDownloadUrl(url2) {
  let parsed;
  try {
    parsed = new URL(url2);
  } catch {
    throw new DownloadError({
      url: url2,
      message: `Invalid URL: ${url2}`
    });
  }
  if (parsed.protocol === "data:") return;
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") throw new DownloadError({
    url: url2,
    message: `URL scheme must be http, https, or data, got ${parsed.protocol}`
  });
  const hostname = parsed.hostname.toLowerCase().replace(/\.+$/, "");
  if (!hostname) throw new DownloadError({
    url: url2,
    message: `URL must have a hostname`
  });
  if (hostname === "localhost" || hostname.endsWith(".local") || hostname.endsWith(".localhost") || hostname.endsWith(".internal")) throw new DownloadError({
    url: url2,
    message: `URL with hostname ${hostname} is not allowed`
  });
  if (hostname.startsWith("[") && hostname.endsWith("]")) {
    if (isPrivateIPv6(hostname.slice(1, -1))) throw new DownloadError({
      url: url2,
      message: `URL with IPv6 address ${hostname} is not allowed`
    });
    return;
  }
  if (isIPv4(hostname)) {
    if (isPrivateIPv4(hostname)) throw new DownloadError({
      url: url2,
      message: `URL with IP address ${hostname} is not allowed`
    });
  }
}
function isIPv4(hostname) {
  const parts = hostname.split(".");
  if (parts.length !== 4) return false;
  return parts.every((part) => {
    const num = Number(part);
    return Number.isInteger(num) && num >= 0 && num <= 255 && String(num) === part;
  });
}
function isPrivateIPv4(ip) {
  const [a, b, c] = ip.split(".").map(Number);
  if (a === 0) return true;
  if (a === 10) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 0 && c === 0) return true;
  if (a === 192 && b === 0 && c === 2) return true;
  if (a === 192 && b === 168) return true;
  if (a === 198 && (b === 18 || b === 19)) return true;
  if (a === 198 && b === 51 && c === 100) return true;
  if (a === 203 && b === 0 && c === 113) return true;
  if (a >= 224) return true;
  return false;
}
function parseIPv6(ip) {
  let address = ip.toLowerCase();
  const zoneIndex = address.indexOf("%");
  if (zoneIndex !== -1) address = address.slice(0, zoneIndex);
  const halves = address.split("::");
  if (halves.length > 2) return null;
  const toGroups = (segment) => {
    if (segment === "") return [];
    const groups = [];
    const parts = segment.split(":");
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      if (part.includes(".")) {
        if (i !== parts.length - 1 || !isIPv4(part)) return null;
        const [a, b, c, d] = part.split(".").map(Number);
        groups.push(a << 8 | b, c << 8 | d);
        continue;
      }
      if (!/^[0-9a-f]{1,4}$/.test(part)) return null;
      groups.push(parseInt(part, 16));
    }
    return groups;
  };
  const head = toGroups(halves[0]);
  if (head === null) return null;
  if (halves.length === 2) {
    const tail = toGroups(halves[1]);
    if (tail === null) return null;
    const fill = 8 - head.length - tail.length;
    if (fill < 0) return null;
    return [
      ...head,
      ...new Array(fill).fill(0),
      ...tail
    ];
  }
  return head.length === 8 ? head : null;
}
function isPrivateIPv6(ip) {
  const groups = parseIPv6(ip);
  if (groups === null) return true;
  const topZero = (count) => groups.slice(0, count).every((group) => group === 0);
  if (topZero(7) && (groups[7] === 0 || groups[7] === 1)) return true;
  if ((groups[0] & 65024) === 64512) return true;
  if ((groups[0] & 65472) === 65152) return true;
  if ((groups[0] & 65472) === 65216) return true;
  if ((groups[0] & 65280) === 65280) return true;
  if (groups[0] === 8193 && groups[1] === 3512) return true;
  if (groups[0] === 16383 && (groups[1] & 61440) === 0) return true;
  if (topZero(6) || topZero(5) && groups[5] === 65535 || topZero(4) && groups[4] === 65535 && groups[5] === 0 || groups[0] === 100 && groups[1] === 65435 && groups[2] === 0 && groups[3] === 0 && groups[4] === 0 && groups[5] === 0 || groups[0] === 100 && groups[1] === 65435 && groups[2] === 1) return isPrivateIPv4(`${groups[6] >> 8 & 255}.${groups[6] & 255}.${groups[7] >> 8 & 255}.${groups[7] & 255}`);
  return false;
}
var MAX_DOWNLOAD_REDIRECTS = 10;
var REDIRECT_STATUS_CODES = /* @__PURE__ */ new Set([
  301,
  302,
  303,
  307,
  308
]);
async function fetchWithValidatedRedirects({ url: url2, headers, abortSignal, maxRedirects = MAX_DOWNLOAD_REDIRECTS, fetch: customFetch, trustedOrigin }) {
  let currentHeaders = headers === void 0 ? void 0 : sanitizeRequestHeaders(headers);
  const perHopInit = (redirect) => {
    const init = {
      signal: abortSignal,
      redirect
    };
    if (currentHeaders !== void 0) init.headers = new Headers(currentHeaders);
    return init;
  };
  let currentUrl = url2;
  for (let redirectCount = 0; redirectCount <= maxRedirects; redirectCount++) {
    if (!(trustedOrigin !== void 0 && isSameOrigin(currentUrl, trustedOrigin))) validateDownloadUrl(currentUrl);
    const fetch2 = customFetch ?? globalThis.fetch;
    const response = await fetch2(currentUrl, perHopInit("manual"));
    if (response.type === "opaqueredirect") {
      if (!isBrowserRuntime()) throw new DownloadError({
        url: url2,
        message: `Redirect from ${currentUrl} could not be validated and was blocked`
      });
      return await fetch2(currentUrl, perHopInit("follow"));
    }
    const location = response.headers?.get("location");
    if (REDIRECT_STATUS_CODES.has(response.status) && location) {
      cancelResponseBody(response);
      const nextUrl = new URL(location, currentUrl).toString();
      if (new URL(currentUrl).protocol === "https:" && new URL(nextUrl).protocol === "http:") throw new DownloadError({
        url: url2,
        message: "Redirect from HTTPS to HTTP was blocked"
      });
      if (currentHeaders !== void 0 && !isSameOrigin(nextUrl, currentUrl)) {
        const userAgent = currentHeaders.get("user-agent");
        currentHeaders = new Headers(userAgent == null ? void 0 : { "user-agent": userAgent });
      }
      currentUrl = nextUrl;
      continue;
    }
    return response;
  }
  throw new DownloadError({
    url: url2,
    message: `Too many redirects (max ${maxRedirects})`
  });
}
var SAFE_UNTRUSTED_FIRST_HOP_HEADERS = /* @__PURE__ */ new Set([
  "accept",
  "accept-language",
  "baggage",
  "cache-control",
  "idempotency-key",
  "if-match",
  "if-modified-since",
  "if-none-match",
  "if-range",
  "if-unmodified-since",
  "pragma",
  "range",
  "traceparent",
  "tracestate",
  "user-agent",
  "x-correlation-id",
  "x-request-id"
]);
async function fetchUntrustedUrl({ headers, credentialedOrigin, untrustedFirstHopHeaders, ...options }) {
  let firstHopHeaders;
  if (headers !== void 0) {
    firstHopHeaders = sanitizeRequestHeaders(headers);
    const origin = credentialedOrigin ?? options.trustedOrigin;
    if (origin === void 0 || !isSameOrigin(options.url, origin)) {
      const allowedHeaders = /* @__PURE__ */ new Set([...SAFE_UNTRUSTED_FIRST_HOP_HEADERS, ...(untrustedFirstHopHeaders ?? []).map((name5) => name5.toLowerCase())]);
      firstHopHeaders = new Headers([...firstHopHeaders].filter(([name5]) => allowedHeaders.has(name5)));
    }
  }
  return fetchWithValidatedRedirects({
    ...options,
    headers: firstHopHeaders
  });
}
var DEFAULT_MAX_DOWNLOAD_SIZE = 2147483648;
async function readResponseWithSizeLimit({ response, url: url2, maxBytes = DEFAULT_MAX_DOWNLOAD_SIZE, onChunk }) {
  const contentLength = response.headers.get("content-length");
  if (contentLength != null) {
    const length = parseInt(contentLength, 10);
    if (!isNaN(length) && length > maxBytes) {
      await cancelResponseBody(response);
      throw new DownloadError({
        url: url2,
        message: `Download of ${url2} exceeded maximum size of ${maxBytes} bytes (Content-Length: ${length}).`
      });
    }
  }
  const body = response.body;
  if (body == null) return /* @__PURE__ */ new Uint8Array(0);
  const reader = body.getReader();
  const chunks = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.length;
      if (totalBytes > maxBytes) throw new DownloadError({
        url: url2,
        message: `Download of ${url2} exceeded maximum size of ${maxBytes} bytes.`
      });
      if (onChunk != null) {
        onChunk(value);
        continue;
      }
      chunks.push(value.byteLength < value.buffer.byteLength ? new Uint8Array(value) : value);
    }
  } finally {
    try {
      await reader.cancel();
    } catch {
    } finally {
      reader.releaseLock();
    }
  }
  const result = new Uint8Array(onChunk != null ? 0 : totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    result.set(chunk, offset);
    offset += chunk.length;
  }
  return result;
}
async function downloadBlob(url2, options) {
  try {
    const response = await fetchUntrustedUrl({
      url: url2,
      abortSignal: options?.abortSignal,
      fetch: options?.fetch
    });
    if (!response.ok) {
      await cancelResponseBody(response);
      throw new DownloadError({
        url: url2,
        statusCode: response.status,
        statusText: response.statusText
      });
    }
    const data = await readResponseWithSizeLimit({
      response,
      url: url2,
      maxBytes: options?.maxBytes ?? 2147483648
    });
    const contentType = response.headers.get("content-type") ?? void 0;
    return new Blob([data], contentType ? { type: contentType } : void 0);
  } catch (error) {
    if (DownloadError.isInstance(error)) throw error;
    throw new DownloadError({
      url: url2,
      cause: error
    });
  }
}
function filterNullable(...values) {
  return values.filter((value) => value != null);
}
var createIdGenerator = ({ prefix, size = 16, alphabet = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz", separator = "-" } = {}) => {
  const generator = () => {
    const alphabetLength = alphabet.length;
    const chars = new Array(size);
    for (let i = 0; i < size; i++) chars[i] = alphabet[Math.random() * alphabetLength | 0];
    return chars.join("");
  };
  if (prefix == null) return generator;
  if (alphabet.includes(separator)) throw new InvalidArgumentError({
    argument: "separator",
    message: `The separator "${separator}" must not be part of the alphabet "${alphabet}".`
  });
  return () => `${prefix}${separator}${generator()}`;
};
var generateId = createIdGenerator();
var getOriginalFetch$2 = () => globalThis.fetch;
var getFromApi = async ({ url: url2, headers = {}, successfulResponseHandler, failedResponseHandler, abortSignal, fetch: fetch2, validateUrl, credentialedOrigin, trustedOrigin }) => {
  try {
    const requestFetch = fetch2 ?? getOriginalFetch$2();
    const requestHeaders = withUserAgentSuffix(credentialedOrigin !== void 0 && !isSameOrigin(url2, credentialedOrigin) ? {} : headers, `ai-sdk-provider-utils/${VERSION}`, getRuntimeEnvironmentUserAgent());
    const response = validateUrl ? await fetchWithValidatedRedirects({
      url: url2,
      headers: requestHeaders,
      abortSignal,
      fetch: fetch2,
      trustedOrigin
    }) : await requestFetch(url2, {
      method: "GET",
      headers: requestHeaders,
      signal: abortSignal
    });
    const responseHeaders = extractResponseHeaders(response);
    if (!response.ok) {
      let errorInformation;
      try {
        errorInformation = await failedResponseHandler({
          response,
          url: url2,
          requestBodyValues: {}
        });
      } catch (error) {
        if (isAbortError(error) || APICallError.isInstance(error)) throw error;
        throw new APICallError({
          message: "Failed to process error response",
          cause: error,
          statusCode: response.status,
          url: url2,
          responseHeaders,
          requestBodyValues: {}
        });
      }
      throw errorInformation.value;
    }
    try {
      return await successfulResponseHandler({
        response,
        url: url2,
        requestBodyValues: {}
      });
    } catch (error) {
      if (error instanceof Error) {
        if (isAbortError(error) || APICallError.isInstance(error)) throw error;
      }
      throw new APICallError({
        message: "Failed to process successful response",
        cause: error,
        statusCode: response.status,
        url: url2,
        responseHeaders,
        requestBodyValues: {}
      });
    }
  } catch (error) {
    throw handleFetchError({
      error,
      url: url2,
      requestBodyValues: {}
    });
  }
};
function isBuffer(value) {
  return globalThis.Buffer?.isBuffer(value) ?? false;
}
function isProviderReference(data) {
  return typeof data === "object" && data !== null && !isUint8Array(data) && !(data instanceof URL) && !isArrayBuffer(data) && !isBuffer(data) && !("type" in data);
}
function isRecord(value) {
  return value != null && typeof value === "object" && !Array.isArray(value);
}
function isUrlSupported({ mediaType, url: url2, supportedUrls }) {
  mediaType = mediaType.toLowerCase();
  const isTopLevelOnly = !mediaType.includes("/");
  return Object.entries(supportedUrls).map(([key, value]) => {
    const mediaType2 = key.toLowerCase();
    return mediaType2 === "*" || mediaType2 === "*/*" ? {
      mediaTypePrefix: "",
      regexes: value
    } : {
      mediaTypePrefix: mediaType2.replace(/\*/, ""),
      regexes: value
    };
  }).filter(({ mediaTypePrefix }) => {
    if (mediaTypePrefix === "") return true;
    if (isTopLevelOnly) return `${mediaType}/` === mediaTypePrefix;
    return mediaTypePrefix.endsWith("/") ? mediaType.startsWith(mediaTypePrefix) : mediaType === mediaTypePrefix;
  }).flatMap(({ regexes }) => regexes).some((pattern) => testRegExpFromStart(pattern, url2));
}
function testRegExpFromStart(pattern, value) {
  if (!pattern.global && !pattern.sticky) return pattern.test(value);
  const lastIndex = pattern.lastIndex;
  pattern.lastIndex = 0;
  try {
    return pattern.test(value);
  } finally {
    pattern.lastIndex = lastIndex;
  }
}
function loadOptionalSetting({ settingValue, environmentVariableName }) {
  if (typeof settingValue === "string") return settingValue;
  if (settingValue != null || typeof process === "undefined") return;
  settingValue = process.env[environmentVariableName];
  if (settingValue == null || typeof settingValue !== "string") return;
  return settingValue;
}
function isCustomReasoning(reasoning) {
  return reasoning !== void 0 && reasoning !== "provider-default";
}
function normalizeBatchRequestCounts({ total, pending, completed, failed }) {
  if (isNonNegativeSafeInteger(total) && isNonNegativeSafeInteger(pending) && isNonNegativeSafeInteger(completed) && isNonNegativeSafeInteger(failed) && pending + completed + failed === total) return {
    total,
    pending,
    completed,
    failed
  };
}
function isNonNegativeSafeInteger(value) {
  return value != null && Number.isSafeInteger(value) && value >= 0;
}
var suspectProtoRx = /"(?:_|\\u005[Ff])(?:_|\\u005[Ff])(?:p|\\u0070)(?:r|\\u0072)(?:o|\\u006[Ff])(?:t|\\u0074)(?:o|\\u006[Ff])(?:_|\\u005[Ff])(?:_|\\u005[Ff])"\s*:/;
var suspectConstructorRx = /"(?:c|\\u0063)(?:o|\\u006[Ff])(?:n|\\u006[Ee])(?:s|\\u0073)(?:t|\\u0074)(?:r|\\u0072)(?:u|\\u0075)(?:c|\\u0063)(?:t|\\u0074)(?:o|\\u006[Ff])(?:r|\\u0072)"\s*:/;
function _parse(text2) {
  const obj = JSON.parse(text2);
  if (obj === null || typeof obj !== "object") return obj;
  if (suspectProtoRx.test(text2) === false && suspectConstructorRx.test(text2) === false) return obj;
  return filter(obj);
}
function filter(obj) {
  let next = [obj];
  while (next.length) {
    const nodes = next;
    next = [];
    for (const node of nodes) {
      if (Object.prototype.hasOwnProperty.call(node, "__proto__")) throw new SyntaxError("Object contains forbidden prototype property");
      if (Object.prototype.hasOwnProperty.call(node, "constructor") && node.constructor !== null && typeof node.constructor === "object" && Object.prototype.hasOwnProperty.call(node.constructor, "prototype")) throw new SyntaxError("Object contains forbidden prototype property");
      for (const key in node) {
        const value = node[key];
        if (value && typeof value === "object") next.push(value);
      }
    }
  }
  return obj;
}
function secureJsonParse(text2) {
  const { stackTraceLimit } = Error;
  try {
    Error.stackTraceLimit = 0;
  } catch {
    return _parse(text2);
  }
  try {
    return _parse(text2);
  } finally {
    Error.stackTraceLimit = stackTraceLimit;
  }
}
function addAdditionalPropertiesToJsonSchema(jsonSchema2) {
  if (jsonSchema2.type === "object" || Array.isArray(jsonSchema2.type) && jsonSchema2.type.includes("object")) {
    const { additionalProperties } = jsonSchema2;
    jsonSchema2.additionalProperties = additionalProperties != null && typeof additionalProperties !== "boolean" ? visit(additionalProperties) : false;
    const { properties } = jsonSchema2;
    if (properties != null) for (const key of Object.keys(properties)) properties[key] = visit(properties[key]);
  }
  if (jsonSchema2.items != null) jsonSchema2.items = Array.isArray(jsonSchema2.items) ? jsonSchema2.items.map(visit) : visit(jsonSchema2.items);
  if (jsonSchema2.anyOf != null) jsonSchema2.anyOf = jsonSchema2.anyOf.map(visit);
  if (jsonSchema2.allOf != null) jsonSchema2.allOf = jsonSchema2.allOf.map(visit);
  if (jsonSchema2.oneOf != null) jsonSchema2.oneOf = jsonSchema2.oneOf.map(visit);
  const { definitions } = jsonSchema2;
  if (definitions != null) for (const key of Object.keys(definitions)) definitions[key] = visit(definitions[key]);
  return jsonSchema2;
}
function visit(def) {
  if (typeof def === "boolean") return def;
  return addAdditionalPropertiesToJsonSchema(def);
}
var ignoreOverride = /* @__PURE__ */ Symbol("Let zodToJsonSchema decide on which parser to use");
var defaultOptions = {
  name: void 0,
  $refStrategy: "root",
  basePath: ["#"],
  effectStrategy: "input",
  pipeStrategy: "all",
  dateStrategy: "format:date-time",
  mapStrategy: "entries",
  removeAdditionalStrategy: "passthrough",
  allowedAdditionalProperties: true,
  rejectedAdditionalProperties: false,
  definitionPath: "definitions",
  strictUnions: false,
  definitions: {},
  errorMessages: false,
  patternStrategy: "escape",
  applyRegexFlags: false,
  emailStrategy: "format:email",
  base64Strategy: "contentEncoding:base64",
  nameStrategy: "ref"
};
var getDefaultOptions = (options) => typeof options === "string" ? {
  ...defaultOptions,
  name: options
} : {
  ...defaultOptions,
  ...options
};
function parseAnyDef() {
  return {};
}
function parseArrayDef(def, refs) {
  const res = { type: "array" };
  if (def.type?._def && def.type?._def?.typeName !== "ZodAny") res.items = parseDef(def.type._def, {
    ...refs,
    currentPath: [...refs.currentPath, "items"]
  });
  if (def.minLength) res.minItems = def.minLength.value;
  if (def.maxLength) res.maxItems = def.maxLength.value;
  if (def.exactLength) {
    res.minItems = def.exactLength.value;
    res.maxItems = def.exactLength.value;
  }
  return res;
}
function parseBigintDef(def) {
  const res = {
    type: "integer",
    format: "int64"
  };
  if (!def.checks) return res;
  for (const check of def.checks) switch (check.kind) {
    case "min":
      if (check.inclusive) res.minimum = check.value;
      else res.exclusiveMinimum = check.value;
      break;
    case "max":
      if (check.inclusive) res.maximum = check.value;
      else res.exclusiveMaximum = check.value;
      break;
    case "multipleOf":
      res.multipleOf = check.value;
  }
  return res;
}
function parseBooleanDef() {
  return { type: "boolean" };
}
function parseBrandedDef(_def, refs) {
  return parseDef(_def.type._def, refs);
}
var parseCatchDef = (def, refs) => {
  return parseDef(def.innerType._def, refs);
};
function parseDateDef(def, refs, overrideDateStrategy) {
  const strategy = overrideDateStrategy ?? refs.dateStrategy;
  if (Array.isArray(strategy)) return { anyOf: strategy.map((item) => parseDateDef(def, refs, item)) };
  switch (strategy) {
    case "string":
    case "format:date-time":
      return {
        type: "string",
        format: "date-time"
      };
    case "format:date":
      return {
        type: "string",
        format: "date"
      };
    case "integer":
      return integerDateParser(def);
  }
}
var integerDateParser = (def) => {
  const res = {
    type: "integer",
    format: "unix-time"
  };
  for (const check of def.checks) switch (check.kind) {
    case "min":
      res.minimum = check.value;
      break;
    case "max":
      res.maximum = check.value;
  }
  return res;
};
function parseDefaultDef(_def, refs) {
  return {
    ...parseDef(_def.innerType._def, refs),
    default: _def.defaultValue()
  };
}
function parseEffectsDef(_def, refs) {
  return refs.effectStrategy === "input" ? parseDef(_def.schema._def, refs) : parseAnyDef();
}
function parseEnumDef(def) {
  return {
    type: "string",
    enum: Array.from(def.values)
  };
}
var isJsonSchema7AllOfType = (type) => {
  if ("type" in type && type.type === "string") return false;
  return "allOf" in type;
};
function parseIntersectionDef(def, refs) {
  const allOf = [parseDef(def.left._def, {
    ...refs,
    currentPath: [
      ...refs.currentPath,
      "allOf",
      "0"
    ]
  }), parseDef(def.right._def, {
    ...refs,
    currentPath: [
      ...refs.currentPath,
      "allOf",
      "1"
    ]
  })].filter((x) => !!x);
  const mergedAllOf = [];
  allOf.forEach((schema) => {
    if (isJsonSchema7AllOfType(schema)) mergedAllOf.push(...schema.allOf);
    else {
      let nestedSchema = schema;
      if ("additionalProperties" in schema && schema.additionalProperties === false) {
        const { additionalProperties: _additionalProperties, ...rest } = schema;
        nestedSchema = rest;
      }
      mergedAllOf.push(nestedSchema);
    }
  });
  return mergedAllOf.length ? { allOf: mergedAllOf } : void 0;
}
function parseLiteralDef(def) {
  const parsedType = typeof def.value;
  if (parsedType !== "bigint" && parsedType !== "number" && parsedType !== "boolean" && parsedType !== "string") return { type: Array.isArray(def.value) ? "array" : "object" };
  return {
    type: parsedType === "bigint" ? "integer" : parsedType,
    const: def.value
  };
}
var emojiRegex = void 0;
var zodPatterns = {
  /**
  * `c` was changed to `[cC]` to replicate /i flag
  */
  cuid: /^[cC][^\s-]{8,}$/,
  cuid2: /^[0-9a-z]+$/,
  ulid: /^[0-9A-HJKMNP-TV-Z]{26}$/,
  /**
  * `a-z` was added to replicate /i flag
  */
  email: /^(?!\.)(?!.*\.\.)([a-zA-Z0-9_'+\-.]*)[a-zA-Z0-9_+-]@([a-zA-Z0-9][a-zA-Z0-9-]*\.)+[a-zA-Z]{2,}$/,
  /**
  * Constructed a valid Unicode RegExp
  *
  * Lazily instantiate since this type of regex isn't supported
  * in all envs (e.g. React Native).
  *
  * See:
  * https://github.com/colinhacks/zod/issues/2433
  * Fix in Zod:
  * https://github.com/colinhacks/zod/commit/9340fd51e48576a75adc919bff65dbc4a5d4c99b
  */
  emoji: () => {
    if (emojiRegex === void 0) emojiRegex = RegExp("^(\\p{Extended_Pictographic}|\\p{Emoji_Component})+$", "u");
    return emojiRegex;
  },
  /**
  * Unused
  */
  uuid: /^[0-9a-fA-F]{8}\b-[0-9a-fA-F]{4}\b-[0-9a-fA-F]{4}\b-[0-9a-fA-F]{4}\b-[0-9a-fA-F]{12}$/,
  /**
  * Unused
  */
  ipv4: /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])$/,
  ipv4Cidr: /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\/(3[0-2]|[12]?[0-9])$/,
  /**
  * Unused
  */
  ipv6: /^(([a-f0-9]{1,4}:){7}|::([a-f0-9]{1,4}:){0,6}|([a-f0-9]{1,4}:){1}:([a-f0-9]{1,4}:){0,5}|([a-f0-9]{1,4}:){2}:([a-f0-9]{1,4}:){0,4}|([a-f0-9]{1,4}:){3}:([a-f0-9]{1,4}:){0,3}|([a-f0-9]{1,4}:){4}:([a-f0-9]{1,4}:){0,2}|([a-f0-9]{1,4}:){5}:([a-f0-9]{1,4}:){0,1})([a-f0-9]{1,4}|(((25[0-5])|(2[0-4][0-9])|(1[0-9]{2})|([0-9]{1,2}))\.){3}((25[0-5])|(2[0-4][0-9])|(1[0-9]{2})|([0-9]{1,2})))$/,
  ipv6Cidr: /^(([0-9a-fA-F]{1,4}:){7,7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:)|fe80:(:[0-9a-fA-F]{0,4}){0,4}%[0-9a-zA-Z]{1,}|::(ffff(:0{1,4}){0,1}:){0,1}((25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])\.){3,3}(25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])|([0-9a-fA-F]{1,4}:){1,4}:((25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])\.){3,3}(25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9]))\/(12[0-8]|1[01][0-9]|[1-9]?[0-9])$/,
  base64: /^([0-9a-zA-Z+/]{4})*(([0-9a-zA-Z+/]{2}==)|([0-9a-zA-Z+/]{3}=))?$/,
  base64url: /^([0-9a-zA-Z-_]{4})*(([0-9a-zA-Z-_]{2}(==)?)|([0-9a-zA-Z-_]{3}(=)?))?$/,
  nanoid: /^[a-zA-Z0-9_-]{21}$/,
  jwt: /^[A-Za-z0-9-_]+\.[A-Za-z0-9-_]+\.[A-Za-z0-9-_]*$/
};
function parseStringDef(def, refs) {
  const res = { type: "string" };
  if (def.checks) for (const check of def.checks) switch (check.kind) {
    case "min":
      res.minLength = typeof res.minLength === "number" ? Math.max(res.minLength, check.value) : check.value;
      break;
    case "max":
      res.maxLength = typeof res.maxLength === "number" ? Math.min(res.maxLength, check.value) : check.value;
      break;
    case "email":
      switch (refs.emailStrategy) {
        case "format:email":
          addFormat(res, "email", check.message, refs);
          break;
        case "format:idn-email":
          addFormat(res, "idn-email", check.message, refs);
          break;
        case "pattern:zod":
          addPattern(res, zodPatterns.email, check.message, refs);
      }
      break;
    case "url":
      addFormat(res, "uri", check.message, refs);
      break;
    case "uuid":
      addFormat(res, "uuid", check.message, refs);
      break;
    case "regex":
      addPattern(res, check.regex, check.message, refs);
      break;
    case "cuid":
      addPattern(res, zodPatterns.cuid, check.message, refs);
      break;
    case "cuid2":
      addPattern(res, zodPatterns.cuid2, check.message, refs);
      break;
    case "startsWith":
      addPattern(res, RegExp(`^${escapeLiteralCheckValue(check.value, refs)}`), check.message, refs);
      break;
    case "endsWith":
      addPattern(res, RegExp(`${escapeLiteralCheckValue(check.value, refs)}$`), check.message, refs);
      break;
    case "datetime":
      addFormat(res, "date-time", check.message, refs);
      break;
    case "date":
      addFormat(res, "date", check.message, refs);
      break;
    case "time":
      addFormat(res, "time", check.message, refs);
      break;
    case "duration":
      addFormat(res, "duration", check.message, refs);
      break;
    case "length":
      res.minLength = typeof res.minLength === "number" ? Math.max(res.minLength, check.value) : check.value;
      res.maxLength = typeof res.maxLength === "number" ? Math.min(res.maxLength, check.value) : check.value;
      break;
    case "includes":
      addPattern(res, RegExp(escapeLiteralCheckValue(check.value, refs)), check.message, refs);
      break;
    case "ip":
      if (check.version !== "v6") addFormat(res, "ipv4", check.message, refs);
      if (check.version !== "v4") addFormat(res, "ipv6", check.message, refs);
      break;
    case "base64url":
      addPattern(res, zodPatterns.base64url, check.message, refs);
      break;
    case "jwt":
      addPattern(res, zodPatterns.jwt, check.message, refs);
      break;
    case "cidr":
      if (check.version !== "v6") addPattern(res, zodPatterns.ipv4Cidr, check.message, refs);
      if (check.version !== "v4") addPattern(res, zodPatterns.ipv6Cidr, check.message, refs);
      break;
    case "emoji":
      addPattern(res, zodPatterns.emoji(), check.message, refs);
      break;
    case "ulid":
      addPattern(res, zodPatterns.ulid, check.message, refs);
      break;
    case "base64":
      switch (refs.base64Strategy) {
        case "format:binary":
          addFormat(res, "binary", check.message, refs);
          break;
        case "contentEncoding:base64":
          res.contentEncoding = "base64";
          break;
        case "pattern:zod":
          addPattern(res, zodPatterns.base64, check.message, refs);
      }
      break;
    case "nanoid":
      addPattern(res, zodPatterns.nanoid, check.message, refs);
  }
  return res;
}
function escapeLiteralCheckValue(literal3, refs) {
  return refs.patternStrategy === "escape" ? escapeNonAlphaNumeric(literal3) : literal3;
}
var ALPHA_NUMERIC = /* @__PURE__ */ new Set("ABCDEFGHIJKLMNOPQRSTUVXYZabcdefghijklmnopqrstuvxyz0123456789");
function escapeNonAlphaNumeric(source) {
  let result = "";
  for (let i = 0; i < source.length; i++) {
    if (!ALPHA_NUMERIC.has(source[i])) result += "\\";
    result += source[i];
  }
  return result;
}
function addFormat(schema, value, message, refs) {
  if (schema.format || schema.anyOf?.some((x) => x.format)) {
    if (!schema.anyOf) schema.anyOf = [];
    if (schema.format) {
      schema.anyOf.push({ format: schema.format });
      delete schema.format;
    }
    schema.anyOf.push({
      format: value,
      ...message && refs.errorMessages && { errorMessage: { format: message } }
    });
  } else schema.format = value;
}
function addPattern(schema, regex, message, refs) {
  if (schema.pattern || schema.allOf?.some((x) => x.pattern)) {
    if (!schema.allOf) schema.allOf = [];
    if (schema.pattern) {
      schema.allOf.push({ pattern: schema.pattern });
      delete schema.pattern;
    }
    schema.allOf.push({
      pattern: stringifyRegExpWithFlags(regex, refs),
      ...message && refs.errorMessages && { errorMessage: { pattern: message } }
    });
  } else schema.pattern = stringifyRegExpWithFlags(regex, refs);
}
function stringifyRegExpWithFlags(regex, refs) {
  if (!refs.applyRegexFlags || !regex.flags) return regex.source;
  const flags = {
    i: regex.flags.includes("i"),
    m: regex.flags.includes("m"),
    s: regex.flags.includes("s")
  };
  const source = flags.i ? regex.source.toLowerCase() : regex.source;
  let pattern = "";
  let isEscaped = false;
  let inCharGroup = false;
  let inCharRange = false;
  for (let i = 0; i < source.length; i++) {
    if (isEscaped) {
      pattern += source[i];
      isEscaped = false;
      continue;
    }
    if (flags.i) {
      if (inCharGroup) {
        if (source[i].match(/[a-z]/)) {
          if (inCharRange) {
            pattern += source[i];
            pattern += `${source[i - 2]}-${source[i]}`.toUpperCase();
            inCharRange = false;
          } else if (source[i + 1] === "-" && source[i + 2]?.match(/[a-z]/)) {
            pattern += source[i];
            inCharRange = true;
          } else pattern += `${source[i]}${source[i].toUpperCase()}`;
          continue;
        }
      } else if (source[i].match(/[a-z]/)) {
        pattern += `[${source[i]}${source[i].toUpperCase()}]`;
        continue;
      }
    }
    if (flags.m) {
      if (source[i] === "^") {
        pattern += `(^|(?<=[\r
]))`;
        continue;
      } else if (source[i] === "$") {
        pattern += `($|(?=[\r
]))`;
        continue;
      }
    }
    if (flags.s && source[i] === ".") {
      pattern += inCharGroup ? `${source[i]}\r
` : `[${source[i]}\r
]`;
      continue;
    }
    pattern += source[i];
    if (source[i] === "\\") isEscaped = true;
    else if (inCharGroup && source[i] === "]") inCharGroup = false;
    else if (!inCharGroup && source[i] === "[") inCharGroup = true;
  }
  try {
    new RegExp(pattern);
  } catch {
    console.warn(`Could not convert regex pattern at ${refs.currentPath.join("/")} to a flag-independent form! Falling back to the flag-ignorant source`);
    return regex.source;
  }
  return pattern;
}
function parseRecordDef(def, refs) {
  const schema = {
    type: "object",
    additionalProperties: parseDef(def.valueType._def, {
      ...refs,
      currentPath: [...refs.currentPath, "additionalProperties"]
    }) ?? refs.allowedAdditionalProperties
  };
  if (def.keyType?._def.typeName === "ZodString" && def.keyType._def.checks?.length) {
    const { type: _type, ...keyType } = parseStringDef(def.keyType._def, refs);
    return {
      ...schema,
      propertyNames: keyType
    };
  } else if (def.keyType?._def.typeName === "ZodEnum") return {
    ...schema,
    propertyNames: { enum: def.keyType._def.values }
  };
  else if (def.keyType?._def.typeName === "ZodBranded" && def.keyType._def.type._def.typeName === "ZodString" && def.keyType._def.type._def.checks?.length) {
    const { type: _type, ...keyType } = parseBrandedDef(def.keyType._def, refs);
    return {
      ...schema,
      propertyNames: keyType
    };
  }
  return schema;
}
function parseMapDef(def, refs) {
  if (refs.mapStrategy === "record") return parseRecordDef(def, refs);
  return {
    type: "array",
    maxItems: 125,
    items: {
      type: "array",
      items: [parseDef(def.keyType._def, {
        ...refs,
        currentPath: [
          ...refs.currentPath,
          "items",
          "items",
          "0"
        ]
      }) || parseAnyDef(), parseDef(def.valueType._def, {
        ...refs,
        currentPath: [
          ...refs.currentPath,
          "items",
          "items",
          "1"
        ]
      }) || parseAnyDef()],
      minItems: 2,
      maxItems: 2
    }
  };
}
function parseNativeEnumDef(def) {
  const object3 = def.values;
  const actualValues = Object.keys(def.values).filter((key) => {
    return typeof object3[object3[key]] !== "number";
  }).map((key) => object3[key]);
  const parsedTypes = Array.from(new Set(actualValues.map((values) => typeof values)));
  return {
    type: parsedTypes.length === 1 ? parsedTypes[0] === "string" ? "string" : "number" : ["string", "number"],
    enum: actualValues
  };
}
function parseNeverDef() {
  return { not: parseAnyDef() };
}
function parseNullDef() {
  return { type: "null" };
}
var primitiveMappings = {
  ZodString: "string",
  ZodNumber: "number",
  ZodBigInt: "integer",
  ZodBoolean: "boolean",
  ZodNull: "null"
};
function parseUnionDef(def, refs) {
  const options = def.options instanceof Map ? Array.from(def.options.values()) : def.options;
  if (options.every((x) => x._def.typeName in primitiveMappings && (!x._def.checks || !x._def.checks.length))) {
    const types = options.reduce((types2, x) => {
      const type = primitiveMappings[x._def.typeName];
      return type && !types2.includes(type) ? [...types2, type] : types2;
    }, []);
    return { type: types.length > 1 ? types : types[0] };
  } else if (options.every((x) => x._def.typeName === "ZodLiteral" && !x.description)) {
    const types = options.reduce((acc, x) => {
      const type = typeof x._def.value;
      switch (type) {
        case "string":
        case "number":
        case "boolean":
          return [...acc, type];
        case "bigint":
          return [...acc, "integer"];
        case "object":
          if (x._def.value === null) return [...acc, "null"];
        default:
          return acc;
      }
    }, []);
    if (types.length === options.length) {
      const uniqueTypes = types.filter((x, i, a) => a.indexOf(x) === i);
      return {
        type: uniqueTypes.length > 1 ? uniqueTypes : uniqueTypes[0],
        enum: options.reduce((acc, x) => {
          return acc.includes(x._def.value) ? acc : [...acc, x._def.value];
        }, [])
      };
    }
  } else if (options.every((x) => x._def.typeName === "ZodEnum")) return {
    type: "string",
    enum: options.reduce((acc, x) => [...acc, ...x._def.values.filter((x2) => !acc.includes(x2))], [])
  };
  return asAnyOf(def, refs);
}
var asAnyOf = (def, refs) => {
  const anyOf = (def.options instanceof Map ? Array.from(def.options.values()) : def.options).map((x, i) => parseDef(x._def, {
    ...refs,
    currentPath: [
      ...refs.currentPath,
      "anyOf",
      `${i}`
    ]
  })).filter((x) => !!x && (!refs.strictUnions || typeof x === "object" && Object.keys(x).length > 0));
  return anyOf.length ? { anyOf } : void 0;
};
function parseNullableDef(def, refs) {
  if ([
    "ZodString",
    "ZodNumber",
    "ZodBigInt",
    "ZodBoolean",
    "ZodNull"
  ].includes(def.innerType._def.typeName) && (!def.innerType._def.checks || !def.innerType._def.checks.length)) return { type: [primitiveMappings[def.innerType._def.typeName], "null"] };
  const base = parseDef(def.innerType._def, {
    ...refs,
    currentPath: [
      ...refs.currentPath,
      "anyOf",
      "0"
    ]
  });
  return base && { anyOf: [base, { type: "null" }] };
}
function parseNumberDef(def) {
  const res = { type: "number" };
  if (!def.checks) return res;
  for (const check of def.checks) switch (check.kind) {
    case "int":
      res.type = "integer";
      break;
    case "min":
      if (check.inclusive) res.minimum = check.value;
      else res.exclusiveMinimum = check.value;
      break;
    case "max":
      if (check.inclusive) res.maximum = check.value;
      else res.exclusiveMaximum = check.value;
      break;
    case "multipleOf":
      res.multipleOf = check.value;
  }
  return res;
}
function parseObjectDef(def, refs) {
  const result = {
    type: "object",
    properties: {}
  };
  const required2 = [];
  const shape = def.shape();
  for (const propName in shape) {
    let propDef = shape[propName];
    if (propDef === void 0 || propDef._def === void 0) continue;
    const propOptional = safeIsOptional(propDef);
    const parsedDef = parseDef(propDef._def, {
      ...refs,
      currentPath: [
        ...refs.currentPath,
        "properties",
        propName
      ],
      propertyPath: [
        ...refs.currentPath,
        "properties",
        propName
      ]
    });
    if (parsedDef === void 0) continue;
    result.properties[propName] = parsedDef;
    if (!propOptional) required2.push(propName);
  }
  if (required2.length) result.required = required2;
  const additionalProperties = decideAdditionalProperties(def, refs);
  if (additionalProperties !== void 0) result.additionalProperties = additionalProperties;
  return result;
}
function decideAdditionalProperties(def, refs) {
  if (def.catchall._def.typeName !== "ZodNever") return parseDef(def.catchall._def, {
    ...refs,
    currentPath: [...refs.currentPath, "additionalProperties"]
  });
  switch (def.unknownKeys) {
    case "passthrough":
      return refs.allowedAdditionalProperties;
    case "strict":
      return refs.rejectedAdditionalProperties;
    case "strip":
      return refs.removeAdditionalStrategy === "strict" ? refs.allowedAdditionalProperties : refs.rejectedAdditionalProperties;
  }
}
function safeIsOptional(schema) {
  try {
    return schema.isOptional();
  } catch {
    return true;
  }
}
var parseOptionalDef = (def, refs) => {
  if (refs.currentPath.toString() === refs.propertyPath?.toString()) return parseDef(def.innerType._def, refs);
  const innerSchema = parseDef(def.innerType._def, {
    ...refs,
    currentPath: [
      ...refs.currentPath,
      "anyOf",
      "1"
    ]
  });
  return innerSchema ? { anyOf: [{ not: parseAnyDef() }, innerSchema] } : parseAnyDef();
};
var parsePipelineDef = (def, refs) => {
  if (refs.pipeStrategy === "input") return parseDef(def.in._def, refs);
  else if (refs.pipeStrategy === "output") return parseDef(def.out._def, refs);
  const inputSchema = parseDef(def.in._def, {
    ...refs,
    currentPath: [
      ...refs.currentPath,
      "allOf",
      "0"
    ]
  });
  return { allOf: [inputSchema, parseDef(def.out._def, {
    ...refs,
    currentPath: [
      ...refs.currentPath,
      "allOf",
      inputSchema ? "1" : "0"
    ]
  })].filter((schema) => schema !== void 0) };
};
function parsePromiseDef(def, refs) {
  return parseDef(def.type._def, refs);
}
function parseSetDef(def, refs) {
  const schema = {
    type: "array",
    uniqueItems: true,
    items: parseDef(def.valueType._def, {
      ...refs,
      currentPath: [...refs.currentPath, "items"]
    })
  };
  if (def.minSize) schema.minItems = def.minSize.value;
  if (def.maxSize) schema.maxItems = def.maxSize.value;
  return schema;
}
function parseTupleDef(def, refs) {
  if (def.rest) return {
    type: "array",
    minItems: def.items.length,
    items: def.items.map((x, i) => parseDef(x._def, {
      ...refs,
      currentPath: [
        ...refs.currentPath,
        "items",
        `${i}`
      ]
    })).reduce((acc, x) => x === void 0 ? acc : [...acc, x], []),
    additionalItems: parseDef(def.rest._def, {
      ...refs,
      currentPath: [...refs.currentPath, "additionalItems"]
    })
  };
  else return {
    type: "array",
    minItems: def.items.length,
    maxItems: def.items.length,
    items: def.items.map((x, i) => parseDef(x._def, {
      ...refs,
      currentPath: [
        ...refs.currentPath,
        "items",
        `${i}`
      ]
    })).reduce((acc, x) => x === void 0 ? acc : [...acc, x], [])
  };
}
function parseUndefinedDef() {
  return { not: parseAnyDef() };
}
function parseUnknownDef() {
  return parseAnyDef();
}
var parseReadonlyDef = (def, refs) => {
  return parseDef(def.innerType._def, refs);
};
var selectParser = (def, typeName, refs) => {
  switch (typeName) {
    case "ZodString":
      return parseStringDef(def, refs);
    case "ZodNumber":
      return parseNumberDef(def);
    case "ZodObject":
      return parseObjectDef(def, refs);
    case "ZodBigInt":
      return parseBigintDef(def);
    case "ZodBoolean":
      return parseBooleanDef();
    case "ZodDate":
      return parseDateDef(def, refs);
    case "ZodUndefined":
      return parseUndefinedDef();
    case "ZodNull":
      return parseNullDef();
    case "ZodArray":
      return parseArrayDef(def, refs);
    case "ZodUnion":
    case "ZodDiscriminatedUnion":
      return parseUnionDef(def, refs);
    case "ZodIntersection":
      return parseIntersectionDef(def, refs);
    case "ZodTuple":
      return parseTupleDef(def, refs);
    case "ZodRecord":
      return parseRecordDef(def, refs);
    case "ZodLiteral":
      return parseLiteralDef(def);
    case "ZodEnum":
      return parseEnumDef(def);
    case "ZodNativeEnum":
      return parseNativeEnumDef(def);
    case "ZodNullable":
      return parseNullableDef(def, refs);
    case "ZodOptional":
      return parseOptionalDef(def, refs);
    case "ZodMap":
      return parseMapDef(def, refs);
    case "ZodSet":
      return parseSetDef(def, refs);
    case "ZodLazy":
      return () => def.getter()._def;
    case "ZodPromise":
      return parsePromiseDef(def, refs);
    case "ZodNaN":
    case "ZodNever":
      return parseNeverDef();
    case "ZodEffects":
      return parseEffectsDef(def, refs);
    case "ZodAny":
      return parseAnyDef();
    case "ZodUnknown":
      return parseUnknownDef();
    case "ZodDefault":
      return parseDefaultDef(def, refs);
    case "ZodBranded":
      return parseBrandedDef(def, refs);
    case "ZodReadonly":
      return parseReadonlyDef(def, refs);
    case "ZodCatch":
      return parseCatchDef(def, refs);
    case "ZodPipeline":
      return parsePipelineDef(def, refs);
    case "ZodFunction":
    case "ZodVoid":
    case "ZodSymbol":
      return;
    default:
      return /* @__PURE__ */ ((_) => void 0)(typeName);
  }
};
var getRelativePath = (pathA, pathB) => {
  let i = 0;
  for (; i < pathA.length && i < pathB.length; i++) if (pathA[i] !== pathB[i]) break;
  return [(pathA.length - i).toString(), ...pathB.slice(i)].join("/");
};
function parseDef(def, refs, forceResolution = false) {
  const seenItem = refs.seen.get(def);
  if (refs.override) {
    const overrideResult = refs.override?.(def, refs, seenItem, forceResolution);
    if (overrideResult !== ignoreOverride) return overrideResult;
  }
  if (seenItem && !forceResolution) {
    const seenSchema = get$ref(seenItem, refs);
    if (seenSchema !== void 0) return seenSchema;
  }
  const newItem = {
    def,
    path: refs.currentPath,
    jsonSchema: void 0
  };
  refs.seen.set(def, newItem);
  const jsonSchemaOrGetter = selectParser(def, def.typeName, refs);
  const jsonSchema2 = typeof jsonSchemaOrGetter === "function" ? parseDef(jsonSchemaOrGetter(), refs) : jsonSchemaOrGetter;
  if (jsonSchema2) addMeta(def, refs, jsonSchema2);
  if (refs.postProcess) {
    const postProcessResult = refs.postProcess(jsonSchema2, def, refs);
    newItem.jsonSchema = jsonSchema2;
    return postProcessResult;
  }
  newItem.jsonSchema = jsonSchema2;
  return jsonSchema2;
}
var get$ref = (item, refs) => {
  switch (refs.$refStrategy) {
    case "root":
      return { $ref: item.path.join("/") };
    case "relative":
      return { $ref: getRelativePath(refs.currentPath, item.path) };
    case "none":
    case "seen":
      if (item.path.length < refs.currentPath.length && item.path.every((value, index) => refs.currentPath[index] === value)) {
        console.warn(`Recursive reference detected at ${refs.currentPath.join("/")}! Defaulting to any`);
        return parseAnyDef();
      }
      return refs.$refStrategy === "seen" ? parseAnyDef() : void 0;
  }
};
var addMeta = (def, refs, jsonSchema2) => {
  if (def.description) jsonSchema2.description = def.description;
  return jsonSchema2;
};
var getRefs = (options) => {
  const _options = getDefaultOptions(options);
  const currentPath = _options.name !== void 0 ? [
    ..._options.basePath,
    _options.definitionPath,
    _options.name
  ] : _options.basePath;
  return {
    ..._options,
    currentPath,
    propertyPath: void 0,
    seen: new Map(Object.entries(_options.definitions).map(([name5, def]) => [def._def, {
      def: def._def,
      path: [
        ..._options.basePath,
        _options.definitionPath,
        name5
      ],
      jsonSchema: void 0
    }]))
  };
};
var zod3ToJsonSchema = (schema, options) => {
  const refs = getRefs(options);
  let definitions = typeof options === "object" && options.definitions ? Object.entries(options.definitions).reduce((acc, [name6, schema2]) => ({
    ...acc,
    [name6]: parseDef(schema2._def, {
      ...refs,
      currentPath: [
        ...refs.basePath,
        refs.definitionPath,
        name6
      ]
    }, true) ?? parseAnyDef()
  }), {}) : void 0;
  const name5 = typeof options === "string" ? options : options?.nameStrategy === "title" ? void 0 : options?.name;
  const main = parseDef(schema._def, name5 === void 0 ? refs : {
    ...refs,
    currentPath: [
      ...refs.basePath,
      refs.definitionPath,
      name5
    ]
  }, false) ?? parseAnyDef();
  const title = typeof options === "object" && options.name !== void 0 && options.nameStrategy === "title" ? options.name : void 0;
  if (title !== void 0) main.title = title;
  const combined = name5 === void 0 ? definitions ? {
    ...main,
    [refs.definitionPath]: definitions
  } : main : {
    $ref: [
      ...refs.$refStrategy === "relative" ? [] : refs.basePath,
      refs.definitionPath,
      name5
    ].join("/"),
    [refs.definitionPath]: {
      ...definitions,
      [name5]: main
    }
  };
  combined.$schema = "http://json-schema.org/draft-07/schema#";
  return combined;
};
var schemaSymbol = /* @__PURE__ */ Symbol.for("vercel.ai.schema");
function lazySchema(createSchema) {
  let schema;
  return () => {
    if (schema == null) schema = createSchema();
    return schema;
  };
}
function jsonSchema(jsonSchema2, { validate: validate2 } = {}) {
  return {
    [schemaSymbol]: true,
    _type: void 0,
    get jsonSchema() {
      if (typeof jsonSchema2 === "function") jsonSchema2 = jsonSchema2();
      return jsonSchema2;
    },
    validate: validate2
  };
}
function isSchema(value) {
  return typeof value === "object" && value !== null && schemaSymbol in value && value[schemaSymbol] === true && "jsonSchema" in value && "validate" in value;
}
function asSchema(schema) {
  return schema == null ? jsonSchema({
    type: "object",
    properties: {},
    additionalProperties: false
  }) : isSchema(schema) ? schema : "~standard" in schema ? schema["~standard"].vendor === "zod" ? zodSchema(schema) : standardSchema(schema) : schema();
}
function standardSchema(standardSchema2) {
  return jsonSchema(() => {
    if (!hasStandardJsonSchema(standardSchema2)) throw new Error(`Standard schema vendor '${standardSchema2["~standard"].vendor}' does not support JSON Schema conversion.`);
    return addAdditionalPropertiesToJsonSchema(standardSchema2["~standard"].jsonSchema.input({ target: "draft-07" }));
  }, { validate: async (value) => {
    const result = await standardSchema2["~standard"].validate(value);
    return "value" in result ? {
      success: true,
      value: result.value
    } : {
      success: false,
      error: new TypeValidationError({
        value,
        cause: result.issues
      })
    };
  } });
}
function hasStandardJsonSchema(schema) {
  return schema["~standard"].jsonSchema != null;
}
function zod3Schema(zodSchema2, options) {
  const useReferences = options?.useReferences ?? false;
  return jsonSchema(() => zod3ToJsonSchema(zodSchema2, { $refStrategy: useReferences ? "root" : "none" }), { validate: async (value) => {
    const result = await zodSchema2.safeParseAsync(value);
    return result.success ? {
      success: true,
      value: result.data
    } : {
      success: false,
      error: result.error
    };
  } });
}
function zod4Schema(zodSchema2, options) {
  if (!config().localeError) config(en_default());
  const useReferences = options?.useReferences ?? false;
  return jsonSchema(() => addAdditionalPropertiesToJsonSchema(toJSONSchema(zodSchema2, {
    target: "draft-7",
    io: "input",
    reused: useReferences ? "ref" : "inline"
  })), { validate: async (value) => {
    const result = await safeParseAsync2(zodSchema2, value);
    return result.success ? {
      success: true,
      value: result.data
    } : {
      success: false,
      error: result.error
    };
  } });
}
function isZod4Schema(zodSchema2) {
  return "_zod" in zodSchema2;
}
function zodSchema(zodSchema2, options) {
  if (isZod4Schema(zodSchema2)) return zod4Schema(zodSchema2, options);
  else return zod3Schema(zodSchema2, options);
}
async function validateTypes({ value, schema, context }) {
  const result = await safeValidateTypes({
    value,
    schema,
    context
  });
  if (!result.success) throw TypeValidationError.wrap({
    value,
    cause: result.error,
    context
  });
  return result.value;
}
async function safeValidateTypes({ value, schema, context }) {
  const actualSchema = asSchema(schema);
  try {
    if (actualSchema.validate == null) return {
      success: true,
      value,
      rawValue: value
    };
    const result = await actualSchema.validate(value);
    if (result.success) return {
      success: true,
      value: result.value,
      rawValue: value
    };
    return {
      success: false,
      error: TypeValidationError.wrap({
        value,
        cause: result.error,
        context
      }),
      rawValue: value
    };
  } catch (error) {
    return {
      success: false,
      error: TypeValidationError.wrap({
        value,
        cause: error,
        context
      }),
      rawValue: value
    };
  }
}
async function parseJSON({ text: text2, schema }) {
  try {
    const value = secureJsonParse(text2);
    if (schema == null) return value;
    return await validateTypes({
      value,
      schema
    });
  } catch (error) {
    if (JSONParseError.isInstance(error) || TypeValidationError.isInstance(error)) throw error;
    throw new JSONParseError({
      text: text2,
      cause: error
    });
  }
}
async function safeParseJSON({ text: text2, schema }) {
  try {
    const value = secureJsonParse(text2);
    if (schema == null) return {
      success: true,
      value,
      rawValue: value
    };
    return await safeValidateTypes({
      value,
      schema
    });
  } catch (error) {
    return {
      success: false,
      error: JSONParseError.isInstance(error) ? error : new JSONParseError({
        text: text2,
        cause: error
      }),
      rawValue: void 0
    };
  }
}
function parseJsonEventStream({ stream, schema }) {
  return stream.pipeThrough(new TextDecoderStream()).pipeThrough(new EventSourceParserStream()).pipeThrough(new TransformStream({ async transform({ data }, controller) {
    if (data === "[DONE]") return;
    controller.enqueue(await safeParseJSON({
      text: data,
      schema
    }));
  } }));
}
async function parseProviderOptions({ provider, providerOptions, schema }) {
  if (providerOptions?.[provider] == null) return;
  const parsedProviderOptions = await safeValidateTypes({
    value: providerOptions[provider],
    schema
  });
  if (!parsedProviderOptions.success) throw new InvalidArgumentError({
    argument: "providerOptions",
    message: `invalid ${provider} provider options`,
    cause: parsedProviderOptions.error
  });
  return parsedProviderOptions.value;
}
async function resolveProviderOptions({ providerOptions, namespaces, resolution, schema }) {
  const parsed = [];
  const matched = [];
  for (const namespace of new Set(namespaces)) {
    const options = await parseProviderOptions({
      provider: namespace,
      providerOptions,
      schema
    });
    if (options == null) continue;
    if (resolution === "first") return {
      options,
      namespaces: [namespace]
    };
    parsed.push(options);
    matched.push(namespace);
  }
  return {
    options: parsed.length === 0 ? void 0 : Object.assign({}, ...parsed),
    namespaces: matched
  };
}
var getOriginalFetch = () => globalThis.fetch;
var postJsonToApi = async ({ url: url2, headers, body, failedResponseHandler, successfulResponseHandler, abortSignal, fetch: fetch2 }) => await postToApi({
  url: url2,
  headers: {
    "Content-Type": "application/json",
    ...headers
  },
  body: {
    content: JSON.stringify(body),
    values: body
  },
  failedResponseHandler,
  successfulResponseHandler,
  abortSignal,
  fetch: fetch2
});
var postFormDataToApi = async ({ url: url2, headers, formData, failedResponseHandler, successfulResponseHandler, abortSignal, fetch: fetch2 }) => await postToApi({
  url: url2,
  headers,
  body: {
    content: formData,
    values: Object.fromEntries(formData.entries())
  },
  failedResponseHandler,
  successfulResponseHandler,
  abortSignal,
  fetch: fetch2
});
var postToApi = async ({ url: url2, headers = {}, body, successfulResponseHandler, failedResponseHandler, abortSignal, fetch: fetch2 = getOriginalFetch() }) => {
  try {
    const response = await fetch2(url2, {
      method: "POST",
      headers: withUserAgentSuffix(headers, `ai-sdk-provider-utils/${VERSION}`, getRuntimeEnvironmentUserAgent()),
      body: body.content,
      signal: abortSignal
    });
    const responseHeaders = extractResponseHeaders(response);
    if (!response.ok) {
      let errorInformation;
      try {
        errorInformation = await failedResponseHandler({
          response,
          url: url2,
          requestBodyValues: body.values
        });
      } catch (error) {
        if (isAbortError(error) || APICallError.isInstance(error)) throw error;
        throw new APICallError({
          message: "Failed to process error response",
          cause: error,
          statusCode: response.status,
          url: url2,
          responseHeaders,
          requestBodyValues: body.values
        });
      }
      throw errorInformation.value;
    }
    try {
      return await successfulResponseHandler({
        response,
        url: url2,
        requestBodyValues: body.values
      });
    } catch (error) {
      if (error instanceof Error) {
        if (isAbortError(error) || APICallError.isInstance(error)) throw error;
      }
      throw new APICallError({
        message: "Failed to process successful response",
        cause: error,
        statusCode: response.status,
        url: url2,
        responseHeaders,
        requestBodyValues: body.values
      });
    }
  } catch (error) {
    throw handleFetchError({
      error,
      url: url2,
      requestBodyValues: body.values
    });
  }
};
function tool(tool2) {
  return tool2;
}
function dynamicTool(tool2) {
  return {
    ...tool2,
    type: "dynamic"
  };
}
var telemetryRedaction = /* @__PURE__ */ Symbol.for("vercel.ai.telemetry.redact");
function withTelemetryRedaction(value, redact) {
  return Object.create(Object.getPrototypeOf(value), {
    ...Object.getOwnPropertyDescriptors(value),
    [telemetryRedaction]: {
      value: redact,
      configurable: true
    }
  });
}
function redactTelemetryValue(value) {
  if (value == null || typeof value !== "object") return value;
  const redact = Object.getOwnPropertyDescriptor(value, telemetryRedaction)?.value;
  if (typeof redact !== "function") return value;
  try {
    return redact(value);
  } catch {
    return;
  }
}
function createProviderExecutedToolFactory({ id, inputSchema, outputSchema: outputSchema2, supportsDeferredResults, redactArgs }) {
  return ({ onInputStart, onInputDelta, onInputAvailable, ...args }) => tool({
    type: "provider",
    isProviderExecuted: true,
    id,
    args: redactArgs == null ? args : withTelemetryRedaction(args, redactArgs),
    inputSchema,
    outputSchema: outputSchema2,
    onInputStart,
    onInputDelta,
    onInputAvailable,
    supportsDeferredResults
  });
}
async function resolve(value) {
  if (typeof value === "function") value = value();
  return value;
}
function resolveWith(value, transform2) {
  const resolved = typeof value === "function" ? value() : value;
  if (resolved != null && (typeof resolved === "object" || typeof resolved === "function") && typeof resolved.then === "function") return Promise.resolve(resolved).then(transform2);
  return transform2(resolved);
}
function resolveFullMediaType({ part }) {
  if (isFullMediaType(part.mediaType)) return part.mediaType;
  if (part.data.type === "data") {
    const detected = detectMediaType({
      data: part.data.data,
      topLevelType: getTopLevelMediaType(part.mediaType)
    });
    if (detected) return detected;
    throw new UnsupportedFunctionalityError({ functionality: `file of media type "${part.mediaType}" must specify subtype since it could not be auto-detected` });
  }
  throw new UnsupportedFunctionalityError({ functionality: `file of media type "${part.mediaType}" must specify subtype since it is not passed as inline bytes` });
}
function resolveProviderReference({ reference, provider }) {
  const id = reference[provider];
  if (id != null) return id;
  throw new NoSuchProviderReferenceError({
    provider,
    reference
  });
}
var retryWithExponentialBackoff = ({ maxRetries = 2, initialDelayInMs = 2e3, backoffFactor = 2, abortSignal, shouldRetry, getDelayInMs = ({ exponentialBackoffDelay }) => exponentialBackoffDelay, createRetryError = ({ message }) => new Error(message) }) => async (f) => retryWithExponentialBackoffInternal(f, {
  maxRetries,
  delayInMs: initialDelayInMs,
  backoffFactor,
  abortSignal,
  shouldRetry,
  getDelayInMs,
  createRetryError
});
async function retryWithExponentialBackoffInternal(f, { maxRetries, delayInMs, backoffFactor, abortSignal, shouldRetry, getDelayInMs, createRetryError }, errors = []) {
  try {
    return await f();
  } catch (error) {
    if (isAbortError(error)) throw error;
    if (maxRetries === 0) throw error;
    const errorMessage = getErrorMessage(error);
    const newErrors = [...errors, error];
    const tryNumber = newErrors.length;
    if (tryNumber > maxRetries) throw createRetryError({
      message: `Failed after ${tryNumber} attempts. Last error: ${errorMessage}`,
      reason: "maxRetriesExceeded",
      errors: newErrors
    });
    if (await shouldRetry(error) && tryNumber <= maxRetries) {
      await delay(getDelayInMs({
        error,
        exponentialBackoffDelay: delayInMs
      }), { abortSignal });
      return retryWithExponentialBackoffInternal(f, {
        maxRetries,
        delayInMs: backoffFactor * delayInMs,
        backoffFactor,
        abortSignal,
        shouldRetry,
        getDelayInMs,
        createRetryError
      }, newErrors);
    }
    if (tryNumber === 1) throw error;
    throw createRetryError({
      message: `Failed after ${tryNumber} attempts with non-retryable error: '${errorMessage}'`,
      reason: "errorNotRetryable",
      errors: newErrors
    });
  }
}
var DEFAULT_BINARY_FIELD_MIN_BYTES = 65536;
var QUOTE = 34;
var BACKSLASH = 92;
var EQUALS = 61;
var COMMA = 44;
var COLON = 58;
var LEFT_BRACE = 123;
var RIGHT_BRACE = 125;
var LEFT_BRACKET = 91;
var RIGHT_BRACKET = 93;
var OUTSIDE = 0;
var KEY = 1;
var SKIP = 2;
var BLOB = 3;
function compileBinaryFieldPaths(paths) {
  const root = /* @__PURE__ */ new Map();
  for (const path of paths) {
    if (!/^(?:[\w-]+|\[\*])(?:\.[\w-]+|\[\*])*$/.test(path)) throw new InvalidArgumentError({
      argument: "experimental_binaryFields",
      message: `Invalid binary field path "${path}"`
    });
    let node = root;
    for (const segment of path.match(/\[\*]|[\w-]+/g)) {
      const edges = segment === "[*]" ? [null] : new TextEncoder().encode(`${segment}"`);
      for (const edge of edges) {
        let next = node.get(edge);
        if (next === void 0) node.set(edge, next = /* @__PURE__ */ new Map());
        node = next;
      }
    }
    node.set(true, node);
  }
  return root;
}
function join(parts, length) {
  const bytes = new Uint8Array(length);
  let at = 0;
  for (const part of parts) {
    bytes.set(part, at);
    at += part.length;
  }
  return bytes;
}
function createJsonBinaryFieldScanner(paths, minBytes = DEFAULT_BINARY_FIELD_MIN_BYTES) {
  const sextet = (/* @__PURE__ */ new Uint8Array(256)).fill(64);
  for (let index = 0; index < 64; index++) sextet["ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/".charCodeAt(index)] = index;
  const encoder2 = new TextEncoder();
  const pieces = [];
  let piece = /* @__PURE__ */ new Uint8Array(65536);
  let pieceLength = 0;
  let size = 0;
  const binaries = /* @__PURE__ */ new Map();
  const frames = [];
  let skipped = 0;
  let mode = OUTSIDE;
  let escaped = false;
  let last = 0;
  let key;
  let segments = [];
  let segment = /* @__PURE__ */ new Uint8Array(0);
  let at = 0;
  let total = 0;
  let bits = 0;
  let chars = 0;
  let padding = 0;
  const add = (bytes) => {
    for (let offset = 0; offset < bytes.length; ) {
      const length = Math.min(piece.length - pieceLength, bytes.length - offset);
      piece.set(bytes.subarray(offset, offset + length), pieceLength);
      pieceLength += length;
      offset += length;
      size += length;
      if (pieceLength === piece.length) {
        pieces.push(piece);
        piece = /* @__PURE__ */ new Uint8Array(65536);
        pieceLength = 0;
      }
    }
  };
  const emit = (chunk, start, end) => add(chunk.subarray(start, end));
  const reset = () => {
    segments = [];
    segment = /* @__PURE__ */ new Uint8Array(0);
    at = 0;
    total = 0;
    bits = 0;
    chars = 0;
    padding = 0;
  };
  const grow = () => {
    if (at > 0) segments.push(segment.subarray(0, at));
    segment = new Uint8Array(Math.min(Math.max(total, 4096), 4 << 20));
    at = 0;
  };
  const rest = () => bits << (4 - chars) * 6;
  const restore = () => {
    for (const part of [...segments, segment.subarray(0, at)]) add(encoder2.encode(convertUint8ArrayToBase64(part)));
    const group = rest();
    add(encoder2.encode(convertUint8ArrayToBase64(Uint8Array.of(group >> 16, group >> 8, group)).slice(0, chars) + "=".repeat(padding)));
    reset();
  };
  const closeBlob = () => {
    mode = OUTSIDE;
    const tail = chars && chars - 1;
    if (padding === (4 - chars) % 4 && !(bits & (1 << (4 - chars) * 2) - 1) && total + tail >= minBytes) {
      const group = rest();
      const bytes = join([...segments, segment.subarray(0, at)], total + tail);
      for (let index = 0; index < tail; index++) bytes[total + index] = group >> 16 - 8 * index;
      const placeholder = `[binary data: ${bytes.length} bytes; ref ${crypto.getRandomValues(/* @__PURE__ */ new Uint32Array(2)).join("-")}]`;
      binaries.set(placeholder, bytes);
      add(encoder2.encode(placeholder));
      reset();
    } else restore();
  };
  const push = (chunk) => {
    let from = 0;
    const { length } = chunk;
    for (let index = 0; index < length; index++) {
      let byte = chunk[index];
      if (mode === BLOB) {
        if (padding === 0) {
          let pending = bits;
          let count = chars;
          for (let value; index < length && (value = sextet[chunk[index]]) < 64; index++) {
            pending = pending << 6 | value;
            if (++count === 4) {
              if (at + 3 > segment.length) grow();
              segment[at++] = pending >> 16;
              segment[at++] = pending >> 8;
              segment[at++] = pending;
              total += 3;
              pending = 0;
              count = 0;
            }
          }
          bits = pending;
          chars = count;
        }
        if (index >= length) break;
        byte = chunk[index];
        if (byte === QUOTE) {
          closeBlob();
          from = index;
        } else if (byte === EQUALS && chars > 1 && padding < 4 - chars) padding++;
        else {
          restore();
          mode = SKIP;
          from = index--;
        }
      } else if (mode !== OUTSIDE) {
        if (mode === KEY) key = key?.get(byte);
        if (escaped) escaped = false;
        else if (byte === BACKSLASH) escaped = true;
        else if (byte === QUOTE) {
          if (mode === KEY) frames.at(-1).next = key;
          mode = OUTSIDE;
        }
      } else if (byte === QUOTE) {
        const frame = frames.at(-1);
        if (skipped > 0) mode = SKIP;
        else if (frame?.keys && (last === LEFT_BRACE || last === COMMA)) {
          mode = KEY;
          key = frame.keys;
        } else if ((frame ? frame.next : paths)?.get(true)) {
          mode = BLOB;
          emit(chunk, from, index + 1);
        } else mode = SKIP;
      } else if (byte === LEFT_BRACE || byte === LEFT_BRACKET) {
        last = byte;
        const frame = frames.at(-1);
        const node = skipped > 0 ? void 0 : frame ? frame.next : paths;
        const items = node?.get(null);
        if (byte === LEFT_BRACE && node) frames.push({ keys: node });
        else if (byte === LEFT_BRACKET && items) frames.push({
          keys: null,
          next: items
        });
        else skipped++;
      } else if (byte === RIGHT_BRACE || byte === RIGHT_BRACKET) {
        if (skipped > 0) skipped--;
        else frames.pop();
      } else if (byte === COMMA || byte === COLON) last = byte;
    }
    if (mode !== BLOB) emit(chunk, from, length);
  };
  const finish = () => {
    if (mode === BLOB) restore();
    return {
      text: new TextDecoder().decode(join([...pieces, piece.subarray(0, pieceLength)], size)),
      binaries
    };
  };
  return {
    push,
    finish
  };
}
function replaceBinaryFieldPlaceholders(value, binaries) {
  if (typeof value === "string") return binaries.get(value) ?? value;
  if (Array.isArray(value)) return value.map((item) => replaceBinaryFieldPlaceholders(item, binaries));
  if (value != null && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([name5, item]) => [name5, replaceBinaryFieldPlaceholders(item, binaries)]));
  return value;
}
function maskBinariesInJson(binaries) {
  for (const [placeholder, bytes] of binaries) Object.defineProperty(bytes, "toJSON", {
    value: () => placeholder,
    configurable: true
  });
  return () => {
    for (const bytes of binaries.values()) Reflect.deleteProperty(bytes, "toJSON");
  };
}
function withBinaryFields(schema, binaries) {
  if (binaries.size === 0) return schema;
  const actualSchema = asSchema(schema);
  return jsonSchema({}, { validate: async (value) => {
    const replaced = replaceBinaryFieldPlaceholders(value, binaries);
    const unmask = maskBinariesInJson(binaries);
    const result = actualSchema.validate ? await actualSchema.validate(replaced) : {
      success: true,
      value: replaced
    };
    if (result.success) unmask();
    return result;
  } });
}
var textDecoder = new TextDecoder();
var DEFAULT_MAX_JSON_LINE_BYTES = 67108864;
function wrapResponseBodyStream({ stream, url: url2, requestBodyValues, statusCode, responseHeaders }) {
  const reader = stream.getReader();
  let readerReleased = false;
  const releaseReader = () => {
    if (!readerReleased) {
      reader.releaseLock();
      readerReleased = true;
    }
  };
  return new ReadableStream({
    async pull(controller) {
      try {
        const { done, value } = await reader.read();
        if (done) {
          releaseReader();
          controller.close();
        } else controller.enqueue(value);
      } catch (error) {
        releaseReader();
        if (isAbortError(error)) {
          controller.error(error);
          return;
        }
        controller.error(handleFetchError({
          error: new APICallError({
            message: "Failed to process successful response",
            cause: error,
            statusCode,
            url: url2,
            responseHeaders,
            requestBodyValues
          }),
          url: url2,
          requestBodyValues
        }));
      }
    },
    async cancel(reason) {
      try {
        await reader.cancel(reason);
      } finally {
        releaseReader();
      }
    }
  });
}
async function readResponseBodyAsText({ response, url: url2 }) {
  return textDecoder.decode(await readResponseWithSizeLimit({
    response,
    url: url2
  }));
}
var createJsonErrorResponseHandler = ({ errorSchema, errorToMessage, isRetryable }) => async ({ response, url: url2, requestBodyValues }) => {
  const responseBody = await readResponseBodyAsText({
    response,
    url: url2
  });
  const responseHeaders = extractResponseHeaders(response);
  if (responseBody.trim() === "") return {
    responseHeaders,
    value: new APICallError({
      message: response.statusText,
      url: url2,
      requestBodyValues,
      statusCode: response.status,
      responseHeaders,
      responseBody,
      isRetryable: isRetryable?.(response)
    })
  };
  try {
    const parsedError = await parseJSON({
      text: responseBody,
      schema: errorSchema
    });
    return {
      responseHeaders,
      value: new APICallError({
        message: errorToMessage(parsedError),
        url: url2,
        requestBodyValues,
        statusCode: response.status,
        responseHeaders,
        responseBody,
        data: parsedError,
        isRetryable: isRetryable?.(response, parsedError)
      })
    };
  } catch {
    return {
      responseHeaders,
      value: new APICallError({
        message: response.statusText,
        url: url2,
        requestBodyValues,
        statusCode: response.status,
        responseHeaders,
        responseBody,
        isRetryable: isRetryable?.(response)
      })
    };
  }
};
var createEventSourceResponseHandler = (chunkSchema) => async ({ response, url: url2, requestBodyValues }) => {
  const responseHeaders = extractResponseHeaders(response);
  if (response.body == null) throw new EmptyResponseBodyError({});
  return {
    responseHeaders,
    value: parseJsonEventStream({
      stream: wrapResponseBodyStream({
        stream: response.body,
        url: url2,
        requestBodyValues,
        statusCode: response.status,
        responseHeaders
      }),
      schema: chunkSchema
    })
  };
};
var createJsonResponseHandler = (responseSchema, { experimental_binaryFields } = {}) => {
  const binaryFieldPaths = experimental_binaryFields?.length ? compileBinaryFieldPaths(experimental_binaryFields) : void 0;
  return async ({ response, url: url2, requestBodyValues }) => {
    let responseBody;
    let schema = responseSchema;
    if (binaryFieldPaths == null) responseBody = await readResponseBodyAsText({
      response,
      url: url2
    });
    else {
      const scanner = createJsonBinaryFieldScanner(binaryFieldPaths);
      await readResponseWithSizeLimit({
        response,
        url: url2,
        onChunk: scanner.push
      });
      const scanned = scanner.finish();
      responseBody = scanned.text;
      schema = withBinaryFields(responseSchema, scanned.binaries);
    }
    const parsedResult = await safeParseJSON({
      text: responseBody,
      schema
    });
    const responseHeaders = extractResponseHeaders(response);
    if (!parsedResult.success) throw new APICallError({
      message: "Invalid JSON response",
      cause: parsedResult.error,
      statusCode: response.status,
      responseHeaders,
      responseBody,
      url: url2,
      requestBodyValues
    });
    return {
      responseHeaders,
      value: parsedResult.value,
      rawValue: parsedResult.rawValue
    };
  };
};
var createJsonLinesResponseHandler = (responseSchema, { maxLineBytes = DEFAULT_MAX_JSON_LINE_BYTES } = {}) => {
  if (!Number.isSafeInteger(maxLineBytes) || maxLineBytes <= 0) throw new InvalidArgumentError({
    argument: "maxLineBytes",
    message: "maxLineBytes must be a positive safe integer."
  });
  return async ({ response, url: url2 }) => {
    const responseHeaders = extractResponseHeaders(response);
    if (response.body == null) throw new EmptyResponseBodyError({});
    return {
      responseHeaders,
      value: parseJsonLines({
        stream: response.body,
        schema: responseSchema,
        url: url2,
        maxLineBytes
      })
    };
  };
};
async function* parseJsonLines({ stream, schema, url: url2, maxLineBytes }) {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let lineBytes = 0;
  let finished = false;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) {
        finished = true;
        buffer += decoder.decode();
        break;
      }
      let offset = 0;
      while (offset < value.length) {
        const lineEnd = value.indexOf(10, offset);
        const segmentEnd = lineEnd === -1 ? value.length : lineEnd;
        lineBytes += segmentEnd - offset;
        if (lineBytes > maxLineBytes) throw new DownloadError({
          message: `JSON Lines response exceeded maximum line size of ${maxLineBytes} bytes.`,
          url: url2
        });
        const decodeEnd = lineEnd === -1 ? segmentEnd : lineEnd + 1;
        buffer += decoder.decode(value.subarray(offset, decodeEnd), { stream: true });
        if (lineEnd === -1) break;
        const line = buffer.slice(0, -1).replace(/\r$/, "");
        buffer = "";
        lineBytes = 0;
        offset = decodeEnd;
        if (line.trim().length > 0) yield await parseJSON({
          text: line,
          schema
        });
      }
    }
    const finalLine = buffer.replace(/\r$/, "");
    if (finalLine.trim().length > 0) yield await parseJSON({
      text: finalLine,
      schema
    });
  } finally {
    if (!finished) await reader.cancel().catch(() => {
    });
    reader.releaseLock();
  }
}
var createBinaryResponseHandler = () => async ({ response, url: url2, requestBodyValues }) => {
  const responseHeaders = extractResponseHeaders(response);
  if (!response.body) throw new APICallError({
    message: "Response body is empty",
    url: url2,
    requestBodyValues,
    statusCode: response.status,
    responseHeaders,
    responseBody: void 0
  });
  try {
    const buffer = await response.arrayBuffer();
    return {
      responseHeaders,
      value: new Uint8Array(buffer)
    };
  } catch (error) {
    throw new APICallError({
      message: "Failed to read response as array buffer",
      url: url2,
      requestBodyValues,
      statusCode: response.status,
      responseHeaders,
      responseBody: void 0,
      cause: error
    });
  }
};
var createStatusCodeErrorResponseHandler = () => async ({ response, url: url2, requestBodyValues }) => {
  const responseHeaders = extractResponseHeaders(response);
  const responseBody = await readResponseBodyAsText({
    response,
    url: url2
  });
  return {
    responseHeaders,
    value: new APICallError({
      message: response.statusText,
      url: url2,
      requestBodyValues,
      statusCode: response.status,
      responseHeaders,
      responseBody
    })
  };
};
function isJSONSerializable(value) {
  if (value === null || value === void 0) return true;
  const type = typeof value;
  if (type === "string" || type === "number" || type === "boolean") return true;
  if (type === "function" || type === "symbol" || type === "bigint") return false;
  if (Array.isArray(value)) return value.every(isJSONSerializable);
  if (Object.getPrototypeOf(value) === Object.prototype) return Object.values(value).every(isJSONSerializable);
  return false;
}
var name2 = "AI_SerializationError";
var marker2 = `vercel.ai.error.${name2}`;
var symbol2 = Symbol.for(marker2);
var SerializationError = class extends AISDKError {
  constructor({ message = "Failed to serialize value.", cause } = {}) {
    super({
      name: name2,
      message,
      cause
    });
    this[symbol2] = true;
  }
  static isInstance(error) {
    return AISDKError.hasMarker(error, marker2);
  }
};
function serializeModelOptions(options) {
  const serializableConfig = {};
  for (const [key, value] of Object.entries(options.config)) if (key === "headers") {
    const resolvedHeaders = resolveSync(value);
    if (isJSONSerializable(resolvedHeaders)) serializableConfig[key] = resolvedHeaders;
  } else if (isJSONSerializable(value)) serializableConfig[key] = value;
  return {
    modelId: options.modelId,
    config: serializableConfig
  };
}
function resolveSync(value) {
  let next = value;
  if (typeof value === "function") next = value();
  if (next instanceof Promise) throw new SerializationError({ message: "Cannot serialize asynchronous model options." });
  return next;
}
var SPEECH_STREAM_START_FRAME_TYPE = "speech-stream.start";
var SPEECH_STREAM_TEXT_DELTA_FRAME_TYPE = "speech-stream.text-delta";
var SPEECH_STREAM_TEXT_DONE_FRAME_TYPE = "speech-stream.text-done";
function parseSpeechStreamPart(text2) {
  let value;
  try {
    value = secureJsonParse(text2);
  } catch {
    return;
  }
  if (!isRecord(value)) return;
  const part = value;
  switch (part.type) {
    case "stream-start": {
      if (!Array.isArray(part.warnings)) return;
      const warnings = part.warnings.filter((warning) => !isUnknownWarningType(warning));
      return warnings.every(isWarning$1) ? {
        ...part,
        warnings
      } : void 0;
    }
    case "audio":
      return isString$1(part.audio) && isAudioFormat(part.audioFormat) && isOptional$1(part.id, isString$1) && isOptional$1(part.providerMetadata, isRecord) ? part : void 0;
    case "finish":
      return isOptional$1(part.usage, isUsage) && isOptional$1(part.providerMetadata, isRecord) ? part : void 0;
    case "response-metadata": {
      if (!(isOptional$1(part.modelId, isString$1) && isOptional$1(part.headers, isRecord))) return;
      const timestamp = part.timestamp;
      if (timestamp == null) return {
        ...part,
        timestamp: void 0
      };
      if (typeof timestamp !== "string") return;
      const revived = new Date(timestamp);
      return Number.isNaN(revived.getTime()) ? void 0 : {
        ...part,
        timestamp: revived
      };
    }
    case "raw":
      return "rawValue" in part ? part : void 0;
    case "error":
      return "error" in part ? part : void 0;
    default:
      return;
  }
}
function isString$1(value) {
  return typeof value === "string";
}
function isOptional$1(value, check) {
  return value === void 0 || check(value);
}
var knownWarningTypes = /* @__PURE__ */ new Set([
  "compatibility",
  "deprecated",
  "other",
  "unsupported"
]);
function isUnknownWarningType(value) {
  return isRecord(value) && isString$1(value.type) && !knownWarningTypes.has(value.type);
}
function isWarning$1(value) {
  if (!isRecord(value)) return false;
  switch (value.type) {
    case "compatibility":
    case "unsupported":
      return isString$1(value.feature) && isOptional$1(value.details, isString$1);
    case "deprecated":
      return isString$1(value.setting) && isString$1(value.message);
    case "other":
      return isString$1(value.message);
    default:
      return false;
  }
}
function isAudioFormat(value) {
  return isRecord(value) && isString$1(value.type) && value.type.length > 0 && isOptional$1(value.rate, (rate) => typeof rate === "number" && Number.isFinite(rate) && rate > 0);
}
function isUsage(value) {
  return isRecord(value) && [
    "inputCharacters",
    "inputTokens",
    "outputTokens"
  ].every((key) => isOptional$1(value[key], (count) => typeof count === "number"));
}
function startsWithStructuredValue(value) {
  if (typeof value !== "string") return false;
  const firstCharacter = value.trimStart()[0];
  return firstCharacter === "{" || firstCharacter === "[";
}
var StreamingToolCallArgumentState = class {
  constructor(initialValue = "") {
    this.structure = { kind: "undetermined" };
    this.append(initialValue);
  }
  get hasCompleteStructuredValue() {
    return this.structure.kind === "structured" && this.structure.complete === true;
  }
  append(delta) {
    let nextStructure = this.structure;
    for (const character of delta) {
      if (nextStructure.kind === "undetermined") {
        if (/\s/.test(character)) continue;
        if (character !== "{" && character !== "[") {
          nextStructure = { kind: "other" };
          continue;
        }
        nextStructure = {
          kind: "structured",
          stack: [character],
          inString: false,
          escaped: false,
          complete: false
        };
        continue;
      }
      if (nextStructure.kind !== "structured" || nextStructure.complete) continue;
      if (nextStructure.inString) {
        if (nextStructure.escaped) nextStructure.escaped = false;
        else if (character === "\\") nextStructure.escaped = true;
        else if (character === '"') nextStructure.inString = false;
        continue;
      }
      if (character === '"') nextStructure.inString = true;
      else if (character === "{" || character === "[") nextStructure.stack.push(character);
      else if (character === "}" || character === "]") {
        const expectedOpening = character === "}" ? "{" : "[";
        if (nextStructure.stack.at(-1) !== expectedOpening) {
          nextStructure = { kind: "other" };
          continue;
        }
        nextStructure.stack.pop();
        if (nextStructure.stack.length === 0) nextStructure.complete = true;
      }
    }
    this.structure = nextStructure;
  }
};
var StreamingToolCallTracker = class {
  constructor(controller, options = {}) {
    this.toolCalls = [];
    this.toolCallsById = /* @__PURE__ */ new Map();
    this.toolCallsByIndex = /* @__PURE__ */ new Map();
    this.usedToolCallIds = /* @__PURE__ */ new Set();
    this.nextGeneratedIdSuffixes = /* @__PURE__ */ new Map();
    this.controller = controller;
    this._generateId = options.generateId ?? generateId;
    this.typeValidation = options.typeValidation ?? "none";
    this.extractMetadata = options.extractMetadata;
    this.buildToolCallProviderMetadata = options.buildToolCallProviderMetadata;
  }
  /**
  * Process a tool call delta from a streaming response chunk.
  * Emits tool-input-start, tool-input-delta, tool-input-end, and tool-call
  * events as appropriate.
  */
  processDelta(toolCallDelta) {
    const wireName = toolCallDelta.function?.name;
    const hasBlankName = typeof wireName === "string" && wireName.trim().length === 0;
    const wireId = this.getNonBlankString(toolCallDelta.id);
    const name5 = this.getNonBlankString(wireName);
    const argumentsDelta = toolCallDelta.function?.arguments;
    const { index } = toolCallDelta;
    const resolution = this.resolveToolCall({
      wireId,
      index,
      name: name5,
      hasExplicitCallStart: name5 != null && startsWithStructuredValue(argumentsDelta),
      hasEmptyArguments: argumentsDelta == null || argumentsDelta.trim().length === 0
    });
    if (resolution.kind === "ambiguous") return;
    let toolCall;
    if (resolution.kind === "new") {
      if (hasBlankName) return;
      toolCall = this.processNewToolCall(toolCallDelta, {
        wireId,
        index,
        name: name5
      });
    } else {
      toolCall = resolution.toolCall;
      if (wireId != null) this.associateWireId(toolCall, wireId);
      this.processExistingToolCall(toolCall, toolCallDelta);
    }
    if (index != null) this.associateIndex(toolCall, index);
  }
  /**
  * Finalize any unfinished tool calls. Should be called during the stream's
  * flush handler to ensure all tool calls are properly completed.
  */
  flush() {
    const toolCalls = this.toolCalls.every((toolCall) => toolCall.index != null) ? [...this.toolCalls].sort((a, b) => a.index - b.index || a.sequence - b.sequence) : this.toolCalls;
    for (const toolCall of toolCalls) if (!toolCall.hasFinished) this.finishToolCall(toolCall);
  }
  /**
  * Correlation precedence for streamed deltas:
  *
  * | ID evidence | index/name evidence | start evidence | resolution |
  * | --- | --- | --- | --- |
  * | known | matching | any | matching call, new call, or ambiguity |
  * | known | conflicting | named | new call |
  * | unseen | matching | structured start | new call |
  * | unseen | matching | named empty arguments | incomplete call, new call, or ambiguity |
  * | unseen | matching | continuation | matching call or ambiguity |
  * | absent | matching | any | matching call, new call, or ambiguity |
  * | absent | absent | named | new call |
  * | absent | absent | unnamed | sole unfinished call, new call, or ambiguity |
  */
  resolveToolCall({ wireId, index, name: name5, hasExplicitCallStart, hasEmptyArguments }) {
    const indexedToolCalls = index != null ? this.toolCallsByIndex.get(index) : void 0;
    const matchingIndexedToolCalls = this.filterToolCallsByName(indexedToolCalls, name5);
    if (wireId != null) {
      const toolCallsWithId = this.toolCallsById.get(wireId);
      if (toolCallsWithId != null) {
        if (index != null) {
          const matchingToolCalls = matchingIndexedToolCalls.filter((toolCall) => toolCallsWithId.has(toolCall));
          const matchingToolCall = this.resolveMatchingToolCall(matchingToolCalls, hasExplicitCallStart);
          if (matchingToolCall.kind !== "new") return matchingToolCall;
          if (name5 != null) return { kind: "new" };
          if (indexedToolCalls != null) return { kind: "ambiguous" };
          return this.resolveMatchingToolCall([...toolCallsWithId], false);
        }
        if (name5 != null) {
          const matchingToolCalls = [...toolCallsWithId].filter((toolCall) => toolCall.function.name === name5);
          return this.resolveMatchingToolCall(matchingToolCalls, hasExplicitCallStart);
        }
        return this.resolveMatchingToolCall([...toolCallsWithId], false);
      }
      if (matchingIndexedToolCalls.length > 0) return hasExplicitCallStart ? { kind: "new" } : this.resolveMatchingToolCall(matchingIndexedToolCalls, name5 != null && hasEmptyArguments);
      return { kind: "new" };
    }
    if (indexedToolCalls != null) return this.resolveMatchingToolCall(matchingIndexedToolCalls, hasExplicitCallStart);
    if (name5 != null) return { kind: "new" };
    const unfinishedToolCalls = this.toolCalls.filter((toolCall) => !toolCall.hasFinished);
    return this.resolveMatchingToolCall(unfinishedToolCalls, false);
  }
  filterToolCallsByName(toolCalls, name5) {
    if (toolCalls == null) return [];
    return [...toolCalls].filter((toolCall) => name5 == null || toolCall.function.name === name5);
  }
  resolveMatchingToolCall(toolCalls, hasExplicitCallStart) {
    if (toolCalls.length === 0) return { kind: "new" };
    const continuableToolCalls = toolCalls.filter((toolCall) => !toolCall.argumentState.hasCompleteStructuredValue);
    if (!hasExplicitCallStart && toolCalls.length === 1) return {
      kind: "existing",
      toolCall: toolCalls[0]
    };
    if (continuableToolCalls.length === 1) return {
      kind: "existing",
      toolCall: continuableToolCalls[0]
    };
    if (continuableToolCalls.length > 1 || !hasExplicitCallStart) return { kind: "ambiguous" };
    return { kind: "new" };
  }
  processNewToolCall(toolCallDelta, { wireId, index, name: name5 }) {
    if (this.typeValidation === "required") {
      if (toolCallDelta.type !== "function") throw new InvalidResponseDataError({
        data: toolCallDelta,
        message: `Expected 'function' type.`
      });
    } else if (this.typeValidation === "if-present") {
      if (toolCallDelta.type != null && toolCallDelta.type !== "function") throw new InvalidResponseDataError({
        data: toolCallDelta,
        message: `Expected 'function' type.`
      });
    }
    if (name5 == null) throw new InvalidResponseDataError({
      data: toolCallDelta,
      message: `Expected 'function.name' to be a string.`
    });
    const id = this.createToolCallId(wireId);
    this.controller.enqueue({
      type: "tool-input-start",
      id,
      toolName: name5
    });
    const metadata = this.extractMetadata?.(toolCallDelta);
    const initialArguments = toolCallDelta.function?.arguments ?? "";
    const toolCall = {
      id,
      index: index ?? void 0,
      sequence: this.toolCalls.length,
      type: "function",
      function: {
        name: name5,
        arguments: initialArguments
      },
      argumentState: new StreamingToolCallArgumentState(initialArguments),
      hasFinished: false,
      metadata
    };
    this.toolCalls.push(toolCall);
    if (wireId != null) this.associateWireId(toolCall, wireId);
    if (toolCall.function.arguments.length > 0) this.controller.enqueue({
      type: "tool-input-delta",
      id: toolCall.id,
      delta: toolCall.function.arguments
    });
    return toolCall;
  }
  associateWireId(toolCall, wireId) {
    let toolCallsWithId = this.toolCallsById.get(wireId);
    if (toolCallsWithId == null) {
      toolCallsWithId = /* @__PURE__ */ new Set();
      this.toolCallsById.set(wireId, toolCallsWithId);
    }
    toolCallsWithId.add(toolCall);
  }
  associateIndex(toolCall, index) {
    let toolCallsWithIndex = this.toolCallsByIndex.get(index);
    if (toolCallsWithIndex == null) {
      toolCallsWithIndex = /* @__PURE__ */ new Set();
      this.toolCallsByIndex.set(index, toolCallsWithIndex);
    }
    toolCallsWithIndex.add(toolCall);
  }
  createToolCallId(wireId) {
    if (wireId != null && !this.usedToolCallIds.has(wireId)) {
      this.usedToolCallIds.add(wireId);
      return wireId;
    }
    const generatedId = this.getNonBlankString(this._generateId()) ?? "tool-call";
    if (!this.usedToolCallIds.has(generatedId)) {
      this.usedToolCallIds.add(generatedId);
      return generatedId;
    }
    const initialSuffix = this.nextGeneratedIdSuffixes.get(generatedId) ?? 1;
    const maximumSuffix = initialSuffix + this.usedToolCallIds.size;
    for (let suffix = initialSuffix; suffix <= maximumSuffix; suffix++) {
      const suffixedId = `${generatedId}-${suffix}`;
      if (!this.usedToolCallIds.has(suffixedId)) {
        this.usedToolCallIds.add(suffixedId);
        this.nextGeneratedIdSuffixes.set(generatedId, suffix + 1);
        return suffixedId;
      }
    }
    throw new Error("Failed to create a unique tool call ID.");
  }
  getNonBlankString(value) {
    return value != null && value.trim().length > 0 ? value : void 0;
  }
  processExistingToolCall(toolCall, toolCallDelta) {
    if (toolCall.hasFinished) return;
    if (toolCallDelta.function?.arguments != null) {
      toolCall.argumentState.append(toolCallDelta.function.arguments);
      toolCall.function.arguments += toolCallDelta.function.arguments;
      this.controller.enqueue({
        type: "tool-input-delta",
        id: toolCall.id,
        delta: toolCallDelta.function.arguments
      });
    }
  }
  finishToolCall(toolCall) {
    this.controller.enqueue({
      type: "tool-input-end",
      id: toolCall.id
    });
    const providerMetadata = this.buildToolCallProviderMetadata?.(toolCall.metadata);
    this.controller.enqueue({
      type: "tool-call",
      toolCallId: toolCall.id,
      toolName: toolCall.function.name,
      input: toolCall.function.arguments,
      ...providerMetadata ? { providerMetadata } : {}
    });
    toolCall.hasFinished = true;
  }
};
var TRANSCRIPTION_STREAM_START_FRAME_TYPE = "transcription-stream.start";
var TRANSCRIPTION_STREAM_AUDIO_DONE_FRAME_TYPE = "transcription-stream.audio-done";
function parseTranscriptionStreamPart(text2) {
  let value;
  try {
    value = secureJsonParse(text2);
  } catch {
    return;
  }
  if (value == null || typeof value !== "object" || Array.isArray(value)) return;
  const part = value;
  switch (part.type) {
    case "stream-start":
      return Array.isArray(part.warnings) && part.warnings.every(isWarning) ? part : void 0;
    case "transcript-delta":
      return isString(part.delta) && isOptional(part.id, isString) && isOptional(part.providerMetadata, isRecord) ? part : void 0;
    case "transcript-partial":
      return isString(part.text) && isOptional(part.id, isString) && isOptional(part.startSecond, isNumber) && isOptional(part.durationInSeconds, isNumber) && isOptional(part.channelIndex, isNumber) && isOptional(part.providerMetadata, isRecord) ? part : void 0;
    case "transcript-final":
      return isString(part.text) && isOptional(part.id, isString) && isOptional(part.startSecond, isNumber) && isOptional(part.endSecond, isNumber) && isOptional(part.channelIndex, isNumber) && isOptional(part.providerMetadata, isRecord) ? part : void 0;
    case "finish":
      return isString(part.text) && Array.isArray(part.segments) && part.segments.every(isSegment) && isOptional(part.language, isString) && isOptional(part.durationInSeconds, isNumber) && isOptional(part.usage, isRecord) && isOptional(part.providerMetadata, isRecord) ? part : void 0;
    case "response-metadata": {
      if (!(isOptional(part.modelId, isString) && isOptional(part.headers, isRecord))) return;
      const timestamp = part.timestamp;
      if (timestamp == null) return {
        ...part,
        timestamp: void 0
      };
      if (typeof timestamp !== "string") return;
      const revived = new Date(timestamp);
      return Number.isNaN(revived.getTime()) ? void 0 : {
        ...part,
        timestamp: revived
      };
    }
    case "raw":
      return "rawValue" in part ? part : void 0;
    case "error":
      return "error" in part ? part : void 0;
    default:
      return;
  }
}
function isString(value) {
  return typeof value === "string";
}
function isNumber(value) {
  return typeof value === "number";
}
function isOptional(value, check) {
  return value === void 0 || check(value);
}
function isWarning(value) {
  return isRecord(value) && isString(value.type);
}
function isSegment(value) {
  return isRecord(value) && isString(value.text) && isNumber(value.startSecond) && isNumber(value.endSecond);
}
function withoutTrailingSlash(url2) {
  return url2?.replace(/\/$/, "");
}
function isExecutableTool(tool2) {
  return tool2 != null && typeof tool2.execute === "function";
}
function isAsyncIterable(obj) {
  return obj != null && typeof obj[Symbol.asyncIterator] === "function";
}
async function* executeTool({ tool: tool2, input, options }) {
  const result = tool2.execute(input, options);
  if (isAsyncIterable(result)) {
    let lastOutput;
    for await (const output of result) {
      lastOutput = output;
      yield {
        type: "preliminary",
        output
      };
    }
    yield {
      type: "final",
      output: lastOutput
    };
  } else yield {
    type: "final",
    output: await result
  };
}
function getToolCaller(tool2) {
  return tool2?.experimental_toolCaller;
}
function stringifyWithBigIntAndCycles(value) {
  const ancestors = [];
  return JSON.stringify(value, function(_key, value2) {
    if (typeof value2 === "bigint") return value2.toString();
    if (typeof value2 !== "object" || value2 === null) return value2;
    while (ancestors.length > 0 && ancestors.at(-1) !== this) ancestors.pop();
    if (ancestors.includes(value2)) return "[Circular]";
    ancestors.push(value2);
    return value2;
  });
}

// node_modules/.bun/zod@4.6.7/node_modules/zod/v4/mini/schemas.js
var ZodMiniType = /* @__PURE__ */ $constructor("ZodMiniType", (inst, def) => {
  if (!inst._zod)
    throw new Error("Uninitialized schema in ZodMiniType.");
  $ZodType.init(inst, def);
  inst.def = def;
  inst.type = def.type;
}, {
  // `with` is an alias for `check`: the same function object, not a wrapper.
  get with() {
    return this.check;
  },
  set with(value) {
    own(this, "with", value);
  },
  parse(data, params) {
    return parse(this, data, params, { callee: this.parse });
  },
  parseAsync(data, params) {
    return parseAsync(this, data, params, { callee: this.parseAsync });
  },
  safeParse(data, params) {
    return safeParse(this, data, params);
  },
  safeParseAsync(data, params) {
    return safeParseAsync(this, data, params);
  },
  check(...checks) {
    const def = this.def;
    return this.clone({
      ...def,
      checks: [
        ...def.checks ?? [],
        ...checks.map((ch) => typeof ch === "function" ? { _zod: { check: ch, def: { check: "custom" }, onattach: [] } } : ch)
      ]
    }, { parent: true });
  },
  clone(_def, params) {
    return clone(this, _def, params);
  },
  brand() {
    return this;
  },
  register(reg, meta2) {
    reg.add(this, meta2);
    return this;
  },
  apply(fn, ...args) {
    return args.length === 0 ? fn(this) : fn(this, ...args);
  }
});
var ZodMiniString = /* @__PURE__ */ $constructor("ZodMiniString", (inst, def) => {
  $ZodString.init(inst, def);
  ZodMiniType.init(inst, def);
});
// @__NO_SIDE_EFFECTS__
function string2(params) {
  return _string(ZodMiniString, params);
}
var ZodMiniStringFormat = /* @__PURE__ */ $constructor("ZodMiniStringFormat", (inst, def) => {
  $ZodStringFormat.init(inst, def);
  ZodMiniString.init(inst, def);
});
var ZodMiniURL = /* @__PURE__ */ $constructor("ZodMiniURL", (inst, def) => {
  $ZodURL.init(inst, def);
  ZodMiniStringFormat.init(inst, def);
});
// @__NO_SIDE_EFFECTS__
function url(params) {
  return _url(ZodMiniURL, params);
}
var ZodMiniNumber = /* @__PURE__ */ $constructor("ZodMiniNumber", (inst, def) => {
  $ZodNumber.init(inst, def);
  ZodMiniType.init(inst, def);
});
// @__NO_SIDE_EFFECTS__
function number2(params) {
  return _number(ZodMiniNumber, params);
}
var ZodMiniNumberFormat = /* @__PURE__ */ $constructor("ZodMiniNumberFormat", (inst, def) => {
  $ZodNumberFormat.init(inst, def);
  ZodMiniNumber.init(inst, def);
});
function int(params) {
  return _int(ZodMiniNumberFormat, params);
}
var ZodMiniBoolean = /* @__PURE__ */ $constructor("ZodMiniBoolean", (inst, def) => {
  $ZodBoolean.init(inst, def);
  ZodMiniType.init(inst, def);
});
// @__NO_SIDE_EFFECTS__
function boolean2(params) {
  return _boolean(ZodMiniBoolean, params);
}
var ZodMiniNull = /* @__PURE__ */ $constructor("ZodMiniNull", (inst, def) => {
  $ZodNull.init(inst, def);
  ZodMiniType.init(inst, def);
});
// @__NO_SIDE_EFFECTS__
function _null3(params) {
  return _null(ZodMiniNull, params);
}
var ZodMiniAny = /* @__PURE__ */ $constructor("ZodMiniAny", (inst, def) => {
  $ZodAny.init(inst, def);
  ZodMiniType.init(inst, def);
});
// @__NO_SIDE_EFFECTS__
function any() {
  return _any(ZodMiniAny);
}
var ZodMiniUnknown = /* @__PURE__ */ $constructor("ZodMiniUnknown", (inst, def) => {
  $ZodUnknown.init(inst, def);
  ZodMiniType.init(inst, def);
});
// @__NO_SIDE_EFFECTS__
function unknown2() {
  return _unknown(ZodMiniUnknown);
}
var ZodMiniNever = /* @__PURE__ */ $constructor("ZodMiniNever", (inst, def) => {
  $ZodNever.init(inst, def);
  ZodMiniType.init(inst, def);
});
// @__NO_SIDE_EFFECTS__
function never(params) {
  return _never(ZodMiniNever, params);
}
var ZodMiniArray = /* @__PURE__ */ $constructor("ZodMiniArray", (inst, def) => {
  $ZodArray.init(inst, def);
  ZodMiniType.init(inst, def);
});
// @__NO_SIDE_EFFECTS__
function array2(element, params) {
  return new ZodMiniArray({
    type: "array",
    element,
    ...normalizeParams(params)
  });
}
var ZodMiniObject = /* @__PURE__ */ $constructor("ZodMiniObject", (inst, def) => {
  $ZodObject.init(inst, def);
  ZodMiniType.init(inst, def);
  installLazyProp(inst, "shape", (self) => self._zod.def.shape, false);
});
// @__NO_SIDE_EFFECTS__
function object2(shape, params) {
  const def = {
    type: "object",
    shape: shape ?? {},
    ...normalizeParams(params)
  };
  return new ZodMiniObject(def);
}
// @__NO_SIDE_EFFECTS__
function looseObject(shape, params) {
  return new ZodMiniObject({
    type: "object",
    shape,
    catchall: /* @__PURE__ */ unknown2(),
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function extend2(schema, shape) {
  return extend(schema, shape);
}
// @__NO_SIDE_EFFECTS__
function catchall(inst, catchall2) {
  return inst.clone(mergeDefs(inst._zod.def, { catchall: catchall2 }));
}
var ZodMiniUnion = /* @__PURE__ */ $constructor("ZodMiniUnion", (inst, def) => {
  $ZodUnion.init(inst, def);
  ZodMiniType.init(inst, def);
});
// @__NO_SIDE_EFFECTS__
function union2(options, params) {
  return new ZodMiniUnion({
    type: "union",
    options,
    ...normalizeParams(params)
  });
}
var ZodMiniDiscriminatedUnion = /* @__PURE__ */ $constructor("ZodMiniDiscriminatedUnion", (inst, def) => {
  $ZodDiscriminatedUnion.init(inst, def);
  ZodMiniType.init(inst, def);
});
// @__NO_SIDE_EFFECTS__
function discriminatedUnion2(discriminator, options, params) {
  return new ZodMiniDiscriminatedUnion({
    type: "union",
    options,
    discriminator,
    ...normalizeParams(params)
  });
}
var ZodMiniRecord = /* @__PURE__ */ $constructor("ZodMiniRecord", (inst, def) => {
  $ZodRecord.init(inst, def);
  ZodMiniType.init(inst, def);
});
// @__NO_SIDE_EFFECTS__
function record2(keyType, valueType, params) {
  if (!valueType || !valueType._zod) {
    return new ZodMiniRecord({
      type: "record",
      keyType: /* @__PURE__ */ string2(),
      valueType: keyType,
      ...normalizeParams(valueType)
    });
  }
  return new ZodMiniRecord({
    type: "record",
    keyType,
    valueType,
    ...normalizeParams(params)
  });
}
var ZodMiniEnum = /* @__PURE__ */ $constructor("ZodMiniEnum", (inst, def) => {
  $ZodEnum.init(inst, def);
  ZodMiniType.init(inst, def);
  inst.options = [...inst._zod.values];
});
// @__NO_SIDE_EFFECTS__
function _enum(values, params) {
  const entries = Array.isArray(values) ? Object.fromEntries(values.map((v) => [v, v])) : values;
  return new ZodMiniEnum({
    type: "enum",
    entries,
    ...normalizeParams(params)
  });
}
var ZodMiniLiteral = /* @__PURE__ */ $constructor("ZodMiniLiteral", (inst, def) => {
  $ZodLiteral.init(inst, def);
  ZodMiniType.init(inst, def);
});
// @__NO_SIDE_EFFECTS__
function literal2(value, params) {
  return new ZodMiniLiteral({
    type: "literal",
    values: Array.isArray(value) ? value : [value],
    ...normalizeParams(params)
  });
}
var ZodMiniTransform = /* @__PURE__ */ $constructor("ZodMiniTransform", (inst, def) => {
  $ZodTransform.init(inst, def);
  ZodMiniType.init(inst, def);
});
// @__NO_SIDE_EFFECTS__
function transform(fn) {
  return new ZodMiniTransform({
    type: "transform",
    transform: fn
  });
}
var ZodMiniOptional = /* @__PURE__ */ $constructor("ZodMiniOptional", (inst, def) => {
  $ZodOptional.init(inst, def);
  ZodMiniType.init(inst, def);
});
// @__NO_SIDE_EFFECTS__
function optional(innerType) {
  return new ZodMiniOptional({
    type: "optional",
    innerType
  });
}
var ZodMiniNullable = /* @__PURE__ */ $constructor("ZodMiniNullable", (inst, def) => {
  $ZodNullable.init(inst, def);
  ZodMiniType.init(inst, def);
});
// @__NO_SIDE_EFFECTS__
function nullable(innerType) {
  return new ZodMiniNullable({
    type: "nullable",
    innerType
  });
}
// @__NO_SIDE_EFFECTS__
function nullish(innerType) {
  return /* @__PURE__ */ optional(/* @__PURE__ */ nullable(innerType));
}
var ZodMiniPipe = /* @__PURE__ */ $constructor("ZodMiniPipe", (inst, def) => {
  $ZodPipe.init(inst, def);
  ZodMiniType.init(inst, def);
});
// @__NO_SIDE_EFFECTS__
function pipe(in_, out) {
  return new ZodMiniPipe({
    type: "pipe",
    in: in_,
    out
  });
}
var ZodMiniLazy = /* @__PURE__ */ $constructor("ZodMiniLazy", (inst, def) => {
  $ZodLazy.init(inst, def);
  ZodMiniType.init(inst, def);
});
// @__NO_SIDE_EFFECTS__
function _lazy(getter) {
  return new ZodMiniLazy({
    type: "lazy",
    getter
  });
}
var ZodMiniCustom = /* @__PURE__ */ $constructor("ZodMiniCustom", (inst, def) => {
  $ZodCustom.init(inst, def);
  ZodMiniType.init(inst, def);
});
// @__NO_SIDE_EFFECTS__
function custom2(fn, _params) {
  return _custom(ZodMiniCustom, fn ?? (() => true), _params);
}
// @__NO_SIDE_EFFECTS__
function refine(fn, _params = {}) {
  return _refine(ZodMiniCustom, fn, _params);
}
// @__NO_SIDE_EFFECTS__
function _instanceof2(cls, params = {}) {
  const inst = /* @__PURE__ */ custom2((data) => data instanceof cls, params);
  inst._zod.bag.Class = cls;
  inst._zod.check = (payload) => {
    if (!(payload.value instanceof cls)) {
      payload.issues.push({
        code: "invalid_type",
        expected: cls.name,
        input: payload.value,
        inst,
        path: [...inst._zod.def.path ?? []]
      });
    }
  };
  return inst;
}
// @__NO_SIDE_EFFECTS__
function json() {
  const jsonSchema2 = /* @__PURE__ */ _lazy(() => {
    return /* @__PURE__ */ union2([/* @__PURE__ */ string2(), /* @__PURE__ */ number2(), /* @__PURE__ */ boolean2(), /* @__PURE__ */ _null3(), /* @__PURE__ */ array2(jsonSchema2), /* @__PURE__ */ record2(/* @__PURE__ */ string2(), jsonSchema2)]);
  });
  return jsonSchema2;
}

// node_modules/.bun/@ai-sdk+gateway@4.0.146+969a6d035afea0f4/node_modules/@ai-sdk/gateway/dist/index.js
var import_oidc = __toESM(require_dist(), 1);
var GATEWAY_REALTIME_SUBPROTOCOL = "ai-gateway-realtime.v1";
var GATEWAY_TRANSCRIPTION_SUBPROTOCOL = "ai-gateway-transcription.v1";
var GATEWAY_SPEECH_SUBPROTOCOL = "ai-gateway-speech.v1";
var GATEWAY_AUTH_SUBPROTOCOL_PREFIX = "ai-gateway-auth.";
var GATEWAY_TEAM_SUBPROTOCOL_PREFIX = "ai-gateway-team.";
function getGatewayRealtimeProtocols(token, options) {
  return buildGatewayProtocols(GATEWAY_REALTIME_SUBPROTOCOL, token, options);
}
function getGatewayTranscriptionProtocols(token, options) {
  return buildGatewayProtocols(GATEWAY_TRANSCRIPTION_SUBPROTOCOL, token, options);
}
function getGatewaySpeechProtocols(token, options) {
  return buildGatewayProtocols(GATEWAY_SPEECH_SUBPROTOCOL, token, options);
}
function buildGatewayProtocols(marker5, token, options) {
  const protocols = [marker5, `${GATEWAY_AUTH_SUBPROTOCOL_PREFIX}${token}`];
  if (options?.teamIdOrSlug) protocols.push(`${GATEWAY_TEAM_SUBPROTOCOL_PREFIX}${encodeSubprotocolValue(options.teamIdOrSlug)}`);
  return protocols;
}
function encodeSubprotocolValue(value) {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/u, "");
}
var z = {
  any,
  array: array2,
  boolean: boolean2,
  catchall,
  describe: describe2,
  discriminatedUnion: discriminatedUnion2,
  enum: _enum,
  extend: extend2,
  instanceof: _instanceof2,
  int,
  json,
  length: _length,
  literal: literal2,
  maxLength: _maxLength,
  maximum: _lte,
  minLength: _minLength,
  minimum: _gte,
  never,
  nullable,
  nullish,
  number: number2,
  object: object2,
  optional,
  pipe,
  record: record2,
  refine,
  string: string2,
  transform,
  union: union2,
  unknown: unknown2,
  url
};
function describe2(schema, description) {
  const clone2 = schema.clone();
  globalRegistry.add(clone2, { description });
  return clone2;
}
var symbol$102 = /* @__PURE__ */ Symbol.for("vercel.ai.gateway.error");
var GatewayError = class GatewayError2 extends Error {
  constructor({ message, statusCode = 500, cause, generationId, isRetryable = statusCode != null && (statusCode === 408 || statusCode === 409 || statusCode === 429 || statusCode >= 500) }) {
    super(generationId ? `${message} [${generationId}]` : message);
    this[symbol$102] = true;
    this.statusCode = statusCode;
    this.cause = cause;
    this.generationId = generationId;
    this.isRetryable = isRetryable;
  }
  /**
  * Checks if the given error is a Gateway Error.
  * @param {unknown} error - The error to check.
  * @returns {boolean} True if the error is a Gateway Error, false otherwise.
  */
  static isInstance(error) {
    return GatewayError2.hasMarker(error);
  }
  static hasMarker(error) {
    return typeof error === "object" && error !== null && symbol$102 in error && error[symbol$102] === true;
  }
};
var name$92 = "GatewayAuthenticationError";
var marker$92 = `vercel.ai.gateway.error.${name$92}`;
var symbol$92 = Symbol.for(marker$92);
var GatewayAuthenticationError = class GatewayAuthenticationError2 extends GatewayError {
  constructor({ message = "Authentication failed", statusCode = 401, cause, generationId } = {}) {
    super({
      message,
      statusCode,
      cause,
      generationId
    });
    this[symbol$92] = true;
    this.name = name$92;
    this.type = "authentication_error";
  }
  static isInstance(error) {
    return GatewayError.hasMarker(error) && symbol$92 in error;
  }
  /**
  * Creates a contextual error message when authentication fails
  */
  static createContextualError({ apiKeyProvided, oidcTokenProvided, statusCode = 401, cause, generationId }) {
    let contextualMessage;
    if (apiKeyProvided) contextualMessage = `AI Gateway authentication failed: Invalid API key or token.

Create a new API key: https://vercel.com/d?to=%2F%5Bteam%5D%2F%7E%2Fai%2Fapi-keys

Provide an API key or Vercel access token via 'apiKey' option or 'AI_GATEWAY_API_KEY' environment variable.`;
    else if (oidcTokenProvided) contextualMessage = `AI Gateway authentication failed: Invalid OIDC token.

Run 'npx vercel link' to link your project, then 'vc env pull' to fetch the token.

Alternatively, use an API key: https://vercel.com/d?to=%2F%5Bteam%5D%2F%7E%2Fai%2Fapi-keys
or pass a Vercel access token via the 'apiKey' option.`;
    else contextualMessage = `AI Gateway authentication failed: No authentication provided.

Option 1 - API key:
Create an API key: https://vercel.com/d?to=%2F%5Bteam%5D%2F%7E%2Fai%2Fapi-keys
Provide via 'apiKey' option or 'AI_GATEWAY_API_KEY' environment variable.

Option 2 - Vercel access token:
Pass a Vercel personal access token or Vercel app access token via the 'apiKey' option.

Option 3 - OIDC token:
Run 'npx vercel link' to link your project, then 'vc env pull' to fetch the token.`;
    return new GatewayAuthenticationError2({
      message: contextualMessage,
      statusCode,
      cause,
      generationId
    });
  }
};
var name$82 = "GatewayInvalidRequestError";
var marker$82 = `vercel.ai.gateway.error.${name$82}`;
var symbol$82 = Symbol.for(marker$82);
var GatewayInvalidRequestError = class extends GatewayError {
  constructor({ message = "Invalid request", statusCode = 400, cause, generationId } = {}) {
    super({
      message,
      statusCode,
      cause,
      generationId
    });
    this[symbol$82] = true;
    this.name = name$82;
    this.type = "invalid_request_error";
  }
  static isInstance(error) {
    return GatewayError.hasMarker(error) && symbol$82 in error;
  }
};
var name$72 = "GatewayRateLimitError";
var marker$72 = `vercel.ai.gateway.error.${name$72}`;
var symbol$72 = Symbol.for(marker$72);
var GatewayRateLimitError = class extends GatewayError {
  constructor({ message = "Rate limit exceeded", statusCode = 429, cause, generationId } = {}) {
    super({
      message,
      statusCode,
      cause,
      generationId
    });
    this[symbol$72] = true;
    this.name = name$72;
    this.type = "rate_limit_exceeded";
  }
  static isInstance(error) {
    return GatewayError.hasMarker(error) && symbol$72 in error;
  }
};
var name$62 = "GatewayModelNotFoundError";
var marker$62 = `vercel.ai.gateway.error.${name$62}`;
var symbol$62 = Symbol.for(marker$62);
var modelNotFoundParamSchema = lazySchema(() => zodSchema(z.object({ modelId: z.string() })));
var GatewayModelNotFoundError = class extends GatewayError {
  constructor({ message = "Model not found", statusCode = 404, modelId, cause, generationId } = {}) {
    super({
      message,
      statusCode,
      cause,
      generationId
    });
    this[symbol$62] = true;
    this.name = name$62;
    this.type = "model_not_found";
    this.modelId = modelId;
  }
  static isInstance(error) {
    return GatewayError.hasMarker(error) && symbol$62 in error;
  }
};
var name$52 = "GatewayNotFoundError";
var marker$52 = `vercel.ai.gateway.error.${name$52}`;
var symbol$52 = Symbol.for(marker$52);
var GatewayNotFoundError = class extends GatewayError {
  constructor({ message = "Resource not found", statusCode = 404, cause, generationId } = {}) {
    super({
      message,
      statusCode,
      cause,
      generationId
    });
    this[symbol$52] = true;
    this.name = name$52;
    this.type = "not_found";
  }
  static isInstance(error) {
    return GatewayError.hasMarker(error) && symbol$52 in error;
  }
};
var name$42 = "GatewayInternalServerError";
var marker$42 = `vercel.ai.gateway.error.${name$42}`;
var symbol$42 = Symbol.for(marker$42);
var GatewayInternalServerError = class extends GatewayError {
  constructor({ message = "Internal server error", statusCode = 500, cause, generationId } = {}) {
    super({
      message,
      statusCode,
      cause,
      generationId
    });
    this[symbol$42] = true;
    this.name = name$42;
    this.type = "internal_server_error";
  }
  static isInstance(error) {
    return GatewayError.hasMarker(error) && symbol$42 in error;
  }
};
var name$32 = "GatewayFailedDependencyError";
var marker$32 = `vercel.ai.gateway.error.${name$32}`;
var symbol$32 = Symbol.for(marker$32);
var GatewayFailedDependencyError = class extends GatewayError {
  constructor({ message = "Failed dependency", statusCode = 424, cause, generationId } = {}) {
    super({
      message,
      statusCode,
      cause,
      generationId
    });
    this[symbol$32] = true;
    this.name = name$32;
    this.type = "failed_dependency";
  }
  static isInstance(error) {
    return GatewayError.hasMarker(error) && symbol$32 in error;
  }
};
var name$22 = "GatewayForbiddenError";
var marker$23 = `vercel.ai.gateway.error.${name$22}`;
var symbol$22 = Symbol.for(marker$23);
var forbiddenParamSchema = lazySchema(() => zodSchema(z.object({ ruleId: z.string() })));
var GatewayForbiddenError = class extends GatewayError {
  constructor({ message = "Forbidden", statusCode = 403, cause, generationId, ruleId } = {}) {
    super({
      message,
      statusCode,
      cause,
      generationId
    });
    this[symbol$22] = true;
    this.name = name$22;
    this.type = "forbidden";
    this.ruleId = ruleId;
  }
  static isInstance(error) {
    return GatewayError.hasMarker(error) && symbol$22 in error;
  }
};
var name$19 = "GatewayResponseError";
var marker$110 = `vercel.ai.gateway.error.${name$19}`;
var symbol$110 = Symbol.for(marker$110);
var GatewayResponseError = class extends GatewayError {
  constructor({ message = "Invalid response from Gateway", statusCode = 502, response, validationError, cause, generationId, isRetryable } = {}) {
    super({
      message,
      statusCode,
      cause,
      generationId,
      isRetryable
    });
    this[symbol$110] = true;
    this.name = name$19;
    this.type = "response_error";
    this.response = response;
    this.validationError = validationError;
  }
  static isInstance(error) {
    return GatewayError.hasMarker(error) && symbol$110 in error;
  }
};
async function createGatewayErrorFromResponse({ response, statusCode, defaultMessage = "Gateway request failed", cause, authMethod, isRetryable }) {
  const parseResult = await safeValidateTypes({
    value: response,
    schema: gatewayErrorResponseSchema
  });
  if (!parseResult.success) {
    const rawGenerationId = typeof response === "object" && response !== null && "generationId" in response ? response.generationId : void 0;
    return new GatewayResponseError({
      message: `Invalid error response format: ${defaultMessage}`,
      statusCode,
      response,
      validationError: parseResult.error,
      cause,
      generationId: rawGenerationId,
      isRetryable
    });
  }
  const validatedResponse = parseResult.value;
  const errorType = validatedResponse.error.type;
  const message = validatedResponse.error.message;
  const generationId = validatedResponse.generationId ?? void 0;
  switch (errorType) {
    case "authentication_error":
      return GatewayAuthenticationError.createContextualError({
        apiKeyProvided: authMethod === "api-key",
        oidcTokenProvided: authMethod === "oidc",
        statusCode,
        cause,
        generationId
      });
    case "invalid_request_error":
      return new GatewayInvalidRequestError({
        message,
        statusCode,
        cause,
        generationId
      });
    case "rate_limit_exceeded":
      return new GatewayRateLimitError({
        message,
        statusCode,
        cause,
        generationId
      });
    case "model_not_found": {
      const modelResult = await safeValidateTypes({
        value: validatedResponse.error.param,
        schema: modelNotFoundParamSchema
      });
      return new GatewayModelNotFoundError({
        message,
        statusCode,
        modelId: modelResult.success ? modelResult.value.modelId : void 0,
        cause,
        generationId
      });
    }
    case "not_found":
      return new GatewayNotFoundError({
        message,
        statusCode,
        cause,
        generationId
      });
    case "internal_server_error":
      return new GatewayInternalServerError({
        message,
        statusCode,
        cause,
        generationId
      });
    case "failed_dependency":
      return new GatewayFailedDependencyError({
        message,
        statusCode,
        cause,
        generationId
      });
    case "forbidden": {
      const ruleResult = await safeValidateTypes({
        value: validatedResponse.error.param,
        schema: forbiddenParamSchema
      });
      return new GatewayForbiddenError({
        message,
        statusCode,
        cause,
        generationId,
        ruleId: ruleResult.success ? ruleResult.value.ruleId : void 0
      });
    }
    default:
      return new GatewayInternalServerError({
        message,
        statusCode,
        cause,
        generationId
      });
  }
}
var gatewayErrorResponseSchema = lazySchema(() => zodSchema(z.object({
  error: z.object({
    message: z.string(),
    type: z.nullish(z.string()),
    param: z.nullish(z.unknown()),
    code: z.nullish(z.union([z.string(), z.number()]))
  }),
  generationId: z.nullish(z.string())
})));
function extractApiCallResponse(error) {
  if (error.data !== void 0) return error.data;
  if (error.responseBody != null) try {
    return secureJsonParse(error.responseBody);
  } catch {
    return error.responseBody;
  }
  return {};
}
var name3 = "GatewayTimeoutError";
var marker3 = `vercel.ai.gateway.error.${name3}`;
var symbol3 = Symbol.for(marker3);
var GatewayTimeoutError = class GatewayTimeoutError2 extends GatewayError {
  constructor({ message = "Request timed out", statusCode = 408, cause, generationId } = {}) {
    super({
      message,
      statusCode,
      cause,
      generationId
    });
    this[symbol3] = true;
    this.name = name3;
    this.type = "timeout_error";
  }
  static isInstance(error) {
    return GatewayError.hasMarker(error) && symbol3 in error;
  }
  /**
  * Creates a helpful timeout error message with troubleshooting guidance
  */
  static createTimeoutError({ originalMessage, statusCode = 408, cause, generationId }) {
    const message = `Gateway request timed out: ${originalMessage}

    This is a client-side timeout. To resolve this, increase your timeout configuration: https://vercel.com/docs/ai-gateway/capabilities/video-generation#extending-timeouts-for-node.js`;
    return new GatewayTimeoutError2({
      message,
      statusCode,
      cause,
      generationId
    });
  }
};
function isTimeoutError(error) {
  if (!(error instanceof Error)) return false;
  const errorCode = error.code;
  if (typeof errorCode === "string") return [
    "UND_ERR_HEADERS_TIMEOUT",
    "UND_ERR_BODY_TIMEOUT",
    "UND_ERR_CONNECT_TIMEOUT"
  ].includes(errorCode);
  return false;
}
async function asGatewayError(error, authMethod) {
  if ((error instanceof Error || typeof DOMException === "function" && error instanceof DOMException) && (error.name === "AbortError" || error.name === "TimeoutError")) throw error;
  if (GatewayError.isInstance(error)) return error;
  if (isTimeoutError(error)) return GatewayTimeoutError.createTimeoutError({
    originalMessage: error instanceof Error ? error.message : "Unknown error",
    cause: error
  });
  if (APICallError.isInstance(error)) {
    if (error.cause && isTimeoutError(error.cause)) return GatewayTimeoutError.createTimeoutError({
      originalMessage: error.message,
      cause: error
    });
    return await createGatewayErrorFromResponse({
      response: extractApiCallResponse(error),
      statusCode: error.statusCode ?? 500,
      defaultMessage: "Gateway request failed",
      cause: error,
      authMethod,
      isRetryable: error.isRetryable && (error.statusCode == null || error.statusCode < 400) ? true : void 0
    });
  }
  return await createGatewayErrorFromResponse({
    response: {},
    statusCode: 500,
    defaultMessage: error instanceof Error ? `Gateway request failed: ${error.message}` : "Unknown Gateway error",
    cause: error,
    authMethod
  });
}
var GATEWAY_AUTH_METHOD_HEADER = "ai-gateway-auth-method";
var VERCEL_AI_GATEWAY_TEAM_HEADER = "x-vercel-ai-gateway-team";
async function parseAuthMethod(headers) {
  const result = await safeValidateTypes({
    value: headers[GATEWAY_AUTH_METHOD_HEADER],
    schema: gatewayAuthMethodSchema
  });
  return result.success ? result.value : void 0;
}
var gatewayAuthMethodSchema = lazySchema(() => zodSchema(z.union([z.literal("api-key"), z.literal("oidc")])));
var KNOWN_MODEL_TYPES = [
  "embedding",
  "decision",
  "evaluation",
  "image",
  "language",
  "realtime",
  "reranking",
  "speech",
  "transcription",
  "video"
];
var GatewayFetchMetadata = class {
  constructor(config2) {
    this.config = config2;
  }
  async getAvailableModels() {
    try {
      const { value } = await getFromApi({
        url: `${this.config.baseURL}/config`,
        validateUrl: false,
        headers: this.config.headers ? await resolve(this.config.headers) : void 0,
        successfulResponseHandler: createJsonResponseHandler(gatewayAvailableModelsResponseSchema),
        failedResponseHandler: createJsonErrorResponseHandler({
          errorSchema: z.any(),
          errorToMessage: (data) => getErrorMessage(data) ?? "unknown error"
        }),
        fetch: this.config.fetch
      });
      return value;
    } catch (error) {
      throw await asGatewayError(error);
    }
  }
  async getCredits() {
    try {
      const baseUrl = new URL(this.config.baseURL);
      const headers = this.config.headers ? await resolve(this.config.headers) : void 0;
      const url2 = new URL("/v1/credits", baseUrl.origin);
      const teamIdOrSlug = getTeamIdOrSlug(headers);
      if (teamIdOrSlug) url2.searchParams.set(teamIdOrSlug.startsWith("team_") ? "teamId" : "slug", teamIdOrSlug);
      const { value } = await getFromApi({
        url: url2.toString(),
        validateUrl: false,
        headers,
        successfulResponseHandler: createJsonResponseHandler(gatewayCreditsResponseSchema),
        failedResponseHandler: createJsonErrorResponseHandler({
          errorSchema: z.any(),
          errorToMessage: (data) => getErrorMessage(data) ?? "unknown error"
        }),
        fetch: this.config.fetch
      });
      return value;
    } catch (error) {
      throw await asGatewayError(error);
    }
  }
};
function getTeamIdOrSlug(headers) {
  if (!headers) return void 0;
  for (const [name5, value] of Object.entries(headers)) if (name5.toLowerCase() === "x-vercel-ai-gateway-team") return value?.trim() || void 0;
}
var gatewayAvailableModelsResponseSchema = lazySchema(() => zodSchema(z.object({ models: z.pipe(z.array(z.object({
  id: z.string(),
  name: z.string(),
  description: z.nullish(z.string()),
  pricing: z.nullish(z.pipe(z.object({
    input: z.string(),
    output: z.string(),
    input_cache_read: z.nullish(z.string()),
    input_cache_write: z.nullish(z.string())
  }), z.transform(({ input, output, input_cache_read, input_cache_write }) => ({
    input,
    output,
    ...input_cache_read ? { cachedInputTokens: input_cache_read } : {},
    ...input_cache_write ? { cacheCreationInputTokens: input_cache_write } : {}
  })))),
  specification: z.object({
    specificationVersion: z.literal("v4"),
    provider: z.string(),
    modelId: z.string()
  }),
  modelType: z.nullish(z.string())
})), z.transform((models) => models.filter((m) => m.modelType == null || KNOWN_MODEL_TYPES.includes(m.modelType)))) })));
var gatewayCreditsResponseSchema = lazySchema(() => zodSchema(z.pipe(z.object({
  balance: z.string(),
  total_used: z.string()
}), z.transform(({ balance, total_used }) => ({
  balance,
  totalUsed: total_used
})))));
var GatewaySpendReport = class {
  constructor(config2) {
    this.config = config2;
  }
  async getSpendReport(params) {
    try {
      const baseUrl = new URL(this.config.baseURL);
      const searchParams = new URLSearchParams();
      searchParams.set("start_date", params.startDate);
      searchParams.set("end_date", params.endDate);
      if (params.groupBy) searchParams.set("group_by", params.groupBy);
      if (params.datePart) searchParams.set("date_part", params.datePart);
      if (params.userId) searchParams.set("user_id", params.userId);
      if (params.model) searchParams.set("model", params.model);
      if (params.provider) searchParams.set("provider", params.provider);
      if (params.credentialType) searchParams.set("credential_type", params.credentialType);
      if (params.tags && params.tags.length > 0) searchParams.set("tags", params.tags.join(","));
      const { value } = await getFromApi({
        url: `${baseUrl.origin}/v1/report?${searchParams.toString()}`,
        validateUrl: false,
        headers: this.config.headers ? await resolve(this.config.headers) : void 0,
        successfulResponseHandler: createJsonResponseHandler(gatewaySpendReportResponseSchema),
        failedResponseHandler: createJsonErrorResponseHandler({
          errorSchema: z.any(),
          errorToMessage: (data) => getErrorMessage(data) ?? "unknown error"
        }),
        fetch: this.config.fetch
      });
      return value;
    } catch (error) {
      throw await asGatewayError(error);
    }
  }
};
var gatewaySpendReportResponseSchema = lazySchema(() => zodSchema(z.object({ results: z.array(z.pipe(z.object({
  day: z.optional(z.string()),
  hour: z.optional(z.string()),
  user: z.optional(z.string()),
  model: z.optional(z.string()),
  tag: z.optional(z.string()),
  provider: z.optional(z.string()),
  credential_type: z.optional(z.enum(["byok", "system"])),
  total_cost: z.number(),
  market_cost: z.optional(z.number()),
  input_tokens: z.optional(z.number()),
  output_tokens: z.optional(z.number()),
  cached_input_tokens: z.optional(z.number()),
  cache_creation_input_tokens: z.optional(z.number()),
  reasoning_tokens: z.optional(z.number()),
  request_count: z.optional(z.number())
}), z.transform(({ credential_type, total_cost, market_cost, input_tokens, output_tokens, cached_input_tokens, cache_creation_input_tokens, reasoning_tokens, request_count, ...rest }) => ({
  ...rest,
  ...credential_type !== void 0 ? { credentialType: credential_type } : {},
  totalCost: total_cost,
  ...market_cost !== void 0 ? { marketCost: market_cost } : {},
  ...input_tokens !== void 0 ? { inputTokens: input_tokens } : {},
  ...output_tokens !== void 0 ? { outputTokens: output_tokens } : {},
  ...cached_input_tokens !== void 0 ? { cachedInputTokens: cached_input_tokens } : {},
  ...cache_creation_input_tokens !== void 0 ? { cacheCreationInputTokens: cache_creation_input_tokens } : {},
  ...reasoning_tokens !== void 0 ? { reasoningTokens: reasoning_tokens } : {},
  ...request_count !== void 0 ? { requestCount: request_count } : {}
})))) })));
var GatewayGenerationInfoFetcher = class {
  constructor(config2) {
    this.config = config2;
  }
  async getGenerationInfo(params) {
    try {
      const baseUrl = new URL(this.config.baseURL);
      const { value } = await getFromApi({
        url: `${baseUrl.origin}/v1/generation?id=${encodeURIComponent(params.id)}`,
        validateUrl: false,
        headers: this.config.headers ? await resolve(this.config.headers) : void 0,
        successfulResponseHandler: createJsonResponseHandler(gatewayGenerationInfoResponseSchema),
        failedResponseHandler: createJsonErrorResponseHandler({
          errorSchema: z.any(),
          errorToMessage: (data) => getErrorMessage(data) ?? "unknown error"
        }),
        fetch: this.config.fetch
      });
      return value;
    } catch (error) {
      throw await asGatewayError(error);
    }
  }
};
var gatewayGenerationInfoResponseSchema = lazySchema(() => zodSchema(z.pipe(z.object({ data: z.pipe(z.object({
  id: z.string(),
  total_cost: z.number(),
  market_cost: z.nullish(z.number()),
  surcharge_cost: z.nullish(z.number()),
  gateway_cost: z.nullish(z.number()),
  upstream_inference_cost: z.number(),
  usage: z.number(),
  created_at: z.string(),
  model: z.string(),
  is_byok: z.boolean(),
  provider_name: z.string(),
  streamed: z.boolean(),
  finish_reason: z.string(),
  latency: z.number(),
  generation_time: z.number(),
  native_tokens_prompt: z.number(),
  native_tokens_completion: z.number(),
  native_tokens_reasoning: z.number(),
  native_tokens_cached: z.number(),
  native_tokens_cache_creation: z.number(),
  billable_web_search_calls: z.number()
}), z.transform(({ total_cost, market_cost, surcharge_cost, gateway_cost, upstream_inference_cost, created_at, is_byok, provider_name, finish_reason, generation_time, native_tokens_prompt, native_tokens_completion, native_tokens_reasoning, native_tokens_cached, native_tokens_cache_creation, billable_web_search_calls, ...rest }) => ({
  ...rest,
  totalCost: total_cost,
  ...market_cost != null ? { marketCost: market_cost } : {},
  ...surcharge_cost != null ? { surchargeCost: surcharge_cost } : {},
  ...gateway_cost != null ? { gatewayCost: gateway_cost } : {},
  upstreamInferenceCost: upstream_inference_cost,
  createdAt: created_at,
  isByok: is_byok,
  providerName: provider_name,
  finishReason: finish_reason,
  generationTime: generation_time,
  promptTokens: native_tokens_prompt,
  completionTokens: native_tokens_completion,
  reasoningTokens: native_tokens_reasoning,
  cachedTokens: native_tokens_cached,
  cacheCreationTokens: native_tokens_cache_creation,
  billableWebSearchCalls: billable_web_search_calls
}))) }), z.transform(({ data }) => data))));
var GatewayBatch = class {
  constructor(config2) {
    this.config = config2;
    this.specificationVersion = "v4";
    this.supportedUrls = { "*/*": [/.*/] };
    this.provider = `${config2.provider}.batch`;
  }
  /**
  * Starts a durable batch of text-generation requests through the Gateway's
  * async batch surface (`POST {baseURL}/batch/start`). The returned
  * `batchId` is the Gateway job id — provider-native batch ids stay
  * server-side, so status and results always route back through the
  * Gateway job.
  */
  async doStartBatch({ requests, providerOptions, headers, abortSignal, webhookUrl }) {
    assertTextBatchRequests(requests);
    const modelId = validateSingleModel(requests);
    const resolvedHeaders = this.config.headers ? await resolve(this.config.headers) : void 0;
    const idempotencyKey = getGatewayBatchIdempotencyKey(providerOptions);
    const forwardedProviderOptions = omitGatewayIdempotencyKey(providerOptions);
    try {
      const { value: responseBody } = await postJsonToApi({
        url: this.getBatchUrl("start"),
        headers: combineHeaders(resolvedHeaders, headers, { "ai-model-id": modelId }, await resolve(this.config.o11yHeaders), idempotencyKey != null ? { "idempotency-key": idempotencyKey } : void 0),
        body: {
          ...webhookUrl != null && { callbackUrl: webhookUrl },
          requests: requests.map((request) => ({
            id: request.id,
            type: request.type,
            modelId: request.modelId,
            options: maybeEncodeBatchFileParts(request.options)
          })),
          ...forwardedProviderOptions != null && { providerOptions: forwardedProviderOptions }
        },
        successfulResponseHandler: createJsonResponseHandler(gatewayBatchStartResponseSchema),
        failedResponseHandler: createJsonErrorResponseHandler({
          errorSchema: z.any(),
          errorToMessage: (data) => getErrorMessage(data) ?? "unknown error"
        }),
        ...abortSignal && { abortSignal },
        fetch: this.config.fetch
      });
      return {
        batchId: responseBody.batchId,
        ...convertGatewayBatchStatus(responseBody),
        warnings: responseBody.warnings ?? []
      };
    } catch (error) {
      if (isAbortOrTimeoutError(error)) throw error;
      throw await asGatewayError(error, await parseAuthMethod(resolvedHeaders ?? {}));
    }
  }
  /**
  * Retrieves the lifecycle status of a Gateway batch job
  * (`POST {baseURL}/batch/status`).
  */
  async doGetBatchStatus({ batchId, headers, abortSignal }) {
    const resolvedHeaders = this.config.headers ? await resolve(this.config.headers) : void 0;
    try {
      const { value: responseBody } = await postJsonToApi({
        url: this.getBatchUrl("status"),
        headers: combineHeaders(resolvedHeaders, headers, await resolve(this.config.o11yHeaders)),
        body: { batchId },
        successfulResponseHandler: createJsonResponseHandler(gatewayBatchStatusResponseSchema),
        failedResponseHandler: createJsonErrorResponseHandler({
          errorSchema: z.any(),
          errorToMessage: (data) => getErrorMessage(data) ?? "unknown error"
        }),
        ...abortSignal && { abortSignal },
        fetch: this.config.fetch
      });
      return convertGatewayBatchStatus(responseBody);
    } catch (error) {
      if (isAbortOrTimeoutError(error)) throw error;
      throw await asGatewayError(error, await parseAuthMethod(resolvedHeaders ?? {}));
    }
  }
  /**
  * Streams the per-request results of a terminal Gateway batch job
  * (`POST {baseURL}/batch/results`, `application/x-ndjson`: one
  * `BatchV4ItemResult` JSON object per line). Items are validated minimally
  * (id + status) and passed through — the Gateway sanitizes them
  * server-side. The route responds 400 while the batch is non-terminal.
  */
  async doGetBatchResults({ batchId, headers, abortSignal }) {
    const resolvedHeaders = this.config.headers ? await resolve(this.config.headers) : void 0;
    try {
      const { value: lines } = await postJsonToApi({
        url: this.getBatchUrl("results"),
        headers: combineHeaders(resolvedHeaders, headers, await resolve(this.config.o11yHeaders)),
        body: { batchId },
        successfulResponseHandler: createJsonLinesResponseHandler(gatewayBatchItemResultLineSchema, { maxLineBytes: this.config.maxLineBytes }),
        failedResponseHandler: createJsonErrorResponseHandler({
          errorSchema: z.any(),
          errorToMessage: (data) => getErrorMessage(data) ?? "unknown error"
        }),
        ...abortSignal && { abortSignal },
        fetch: this.config.fetch
      });
      return convertAsyncIteratorToReadableStream(convertGatewayBatchResultLines(lines));
    } catch (error) {
      if (isAbortOrTimeoutError(error)) throw error;
      throw await asGatewayError(error, await parseAuthMethod(resolvedHeaders ?? {}));
    }
  }
  /** Requests cancellation; status and partial results remain separate reads. */
  async doCancelBatch({ batchId, headers, abortSignal }) {
    const resolvedHeaders = this.config.headers ? await resolve(this.config.headers) : void 0;
    try {
      const { value: responseBody } = await postJsonToApi({
        url: this.getBatchUrl("cancel"),
        headers: combineHeaders(resolvedHeaders, headers, await resolve(this.config.o11yHeaders)),
        body: { batchId },
        successfulResponseHandler: createJsonResponseHandler(gatewayBatchStatusResponseSchema),
        failedResponseHandler: createJsonErrorResponseHandler({
          errorSchema: z.any(),
          errorToMessage: (data) => getErrorMessage(data) ?? "unknown error"
        }),
        ...abortSignal && { abortSignal },
        fetch: this.config.fetch
      });
      return { ...responseBody.providerMetadata != null && { providerMetadata: responseBody.providerMetadata } };
    } catch (error) {
      if (isAbortOrTimeoutError(error)) throw error;
      throw await asGatewayError(error, await parseAuthMethod(resolvedHeaders ?? {}));
    }
  }
  getBatchUrl(path) {
    return `${this.config.baseURL}/batch/${path}`;
  }
};
function maybeEncodeBatchFileParts(options) {
  for (const message of options.prompt) {
    if (!Array.isArray(message.content)) continue;
    for (const part of message.content) if (part.type === "file" || part.type === "reasoning-file") part.data = maybeBase64EncodeFileData$1(part.data);
    else if (part.type === "tool-result" && part.output.type === "content") {
      for (const contentPart of part.output.value) if (contentPart.type === "file") contentPart.data = maybeBase64EncodeFileData$1(contentPart.data);
    }
  }
  return options;
}
function maybeBase64EncodeFileData$1(data) {
  if (data.type === "data") {
    const bytes = data.data;
    if (bytes instanceof Uint8Array) return {
      ...data,
      data: Buffer.from(bytes).toString("base64")
    };
  }
  return data;
}
function validateSingleModel(requests) {
  const modelId = requests[0]?.modelId;
  if (modelId == null) throw new InvalidArgumentError({
    argument: "requests",
    message: "The AI Gateway Batch API requires at least one request."
  });
  for (const request of requests) if (request.modelId !== modelId) throw new InvalidArgumentError({
    argument: "requests",
    message: `The AI Gateway Batch API requires all requests in a batch to use the same model. Found "${modelId}" and "${request.modelId}".`
  });
  return modelId;
}
function assertTextBatchRequests(requests) {
  for (const request of requests) {
    const requestType = request.type;
    if (requestType !== "text") throw new UnsupportedFunctionalityError({
      functionality: `batch request type: ${requestType}`,
      message: `The AI Gateway Batch API does not support batch requests with type "${requestType}".`
    });
  }
}
function getGatewayBatchIdempotencyKey(providerOptions) {
  const gatewayOptions = providerOptions?.gateway;
  if (gatewayOptions == null || typeof gatewayOptions !== "object" || Array.isArray(gatewayOptions)) return;
  const key = gatewayOptions.idempotencyKey;
  return typeof key === "string" && key.length > 0 ? key : void 0;
}
function omitGatewayIdempotencyKey(providerOptions) {
  const gatewayOptions = providerOptions?.gateway;
  if (gatewayOptions == null || typeof gatewayOptions !== "object" || Array.isArray(gatewayOptions) || !("idempotencyKey" in gatewayOptions)) return providerOptions;
  const { idempotencyKey: _idempotencyKey, ...restGatewayOptions } = gatewayOptions;
  const restProviderOptions = { ...providerOptions };
  if (Object.keys(restGatewayOptions).length === 0) delete restProviderOptions.gateway;
  else restProviderOptions.gateway = restGatewayOptions;
  if (Object.keys(restProviderOptions).length === 0) return;
  return restProviderOptions;
}
function isAbortOrTimeoutError(error) {
  if (!(error instanceof Error || error instanceof DOMException)) return false;
  return error.name === "AbortError" || error.name === "TimeoutError";
}
function convertGatewayBatchStatus(body) {
  const requestCounts = normalizeBatchRequestCounts({
    total: body.requestCounts?.total,
    pending: body.requestCounts?.pending,
    completed: body.requestCounts?.completed,
    failed: body.requestCounts?.failed
  });
  return {
    status: body.status,
    ...body.rawStatus != null && { rawStatus: body.rawStatus },
    ...requestCounts != null && { requestCounts },
    ...body.error != null && { error: {
      message: body.error.message,
      ...body.error.type != null && { type: body.error.type },
      ...body.error.code != null && { code: body.error.code },
      ...body.error.statusCode != null && { statusCode: body.error.statusCode }
    } },
    ...body.createdAt != null && { createdAt: body.createdAt },
    ...body.expiresAt != null && { expiresAt: body.expiresAt },
    ...body.providerMetadata != null && { providerMetadata: body.providerMetadata }
  };
}
async function* convertGatewayBatchResultLines(lines) {
  for await (const line of lines) {
    const item = line;
    if (item.status === "succeeded") {
      const response = item.result?.response;
      if (response !== void 0 && typeof response.timestamp === "string") response.timestamp = new Date(response.timestamp);
    }
    yield item;
  }
}
var gatewayBatchItemResultLineSchema = lazySchema(() => zodSchema(z.catchall(z.object({
  type: z.literal("text"),
  id: z.string(),
  status: z.enum([
    "cancelled",
    "expired",
    "failed",
    "succeeded"
  ])
}), z.unknown())));
var gatewayBatchErrorSchema = () => z.object({
  message: z.string(),
  type: z.nullish(z.string()),
  code: z.nullish(z.string()),
  statusCode: z.nullish(z.number())
});
var gatewayBatchRequestCountsSchema = () => z.object({
  total: z.nullish(z.number()),
  pending: z.nullish(z.number()),
  completed: z.nullish(z.number()),
  failed: z.nullish(z.number())
});
var gatewayBatchProviderMetadataSchema = () => z.record(z.string(), z.record(z.string(), z.unknown()));
var gatewayBatchStatusFieldsSchema = () => z.object({
  status: z.enum([
    "completed",
    "failed",
    "pending"
  ]),
  rawStatus: z.nullish(z.string()),
  requestCounts: z.nullish(gatewayBatchRequestCountsSchema()),
  error: z.nullish(gatewayBatchErrorSchema()),
  createdAt: z.nullish(z.string()),
  expiresAt: z.nullish(z.string()),
  providerMetadata: z.nullish(gatewayBatchProviderMetadataSchema())
});
var gatewayBatchStartResponseSchema = lazySchema(() => zodSchema(z.extend(gatewayBatchStatusFieldsSchema(), {
  batchId: z.string(),
  warnings: z.nullish(z.array(z.catchall(z.object({
    requestId: z.nullish(z.string()),
    warning: z.unknown()
  }), z.unknown())))
})));
var gatewayBatchStatusResponseSchema = lazySchema(() => zodSchema(gatewayBatchStatusFieldsSchema()));
var GatewayLanguageModel = class GatewayLanguageModel2 {
  static [WORKFLOW_SERIALIZE](model) {
    return serializeModelOptions({
      modelId: model.modelId,
      config: model.config
    });
  }
  static [WORKFLOW_DESERIALIZE](options) {
    return new GatewayLanguageModel2(options.modelId, options.config);
  }
  constructor(modelId, config2) {
    this.modelId = modelId;
    this.config = config2;
    this.specificationVersion = "v4";
    this.supportedUrls = { "*/*": [/.*/] };
  }
  get provider() {
    return this.config.provider;
  }
  async getArgs(options) {
    const { abortSignal: _abortSignal, ...optionsWithoutSignal } = options;
    return {
      args: this.maybeEncodeFileParts(optionsWithoutSignal),
      warnings: []
    };
  }
  async doGenerate(options) {
    const { args, warnings } = await this.getArgs(options);
    const { abortSignal } = options;
    const resolvedHeaders = this.config.headers ? await resolve(this.config.headers) : void 0;
    try {
      const { responseHeaders, value: responseBody, rawValue: rawResponse } = await postJsonToApi({
        url: this.getUrl(),
        headers: combineHeaders(resolvedHeaders, options.headers, this.getModelConfigHeaders(this.modelId, false), await resolve(this.config.o11yHeaders)),
        body: args,
        successfulResponseHandler: createJsonResponseHandler(z.any()),
        failedResponseHandler: createJsonErrorResponseHandler({
          errorSchema: z.any(),
          errorToMessage: (data) => getErrorMessage(data) ?? "unknown error"
        }),
        ...abortSignal && { abortSignal },
        fetch: this.config.fetch
      });
      return {
        ...responseBody,
        request: { body: args },
        response: {
          headers: responseHeaders,
          body: rawResponse
        },
        warnings: [...responseBody.warnings ?? [], ...warnings]
      };
    } catch (error) {
      throw await asGatewayError(error, await parseAuthMethod(resolvedHeaders ?? {}));
    }
  }
  async doStream(options) {
    const { args, warnings } = await this.getArgs(options);
    const { abortSignal } = options;
    const resolvedHeaders = this.config.headers ? await resolve(this.config.headers) : void 0;
    try {
      const { value: response, responseHeaders } = await postJsonToApi({
        url: this.getUrl(),
        headers: combineHeaders(resolvedHeaders, options.headers, this.getModelConfigHeaders(this.modelId, true), await resolve(this.config.o11yHeaders)),
        body: args,
        successfulResponseHandler: createEventSourceResponseHandler(z.any()),
        failedResponseHandler: createJsonErrorResponseHandler({
          errorSchema: z.any(),
          errorToMessage: (data) => getErrorMessage(data) ?? "unknown error"
        }),
        ...abortSignal && { abortSignal },
        fetch: this.config.fetch
      });
      return {
        stream: response.pipeThrough(new TransformStream({
          start(controller) {
            if (warnings.length > 0) controller.enqueue({
              type: "stream-start",
              warnings
            });
          },
          transform(chunk, controller) {
            if (chunk.success) {
              const streamPart = chunk.value;
              if (streamPart.type === "raw" && !options.includeRawChunks) return;
              if (streamPart.type === "response-metadata" && streamPart.timestamp && typeof streamPart.timestamp === "string") streamPart.timestamp = new Date(streamPart.timestamp);
              controller.enqueue(streamPart);
            } else controller.error(chunk.error);
          }
        })),
        request: { body: args },
        response: { headers: responseHeaders }
      };
    } catch (error) {
      throw await asGatewayError(error, await parseAuthMethod(resolvedHeaders ?? {}));
    }
  }
  /**
  * Encodes inline `Uint8Array` file data to a base64 string in place.
  * @param options - The options to encode.
  * @returns The options with the file data encoded.
  */
  maybeEncodeFileParts(options) {
    for (const message of options.prompt) {
      if (!Array.isArray(message.content)) continue;
      for (const part of message.content) if (part.type === "file" || part.type === "reasoning-file") part.data = maybeBase64EncodeFileData(part.data);
      else if (part.type === "tool-result" && part.output.type === "content") {
        for (const contentPart of part.output.value) if (contentPart.type === "file") contentPart.data = maybeBase64EncodeFileData(contentPart.data);
      }
    }
    return options;
  }
  getUrl() {
    return `${this.config.baseURL}/language-model`;
  }
  getModelConfigHeaders(modelId, streaming) {
    return {
      "ai-language-model-specification-version": "4",
      "ai-language-model-id": modelId,
      "ai-language-model-streaming": String(streaming)
    };
  }
};
function maybeBase64EncodeFileData(data) {
  if (data.type === "data") {
    const bytes = data.data;
    if (bytes instanceof Uint8Array) return {
      ...data,
      data: Buffer.from(bytes).toString("base64")
    };
  }
  return data;
}
var GatewayEmbeddingModel = class GatewayEmbeddingModel2 {
  static [WORKFLOW_SERIALIZE](model) {
    return serializeModelOptions({
      modelId: model.modelId,
      config: model.config
    });
  }
  static [WORKFLOW_DESERIALIZE](options) {
    return new GatewayEmbeddingModel2(options.modelId, options.config);
  }
  constructor(modelId, config2) {
    this.modelId = modelId;
    this.config = config2;
    this.specificationVersion = "v4";
    this.maxEmbeddingsPerCall = 2048;
    this.supportsParallelCalls = true;
  }
  get provider() {
    return this.config.provider;
  }
  async doEmbed({ values, dimensions, headers, abortSignal, providerOptions }) {
    const resolvedHeaders = this.config.headers ? await resolve(this.config.headers) : void 0;
    try {
      const { responseHeaders, value: responseBody, rawValue } = await postJsonToApi({
        url: this.getUrl(),
        headers: combineHeaders(resolvedHeaders, headers ?? {}, this.getModelConfigHeaders(), await resolve(this.config.o11yHeaders)),
        body: {
          values,
          dimensions,
          ...providerOptions ? { providerOptions } : {}
        },
        successfulResponseHandler: createJsonResponseHandler(gatewayEmbeddingResponseSchema),
        failedResponseHandler: createJsonErrorResponseHandler({
          errorSchema: z.any(),
          errorToMessage: (data) => getErrorMessage(data) ?? "unknown error"
        }),
        ...abortSignal && { abortSignal },
        fetch: this.config.fetch
      });
      return {
        embeddings: responseBody.embeddings,
        usage: responseBody.usage ?? void 0,
        providerMetadata: responseBody.providerMetadata,
        response: {
          headers: responseHeaders,
          body: rawValue
        },
        warnings: responseBody.warnings ?? []
      };
    } catch (error) {
      throw await asGatewayError(error, await parseAuthMethod(resolvedHeaders ?? {}));
    }
  }
  getUrl() {
    return `${this.config.baseURL}/embedding-model`;
  }
  getModelConfigHeaders() {
    return {
      "ai-embedding-model-specification-version": "4",
      "ai-model-id": this.modelId
    };
  }
};
var gatewayEmbeddingWarningSchema = () => z.discriminatedUnion("type", [
  z.object({
    type: z.literal("unsupported"),
    feature: z.string(),
    details: z.optional(z.string())
  }),
  z.object({
    type: z.literal("compatibility"),
    feature: z.string(),
    details: z.optional(z.string())
  }),
  z.object({
    type: z.literal("deprecated"),
    setting: z.string(),
    message: z.string()
  }),
  z.object({
    type: z.literal("other"),
    message: z.string()
  })
]);
var gatewayEmbeddingResponseSchema = lazySchema(() => zodSchema(z.object({
  embeddings: z.array(z.array(z.number())),
  usage: z.nullish(z.object({ tokens: z.number() })),
  warnings: z.optional(z.array(gatewayEmbeddingWarningSchema())),
  providerMetadata: z.optional(z.record(z.string(), z.record(z.string(), z.unknown())))
})));
var GatewayImageModel = class GatewayImageModel2 {
  static [WORKFLOW_SERIALIZE](model) {
    return serializeModelOptions({
      modelId: model.modelId,
      config: model.config
    });
  }
  static [WORKFLOW_DESERIALIZE](options) {
    return new GatewayImageModel2(options.modelId, options.config);
  }
  constructor(modelId, config2) {
    this.modelId = modelId;
    this.config = config2;
    this.specificationVersion = "v4";
    this.maxImagesPerCall = Number.MAX_SAFE_INTEGER;
  }
  get provider() {
    return this.config.provider;
  }
  async doGenerate({ prompt, n, size, aspectRatio, seed, files, mask, providerOptions, headers, abortSignal }) {
    const gatewayOptions = providerOptions?.gateway;
    const streamingImageDecoding = gatewayOptions?.experimental_streamingImageDecoding === true;
    let requestProviderOptions = providerOptions;
    if (gatewayOptions && "experimental_streamingImageDecoding" in gatewayOptions) {
      const { experimental_streamingImageDecoding: _, ...serviceOptions } = gatewayOptions;
      requestProviderOptions = { ...providerOptions };
      if (Object.keys(serviceOptions).length > 0) requestProviderOptions.gateway = serviceOptions;
      else delete requestProviderOptions.gateway;
      if (Object.keys(requestProviderOptions).length === 0) requestProviderOptions = void 0;
    }
    const resolvedHeaders = this.config.headers ? await resolve(this.config.headers) : void 0;
    try {
      const { responseHeaders, value: responseBody } = await postJsonToApi({
        url: this.getUrl(),
        headers: combineHeaders(resolvedHeaders, headers ?? {}, this.getModelConfigHeaders(), await resolve(this.config.o11yHeaders)),
        body: {
          prompt,
          n,
          ...size && { size },
          ...aspectRatio && { aspectRatio },
          ...seed != null && { seed },
          ...requestProviderOptions && { providerOptions: requestProviderOptions },
          ...files && { files: files.map((file) => maybeEncodeImageFile(file)) },
          ...mask && { mask: maybeEncodeImageFile(mask) }
        },
        successfulResponseHandler: createJsonResponseHandler(gatewayImageResponseSchema, streamingImageDecoding ? { experimental_binaryFields: ["images[*]"] } : void 0),
        failedResponseHandler: createJsonErrorResponseHandler({
          errorSchema: z.any(),
          errorToMessage: (data) => getErrorMessage(data) ?? "unknown error"
        }),
        ...abortSignal && { abortSignal },
        fetch: this.config.fetch
      });
      return {
        images: toImageModelImages(responseBody.images),
        ...responseBody.isRetryable != null && { isRetryable: responseBody.isRetryable },
        warnings: responseBody.warnings ?? [],
        providerMetadata: responseBody.providerMetadata,
        response: {
          timestamp: /* @__PURE__ */ new Date(),
          modelId: this.modelId,
          headers: responseHeaders
        },
        ...responseBody.usage != null && { usage: {
          inputTokens: responseBody.usage.inputTokens ?? void 0,
          outputTokens: responseBody.usage.outputTokens ?? void 0,
          totalTokens: responseBody.usage.totalTokens ?? void 0
        } }
      };
    } catch (error) {
      throw await asGatewayError(error, await parseAuthMethod(resolvedHeaders ?? {}));
    }
  }
  getUrl() {
    return `${this.config.baseURL}/image-model`;
  }
  getModelConfigHeaders() {
    return {
      "ai-image-model-specification-version": "4",
      "ai-model-id": this.modelId
    };
  }
};
function maybeEncodeImageFile(file) {
  if (file.type === "file" && file.data instanceof Uint8Array) return {
    ...file,
    data: convertUint8ArrayToBase64(file.data)
  };
  return file;
}
function toImageModelImages(images) {
  if (images.every((image) => typeof image === "string")) return images;
  return images.map((image) => typeof image === "string" ? convertBase64ToUint8Array(image) : image);
}
var providerMetadataEntrySchema$3 = () => z.catchall(z.object({ images: z.optional(z.array(z.unknown())) }), z.unknown());
var gatewayImageWarningSchema = () => z.discriminatedUnion("type", [
  z.object({
    type: z.literal("unsupported"),
    feature: z.string(),
    details: z.optional(z.string())
  }),
  z.object({
    type: z.literal("compatibility"),
    feature: z.string(),
    details: z.optional(z.string())
  }),
  z.object({
    type: z.literal("deprecated"),
    setting: z.string(),
    message: z.string()
  }),
  z.object({
    type: z.literal("other"),
    message: z.string()
  })
]);
var gatewayImageUsageSchema = () => z.object({
  inputTokens: z.nullish(z.number()),
  outputTokens: z.nullish(z.number()),
  totalTokens: z.nullish(z.number())
});
var gatewayImageResponseSchema = lazySchema(() => zodSchema(z.object({
  images: z.array(z.union([z.string(), z.instanceof(Uint8Array)])),
  isRetryable: z.optional(z.boolean()),
  warnings: z.optional(z.array(gatewayImageWarningSchema())),
  providerMetadata: z.optional(z.record(z.string(), providerMetadataEntrySchema$3())),
  usage: z.optional(gatewayImageUsageSchema())
})));
var GatewayVideoModel = class {
  constructor(modelId, config2) {
    this.modelId = modelId;
    this.config = config2;
    this.specificationVersion = "v4";
    this.maxVideosPerCall = Number.MAX_SAFE_INTEGER;
  }
  get provider() {
    return this.config.provider;
  }
  async doGenerate(options) {
    const { headers, abortSignal } = options;
    const resolvedHeaders = this.config.headers ? await resolve(this.config.headers) : void 0;
    try {
      const { responseHeaders, value: responseBody } = await postJsonToApi({
        url: this.getUrl(),
        headers: combineHeaders(resolvedHeaders, headers ?? {}, this.getModelConfigHeaders(), await resolve(this.config.o11yHeaders), { accept: "text/event-stream" }),
        body: this.buildRequestBody(options),
        successfulResponseHandler: async ({ response, url: url2, requestBodyValues }) => {
          if (response.body == null) throw new APICallError({
            message: "SSE response body is empty",
            url: url2,
            requestBodyValues,
            statusCode: response.status
          });
          const reader = parseJsonEventStream({
            stream: response.body,
            schema: gatewayVideoEventSchema
          }).getReader();
          const { done, value: parseResult } = await reader.read();
          reader.releaseLock();
          if (done || !parseResult) throw new APICallError({
            message: "SSE stream ended without a data event",
            url: url2,
            requestBodyValues,
            statusCode: response.status
          });
          if (!parseResult.success) throw new APICallError({
            message: "Failed to parse video SSE event",
            cause: parseResult.error,
            url: url2,
            requestBodyValues,
            statusCode: response.status
          });
          const event = parseResult.value;
          if (event.type === "error") throw new APICallError({
            message: event.message,
            statusCode: event.statusCode,
            url: url2,
            requestBodyValues,
            responseHeaders: Object.fromEntries([...response.headers]),
            responseBody: JSON.stringify(event),
            data: { error: {
              message: event.message,
              type: event.errorType,
              param: event.param
            } }
          });
          return {
            value: {
              videos: event.videos,
              warnings: event.warnings,
              providerMetadata: event.providerMetadata
            },
            responseHeaders: Object.fromEntries([...response.headers])
          };
        },
        failedResponseHandler: createJsonErrorResponseHandler({
          errorSchema: z.any(),
          errorToMessage: (data) => getErrorMessage(data) ?? "unknown error"
        }),
        ...abortSignal && { abortSignal },
        fetch: this.config.fetch
      });
      return {
        videos: responseBody.videos,
        warnings: responseBody.warnings ?? [],
        providerMetadata: responseBody.providerMetadata ?? void 0,
        response: {
          timestamp: /* @__PURE__ */ new Date(),
          modelId: this.modelId,
          headers: responseHeaders
        }
      };
    } catch (error) {
      throw await asGatewayError(error, await parseAuthMethod(resolvedHeaders ?? {}));
    }
  }
  async handleWebhookOption({ webhook }) {
    const { url: url2, received } = await webhook();
    return {
      webhookUrl: url2,
      received
    };
  }
  async doStart(options) {
    const { headers, abortSignal, webhookUrl } = options;
    const resolvedHeaders = this.config.headers ? await resolve(this.config.headers) : void 0;
    try {
      const { responseHeaders, value: responseBody } = await postJsonToApi({
        url: this.getStartUrl(),
        headers: combineHeaders(resolvedHeaders, headers ?? {}, this.getModelConfigHeaders(), await resolve(this.config.o11yHeaders)),
        body: {
          ...this.buildRequestBody(options),
          ...webhookUrl && { callbackUrl: webhookUrl }
        },
        successfulResponseHandler: createJsonResponseHandler(gatewayVideoStartResponseSchema),
        failedResponseHandler: createJsonErrorResponseHandler({
          errorSchema: z.any(),
          errorToMessage: (data) => getErrorMessage(data) ?? "unknown error"
        }),
        ...abortSignal && { abortSignal },
        fetch: this.config.fetch
      });
      return {
        operation: responseBody.operation,
        warnings: responseBody.warnings ?? [],
        providerMetadata: responseBody.providerMetadata ?? void 0,
        response: {
          timestamp: /* @__PURE__ */ new Date(),
          modelId: this.modelId,
          headers: responseHeaders
        }
      };
    } catch (error) {
      throw await asGatewayError(error, await parseAuthMethod(resolvedHeaders ?? {}));
    }
  }
  async doStatus({ operation, abortSignal, headers }) {
    const resolvedHeaders = this.config.headers ? await resolve(this.config.headers) : void 0;
    try {
      const { responseHeaders, value: responseBody } = await postJsonToApi({
        url: this.getStatusUrl(),
        headers: combineHeaders(resolvedHeaders, headers ?? {}, this.getModelConfigHeaders(), await resolve(this.config.o11yHeaders)),
        body: { operation },
        successfulResponseHandler: createJsonResponseHandler(gatewayVideoStatusResponseSchema),
        failedResponseHandler: createJsonErrorResponseHandler({
          errorSchema: z.any(),
          errorToMessage: (data) => getErrorMessage(data) ?? "unknown error"
        }),
        ...abortSignal && { abortSignal },
        fetch: this.config.fetch
      });
      const response = {
        timestamp: /* @__PURE__ */ new Date(),
        modelId: this.modelId,
        headers: responseHeaders
      };
      if (responseBody.status === "completed") return {
        status: "completed",
        videos: responseBody.videos,
        warnings: responseBody.warnings ?? [],
        providerMetadata: responseBody.providerMetadata ?? void 0,
        response
      };
      if (responseBody.status === "error") return {
        status: "error",
        error: responseBody.error,
        providerMetadata: responseBody.providerMetadata ?? void 0,
        response
      };
      if (responseBody.status === "cancelled") return {
        status: "error",
        error: "Video generation was cancelled.",
        providerMetadata: responseBody.providerMetadata ?? void 0,
        response
      };
      return {
        status: "pending",
        warnings: responseBody.warnings ?? [],
        providerMetadata: responseBody.providerMetadata ?? void 0,
        response
      };
    } catch (error) {
      throw await asGatewayError(error, await parseAuthMethod(resolvedHeaders ?? {}));
    }
  }
  buildRequestBody({ prompt, n, aspectRatio, resolution, duration, fps, seed, generateAudio, image, frameImages, inputReferences, providerOptions }) {
    return {
      prompt,
      n,
      ...aspectRatio && { aspectRatio },
      ...resolution && { resolution },
      ...duration && { duration },
      ...fps && { fps },
      ...seed != null && { seed },
      ...generateAudio !== void 0 && { generateAudio },
      ...providerOptions && { providerOptions },
      ...image && { image: maybeEncodeVideoFile(image) },
      ...frameImages && { frameImages: frameImages.map((frame) => ({
        ...frame,
        image: maybeEncodeVideoFile(frame.image)
      })) },
      ...inputReferences && { inputReferences: inputReferences.map((reference) => maybeEncodeVideoFile(reference)) }
    };
  }
  getUrl() {
    return `${this.config.baseURL}/video-model`;
  }
  getStartUrl() {
    return `${this.config.baseURL}/video-model/start`;
  }
  getStatusUrl() {
    return `${this.config.baseURL}/video-model/status`;
  }
  getModelConfigHeaders() {
    return {
      "ai-video-model-specification-version": "4",
      "ai-model-id": this.modelId
    };
  }
};
function maybeEncodeVideoFile(file) {
  if (file.type === "file" && file.data instanceof Uint8Array) return {
    ...file,
    data: convertUint8ArrayToBase64(file.data)
  };
  return file;
}
var providerMetadataEntrySchema$2 = () => z.catchall(z.object({ videos: z.optional(z.array(z.unknown())) }), z.unknown());
var gatewayVideoDataSchema = () => z.union([
  z.object({
    type: z.literal("uploaded"),
    mediaType: z.string()
  }),
  z.object({
    type: z.literal("url"),
    url: z.string(),
    mediaType: z.string()
  }),
  z.object({
    type: z.literal("base64"),
    data: z.string(),
    mediaType: z.string()
  })
]);
var gatewayVideoWarningSchema = () => z.discriminatedUnion("type", [
  z.object({
    type: z.literal("unsupported"),
    feature: z.string(),
    details: z.optional(z.string())
  }),
  z.object({
    type: z.literal("compatibility"),
    feature: z.string(),
    details: z.optional(z.string())
  }),
  z.object({
    type: z.literal("deprecated"),
    setting: z.string(),
    message: z.string()
  }),
  z.object({
    type: z.literal("other"),
    message: z.string()
  })
]);
var gatewayVideoEventSchema = lazySchema(() => zodSchema(z.discriminatedUnion("type", [z.object({
  type: z.literal("result"),
  videos: z.array(gatewayVideoDataSchema()),
  warnings: z.optional(z.array(gatewayVideoWarningSchema())),
  providerMetadata: z.optional(z.record(z.string(), providerMetadataEntrySchema$2()))
}), z.object({
  type: z.literal("error"),
  message: z.string(),
  errorType: z.string(),
  statusCode: z.number(),
  param: z.nullable(z.unknown())
})])));
var gatewayVideoStartResponseSchema = lazySchema(() => zodSchema(z.object({
  operation: z.unknown(),
  warnings: z.nullish(z.array(gatewayVideoWarningSchema())),
  providerMetadata: z.nullish(z.record(z.string(), providerMetadataEntrySchema$2()))
})));
var gatewayVideoStatusResponseSchema = lazySchema(() => zodSchema(z.discriminatedUnion("status", [
  z.object({
    status: z.literal("pending"),
    warnings: z.nullish(z.array(gatewayVideoWarningSchema())),
    providerMetadata: z.nullish(z.record(z.string(), providerMetadataEntrySchema$2()))
  }),
  z.object({
    status: z.literal("completed"),
    videos: z.array(gatewayVideoDataSchema()),
    warnings: z.nullish(z.array(gatewayVideoWarningSchema())),
    providerMetadata: z.nullish(z.record(z.string(), providerMetadataEntrySchema$2()))
  }),
  z.object({
    status: z.literal("error"),
    error: z.string(),
    providerMetadata: z.nullish(z.record(z.string(), providerMetadataEntrySchema$2()))
  }),
  z.object({
    status: z.literal("cancelled"),
    providerMetadata: z.nullish(z.record(z.string(), providerMetadataEntrySchema$2()))
  })
])));
var gatewayDecisionProviderOptionsSchema = lazySchema(() => zodSchema(z.catchall(z.object({ models: z.optional(gatewayModelFallbacksSchema()) }), z.unknown())));
var probabilitySchema = () => z.number().check(z.minimum(0)).check(z.maximum(1));
var questionSchema = () => z.string().check(z.minLength(1)).check(z.maxLength(256));
var directConditionSchema = () => z.union([z.catchall(z.object({
  question: z.optional(questionSchema()),
  confidenceBelow: probabilitySchema()
}), z.never()), z.catchall(z.object({
  question: z.optional(questionSchema()),
  probabilityBetween: z.array(probabilitySchema()).check(z.length(2)).check(z.refine(([minimum, maximum]) => minimum <= maximum, { message: "probabilityBetween minimum must be less than or equal to maximum" }))
}), z.never())]);
var groupBeyondMaxDepthSchema = () => z.union([
  z.object({ any: z.unknown() }),
  z.object({ all: z.unknown() }),
  z.object({ atLeast: z.unknown() })
]).check((context) => {
  context.issues.push({
    input: context.value,
    continue: true,
    code: "custom",
    message: `conditions can be nested at most 5 levels deep`
  });
});
var conditionalModelFallbackSchema = () => z.catchall(z.object({
  model: z.string().check(z.minLength(1)),
  when: conditionSchema(1)
}), z.never());
var gatewayModelFallbacksSchema = () => z.array(z.union([z.string(), conditionalModelFallbackSchema()])).check((context) => {
  const conditionalIndexes = context.value.flatMap((entry, index) => typeof entry === "string" ? [] : [index]);
  if (conditionalIndexes.length > 1) context.issues.push({
    input: context.value,
    continue: true,
    code: "custom",
    message: "models supports at most one conditional decision fallback"
  });
  if (conditionalIndexes[0] !== void 0 && conditionalIndexes[0] !== 0) context.issues.push({
    input: context.value,
    continue: true,
    code: "custom",
    message: "a conditional decision fallback must be the first models entry",
    path: [conditionalIndexes[0]]
  });
});
function conditionSchema(depth) {
  if (depth === 5) return z.union([directConditionSchema(), groupBeyondMaxDepthSchema()]);
  const childConditionSchema = conditionSchema(depth + 1);
  const conditionListSchema = z.array(childConditionSchema).check(z.minLength(1)).check(z.maxLength(20));
  return z.union([
    directConditionSchema(),
    z.catchall(z.object({ any: conditionListSchema }), z.never()),
    z.catchall(z.object({ all: conditionListSchema }), z.never()),
    z.catchall(z.object({ atLeast: z.catchall(z.object({
      count: z.number().check(z.int()).check(z.minimum(1)),
      conditions: conditionListSchema
    }), z.never()).check(z.refine(({ count, conditions }) => count <= conditions.length, {
      message: "atLeast count cannot exceed the number of conditions",
      path: ["count"]
    })) }), z.never())
  ]);
}
var GatewayDecisionModel = class {
  constructor(modelId, config2) {
    this.modelId = modelId;
    this.config = config2;
    this.specificationVersion = "v4";
    this.supportedQuestionTypes = [
      "choice",
      "score",
      "boolean"
    ];
  }
  get provider() {
    return this.config.provider;
  }
  /** @deprecated Use `doDecide` instead. */
  doEvaluate(options) {
    return this.doDecide(options);
  }
  async doDecide({ state, questions, maxOutputTokens, reasoning, headers, abortSignal, providerOptions }) {
    const stateParts = toGatewayDecisionState(state);
    const gatewayOptions = await parseProviderOptions({
      provider: "gateway",
      providerOptions,
      schema: gatewayDecisionProviderOptionsSchema
    });
    const validatedProviderOptions = gatewayOptions == null ? providerOptions : {
      ...providerOptions,
      gateway: gatewayOptions
    };
    const resolvedHeaders = this.config.headers ? await resolve(this.config.headers) : void 0;
    try {
      const { responseHeaders, value: responseBody, rawValue } = await postJsonToApi({
        url: this.getUrl(),
        headers: combineHeaders(resolvedHeaders, headers ?? {}, this.getModelConfigHeaders(), await resolve(this.config.o11yHeaders)),
        body: {
          stateParts,
          questions,
          maxOutputTokens,
          reasoning,
          ...validatedProviderOptions ? { providerOptions: validatedProviderOptions } : {}
        },
        successfulResponseHandler: createJsonResponseHandler(gatewayDecisionResponseSchema),
        failedResponseHandler: createJsonErrorResponseHandler({
          errorSchema: z.any(),
          errorToMessage: (data) => getErrorMessage(data) ?? "unknown error"
        }),
        ...abortSignal && { abortSignal },
        fetch: this.config.fetch
      });
      return {
        answers: responseBody.answers,
        ...responseBody.rounding ? { rounding: responseBody.rounding } : {},
        ...responseBody.usage ? { usage: responseBody.usage } : {},
        warnings: responseBody.warnings ?? [],
        providerMetadata: responseBody.providerMetadata,
        response: {
          modelId: responseBody.model ?? this.modelId,
          headers: responseHeaders,
          body: rawValue
        }
      };
    } catch (error) {
      throw await asGatewayError(error, await parseAuthMethod(resolvedHeaders ?? {}));
    }
  }
  getUrl() {
    return `${this.config.baseURL}/decision-model`;
  }
  getModelConfigHeaders() {
    return {
      "ai-decision-model-specification-version": "4",
      "ai-model-id": this.modelId
    };
  }
};
var gatewayDecisionAnswerSchema = () => z.discriminatedUnion("type", [
  z.object({
    type: z.literal("choice"),
    choice: z.string(),
    probabilities: z.optional(z.record(z.string(), z.number()))
  }),
  z.object({
    type: z.literal("score"),
    score: z.number(),
    probabilities: z.optional(z.record(z.string(), z.number()))
  }),
  z.object({
    type: z.literal("boolean"),
    probability: z.number()
  }),
  z.object({ type: z.literal("refusal") })
]);
var gatewayDecisionWarningSchema = () => z.discriminatedUnion("type", [
  z.object({
    type: z.literal("unsupported"),
    feature: z.string(),
    details: z.optional(z.string())
  }),
  z.object({
    type: z.literal("compatibility"),
    feature: z.string(),
    details: z.optional(z.string())
  }),
  z.object({
    type: z.literal("deprecated"),
    setting: z.string(),
    message: z.string()
  }),
  z.object({
    type: z.literal("other"),
    message: z.string()
  })
]);
var gatewayDecisionResponseSchema = lazySchema(() => zodSchema(z.object({
  answers: z.record(z.string(), gatewayDecisionAnswerSchema()),
  model: z.optional(z.string()),
  rounding: z.optional(z.object({
    probabilityDecimals: z.optional(z.number()),
    scoreDecimals: z.optional(z.number())
  })),
  usage: z.optional(z.object({
    inputTokens: z.optional(z.number()),
    outputTokens: z.optional(z.number())
  })),
  warnings: z.optional(z.array(gatewayDecisionWarningSchema())),
  providerMetadata: z.optional(z.record(z.string(), z.record(z.string(), z.unknown())))
})));
function toGatewayDecisionState(state) {
  return state.map((part) => {
    if (part.type !== "file") return part;
    if (part.data.type !== "data") throw new UnsupportedFunctionalityError({ functionality: `Gateway decision file input: ${part.data.type} data` });
    const { data } = part.data;
    return {
      ...part,
      data: {
        type: "data",
        data: typeof data === "string" ? data : convertUint8ArrayToBase64(data)
      }
    };
  });
}
var GatewayRerankingModel = class {
  constructor(modelId, config2) {
    this.modelId = modelId;
    this.config = config2;
    this.specificationVersion = "v4";
  }
  get provider() {
    return this.config.provider;
  }
  async doRerank({ documents, query, topN, headers, abortSignal, providerOptions }) {
    const resolvedHeaders = this.config.headers ? await resolve(this.config.headers) : void 0;
    try {
      const { responseHeaders, value: responseBody, rawValue } = await postJsonToApi({
        url: this.getUrl(),
        headers: combineHeaders(resolvedHeaders, headers ?? {}, this.getModelConfigHeaders(), await resolve(this.config.o11yHeaders)),
        body: {
          documents,
          query,
          ...topN != null ? { topN } : {},
          ...providerOptions ? { providerOptions } : {}
        },
        successfulResponseHandler: createJsonResponseHandler(gatewayRerankingResponseSchema),
        failedResponseHandler: createJsonErrorResponseHandler({
          errorSchema: z.any(),
          errorToMessage: (data) => getErrorMessage(data) ?? "unknown error"
        }),
        ...abortSignal && { abortSignal },
        fetch: this.config.fetch
      });
      return {
        ranking: responseBody.ranking,
        providerMetadata: responseBody.providerMetadata,
        response: {
          headers: responseHeaders,
          body: rawValue
        },
        warnings: responseBody.warnings ?? []
      };
    } catch (error) {
      throw await asGatewayError(error, await parseAuthMethod(resolvedHeaders ?? {}));
    }
  }
  getUrl() {
    return `${this.config.baseURL}/reranking-model`;
  }
  getModelConfigHeaders() {
    return {
      "ai-reranking-model-specification-version": "4",
      "ai-model-id": this.modelId
    };
  }
};
var gatewayRerankingWarningSchema = () => z.discriminatedUnion("type", [
  z.object({
    type: z.literal("unsupported"),
    feature: z.string(),
    details: z.optional(z.string())
  }),
  z.object({
    type: z.literal("compatibility"),
    feature: z.string(),
    details: z.optional(z.string())
  }),
  z.object({
    type: z.literal("deprecated"),
    setting: z.string(),
    message: z.string()
  }),
  z.object({
    type: z.literal("other"),
    message: z.string()
  })
]);
var gatewayRerankingResponseSchema = lazySchema(() => zodSchema(z.object({
  ranking: z.array(z.object({
    index: z.number(),
    relevanceScore: z.number()
  })),
  warnings: z.optional(z.array(gatewayRerankingWarningSchema())),
  providerMetadata: z.optional(z.record(z.string(), z.record(z.string(), z.unknown())))
})));
async function errorControllerWithGatewayError(controller, error, authMethod) {
  controller.error(await asGatewayError(error, authMethod).catch((error2) => error2));
}
function getServerErrorMessage(error) {
  if (error != null && typeof error === "object" && "message" in error && typeof error.message === "string") return error.message;
  return getErrorMessage(error);
}
var SERVER_ERROR_STATUS_CODES = {
  authentication_error: 401,
  failed_dependency: 424,
  forbidden: 403,
  internal_server_error: 500,
  invalid_request_error: 400,
  model_not_found: 404,
  rate_limit_exceeded: 429
};
async function createErrorFromServerErrorPart(error, authMethod, streamLabel = "transcription") {
  if (typeof error === "object" && error != null && "message" in error && typeof error.message === "string" && "type" in error && typeof error.type === "string" && error.type in SERVER_ERROR_STATUS_CODES) return createGatewayErrorFromResponse({
    response: { error: {
      message: error.message,
      type: error.type
    } },
    statusCode: SERVER_ERROR_STATUS_CODES[error.type],
    authMethod
  });
  return /* @__PURE__ */ new Error(`AI Gateway ${streamLabel} stream failed: ${getServerErrorMessage(error)}`);
}
var GatewayTranscriptionModel = class {
  constructor(modelId, config2) {
    this.modelId = modelId;
    this.config = config2;
    this.specificationVersion = "v4";
  }
  get provider() {
    return this.config.provider;
  }
  async doGenerate({ audio, mediaType, providerOptions, timestampGranularities, headers, abortSignal }) {
    const resolvedHeaders = this.config.headers ? await resolve(this.config.headers) : void 0;
    try {
      const { responseHeaders, value: responseBody, rawValue } = await postJsonToApi({
        url: this.getUrl(),
        headers: combineHeaders(resolvedHeaders, headers ?? {}, this.getModelConfigHeaders(), await resolve(this.config.o11yHeaders)),
        body: {
          audio: audio instanceof Uint8Array ? convertUint8ArrayToBase64(audio) : audio,
          mediaType,
          ...providerOptions && { providerOptions }
        },
        successfulResponseHandler: createJsonResponseHandler(gatewayTranscriptionResponseSchema),
        failedResponseHandler: createJsonErrorResponseHandler({
          errorSchema: z.any(),
          errorToMessage: (data) => getErrorMessage(data) ?? "unknown error"
        }),
        ...abortSignal && { abortSignal },
        fetch: this.config.fetch
      });
      const warnings = [...responseBody.warnings ?? []];
      if (timestampGranularities?.length) warnings.push({
        type: "unsupported",
        feature: "timestampGranularities",
        details: "The AI Gateway adapter does not forward the shared timestampGranularities option."
      });
      if (isXaiTranscriptionModel(this.modelId) && requestsXaiDiarization(providerOptions) && !containsSpeaker(rawValue)) warnings.push({
        type: "unsupported",
        feature: "providerOptions.xai.diarize",
        details: "AI Gateway does not currently expose xAI speaker diarization metadata."
      });
      return {
        text: responseBody.text,
        segments: responseBody.segments ?? [],
        ...responseBody.words != null && { words: responseBody.words },
        language: responseBody.language ?? void 0,
        durationInSeconds: responseBody.durationInSeconds ?? void 0,
        warnings,
        ...responseBody.usage != null && { usage: responseBody.usage },
        providerMetadata: responseBody.providerMetadata,
        response: {
          timestamp: /* @__PURE__ */ new Date(),
          modelId: this.modelId,
          headers: responseHeaders,
          body: rawValue
        }
      };
    } catch (error) {
      throw await asGatewayError(error, await parseAuthMethod(resolvedHeaders ?? {}));
    }
  }
  async doStream(options) {
    const currentDate = this.config._internal?.currentDate?.() ?? /* @__PURE__ */ new Date();
    const headers = combineHeaders(await resolve(this.config.headers ?? {}), options.headers ?? {}, this.getModelConfigHeaders(), await resolve(this.config.o11yHeaders));
    const authMethod = await parseAuthMethod(headers);
    const startFrame = {
      type: TRANSCRIPTION_STREAM_START_FRAME_TYPE,
      inputAudioFormat: options.inputAudioFormat,
      ...options.providerOptions != null && { providerOptions: options.providerOptions },
      ...options.includeRawChunks != null && { includeRawChunks: options.includeRawChunks }
    };
    return {
      stream: createGatewayTranscriptionStream({
        webSocket: this.config.webSocket,
        url: toGatewayTranscriptionUrl(this.config.baseURL, this.modelId),
        protocols: getProtocolsFromHeaders(headers),
        headers,
        startFrame,
        audio: options.audio,
        abortSignal: options.abortSignal,
        authMethod
      }),
      request: { body: startFrame },
      response: {
        timestamp: currentDate,
        modelId: this.modelId
      }
    };
  }
  getUrl() {
    return `${this.config.baseURL}/transcription-model`;
  }
  getModelConfigHeaders() {
    return {
      "ai-transcription-model-specification-version": "4",
      "ai-model-id": this.modelId
    };
  }
};
function isXaiTranscriptionModel(modelId) {
  return modelId.startsWith("spacexai/") || modelId.startsWith("xai/");
}
function requestsXaiDiarization(providerOptions) {
  return providerOptions?.xai?.diarize === true || providerOptions?.spacexai?.diarize === true;
}
function containsSpeaker(value) {
  if (Array.isArray(value)) return value.some(containsSpeaker);
  if (value == null || typeof value !== "object") return false;
  return Object.entries(value).some(([key, nestedValue]) => key === "speaker" && nestedValue != null || containsSpeaker(nestedValue));
}
function toGatewayTranscriptionUrl(baseURL, modelId) {
  const url2 = new URL(`${baseURL.replace(/^http/, "ws")}/transcription-model`);
  url2.searchParams.set("ai-model-id", modelId);
  return url2.toString();
}
function getProtocolsFromHeaders(headers, { marker: marker5 = GATEWAY_TRANSCRIPTION_SUBPROTOCOL, getProtocols = getGatewayTranscriptionProtocols } = {}) {
  const normalizedHeaders = normalizeHeaders(headers);
  const authorization = normalizedHeaders.authorization;
  const token = authorization?.startsWith("Bearer ") ? authorization.slice(7) : void 0;
  return token == null ? [marker5] : getProtocols(token, { teamIdOrSlug: normalizedHeaders[VERCEL_AI_GATEWAY_TEAM_HEADER] });
}
var MAX_AUDIO_FRAME_BYTES = 65536;
function createGatewayTranscriptionStream({ webSocket, url: url2, protocols, headers, startFrame, audio, abortSignal, authMethod }) {
  let finished = false;
  let cleanup = () => {
  };
  return new ReadableStream({
    start: (controller) => {
      let audioReader;
      let hasServerErrorPart = false;
      let lastServerError;
      let audioStopped = false;
      let connection;
      cleanup = (closeCode) => {
        if (audioReader != null) audioReader.cancel().catch(() => {
        });
        else audio.cancel().catch(() => {
        });
        connection?.close(closeCode);
      };
      const stopAudio = () => {
        audioStopped = true;
        if (audioReader != null) {
          audioReader.cancel().catch(() => {
          });
          audioReader = void 0;
        } else audio.cancel().catch(() => {
        });
      };
      const finishWithError = (error) => {
        if (finished) return;
        finished = true;
        cleanup();
        errorControllerWithGatewayError(controller, error, authMethod);
      };
      const sendAudio = async (socket) => {
        const reader = audio.getReader();
        audioReader = reader;
        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done || finished) break;
            const bytes = typeof value === "string" ? convertBase64ToUint8Array(value) : value;
            for (let offset = 0; offset < bytes.length; offset += MAX_AUDIO_FRAME_BYTES) {
              if (finished) break;
              socket.send(bytes.subarray(offset, offset + MAX_AUDIO_FRAME_BYTES));
              await waitForWebSocketBufferDrain(socket);
            }
          }
        } finally {
          reader.releaseLock();
          if (audioReader === reader) audioReader = void 0;
        }
        if (!finished && !audioStopped) socket.send(JSON.stringify({ type: TRANSCRIPTION_STREAM_AUDIO_DONE_FRAME_TYPE }));
      };
      connection = connectToWebSocket({
        url: url2,
        protocols,
        headers,
        webSocket,
        abortSignal,
        onAbort: (reason) => {
          if (finished) return;
          finished = true;
          cleanup();
          controller.error(reason);
        },
        onProcessingError: finishWithError,
        onOpen: (socket) => {
          socket.send(JSON.stringify(startFrame));
          sendAudio(socket).catch(finishWithError);
        },
        onMessageText: (text2) => {
          if (finished) return;
          const part = parseTranscriptionStreamPart(text2);
          if (part == null) return;
          if (part.type === "finish") {
            finished = true;
            controller.enqueue(part);
            controller.close();
            cleanup(1e3);
            return;
          }
          if (part.type === "error") {
            hasServerErrorPart = true;
            lastServerError = part.error;
            stopAudio();
          }
          controller.enqueue(part);
        },
        onSocketError: () => {
          finishWithError(/* @__PURE__ */ new Error("Connection error on AI Gateway transcription stream"));
        },
        onClose: () => {
          if (hasServerErrorPart) {
            if (finished) return;
            createErrorFromServerErrorPart(lastServerError, authMethod).then(finishWithError);
            return;
          }
          finishWithError(/* @__PURE__ */ new Error("AI Gateway transcription stream closed before a finish part was received"));
        }
      });
    },
    cancel: () => {
      if (finished) return;
      finished = true;
      cleanup();
    }
  });
}
var providerMetadataEntrySchema$1 = () => z.catchall(z.object({}), z.unknown());
var gatewayTranscriptionWarningSchema = () => z.discriminatedUnion("type", [
  z.object({
    type: z.literal("unsupported"),
    feature: z.string(),
    details: z.optional(z.string())
  }),
  z.object({
    type: z.literal("compatibility"),
    feature: z.string(),
    details: z.optional(z.string())
  }),
  z.object({
    type: z.literal("deprecated"),
    setting: z.string(),
    message: z.string()
  }),
  z.object({
    type: z.literal("other"),
    message: z.string()
  })
]);
var gatewayTranscriptionResponseSchema = lazySchema(() => zodSchema(z.object({
  text: z.string(),
  segments: z.optional(z.array(z.object({
    text: z.string(),
    startSecond: z.number(),
    endSecond: z.number()
  }))),
  words: z.nullish(z.array(z.object({
    text: z.string(),
    startSecond: z.number(),
    endSecond: z.number()
  }))),
  language: z.nullish(z.string()),
  durationInSeconds: z.nullish(z.number()),
  warnings: z.optional(z.array(gatewayTranscriptionWarningSchema())),
  usage: z.optional(z.record(z.string(), z.json())),
  providerMetadata: z.optional(z.record(z.string(), providerMetadataEntrySchema$1()))
})));
var GatewaySpeechModel = class {
  constructor(modelId, config2) {
    this.modelId = modelId;
    this.config = config2;
    this.specificationVersion = "v4";
  }
  get provider() {
    return this.config.provider;
  }
  async doGenerate({ text: text2, voice, outputFormat, instructions, speed, language, providerOptions, headers, abortSignal }) {
    const resolvedHeaders = this.config.headers ? await resolve(this.config.headers) : void 0;
    try {
      const { responseHeaders, value: responseBody, rawValue } = await postJsonToApi({
        url: this.getUrl(),
        headers: combineHeaders(resolvedHeaders, headers ?? {}, this.getModelConfigHeaders(), await resolve(this.config.o11yHeaders)),
        body: {
          text: text2,
          ...voice && { voice },
          ...outputFormat && { outputFormat },
          ...instructions && { instructions },
          ...speed != null && { speed },
          ...language && { language },
          ...providerOptions && { providerOptions }
        },
        successfulResponseHandler: createJsonResponseHandler(gatewaySpeechResponseSchema),
        failedResponseHandler: createJsonErrorResponseHandler({
          errorSchema: z.any(),
          errorToMessage: (data) => getErrorMessage(data) ?? "unknown error"
        }),
        ...abortSignal && { abortSignal },
        fetch: this.config.fetch
      });
      return {
        audio: responseBody.audio,
        warnings: responseBody.warnings ?? [],
        ...responseBody.usage != null && { usage: responseBody.usage },
        providerMetadata: responseBody.providerMetadata,
        response: {
          timestamp: /* @__PURE__ */ new Date(),
          modelId: this.modelId,
          headers: responseHeaders,
          body: rawValue
        }
      };
    } catch (error) {
      throw await asGatewayError(error, await parseAuthMethod(resolvedHeaders ?? {}));
    }
  }
  async doStream(options) {
    const currentDate = this.config._internal?.currentDate?.() ?? /* @__PURE__ */ new Date();
    const headers = combineHeaders(await resolve(this.config.headers ?? {}), options.headers ?? {}, this.getModelConfigHeaders(), await resolve(this.config.o11yHeaders));
    const authMethod = await parseAuthMethod(headers);
    const startFrame = {
      type: SPEECH_STREAM_START_FRAME_TYPE,
      ...options.voice != null && { voice: options.voice },
      ...options.outputFormat != null && { outputFormat: options.outputFormat },
      ...options.instructions != null && { instructions: options.instructions },
      ...options.speed != null && { speed: options.speed },
      ...options.language != null && { language: options.language },
      ...options.providerOptions != null && { providerOptions: options.providerOptions },
      ...options.includeRawChunks != null && { includeRawChunks: options.includeRawChunks }
    };
    return {
      stream: createGatewaySpeechStream({
        webSocket: this.config.webSocket,
        url: toGatewaySpeechUrl(this.config.baseURL, this.modelId),
        protocols: getProtocolsFromHeaders(headers, {
          marker: GATEWAY_SPEECH_SUBPROTOCOL,
          getProtocols: getGatewaySpeechProtocols
        }),
        headers,
        startFrame,
        text: options.text,
        abortSignal: options.abortSignal,
        authMethod
      }),
      request: { body: startFrame },
      response: {
        timestamp: currentDate,
        modelId: this.modelId
      }
    };
  }
  getUrl() {
    return `${this.config.baseURL}/speech-model`;
  }
  getModelConfigHeaders() {
    return {
      "ai-speech-model-specification-version": "4",
      "ai-model-id": this.modelId
    };
  }
};
function toGatewaySpeechUrl(baseURL, modelId) {
  const url2 = new URL(`${baseURL.replace(/^http/, "ws")}/speech-model`);
  url2.searchParams.set("ai-model-id", modelId);
  return url2.toString();
}
var MAX_TEXT_DELTA_CODE_UNITS = 8192;
function splitTextDelta(delta) {
  const pieces = [];
  let offset = 0;
  while (offset < delta.length) {
    let end = Math.min(offset + MAX_TEXT_DELTA_CODE_UNITS, delta.length);
    const lastCodeUnit = delta.charCodeAt(end - 1);
    if (end < delta.length && lastCodeUnit >= 55296 && lastCodeUnit <= 56319) end--;
    pieces.push(delta.slice(offset, end));
    offset = end;
  }
  return pieces;
}
function createGatewaySpeechStream({ webSocket, url: url2, protocols, headers, startFrame, text: text2, abortSignal, authMethod }) {
  let finished = false;
  let cleanup = () => {
  };
  return new ReadableStream({
    start: (controller) => {
      let textReader;
      let hasServerErrorPart = false;
      let lastServerError;
      let textStopped = false;
      let connection;
      const cancelText = () => {
        if (textReader != null) {
          textReader.cancel().catch(() => {
          });
          textReader = void 0;
        } else text2.cancel().catch(() => {
        });
      };
      cleanup = (closeCode) => {
        cancelText();
        connection?.close(closeCode);
      };
      const finishWithError = (error) => {
        if (finished) return;
        finished = true;
        cleanup();
        errorControllerWithGatewayError(controller, error, authMethod);
      };
      const sendText = async (socket) => {
        const reader = text2.getReader();
        textReader = reader;
        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done || finished || textStopped) break;
            let first = true;
            const pieces = splitTextDelta(value.text);
            if (pieces.length === 0 && (value.voice != null || value.providerOptions != null)) pieces.push("");
            for (const delta of pieces) {
              if (finished || textStopped) break;
              const frame = {
                type: SPEECH_STREAM_TEXT_DELTA_FRAME_TYPE,
                delta,
                ...value.voice != null && { voice: value.voice },
                ...first && value.providerOptions != null && { providerOptions: value.providerOptions }
              };
              first = false;
              socket.send(JSON.stringify(frame));
              await waitForWebSocketBufferDrain(socket);
            }
          }
        } finally {
          reader.releaseLock();
          if (textReader === reader) textReader = void 0;
        }
        if (!finished && !textStopped) socket.send(JSON.stringify({ type: SPEECH_STREAM_TEXT_DONE_FRAME_TYPE }));
      };
      connection = connectToWebSocket({
        url: url2,
        protocols,
        headers,
        webSocket,
        abortSignal,
        onAbort: (reason) => {
          if (finished) return;
          finished = true;
          cleanup();
          controller.error(reason);
        },
        onProcessingError: finishWithError,
        onOpen: (socket) => {
          socket.send(JSON.stringify(startFrame));
          sendText(socket).catch(finishWithError);
        },
        onMessageText: async (messageText) => {
          if (finished) return;
          const part = parseSpeechStreamPart(messageText);
          if (part == null) return;
          if (part.type === "finish") {
            finished = true;
            controller.enqueue(part);
            controller.close();
            cleanup(1e3);
            return;
          }
          if (part.type === "error") {
            hasServerErrorPart = true;
            lastServerError = part.error;
            textStopped = true;
            cancelText();
            part.error = await createErrorFromServerErrorPart(part.error, authMethod, "speech");
            if (finished) return;
          }
          controller.enqueue(part);
        },
        onSocketError: () => {
          finishWithError(/* @__PURE__ */ new Error("Connection error on AI Gateway speech stream"));
        },
        onClose: ({ code, reason }) => {
          if (hasServerErrorPart) {
            if (finished) return;
            createErrorFromServerErrorPart(lastServerError, authMethod, "speech").then(finishWithError);
            return;
          }
          finishWithError(/* @__PURE__ */ new Error("AI Gateway speech stream closed before a finish part was received" + (code != null ? ` (code ${code}${reason ? `: ${reason}` : ""})` : "") + "."));
        }
      });
    },
    cancel: () => {
      if (finished) return;
      finished = true;
      cleanup();
    }
  });
}
var providerMetadataEntrySchema = () => z.catchall(z.object({}), z.unknown());
var gatewaySpeechWarningSchema = () => z.discriminatedUnion("type", [
  z.object({
    type: z.literal("unsupported"),
    feature: z.string(),
    details: z.optional(z.string())
  }),
  z.object({
    type: z.literal("compatibility"),
    feature: z.string(),
    details: z.optional(z.string())
  }),
  z.object({
    type: z.literal("deprecated"),
    setting: z.string(),
    message: z.string()
  }),
  z.object({
    type: z.literal("other"),
    message: z.string()
  })
]);
var gatewaySpeechResponseSchema = lazySchema(() => zodSchema(z.object({
  audio: z.string(),
  warnings: z.optional(z.array(gatewaySpeechWarningSchema())),
  usage: z.optional(z.record(z.string(), z.json())),
  providerMetadata: z.optional(z.record(z.string(), providerMetadataEntrySchema()))
})));
var GatewayRealtimeModel = class {
  constructor(modelId, config2) {
    this.specificationVersion = "v4";
    this.capabilities = {
      conversation: "turn-based",
      transports: ["websocket"],
      connections: ["client-secret-websocket", "server-websocket"]
    };
    this.modelId = modelId;
    this.provider = config2.provider;
    this.config = config2;
  }
  /**
  * Mints a single-use, short-lived client secret (`vcst_`) the browser uses to
  * open the realtime WebSocket without ever holding the long-lived Gateway
  * credential. The customer's server calls this (via
  * `gateway.experimental_realtime.getToken`) and hands the returned token to
  * the browser, which connects with it through the `ai-gateway-auth.<token>`
  * subprotocol. `expiresAfterSeconds` is forwarded to the mint endpoint;
  * `sessionConfig` is intentionally unused here — it is applied later via the
  * normalized `session-update` event.
  */
  async doCreateClientSecret(options) {
    const secret = await this.config.createClientSecret({
      modelId: this.modelId,
      ...options?.expiresAfterSeconds != null && { expiresAfterSeconds: options.expiresAfterSeconds }
    });
    return {
      token: secret.token,
      url: toGatewayRealtimeUrl(this.config.baseURL, this.modelId),
      ...secret.expiresAt != null && { expiresAt: secret.expiresAt }
    };
  }
  getWebSocketConfig(options) {
    return {
      url: options.url,
      protocols: getGatewayRealtimeProtocols(options.token, { teamIdOrSlug: this.config.teamIdOrSlug })
    };
  }
  async getServerWebSocketConfig(options) {
    this.assertConversationIntent(options);
    return {
      url: toGatewayRealtimeUrl(this.config.baseURL, this.modelId),
      headers: removeUndefinedEntries(await this.config.getHeaders())
    };
  }
  assertConversationIntent(options) {
    if (options?.intent != null && options.intent !== "conversation") throw new Error(`AI Gateway realtime does not support the '${options.intent}' session intent on the normalized realtime route.`);
  }
  parseServerEvent(raw) {
    return raw;
  }
  serializeClientEvent(event, options) {
    this.assertConversationIntent(options);
    return event;
  }
  buildSessionConfig(config2, options) {
    this.assertConversationIntent(options);
    return config2;
  }
};
function toGatewayRealtimeUrl(baseURL, modelId) {
  const url2 = new URL(`${baseURL.replace(/^http/, "ws")}/realtime-model`);
  url2.searchParams.set("ai-model-id", modelId);
  return url2.toString();
}
var jsonObjectSchema = () => z.record(z.string(), z.unknown());
var browserbaseFetchInputSchema = lazySchema(() => zodSchema(z.object({
  url: z.describe(z.url(), "URL of the page to fetch."),
  allow_redirects: z.describe(z.optional(z.boolean()), "Whether to follow HTTP redirects (default: false)."),
  allow_insecure_ssl: z.describe(z.optional(z.boolean()), "Whether to bypass TLS certificate verification (default: false). Only use for trusted hosts."),
  proxies: z.describe(z.optional(z.boolean()), "Whether to route the request through Browserbase proxies (default: false)."),
  format: z.describe(z.optional(z.enum([
    "raw",
    "json",
    "markdown"
  ])), "Output format. raw returns the response body unchanged, markdown returns page content as Markdown, and json returns structured content using schema."),
  schema: z.describe(z.optional(jsonObjectSchema()), "JSON Schema for structured extraction. Only use with format set to json.")
})));
var browserbaseFetchOutputSchema = lazySchema(() => zodSchema(z.union([z.object({
  id: z.string(),
  content: z.union([z.string(), jsonObjectSchema()]),
  contentType: z.string(),
  encoding: z.string(),
  headers: z.record(z.string(), z.string()),
  statusCode: z.number()
}), z.object({
  error: z.enum([
    "api_error",
    "configuration_error",
    "execution_error",
    "invalid_input",
    "rate_limit",
    "timeout",
    "unknown"
  ]),
  statusCode: z.optional(z.number()),
  message: z.string()
})])));
var browserbaseFetchToolFactory = createProviderExecutedToolFactory({
  id: "gateway.browserbase_fetch",
  inputSchema: browserbaseFetchInputSchema,
  outputSchema: browserbaseFetchOutputSchema
});
var browserbaseFetch = (config2 = {}) => browserbaseFetchToolFactory(config2);
var browserbaseSearchInputSchema = lazySchema(() => zodSchema(z.object({
  query: z.describe(z.string().check(z.minLength(1)).check(z.maxLength(200)), "Web search query. Must be between 1 and 200 characters."),
  num_results: z.describe(z.optional(z.number().check(z.int()).check(z.minimum(1)).check(z.maximum(25))), "Maximum number of results to return (1-25, default: 10).")
})));
var browserbaseSearchOutputSchema = lazySchema(() => zodSchema(z.union([z.object({
  query: z.string(),
  requestId: z.string(),
  results: z.array(z.object({
    id: z.string(),
    title: z.string(),
    url: z.string(),
    author: z.optional(z.string()),
    favicon: z.optional(z.string()),
    image: z.optional(z.string()),
    publishedDate: z.optional(z.string())
  }))
}), z.object({
  error: z.enum([
    "api_error",
    "configuration_error",
    "execution_error",
    "invalid_input",
    "rate_limit",
    "timeout",
    "unknown"
  ]),
  statusCode: z.optional(z.number()),
  message: z.string()
})])));
var browserbaseSearchToolFactory = createProviderExecutedToolFactory({
  id: "gateway.browserbase_search",
  inputSchema: browserbaseSearchInputSchema,
  outputSchema: browserbaseSearchOutputSchema
});
var browserbaseSearch = (config2 = {}) => browserbaseSearchToolFactory(config2);
var gatewayToolErrorSchema = () => z.catchall(z.object({
  error: z.enum([
    "api_error",
    "configuration_error",
    "execution_error",
    "gateway_rate_limit",
    "invalid_input",
    "rate_limit",
    "timeout",
    "unknown",
    "unknown_tool"
  ]),
  message: z.string(),
  statusCode: z.optional(z.number()),
  retryAfter: z.optional(z.string()),
  statusText: z.optional(z.string())
}), z.unknown());
var deepseekFetchInputSchema = lazySchema(() => zodSchema(z.object({ url: z.describe(z.string(), "URL to fetch, at most 8192 characters; HTTP(S) only, without a username or password.") })));
var deepseekFetchOutputSchema = lazySchema(() => zodSchema(z.union([z.catchall(z.object({
  title: z.nullish(z.string()),
  content: z.string()
}), z.unknown()), gatewayToolErrorSchema()])));
var deepseekFetchToolFactory = createProviderExecutedToolFactory({
  id: "gateway.deepseek_fetch",
  inputSchema: deepseekFetchInputSchema,
  outputSchema: deepseekFetchOutputSchema
});
var deepseekFetch = (config2 = {}) => deepseekFetchToolFactory(config2);
var deepseekSearchInputSchema = lazySchema(() => zodSchema(z.object({
  query: z.describe(z.string(), "Web search query, 1 to 128 Unicode characters. Supports site:, -site:, lang:, after:, before:, and quoted phrases."),
  count: z.describe(z.optional(z.number().check(z.int())), "Number of results, 1 to 50 (default: 10)."),
  need_content: z.describe(z.optional(z.boolean()), "Include available page content (default: false)."),
  ori_question: z.describe(z.optional(z.nullable(z.string())), "Original user question, 1 to 128 Unicode characters.")
})));
var deepseekSearchOutputSchema = lazySchema(() => zodSchema(z.union([z.catchall(z.object({ results: z.array(z.catchall(z.object({
  authority: z.nullish(z.number()),
  content: z.nullish(z.string()),
  date: z.nullish(z.string()),
  rerank_score: z.nullish(z.number()),
  site_icon: z.nullish(z.string()),
  site_name: z.nullish(z.string()),
  snippet: z.nullish(z.string()),
  summary: z.nullish(z.string()),
  title: z.nullish(z.string()),
  url: z.nullish(z.string())
}), z.unknown())) }), z.unknown()), gatewayToolErrorSchema()])));
var deepseekSearchToolFactory = createProviderExecutedToolFactory({
  id: "gateway.deepseek_search",
  inputSchema: deepseekSearchInputSchema,
  outputSchema: deepseekSearchOutputSchema
});
var deepseekSearch = (config2 = {}) => deepseekSearchToolFactory(config2);
var exaSearchInputSchema = lazySchema(() => zodSchema(z.object({
  query: z.describe(z.string(), "Natural-language web search query. This is required."),
  type: z.describe(z.optional(z.enum([
    "auto",
    "fast",
    "instant"
  ])), "Search method. Use auto for the default balance of speed and quality."),
  num_results: z.describe(z.optional(z.number()), "Maximum number of results to return (1-100, default: 10)."),
  category: z.describe(z.optional(z.enum([
    "company",
    "people",
    "research paper",
    "news",
    "personal site",
    "financial report"
  ])), "Optional content category to focus results."),
  user_location: z.describe(z.optional(z.string()), "Two-letter ISO country code such as 'US'."),
  include_domains: z.describe(z.optional(z.array(z.string())), "Only return results from these domains."),
  exclude_domains: z.describe(z.optional(z.array(z.string())), "Exclude results from these domains."),
  start_published_date: z.describe(z.optional(z.string()), "Only return links published after this ISO 8601 date."),
  end_published_date: z.describe(z.optional(z.string()), "Only return links published before this ISO 8601 date."),
  contents: z.describe(z.optional(z.object({
    text: z.optional(z.union([z.boolean(), z.object({
      max_characters: z.optional(z.number()),
      include_html_tags: z.optional(z.boolean()),
      verbosity: z.optional(z.enum([
        "compact",
        "standard",
        "full"
      ])),
      include_sections: z.optional(z.array(z.enum([
        "header",
        "navigation",
        "banner",
        "body",
        "sidebar",
        "footer",
        "metadata"
      ]))),
      exclude_sections: z.optional(z.array(z.enum([
        "header",
        "navigation",
        "banner",
        "body",
        "sidebar",
        "footer",
        "metadata"
      ])))
    })])),
    highlights: z.optional(z.union([z.boolean(), z.object({
      query: z.optional(z.string()),
      max_characters: z.optional(z.number())
    })])),
    max_age_hours: z.optional(z.number()),
    livecrawl_timeout: z.optional(z.number()),
    subpages: z.optional(z.number()),
    subpage_target: z.optional(z.union([z.string(), z.array(z.string())])),
    extras: z.optional(z.object({
      links: z.optional(z.number()),
      image_links: z.optional(z.number())
    }))
  })), "Controls extracted page content and freshness.")
})));
var exaSearchOutputSchema = lazySchema(() => zodSchema(z.union([z.object({
  requestId: z.string(),
  searchType: z.optional(z.string()),
  resolvedSearchType: z.optional(z.string()),
  results: z.array(z.object({
    title: z.string(),
    url: z.string(),
    id: z.string(),
    publishedDate: z.optional(z.nullable(z.string())),
    author: z.optional(z.nullable(z.string())),
    image: z.optional(z.nullable(z.string())),
    favicon: z.optional(z.nullable(z.string())),
    text: z.optional(z.string()),
    highlights: z.optional(z.array(z.string())),
    highlightScores: z.optional(z.array(z.number())),
    summary: z.optional(z.string()),
    subpages: z.optional(z.array(z.any())),
    extras: z.optional(z.object({
      links: z.optional(z.array(z.string())),
      imageLinks: z.optional(z.array(z.string()))
    }))
  })),
  costDollars: z.optional(z.object({
    total: z.optional(z.number()),
    search: z.optional(z.record(z.string(), z.number()))
  }))
}), z.object({
  error: z.enum([
    "api_error",
    "rate_limit",
    "timeout",
    "invalid_input",
    "configuration_error",
    "execution_error",
    "unknown"
  ]),
  statusCode: z.optional(z.number()),
  message: z.string()
})])));
var exaSearchToolFactory = createProviderExecutedToolFactory({
  id: "gateway.exa_search",
  inputSchema: exaSearchInputSchema,
  outputSchema: exaSearchOutputSchema
});
var exaSearch = (config2 = {}) => exaSearchToolFactory(config2);
var parallelSearchModes = [
  "turbo",
  "fast",
  "basic",
  "advanced",
  "one-shot",
  "agentic"
];
var parallelSearchInputSchema = lazySchema(() => zodSchema(z.object({
  objective: z.describe(z.string(), "Natural-language description of the web research goal, including source or freshness guidance and broader context from the task. Maximum 5000 characters."),
  search_queries: z.describe(z.optional(z.array(z.string())), "Provide 2-3 concise keyword queries, 3-6 words each (max 5, 200 chars each). Strongly recommended; the search runs on these queries."),
  mode: z.describe(z.optional(z.enum(parallelSearchModes)), 'Search mode: "turbo" and "fast" return quickly with shorter excerpts, "basic" is balanced (default), "advanced" is the most thorough. "turbo" supports English and Japanese only. "one-shot" and "agentic" are deprecated aliases of "basic" and "advanced".'),
  max_results: z.describe(z.optional(z.number()), "Maximum number of results to return (1-20). Defaults to 10 if not specified."),
  source_policy: z.describe(z.optional(z.object({
    include_domains: z.describe(z.optional(z.array(z.string())), "Domains or domain/path prefixes to restrict results to, without scheme or port. Example: ['wikipedia.org', 'docs.python.org/3']."),
    exclude_domains: z.describe(z.optional(z.array(z.string())), "Domains or domain/path prefixes to exclude, without scheme or port. Example: ['reddit.com']."),
    after_date: z.describe(z.optional(z.string()), "Only include results published on or after this date. Use an ISO 8601 calendar date formatted YYYY-MM-DD (e.g. 2025-01-01); do not include a time.")
  })), "Source policy for controlling which domains to include/exclude and freshness."),
  excerpts: z.describe(z.optional(z.object({
    max_chars_per_result: z.describe(z.optional(z.number()), "Maximum characters per result."),
    max_chars_total: z.describe(z.optional(z.number()), "Deprecated: use the top-level max_chars_total.")
  })), "Excerpt configuration for controlling result length."),
  max_chars_total: z.describe(z.optional(z.number()), "Maximum total characters across all result excerpts."),
  fetch_policy: z.describe(z.optional(z.object({
    max_age_seconds: z.describe(z.optional(z.number()), "Maximum age of cached content in seconds before a live fetch, minimum 600."),
    timeout_seconds: z.describe(z.optional(z.number()), "Timeout in seconds for a live fetch when content is not cached. Capped by the gateway tool timeout."),
    disable_cache_fallback: z.describe(z.optional(z.boolean()), "Return an error instead of older cached content when a live fetch fails.")
  })), "Fetch policy for controlling content freshness."),
  location: z.describe(z.optional(z.string()), 'ISO 3166-1 alpha-2 country code to localize results, e.g. "us".')
})));
var parallelSearchOutputSchema = lazySchema(() => zodSchema(z.union([z.object({
  search_id: z.string(),
  results: z.array(z.object({
    url: z.string(),
    title: z.optional(z.nullable(z.string())),
    publish_date: z.optional(z.nullable(z.string())),
    excerpts: z.array(z.string())
  })),
  warnings: z.optional(z.nullable(z.array(z.object({
    type: z.string(),
    message: z.string(),
    detail: z.optional(z.nullable(z.record(z.string(), z.unknown())))
  })))),
  usage: z.optional(z.nullable(z.array(z.object({
    name: z.string(),
    count: z.optional(z.number())
  })))),
  session_id: z.optional(z.string())
}), gatewayToolErrorSchema()])));
var parallelSearchToolFactory = createProviderExecutedToolFactory({
  id: "gateway.parallel_search",
  inputSchema: parallelSearchInputSchema,
  outputSchema: parallelSearchOutputSchema
});
var parallelSearch = (config2 = {}) => parallelSearchToolFactory(config2);
var perplexitySearchInputSchema = lazySchema(() => zodSchema(z.object({
  query: z.describe(z.union([z.string(), z.array(z.string())]), "Search query (string) or multiple queries (array of up to 5 strings). Multi-query searches return combined results from all queries."),
  max_results: z.describe(z.optional(z.number()), "Maximum number of search results to return (1-20, default: 10)"),
  max_tokens_per_page: z.describe(z.optional(z.number()), "Maximum number of tokens to extract per search result page (256-2048, default: 2048)"),
  max_tokens: z.describe(z.optional(z.number()), "Maximum total tokens across all search results (default: 25000, max: 1000000)"),
  country: z.describe(z.optional(z.string()), "Two-letter ISO 3166-1 alpha-2 country code for regional search results (e.g., 'US', 'GB', 'FR')"),
  search_domain_filter: z.describe(z.optional(z.array(z.string())), "List of domains to include or exclude from search results (max 20). To include: ['nature.com', 'science.org']. To exclude: ['-example.com', '-spam.net']"),
  search_language_filter: z.describe(z.optional(z.array(z.string())), "List of ISO 639-1 language codes to filter results (max 10, lowercase). Examples: ['en', 'fr', 'de']"),
  search_after_date: z.describe(z.optional(z.string()), "Include only results published after this date. Format: 'MM/DD/YYYY' (e.g., '3/1/2025'). Cannot be used with search_recency_filter."),
  search_before_date: z.describe(z.optional(z.string()), "Include only results published before this date. Format: 'MM/DD/YYYY' (e.g., '3/15/2025'). Cannot be used with search_recency_filter."),
  last_updated_after_filter: z.describe(z.optional(z.string()), "Include only results last updated after this date. Format: 'MM/DD/YYYY' (e.g., '3/1/2025'). Cannot be used with search_recency_filter."),
  last_updated_before_filter: z.describe(z.optional(z.string()), "Include only results last updated before this date. Format: 'MM/DD/YYYY' (e.g., '3/15/2025'). Cannot be used with search_recency_filter."),
  search_recency_filter: z.describe(z.optional(z.enum([
    "day",
    "week",
    "month",
    "year"
  ])), "Filter results by relative time period. Cannot be used with search_after_date or search_before_date.")
})));
var perplexitySearchOutputSchema = lazySchema(() => zodSchema(z.union([z.object({
  results: z.array(z.object({
    title: z.string(),
    url: z.string(),
    snippet: z.string(),
    date: z.optional(z.string()),
    lastUpdated: z.optional(z.string())
  })),
  id: z.string()
}), z.object({
  error: z.enum([
    "api_error",
    "rate_limit",
    "timeout",
    "invalid_input",
    "unknown"
  ]),
  statusCode: z.optional(z.number()),
  message: z.string()
})])));
var perplexitySearchToolFactory = createProviderExecutedToolFactory({
  id: "gateway.perplexity_search",
  inputSchema: perplexitySearchInputSchema,
  outputSchema: perplexitySearchOutputSchema
});
var perplexitySearch = (config2 = {}) => perplexitySearchToolFactory(config2);
var takoDataSourceInputSchema = () => z.object({
  count: z.describe(z.optional(z.number()), "Maximum number of data results to return (1-20). When include_contents is true, each additional result adds its own data surcharge."),
  include_contents: z.describe(z.optional(z.boolean()), "Inline rows for each data result. This adds a data surcharge based on row count and dataset source. To estimate cost, search with include_contents disabled and inspect cards.content.export_pricing. This applies to every returned card; limit sources.data.count and sources.data.max_rows to control cost."),
  mode: z.describe(z.optional(z.enum(["inline", "url"])), "Requested data delivery mode. Search card data is always inline."),
  content_format: z.describe(z.optional(z.enum([
    "card_json",
    "csv",
    "json_compact",
    "json_records"
  ])), "Serialization for inlined card data."),
  max_rows: z.describe(z.optional(z.number()), "Maximum rows to inline per result. Omit to use the allowance in cards.content.export_pricing. A data surcharge applies per 1,000 exported rows; lower values reduce cost."),
  node_ids: z.describe(z.optional(z.array(z.string())), "Data Graph node IDs to prioritize. Maximum 20."),
  strict: z.describe(z.optional(z.boolean()), "Only return cards matching node_ids. Requires a non-empty node_ids.")
});
var takoWebSourceInputSchema = () => z.object({
  count: z.describe(z.optional(z.number()), "Maximum number of web results to return (1-20)."),
  include_contents: z.describe(z.optional(z.boolean()), "Inline extracted web page text. This can add a data charge."),
  category: z.describe(z.optional(z.enum([
    "finance",
    "news",
    "sports"
  ])), "Optional web-result category filter."),
  include_domains: z.describe(z.optional(z.array(z.string())), "Only return results from these bare domains."),
  exclude_domains: z.describe(z.optional(z.array(z.string())), "Exclude results from these bare domains."),
  snippet_max_chars: z.describe(z.optional(z.number()), "Maximum characters in each web-result snippet."),
  highlights: z.describe(z.optional(z.boolean()), "Include highlighted passages in web results. Defaults to true in AI Gateway."),
  article_content_max_chars: z.describe(z.optional(z.number()), "Maximum extracted characters per web page when including contents."),
  published_after: z.describe(z.optional(z.string()), "Keep results published on or after this ISO date (YYYY-MM-DD)."),
  published_before: z.describe(z.optional(z.string()), "Keep results published on or before this ISO date (YYYY-MM-DD).")
});
var takoSearchInputSchema = lazySchema(() => zodSchema(z.object({
  query: z.describe(z.string(), 'Natural-language search query. Include the entity, metric, and time period. Quote a phrase to force it to one entity, for example "Tesla":PRODUCT price.'),
  effort: z.describe(z.optional(z.enum([
    "deep",
    "fast",
    "instant"
  ])), "Search effort. fast is the balanced default, instant favors cached results and low latency, and deep broadens retrieval with reranking at higher cost and latency."),
  sources: z.describe(z.optional(z.object({
    data: z.optional(takoDataSourceInputSchema()),
    web: z.optional(takoWebSourceInputSchema())
  })), "Sources to search. Omit to search both curated data and the web. When provided, only keys present are searched."),
  location: z.describe(z.optional(z.object({
    latitude: z.describe(z.number(), "Latitude between -90 and 90."),
    longitude: z.describe(z.number(), "Longitude between -180 and 180.")
  })), "End-user coordinates for localized results."),
  country_code: z.describe(z.optional(z.string()), "Two-letter ISO 3166-1 country code, such as 'US'."),
  locale: z.describe(z.optional(z.string()), "BCP-47 locale, such as 'en-US'."),
  timezone: z.describe(z.optional(z.string()), "IANA timezone, such as 'America/New_York'."),
  output_settings: z.describe(z.optional(z.object({
    image_dark_mode: z.describe(z.optional(z.boolean()), "Render card preview images in dark mode."),
    force_refresh: z.describe(z.optional(z.boolean()), "Instant-effort only. Request a refreshed instant result.")
  })), "Controls card rendering in the search response."),
  include_related: z.describe(z.optional(z.number()), "Maximum related search suggestions to include (1-20).")
})));
var takoDatasetCellSchema = () => z.nullable(z.union([
  z.boolean(),
  z.number(),
  z.string()
]));
var takoResultContentSchema = () => z.catchall(z.object({
  content_format: z.nullish(z.enum([
    "card_json",
    "csv",
    "json_compact",
    "json_records"
  ])),
  cost: z.optional(z.number()),
  data: z.nullish(z.string()),
  records: z.nullish(z.array(z.record(z.string(), takoDatasetCellSchema()))),
  dataset: z.nullish(z.object({
    columns: z.array(z.object({
      name: z.string(),
      type: z.enum([
        "boolean",
        "date",
        "datetime",
        "number",
        "string"
      ]),
      unit: z.nullish(z.string())
    })),
    rows: z.array(z.array(takoDatasetCellSchema())),
    total_rows: z.number(),
    truncated: z.boolean(),
    ref: z.string(),
    sources: z.array(z.object({
      name: z.string(),
      index: z.optional(z.enum(["data", "web"]))
    })),
    provenance: z.optional(z.enum(["query", "web_extraction"]))
  })),
  card_data: z.nullish(z.catchall(z.object({}), z.unknown())),
  card_data_schema: z.nullish(z.catchall(z.object({}), z.unknown())),
  url: z.nullish(z.string()),
  expires_at: z.nullish(z.string()),
  total_rows: z.nullish(z.number()),
  truncated: z.optional(z.boolean()),
  premium_rows: z.nullish(z.record(z.string(), z.number())),
  redacted_cells: z.nullish(z.record(z.string(), z.array(z.number()))),
  total_matching: z.nullish(z.number()),
  export_pricing: z.nullish(z.catchall(z.object({
    baseline_usd: z.number(),
    free_rows: z.optional(z.number()),
    max_rows_ceiling: z.number(),
    row_cpm_usd: z.number(),
    premium_row_cpm_usd: z.nullish(z.record(z.string(), z.number())),
    variable_cost_max_usd: z.nullish(z.number())
  }), z.unknown())),
  manifest: z.nullish(z.array(z.object({
    dtype: z.nullish(z.enum([
      "boolean",
      "date",
      "datetime",
      "number",
      "string"
    ])),
    entity: z.nullish(z.string()),
    metric: z.nullish(z.string()),
    name: z.nullish(z.string()),
    unit: z.nullish(z.string())
  })))
}), z.unknown());
var takoCardSchema = () => z.catchall(z.object({
  card_id: z.nullish(z.string()),
  title: z.nullish(z.string()),
  description: z.nullish(z.string()),
  semantic_description: z.nullish(z.string()),
  webpage_url: z.nullish(z.string()),
  image_url: z.nullish(z.string()),
  embed_url: z.nullish(z.string()),
  sources: z.nullish(z.array(z.object({
    source_name: z.nullish(z.string()),
    source_description: z.nullish(z.string()),
    source_index: z.enum(["data", "web"]),
    source_text: z.nullish(z.string()),
    url: z.nullish(z.string())
  }))),
  methodologies: z.nullish(z.array(z.object({
    methodology_name: z.nullable(z.string()),
    methodology_description: z.nullable(z.string())
  }))),
  source_indexes: z.nullish(z.array(z.enum(["data", "web"]))),
  card_type: z.nullish(z.string()),
  relevance: z.nullish(z.enum([
    "High",
    "Low",
    "Medium"
  ])),
  relevance_score: z.nullish(z.number()),
  content: z.nullish(takoResultContentSchema()),
  exportable: z.optional(z.boolean()),
  nodes: z.nullish(z.array(z.object({
    id: z.string(),
    type: z.enum(["entity", "metric"]),
    name: z.string(),
    description: z.nullish(z.string())
  }))),
  metric_definitions: z.nullish(z.array(z.object({
    name: z.string(),
    definition: z.string()
  }))),
  data_freshness: z.nullish(z.object({
    coverage_end: z.nullish(z.string()),
    data_as_of: z.nullish(z.string()),
    last_updated: z.nullish(z.string())
  })),
  placeholder: z.nullish(z.catchall(z.object({
    withheld_source: z.string(),
    reason: z.nullish(z.enum(["not_served", "over_cap"]))
  }), z.unknown()))
}), z.unknown());
var takoWebResultSchema = () => z.catchall(z.object({
  title: z.string(),
  url: z.string(),
  snippet: z.nullish(z.string()),
  source_name: z.nullish(z.string()),
  publish_date: z.nullish(z.string()),
  content: z.nullish(takoResultContentSchema())
}), z.unknown());
var takoSearchOutputSchema = lazySchema(() => zodSchema(z.union([z.catchall(z.object({
  request_id: z.string(),
  cards: z.optional(z.array(takoCardSchema())),
  web_results: z.optional(z.array(takoWebResultSchema())),
  usage: z.nullish(z.catchall(z.object({
    total_cost_usd: z.number(),
    compute: z.nullish(z.catchall(z.object({ cost_usd: z.number() }), z.unknown())),
    data: z.nullish(z.catchall(z.object({
      cost_usd: z.number(),
      datasets: z.number(),
      data_points: z.nullish(z.number())
    }), z.unknown())),
    variable_cost: z.nullish(z.catchall(z.object({ cost_usd: z.number() }), z.unknown()))
  }), z.unknown())),
  related: z.nullish(z.array(z.catchall(z.object({}), z.unknown())))
}), z.unknown()), gatewayToolErrorSchema()])));
var takoSearchToolFactory = createProviderExecutedToolFactory({
  id: "gateway.tako_search",
  inputSchema: takoSearchInputSchema,
  outputSchema: takoSearchOutputSchema
});
var takoSearch = (config2 = {}) => takoSearchToolFactory(config2);
var gatewayTools = {
  /**
  * Fetch page content using Browserbase's lightweight Fetch API.
  *
  * Supports raw, Markdown, and schema-driven JSON output as well as redirects,
  * proxy routing, and TLS controls.
  */
  browserbaseFetch,
  /**
  * Search the web using Browserbase's Search API for fast, structured results.
  *
  * Returns titles, URLs, and available publication metadata without requiring
  * a browser session.
  */
  browserbaseSearch,
  /**
  * Fetch a page as Markdown through DeepSeek's standalone Fetch API.
  * Executed by AI Gateway for any model, separate from native model web search.
  */
  deepseekFetch,
  /**
  * Search the web through DeepSeek's standalone Search API.
  * Executed by AI Gateway for any model, separate from native model web search.
  */
  deepseekSearch,
  /**
  * Search the web using Exa for current information and token-efficient
  * excerpts optimized for agent workflows.
  *
  * Supports search type, category, domain, date, location, and content
  * extraction controls.
  */
  exaSearch,
  /**
  * Search the web using Parallel AI's Search API for LLM-optimized excerpts.
  *
  * Takes a natural language objective and returns relevant excerpts,
  * replacing multiple keyword searches with a single call for broad
  * or complex queries. Supports different search types for depth vs
  * breadth tradeoffs.
  */
  parallelSearch,
  /**
  * Search the web using Perplexity's Search API for real-time information,
  * news, research papers, and articles.
  *
  * Provides ranked search results with advanced filtering options including
  * domain, language, date range, and recency filters.
  */
  perplexitySearch,
  /**
  * Search the web and Tako's curated knowledge graph in one call for
  * token-efficient web excerpts and structured data results grounded in
  * premium sources, each with an embed-ready visualization.
  *
  * Supports effort, per-source web and data controls, localization, and inline
  * contents for agents that need to reason over underlying data.
  */
  takoSearch
};
async function getVercelRequestId() {
  return (0, import_oidc.getContext)().headers?.["x-vercel-id"];
}
var VERSION2 = "4.0.146";
var AI_GATEWAY_PROTOCOL_VERSION = "0.0.1";
var gatewayClientSecretResponseSchema = lazySchema(() => zodSchema(z.object({
  token: z.string(),
  expiresAt: z.nullish(z.number())
})));
function createGateway(options = {}) {
  let pendingMetadata = null;
  let metadataCache = null;
  const cacheRefreshMillis = options.metadataCacheRefreshMillis ?? 3e5;
  let lastFetchTime = 0;
  const baseURL = withoutTrailingSlash(options.baseURL) ?? "https://ai-gateway.vercel.sh/v4/ai";
  const createAuthHeaders = (auth) => withUserAgentSuffix({
    Authorization: `Bearer ${auth.token}`,
    "ai-gateway-protocol-version": AI_GATEWAY_PROTOCOL_VERSION,
    [GATEWAY_AUTH_METHOD_HEADER]: auth.authMethod,
    ...options.teamIdOrSlug != null ? { [VERCEL_AI_GATEWAY_TEAM_HEADER]: options.teamIdOrSlug } : {},
    ...options.headers
  }, `ai-sdk-gateway/${VERSION2}`);
  const getHeaders = async (onResolved) => {
    try {
      const headers = createAuthHeaders(await getGatewayAuthToken(options));
      onResolved?.(headers);
      return headers;
    } catch (error) {
      throw GatewayAuthenticationError.createContextualError({
        apiKeyProvided: false,
        oidcTokenProvided: false,
        statusCode: 401,
        cause: error
      });
    }
  };
  const getRealtimeAuthToken = async () => {
    try {
      return await getGatewayAuthToken(options);
    } catch (error) {
      throw GatewayAuthenticationError.createContextualError({
        apiKeyProvided: false,
        oidcTokenProvided: false,
        statusCode: 401,
        cause: error
      });
    }
  };
  const mintClientSecret = async (params) => {
    assertGatewayClientSecretServerEnvironment();
    const auth = await getRealtimeAuthToken();
    const headers = createAuthHeaders(auth);
    const url2 = new URL("/v1/realtime/client-secrets", baseURL).toString();
    try {
      const { value } = await postJsonToApi({
        url: url2,
        headers,
        body: {
          model: params.modelId,
          ...params.routeKind != null && { routeKind: params.routeKind },
          ...params.expiresAfterSeconds != null && { expiresIn: params.expiresAfterSeconds }
        },
        successfulResponseHandler: createJsonResponseHandler(gatewayClientSecretResponseSchema),
        failedResponseHandler: createJsonErrorResponseHandler({
          errorSchema: z.any(),
          errorToMessage: (data) => getErrorMessage(data) ?? "unknown error"
        }),
        fetch: options.fetch
      });
      return {
        token: value.token,
        ...value.expiresAt != null && { expiresAt: value.expiresAt }
      };
    } catch (error) {
      throw await asGatewayError(error, await parseAuthMethod(headers));
    }
  };
  const createO11yHeaders = () => {
    const deploymentId = loadOptionalSetting({
      settingValue: void 0,
      environmentVariableName: "VERCEL_DEPLOYMENT_ID"
    });
    const environment = loadOptionalSetting({
      settingValue: void 0,
      environmentVariableName: "VERCEL_ENV"
    });
    const region = loadOptionalSetting({
      settingValue: void 0,
      environmentVariableName: "VERCEL_REGION"
    });
    const projectId = loadOptionalSetting({
      settingValue: void 0,
      environmentVariableName: "VERCEL_PROJECT_ID"
    });
    return async () => {
      const requestId = await getVercelRequestId();
      return {
        ...deploymentId && { "ai-o11y-deployment-id": deploymentId },
        ...environment && { "ai-o11y-environment": environment },
        ...region && { "ai-o11y-region": region },
        ...requestId && { "ai-o11y-request-id": requestId },
        ...projectId && { "ai-o11y-project-id": projectId }
      };
    };
  };
  const createLanguageModel = (modelId) => {
    return new GatewayLanguageModel(modelId, {
      provider: "gateway",
      baseURL,
      headers: getHeaders,
      fetch: options.fetch,
      o11yHeaders: createO11yHeaders()
    });
  };
  const createBatch = () => new GatewayBatch({
    provider: "gateway",
    maxLineBytes: options.batchResultDownloads?.maxLineBytes,
    baseURL,
    headers: getHeaders,
    fetch: options.fetch,
    o11yHeaders: createO11yHeaders()
  });
  const getAvailableModels = async () => {
    const now2 = options._internal?.currentDate?.().getTime() ?? Date.now();
    if (!pendingMetadata || now2 - lastFetchTime > cacheRefreshMillis) {
      lastFetchTime = now2;
      let resolvedHeaders;
      pendingMetadata = new GatewayFetchMetadata({
        baseURL,
        headers: () => getHeaders((headers) => {
          resolvedHeaders = headers;
        }),
        fetch: options.fetch
      }).getAvailableModels().then((metadata) => {
        metadataCache = metadata;
        return metadata;
      }).catch(async (error) => {
        throw await asGatewayError(error, await parseAuthMethod(resolvedHeaders ?? {}));
      });
    }
    return metadataCache ? Promise.resolve(metadataCache) : pendingMetadata;
  };
  const getCredits = async () => {
    let resolvedHeaders;
    return new GatewayFetchMetadata({
      baseURL,
      headers: () => getHeaders((headers) => {
        resolvedHeaders = headers;
      }),
      fetch: options.fetch
    }).getCredits().catch(async (error) => {
      throw await asGatewayError(error, await parseAuthMethod(resolvedHeaders ?? {}));
    });
  };
  const getSpendReport = async (params) => {
    let resolvedHeaders;
    return new GatewaySpendReport({
      baseURL,
      headers: () => getHeaders((headers) => {
        resolvedHeaders = headers;
      }),
      fetch: options.fetch
    }).getSpendReport(params).catch(async (error) => {
      throw await asGatewayError(error, await parseAuthMethod(resolvedHeaders ?? {}));
    });
  };
  const getGenerationInfo = async (params) => {
    let resolvedHeaders;
    return new GatewayGenerationInfoFetcher({
      baseURL,
      headers: () => getHeaders((headers) => {
        resolvedHeaders = headers;
      }),
      fetch: options.fetch
    }).getGenerationInfo(params).catch(async (error) => {
      throw await asGatewayError(error, await parseAuthMethod(resolvedHeaders ?? {}));
    });
  };
  const provider = function(modelId) {
    if (new.target) throw new Error("The Gateway Provider model function cannot be called with the new keyword.");
    return createLanguageModel(modelId);
  };
  provider.specificationVersion = "v4";
  provider.getAvailableModels = getAvailableModels;
  provider.getCredits = getCredits;
  provider.getSpendReport = getSpendReport;
  provider.getGenerationInfo = getGenerationInfo;
  provider.imageModel = (modelId) => {
    return new GatewayImageModel(modelId, {
      provider: "gateway",
      baseURL,
      headers: getHeaders,
      fetch: options.fetch,
      o11yHeaders: createO11yHeaders()
    });
  };
  provider.languageModel = createLanguageModel;
  provider.experimental_batch = createBatch;
  const createEmbeddingModel = (modelId) => {
    return new GatewayEmbeddingModel(modelId, {
      provider: "gateway",
      baseURL,
      headers: getHeaders,
      fetch: options.fetch,
      o11yHeaders: createO11yHeaders()
    });
  };
  provider.embeddingModel = createEmbeddingModel;
  provider.textEmbeddingModel = createEmbeddingModel;
  provider.videoModel = (modelId) => {
    return new GatewayVideoModel(modelId, {
      provider: "gateway",
      baseURL,
      headers: getHeaders,
      fetch: options.fetch,
      o11yHeaders: createO11yHeaders()
    });
  };
  const createRerankingModel = (modelId) => {
    return new GatewayRerankingModel(modelId, {
      provider: "gateway",
      baseURL,
      headers: getHeaders,
      fetch: options.fetch,
      o11yHeaders: createO11yHeaders()
    });
  };
  provider.rerankingModel = createRerankingModel;
  provider.reranking = createRerankingModel;
  const createDecisionModel = (modelId) => {
    return new GatewayDecisionModel(modelId, {
      provider: "gateway",
      baseURL,
      headers: getHeaders,
      fetch: options.fetch,
      o11yHeaders: createO11yHeaders()
    });
  };
  provider.decisionModel = createDecisionModel;
  provider.decision = createDecisionModel;
  provider.evaluationModel = createDecisionModel;
  provider.evaluation = createDecisionModel;
  const createSpeechModel = (modelId) => {
    return new GatewaySpeechModel(modelId, {
      provider: "gateway",
      baseURL,
      headers: getHeaders,
      fetch: options.fetch,
      o11yHeaders: createO11yHeaders(),
      webSocket: options.webSocket
    });
  };
  provider.speechModel = createSpeechModel;
  provider.speech = createSpeechModel;
  provider.experimental_speech = Object.assign((modelId) => createSpeechModel(modelId), { getToken: async (tokenOptions) => {
    const secret = await mintClientSecret({
      modelId: tokenOptions.model,
      routeKind: "speech",
      ...tokenOptions.expiresAfterSeconds != null && { expiresAfterSeconds: tokenOptions.expiresAfterSeconds }
    });
    return {
      token: secret.token,
      url: toGatewaySpeechUrl(baseURL, tokenOptions.model),
      ...secret.expiresAt != null && { expiresAt: secret.expiresAt }
    };
  } });
  const createTranscriptionModel = (modelId) => {
    return new GatewayTranscriptionModel(modelId, {
      provider: "gateway",
      baseURL,
      headers: getHeaders,
      fetch: options.fetch,
      o11yHeaders: createO11yHeaders(),
      webSocket: options.webSocket
    });
  };
  provider.transcriptionModel = createTranscriptionModel;
  provider.transcription = createTranscriptionModel;
  provider.experimental_transcription = Object.assign((modelId) => createTranscriptionModel(modelId), { getToken: async (tokenOptions) => {
    const secret = await mintClientSecret({
      modelId: tokenOptions.model,
      routeKind: "transcription",
      ...tokenOptions.expiresAfterSeconds != null && { expiresAfterSeconds: tokenOptions.expiresAfterSeconds }
    });
    return {
      token: secret.token,
      url: toGatewayTranscriptionUrl(baseURL, tokenOptions.model),
      ...secret.expiresAt != null && { expiresAt: secret.expiresAt }
    };
  } });
  const createRealtimeModel = (modelId) => new GatewayRealtimeModel(modelId, {
    provider: "gateway.realtime",
    baseURL,
    teamIdOrSlug: options.teamIdOrSlug,
    createClientSecret: mintClientSecret,
    getHeaders
  });
  provider.experimental_realtime = Object.assign((modelId) => createRealtimeModel(modelId), { getToken: async (tokenOptions) => {
    const { model: modelId, ...secretOptions } = tokenOptions;
    const secret = await createRealtimeModel(modelId).doCreateClientSecret(secretOptions);
    return {
      token: secret.token,
      url: secret.url,
      ...secret.expiresAt != null && { expiresAt: secret.expiresAt }
    };
  } });
  provider.chat = provider.languageModel;
  provider.embedding = provider.embeddingModel;
  provider.image = provider.imageModel;
  provider.video = provider.videoModel;
  provider.tools = gatewayTools;
  return provider;
}
var gateway = createGateway();
async function getGatewayAuthToken(options) {
  const resolvedApiKey = typeof options.apiKey === "string" || options.apiKey == null ? options.apiKey : await resolve(options.apiKey);
  if (options.apiKey != null && typeof options.apiKey !== "string" && (typeof resolvedApiKey !== "string" || !resolvedApiKey.trim())) throw new LoadAPIKeyError({ message: "AI Gateway API key must be a non-empty string." });
  const apiKey = loadOptionalSetting({
    settingValue: resolvedApiKey,
    environmentVariableName: "AI_GATEWAY_API_KEY"
  });
  if (apiKey) return {
    token: apiKey,
    authMethod: "api-key"
  };
  return {
    token: await (0, import_oidc.getVercelOidcToken)(),
    authMethod: "oidc"
  };
}
function assertGatewayClientSecretServerEnvironment() {
  if (typeof globalThis.window !== "undefined") throw new Error("AI Gateway client secrets must be minted server-side: minting needs your Gateway credential, which must never reach the browser. Call gateway.experimental_realtime.getToken(), gateway.experimental_transcription.getToken(), or gateway.experimental_speech.getToken() from your server and pass the returned token to the client.");
}

// node_modules/.bun/ai@7.0.173+969a6d035afea0f4/node_modules/ai/dist/rolldown-runtime-D7D4PA-g.js
var __defProp = Object.defineProperty;
var __exportAll = (all, no_symbols) => {
  let target = {};
  for (var name5 in all) __defProp(target, name5, {
    get: all[name5],
    enumerable: true
  });
  if (!no_symbols) __defProp(target, Symbol.toStringTag, { value: "Module" });
  return target;
};

// node_modules/.bun/ai@7.0.173+969a6d035afea0f4/node_modules/ai/dist/index.js
function getRequestOrigin(url2) {
  if (url2 == null) return void 0;
  try {
    const endpoint = new URL(url2);
    return endpoint.protocol === "http:" || endpoint.protocol === "https:" ? endpoint.origin : void 0;
  } catch {
    return;
  }
}
function sanitizeRequestMetadata(request) {
  if (request == null || !("url" in request)) return request;
  const { url: url2, ...rest } = request;
  const origin = getRequestOrigin(url2);
  return {
    ...rest,
    ...origin != null ? { url: origin } : {}
  };
}
var name$23 = "AI_InvalidArgumentError";
var marker$232 = `vercel.ai.error.${name$23}`;
var symbol$23 = Symbol.for(marker$232);
var InvalidArgumentError2 = class extends AISDKError {
  constructor({ parameter, value, message }) {
    super({
      name: name$23,
      message: `Invalid argument for parameter ${parameter}: ${message}`
    });
    this[symbol$23] = true;
    this.parameter = parameter;
    this.value = value;
  }
  static isInstance(error) {
    return AISDKError.hasMarker(error, marker$232);
  }
};
var name$222 = "AI_InvalidStreamPartError";
var marker$222 = `vercel.ai.error.${name$222}`;
var symbol$222 = Symbol.for(marker$222);
var name$21 = "AI_InvalidToolApprovalError";
var marker$21 = `vercel.ai.error.${name$21}`;
var symbol$21 = Symbol.for(marker$21);
var InvalidToolApprovalError = class extends AISDKError {
  constructor({ approvalId }) {
    super({
      name: name$21,
      message: `Tool approval response references unknown approvalId: "${approvalId}". No matching tool-approval-request found in message history.`
    });
    this[symbol$21] = true;
    this.approvalId = approvalId;
  }
  static isInstance(error) {
    return AISDKError.hasMarker(error, marker$21);
  }
};
var name$20 = "AI_InvalidToolApprovalSignatureError";
var marker$20 = `vercel.ai.error.${name$20}`;
var symbol$20 = Symbol.for(marker$20);
var InvalidToolApprovalSignatureError = class extends AISDKError {
  constructor({ approvalId, toolCallId, reason }) {
    super({
      name: name$20,
      message: `Tool approval signature verification failed for approval "${approvalId}" (tool call "${toolCallId}"): ${reason}`
    });
    this[symbol$20] = true;
    this.approvalId = approvalId;
    this.toolCallId = toolCallId;
  }
  static isInstance(error) {
    return AISDKError.hasMarker(error, marker$20);
  }
};
var name$192 = "AI_InvalidToolInputError";
var marker$192 = `vercel.ai.error.${name$192}`;
var symbol$192 = Symbol.for(marker$192);
var InvalidToolInputError = class extends AISDKError {
  constructor({ toolInput, toolName, cause, message = `Invalid input for tool ${toolName}: ${getErrorMessage(cause)}` }) {
    super({
      name: name$192,
      message,
      cause
    });
    this[symbol$192] = true;
    this.toolInput = toolInput;
    this.toolName = toolName;
  }
  static isInstance(error) {
    return AISDKError.hasMarker(error, marker$192);
  }
};
var name$182 = "AI_ToolCallNotFoundForApprovalError";
var marker$182 = `vercel.ai.error.${name$182}`;
var symbol$182 = Symbol.for(marker$182);
var ToolCallNotFoundForApprovalError = class extends AISDKError {
  constructor({ toolCallId, approvalId }) {
    super({
      name: name$182,
      message: `Tool call "${toolCallId}" not found for approval request "${approvalId}".`
    });
    this[symbol$182] = true;
    this.toolCallId = toolCallId;
    this.approvalId = approvalId;
  }
  static isInstance(error) {
    return AISDKError.hasMarker(error, marker$182);
  }
};
var name$172 = "AI_MissingToolResultsError";
var marker$172 = `vercel.ai.error.${name$172}`;
var symbol$172 = Symbol.for(marker$172);
var MissingToolResultsError = class extends AISDKError {
  constructor({ toolCallIds }) {
    super({
      name: name$172,
      message: `Tool result${toolCallIds.length > 1 ? "s are" : " is"} missing for tool call${toolCallIds.length > 1 ? "s" : ""} ${toolCallIds.join(", ")}.`
    });
    this[symbol$172] = true;
    this.toolCallIds = toolCallIds;
  }
  static isInstance(error) {
    return AISDKError.hasMarker(error, marker$172);
  }
};
var name$162 = "AI_NoImageGeneratedError";
var marker$162 = `vercel.ai.error.${name$162}`;
var symbol$162 = Symbol.for(marker$162);
var name$152 = "AI_NoObjectGeneratedError";
var marker$152 = `vercel.ai.error.${name$152}`;
var symbol$152 = Symbol.for(marker$152);
var NoObjectGeneratedError = class extends AISDKError {
  constructor({ message = "No object generated.", cause, text: text2, response, usage, finishReason }) {
    super({
      name: name$152,
      message,
      cause
    });
    this[symbol$152] = true;
    this.text = text2;
    this.response = response;
    this.usage = usage;
    this.finishReason = finishReason;
  }
  static isInstance(error) {
    return AISDKError.hasMarker(error, marker$152);
  }
};
var name$142 = "AI_NoOutputGeneratedError";
var marker$142 = `vercel.ai.error.${name$142}`;
var symbol$142 = Symbol.for(marker$142);
var NoOutputGeneratedError = class extends AISDKError {
  constructor({ message = "No output generated.", cause } = {}) {
    super({
      name: name$142,
      message,
      cause
    });
    this[symbol$142] = true;
  }
  static isInstance(error) {
    return AISDKError.hasMarker(error, marker$142);
  }
};
var name$132 = "AI_NoSpeechGeneratedError";
var marker$132 = `vercel.ai.error.${name$132}`;
var symbol$132 = Symbol.for(marker$132);
var name$122 = "AI_NoTranscriptGeneratedError";
var marker$122 = `vercel.ai.error.${name$122}`;
var symbol$122 = Symbol.for(marker$122);
var name$112 = "AI_NoTranslationGeneratedError";
var marker$112 = `vercel.ai.error.${name$112}`;
var symbol$112 = Symbol.for(marker$112);
var name$102 = "AI_NoVideoGeneratedError";
var marker$102 = `vercel.ai.error.${name$102}`;
var symbol$103 = Symbol.for(marker$102);
var name$93 = "AI_NoSuchToolError";
var marker$93 = `vercel.ai.error.${name$93}`;
var symbol$93 = Symbol.for(marker$93);
var NoSuchToolError = class extends AISDKError {
  constructor({ toolName, availableTools = void 0, message = `Model tried to call unavailable tool '${toolName}'. ${availableTools === void 0 ? "No tools are available." : `Available tools: ${availableTools.join(", ")}.`}` }) {
    super({
      name: name$93,
      message
    });
    this[symbol$93] = true;
    this.toolName = toolName;
    this.availableTools = availableTools;
  }
  static isInstance(error) {
    return AISDKError.hasMarker(error, marker$93);
  }
};
var name$83 = "AI_StreamProviderError";
var marker$83 = `vercel.ai.error.${name$83}`;
var symbol$83 = Symbol.for(marker$83);
var StreamProviderError = class extends AISDKError {
  constructor({ message, type, code, statusCode, isRetryable = isRetryableStatusCode$1(statusCode), data, cause }) {
    super({
      name: name$83,
      message,
      cause
    });
    this[symbol$83] = true;
    this.type = type;
    this.code = code;
    this.statusCode = statusCode;
    this.isRetryable = isRetryable;
    this.data = data;
  }
  static isInstance(error) {
    return AISDKError.hasMarker(error, marker$83);
  }
};
function isRetryableStatusCode$1(statusCode) {
  return statusCode != null && (statusCode === 408 || statusCode === 409 || statusCode === 429 || statusCode >= 500);
}
var name$73 = "AI_ToolCallRepairError";
var marker$73 = `vercel.ai.error.${name$73}`;
var symbol$73 = Symbol.for(marker$73);
var ToolCallRepairError = class extends AISDKError {
  constructor({ cause, originalError, message = `Error repairing tool call: ${getErrorMessage(cause)}` }) {
    super({
      name: name$73,
      message,
      cause
    });
    this[symbol$73] = true;
    this.originalError = originalError;
  }
  static isInstance(error) {
    return AISDKError.hasMarker(error, marker$73);
  }
};
var name$63 = "AI_ToolChoiceViolationError";
var marker$63 = `vercel.ai.error.${name$63}`;
var symbol$63 = Symbol.for(marker$63);
var ToolChoiceViolationError = class extends AISDKError {
  constructor({ toolChoice, finishReason, provider, modelId, content, message = toolChoice.type === "none" ? "Model response contained a tool call even though tool choice was none." : toolChoice.type === "required" ? "Model response did not contain a tool call even though tool choice was required." : `Model response did not contain a call to the required tool '${toolChoice.toolName}'.` }) {
    super({
      name: name$63,
      message
    });
    this[symbol$63] = true;
    this.toolChoice = toolChoice;
    this.finishReason = finishReason;
    this.provider = provider;
    this.modelId = modelId;
    this.content = content;
  }
  static isInstance(error) {
    return AISDKError.hasMarker(error, marker$63);
  }
};
var UnsupportedModelVersionError = class extends AISDKError {
  constructor(options) {
    super({
      name: "AI_UnsupportedModelVersionError",
      message: `Unsupported model version ${options.version} for provider "${options.provider}" and model "${options.modelId}". AI SDK 5 only supports models that implement specification version "v2".`
    });
    this.version = options.version;
    this.provider = options.provider;
    this.modelId = options.modelId;
  }
};
var name$53 = "AI_UIMessageStreamError";
var marker$53 = `vercel.ai.error.${name$53}`;
var symbol$53 = Symbol.for(marker$53);
var name$43 = "AI_InvalidDataContentError";
var marker$43 = `vercel.ai.error.${name$43}`;
var symbol$43 = Symbol.for(marker$43);
var InvalidDataContentError = class extends AISDKError {
  constructor({ content, cause, message = `Invalid data content. Expected a base64 string, Uint8Array, ArrayBuffer, or Buffer, but got ${typeof content}.` }) {
    super({
      name: name$43,
      message,
      cause
    });
    this[symbol$43] = true;
    this.content = content;
  }
  static isInstance(error) {
    return AISDKError.hasMarker(error, marker$43);
  }
};
var name$33 = "AI_InvalidMessageRoleError";
var marker$33 = `vercel.ai.error.${name$33}`;
var symbol$33 = Symbol.for(marker$33);
var InvalidMessageRoleError = class extends AISDKError {
  constructor({ role, message = `Invalid message role: '${role}'. Must be one of: "system", "user", "assistant", "tool".` }) {
    super({
      name: name$33,
      message
    });
    this[symbol$33] = true;
    this.role = role;
  }
  static isInstance(error) {
    return AISDKError.hasMarker(error, marker$33);
  }
};
var name$24 = "AI_MessageConversionError";
var marker$24 = `vercel.ai.error.${name$24}`;
var symbol$24 = Symbol.for(marker$24);
var name$110 = "AI_RetryError";
var marker$111 = `vercel.ai.error.${name$110}`;
var symbol$111 = Symbol.for(marker$111);
var RetryError = class extends AISDKError {
  constructor({ message, reason, errors }) {
    super({
      name: name$110,
      message
    });
    this[symbol$111] = true;
    this.reason = reason;
    this.errors = errors;
    this.lastError = errors[errors.length - 1];
  }
  static isInstance(error) {
    return AISDKError.hasMarker(error, marker$111);
  }
};
var deprecationCodes = /* @__PURE__ */ new Map([
  ["generateObject", "AISDK_DEP_GENERATE_OBJECT"],
  ["streamObject", "AISDK_DEP_STREAM_OBJECT"],
  ["experimental_generateSpeech", "AISDK_DEP_EXPERIMENTAL_GENERATE_SPEECH"],
  ["experimental_transcribe", "AISDK_DEP_EXPERIMENTAL_TRANSCRIBE"],
  ['"image" content part', "AISDK_DEP_IMAGE_CONTENT_PART"],
  ['"tool-result" content of type "file-data"', "AISDK_DEP_TOOL_RESULT_FILE_DATA"],
  ['"tool-result" content of type "file-url"', "AISDK_DEP_TOOL_RESULT_FILE_URL"],
  ['"tool-result" content of type "file-id"', "AISDK_DEP_TOOL_RESULT_FILE_ID"],
  ['"tool-result" content of type "file-reference"', "AISDK_DEP_TOOL_RESULT_FILE_REFERENCE"],
  ['"tool-result" content of type "image-data"', "AISDK_DEP_TOOL_RESULT_IMAGE_DATA"],
  ['"tool-result" content of type "image-url"', "AISDK_DEP_TOOL_RESULT_IMAGE_URL"],
  ['"tool-result" content of type "image-file-id"', "AISDK_DEP_TOOL_RESULT_IMAGE_FILE_ID"],
  ['"tool-result" content of type "image-file-reference"', "AISDK_DEP_TOOL_RESULT_IMAGE_FILE_REFERENCE"],
  ["rawInput in output-error UI message parts", "AISDK_DEP_UI_MESSAGE_RAW_INPUT"]
]);
function encodeCodePart(value) {
  return value.replace(/[^a-zA-Z0-9]/g, (character) => `_${character.charCodeAt(0).toString(16).toUpperCase().padStart(4, "0")}`);
}
function getDeprecationCode({ setting, provider }) {
  if (provider == null) return deprecationCodes.get(setting) ?? `AISDK_DEP_SETTING_${encodeCodePart(setting)}`;
  return `AISDK_DEP_PROVIDER_${encodeCodePart(provider)}__${encodeCodePart(setting)}`;
}
function formatWarning({ warning, provider, model }) {
  const prefix = `AI SDK Warning${provider != null && model != null ? ` (${provider} / ${model})` : ""}:`;
  switch (warning.type) {
    case "unsupported": {
      let message = `${prefix} The feature "${warning.feature}" is not supported.`;
      if (warning.details) message += ` ${warning.details}`;
      return message;
    }
    case "compatibility": {
      let message = `${prefix} The feature "${warning.feature}" is used in a compatibility mode.`;
      if (warning.details) message += ` ${warning.details}`;
      return message;
    }
    case "deprecated":
      return `${prefix} Deprecated: "${warning.setting}". ${warning.message}`;
    case "other":
      return `${prefix} ${warning.message}`;
    default:
      return `${prefix} ${JSON.stringify(warning, null, 2)}`;
  }
}
var FIRST_WARNING_INFO_MESSAGE = "AI SDK Warning System: To turn off warning logging, set the AI_SDK_LOG_WARNINGS global to false.";
var hasLoggedBefore = false;
var emittedDeprecationCodes = /* @__PURE__ */ new Set();
function emitWarning({ message, type, code }) {
  if (typeof process !== "undefined" && typeof process.emitWarning === "function") process.emitWarning(message, code == null ? { type } : {
    type,
    code
  });
  else console.warn(code == null ? message : `[${code}] ${message}`);
}
var logWarnings = (options) => {
  if (options.warnings.length === 0) return;
  const logger = globalThis.AI_SDK_LOG_WARNINGS;
  if (logger === false) return;
  if (typeof logger === "function") {
    logger(options);
    return;
  }
  if (!hasLoggedBefore) {
    hasLoggedBefore = true;
    emitWarning({
      message: FIRST_WARNING_INFO_MESSAGE,
      type: "Warning"
    });
  }
  for (const warning of options.warnings) {
    const code = warning.type === "deprecated" ? getDeprecationCode({
      setting: warning.setting,
      provider: options.provider
    }) : void 0;
    if (code != null) {
      if (emittedDeprecationCodes.has(code)) continue;
      emittedDeprecationCodes.add(code);
    }
    emitWarning({
      message: formatWarning({
        warning,
        provider: options.provider,
        model: options.model
      }),
      type: warning.type === "deprecated" ? "DeprecationWarning" : "Warning",
      code
    });
  }
};
function logV2CompatibilityWarning({ provider, modelId }) {
  logWarnings({
    warnings: [{
      type: "compatibility",
      feature: "specificationVersion",
      details: `Using v2 specification compatibility mode. Some features may not be available.`
    }],
    provider,
    model: modelId
  });
}
function asEmbeddingModelV3(model) {
  if (model.specificationVersion === "v3") return model;
  logV2CompatibilityWarning({
    provider: model.provider,
    modelId: model.modelId
  });
  return new Proxy(model, { get(target, prop) {
    if (prop === "specificationVersion") return "v3";
    return target[prop];
  } });
}
function asEmbeddingModelV4(model) {
  if (model.specificationVersion === "v4") return model;
  const v3Model = model.specificationVersion === "v2" ? asEmbeddingModelV3(model) : model;
  return new Proxy(v3Model, { get(target, prop) {
    if (prop === "specificationVersion") return "v4";
    return target[prop];
  } });
}
function asImageModelV3(model) {
  if (model.specificationVersion === "v3") return model;
  logV2CompatibilityWarning({
    provider: model.provider,
    modelId: model.modelId
  });
  return new Proxy(model, { get(target, prop) {
    if (prop === "specificationVersion") return "v3";
    return target[prop];
  } });
}
function asImageModelV4(model) {
  if (model.specificationVersion === "v4") return model;
  const v3Model = model.specificationVersion === "v2" ? asImageModelV3(model) : model;
  return new Proxy(v3Model, { get(target, prop) {
    if (prop === "specificationVersion") return "v4";
    return target[prop];
  } });
}
function asLanguageModelV3(model) {
  if (model.specificationVersion === "v3") return model;
  logV2CompatibilityWarning({
    provider: model.provider,
    modelId: model.modelId
  });
  return new Proxy(model, { get(target, prop) {
    switch (prop) {
      case "specificationVersion":
        return "v3";
      case "doGenerate":
        return async (...args) => {
          const result = await target.doGenerate(...args);
          return {
            ...result,
            finishReason: convertV2FinishReasonToV3(result.finishReason),
            usage: convertV2UsageToV3(result.usage)
          };
        };
      case "doStream":
        return async (...args) => {
          const result = await target.doStream(...args);
          return {
            ...result,
            stream: convertV2StreamToV3(result.stream)
          };
        };
      default:
        return target[prop];
    }
  } });
}
function convertV2StreamToV3(stream) {
  return stream.pipeThrough(new TransformStream({ transform(chunk, controller) {
    switch (chunk.type) {
      case "finish":
        controller.enqueue({
          ...chunk,
          finishReason: convertV2FinishReasonToV3(chunk.finishReason),
          usage: convertV2UsageToV3(chunk.usage)
        });
        break;
      default:
        controller.enqueue(chunk);
    }
  } }));
}
function convertV2FinishReasonToV3(finishReason) {
  return {
    unified: finishReason === "unknown" ? "other" : finishReason,
    raw: void 0
  };
}
function convertV2UsageToV3(usage) {
  return {
    inputTokens: {
      total: usage.inputTokens,
      noCache: void 0,
      cacheRead: usage.cachedInputTokens,
      cacheWrite: void 0
    },
    outputTokens: {
      total: usage.outputTokens,
      text: void 0,
      reasoning: usage.reasoningTokens
    },
    raw: usage.totalTokens == null ? void 0 : { totalTokens: usage.totalTokens }
  };
}
function asLanguageModelV4(model) {
  if (model.specificationVersion === "v4") return model;
  const v3Model = model.specificationVersion === "v2" ? asLanguageModelV3(model) : model;
  return new Proxy(v3Model, { get(target, prop) {
    switch (prop) {
      case "specificationVersion":
        return "v4";
      case "doGenerate":
        return async (options) => {
          const result = await target.doGenerate({
            ...options,
            prompt: convertV4PromptToV3(options.prompt)
          });
          return {
            ...result,
            content: result.content.map(convertV3ContentToV4)
          };
        };
      case "doStream":
        return async (options) => {
          const result = await target.doStream({
            ...options,
            prompt: convertV4PromptToV3(options.prompt)
          });
          return {
            ...result,
            stream: convertV3StreamToV4(result.stream)
          };
        };
      default:
        return target[prop];
    }
  } });
}
function convertV4PromptToV3(prompt) {
  return prompt.map((message) => {
    if (message.role === "system") return message;
    return {
      ...message,
      content: message.content.map((part) => {
        switch (part.type) {
          case "file":
            return {
              ...part,
              data: convertV4FileDataToV3(part.data)
            };
          case "tool-result":
            return {
              ...part,
              output: convertV4ToolResultOutputToV3(part.output)
            };
          default:
            return part;
        }
      })
    };
  });
}
function convertV4FileDataToV3(data) {
  switch (data.type) {
    case "data":
      return data.data;
    case "url":
      return data.url;
    case "reference":
    case "text":
      return data;
  }
}
function convertV4ToolResultOutputToV3(output) {
  if (output.type !== "content") return output;
  return {
    ...output,
    value: output.value.map((part) => {
      if (part.type !== "file") return part;
      switch (part.data.type) {
        case "data":
          return {
            type: "file-data",
            data: typeof part.data.data === "string" ? part.data.data : convertUint8ArrayToBase64(part.data.data),
            mediaType: part.mediaType,
            filename: part.filename,
            providerOptions: part.providerOptions
          };
        case "url":
          return {
            type: "file-url",
            url: part.data.url.toString(),
            providerOptions: part.providerOptions
          };
        case "reference":
          return {
            type: "file-id",
            fileId: part.data.reference,
            providerOptions: part.providerOptions
          };
        case "text":
          return part;
      }
    })
  };
}
function convertV3ContentToV4(content) {
  return content.type === "file" ? {
    ...content,
    data: {
      type: "data",
      data: content.data
    }
  } : content;
}
function convertV3StreamToV4(stream) {
  return stream.pipeThrough(new TransformStream({ transform(chunk, controller) {
    controller.enqueue(chunk.type === "file" ? {
      ...chunk,
      data: {
        type: "data",
        data: chunk.data
      }
    } : chunk);
  } }));
}
function asRerankingModelV4(model) {
  if (model.specificationVersion === "v4") return model;
  return new Proxy(model, { get(target, prop) {
    if (prop === "specificationVersion") return "v4";
    return target[prop];
  } });
}
function asSpeechModelV3(model) {
  if (model.specificationVersion === "v3") return model;
  logV2CompatibilityWarning({
    provider: model.provider,
    modelId: model.modelId
  });
  return new Proxy(model, { get(target, prop) {
    if (prop === "specificationVersion") return "v3";
    return target[prop];
  } });
}
function asSpeechModelV4(model) {
  if (model.specificationVersion === "v4") return model;
  const v3Model = model.specificationVersion === "v2" ? asSpeechModelV3(model) : model;
  return new Proxy(v3Model, { get(target, prop) {
    if (prop === "specificationVersion") return "v4";
    return target[prop];
  } });
}
function asTranscriptionModelV3(model) {
  if (model.specificationVersion === "v3") return model;
  logV2CompatibilityWarning({
    provider: model.provider,
    modelId: model.modelId
  });
  return new Proxy(model, { get(target, prop) {
    if (prop === "specificationVersion") return "v3";
    return target[prop];
  } });
}
function asTranscriptionModelV4(model) {
  if (model.specificationVersion === "v4") return model;
  const v3Model = model.specificationVersion === "v2" ? asTranscriptionModelV3(model) : model;
  return new Proxy(v3Model, { get(target, prop) {
    if (prop === "specificationVersion") return "v4";
    if (prop === "doGenerate") return async ({ timestampGranularities, ...options }) => {
      const result = await target.doGenerate.call(model, options);
      if (!timestampGranularities?.length) return result;
      return {
        ...result,
        warnings: [...result.warnings, {
          type: "unsupported",
          feature: "timestampGranularities",
          details: `Shared timestamp granularities are not supported by ${model.specificationVersion} transcription models.`
        }]
      };
    };
    return target[prop];
  } });
}
function asProviderV3(provider) {
  if ("specificationVersion" in provider && provider.specificationVersion === "v3") return provider;
  const v2Provider = provider;
  return {
    specificationVersion: "v3",
    languageModel: (modelId) => asLanguageModelV3(v2Provider.languageModel(modelId)),
    embeddingModel: (modelId) => asEmbeddingModelV3(v2Provider.textEmbeddingModel(modelId)),
    imageModel: (modelId) => asImageModelV3(v2Provider.imageModel(modelId)),
    transcriptionModel: v2Provider.transcriptionModel ? (modelId) => asTranscriptionModelV3(v2Provider.transcriptionModel(modelId)) : void 0,
    speechModel: v2Provider.speechModel ? (modelId) => asSpeechModelV3(v2Provider.speechModel(modelId)) : void 0,
    rerankingModel: void 0
  };
}
function asProviderV4(provider) {
  if ("specificationVersion" in provider && provider.specificationVersion === "v4") return provider;
  const v3Provider = !("specificationVersion" in provider) || provider.specificationVersion !== "v3" ? asProviderV3(provider) : provider;
  return {
    specificationVersion: "v4",
    languageModel: (modelId) => asLanguageModelV4(v3Provider.languageModel(modelId)),
    embeddingModel: (modelId) => asEmbeddingModelV4(v3Provider.embeddingModel(modelId)),
    imageModel: (modelId) => asImageModelV4(v3Provider.imageModel(modelId)),
    transcriptionModel: v3Provider.transcriptionModel ? (modelId) => asTranscriptionModelV4(v3Provider.transcriptionModel(modelId)) : void 0,
    speechModel: v3Provider.speechModel ? (modelId) => asSpeechModelV4(v3Provider.speechModel(modelId)) : void 0,
    rerankingModel: v3Provider.rerankingModel ? (modelId) => asRerankingModelV4(v3Provider.rerankingModel(modelId)) : void 0
  };
}
function resolveLanguageModel(model) {
  if (typeof model === "string") return getGlobalProvider().languageModel(model);
  if (![
    "v4",
    "v3",
    "v2"
  ].includes(model.specificationVersion)) {
    const unsupportedModel = model;
    throw new UnsupportedModelVersionError({
      version: unsupportedModel.specificationVersion,
      provider: unsupportedModel.provider,
      modelId: unsupportedModel.modelId
    });
  }
  return asLanguageModelV4(model);
}
function getGlobalProvider() {
  return asProviderV4(globalThis.AI_SDK_DEFAULT_PROVIDER ?? gateway);
}
function cloneModelMessages(messages) {
  return cloneValue(messages, /* @__PURE__ */ new Map());
}
function cloneValue(value, seen) {
  if (value == null || typeof value !== "object") return value;
  if (seen.has(value)) return seen.get(value);
  if (value instanceof URL) {
    const copy2 = new URL(value.href);
    seen.set(value, copy2);
    return copy2;
  }
  if (Array.isArray(value)) {
    const copy2 = new Array(value.length);
    seen.set(value, copy2);
    value.forEach((item, index) => {
      copy2[index] = cloneValue(item, seen);
    });
    return copy2;
  }
  if (isUint8Array(value)) {
    const copy2 = new Uint8Array(value);
    seen.set(value, copy2);
    return copy2;
  }
  if (isArrayBuffer(value)) {
    const copy2 = new Uint8Array(value).slice().buffer;
    seen.set(value, copy2);
    return copy2;
  }
  if (value instanceof Date || Object.prototype.toString.call(value) === "[object Date]") try {
    const copy2 = new Date(Date.prototype.getTime.call(value));
    seen.set(value, copy2);
    return copy2;
  } catch {
  }
  const copy = {};
  seen.set(value, copy);
  for (const [key, val] of Object.entries(value)) Object.defineProperty(copy, key, {
    value: cloneValue(val, seen),
    writable: true,
    enumerable: true,
    configurable: true
  });
  return copy;
}
var VERSION3 = "7.0.173";
var download = async ({ url: url2, maxBytes, abortSignal, fetch: fetch2 }) => {
  const urlText = url2.toString();
  try {
    const headers = withUserAgentSuffix({}, `ai-sdk/${VERSION3}`, getRuntimeEnvironmentUserAgent());
    const response = await fetchUntrustedUrl({
      url: urlText,
      headers,
      abortSignal,
      fetch: fetch2
    });
    if (!response.ok) {
      await cancelResponseBody(response);
      throw new DownloadError({
        url: urlText,
        statusCode: response.status,
        statusText: response.statusText
      });
    }
    return {
      data: await readResponseWithSizeLimit({
        response,
        url: urlText,
        maxBytes: maxBytes ?? DEFAULT_MAX_DOWNLOAD_SIZE
      }),
      mediaType: response.headers.get("content-type") ?? void 0
    };
  } catch (error) {
    if (DownloadError.isInstance(error)) throw error;
    throw new DownloadError({
      url: urlText,
      cause: error
    });
  }
};
var createDefaultDownloadFunction = (download$3 = download, abortSignal) => (requestedDownloads) => Promise.all(requestedDownloads.map(async (requestedDownload) => requestedDownload.isUrlSupportedByModel ? null : await download$3({
  ...requestedDownload,
  abortSignal: abortSignal ?? requestedDownload.abortSignal
})));
function mergeObjects(base, overrides) {
  if (base === void 0 && overrides === void 0) return;
  if (base === void 0) return overrides;
  if (overrides === void 0) return base;
  const result = { ...base };
  for (const key in overrides) {
    if (key === "__proto__" || key === "constructor" || key === "prototype") continue;
    if (Object.prototype.hasOwnProperty.call(overrides, key)) {
      const overridesValue = overrides[key];
      if (overridesValue === void 0) continue;
      const baseValue = key in base ? base[key] : void 0;
      const isSourceObject = overridesValue !== null && typeof overridesValue === "object" && !Array.isArray(overridesValue) && !(overridesValue instanceof Date) && !(overridesValue instanceof RegExp);
      const isTargetObject = baseValue !== null && baseValue !== void 0 && typeof baseValue === "object" && !Array.isArray(baseValue) && !(baseValue instanceof Date) && !(baseValue instanceof RegExp);
      if (isSourceObject && isTargetObject) result[key] = mergeObjects(baseValue, overridesValue);
      else result[key] = overridesValue;
    }
  }
  return result;
}
function convertDataContentToUint8Array(content) {
  if (isUint8Array(content)) {
    if (content instanceof Uint8Array) return content;
    const { buffer, byteOffset, byteLength } = content;
    return new Uint8Array(buffer, byteOffset, byteLength);
  }
  if (typeof content === "string") try {
    return convertBase64ToUint8Array(content);
  } catch (error) {
    throw new InvalidDataContentError({
      message: "Invalid data content. Content string is not a base64-encoded media.",
      content,
      cause: error
    });
  }
  if (isArrayBuffer(content)) return new Uint8Array(content);
  throw new InvalidDataContentError({ content });
}
function splitDataUrl(dataUrl) {
  try {
    const [header, base64Content] = dataUrl.split(",");
    return {
      mediaType: header.split(";")[0].split(":")[1],
      base64Content
    };
  } catch {
    return {
      mediaType: void 0,
      base64Content: void 0
    };
  }
}
function isTaggedFileData(value) {
  if (typeof value !== "object" || value === null) return false;
  const type = value.type;
  return type === "data" || type === "url" || type === "reference" || type === "text";
}
function convertUrlToFilePartData(url2, originalUrl) {
  if (url2.protocol === "data:") {
    const { mediaType, base64Content } = splitDataUrl(url2.toString());
    if (mediaType == null || base64Content == null) throw new InvalidDataContentError({
      content: url2,
      message: `Invalid data URL format in content ${url2.toString()}`
    });
    return {
      data: {
        type: "data",
        data: base64Content
      },
      mediaType
    };
  }
  return {
    data: {
      type: "url",
      url: url2,
      ...originalUrl != null ? { originalUrl } : {}
    },
    mediaType: void 0
  };
}
function convertUrlStringToFilePartData(content) {
  const result = convertUrlToFilePartData(new URL(content));
  if (result.data.type === "url" && result.data.url.toString() !== content) result.data.originalUrl = content;
  return result;
}
function convertInlineDataToFilePartData(content) {
  if (isUint8Array(content) || isArrayBuffer(content)) return {
    data: {
      type: "data",
      data: convertDataContentToUint8Array(content)
    },
    mediaType: void 0
  };
  if (isBuffer(content)) return {
    data: {
      type: "data",
      data: new Uint8Array(content)
    },
    mediaType: void 0
  };
  return {
    data: {
      type: "data",
      data: content
    },
    mediaType: void 0
  };
}
function convertToLanguageModelV4FilePart(content) {
  if (isTaggedFileData(content)) switch (content.type) {
    case "data":
      if (typeof content.data === "string" && content.data.startsWith("data:")) throw new InvalidDataContentError({
        content: content.data,
        message: 'Data URLs are not valid inline data. Pass them as { type: "url", url } instead.'
      });
      return convertInlineDataToFilePartData(content.data);
    case "url":
      return convertUrlToFilePartData(content.url, content.originalUrl);
    case "reference":
      return {
        data: {
          type: "reference",
          reference: content.reference
        },
        mediaType: void 0
      };
    case "text":
      return {
        data: {
          type: "text",
          text: content.text
        },
        mediaType: void 0
      };
  }
  if (content instanceof URL) return convertUrlToFilePartData(content);
  if (typeof content === "string") try {
    return convertUrlStringToFilePartData(content);
  } catch {
    return convertInlineDataToFilePartData(content);
  }
  if (isUint8Array(content) || isArrayBuffer(content)) return convertInlineDataToFilePartData(content);
  if (isProviderReference(content)) return {
    data: {
      type: "reference",
      reference: content
    },
    mediaType: void 0
  };
  return convertInlineDataToFilePartData(content);
}
async function convertToLanguageModelPrompt({ prompt, supportedUrls, download: download2, abortSignal, provider }) {
  const downloadedAssets = await downloadAssets(prompt.messages, download2 ?? createDefaultDownloadFunction(void 0, abortSignal), supportedUrls, abortSignal);
  const messages = [...prompt.instructions != null ? typeof prompt.instructions === "string" ? [{
    role: "system",
    content: prompt.instructions
  }] : asArray(prompt.instructions).map((message) => ({
    role: "system",
    content: message.content,
    providerOptions: message.providerOptions
  })) : [], ...prompt.messages.map((message) => convertToLanguageModelMessage({
    message,
    downloadedAssets,
    provider
  }))];
  const combinedMessages = [];
  for (const message of messages) {
    if (message.role !== "tool") {
      combinedMessages.push(message);
      continue;
    }
    const lastCombinedMessage = combinedMessages.at(-1);
    if (lastCombinedMessage?.role === "tool") {
      const lastContentPart = lastCombinedMessage.content.at(-1);
      if (lastContentPart != null && lastCombinedMessage.providerOptions != null) lastContentPart.providerOptions = mergeObjects(lastCombinedMessage.providerOptions, lastContentPart.providerOptions);
      lastCombinedMessage.content.push(...message.content);
      lastCombinedMessage.providerOptions = lastContentPart == null ? mergeObjects(lastCombinedMessage.providerOptions, message.providerOptions) : message.providerOptions;
    } else combinedMessages.push(message);
  }
  const toolCallIds = /* @__PURE__ */ new Set();
  for (const message of combinedMessages) switch (message.role) {
    case "assistant":
      for (const content of message.content) if (content.type === "tool-call" && !content.providerExecuted) toolCallIds.add(content.toolCallId);
      break;
    case "tool":
      for (const content of message.content) if (content.type === "tool-result") toolCallIds.delete(content.toolCallId);
      break;
    case "user":
    case "system":
      if (toolCallIds.size > 0) throw new MissingToolResultsError({ toolCallIds: Array.from(toolCallIds) });
  }
  if (toolCallIds.size > 0) throw new MissingToolResultsError({ toolCallIds: Array.from(toolCallIds) });
  return combinedMessages.filter((message) => message.role !== "tool" || message.content.length > 0);
}
function convertToLanguageModelMessage({ message, downloadedAssets, provider }) {
  const warnings = [];
  const role = message.role;
  switch (role) {
    case "system":
      return {
        role: "system",
        content: message.content,
        providerOptions: message.providerOptions
      };
    case "user": {
      if (typeof message.content === "string") return {
        role: "user",
        content: [{
          type: "text",
          text: message.content
        }],
        providerOptions: message.providerOptions
      };
      const converted = {
        role: "user",
        content: message.content.map((part) => {
          if (part.type === "image") warnings.push({
            type: "deprecated",
            setting: '"image" content part',
            message: `The "image" content part type is deprecated. Use a "file" part with mediaType: 'image' (or a more specific image/* subtype) instead.`
          });
          return convertImagePartToFilePart(part);
        }).map((part) => convertPartToLanguageModelPart(part, downloadedAssets)).filter((part) => part.type !== "text" || part.text !== ""),
        providerOptions: message.providerOptions
      };
      if (warnings.length > 0) logWarnings({ warnings });
      return converted;
    }
    case "assistant": {
      if (typeof message.content === "string") return {
        role: "assistant",
        content: [{
          type: "text",
          text: message.content
        }],
        providerOptions: message.providerOptions
      };
      const converted = {
        role: "assistant",
        content: message.content.filter((part) => part.type !== "text" || part.text !== "" || part.providerOptions != null).filter((part) => part.type !== "tool-approval-request").map((part) => {
          const providerOptions = part.providerOptions;
          switch (part.type) {
            case "custom":
              return {
                type: "custom",
                kind: part.kind,
                providerOptions
              };
            case "file": {
              const { data, mediaType } = convertToLanguageModelV4FilePart(part.data);
              return {
                type: "file",
                data,
                filename: part.filename,
                mediaType: mediaType ?? part.mediaType,
                providerOptions
              };
            }
            case "reasoning":
              return {
                type: "reasoning",
                text: part.text,
                providerOptions
              };
            case "reasoning-file": {
              const { data, mediaType } = convertToLanguageModelV4FilePart(part.data);
              if (data.type !== "data" && data.type !== "url") throw new Error(`Unsupported reasoning-file data type: ${data.type}`);
              return {
                type: "reasoning-file",
                data,
                mediaType: mediaType ?? part.mediaType,
                providerOptions
              };
            }
            case "text":
              return {
                type: "text",
                text: part.text,
                providerOptions
              };
            case "tool-call":
              return {
                type: "tool-call",
                toolCallId: part.toolCallId,
                toolName: part.toolName,
                input: part.input,
                providerExecuted: part.providerExecuted,
                providerOptions
              };
            case "tool-result":
              return {
                type: "tool-result",
                toolCallId: part.toolCallId,
                toolName: part.toolName,
                output: mapToolResultOutput({
                  output: part.output,
                  provider,
                  warnings,
                  downloadedAssets
                }),
                providerOptions
              };
          }
        }),
        providerOptions: message.providerOptions
      };
      if (warnings.length > 0) logWarnings({ warnings });
      return converted;
    }
    case "tool": {
      const converted = {
        role: "tool",
        content: message.content.filter((part) => part.type !== "tool-approval-response" || part.providerExecuted).map((part) => {
          switch (part.type) {
            case "tool-result":
              return {
                type: "tool-result",
                toolCallId: part.toolCallId,
                toolName: part.toolName,
                output: mapToolResultOutput({
                  output: part.output,
                  provider,
                  warnings,
                  downloadedAssets
                }),
                providerOptions: part.providerOptions
              };
            case "tool-approval-response":
              return {
                type: "tool-approval-response",
                approvalId: part.approvalId,
                approved: part.approved,
                reason: part.reason
              };
          }
        }),
        providerOptions: message.providerOptions
      };
      if (warnings.length > 0) logWarnings({ warnings });
      return converted;
    }
    default:
      throw new InvalidMessageRoleError({ role });
  }
}
function convertImagePartToFilePart(part) {
  if (part.type !== "image") return part;
  return {
    type: "file",
    data: part.image,
    mediaType: part.mediaType ?? "image",
    providerOptions: part.providerOptions
  };
}
async function downloadAssets(messages, download2, supportedUrls, abortSignal) {
  const downloadableFiles = [];
  for (const message of messages) {
    if (message.role === "user" && Array.isArray(message.content)) for (const part of message.content) {
      const filePart = convertImagePartToFilePart(part);
      if (filePart.type === "file") downloadableFiles.push(filePart);
    }
    if (message.role === "tool") for (const part of message.content) {
      if (part.type !== "tool-result") continue;
      if (part.output.type !== "content") continue;
      for (const contentPart of part.output.value) {
        const filePart = getDownloadableFilePart(contentPart);
        if (filePart != null) downloadableFiles.push(filePart);
      }
    }
    if (message.role === "assistant" && Array.isArray(message.content)) for (const part of message.content) {
      if (part.type !== "tool-result") continue;
      if (part.output.type !== "content") continue;
      for (const contentPart of part.output.value) {
        const filePart = getDownloadableFilePart(contentPart);
        if (filePart != null) downloadableFiles.push(filePart);
      }
    }
  }
  const plannedDownloads = downloadableFiles.map((part) => {
    const mediaType = part.mediaType;
    const { data } = convertToLanguageModelV4FilePart(part.data);
    return {
      mediaType,
      data
    };
  }).filter((part) => part.data.type === "url").map((part) => ({
    url: part.data.url,
    abortSignal,
    isUrlSupportedByModel: part.mediaType != null && isUrlSupported({
      url: part.data.url.toString(),
      mediaType: part.mediaType,
      supportedUrls
    })
  }));
  const downloadedFiles = await download2(plannedDownloads);
  return Object.fromEntries(downloadedFiles.map((file, index) => file == null ? null : [plannedDownloads[index].url.toString(), {
    data: file.data,
    mediaType: file.mediaType
  }]).filter((file) => file != null));
}
function getDownloadableFilePart(contentPart) {
  switch (contentPart.type) {
    case "file":
      return contentPart;
    case "file-url":
      return {
        type: "file",
        data: {
          type: "url",
          url: new URL(contentPart.url)
        },
        mediaType: contentPart.mediaType ?? getMediaTypeFromUrl(contentPart.url),
        providerOptions: contentPart.providerOptions
      };
    case "image-url":
      return {
        type: "file",
        data: {
          type: "url",
          url: new URL(contentPart.url)
        },
        mediaType: "image",
        providerOptions: contentPart.providerOptions
      };
    default:
      return;
  }
}
function resolveDownloadedFile({ url: url2, originalUrl, downloadedAssets, mediaType }) {
  const convertedPart = convertPartToLanguageModelPart({
    type: "file",
    data: {
      type: "url",
      url: url2,
      ...url2.toString() !== originalUrl ? { originalUrl } : {}
    },
    mediaType
  }, downloadedAssets);
  return {
    data: convertedPart.data,
    mediaType: convertedPart.mediaType
  };
}
function convertPartToLanguageModelPart(part, downloadedAssets) {
  if (part.type === "text") return {
    type: "text",
    text: part.text,
    providerOptions: part.providerOptions
  };
  const { data: normalizedData, mediaType: dataUrlMediaType } = convertToLanguageModelV4FilePart(part.data);
  let mediaType = dataUrlMediaType ?? part.mediaType;
  let data = normalizedData;
  if (data.type === "url") {
    const downloadedFile = downloadedAssets[data.url.toString()];
    if (downloadedFile) {
      data = {
        type: "data",
        data: downloadedFile.data
      };
      if (downloadedFile.mediaType != null && (mediaType == null || !isFullMediaType(mediaType))) mediaType = downloadedFile.mediaType;
    }
  }
  if (data.type === "data" && (data.data instanceof Uint8Array || typeof data.data === "string")) {
    const imageMediaType = detectMediaType({
      data: data.data,
      topLevelType: "image"
    });
    if (imageMediaType != null) mediaType = imageMediaType;
  }
  if (mediaType == null) throw new Error(`Media type is missing for file part`);
  return {
    type: "file",
    mediaType,
    filename: part.filename,
    data,
    providerOptions: part.providerOptions
  };
}
function mapToolResultOutput({ output, provider, warnings = [], downloadedAssets }) {
  if (output.type !== "content") return output;
  return {
    type: "content",
    value: output.value.map((item) => {
      switch (item.type) {
        case "file": {
          const convertedPart = convertPartToLanguageModelPart(item, downloadedAssets);
          if (convertedPart.type !== "file") throw new Error("Expected tool result file content to convert to file.");
          return convertedPart;
        }
        case "file-data":
          warnings.push({
            type: "deprecated",
            setting: '"tool-result" content of type "file-data"',
            message: `The "file-data" type for tool result content is deprecated. Use the "file" type with mediaType and { type: 'data', data } instead.`
          });
          return {
            type: "file",
            data: {
              type: "data",
              data: item.data
            },
            filename: item.filename,
            mediaType: item.mediaType,
            providerOptions: item.providerOptions
          };
        case "file-url": {
          const mediaType = item.mediaType ?? getMediaTypeFromUrl(item.url);
          const url2 = new URL(item.url);
          let message = `The "file-url" type for tool result content is deprecated. Use the "file" type with mediaType and { type: 'url', url } instead.`;
          if (!item.mediaType) {
            const inferenceSuffix = mediaType === "application/octet-stream" ? `Unable to infer media type from URL. Defaulting to 'application/octet-stream'.` : `Inferred media type '${mediaType}' from URL.`;
            message = `The "file-url" tool result content part with URL "${item.url}" is missing a "mediaType". ${inferenceSuffix} ${message}`;
          }
          warnings.push({
            type: "deprecated",
            setting: '"tool-result" content of type "file-url"',
            message
          });
          return {
            type: "file",
            ...resolveDownloadedFile({
              url: url2,
              originalUrl: item.url,
              downloadedAssets,
              mediaType
            }),
            providerOptions: item.providerOptions
          };
        }
        case "file-id":
          warnings.push({
            type: "deprecated",
            setting: '"tool-result" content of type "file-id"',
            message: `The "file-id" type for tool result content is deprecated. Use the "file" type with mediaType and { type: 'reference', reference } instead.`
          });
          return {
            type: "file",
            data: {
              type: "reference",
              reference: convertFileIdToProviderReference({
                fileId: item.fileId,
                provider
              })
            },
            mediaType: "application",
            providerOptions: item.providerOptions
          };
        case "file-reference":
          warnings.push({
            type: "deprecated",
            setting: '"tool-result" content of type "file-reference"',
            message: `The "file-reference" type for tool result content is deprecated. Use the "file" type with mediaType and { type: 'reference', reference } instead.`
          });
          return {
            type: "file",
            data: {
              type: "reference",
              reference: item.providerReference
            },
            mediaType: "application",
            providerOptions: item.providerOptions
          };
        case "image-data":
          warnings.push({
            type: "deprecated",
            setting: '"tool-result" content of type "image-data"',
            message: `The "image-data" type for tool result content is deprecated. Use the "file" type with mediaType and { type: 'data', data } instead.`
          });
          return {
            type: "file",
            data: {
              type: "data",
              data: item.data
            },
            mediaType: item.mediaType,
            providerOptions: item.providerOptions
          };
        case "image-url": {
          const url2 = new URL(item.url);
          warnings.push({
            type: "deprecated",
            setting: '"tool-result" content of type "image-url"',
            message: `The "image-url" type for tool result content is deprecated. Use the "file" type with mediaType 'image' (or a specific image/* subtype) and { type: 'url', url } instead.`
          });
          return {
            type: "file",
            ...resolveDownloadedFile({
              url: url2,
              originalUrl: item.url,
              downloadedAssets,
              mediaType: "image"
            }),
            providerOptions: item.providerOptions
          };
        }
        case "image-file-id":
          warnings.push({
            type: "deprecated",
            setting: '"tool-result" content of type "image-file-id"',
            message: `The "image-file-id" type for tool result content is deprecated. Use the "file" type with mediaType and { type: 'reference', reference } instead.`
          });
          return {
            type: "file",
            data: {
              type: "reference",
              reference: convertFileIdToProviderReference({
                fileId: item.fileId,
                provider
              })
            },
            mediaType: "image",
            providerOptions: item.providerOptions
          };
        case "image-file-reference":
          warnings.push({
            type: "deprecated",
            setting: '"tool-result" content of type "image-file-reference"',
            message: `The "image-file-reference" type for tool result content is deprecated. Use the "file" type with mediaType and { type: 'reference', reference } instead.`
          });
          return {
            type: "file",
            data: {
              type: "reference",
              reference: item.providerReference
            },
            mediaType: "image",
            providerOptions: item.providerOptions
          };
        default:
          return item;
      }
    })
  };
}
function convertFileIdToProviderReference({ fileId, provider }) {
  if (typeof fileId === "object") return fileId;
  if (provider == null) throw new Error("Cannot convert string fileId to provider reference without a provider ID. Use a Record<string, string> fileId or switch to the file-reference type.");
  return { [provider]: fileId };
}
var URL_EXTENSION_TO_MEDIA_TYPE = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  gif: "image/gif",
  webp: "image/webp",
  svg: "image/svg+xml",
  avif: "image/avif",
  heic: "image/heic",
  bmp: "image/bmp",
  tiff: "image/tiff",
  tif: "image/tiff",
  pdf: "application/pdf",
  mp4: "video/mp4",
  webm: "video/webm",
  mp3: "audio/mpeg",
  wav: "audio/wav",
  ogg: "audio/ogg"
};
function getMediaTypeFromUrl(url2, fallbackMediaType = "application/octet-stream") {
  try {
    const fileExtension = new URL(url2).pathname.split(".").pop()?.toLowerCase();
    if (fileExtension && Object.hasOwn(URL_EXTENSION_TO_MEDIA_TYPE, fileExtension)) return URL_EXTENSION_TO_MEDIA_TYPE[fileExtension];
  } catch {
  }
  return fallbackMediaType;
}
async function createToolModelOutput({ toolCallId, input, output, tool: tool2, errorMode }) {
  if (errorMode === "text") return {
    type: "error-text",
    value: getErrorMessage(output)
  };
  else if (errorMode === "json") return {
    type: "error-json",
    value: toJSONValue(output)
  };
  if (tool2?.toModelOutput) return await tool2.toModelOutput({
    toolCallId,
    input,
    output
  });
  return typeof output === "string" ? {
    type: "text",
    value: output
  } : {
    type: "json",
    value: toJSONValue(output)
  };
}
function toJSONValue(value) {
  if (value === void 0) return null;
  const serialized = JSON.stringify(value);
  return serialized === void 0 ? null : JSON.parse(serialized);
}
function prepareLanguageModelCallOptions({ maxOutputTokens, temperature, topP, topK, presencePenalty, frequencyPenalty, seed, stopSequences, reasoning }) {
  if (maxOutputTokens != null) {
    if (!Number.isInteger(maxOutputTokens)) throw new InvalidArgumentError2({
      parameter: "maxOutputTokens",
      value: maxOutputTokens,
      message: "maxOutputTokens must be an integer"
    });
    if (maxOutputTokens < 1) throw new InvalidArgumentError2({
      parameter: "maxOutputTokens",
      value: maxOutputTokens,
      message: "maxOutputTokens must be >= 1"
    });
  }
  if (seed != null) {
    if (!Number.isInteger(seed)) throw new InvalidArgumentError2({
      parameter: "seed",
      value: seed,
      message: "seed must be an integer"
    });
  }
  return {
    maxOutputTokens,
    temperature,
    topP,
    topK,
    presencePenalty,
    frequencyPenalty,
    stopSequences,
    seed,
    reasoning
  };
}
function prepareToolChoice({ toolChoice }) {
  return toolChoice == null ? { type: "auto" } : typeof toolChoice === "string" ? { type: toolChoice } : {
    type: "tool",
    toolName: toolChoice.toolName
  };
}
function isNonEmptyObject(object3) {
  return object3 != null && Object.keys(object3).length > 0;
}
async function prepareTools({ tools, toolOrder, toolsContext = {}, experimental_sandbox: sandbox }) {
  if (!isNonEmptyObject(tools)) return;
  const languageModelTools = [];
  for (const [name5, tool2] of orderToolEntries({
    tools,
    toolOrder
  })) {
    const toolType = tool2.type;
    switch (toolType) {
      case void 0:
      case "dynamic":
      case "function": {
        const description = resolveToolDescription({
          tool: tool2,
          toolName: name5,
          toolsContext,
          experimental_sandbox: sandbox
        });
        const providerOptions = tool2.providerOptions;
        const inputExamples = tool2.inputExamples;
        const strict = tool2.strict;
        languageModelTools.push({
          type: "function",
          name: name5,
          inputSchema: await asSchema(tool2.inputSchema).jsonSchema,
          ...description != null ? { description } : {},
          ...inputExamples != null ? { inputExamples } : {},
          ...providerOptions != null ? { providerOptions } : {},
          ...strict != null ? { strict } : {}
        });
        break;
      }
      case "provider":
        languageModelTools.push({
          type: "provider",
          name: name5,
          id: tool2.id,
          args: tool2.args
        });
        break;
      default:
        throw new Error(`Unsupported tool type: ${toolType}`);
    }
  }
  return languageModelTools;
}
function orderToolEntries({ tools, toolOrder }) {
  if (toolOrder == null) return Object.entries(tools);
  const toolEntries = Object.entries(tools);
  const orderedTools = toolEntries.filter(([name5]) => toolOrder.includes(name5)).sort(([nameA], [nameB]) => toolOrder.indexOf(nameA) - toolOrder.indexOf(nameB));
  const unorderedTools = toolEntries.filter(([name5]) => !toolOrder.includes(name5)).sort(([nameA], [nameB]) => nameA < nameB ? -1 : nameA > nameB ? 1 : 0);
  return [...orderedTools, ...unorderedTools];
}
function resolveToolDescription({ tool: tool2, toolName, toolsContext, experimental_sandbox: sandbox }) {
  return tool2.description === void 0 ? void 0 : typeof tool2.description === "string" ? tool2.description : tool2.description({
    context: toolsContext[toolName],
    experimental_sandbox: sandbox
  });
}
function getTotalTimeoutMs(timeout) {
  if (timeout == null) return;
  if (typeof timeout === "number") return timeout;
  return timeout.totalMs;
}
function getStepTimeoutMs(timeout) {
  if (timeout == null || typeof timeout === "number") return;
  return timeout.stepMs;
}
function getFirstChunkTimeoutMs(timeout) {
  if (timeout == null || typeof timeout === "number") return;
  return timeout.firstChunkMs;
}
function getChunkTimeoutMs(timeout) {
  if (timeout == null || typeof timeout === "number") return;
  return timeout.chunkMs;
}
function getToolTimeoutMs(timeout, toolName) {
  if (timeout == null || typeof timeout === "number") return;
  return timeout.tools?.[`${toolName}Ms`] ?? timeout.toolMs;
}
async function standardizePrompt({ allowSystemInMessages = false, system, instructions = system, prompt, messages }) {
  messages = prompt == null ? messages : typeof prompt === "string" ? [{
    role: "user",
    content: prompt
  }] : prompt;
  if (messages.length === 0) throw new InvalidPromptError({
    prompt,
    message: "messages must not be empty"
  });
  if (!allowSystemInMessages && messages.some((message) => message.role === "system")) throw new InvalidPromptError({
    prompt,
    message: "System messages are not allowed in the prompt or messages fields. Use the instructions option instead."
  });
  return {
    messages,
    instructions
  };
}
function wrapGatewayError(error) {
  if (!GatewayAuthenticationError.isInstance(error)) return error;
  const isProductionEnv = process?.env.NODE_ENV === "production";
  const moreInfoURL = "https://ai-sdk.dev/unauthenticated-ai-gateway";
  if (isProductionEnv) return new AISDKError({
    name: "GatewayError",
    message: `Unauthenticated. Configure AI_GATEWAY_API_KEY or use a provider module. Learn more: ${moreInfoURL}`
  });
  return Object.assign(/* @__PURE__ */ new Error(`\x1B[1m\x1B[31mUnauthenticated request to AI Gateway.\x1B[0m

To authenticate, set the \x1B[33mAI_GATEWAY_API_KEY\x1B[0m environment variable with your API key.

Alternatively, you can use a provider module instead of the AI Gateway.

Learn more: \x1B[34m${moreInfoURL}\x1B[0m

`), { name: "GatewayAuthenticationError" });
}
function asLanguageModelUsage(usage) {
  return {
    inputTokens: usage.inputTokens.total,
    inputTokenDetails: {
      noCacheTokens: usage.inputTokens.noCache,
      cacheReadTokens: usage.inputTokens.cacheRead,
      cacheWriteTokens: usage.inputTokens.cacheWrite
    },
    outputTokens: usage.outputTokens.total,
    outputTokenDetails: {
      textTokens: usage.outputTokens.text,
      reasoningTokens: usage.outputTokens.reasoning
    },
    totalTokens: addTokenCounts(usage.inputTokens.total, usage.outputTokens.total),
    raw: usage.raw
  };
}
function addLanguageModelUsage(usage1, usage2) {
  const raw = isNullLanguageModelUsage(usage1) ? usage2.raw : isNullLanguageModelUsage(usage2) ? usage1.raw : void 0;
  return {
    inputTokens: addTokenCounts(usage1.inputTokens, usage2.inputTokens),
    inputTokenDetails: {
      noCacheTokens: addTokenCounts(usage1.inputTokenDetails?.noCacheTokens, usage2.inputTokenDetails?.noCacheTokens),
      cacheReadTokens: addTokenCounts(usage1.inputTokenDetails?.cacheReadTokens, usage2.inputTokenDetails?.cacheReadTokens),
      cacheWriteTokens: addTokenCounts(usage1.inputTokenDetails?.cacheWriteTokens, usage2.inputTokenDetails?.cacheWriteTokens)
    },
    outputTokens: addTokenCounts(usage1.outputTokens, usage2.outputTokens),
    outputTokenDetails: {
      textTokens: addTokenCounts(usage1.outputTokenDetails?.textTokens, usage2.outputTokenDetails?.textTokens),
      reasoningTokens: addTokenCounts(usage1.outputTokenDetails?.reasoningTokens, usage2.outputTokenDetails?.reasoningTokens)
    },
    totalTokens: addTokenCounts(usage1.totalTokens, usage2.totalTokens),
    ...raw == null ? {} : { raw }
  };
}
function isNullLanguageModelUsage(usage) {
  return usage.inputTokens == null && usage.inputTokenDetails?.noCacheTokens == null && usage.inputTokenDetails?.cacheReadTokens == null && usage.inputTokenDetails?.cacheWriteTokens == null && usage.outputTokens == null && usage.outputTokenDetails?.textTokens == null && usage.outputTokenDetails?.reasoningTokens == null && usage.totalTokens == null && usage.raw == null;
}
function addTokenCounts(tokenCount1, tokenCount2) {
  return tokenCount1 == null && tokenCount2 == null ? void 0 : (tokenCount1 ?? 0) + (tokenCount2 ?? 0);
}
function getOwn(obj, key) {
  return obj != null && Object.hasOwn(obj, key) ? obj[key] : void 0;
}
function mergeAbortSignals(...signals) {
  const validSignals = filterNullable(...signals).map((signal) => typeof signal === "number" ? AbortSignal.timeout(signal) : signal);
  return validSignals.length === 0 ? void 0 : validSignals.length === 1 ? validSignals[0] : AbortSignal.any(validSignals);
}
function now() {
  return globalThis?.performance?.now() ?? Date.now();
}
async function notify(options) {
  await Promise.all(asArray(options.callbacks).map(async (callback) => {
    try {
      await callback?.(options.event);
    } catch {
    }
  }));
}
function getRetryDelayInMs({ error, exponentialBackoffDelay }) {
  const headers = APICallError.isInstance(error) ? error.responseHeaders : APICallError.isInstance(error.cause) ? error.cause.responseHeaders : void 0;
  if (!headers) return exponentialBackoffDelay;
  let ms;
  const retryAfterMs = headers["retry-after-ms"];
  if (retryAfterMs) {
    const timeoutMs = parseFloat(retryAfterMs);
    if (!Number.isNaN(timeoutMs)) ms = timeoutMs;
  }
  const retryAfter = headers["retry-after"];
  if (retryAfter && ms === void 0) {
    const timeoutSeconds = parseFloat(retryAfter);
    if (!Number.isNaN(timeoutSeconds)) ms = timeoutSeconds * 1e3;
    else ms = Date.parse(retryAfter) - Date.now();
  }
  if (ms != null && !Number.isNaN(ms) && 0 <= ms && (ms < 6e4 || ms < exponentialBackoffDelay)) return ms;
  return exponentialBackoffDelay;
}
var retryWithExponentialBackoffRespectingRetryHeaders = ({ maxRetries = 2, initialDelayInMs = 2e3, backoffFactor = 2, abortSignal, additionalRetryableError } = {}) => retryWithExponentialBackoff({
  maxRetries,
  initialDelayInMs,
  backoffFactor,
  abortSignal,
  shouldRetry: async (error) => error instanceof Error && (APICallError.isInstance(error) && error.isRetryable === true || GatewayError.isInstance(error) && error.isRetryable === true) || additionalRetryableError != null && await additionalRetryableError(error),
  getDelayInMs: ({ error, exponentialBackoffDelay }) => getRetryDelayInMs({
    error,
    exponentialBackoffDelay
  }),
  createRetryError: ({ message, reason, errors }) => new RetryError({
    message,
    reason,
    errors
  })
});
function prepareRetries({ maxRetries, abortSignal, additionalRetryableError, parameter = "maxRetries", defaultMaxRetries = 2 }) {
  if (maxRetries != null) {
    if (!Number.isInteger(maxRetries)) throw new InvalidArgumentError2({
      parameter,
      value: maxRetries,
      message: `${parameter} must be an integer`
    });
    if (maxRetries < 0) throw new InvalidArgumentError2({
      parameter,
      value: maxRetries,
      message: `${parameter} must be >= 0`
    });
  }
  const maxRetriesResult = maxRetries ?? defaultMaxRetries;
  return {
    maxRetries: maxRetriesResult,
    retry: retryWithExponentialBackoffRespectingRetryHeaders({
      maxRetries: maxRetriesResult,
      abortSignal,
      additionalRetryableError
    })
  };
}
function setAbortTimeout({ abortController, label, timeoutMs }) {
  if (abortController == null || timeoutMs == null) return;
  return setTimeout(() => abortController.abort(new DOMException(`${label} timeout of ${timeoutMs}ms exceeded`, "TimeoutError")), timeoutMs);
}
function calculateTokensPerSecond({ tokens, durationMs }) {
  const tokenRate = 1e3 * (tokens ?? 0) / (durationMs ?? 0);
  return Number.isFinite(tokenRate) ? tokenRate : 0;
}
function collectToolApprovals({ messages }) {
  const lastMessage = messages.at(-1);
  if (lastMessage?.role != "tool") return {
    approvedToolApprovals: [],
    deniedToolApprovals: []
  };
  const toolCallsByToolCallId = /* @__PURE__ */ Object.create(null);
  const toolCallOrder = /* @__PURE__ */ Object.create(null);
  let nextToolCallIndex = 0;
  for (const message of messages) if (message.role === "assistant" && typeof message.content !== "string") {
    const content = message.content;
    for (const part of content) if (part.type === "tool-call") {
      toolCallsByToolCallId[part.toolCallId] = part;
      toolCallOrder[part.toolCallId] = nextToolCallIndex++;
    }
  }
  const toolApprovalRequestsByApprovalId = /* @__PURE__ */ Object.create(null);
  for (const message of messages) if (message.role === "assistant" && typeof message.content !== "string") {
    const content = message.content;
    for (const part of content) if (part.type === "tool-approval-request") toolApprovalRequestsByApprovalId[part.approvalId] = part;
  }
  const toolResults = /* @__PURE__ */ Object.create(null);
  for (const part of lastMessage.content) if (part.type === "tool-result") toolResults[part.toolCallId] = part;
  const approvedToolApprovals = [];
  const deniedToolApprovals = [];
  const collectedToolCallIds = /* @__PURE__ */ new Set();
  const approvalResponses = lastMessage.content.filter((part) => part.type === "tool-approval-response");
  for (const approvalResponse of approvalResponses) {
    const approvalRequest = toolApprovalRequestsByApprovalId[approvalResponse.approvalId];
    if (approvalRequest == null) throw new InvalidToolApprovalError({ approvalId: approvalResponse.approvalId });
    const existingToolResult = toolResults[approvalRequest.toolCallId];
    if (existingToolResult != null && (approvalResponse.approved || existingToolResult.output.type !== "execution-denied")) continue;
    const toolCall = toolCallsByToolCallId[approvalRequest.toolCallId];
    if (toolCall == null) throw new ToolCallNotFoundForApprovalError({
      toolCallId: approvalRequest.toolCallId,
      approvalId: approvalRequest.approvalId
    });
    if (collectedToolCallIds.has(toolCall.toolCallId)) continue;
    collectedToolCallIds.add(toolCall.toolCallId);
    const approval = {
      approvalRequest,
      approvalResponse,
      toolCall,
      ...existingToolResult != null ? { existingToolResult } : {}
    };
    if (approvalResponse.approved) approvedToolApprovals.push(approval);
    else deniedToolApprovals.push(approval);
  }
  approvedToolApprovals.sort((a, b) => toolCallOrder[a.toolCall.toolCallId] - toolCallOrder[b.toolCall.toolCallId]);
  return {
    approvedToolApprovals,
    deniedToolApprovals
  };
}
var DefaultGeneratedFile = class {
  constructor({ data, mediaType, providerMetadata }) {
    this.base64Data = typeof data === "string" ? data : void 0;
    this.uint8ArrayData = typeof data === "string" ? void 0 : convertDataContentToUint8Array(data);
    this.mediaType = mediaType;
    this.providerMetadata = providerMetadata;
  }
  get base64() {
    if (this.base64Data == null) this.base64Data = convertUint8ArrayToBase64(this.uint8ArrayData);
    return this.base64Data;
  }
  get uint8Array() {
    if (this.uint8ArrayData == null) this.uint8ArrayData = convertBase64ToUint8Array(this.base64Data);
    return this.uint8ArrayData;
  }
};
var DefaultGeneratedFileWithType = class extends DefaultGeneratedFile {
  constructor(..._args) {
    super(..._args);
    this.type = "file";
  }
};
async function resolveGeneratedFileData({ data, download: download$2, abortSignal, cache }) {
  if (data.type === "data") return data.data;
  const cachedData = cache?.get(data);
  if (cachedData != null) return cachedData;
  const downloadedData = download$2 == null ? (await download({
    url: data.url,
    abortSignal
  })).data : await downloadGeneratedFile({
    url: data.url,
    download: download$2,
    abortSignal
  });
  cache?.set(data, downloadedData);
  return downloadedData;
}
async function downloadGeneratedFile({ url: url2, download: download2, abortSignal }) {
  const [result] = await download2([{
    url: url2,
    isUrlSupportedByModel: false,
    abortSignal
  }]);
  if (result == null) throw new DownloadError({
    url: url2.toString(),
    message: `Generated file URL ${url2} must be downloaded, but the download function returned null`
  });
  return result.data;
}
async function convertLanguageModelContent({ content, toolCalls, toolOutputs, toolApprovalRequests, toolApprovalResponses, tools, download: download2, abortSignal, generatedFileDataCache }) {
  const contentParts = [];
  const toolOutputsWithApprovalResponses = [];
  const toolOutputsWithoutApprovalResponses = [];
  const toolCallIdsWithApprovalResponses = new Set(toolApprovalResponses.map((toolApprovalResponse) => toolApprovalResponse.toolCall.toolCallId));
  for (const part of content) switch (part.type) {
    case "text":
    case "reasoning":
    case "custom":
    case "source":
      contentParts.push(part);
      break;
    case "file":
    case "reasoning-file":
      contentParts.push({
        type: part.type,
        file: new DefaultGeneratedFile({
          data: await resolveGeneratedFileData({
            data: part.data,
            download: download2,
            abortSignal,
            cache: generatedFileDataCache
          }),
          mediaType: part.mediaType
        }),
        ...part.providerMetadata != null ? { providerMetadata: part.providerMetadata } : {}
      });
      break;
    case "tool-call": {
      const toolCall = toolCalls.find((toolCall2) => toolCall2.toolCallId === part.toolCallId);
      if (toolCall == null) throw new Error(`Tool call ${part.toolCallId} not found.`);
      contentParts.push(toolCall);
      break;
    }
    case "tool-result": {
      const toolCall = toolCalls.find((toolCall2) => toolCall2.toolCallId === part.toolCallId);
      if (toolCall == null) {
        const tool2 = getOwn(tools, part.toolName);
        if (!(tool2?.type === "provider" && tool2.supportsDeferredResults)) throw new Error(`Tool call ${part.toolCallId} not found.`);
        if (part.isError) contentParts.push({
          type: "tool-error",
          toolCallId: part.toolCallId,
          toolName: part.toolName,
          input: void 0,
          error: part.result,
          providerExecuted: true,
          dynamic: part.dynamic,
          ...part.providerMetadata != null ? { providerMetadata: part.providerMetadata } : {},
          ...tool2?.metadata != null ? { toolMetadata: tool2.metadata } : {}
        });
        else contentParts.push({
          type: "tool-result",
          toolCallId: part.toolCallId,
          toolName: part.toolName,
          input: void 0,
          output: part.result,
          providerExecuted: true,
          dynamic: part.dynamic,
          ...part.providerMetadata != null ? { providerMetadata: part.providerMetadata } : {},
          ...tool2?.metadata != null ? { toolMetadata: tool2.metadata } : {}
        });
        break;
      }
      if (part.isError) contentParts.push({
        type: "tool-error",
        toolCallId: part.toolCallId,
        toolName: part.toolName,
        input: toolCall.input,
        error: part.result,
        providerExecuted: true,
        dynamic: toolCall.dynamic,
        ...part.providerMetadata != null ? { providerMetadata: part.providerMetadata } : {},
        ...toolCall.toolMetadata != null ? { toolMetadata: toolCall.toolMetadata } : {}
      });
      else contentParts.push({
        type: "tool-result",
        toolCallId: part.toolCallId,
        toolName: part.toolName,
        input: toolCall.input,
        output: part.result,
        providerExecuted: true,
        dynamic: toolCall.dynamic,
        ...part.providerMetadata != null ? { providerMetadata: part.providerMetadata } : {},
        ...toolCall.toolMetadata != null ? { toolMetadata: toolCall.toolMetadata } : {}
      });
      break;
    }
    case "tool-approval-request": {
      const toolCall = toolCalls.find((toolCall2) => toolCall2.toolCallId === part.toolCallId);
      if (toolCall == null) throw new ToolCallNotFoundForApprovalError({
        toolCallId: part.toolCallId,
        approvalId: part.approvalId
      });
      contentParts.push({
        type: "tool-approval-request",
        approvalId: part.approvalId,
        toolCall
      });
      break;
    }
  }
  for (const toolOutput of toolOutputs) if (toolCallIdsWithApprovalResponses.has(toolOutput.toolCallId)) toolOutputsWithApprovalResponses.push(toolOutput);
  else toolOutputsWithoutApprovalResponses.push(toolOutput);
  return [
    ...contentParts,
    ...toolOutputsWithoutApprovalResponses,
    ...toolApprovalRequests,
    ...toolApprovalResponses,
    ...toolOutputsWithApprovalResponses
  ];
}
function resolveToolCallerConfiguration({ tools, toolCallers }) {
  if (tools == null || toolCallers == null) return;
  const resolved = {};
  for (const [toolName, callers] of Object.entries(toolCallers)) {
    if (!Object.prototype.hasOwnProperty.call(tools, toolName)) throw new InvalidArgumentError2({
      parameter: "experimental_toolCallers",
      value: toolCallers,
      message: `unknown tool "${toolName}".`
    });
    if (callers != null) resolved[toolName] = callers;
  }
  return resolved;
}
function prepareToolsForToolCallers({ tools, toolCallers }) {
  if (tools == null || toolCallers == null) return {
    executionTools: tools,
    modelTools: tools,
    toolCallerMessages: []
  };
  const executionTools = { ...tools };
  const modelTools = { ...tools };
  const localToolsByCaller = /* @__PURE__ */ new Map();
  const toolCallerMessages = [];
  for (const [toolName, callerNames] of Object.entries(toolCallers)) {
    const tool2 = executionTools[toolName];
    if (tool2 == null) continue;
    let availableDirectly = false;
    let availableToProvider = false;
    let preparedTool = tool2;
    for (const callerName of callerNames) {
      if (callerName === "AI_SDK_DIRECT_TOOL_CALL") {
        availableDirectly = true;
        continue;
      }
      const caller = getToolCaller(executionTools[callerName]);
      if (caller == null) continue;
      if (caller.type === "provider") {
        availableToProvider = true;
        preparedTool = {
          ...preparedTool,
          providerOptions: caller.prepareProviderOptions(preparedTool.providerOptions)
        };
      } else {
        const localTools = localToolsByCaller.get(callerName) ?? {};
        localTools[toolName] = preparedTool;
        localToolsByCaller.set(callerName, localTools);
      }
    }
    executionTools[toolName] = preparedTool;
    if (availableDirectly || availableToProvider) modelTools[toolName] = preparedTool;
    else delete modelTools[toolName];
  }
  for (const [callerName, callerTool] of Object.entries(executionTools)) {
    const caller = getToolCaller(callerTool);
    if (caller?.type !== "local") continue;
    const callerTools = localToolsByCaller.get(callerName) ?? {};
    const boundCaller = caller.bind(callerTools);
    executionTools[callerName] = boundCaller;
    if (Object.prototype.hasOwnProperty.call(modelTools, callerName)) {
      if (caller.prepareModelMessage == null) modelTools[callerName] = boundCaller;
      else {
        const content = caller.prepareModelMessage(callerTools);
        if (content != null) toolCallerMessages.push({
          role: "user",
          content
        });
      }
    }
  }
  return {
    executionTools,
    modelTools,
    toolCallerMessages
  };
}
function appendToolCallerMessages({ messages, toolCallerMessages }) {
  if (toolCallerMessages.length === 0) return messages;
  const latestUserText = messages.findLast((message) => message.role === "user" && typeof message.content === "string")?.content;
  const existingUserText = new Set(latestUserText == null ? [] : [latestUserText]);
  const additions = toolCallerMessages.filter((message) => {
    if (typeof message.content !== "string" || existingUserText.has(message.content)) return false;
    existingUserText.add(message.content);
    return true;
  });
  return additions.length === 0 ? messages : [...messages, ...additions];
}
var toolSearchSymbol = /* @__PURE__ */ Symbol.for("vercel.ai.toolSearch");
var toolSearchFunctionSymbol = /* @__PURE__ */ Symbol.for("vercel.ai.toolSearch.search");
var toolSearchMaxResultsSymbol = /* @__PURE__ */ Symbol.for("vercel.ai.toolSearch.maxResults");
function getToolSearchMaxResults(tool2) {
  return tool2[toolSearchMaxResultsSymbol] ?? 5;
}
function getToolSearchFunction(tool2) {
  return tool2[toolSearchFunctionSymbol];
}
function isToolSearch(tool2) {
  return tool2[toolSearchSymbol] === true;
}
function createToolSearchState({ tools, toolCallers }) {
  const searchTools = Object.entries(tools ?? {}).filter(([, tool2]) => tool2.deferLoading || isToolSearch(tool2));
  if (searchTools.length === 0) return (activeTools) => activeTools;
  const discovered = /* @__PURE__ */ new Set();
  const getCallers = (name5) => getOwn(toolCallers, name5) ?? ["AI_SDK_DIRECT_TOOL_CALL"];
  for (const [name5, tool2] of searchTools) if (getCallers(name5).some((name6) => {
    if (name6 === "AI_SDK_DIRECT_TOOL_CALL") return false;
    const caller = getToolCaller(tools?.[name6]);
    return caller?.type !== "local" || caller.prepareModelMessage == null;
  }) || isToolSearch(tool2) && tool2.deferLoading) throw new InvalidArgumentError2({
    parameter: "tools",
    value: name5,
    message: `tool "${name5}" must be callable directly or through code mode with toolDiscovery: 'conversation'. The search tool itself must not defer loading.`
  });
  return (activeTools, { toolsContext = {}, experimental_sandbox } = {}) => {
    if (activeTools == null) return;
    const entries = Object.entries(activeTools);
    return Object.fromEntries(entries.filter(([name5, tool2]) => !tool2.deferLoading || discovered.has(name5)).map(([searchName, tool2]) => {
      if (!isToolSearch(tool2)) return [searchName, tool2];
      const callers = getCallers(searchName).filter((name5) => name5 === "AI_SDK_DIRECT_TOOL_CALL" || Object.hasOwn(activeTools, name5));
      const candidates = entries.filter(([name5, candidate]) => candidate.deferLoading && !isToolSearch(candidate) && callers.some((caller) => getCallers(name5).includes(caller)));
      return [searchName, {
        ...tool2,
        execute: async ({ query }) => {
          const availableTools = candidates.map(([name5, candidate]) => {
            const description = resolveToolDescription({
              tool: candidate,
              toolName: name5,
              toolsContext,
              experimental_sandbox
            });
            return {
              name: name5,
              ...description == null ? {} : { description }
            };
          });
          const toolsByName = new Map(availableTools.map((tool3) => [tool3.name, tool3]));
          const customSearch = getToolSearchFunction(tool2);
          const terms = [...new Set(tokenize(query))];
          const rankedNames = customSearch ? await customSearch({
            query,
            tools: availableTools.map((tool3) => ({ ...tool3 }))
          }) : availableTools.map(({ name: name5, description }) => {
            const nameTerms = tokenize(name5);
            const descriptionTerms = tokenize(description ?? "");
            return {
              name: name5,
              score: terms.reduce((score, term) => score + (nameTerms.includes(term) ? 2 : 0) + (descriptionTerms.includes(term) ? 1 : 0), 0)
            };
          }).filter((match) => match.score > 0).sort((a, b) => b.score - a.score).map((match) => match.name);
          const matches = [...new Set(rankedNames)].flatMap((name5) => {
            const match = toolsByName.get(name5);
            return match == null ? [] : [match];
          }).slice(0, getToolSearchMaxResults(tool2));
          for (const { name: name5 } of matches) discovered.add(name5);
          return { tools: matches };
        }
      }];
    }));
  };
}
function tokenize(text2) {
  return text2.replace(/([a-z\d])([A-Z])/g, "$1 $2").toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
}
async function validateToolContext({ toolName, context, contextSchema }) {
  if (contextSchema == null) return context;
  return await validateTypes({
    value: context,
    schema: contextSchema,
    context: {
      field: "tool context",
      entityName: toolName
    }
  });
}
async function executeToolCall({ toolCall, tools, toolsContext, callId, messages, abortSignal, timeout, experimental_sandbox: sandbox, onPreliminaryToolResult, onToolExecutionStart, onToolExecutionEnd, executeToolInTelemetryContext = async ({ execute }) => await execute(), runInTracingChannelSpan = async ({ execute }) => await execute() }) {
  const { toolName, toolCallId, input } = toolCall;
  const tool2 = getOwn(tools, toolName);
  if (!isExecutableTool(tool2)) return;
  const context = await validateToolContext({
    toolName,
    context: getOwn(toolsContext, toolName),
    contextSchema: tool2.contextSchema
  });
  const toolExecutionContext = {
    toolCall,
    messages,
    toolContext: context
  };
  const baseCallbackEvent = {
    callId,
    ...toolExecutionContext
  };
  return await runInTracingChannelSpan({
    type: "executeTool",
    event: baseCallbackEvent,
    execute: async () => {
      let output;
      await notify({
        event: baseCallbackEvent,
        callbacks: onToolExecutionStart
      });
      const toolAbortSignal = mergeAbortSignals(abortSignal, getToolTimeoutMs(timeout, toolName));
      let toolExecutionMs = 0;
      try {
        await executeToolInTelemetryContext({
          callId,
          toolCallId,
          ...toolExecutionContext,
          execute: async () => {
            const startTime = now();
            try {
              const stream = executeTool({
                tool: tool2,
                input,
                options: {
                  toolCallId,
                  messages,
                  abortSignal: toolAbortSignal,
                  context,
                  experimental_sandbox: sandbox
                }
              });
              for await (const part of stream) if (part.type === "preliminary") onPreliminaryToolResult?.({
                ...toolCall,
                type: "tool-result",
                output: part.output,
                preliminary: true
              });
              else output = part.output;
            } finally {
              toolExecutionMs = now() - startTime;
            }
          }
        });
      } catch (error) {
        const toolError = {
          type: "tool-error",
          toolCallId,
          toolName,
          input,
          error,
          dynamic: tool2.type === "dynamic",
          ...toolCall.providerMetadata != null ? { providerMetadata: toolCall.providerMetadata } : {},
          ...toolCall.toolMetadata != null ? { toolMetadata: toolCall.toolMetadata } : {}
        };
        await notify({
          event: {
            ...baseCallbackEvent,
            toolOutput: toolError,
            toolExecutionMs
          },
          callbacks: onToolExecutionEnd
        });
        return {
          output: toolError,
          toolExecutionMs
        };
      }
      const toolResult = {
        type: "tool-result",
        toolCallId,
        toolName,
        input,
        output,
        dynamic: tool2.type === "dynamic",
        ...toolCall.providerMetadata != null ? { providerMetadata: toolCall.providerMetadata } : {},
        ...toolCall.toolMetadata != null ? { toolMetadata: toolCall.toolMetadata } : {}
      };
      await notify({
        event: {
          ...baseCallbackEvent,
          toolOutput: toolResult,
          toolExecutionMs
        },
        callbacks: onToolExecutionEnd
      });
      return {
        output: toolResult,
        toolExecutionMs
      };
    }
  });
}
function filterActiveTools({ tools, activeTools }) {
  if (tools == null || activeTools == null) return tools;
  return Object.fromEntries(Object.entries(tools).filter(([name5]) => activeTools.includes(name5)));
}
function unwrapReasoningFileData(data) {
  if (typeof data === "object" && data !== null && "type" in data) return data.type === "data" ? data.data : data.url;
  return data;
}
function convertFromReasoningOutputs(parts) {
  return parts.map((part) => {
    if (part.type === "reasoning") return {
      type: "reasoning",
      text: part.text,
      ...part.providerMetadata != null ? { providerOptions: part.providerMetadata } : {}
    };
    return {
      type: "reasoning-file",
      data: part.file.base64,
      mediaType: part.file.mediaType,
      ...part.providerMetadata != null ? { providerOptions: part.providerMetadata } : {}
    };
  });
}
function convertToReasoningOutputs(parts) {
  return parts.map((part) => {
    if (part.type === "reasoning") return {
      type: "reasoning",
      text: part.text,
      ...part.providerOptions != null ? { providerMetadata: part.providerOptions } : {}
    };
    const rawData = unwrapReasoningFileData(part.data);
    return {
      type: "reasoning-file",
      file: new DefaultGeneratedFile({
        data: rawData instanceof ArrayBuffer ? new Uint8Array(rawData) : rawData instanceof URL ? rawData.toString() : rawData,
        mediaType: part.mediaType
      }),
      ...part.providerOptions != null ? { providerMetadata: part.providerOptions } : {}
    };
  });
}
var DefaultGenerateTextResult = class {
  constructor(options) {
    this.initialResponseMessages = options.initialResponseMessages;
    this.steps = options.steps;
    this._output = options.output;
    this.totalUsage = options.totalUsage;
  }
  get finalStep() {
    return this.steps.at(-1);
  }
  get content() {
    return this.steps.flatMap((step) => step.content);
  }
  get text() {
    return this.finalStep.text;
  }
  get files() {
    return this.steps.flatMap((step) => step.files);
  }
  get reasoningText() {
    return this.finalStep.reasoningText;
  }
  get reasoning() {
    return convertToReasoningOutputs(this.finalStep.reasoning);
  }
  get toolCalls() {
    return this.steps.flatMap((step) => step.toolCalls);
  }
  get staticToolCalls() {
    return this.steps.flatMap((step) => step.staticToolCalls);
  }
  get dynamicToolCalls() {
    return this.steps.flatMap((step) => step.dynamicToolCalls);
  }
  get toolResults() {
    return this.steps.flatMap((step) => step.toolResults);
  }
  get staticToolResults() {
    return this.steps.flatMap((step) => step.staticToolResults);
  }
  get dynamicToolResults() {
    return this.steps.flatMap((step) => step.dynamicToolResults);
  }
  get sources() {
    return this.steps.flatMap((step) => step.sources);
  }
  get finishReason() {
    return this.finalStep.finishReason;
  }
  get rawFinishReason() {
    return this.finalStep.rawFinishReason;
  }
  get warnings() {
    return this.steps.flatMap((step) => step.warnings ?? []);
  }
  get providerMetadata() {
    return this.finalStep.providerMetadata;
  }
  get response() {
    return this.finalStep.response;
  }
  get responseMessages() {
    return [...this.initialResponseMessages, ...this.steps.flatMap((step) => step.response.messages)];
  }
  get request() {
    return this.finalStep.request;
  }
  get usage() {
    return this.totalUsage;
  }
  get output() {
    if (this._output == null) throw new NoOutputGeneratedError();
    return this._output;
  }
};
function isToolExecutionAllowedFinishReason(finishReason) {
  return finishReason === "stop" || finishReason === "tool-calls";
}
var arrayStreamParserFactories = /* @__PURE__ */ new WeakMap();
function createArrayOutputStreamParser(schema, skipInvalidElements) {
  let phase = 0;
  let prefix = "";
  let elementText = "";
  let depth = 0;
  let inString = false;
  let escaped = false;
  let afterComma = false;
  let pending = [];
  const elements = [];
  let publishedCount;
  async function finishElement() {
    const parsed = await safeParseJSON({ text: elementText });
    if (!parsed.success) return false;
    const validated = await safeValidateTypes({
      value: parsed.value,
      schema
    });
    if (validated.success) pending = [validated.value];
    else if (!skipInvalidElements) return false;
    elementText = "";
    return true;
  }
  function publishPending() {
    elements.push(...pending);
    pending = [];
  }
  return async (textDelta) => {
    for (const char of textDelta) {
      if (phase === 0) {
        prefix += char;
        if (char === "[") {
          if (!/^\s*\{\s*"elements"\s*:\s*\[$/.test(prefix)) return "fallback";
          phase = 1;
        } else if (prefix.length > 256) return "fallback";
        continue;
      }
      if (phase === 2 || phase === 3) {
        if (/\s/.test(char)) continue;
        if (phase === 2 && char === "}") {
          publishPending();
          phase = 3;
          continue;
        }
        return "fallback";
      }
      if (!inString && depth === 0 && (char === "," || char === "]")) {
        if (elementText.length > 0) {
          if (!await finishElement()) return "fallback";
        } else if (char === "," || afterComma) return "fallback";
        afterComma = char === ",";
        if (char === "]") phase = 2;
        continue;
      }
      if (elementText.length === 0) {
        if (/\s/.test(char)) continue;
        publishPending();
        afterComma = false;
      }
      elementText += char;
      if (inString) {
        if (escaped) escaped = false;
        else if (char === "\\") escaped = true;
        else if (char === '"') inString = false;
      } else if (char === '"') inString = true;
      else if (char === "{" || char === "[") depth++;
      else if (char === "}" || char === "]") depth--;
    }
    if (phase === 0 || publishedCount === elements.length) return;
    const previousCount = publishedCount ?? 0;
    const delta = (publishedCount == null ? "[" : "") + (previousCount > 0 && elements.length > previousCount ? "," : "") + elements.slice(previousCount).map((value) => JSON.stringify(value)).join(",") + (phase === 3 ? "]" : "");
    publishedCount = elements.length;
    return {
      partial: elements.slice(),
      textDelta: delta
    };
  };
}
function fixJson(input) {
  const stack = ["ROOT"];
  let lastValidIndex = -1;
  let literalStart = null;
  let unicodeEscapeDigits = 0;
  function isHexDigit(char) {
    return char >= "0" && char <= "9" || char >= "A" && char <= "F" || char >= "a" && char <= "f";
  }
  function processValueStart(char, i, swapState) {
    switch (char) {
      case '"':
        lastValidIndex = i;
        stack.pop();
        stack.push(swapState);
        stack.push("INSIDE_STRING");
        break;
      case "f":
      case "t":
      case "n":
        lastValidIndex = i;
        literalStart = i;
        stack.pop();
        stack.push(swapState);
        stack.push("INSIDE_LITERAL");
        break;
      case "-":
        stack.pop();
        stack.push(swapState);
        stack.push("INSIDE_NUMBER");
        break;
      case "0":
      case "1":
      case "2":
      case "3":
      case "4":
      case "5":
      case "6":
      case "7":
      case "8":
      case "9":
        lastValidIndex = i;
        stack.pop();
        stack.push(swapState);
        stack.push("INSIDE_NUMBER");
        break;
      case "{":
        lastValidIndex = i;
        stack.pop();
        stack.push(swapState);
        stack.push("INSIDE_OBJECT_START");
        break;
      case "[":
        lastValidIndex = i;
        stack.pop();
        stack.push(swapState);
        stack.push("INSIDE_ARRAY_START");
    }
  }
  function processAfterObjectValue(char, i) {
    switch (char) {
      case ",":
        stack.pop();
        stack.push("INSIDE_OBJECT_AFTER_COMMA");
        break;
      case "}":
        lastValidIndex = i;
        stack.pop();
    }
  }
  function processAfterArrayValue(char, i) {
    switch (char) {
      case ",":
        stack.pop();
        stack.push("INSIDE_ARRAY_AFTER_COMMA");
        break;
      case "]":
        lastValidIndex = i;
        stack.pop();
    }
  }
  for (let i = 0; i < input.length; i++) {
    const char = input[i];
    switch (stack[stack.length - 1]) {
      case "ROOT":
        processValueStart(char, i, "FINISH");
        break;
      case "INSIDE_OBJECT_START":
        switch (char) {
          case '"':
            stack.pop();
            stack.push("INSIDE_OBJECT_KEY");
            break;
          case "}":
            lastValidIndex = i;
            stack.pop();
        }
        break;
      case "INSIDE_OBJECT_AFTER_COMMA":
        switch (char) {
          case '"':
            stack.pop();
            stack.push("INSIDE_OBJECT_KEY");
        }
        break;
      case "INSIDE_OBJECT_KEY":
        switch (char) {
          case '"':
            stack.pop();
            stack.push("INSIDE_OBJECT_AFTER_KEY");
        }
        break;
      case "INSIDE_OBJECT_AFTER_KEY":
        switch (char) {
          case ":":
            stack.pop();
            stack.push("INSIDE_OBJECT_BEFORE_VALUE");
        }
        break;
      case "INSIDE_OBJECT_BEFORE_VALUE":
        processValueStart(char, i, "INSIDE_OBJECT_AFTER_VALUE");
        break;
      case "INSIDE_OBJECT_AFTER_VALUE":
        processAfterObjectValue(char, i);
        break;
      case "INSIDE_STRING":
        switch (char) {
          case '"':
            stack.pop();
            lastValidIndex = i;
            break;
          case "\\":
            stack.push("INSIDE_STRING_ESCAPE");
            break;
          default:
            lastValidIndex = i;
        }
        break;
      case "INSIDE_ARRAY_START":
        switch (char) {
          case "]":
            lastValidIndex = i;
            stack.pop();
            break;
          default:
            processValueStart(char, i, "INSIDE_ARRAY_AFTER_VALUE");
        }
        break;
      case "INSIDE_ARRAY_AFTER_VALUE":
        switch (char) {
          case ",":
            stack.pop();
            stack.push("INSIDE_ARRAY_AFTER_COMMA");
            break;
          case "]":
            lastValidIndex = i;
            stack.pop();
            break;
          default:
            lastValidIndex = i;
        }
        break;
      case "INSIDE_ARRAY_AFTER_COMMA":
        processValueStart(char, i, "INSIDE_ARRAY_AFTER_VALUE");
        break;
      case "INSIDE_STRING_ESCAPE":
        stack.pop();
        if (char === "u") {
          unicodeEscapeDigits = 0;
          stack.push("INSIDE_STRING_UNICODE_ESCAPE");
        } else lastValidIndex = i;
        break;
      case "INSIDE_STRING_UNICODE_ESCAPE":
        if (isHexDigit(char)) {
          unicodeEscapeDigits++;
          if (unicodeEscapeDigits === 4) {
            stack.pop();
            lastValidIndex = i;
          }
        }
        break;
      case "INSIDE_NUMBER":
        switch (char) {
          case "0":
          case "1":
          case "2":
          case "3":
          case "4":
          case "5":
          case "6":
          case "7":
          case "8":
          case "9":
            lastValidIndex = i;
            break;
          case "e":
          case "E":
          case "-":
          case ".":
            break;
          case ",":
            stack.pop();
            if (stack[stack.length - 1] === "INSIDE_ARRAY_AFTER_VALUE") processAfterArrayValue(char, i);
            if (stack[stack.length - 1] === "INSIDE_OBJECT_AFTER_VALUE") processAfterObjectValue(char, i);
            break;
          case "}":
            stack.pop();
            if (stack[stack.length - 1] === "INSIDE_OBJECT_AFTER_VALUE") processAfterObjectValue(char, i);
            break;
          case "]":
            stack.pop();
            if (stack[stack.length - 1] === "INSIDE_ARRAY_AFTER_VALUE") processAfterArrayValue(char, i);
            break;
          default:
            stack.pop();
        }
        break;
      case "INSIDE_LITERAL": {
        const partialLiteral = input.substring(literalStart, i + 1);
        if (!"false".startsWith(partialLiteral) && !"true".startsWith(partialLiteral) && !"null".startsWith(partialLiteral)) {
          stack.pop();
          if (stack[stack.length - 1] === "INSIDE_OBJECT_AFTER_VALUE") processAfterObjectValue(char, i);
          else if (stack[stack.length - 1] === "INSIDE_ARRAY_AFTER_VALUE") processAfterArrayValue(char, i);
        } else lastValidIndex = i;
        break;
      }
    }
  }
  let result = input.slice(0, lastValidIndex + 1);
  for (let i = stack.length - 1; i >= 0; i--) switch (stack[i]) {
    case "INSIDE_STRING":
      result += '"';
      break;
    case "INSIDE_OBJECT_KEY":
    case "INSIDE_OBJECT_AFTER_KEY":
    case "INSIDE_OBJECT_AFTER_COMMA":
    case "INSIDE_OBJECT_START":
    case "INSIDE_OBJECT_BEFORE_VALUE":
    case "INSIDE_OBJECT_AFTER_VALUE":
      result += "}";
      break;
    case "INSIDE_ARRAY_START":
    case "INSIDE_ARRAY_AFTER_COMMA":
    case "INSIDE_ARRAY_AFTER_VALUE":
      result += "]";
      break;
    case "INSIDE_LITERAL": {
      const partialLiteral = input.substring(literalStart, input.length);
      if ("true".startsWith(partialLiteral)) result += "true".slice(partialLiteral.length);
      else if ("false".startsWith(partialLiteral)) result += "false".slice(partialLiteral.length);
      else if ("null".startsWith(partialLiteral)) result += "null".slice(partialLiteral.length);
    }
  }
  return result;
}
async function parsePartialJson(jsonText) {
  if (jsonText === void 0) return {
    value: void 0,
    state: "undefined-input"
  };
  let result = await safeParseJSON({ text: jsonText });
  if (result.success) return {
    value: result.value,
    state: "successful-parse"
  };
  result = await safeParseJSON({ text: fixJson(jsonText) });
  if (result.success) return {
    value: result.value,
    state: "repaired-parse"
  };
  return {
    value: void 0,
    state: "failed-parse"
  };
}
var output_exports = /* @__PURE__ */ __exportAll({
  array: () => array$2,
  choice: () => choice,
  json: () => json2,
  object: () => object$2,
  text: () => text
});
var text = () => ({
  name: "text",
  responseFormat: Promise.resolve({ type: "text" }),
  async parseCompleteOutput({ text: text2 }) {
    return text2;
  },
  async parsePartialOutput({ text: text2 }) {
    return { partial: text2 };
  },
  createElementStreamTransform() {
  }
});
function object$2({ schema: inputSchema, name: name5, description }) {
  const schema = asSchema(inputSchema);
  return {
    name: "object",
    responseFormat: resolve(schema.jsonSchema).then((jsonSchema2) => ({
      type: "json",
      schema: jsonSchema2,
      ...name5 != null && { name: name5 },
      ...description != null && { description }
    })),
    async parseCompleteOutput({ text: text2 }, context) {
      const parseResult = await safeParseJSON({ text: text2 });
      if (!parseResult.success) throw new NoObjectGeneratedError({
        ...context,
        message: "No object generated: could not parse the response.",
        cause: parseResult.error,
        text: text2
      });
      const validationResult = await safeValidateTypes({
        value: parseResult.value,
        schema
      });
      if (!validationResult.success) throw new NoObjectGeneratedError({
        ...context,
        message: "No object generated: response did not match schema.",
        cause: validationResult.error,
        text: text2
      });
      return validationResult.value;
    },
    async parsePartialOutput({ text: text2 }) {
      const result = await parsePartialJson(text2);
      switch (result.state) {
        case "failed-parse":
        case "undefined-input":
          return;
        case "repaired-parse":
        case "successful-parse":
          return { partial: result.value };
      }
    },
    createElementStreamTransform() {
    }
  };
}
function array$2({ element: inputElementSchema, minItems, maxItems, name: name5, description }) {
  validateArrayBound({
    name: "minItems",
    value: minItems
  });
  validateArrayBound({
    name: "maxItems",
    value: maxItems
  });
  if (minItems != null && maxItems != null && minItems > maxItems) throw new InvalidArgumentError2({
    parameter: "minItems",
    value: minItems,
    message: "minItems must be less than or equal to maxItems"
  });
  const elementSchema = asSchema(inputElementSchema);
  const output = {
    name: "array",
    responseFormat: resolve(elementSchema.jsonSchema).then((jsonSchema2) => {
      const { $schema: _$schema, definitions, $defs, ...itemSchema } = jsonSchema2;
      return {
        type: "json",
        schema: {
          $schema: "http://json-schema.org/draft-07/schema#",
          ...definitions != null && { definitions },
          ...$defs != null && { $defs },
          type: "object",
          properties: { elements: {
            type: "array",
            items: itemSchema,
            ...minItems != null && { minItems },
            ...maxItems != null && { maxItems }
          } },
          required: ["elements"],
          additionalProperties: false
        },
        ...name5 != null && { name: name5 },
        ...description != null && { description }
      };
    }),
    async parseCompleteOutput({ text: text2 }, context) {
      const parseResult = await safeParseJSON({ text: text2 });
      if (!parseResult.success) throw new NoObjectGeneratedError({
        ...context,
        message: "No object generated: could not parse the response.",
        cause: parseResult.error,
        text: text2
      });
      const outerValue = parseResult.value;
      if (outerValue == null || typeof outerValue !== "object" || !("elements" in outerValue) || !Array.isArray(outerValue.elements)) throw new NoObjectGeneratedError({
        ...context,
        message: "No object generated: response did not match schema.",
        cause: new TypeValidationError({
          value: outerValue,
          cause: "response must be an object with an elements array"
        }),
        text: text2
      });
      const lengthValidationError = getArrayLengthValidationError({
        value: outerValue.elements,
        minItems,
        maxItems
      });
      if (lengthValidationError != null) throw new NoObjectGeneratedError({
        ...context,
        message: "No object generated: response did not match schema.",
        cause: lengthValidationError,
        text: text2
      });
      const validatedElements = [];
      for (const element of outerValue.elements) {
        const validationResult = await safeValidateTypes({
          value: element,
          schema: elementSchema
        });
        if (!validationResult.success) throw new NoObjectGeneratedError({
          ...context,
          message: "No object generated: response did not match schema.",
          cause: validationResult.error,
          text: text2
        });
        validatedElements.push(validationResult.value);
      }
      return validatedElements;
    },
    async parsePartialOutput({ text: text2 }) {
      const result = await parsePartialJson(text2);
      switch (result.state) {
        case "failed-parse":
        case "undefined-input":
          return;
        case "repaired-parse":
        case "successful-parse": {
          const outerValue = result.value;
          if (outerValue == null || typeof outerValue !== "object" || !("elements" in outerValue) || !Array.isArray(outerValue.elements)) return;
          const rawElements = result.state === "repaired-parse" && outerValue.elements.length > 0 ? outerValue.elements.slice(0, -1) : outerValue.elements;
          const parsedElements = [];
          for (const rawElement of rawElements) {
            const validationResult = await safeValidateTypes({
              value: rawElement,
              schema: elementSchema
            });
            if (validationResult.success) parsedElements.push(validationResult.value);
          }
          return { partial: parsedElements };
        }
      }
    },
    createElementStreamTransform() {
      let publishedElements = 0;
      return new TransformStream({ transform({ partialOutput }, controller) {
        if (partialOutput != null) for (; publishedElements < partialOutput.length; publishedElements++) {
          if (maxItems != null && publishedElements >= maxItems) {
            controller.error(getArrayLengthValidationError({
              value: partialOutput,
              maxItems
            }));
            return;
          }
          controller.enqueue(partialOutput[publishedElements]);
        }
      } });
    }
  };
  const parsePartialOutput = output.parsePartialOutput;
  arrayStreamParserFactories.set(output, () => output.parsePartialOutput === parsePartialOutput ? createArrayOutputStreamParser(elementSchema, true) : void 0);
  return output;
}
function validateArrayBound({ name: name5, value }) {
  if (value == null) return;
  if (!Number.isInteger(value)) throw new InvalidArgumentError2({
    parameter: name5,
    value,
    message: `${name5} must be an integer`
  });
  if (value < 0) throw new InvalidArgumentError2({
    parameter: name5,
    value,
    message: `${name5} must be greater than or equal to 0`
  });
}
function getArrayLengthValidationError({ value, minItems, maxItems }) {
  if (minItems != null && value.length < minItems) return new TypeValidationError({
    value,
    cause: `elements array must contain at least ${minItems} items`
  });
  if (maxItems != null && value.length > maxItems) return new TypeValidationError({
    value,
    cause: `elements array must contain at most ${maxItems} items`
  });
}
var choice = ({ options: choiceOptions, name: name5, description }) => {
  return {
    name: "choice",
    responseFormat: Promise.resolve({
      type: "json",
      schema: {
        $schema: "http://json-schema.org/draft-07/schema#",
        type: "object",
        properties: { result: {
          type: "string",
          enum: choiceOptions
        } },
        required: ["result"],
        additionalProperties: false
      },
      ...name5 != null && { name: name5 },
      ...description != null && { description }
    }),
    async parseCompleteOutput({ text: text2 }, context) {
      const parseResult = await safeParseJSON({ text: text2 });
      if (!parseResult.success) throw new NoObjectGeneratedError({
        ...context,
        message: "No object generated: could not parse the response.",
        cause: parseResult.error,
        text: text2
      });
      const outerValue = parseResult.value;
      if (outerValue == null || typeof outerValue !== "object" || !("result" in outerValue) || typeof outerValue.result !== "string" || !choiceOptions.includes(outerValue.result)) throw new NoObjectGeneratedError({
        ...context,
        message: "No object generated: response did not match schema.",
        cause: new TypeValidationError({
          value: outerValue,
          cause: "response must be an object that contains a choice value."
        }),
        text: text2
      });
      return outerValue.result;
    },
    async parsePartialOutput({ text: text2 }) {
      const result = await parsePartialJson(text2);
      switch (result.state) {
        case "failed-parse":
        case "undefined-input":
          return;
        case "repaired-parse":
        case "successful-parse": {
          const outerValue = result.value;
          if (outerValue == null || typeof outerValue !== "object" || !("result" in outerValue) || typeof outerValue.result !== "string") return;
          const potentialMatches = choiceOptions.filter((choiceOption) => choiceOption.startsWith(outerValue.result));
          if (result.state === "successful-parse") return potentialMatches.includes(outerValue.result) ? { partial: outerValue.result } : void 0;
          else return potentialMatches.length === 1 ? { partial: potentialMatches[0] } : void 0;
        }
      }
    },
    createElementStreamTransform() {
    }
  };
};
var json2 = ({ name: name5, description } = {}) => {
  return {
    name: "json",
    responseFormat: Promise.resolve({
      type: "json",
      ...name5 != null && { name: name5 },
      ...description != null && { description }
    }),
    async parseCompleteOutput({ text: text2 }, context) {
      const parseResult = await safeParseJSON({ text: text2 });
      if (!parseResult.success) throw new NoObjectGeneratedError({
        ...context,
        message: "No object generated: could not parse the response.",
        cause: parseResult.error,
        text: text2
      });
      return parseResult.value;
    },
    async parsePartialOutput({ text: text2 }) {
      const result = await parsePartialJson(text2);
      switch (result.state) {
        case "failed-parse":
        case "undefined-input":
          return;
        case "repaired-parse":
        case "successful-parse":
          return result.value === void 0 ? void 0 : { partial: result.value };
      }
    },
    createElementStreamTransform() {
    }
  };
};
var inputSchemaInputSymbol = /* @__PURE__ */ Symbol("ai-sdk-tool-call-input-schema-input");
function setToolCallInputSchemaInput(toolCall, inputSchemaInput) {
  Object.defineProperty(toolCall, inputSchemaInputSymbol, { value: inputSchemaInput });
  return toolCall;
}
function getToolCallInputSchemaInput(toolCall) {
  return inputSchemaInputSymbol in toolCall ? { value: toolCall[inputSchemaInputSymbol] } : void 0;
}
async function parseToolCall({ toolCall, tools, repairToolCall, refineToolInput, messages, instructions, abortSignal }) {
  try {
    if (tools == null) {
      if (toolCall.providerExecuted && toolCall.dynamic) return await refineParsedToolCallInput({
        toolCall: await parseProviderExecutedDynamicToolCall(toolCall),
        refineToolInput
      });
      throw new NoSuchToolError({ toolName: toolCall.toolName });
    }
    try {
      return await refineParsedToolCallInput({
        toolCall: await doParseToolCall({
          toolCall,
          tools
        }),
        refineToolInput
      });
    } catch (error) {
      if (repairToolCall == null || !(NoSuchToolError.isInstance(error) || InvalidToolInputError.isInstance(error))) throw error;
      let repairedToolCall = null;
      try {
        abortSignal?.throwIfAborted();
        repairedToolCall = await waitForPromiseWithAbortSignal({
          promise: repairToolCall({
            toolCall,
            tools,
            inputSchema: async ({ toolName }) => {
              const inputSchema = getOwn(tools, toolName)?.inputSchema;
              return await asSchema(inputSchema).jsonSchema;
            },
            instructions,
            system: instructions,
            messages,
            error,
            abortSignal
          }),
          abortSignal
        });
      } catch (repairError) {
        abortSignal?.throwIfAborted();
        throw new ToolCallRepairError({
          cause: repairError,
          originalError: error
        });
      }
      if (repairedToolCall == null) throw error;
      const parsedRepairedToolCall = await refineParsedToolCallInput({
        toolCall: await doParseToolCall({
          toolCall: repairedToolCall,
          tools
        }),
        refineToolInput
      });
      abortSignal?.throwIfAborted();
      return parsedRepairedToolCall;
    }
  } catch (error) {
    abortSignal?.throwIfAborted();
    const parsedInput = await safeParseJSON({ text: toolCall.input });
    const input = parsedInput.success ? parsedInput.value : toolCall.input;
    const tool2 = getOwn(tools, toolCall.toolName);
    return {
      type: "tool-call",
      toolCallId: toolCall.toolCallId,
      toolName: toolCall.toolName,
      input,
      dynamic: true,
      invalid: true,
      error,
      title: tool2?.title,
      providerExecuted: toolCall.providerExecuted,
      providerMetadata: toolCall.providerMetadata,
      ...tool2?.metadata != null ? { toolMetadata: tool2.metadata } : {}
    };
  }
}
async function waitForPromiseWithAbortSignal({ promise, abortSignal }) {
  if (abortSignal == null) return await promise;
  return await new Promise((resolve2, reject) => {
    const cleanup = () => {
      abortSignal.removeEventListener("abort", onAbort);
    };
    const onAbort = () => {
      cleanup();
      reject(abortSignal.reason);
    };
    Promise.resolve(promise).then((value) => {
      cleanup();
      resolve2(value);
    }).catch((error) => {
      cleanup();
      reject(error);
    });
    abortSignal.addEventListener("abort", onAbort, { once: true });
    if (abortSignal.aborted) onAbort();
  });
}
async function refineParsedToolCallInput({ toolCall, refineToolInput }) {
  const refine2 = getOwn(refineToolInput, toolCall.toolName);
  if (refine2 == null) return toolCall;
  const refinedToolCall = {
    ...toolCall,
    input: await refine2(toolCall.input)
  };
  const inputSchemaInput = getToolCallInputSchemaInput(toolCall);
  return inputSchemaInput == null ? refinedToolCall : setToolCallInputSchemaInput(refinedToolCall, inputSchemaInput.value);
}
async function parseProviderExecutedDynamicToolCall(toolCall) {
  const parseResult = toolCall.input.trim() === "" ? {
    success: true,
    value: {}
  } : await safeParseJSON({ text: toolCall.input });
  if (parseResult.success === false) throw new InvalidToolInputError({
    toolName: toolCall.toolName,
    toolInput: toolCall.input,
    cause: parseResult.error
  });
  return {
    type: "tool-call",
    toolCallId: toolCall.toolCallId,
    toolName: toolCall.toolName,
    input: parseResult.value,
    providerExecuted: true,
    dynamic: true,
    providerMetadata: toolCall.providerMetadata
  };
}
async function doParseToolCall({ toolCall, tools }) {
  const toolName = toolCall.toolName;
  const tool2 = getOwn(tools, toolName);
  if (tool2 == null) {
    if (toolCall.providerExecuted && toolCall.dynamic) return await parseProviderExecutedDynamicToolCall(toolCall);
    throw new NoSuchToolError({
      toolName: toolCall.toolName,
      availableTools: Object.keys(tools)
    });
  }
  const schema = asSchema(tool2.inputSchema);
  const parseResult = toolCall.input.trim() === "" ? await safeValidateTypes({
    value: {},
    schema
  }) : await safeParseJSON({
    text: toolCall.input,
    schema
  });
  if (parseResult.success === false) throw new InvalidToolInputError({
    toolName,
    toolInput: toolCall.input,
    cause: parseResult.error
  });
  return setToolCallInputSchemaInput(tool2.type === "dynamic" ? {
    type: "tool-call",
    toolCallId: toolCall.toolCallId,
    toolName: toolCall.toolName,
    input: parseResult.value,
    providerExecuted: toolCall.providerExecuted,
    providerMetadata: toolCall.providerMetadata,
    ...tool2.metadata != null ? { toolMetadata: tool2.metadata } : {},
    dynamic: true,
    title: tool2.title
  } : {
    type: "tool-call",
    toolCallId: toolCall.toolCallId,
    toolName,
    input: parseResult.value,
    providerExecuted: toolCall.providerExecuted,
    providerMetadata: toolCall.providerMetadata,
    ...tool2.metadata != null ? { toolMetadata: tool2.metadata } : {},
    title: tool2.title
  }, parseResult.rawValue);
}
function prepareStepCallSettings({ callSettings, stepSettings }) {
  return prepareLanguageModelCallOptions({
    maxOutputTokens: stepSettings?.maxOutputTokens ?? callSettings.maxOutputTokens,
    temperature: stepSettings?.temperature ?? callSettings.temperature,
    topP: stepSettings?.topP ?? callSettings.topP,
    topK: stepSettings?.topK ?? callSettings.topK,
    presencePenalty: stepSettings?.presencePenalty ?? callSettings.presencePenalty,
    frequencyPenalty: stepSettings?.frequencyPenalty ?? callSettings.frequencyPenalty,
    stopSequences: stepSettings?.stopSequences ?? callSettings.stopSequences,
    seed: stepSettings?.seed ?? callSettings.seed,
    reasoning: stepSettings?.reasoning ?? callSettings.reasoning
  });
}
async function resolveToolApproval({ tools, toolCall, toolApproval, messages, toolsContext, runtimeContext }) {
  if (toolApproval != null && typeof toolApproval === "function") return normalizeToolApprovalStatus(await toolApproval({
    toolCall,
    tools,
    toolsContext,
    messages,
    runtimeContext
  }));
  const toolName = toolCall.toolName;
  const tool2 = getOwn(tools, toolName);
  const input = toolCall.input;
  const userDefinedToolApprovalStatus = getOwn(toolApproval, toolName);
  if (userDefinedToolApprovalStatus != null) return normalizeToolApprovalStatus(typeof userDefinedToolApprovalStatus === "function" ? await userDefinedToolApprovalStatus(input, {
    toolCallId: toolCall.toolCallId,
    messages,
    toolContext: await validateToolContext({
      toolName,
      context: getOwn(toolsContext, toolName),
      contextSchema: tool2?.contextSchema
    }),
    runtimeContext
  }) : userDefinedToolApprovalStatus);
  if (tool2?.needsApproval == null) return { type: "not-applicable" };
  return (typeof tool2.needsApproval === "function" ? await tool2.needsApproval(input, {
    toolCallId: toolCall.toolCallId,
    messages,
    context: await validateToolContext({
      toolName,
      context: getOwn(toolsContext, toolName),
      contextSchema: tool2?.contextSchema
    })
  }) : tool2.needsApproval) ? { type: "user-approval" } : { type: "not-applicable" };
}
function normalizeToolApprovalStatus(status) {
  return status === void 0 ? { type: "not-applicable" } : typeof status === "string" ? { type: status } : status;
}
function filterIncludedContext({ context, includeContext }) {
  if (context == null) return {};
  return Object.fromEntries(Object.entries(context).filter(([key]) => includeContext?.[key] === true));
}
function filterToolsContext({ toolsContext, includeToolsContext }) {
  if (includeToolsContext == null) return {};
  return Object.fromEntries(Object.entries(toolsContext).map(([toolName, toolContext]) => [toolName, filterToolContext({
    toolName,
    toolContext,
    includeToolsContext
  })]));
}
function filterToolContext({ toolName, toolContext, includeToolsContext }) {
  const includeToolContext = includeToolsContext?.[toolName];
  return filterIncludedContext({
    context: toolContext,
    includeContext: includeToolContext
  });
}
function mergeCallbacks(...callbacks) {
  return async (event) => {
    await Promise.allSettled(callbacks.map(async (callback) => {
      await callback?.(event);
    }));
  };
}
var AI_SDK_TELEMETRY_TRACING_CHANNEL = "ai:telemetry";
function isNodeRuntime() {
  return globalThis.process?.release?.name === "node";
}
function redactTelemetryCredentials(value) {
  return replaceProperties(value, {
    args: redactTelemetryValue,
    tools: redactTools,
    stepTools: redactTools,
    request: redactMetadata,
    response: redactMetadata,
    steps: (steps) => mapArray(steps, redactTelemetryCredentials),
    finalStep: redactTelemetryCredentials,
    error: redactTelemetryCredentials,
    cause: redactTelemetryCredentials,
    errors: (errors) => mapArray(errors, redactTelemetryCredentials),
    lastError: redactTelemetryCredentials,
    requestBodyValues: redactBody
  });
}
function redactMetadata(value) {
  return Array.isArray(value) ? mapArray(value, redactMetadata) : replaceProperties(value, { body: redactBody });
}
function redactBody(value) {
  return replaceProperties(redactTelemetryValue(value), { tools: redactTools });
}
function redactTools(value) {
  if (Array.isArray(value)) return mapArray(value, redactTelemetryCredentials);
  if (!isRecord$2(value)) return value;
  return replaceProperties(value, Object.fromEntries(Object.keys(value).map((key) => [key, redactTelemetryCredentials])));
}
function isRecord$2(value) {
  return value != null && typeof value === "object" && !Array.isArray(value);
}
function mapArray(value, redact) {
  if (!Array.isArray(value)) return value;
  const copy = value.map(redact);
  return copy.some((entry, index) => entry !== value[index]) ? copy : value;
}
function replaceProperties(value, redactors) {
  if (!isRecord$2(value)) return value;
  let descriptors;
  for (const [key, redact] of Object.entries(redactors)) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (descriptor == null || !("value" in descriptor)) continue;
    const redacted = redact(descriptor.value);
    if (redacted !== descriptor.value) {
      descriptors ??= Object.getOwnPropertyDescriptors(value);
      descriptors[key] = {
        ...descriptor,
        value: redacted
      };
    }
  }
  return descriptors == null ? value : Object.create(Object.getPrototypeOf(value), descriptors);
}
var diagnosticsChannelPromise;
async function loadDiagnosticsChannel() {
  if (!isNodeRuntime()) return;
  if (diagnosticsChannelPromise == null) diagnosticsChannelPromise = Promise.resolve(loadBuiltinModule("node:diagnostics_channel"));
  return diagnosticsChannelPromise;
}
function loadBuiltinModule(id) {
  const processWithBuiltins = globalThis.process;
  try {
    return processWithBuiltins?.getBuiltinModule?.(id);
  } catch {
    return;
  }
}
async function runWithTracingChannelSpan(message, execute, recordResult = true) {
  const tracingChannel = (await loadDiagnosticsChannel())?.tracingChannel?.(AI_SDK_TELEMETRY_TRACING_CHANNEL);
  if (tracingChannel == null || tracingChannel.hasSubscribers === false) return await execute();
  let executePromise;
  let executionResult;
  let executionError;
  let hasExecutionResult = false;
  let hasExecutionError = false;
  const tracedExecute = () => {
    try {
      executePromise = Promise.resolve(execute());
    } catch (error) {
      executePromise = Promise.reject(error);
    }
    executePromise = executePromise.then((result) => {
      executionResult = result;
      hasExecutionResult = true;
      return result;
    }, (error) => {
      executionError = error;
      hasExecutionError = true;
      throw error;
    });
    return recordResult ? executePromise.then(redactTelemetryCredentials, (error) => {
      throw redactTelemetryCredentials(error);
    }) : executePromise.then(() => void 0, () => {
      throw new Error("AI SDK operation failed");
    });
  };
  try {
    await tracingChannel.tracePromise(tracedExecute, message);
    return executionResult;
  } catch {
    if (hasExecutionError) throw executionError;
    if (hasExecutionResult) return executionResult;
    if (executePromise != null) return await executePromise;
    return await execute();
  }
}
function openTelemetryChannelSpanContext({ message, completion, recordResult = true }) {
  if (!isNodeRuntime()) {
    Promise.resolve(completion).catch(() => {
    });
    return;
  }
  const diagnosticsChannel = loadBuiltinModule("node:diagnostics_channel");
  const asyncHooks = loadBuiltinModule("node:async_hooks");
  const tracingChannel = diagnosticsChannel?.tracingChannel?.(AI_SDK_TELEMETRY_TRACING_CHANNEL);
  if (tracingChannel == null || tracingChannel.hasSubscribers === false || asyncHooks == null) {
    Promise.resolve(completion).catch(() => {
    });
    return;
  }
  const context = message;
  let asyncResource;
  let asyncEndPublished = false;
  const safePublish = (publish) => {
    try {
      publish();
    } catch {
    }
  };
  const publishAsyncEnd = ({ result, error }) => {
    if (asyncEndPublished) return;
    asyncEndPublished = true;
    if (error !== void 0) {
      context.error = recordResult ? redactTelemetryCredentials(error) : /* @__PURE__ */ new Error("AI SDK operation failed");
      safePublish(() => tracingChannel.error.publish(context));
    }
    if (recordResult && result !== void 0) context.result = redactTelemetryCredentials(result);
    safePublish(() => tracingChannel.asyncEnd.publish(context));
  };
  safePublish(() => {
    tracingChannel.start.runStores(context, () => {
      asyncResource = new asyncHooks.AsyncResource("ai.telemetry");
    });
  });
  safePublish(() => tracingChannel.end.publish(context));
  Promise.resolve(completion).then((result) => publishAsyncEnd({ result }), (error) => publishAsyncEnd({ error }));
  return { run: (execute) => asyncResource == null ? execute() : asyncResource.runInAsyncScope(execute) };
}
function getGlobalTelemetryIntegrations() {
  return globalThis.AI_SDK_TELEMETRY_INTEGRATIONS ?? [];
}
function filterTelemetryEvent(event, telemetry) {
  const hideInputs = telemetry.recordInputs === false;
  const hideOutputs = telemetry.recordOutputs === false;
  if (!hideInputs && !hideOutputs || event == null || typeof event !== "object") return event;
  const filtered = Object.assign(Object.create(Object.getPrototypeOf(event)), event);
  const replace = (fields) => {
    for (const [key, value] of Object.entries(fields)) if (Object.hasOwn(event, key)) filtered[key] = value;
  };
  const isSpeech = filtered.operationId === "ai.generateSpeech";
  if (hideInputs) {
    replace({
      instructions: void 0,
      system: void 0,
      prompt: void 0,
      messages: [],
      promptMessages: [],
      experimental_steeringMessages: [],
      tools: void 0,
      stepTools: void 0,
      schema: void 0,
      schemaName: void 0,
      schemaDescription: void 0,
      ...typeof filtered.output === "object" ? { output: void 0 } : {},
      providerOptions: {},
      value: "",
      values: [],
      query: "",
      documents: [],
      state: Array.isArray(filtered.state) ? [] : typeof filtered.state === "string" ? "" : {},
      questions: {},
      ...isSpeech ? { text: "" } : {}
    });
    if (filtered.toolCall != null) filtered.toolCall = {
      ...filtered.toolCall,
      input: void 0
    };
    if (filtered.toolOutput != null) filtered.toolOutput = {
      ...filtered.toolOutput,
      input: void 0
    };
    if (Array.isArray(filtered.ranking)) filtered.ranking = filtered.ranking.map((entry) => "document" in entry ? {
      ...entry,
      document: typeof entry.document === "string" ? "" : {}
    } : entry);
  }
  if (hideOutputs) {
    replace({
      content: [],
      ...!isSpeech ? { text: "" } : {},
      reasoning: Array.isArray(filtered.reasoning) ? [] : void 0,
      reasoningText: void 0,
      files: [],
      sources: [],
      toolCalls: [],
      staticToolCalls: [],
      dynamicToolCalls: [],
      toolResults: [],
      staticToolResults: [],
      dynamicToolResults: [],
      responseMessages: [],
      object: void 0,
      objectText: "",
      embedding: [],
      embeddings: [],
      ranking: [],
      answers: {},
      segments: [],
      words: []
    });
    if (filtered.toolOutput != null) filtered.toolOutput = {
      ...filtered.toolOutput,
      output: void 0,
      error: void 0
    };
  }
  replace({
    providerMetadata: void 0,
    error: filtered.error == null ? filtered.error : /* @__PURE__ */ new Error("AI SDK operation failed")
  });
  for (const key of ["toolCall", "toolOutput"]) {
    const toolEvent = filtered[key];
    if (toolEvent != null && typeof toolEvent === "object") filtered[key] = {
      ...toolEvent,
      providerMetadata: void 0,
      ..."error" in toolEvent ? { error: toolEvent.error == null ? toolEvent.error : /* @__PURE__ */ new Error("AI SDK operation failed") } : {}
    };
  }
  for (const key of ["request", "response"]) {
    const filterMetadata = (metadata2) => {
      if (metadata2 == null || typeof metadata2 !== "object") return metadata2;
      const filteredMetadata = { ...metadata2 };
      delete filteredMetadata.body;
      if (key === "request" ? hideInputs : hideOutputs) {
        if ("messages" in metadata2) filteredMetadata.messages = [];
        if ("instructions" in metadata2) filteredMetadata.instructions = void 0;
      }
      return filteredMetadata;
    };
    const metadata = filtered[key];
    if (metadata != null) filtered[key] = Array.isArray(metadata) ? metadata.map(filterMetadata) : filterMetadata(metadata);
  }
  if (Array.isArray(filtered.steps)) filtered.steps = filtered.steps.map((step) => filterTelemetryEvent(step, telemetry));
  if (Object.hasOwn(event, "finalStep")) filtered.finalStep = filterTelemetryEvent(filtered.finalStep, telemetry);
  return filtered;
}
function augmentEvent(event, telemetry, filterContext = false) {
  const augmentedEvent = Object.assign(Object.create(Object.getPrototypeOf(event)), event, {
    recordInputs: telemetry.recordInputs,
    recordOutputs: telemetry.recordOutputs,
    functionId: telemetry.functionId,
    aiVersion: VERSION3
  });
  if (filterContext && event != null && typeof event === "object" && "runtimeContext" in event) augmentedEvent.runtimeContext = filterIncludedContext({
    context: event.runtimeContext,
    includeContext: telemetry.includeRuntimeContext
  });
  if (filterContext && event != null && typeof event === "object") {
    if ("toolsContext" in event) augmentedEvent.toolsContext = filterToolsContext({
      toolsContext: event.toolsContext,
      includeToolsContext: telemetry.includeToolsContext
    });
    else if ("toolContext" in event && event.toolContext != null && "toolCall" in event && event.toolCall != null && typeof event.toolCall === "object" && "toolName" in event.toolCall) augmentedEvent.toolContext = filterToolContext({
      toolName: event.toolCall.toolName,
      toolContext: event.toolContext,
      includeToolsContext: telemetry.includeToolsContext
    });
  }
  return redactTelemetryCredentials(filterTelemetryEvent(augmentedEvent, telemetry));
}
function createTelemetryDispatcher({ telemetry }) {
  if (telemetry?.isEnabled === false) return {};
  const localIntegrations = telemetry?.integrations;
  const integrations = localIntegrations != null ? asArray(localIntegrations) : getGlobalTelemetryIntegrations();
  const telemetryMetadata = {
    recordInputs: telemetry?.recordInputs,
    recordOutputs: telemetry?.recordOutputs,
    functionId: telemetry?.functionId,
    includeRuntimeContext: telemetry?.includeRuntimeContext,
    includeToolsContext: telemetry?.includeToolsContext
  };
  const recordResult = telemetry?.recordInputs !== false && telemetry?.recordOutputs !== false;
  const mergeTelemetryCallback = (key, deprecatedKey) => {
    const integrationCallbacks = integrations.map((integration) => {
      const callback = integration[key] ?? (deprecatedKey == null ? void 0 : integration[deprecatedKey]);
      return typeof callback === "function" ? callback.bind(integration) : void 0;
    }).filter(Boolean).map((callback) => ((event) => callback(augmentEvent(event, telemetryMetadata))));
    if (integrationCallbacks.length === 0) return;
    const mergedIntegrationCallback = mergeCallbacks(...integrationCallbacks);
    return async (event) => {
      await mergedIntegrationCallback(event);
    };
  };
  const onStepEnd = mergeTelemetryCallback("onStepEnd");
  const onStepFinish = mergeTelemetryCallback("onStepFinish");
  const executeLanguageModelCallWrappers = integrations.map((integration) => integration.executeLanguageModelCall?.bind(integration)).filter(Boolean);
  const executeToolWrappers = integrations.map((integration) => integration.executeTool?.bind(integration)).filter(Boolean);
  return {
    runInTracingChannelSpan: async ({ type, event, execute }) => await runWithTracingChannelSpan({
      type,
      event: augmentEvent(event, telemetryMetadata, true)
    }, execute, recordResult),
    startTracingChannelContext: ({ type, event, completion }) => openTelemetryChannelSpanContext({
      message: {
        type,
        event: augmentEvent(event, telemetryMetadata, true)
      },
      completion,
      recordResult
    }),
    onStart: mergeTelemetryCallback("onStart"),
    onStepStart: mergeTelemetryCallback("onStepStart"),
    onLanguageModelCallStart: mergeTelemetryCallback("onLanguageModelCallStart"),
    onLanguageModelCallEnd: mergeTelemetryCallback("onLanguageModelCallEnd"),
    onToolExecutionStart: mergeTelemetryCallback("onToolExecutionStart"),
    onToolExecutionEnd: mergeTelemetryCallback("onToolExecutionEnd"),
    onStepEnd: onStepEnd == null && onStepFinish == null ? void 0 : mergeCallbacks(onStepEnd, onStepFinish),
    onStepError: mergeTelemetryCallback("onStepError"),
    onObjectStepStart: mergeTelemetryCallback("onObjectStepStart"),
    onObjectStepEnd: mergeTelemetryCallback("onObjectStepEnd"),
    onEmbedStart: mergeTelemetryCallback("onEmbedStart"),
    onEmbedEnd: mergeTelemetryCallback("onEmbedEnd"),
    onRerankStart: mergeTelemetryCallback("onRerankStart"),
    onRerankEnd: mergeTelemetryCallback("onRerankEnd"),
    experimental_onDecideStart: mergeTelemetryCallback("experimental_onDecideStart", "experimental_onEvaluateStart"),
    experimental_onDecisionModelCallStart: mergeTelemetryCallback("experimental_onDecisionModelCallStart", "experimental_onEvaluationModelCallStart"),
    experimental_onDecisionModelCallEnd: mergeTelemetryCallback("experimental_onDecisionModelCallEnd", "experimental_onEvaluationModelCallEnd"),
    experimental_onDecideEnd: mergeTelemetryCallback("experimental_onDecideEnd", "experimental_onEvaluateEnd"),
    experimental_onStreamTranscriptionStart: mergeTelemetryCallback("experimental_onStreamTranscriptionStart"),
    experimental_onStreamTranscriptionEnd: mergeTelemetryCallback("experimental_onStreamTranscriptionEnd"),
    onEnd: mergeTelemetryCallback("onEnd"),
    onAbort: mergeTelemetryCallback("onAbort"),
    onError: mergeTelemetryCallback("onError"),
    /**
    * Runs provider calls inside integration-specific context so
    * auto-instrumented provider requests can be associated with model work.
    */
    executeLanguageModelCall: async ({ execute, ...event }) => {
      const augmentedEvent = augmentEvent(event, telemetryMetadata);
      let wrappedExecute = execute;
      for (const executeWrapper of executeLanguageModelCallWrappers) {
        const innerExecute = wrappedExecute;
        wrappedExecute = async () => {
          const originals = /* @__PURE__ */ new Map();
          const redact = (original) => {
            const redacted = redactTelemetryCredentials(original);
            if (redacted !== original) originals.set(redacted, original);
            return redacted;
          };
          const restore = (value) => originals.has(value) ? originals.get(value) : value;
          try {
            return restore(await executeWrapper({
              ...augmentedEvent,
              execute: async () => {
                try {
                  return redact(await innerExecute());
                } catch (error) {
                  throw redact(error);
                }
              }
            }));
          } catch (error) {
            throw restore(error);
          }
        };
      }
      return await runWithTracingChannelSpan({
        type: "languageModelCall",
        event: augmentedEvent
      }, wrappedExecute, recordResult);
    },
    /**
    * Composes all `executeTool` wrappers around the original tool execution.
    * Each wrapper receives an `execute` function that calls the next wrapper in
    * the chain, so integrations can establish nested telemetry context before
    * delegating to the underlying tool.
    */
    executeTool: async ({ execute, ...event }) => {
      const augmentedEvent = augmentEvent(event, telemetryMetadata);
      let wrappedExecute = execute;
      for (const executeWrapper of executeToolWrappers) {
        const innerExecute = wrappedExecute;
        wrappedExecute = () => executeWrapper({
          ...augmentedEvent,
          execute: innerExecute
        });
      }
      return await wrappedExecute();
    }
  };
}
function asReasoningText(reasoningParts) {
  const reasoningText = reasoningParts.map((part) => "text" in part ? part.text : "").join("");
  return reasoningText.length > 0 ? reasoningText : void 0;
}
var DefaultStepResult = class {
  constructor({ callId, stepNumber, provider, modelId, runtimeContext, toolsContext, content, finishReason, rawFinishReason, usage, performance, warnings, request, response, providerMetadata, steeringMessages }) {
    this.callId = callId;
    this.stepNumber = stepNumber;
    this.model = {
      provider,
      modelId
    };
    this.runtimeContext = runtimeContext;
    this.toolsContext = toolsContext;
    this.content = content;
    this.finishReason = finishReason;
    this.rawFinishReason = rawFinishReason;
    this.usage = usage;
    this.performance = performance;
    this.warnings = warnings;
    this.request = request;
    this.response = response;
    this.providerMetadata = providerMetadata;
    if (steeringMessages != null && steeringMessages.length > 0) this.experimental_steeringMessages = steeringMessages;
  }
  get text() {
    return this.content.filter((part) => part.type === "text").map((part) => part.text).join("");
  }
  get reasoning() {
    return convertFromReasoningOutputs(this.content.filter((part) => part.type === "reasoning" || part.type === "reasoning-file"));
  }
  get reasoningText() {
    return asReasoningText(this.reasoning);
  }
  get files() {
    return this.content.filter((part) => part.type === "file").map((part) => part.file);
  }
  get sources() {
    return this.content.filter((part) => part.type === "source");
  }
  get toolCalls() {
    return this.content.filter((part) => part.type === "tool-call");
  }
  get staticToolCalls() {
    return this.toolCalls.filter((toolCall) => toolCall.dynamic !== true);
  }
  get dynamicToolCalls() {
    return this.toolCalls.filter((toolCall) => toolCall.dynamic === true);
  }
  get toolResults() {
    return this.content.filter((part) => part.type === "tool-result");
  }
  get staticToolResults() {
    return this.toolResults.filter((toolResult) => toolResult.dynamic !== true);
  }
  get dynamicToolResults() {
    return this.toolResults.filter((toolResult) => toolResult.dynamic === true);
  }
};
function restrictStepResult({ step, includeRuntimeContext, includeToolsContext }) {
  return new DefaultStepResult({
    callId: step.callId,
    stepNumber: step.stepNumber,
    provider: step.model.provider,
    modelId: step.model.modelId,
    runtimeContext: filterIncludedContext({
      context: step.runtimeContext,
      includeContext: includeRuntimeContext
    }),
    toolsContext: filterToolsContext({
      toolsContext: step.toolsContext,
      includeToolsContext
    }),
    content: step.content,
    finishReason: step.finishReason,
    rawFinishReason: step.rawFinishReason,
    usage: step.usage,
    performance: step.performance,
    warnings: step.warnings,
    request: step.request,
    response: step.response,
    providerMetadata: step.providerMetadata,
    steeringMessages: step.experimental_steeringMessages
  });
}
function createRestrictedTelemetryDispatcher$3({ telemetry, includeRuntimeContext, includeToolsContext }) {
  const telemetryDispatcher = createTelemetryDispatcher({ telemetry });
  const restrictStepStartEvent = (event) => ({
    ...event,
    runtimeContext: filterIncludedContext({
      context: event.runtimeContext,
      includeContext: includeRuntimeContext
    }),
    steps: event.steps.map((step) => restrictStepResult({
      step,
      includeRuntimeContext,
      includeToolsContext
    })),
    toolsContext: filterToolsContext({
      toolsContext: event.toolsContext,
      includeToolsContext
    })
  });
  return {
    ...telemetryDispatcher,
    onStart: (event) => telemetryDispatcher.onStart?.({
      ...event,
      runtimeContext: filterIncludedContext({
        context: event.runtimeContext,
        includeContext: includeRuntimeContext
      }),
      toolsContext: filterToolsContext({
        toolsContext: event.toolsContext,
        includeToolsContext
      })
    }),
    onStepStart: (event) => telemetryDispatcher.onStepStart?.(restrictStepStartEvent(event)),
    onStepEnd: (event) => telemetryDispatcher.onStepEnd?.(restrictStepResult({
      step: event,
      includeRuntimeContext,
      includeToolsContext
    })),
    onStepFinish: (event) => telemetryDispatcher.onStepEnd?.(restrictStepResult({
      step: event,
      includeRuntimeContext,
      includeToolsContext
    })),
    onStepError: (event) => telemetryDispatcher.onStepError?.(restrictStepStartEvent(event)),
    onEnd: (event) => telemetryDispatcher.onEnd?.(((restrictedSteps) => {
      return {
        ...event,
        runtimeContext: filterIncludedContext({
          context: event.runtimeContext,
          includeContext: includeRuntimeContext
        }),
        steps: restrictedSteps,
        finalStep: restrictedSteps.at(-1),
        toolsContext: filterToolsContext({
          toolsContext: event.toolsContext,
          includeToolsContext
        })
      };
    })(event.steps.map((step) => restrictStepResult({
      step,
      includeRuntimeContext,
      includeToolsContext
    })))),
    onAbort: (event) => telemetryDispatcher.onAbort?.({
      ...event,
      steps: event.steps.map((step) => restrictStepResult({
        step,
        includeRuntimeContext,
        includeToolsContext
      }))
    }),
    onToolExecutionStart: (event) => telemetryDispatcher.onToolExecutionStart?.({
      ...event,
      toolContext: filterToolContext({
        toolName: event.toolCall.toolName,
        toolContext: event.toolContext,
        includeToolsContext
      })
    }),
    onToolExecutionEnd: (event) => telemetryDispatcher.onToolExecutionEnd?.({
      ...event,
      toolContext: filterToolContext({
        toolName: event.toolCall.toolName,
        toolContext: event.toolContext,
        includeToolsContext
      })
    })
  };
}
var generateSteeringId = createIdGenerator({
  prefix: "steer",
  size: 24
});
var steeringRunStarter = /* @__PURE__ */ Symbol.for("vercel.ai.steering.start");
var DefaultSteering = class {
  constructor() {
    this.state = "idle";
    this.pending = [];
    this.queued = [];
    this.taken = [];
    this.outcomes = /* @__PURE__ */ new Map();
  }
  steer(message, options) {
    return this.add({
      message,
      id: options?.id,
      target: this.pending
    });
  }
  queue(message, options) {
    return this.add({
      message,
      id: options?.id,
      target: this.queued
    });
  }
  add({ message, id = generateSteeringId(), target }) {
    const existingOutcome = this.outcomes.get(id);
    if (existingOutcome != null) return existingOutcome;
    const userMessage = typeof message === "string" ? {
      role: "user",
      content: message
    } : message;
    const outcome = this.state === "ended" ? Promise.resolve({
      type: "not-delivered",
      id,
      message: userMessage,
      reason: "finished"
    }) : new Promise((resolve2) => {
      target.push({
        id,
        message: userMessage,
        resolve: resolve2
      });
    });
    this.outcomes.set(id, outcome);
    return outcome;
  }
  [steeringRunStarter]() {
    if (this.state !== "idle") throw new InvalidArgumentError2({
      parameter: "experimental_steering",
      value: this,
      message: "The steering object was already used by a generation. Create a new one with experimental_createSteering() for each call."
    });
    this.state = "running";
    return {
      hasPendingMessages: () => this.state === "running" && this.pending.length > 0,
      promoteQueuedMessage: () => {
        const next = this.state === "running" ? this.queued.shift() : void 0;
        if (next == null) return false;
        this.pending.push(next);
        return true;
      },
      takeMessages: () => {
        if (this.state !== "running") return [];
        this.taken = [...this.taken, ...this.pending];
        this.pending = [];
        return this.taken.map(({ message }) => message);
      },
      resolveTakenMessages: ({ stepNumber, sentMessages }) => {
        const taken = this.taken;
        this.taken = [];
        const delivered = [];
        for (const { id, message, resolve: resolve2 } of taken) if (isSent({
          message,
          sentMessages
        })) {
          delivered.push({
            id,
            message
          });
          resolve2({
            type: "delivered",
            id,
            message,
            stepNumber
          });
        } else resolve2({
          type: "not-delivered",
          id,
          message,
          reason: "removed-by-prepare-step"
        });
        return delivered;
      },
      end: (reason) => {
        if (this.state !== "running") return;
        const notDelivered = [
          ...this.taken,
          ...this.pending,
          ...this.queued
        ];
        this.taken = [];
        this.pending = [];
        this.queued = [];
        this.state = "ended";
        for (const { id, message, resolve: resolve2 } of notDelivered) resolve2({
          type: "not-delivered",
          id,
          message,
          reason
        });
      }
    };
  }
};
function isSent({ message, sentMessages }) {
  const content = JSON.stringify(message.content);
  return sentMessages.some((sentMessage) => sentMessage === message || sentMessage.role === "user" && JSON.stringify(sentMessage.content) === content);
}
function startSteeringRun(steering) {
  if (steering == null) return;
  const start = steering[steeringRunStarter];
  if (typeof start !== "function") throw new InvalidArgumentError2({
    parameter: "experimental_steering",
    value: steering,
    message: "The steering object must be created with experimental_createSteering()."
  });
  return start.call(steering);
}
function isStepCount(stepCount) {
  return ({ steps }) => steps.length === stepCount;
}
async function isStopConditionMet({ stopConditions, steps }) {
  return (await Promise.all(stopConditions.map((condition) => condition({ steps })))).some((result) => result);
}
function sumTokenCounts(tokenCount1, tokenCount2) {
  return tokenCount1 == null && tokenCount2 == null ? void 0 : (tokenCount1 ?? 0) + (tokenCount2 ?? 0);
}
function isDeepEqualData(obj1, obj2) {
  if (obj1 === obj2) return true;
  if (obj1 == null || obj2 == null) return false;
  if (typeof obj1 !== "object" && typeof obj2 !== "object") return obj1 === obj2;
  if (obj1.constructor !== obj2.constructor) return false;
  if (obj1 instanceof Date && obj2 instanceof Date) return obj1.getTime() === obj2.getTime();
  if (Array.isArray(obj1)) {
    if (obj1.length !== obj2.length) return false;
    for (let i = 0; i < obj1.length; i++) if (!isDeepEqualData(obj1[i], obj2[i])) return false;
    return true;
  }
  const keys1 = Object.keys(obj1);
  const keys2 = Object.keys(obj2);
  if (keys1.length !== keys2.length) return false;
  for (const key of keys1) {
    if (!keys2.includes(key)) return false;
    if (!isDeepEqualData(obj1[key], obj2[key])) return false;
  }
  return true;
}
async function toResponseMessages({ content: inputContent, tools }) {
  const responseMessages = [];
  const toolCallOrder = /* @__PURE__ */ new Map();
  const content = [];
  for (const part of inputContent) {
    if (part.type === "source") continue;
    if ((part.type === "tool-result" || part.type === "tool-error") && !part.providerExecuted) continue;
    if (part.type === "text" && part.text.length === 0 && part.providerMetadata == null) continue;
    switch (part.type) {
      case "text":
        content.push({
          type: "text",
          text: part.text,
          providerOptions: part.providerMetadata
        });
        break;
      case "custom":
        content.push({
          type: "custom",
          kind: part.kind,
          providerOptions: part.providerMetadata
        });
        break;
      case "reasoning":
        content.push({
          type: "reasoning",
          text: part.text,
          providerOptions: part.providerMetadata
        });
        break;
      case "file":
        content.push({
          type: "file",
          data: part.file.base64,
          mediaType: part.file.mediaType,
          providerOptions: part.providerMetadata
        });
        break;
      case "reasoning-file":
        content.push({
          type: "reasoning-file",
          data: part.file.base64,
          mediaType: part.file.mediaType,
          providerOptions: part.providerMetadata
        });
        break;
      case "tool-call":
        if (!toolCallOrder.has(part.toolCallId)) toolCallOrder.set(part.toolCallId, toolCallOrder.size);
        content.push({
          type: "tool-call",
          toolCallId: part.toolCallId,
          toolName: part.toolName,
          input: part.invalid && typeof part.input !== "object" ? {} : part.input,
          providerExecuted: part.providerExecuted,
          providerOptions: part.providerMetadata
        });
        break;
      case "tool-result": {
        const output = await createToolModelOutput({
          toolCallId: part.toolCallId,
          input: part.input,
          tool: getOwn(tools, part.toolName),
          output: part.output,
          errorMode: "none"
        });
        content.push({
          type: "tool-result",
          toolCallId: part.toolCallId,
          toolName: part.toolName,
          output,
          providerOptions: part.providerMetadata
        });
        break;
      }
      case "tool-error": {
        const output = await createToolModelOutput({
          toolCallId: part.toolCallId,
          input: part.input,
          tool: getOwn(tools, part.toolName),
          output: part.error,
          errorMode: "json"
        });
        content.push({
          type: "tool-result",
          toolCallId: part.toolCallId,
          toolName: part.toolName,
          output,
          providerOptions: part.providerMetadata
        });
        break;
      }
      case "tool-approval-request":
        const inputSchemaInput = getToolCallInputSchemaInput(part.toolCall);
        content.push({
          type: "tool-approval-request",
          approvalId: part.approvalId,
          toolCallId: part.toolCall.toolCallId,
          ...part.reason != null ? { reason: part.reason } : {},
          isAutomatic: part.isAutomatic,
          ...part.signature != null ? { signature: part.signature } : {},
          ...inputSchemaInput != null && !isDeepEqualData(inputSchemaInput.value, part.toolCall.input) ? { inputSchemaInput: inputSchemaInput.value } : {}
        });
    }
  }
  if (content.length > 0) responseMessages.push({
    role: "assistant",
    content
  });
  const toolResultContent = [];
  for (const part of inputContent) {
    if (part.type !== "tool-approval-response" && part.type !== "tool-result" && part.type !== "tool-error") continue;
    if (part.type === "tool-approval-response") {
      toolResultContent.push({
        type: "tool-approval-response",
        approvalId: part.approvalId,
        approved: part.approved,
        reason: part.reason,
        providerExecuted: part.providerExecuted
      });
      if (part.approved === false) toolResultContent.push({
        type: "tool-result",
        toolCallId: part.toolCall.toolCallId,
        toolName: part.toolCall.toolName,
        output: {
          type: "execution-denied",
          reason: part.reason
        }
      });
      continue;
    }
    if (part.providerExecuted) continue;
    const output = await createToolModelOutput({
      toolCallId: part.toolCallId,
      input: part.input,
      tool: getOwn(tools, part.toolName),
      output: part.type === "tool-result" ? part.output : part.error,
      errorMode: part.type === "tool-error" ? "text" : "none"
    });
    toolResultContent.push({
      type: "tool-result",
      toolCallId: part.toolCallId,
      toolName: part.toolName,
      output,
      ...part.providerMetadata != null ? { providerOptions: part.providerMetadata } : {}
    });
  }
  if (toolResultContent.length > 0) responseMessages.push({
    role: "tool",
    content: sortToolResultContentByToolCallOrder({
      toolResultContent,
      toolCallOrder
    })
  });
  return responseMessages;
}
function sortToolResultContentByToolCallOrder({ toolResultContent, toolCallOrder }) {
  const sortedToolResults = toolResultContent.filter((part) => part.type === "tool-result").map((part, index) => ({
    part,
    index
  })).sort((a, b) => {
    const aOrder = toolCallOrder.get(a.part.toolCallId);
    const bOrder = toolCallOrder.get(b.part.toolCallId);
    if (aOrder == null && bOrder == null) return a.index - b.index;
    if (aOrder == null) return 1;
    if (bOrder == null) return -1;
    return aOrder - bOrder || a.index - b.index;
  }).map(({ part }) => part);
  let toolResultIndex = 0;
  return toolResultContent.map((part) => part.type === "tool-result" ? sortedToolResults[toolResultIndex++] : part);
}
var encoder$1 = new TextEncoder();
function canonicalJSON(value) {
  if (value === null || value === void 0) return JSON.stringify(value);
  if (typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map((element) => element === void 0 ? "null" : canonicalJSON(element)).join(",")}]`;
  return `{${Object.keys(value).sort().map((k) => `${JSON.stringify(k)}:${canonicalJSON(value[k])}`).join(",")}}`;
}
function toBase64url(bytes) {
  return convertUint8ArrayToBase64(bytes).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}
async function hashCanonical(value) {
  const digest = await crypto.subtle.digest("SHA-256", encoder$1.encode(canonicalJSON(value)));
  return toBase64url(new Uint8Array(digest));
}
var encoder = new TextEncoder();
function fromBase64url(str) {
  return convertBase64ToUint8Array(str);
}
async function importKey(secret) {
  const keyData = typeof secret === "string" ? encoder.encode(secret) : secret;
  return crypto.subtle.importKey("raw", keyData, {
    name: "HMAC",
    hash: "SHA-256"
  }, false, ["sign", "verify"]);
}
function buildPayload(approvalId, toolCallId, toolName, inputDigest) {
  return encoder.encode(JSON.stringify([
    "ai-sdk-tool-approval-v1",
    approvalId,
    toolCallId,
    toolName,
    inputDigest
  ]));
}
function buildLegacyPayload(approvalId, toolCallId, toolName, inputDigest) {
  return encoder.encode(`${approvalId}
${toolCallId}
${toolName}
${inputDigest}`);
}
async function signToolApproval({ secret, approvalId, toolCallId, toolName, input }) {
  const key = await importKey(secret);
  const payload = buildPayload(approvalId, toolCallId, toolName, await hashCanonical(input));
  const sig = await crypto.subtle.sign("HMAC", key, payload);
  return toBase64url(new Uint8Array(sig));
}
async function verifyToolApprovalSignature({ secret, signature, approvalId, toolCallId, toolName, input }) {
  const key = await importKey(secret);
  const inputDigest = await hashCanonical(input);
  const sigBytes = fromBase64url(signature);
  const payload = buildPayload(approvalId, toolCallId, toolName, inputDigest);
  if (await crypto.subtle.verify("HMAC", key, sigBytes, payload)) return true;
  if (!approvalId.includes("\n") && !toolCallId.includes("\n") && !toolName.includes("\n")) {
    const legacyPayload = buildLegacyPayload(approvalId, toolCallId, toolName, inputDigest);
    return crypto.subtle.verify("HMAC", key, sigBytes, legacyPayload);
  }
  return false;
}
async function maybeSignApproval({ secret, approvalId, toolCallId, toolName, input }) {
  if (secret == null) return void 0;
  return signToolApproval({
    secret,
    approvalId,
    toolCallId,
    toolName,
    input
  });
}
async function validateApprovedToolApprovals({ approvedToolApprovals, tools, toolApproval, messages, toolsContext, runtimeContext, toolApprovalSecret, refineToolInput }) {
  const approved = [];
  const denied = [];
  const invalid = [];
  for (const collectedApproval of approvedToolApprovals) {
    const tool2 = getOwn(tools, collectedApproval.toolCall.toolName);
    const { toolMetadata: _toolMetadata, dynamic: _dynamic, ...toolCallFromHistory } = collectedApproval.toolCall;
    const approval = {
      ...collectedApproval,
      toolCall: {
        ...toolCallFromHistory,
        ...tool2?.metadata != null ? { toolMetadata: tool2.metadata } : {},
        ...tool2?.type === "dynamic" ? { dynamic: true } : {},
        title: tool2?.title
      }
    };
    const { approvalRequest, toolCall } = approval;
    if (toolApprovalSecret != null) {
      if (approvalRequest.signature == null) throw new InvalidToolApprovalSignatureError({
        approvalId: approvalRequest.approvalId,
        toolCallId: toolCall.toolCallId,
        reason: "missing signature"
      });
      if (!await verifyToolApprovalSignature({
        secret: toolApprovalSecret,
        signature: approvalRequest.signature,
        approvalId: approvalRequest.approvalId,
        toolCallId: toolCall.toolCallId,
        toolName: toolCall.toolName,
        input: toolCall.input
      })) throw new InvalidToolApprovalSignatureError({
        approvalId: approvalRequest.approvalId,
        toolCallId: toolCall.toolCallId,
        reason: "invalid signature"
      });
    }
    if (isExecutableTool(tool2) && tool2.inputSchema != null) {
      let validationError;
      try {
        const approvedInput = structuredClone(toolCall.input);
        const hasInputSchemaInput = Object.prototype.hasOwnProperty.call(approvalRequest, "inputSchemaInput");
        const validation = await safeValidateTypes({
          value: structuredClone(hasInputSchemaInput ? approvalRequest.inputSchemaInput : toolCall.input),
          schema: asSchema(tool2.inputSchema)
        });
        if (!validation.success) validationError = validation.error;
        else {
          const revalidatedToolCall = await refineParsedToolCallInput({
            toolCall: {
              ...toolCall,
              input: validation.value
            },
            refineToolInput
          });
          if (!isDeepEqualData(structuredClone(revalidatedToolCall.input), approvedInput)) validationError = /* @__PURE__ */ new Error("Approved tool input does not match the validated schema output.");
        }
      } catch (error) {
        validationError = error;
      }
      if (validationError != null) {
        invalid.push({
          ...approval,
          error: new InvalidToolInputError({
            toolName: toolCall.toolName,
            toolInput: JSON.stringify(toolCall.input),
            cause: validationError
          })
        });
        continue;
      }
    }
    const approvalStatus = await resolveToolApproval({
      tools,
      toolApproval,
      toolCall,
      messages,
      toolsContext,
      runtimeContext
    });
    if (approvalStatus.type === "denied") denied.push({
      ...approval,
      approvalResponse: {
        ...approval.approvalResponse,
        approved: false,
        reason: approvalStatus.reason ?? approval.approvalResponse.reason
      }
    });
    else approved.push(approval);
  }
  return {
    approvedToolApprovals: approved,
    deniedToolApprovals: denied,
    invalidToolApprovals: invalid
  };
}
function prepareToolCallConcurrency(toolCallConcurrency) {
  if (toolCallConcurrency == null) return;
  if (!Number.isInteger(toolCallConcurrency)) throw new InvalidArgumentError2({
    parameter: "toolCallConcurrency",
    value: toolCallConcurrency,
    message: "toolCallConcurrency must be an integer"
  });
  if (toolCallConcurrency < 1) throw new InvalidArgumentError2({
    parameter: "toolCallConcurrency",
    value: toolCallConcurrency,
    message: "toolCallConcurrency must be >= 1"
  });
  return toolCallConcurrency;
}
async function mapWithConcurrency({ items, concurrency, abortSignal, execute }) {
  if (concurrency == null || concurrency >= items.length) return Promise.all(items.map(execute));
  const results = new Array(items.length);
  let nextIndex = 0;
  let stopped = false;
  const worker = async () => {
    while (!stopped) {
      abortSignal?.throwIfAborted();
      const index = nextIndex++;
      if (index >= items.length) return;
      try {
        results[index] = await execute(items[index], index);
      } catch (error) {
        stopped = true;
        throw error;
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, worker));
  return results;
}
var originalGenerateId$4 = createIdGenerator({
  prefix: "aitxt",
  size: 24
});
var originalGenerateCallId$9 = createIdGenerator({
  prefix: "call",
  size: 24
});
async function generateText(options) {
  const steeringRun = startSteeringRun(options.experimental_steering);
  try {
    return await generateTextInternal(options, steeringRun);
  } catch (error) {
    steeringRun?.end(options.abortSignal?.aborted ? "aborted" : "error");
    throw error;
  }
}
async function generateTextInternal({ model: modelArg, tools, toolChoice, instructions, system, prompt, messages, allowSystemInMessages, maxRetries: maxRetriesArg, abortSignal, timeout, headers, stopWhen = isStepCount(1), experimental_sandbox: sandbox, output, toolApproval, experimental_toolCallers, experimental_toolApprovalSecret, experimental_telemetry, telemetry = experimental_telemetry, providerOptions, activeTools, toolOrder, toolCallConcurrency, prepareStep, experimental_repairToolCall, repairToolCall = experimental_repairToolCall, experimental_refineToolInput: refineToolInput, experimental_download: download2, runtimeContext = {}, toolsContext = {}, experimental_include, include = experimental_include, _internal: { generateId: generateId2 = originalGenerateId$4, generateCallId = originalGenerateCallId$9, now: now$4 = now } = {}, onStart, experimental_onStart, onStepStart, experimental_onStepStart, onLanguageModelCallStart, experimental_onLanguageModelCallStart, onLanguageModelCallEnd, experimental_onLanguageModelCallEnd, onToolExecutionStart, onToolExecutionEnd, experimental_onToolCallStart, experimental_onToolCallFinish, onStepEnd, onStepError, onStepFinish, onFinish, onEnd = onFinish, ...settings }, steeringRun) {
  include = {
    requestBody: include?.requestBody ?? false,
    requestMessages: include?.requestMessages ?? false,
    responseBody: include?.responseBody ?? false
  };
  const resolvedToolCallConcurrency = prepareToolCallConcurrency(toolCallConcurrency);
  const model = resolveLanguageModel(modelArg);
  const resolvedToolCallers = resolveToolCallerConfiguration({
    tools,
    toolCallers: experimental_toolCallers
  });
  const prepareToolSearch = createToolSearchState({
    tools,
    toolCallers: resolvedToolCallers
  });
  const stopConditions = asArray(stopWhen);
  const resolvedOnStart = onStart ?? experimental_onStart;
  const resolvedOnStepStart = onStepStart ?? experimental_onStepStart;
  const resolvedOnLanguageModelCallStart = onLanguageModelCallStart ?? experimental_onLanguageModelCallStart;
  const resolvedOnLanguageModelCallEnd = onLanguageModelCallEnd ?? experimental_onLanguageModelCallEnd;
  const resolvedOnToolExecutionStart = onToolExecutionStart ?? experimental_onToolCallStart;
  const resolvedOnToolExecutionEnd = onToolExecutionEnd ?? experimental_onToolCallFinish;
  const resolvedOnStepEnd = onStepEnd ?? onStepFinish;
  const unsupportedTimeoutWarnings = [];
  if (getFirstChunkTimeoutMs(timeout) != null) unsupportedTimeoutWarnings.push({
    type: "unsupported",
    feature: "timeout.firstChunkMs",
    details: "The firstChunkMs timeout is only supported by streaming functions."
  });
  if (getChunkTimeoutMs(timeout) != null) unsupportedTimeoutWarnings.push({
    type: "unsupported",
    feature: "timeout.chunkMs",
    details: "The chunkMs timeout is only supported by streaming functions."
  });
  if (unsupportedTimeoutWarnings.length > 0) logWarnings({
    warnings: unsupportedTimeoutWarnings,
    provider: model.provider,
    model: model.modelId
  });
  const totalTimeoutMs = getTotalTimeoutMs(timeout);
  const stepTimeoutMs = getStepTimeoutMs(timeout);
  const stepAbortController = stepTimeoutMs != null ? new AbortController() : void 0;
  const mergedAbortSignal = mergeAbortSignals(abortSignal, totalTimeoutMs, stepAbortController?.signal);
  const { maxRetries, retry } = prepareRetries({
    maxRetries: maxRetriesArg,
    abortSignal: mergedAbortSignal
  });
  const callSettings = prepareLanguageModelCallOptions(settings);
  const headersWithUserAgent = withUserAgentSuffix(headers ?? {}, `ai/${VERSION3}`);
  const initialPrompt = await standardizePrompt({
    instructions,
    system,
    prompt,
    messages,
    allowSystemInMessages
  });
  const callId = generateCallId();
  const telemetryDispatcher = createRestrictedTelemetryDispatcher$3({
    telemetry,
    includeRuntimeContext: telemetry?.includeRuntimeContext,
    includeToolsContext: telemetry?.includeToolsContext
  });
  const runInTracingChannelSpan = telemetryDispatcher.runInTracingChannelSpan ?? (async ({ execute }) => await execute());
  const generateTextStartEvent = {
    callId,
    operationId: "ai.generateText",
    provider: model.provider,
    modelId: model.modelId,
    instructions: initialPrompt.instructions,
    messages: initialPrompt.messages,
    tools,
    toolChoice,
    activeTools,
    toolOrder,
    maxOutputTokens: callSettings.maxOutputTokens,
    temperature: callSettings.temperature,
    topP: callSettings.topP,
    topK: callSettings.topK,
    presencePenalty: callSettings.presencePenalty,
    frequencyPenalty: callSettings.frequencyPenalty,
    stopSequences: callSettings.stopSequences,
    seed: callSettings.seed,
    reasoning: callSettings.reasoning,
    maxRetries,
    timeout,
    headers: headersWithUserAgent,
    providerOptions,
    output,
    runtimeContext,
    toolsContext
  };
  const executeGenerateText = async () => {
    await notify({
      event: generateTextStartEvent,
      callbacks: [resolvedOnStart, telemetryDispatcher.onStart]
    });
    let openStep;
    try {
      const initialMessages = initialPrompt.messages;
      const initialResponseMessages = [];
      const { approvedToolApprovals, deniedToolApprovals: collectedDeniedToolApprovals } = collectToolApprovals({ messages: initialMessages });
      const { approvedToolApprovals: localApprovedToolApprovals, deniedToolApprovals: revalidationDeniedToolApprovals, invalidToolApprovals } = await validateApprovedToolApprovals({
        approvedToolApprovals: approvedToolApprovals.filter((toolApproval2) => !toolApproval2.toolCall.providerExecuted),
        tools,
        toolApproval,
        messages: initialMessages,
        toolsContext,
        runtimeContext,
        toolApprovalSecret: experimental_toolApprovalSecret,
        refineToolInput
      });
      const deniedToolApprovalsWithoutResults = [...collectedDeniedToolApprovals, ...revalidationDeniedToolApprovals].filter((toolApproval2) => toolApproval2.existingToolResult == null);
      if (deniedToolApprovalsWithoutResults.length > 0 || localApprovedToolApprovals.length > 0 || invalidToolApprovals.length > 0) {
        const toolResults2 = await executeTools({
          toolCalls: localApprovedToolApprovals.map((toolApproval2) => toolApproval2.toolCall),
          tools,
          callId,
          messages: initialMessages,
          abortSignal: mergedAbortSignal,
          timeout,
          experimental_sandbox: sandbox,
          toolsContext,
          onToolExecutionStart: (event) => notify({
            event,
            callbacks: [resolvedOnToolExecutionStart, telemetryDispatcher.onToolExecutionStart]
          }),
          onToolExecutionEnd: (event) => notify({
            event,
            callbacks: [resolvedOnToolExecutionEnd, telemetryDispatcher.onToolExecutionEnd]
          }),
          executeToolInTelemetryContext: telemetryDispatcher.executeTool,
          runInTracingChannelSpan,
          toolCallConcurrency: resolvedToolCallConcurrency
        });
        const toolContent = [];
        for (const result of toolResults2) {
          const output2 = result.output;
          const modelOutput = await createToolModelOutput({
            toolCallId: output2.toolCallId,
            input: output2.input,
            tool: getOwn(tools, output2.toolName),
            output: output2.type === "tool-result" ? output2.output : output2.error,
            errorMode: output2.type === "tool-error" ? "text" : "none"
          });
          toolContent.push({
            type: "tool-result",
            toolCallId: output2.toolCallId,
            toolName: output2.toolName,
            output: modelOutput
          });
        }
        for (const toolApproval2 of invalidToolApprovals) toolContent.push({
          type: "tool-result",
          toolCallId: toolApproval2.toolCall.toolCallId,
          toolName: toolApproval2.toolCall.toolName,
          output: await createToolModelOutput({
            toolCallId: toolApproval2.toolCall.toolCallId,
            input: toolApproval2.toolCall.input,
            tool: getOwn(tools, toolApproval2.toolCall.toolName),
            output: toolApproval2.error,
            errorMode: "text"
          })
        });
        for (const toolApproval2 of deniedToolApprovalsWithoutResults) toolContent.push({
          type: "tool-result",
          toolCallId: toolApproval2.toolCall.toolCallId,
          toolName: toolApproval2.toolCall.toolName,
          output: {
            type: "execution-denied",
            reason: toolApproval2.approvalResponse.reason,
            ...toolApproval2.toolCall.providerExecuted && { providerOptions: { openai: { approvalId: toolApproval2.approvalResponse.approvalId } } }
          }
        });
        initialResponseMessages.push({
          role: "tool",
          content: toolContent
        });
      }
      const callSettings2 = prepareLanguageModelCallOptions(settings);
      let currentModelResponse;
      let clientToolCalls = [];
      let clientToolOutputs = [];
      let toolApprovalResponses = [];
      let deniedToolApprovalResponses = [];
      const steps = [];
      let instructionsForNextStep = initialPrompt.instructions;
      let messagesForNextStep = [...initialMessages, ...initialResponseMessages];
      const pendingDeferredToolCalls = /* @__PURE__ */ new Map();
      let steeringEndReason = "finished";
      const shouldStartNextStep = async () => {
        if (steps[steps.length - 1].finishReason === "interrupted") return false;
        if (clientToolOutputs.length + deniedToolApprovalResponses.length !== clientToolCalls.length) {
          steeringEndReason = "waiting-for-tool-results";
          return false;
        }
        if (clientToolCalls.length === 0 && pendingDeferredToolCalls.size === 0) {
          const isTruncated = steps[steps.length - 1].finishReason === "length" || steps[steps.length - 1].finishReason === "content-filter";
          if (!steeringRun?.hasPendingMessages() && (isTruncated || !steeringRun?.promoteQueuedMessage())) return false;
          if (steps[steps.length - 1].finishReason === "error") {
            steeringEndReason = "error";
            return false;
          }
        }
        if (await isStopConditionMet({
          stopConditions,
          steps
        })) {
          steeringEndReason = "stop-condition";
          return false;
        }
        return true;
      };
      do {
        if (steps.length > 0) mergedAbortSignal?.throwIfAborted();
        const stepTimeoutId = setAbortTimeout({
          abortController: stepAbortController,
          label: "Step",
          timeoutMs: stepTimeoutMs
        });
        const stepNumber = steps.length;
        const steeringMessages = steeringRun?.takeMessages() ?? [];
        if (steeringMessages.length > 0) messagesForNextStep = [...messagesForNextStep, ...steeringMessages];
        try {
          await runInTracingChannelSpan({
            type: "step",
            event: {
              callId,
              stepNumber
            },
            execute: async () => {
              const accumulatedResponseMessages = [...initialResponseMessages, ...steps.flatMap((step) => step.response.messages)];
              const stepInputMessages = messagesForNextStep;
              const prepareStepResult = await prepareStep?.({
                model,
                steps,
                stepNumber: steps.length,
                instructions: instructionsForNextStep,
                initialInstructions: initialPrompt.instructions,
                messages: stepInputMessages,
                initialMessages,
                responseMessages: accumulatedResponseMessages,
                ...steeringMessages.length > 0 ? { experimental_steeringMessages: steeringMessages } : {},
                runtimeContext,
                toolsContext,
                experimental_sandbox: sandbox
              });
              const stepSandbox = prepareStepResult?.experimental_sandbox ?? sandbox;
              const stepModel = resolveLanguageModel(prepareStepResult?.model ?? model);
              const stepInstructions = prepareStepResult?.instructions ?? prepareStepResult?.system ?? instructionsForNextStep;
              runtimeContext = prepareStepResult?.runtimeContext ?? runtimeContext;
              toolsContext = prepareStepResult?.toolsContext ?? toolsContext;
              const stepActiveTools = filterActiveTools({
                tools,
                activeTools: prepareStepResult?.activeTools ?? activeTools
              });
              const { executionTools, modelTools: stepModelTools, toolCallerMessages } = prepareToolsForToolCallers({
                tools: prepareToolSearch(stepActiveTools, {
                  toolsContext,
                  experimental_sandbox: stepSandbox
                }),
                toolCallers: resolvedToolCallers
              });
              const stepToolOrder = prepareStepResult?.toolOrder ?? toolOrder;
              const stepTools = await prepareTools({
                tools: stepModelTools,
                toolOrder: stepToolOrder,
                toolsContext,
                experimental_sandbox: stepSandbox
              });
              const stepToolChoice = prepareToolChoice({ toolChoice: prepareStepResult?.toolChoice ?? toolChoice });
              const stepExecutionTools = stepToolChoice.type === "none" ? void 0 : executionTools;
              const stepMessages = appendToolCallerMessages({
                messages: prepareStepResult?.messages ?? stepInputMessages,
                toolCallerMessages
              });
              const deliveredSteeringMessages = (steeringRun?.resolveTakenMessages({
                stepNumber,
                sentMessages: stepMessages
              }) ?? []).map(({ message }) => message);
              const promptMessages = await convertToLanguageModelPrompt({
                prompt: {
                  instructions: stepInstructions,
                  messages: stepMessages
                },
                supportedUrls: await stepModel.supportedUrls,
                download: download2,
                abortSignal: mergedAbortSignal,
                provider: stepModel.provider.split(".")[0]
              });
              const stepProviderOptions = mergeObjects(providerOptions, prepareStepResult?.providerOptions);
              const stepCallSettings = prepareStepCallSettings({
                callSettings: callSettings2,
                stepSettings: prepareStepResult
              });
              const stepStartEvent = {
                callId,
                provider: stepModel.provider,
                modelId: stepModel.modelId,
                stepNumber,
                instructions: stepInstructions,
                messages: stepMessages,
                tools,
                toolChoice: prepareStepResult?.toolChoice ?? toolChoice,
                activeTools: prepareStepResult?.activeTools ?? activeTools,
                toolOrder: stepToolOrder,
                steps: [...steps],
                providerOptions: stepProviderOptions,
                output,
                runtimeContext,
                promptMessages,
                stepTools,
                stepToolChoice,
                toolsContext
              };
              await notify({
                event: stepStartEvent,
                callbacks: [resolvedOnStepStart, telemetryDispatcher.onStepStart]
              });
              openStep = stepStartEvent;
              const languageModelCallContext = {
                provider: stepModel.provider,
                modelId: stepModel.modelId,
                instructions: stepInstructions,
                messages: stepMessages,
                tools: stepTools,
                ...stepCallSettings
              };
              const languageModelCallStartEvent = {
                callId,
                ...languageModelCallContext
              };
              const stepStartTimestampMs = now$4();
              await notify({
                event: languageModelCallStartEvent,
                callbacks: [resolvedOnLanguageModelCallStart, telemetryDispatcher.onLanguageModelCallStart]
              });
              const executeLanguageModelCallInTelemetryContext = telemetryDispatcher.executeLanguageModelCall ?? (async ({ execute }) => await execute());
              currentModelResponse = await retry(async () => {
                const result = await executeLanguageModelCallInTelemetryContext({
                  ...languageModelCallStartEvent,
                  execute: async () => {
                    const result2 = await stepModel.doGenerate({
                      ...stepCallSettings,
                      tools: stepTools,
                      toolChoice: stepToolChoice,
                      responseFormat: await output?.responseFormat,
                      prompt: promptMessages,
                      providerOptions: stepProviderOptions,
                      abortSignal: mergedAbortSignal,
                      headers: headersWithUserAgent
                    });
                    return {
                      ...result2,
                      ...result2.request && { request: sanitizeRequestMetadata(result2.request) }
                    };
                  }
                });
                return {
                  ...result,
                  response: {
                    id: result.response?.id ?? generateId2(),
                    timestamp: result.response?.timestamp ?? /* @__PURE__ */ new Date(),
                    modelId: result.response?.modelId ?? stepModel.modelId,
                    headers: result.response?.headers,
                    body: result.response?.body
                  }
                };
              });
              const responseTimeMs = now$4() - stepStartTimestampMs;
              const stepUsage = asLanguageModelUsage(currentModelResponse.usage);
              const stepToolCalls = await Promise.all(currentModelResponse.content.filter((part) => part.type === "tool-call").map((toolCall) => parseToolCall({
                toolCall,
                tools: stepModelTools,
                repairToolCall: stepToolChoice.type === "none" ? void 0 : repairToolCall,
                refineToolInput: stepToolChoice.type === "none" ? void 0 : refineToolInput,
                instructions: stepInstructions,
                messages: stepMessages,
                abortSignal: mergedAbortSignal
              })));
              const toolApprovalRequests = {};
              const stepToolApprovalResponses = {};
              const blockedToolCallIds = /* @__PURE__ */ new Set();
              const generatedFileDataCache = /* @__PURE__ */ new WeakMap();
              const modelCallContent = await convertLanguageModelContent({
                content: currentModelResponse.content,
                toolCalls: stepToolCalls,
                toolOutputs: [],
                toolApprovalRequests: [],
                toolApprovalResponses: [],
                tools,
                download: download2,
                abortSignal: mergedAbortSignal,
                generatedFileDataCache
              });
              await notify({
                event: {
                  callId,
                  provider: stepModel.provider,
                  modelId: currentModelResponse.response.modelId,
                  finishReason: currentModelResponse.finishReason.unified,
                  usage: stepUsage,
                  content: modelCallContent,
                  responseId: currentModelResponse.response.id,
                  ...currentModelResponse.request?.url != null ? { request: { url: getRequestOrigin(currentModelResponse.request.url) } } : {},
                  ...currentModelResponse.providerMetadata != null ? { providerMetadata: currentModelResponse.providerMetadata } : {},
                  performance: {
                    responseTimeMs,
                    effectiveOutputTokensPerSecond: calculateTokensPerSecond({
                      tokens: stepUsage.outputTokens,
                      durationMs: responseTimeMs
                    }),
                    outputTokensPerSecond: void 0,
                    inputTokensPerSecond: void 0,
                    effectiveTotalTokensPerSecond: calculateTokensPerSecond({
                      tokens: sumTokenCounts(stepUsage.inputTokens, stepUsage.outputTokens),
                      durationMs: responseTimeMs
                    }),
                    timeToFirstOutputMs: void 0
                  }
                },
                callbacks: [resolvedOnLanguageModelCallEnd, telemetryDispatcher.onLanguageModelCallEnd]
              });
              const enforcedToolChoice = stepToolChoice.type === "auto" ? void 0 : stepToolChoice;
              if (enforcedToolChoice != null && (enforcedToolChoice.type === "none" ? stepToolCalls.length > 0 : currentModelResponse.finishReason.unified !== "interrupted" && !stepToolCalls.some((toolCall) => enforcedToolChoice.type === "required" || toolCall.toolName === enforcedToolChoice.toolName))) throw new ToolChoiceViolationError({
                toolChoice: enforcedToolChoice,
                finishReason: currentModelResponse.finishReason.unified,
                provider: stepModel.provider,
                modelId: stepModel.modelId,
                content: currentModelResponse.content
              });
              for (const toolCall of stepToolCalls) {
                if (toolCall.invalid) continue;
                const tool2 = getOwn(stepExecutionTools, toolCall.toolName);
                if (tool2 == null) continue;
                if (tool2.onInputStart != null || tool2.onInputAvailable != null) {
                  const context = await validateToolContext({
                    toolName: toolCall.toolName,
                    context: getOwn(toolsContext, toolCall.toolName),
                    contextSchema: tool2.contextSchema
                  });
                  if (tool2.onInputStart != null) await tool2.onInputStart({
                    toolCallId: toolCall.toolCallId,
                    messages: stepMessages,
                    abortSignal: mergedAbortSignal,
                    context
                  });
                  if (tool2.onInputAvailable != null) await tool2.onInputAvailable({
                    input: toolCall.input,
                    toolCallId: toolCall.toolCallId,
                    messages: stepMessages,
                    abortSignal: mergedAbortSignal,
                    context
                  });
                }
                const toolApprovalStatus = await resolveToolApproval({
                  tools: stepExecutionTools,
                  toolApproval,
                  toolCall,
                  messages: stepMessages,
                  toolsContext,
                  runtimeContext
                });
                if (toolApprovalStatus.type === "not-applicable") continue;
                const approvalId = generateId2();
                const signature = await maybeSignApproval({
                  secret: experimental_toolApprovalSecret,
                  approvalId,
                  toolCallId: toolCall.toolCallId,
                  toolName: toolCall.toolName,
                  input: toolCall.input
                });
                switch (toolApprovalStatus.type) {
                  case "user-approval":
                    toolApprovalRequests[toolCall.toolCallId] = {
                      type: "tool-approval-request",
                      approvalId,
                      toolCall,
                      ...toolApprovalStatus.reason != null ? { reason: toolApprovalStatus.reason } : {},
                      ...signature != null ? { signature } : {}
                    };
                    blockedToolCallIds.add(toolCall.toolCallId);
                    break;
                  case "approved":
                    toolApprovalRequests[toolCall.toolCallId] = {
                      type: "tool-approval-request",
                      approvalId,
                      toolCall,
                      isAutomatic: true,
                      ...signature != null ? { signature } : {}
                    };
                    stepToolApprovalResponses[toolCall.toolCallId] = {
                      type: "tool-approval-response",
                      approvalId,
                      toolCall,
                      approved: true,
                      reason: toolApprovalStatus.reason,
                      providerExecuted: toolCall.providerExecuted
                    };
                    break;
                  case "denied":
                    toolApprovalRequests[toolCall.toolCallId] = {
                      type: "tool-approval-request",
                      approvalId,
                      toolCall,
                      isAutomatic: true,
                      ...signature != null ? { signature } : {}
                    };
                    stepToolApprovalResponses[toolCall.toolCallId] = {
                      type: "tool-approval-response",
                      approvalId,
                      toolCall,
                      approved: false,
                      reason: toolApprovalStatus.reason,
                      providerExecuted: toolCall.providerExecuted
                    };
                    blockedToolCallIds.add(toolCall.toolCallId);
                }
              }
              const invalidToolCalls = stepToolCalls.filter((toolCall) => toolCall.invalid && toolCall.dynamic && !toolCall.providerExecuted);
              clientToolOutputs = [];
              for (const toolCall of invalidToolCalls) clientToolOutputs.push({
                type: "tool-error",
                toolCallId: toolCall.toolCallId,
                toolName: toolCall.toolName,
                input: toolCall.input,
                error: getErrorMessage(toolCall.error),
                dynamic: true
              });
              clientToolCalls = stepToolCalls.filter((toolCall) => !toolCall.providerExecuted);
              toolApprovalResponses = Object.values(stepToolApprovalResponses);
              deniedToolApprovalResponses = toolApprovalResponses.filter((toolApprovalResponse) => toolApprovalResponse.approved === false);
              const toolExecutionMs = {};
              if (stepExecutionTools != null && isToolExecutionAllowedFinishReason(currentModelResponse.finishReason.unified)) {
                const toolExecutionResults = await executeTools({
                  toolCalls: clientToolCalls.filter((toolCall) => !toolCall.invalid && !blockedToolCallIds.has(toolCall.toolCallId)),
                  tools: stepExecutionTools,
                  callId,
                  messages: stepMessages,
                  abortSignal: mergedAbortSignal,
                  timeout,
                  experimental_sandbox: stepSandbox,
                  toolsContext,
                  onToolExecutionStart: (event) => notify({
                    event,
                    callbacks: [resolvedOnToolExecutionStart, telemetryDispatcher.onToolExecutionStart]
                  }),
                  onToolExecutionEnd: (event) => notify({
                    event,
                    callbacks: [resolvedOnToolExecutionEnd, telemetryDispatcher.onToolExecutionEnd]
                  }),
                  executeToolInTelemetryContext: telemetryDispatcher.executeTool,
                  runInTracingChannelSpan,
                  toolCallConcurrency: resolvedToolCallConcurrency
                });
                for (const result of toolExecutionResults) {
                  toolExecutionMs[result.output.toolCallId] = result.toolExecutionMs;
                  clientToolOutputs.push(result.output);
                }
              }
              const stepTimeMs = now$4() - stepStartTimestampMs;
              const stepPerformance = {
                effectiveOutputTokensPerSecond: calculateTokensPerSecond({
                  tokens: stepUsage.outputTokens,
                  durationMs: responseTimeMs
                }),
                outputTokensPerSecond: void 0,
                inputTokensPerSecond: void 0,
                effectiveTotalTokensPerSecond: calculateTokensPerSecond({
                  tokens: sumTokenCounts(stepUsage.inputTokens, stepUsage.outputTokens),
                  durationMs: responseTimeMs
                }),
                stepTimeMs,
                responseTimeMs,
                toolExecutionMs,
                timeToFirstOutputMs: void 0
              };
              for (const toolCall of stepToolCalls) {
                if (!toolCall.providerExecuted) continue;
                const tool2 = getOwn(stepExecutionTools, toolCall.toolName);
                if (tool2?.type === "provider" && tool2.supportsDeferredResults) {
                  if (!currentModelResponse.content.some((part) => part.type === "tool-result" && part.toolCallId === toolCall.toolCallId)) pendingDeferredToolCalls.set(toolCall.toolCallId, { toolName: toolCall.toolName });
                }
              }
              for (const part of currentModelResponse.content) if (part.type === "tool-result") pendingDeferredToolCalls.delete(part.toolCallId);
              const stepContent = await convertLanguageModelContent({
                content: currentModelResponse.content,
                toolCalls: stepToolCalls,
                toolOutputs: clientToolOutputs,
                toolApprovalRequests: Object.values(toolApprovalRequests),
                toolApprovalResponses,
                tools,
                download: download2,
                abortSignal: mergedAbortSignal,
                generatedFileDataCache
              });
              const stepResponseMessages = await toResponseMessages({
                content: stepContent,
                tools
              });
              const stepRequest = {
                ...currentModelResponse.request,
                body: include.requestBody ? currentModelResponse.request?.body : void 0,
                messages: include.requestMessages ? cloneModelMessages(stepMessages) : void 0
              };
              const stepResponse = {
                ...currentModelResponse.response,
                messages: cloneModelMessages(stepResponseMessages),
                body: include.responseBody ? currentModelResponse.response?.body : void 0
              };
              const currentStepResult = new DefaultStepResult({
                callId,
                stepNumber,
                provider: stepModel.provider,
                modelId: stepModel.modelId,
                runtimeContext,
                content: stepContent,
                finishReason: currentModelResponse.finishReason.unified,
                rawFinishReason: currentModelResponse.finishReason.raw,
                usage: stepUsage,
                performance: stepPerformance,
                warnings: currentModelResponse.warnings,
                providerMetadata: currentModelResponse.providerMetadata,
                request: stepRequest,
                response: stepResponse,
                toolsContext,
                steeringMessages: deliveredSteeringMessages
              });
              logWarnings({
                warnings: currentModelResponse.warnings ?? [],
                provider: stepModel.provider,
                model: stepModel.modelId
              });
              steps.push(currentStepResult);
              instructionsForNextStep = stepInstructions;
              messagesForNextStep = [...stepMessages, ...stepResponseMessages];
              openStep = void 0;
              await notify({
                event: currentStepResult,
                callbacks: [resolvedOnStepEnd, telemetryDispatcher.onStepEnd]
              });
              return currentStepResult;
            }
          });
        } finally {
          if (stepTimeoutId != null) clearTimeout(stepTimeoutId);
        }
      } while (await shouldStartNextStep());
      steeringRun?.end(steeringEndReason);
      const lastStep = steps[steps.length - 1];
      const totalUsage = steps.reduce((totalUsage2, step) => {
        return addLanguageModelUsage(totalUsage2, step.usage);
      }, {
        inputTokens: void 0,
        inputTokenDetails: {
          noCacheTokens: void 0,
          cacheReadTokens: void 0,
          cacheWriteTokens: void 0
        },
        outputTokens: void 0,
        outputTokenDetails: {
          textTokens: void 0,
          reasoningTokens: void 0
        },
        totalTokens: void 0
      });
      const files = steps.flatMap((step) => step.files);
      const sources = steps.flatMap((step) => step.sources);
      const toolCalls = steps.flatMap((step) => step.toolCalls);
      const staticToolCalls = steps.flatMap((step) => step.staticToolCalls);
      const dynamicToolCalls = steps.flatMap((step) => step.dynamicToolCalls);
      const toolResults = steps.flatMap((step) => step.toolResults);
      const staticToolResults = steps.flatMap((step) => step.staticToolResults);
      const dynamicToolResults = steps.flatMap((step) => step.dynamicToolResults);
      const warnings = steps.flatMap((step) => step.warnings ?? []);
      await notify({
        event: {
          callId,
          stepNumber: lastStep.stepNumber,
          model: lastStep.model,
          runtimeContext: lastStep.runtimeContext,
          finishReason: lastStep.finishReason,
          rawFinishReason: lastStep.rawFinishReason,
          usage: totalUsage,
          totalUsage,
          content: steps.flatMap((step) => step.content),
          text: lastStep.text,
          reasoning: lastStep.reasoning,
          reasoningText: lastStep.reasoningText,
          files,
          sources,
          toolCalls,
          staticToolCalls,
          dynamicToolCalls,
          toolResults,
          staticToolResults,
          dynamicToolResults,
          responseMessages: [...initialResponseMessages, ...steps.flatMap((step) => step.response.messages)],
          warnings,
          request: lastStep.request,
          response: lastStep.response,
          providerMetadata: lastStep.providerMetadata,
          steps,
          finalStep: lastStep,
          toolsContext
        },
        callbacks: [onEnd, telemetryDispatcher.onEnd]
      });
      let resolvedOutput;
      if (lastStep.finishReason === "stop" || lastStep.finishReason !== "tool-calls" && lastStep.text.length > 0) {
        const outputSpecification = output ?? text();
        const textForOutput = (await outputSpecification.responseFormat)?.type === "json" ? currentModelResponse.structuredOutputText ?? lastStep.text : lastStep.text;
        resolvedOutput = await outputSpecification.parseCompleteOutput({ text: textForOutput }, {
          response: lastStep.response,
          usage: lastStep.usage,
          finishReason: lastStep.finishReason
        });
      }
      return new DefaultGenerateTextResult({
        initialResponseMessages,
        steps,
        totalUsage,
        output: resolvedOutput
      });
    } catch (error) {
      const wrappedError = wrapGatewayError(error);
      steeringRun?.end(mergedAbortSignal?.aborted ? "aborted" : "error");
      if (openStep != null) await notify({
        event: {
          ...openStep,
          error: wrappedError
        },
        callbacks: [onStepError, telemetryDispatcher.onStepError]
      });
      await telemetryDispatcher.onError?.({
        callId,
        error
      });
      throw wrappedError;
    }
  };
  return await runInTracingChannelSpan({
    type: "generateText",
    event: generateTextStartEvent,
    execute: executeGenerateText
  });
}
async function executeTools({ toolCalls, tools, callId, messages, abortSignal, timeout, experimental_sandbox: sandbox, toolsContext, onToolExecutionStart, onToolExecutionEnd, executeToolInTelemetryContext, runInTracingChannelSpan, toolCallConcurrency }) {
  return (await mapWithConcurrency({
    items: toolCalls,
    concurrency: toolCallConcurrency,
    abortSignal,
    execute: async (toolCall) => await executeToolCall({
      toolCall,
      tools,
      callId,
      messages,
      abortSignal,
      timeout,
      experimental_sandbox: sandbox,
      toolsContext,
      onToolExecutionStart,
      onToolExecutionEnd,
      executeToolInTelemetryContext,
      runInTracingChannelSpan
    })
  })).filter((result) => result != null);
}
var JsonToSseTransformStream = class extends TransformStream {
  constructor() {
    super({
      transform(part, controller) {
        controller.enqueue(`data: ${JSON.stringify(part)}

`);
      },
      flush(controller) {
        controller.enqueue("data: [DONE]\n\n");
      }
    });
  }
};
var z$1 = {
  NEVER,
  array: array2,
  boolean: boolean2,
  custom: custom2,
  discriminatedUnion: discriminatedUnion2,
  enum: _enum,
  extend: extend2,
  int,
  literal: literal2,
  looseObject,
  maximum: _lte,
  minLength: _minLength,
  never,
  nonnegative: _nonnegative,
  number: number2,
  object: object2,
  optional,
  pipe,
  positive: _positive,
  record: record2,
  refine,
  safeParse,
  startsWith: _startsWith,
  string: string2,
  transform,
  union: union2,
  unknown: unknown2
};
var z2 = {
  array,
  boolean,
  custom,
  discriminatedUnion,
  instanceof: _instanceof,
  lazy,
  literal,
  null: _null2,
  number,
  object,
  record,
  string,
  union,
  unknown
};
var jsonValueSchema = z2.lazy(() => z2.union([
  z2.null(),
  z2.string(),
  z2.number(),
  z2.boolean(),
  z2.record(z2.string(), jsonValueSchema.optional()),
  z2.array(jsonValueSchema)
]));
var providerMetadataSchema$1 = z2.record(z2.string(), z2.record(z2.string(), jsonValueSchema.optional()));
var citationSchema = z$1.object({
  source: z$1.discriminatedUnion("sourceType", [z$1.object({
    type: z$1.literal("source"),
    sourceType: z$1.literal("url"),
    id: z$1.string(),
    url: z$1.string(),
    title: z$1.optional(z$1.string()),
    providerMetadata: z$1.optional(providerMetadataSchema$1)
  }), z$1.object({
    type: z$1.literal("source"),
    sourceType: z$1.literal("document"),
    id: z$1.string(),
    mediaType: z$1.string(),
    title: z$1.string(),
    filename: z$1.optional(z$1.string()),
    providerMetadata: z$1.optional(providerMetadataSchema$1)
  })]),
  startIndex: z$1.optional(z$1.number().check(z$1.int()).check(z$1.nonnegative())),
  endIndex: z$1.optional(z$1.number().check(z$1.int()).check(z$1.nonnegative())),
  citedText: z$1.optional(z$1.string())
});
var toolMetadataSchema$1 = z$1.record(z$1.string(), z$1.optional(jsonValueSchema));
var uiMessageChunkSchema = lazySchema(() => zodSchema(z$1.union([
  z$1.looseObject({
    type: z$1.literal("text-start"),
    id: z$1.string(),
    providerMetadata: z$1.optional(providerMetadataSchema$1)
  }),
  z$1.looseObject({
    type: z$1.literal("text-delta"),
    id: z$1.string(),
    delta: z$1.string(),
    providerMetadata: z$1.optional(providerMetadataSchema$1)
  }),
  z$1.looseObject({
    type: z$1.literal("text-end"),
    id: z$1.string(),
    citations: z$1.optional(z$1.array(citationSchema)),
    providerMetadata: z$1.optional(providerMetadataSchema$1)
  }),
  z$1.looseObject({
    type: z$1.literal("error"),
    errorText: z$1.string()
  }),
  z$1.looseObject({
    type: z$1.literal("tool-input-start"),
    toolCallId: z$1.string(),
    toolName: z$1.string(),
    inputEncoding: z$1.optional(z$1.enum(["json", "text"])),
    providerExecuted: z$1.optional(z$1.boolean()),
    providerMetadata: z$1.optional(providerMetadataSchema$1),
    toolMetadata: z$1.optional(toolMetadataSchema$1),
    dynamic: z$1.optional(z$1.boolean()),
    title: z$1.optional(z$1.string())
  }),
  z$1.looseObject({
    type: z$1.literal("tool-input-delta"),
    toolCallId: z$1.string(),
    inputTextDelta: z$1.string()
  }),
  z$1.looseObject({
    type: z$1.literal("tool-input-available"),
    toolCallId: z$1.string(),
    toolName: z$1.string(),
    input: z$1.unknown(),
    providerExecuted: z$1.optional(z$1.boolean()),
    providerMetadata: z$1.optional(providerMetadataSchema$1),
    toolMetadata: z$1.optional(toolMetadataSchema$1),
    dynamic: z$1.optional(z$1.boolean()),
    title: z$1.optional(z$1.string())
  }),
  z$1.looseObject({
    type: z$1.literal("tool-input-error"),
    toolCallId: z$1.string(),
    toolName: z$1.string(),
    input: z$1.unknown(),
    providerExecuted: z$1.optional(z$1.boolean()),
    providerMetadata: z$1.optional(providerMetadataSchema$1),
    toolMetadata: z$1.optional(toolMetadataSchema$1),
    dynamic: z$1.optional(z$1.boolean()),
    errorText: z$1.string(),
    title: z$1.optional(z$1.string())
  }),
  z$1.looseObject({
    type: z$1.literal("tool-approval-request"),
    approvalId: z$1.string(),
    toolCallId: z$1.string(),
    approvalDescriptor: z$1.optional(z$1.unknown()),
    inputSchemaInput: z$1.optional(z$1.unknown()),
    reason: z$1.optional(z$1.string()),
    isAutomatic: z$1.optional(z$1.boolean()),
    signature: z$1.optional(z$1.string())
  }),
  z$1.looseObject({
    type: z$1.literal("tool-approval-response"),
    approvalId: z$1.string(),
    approved: z$1.boolean(),
    reason: z$1.optional(z$1.string()),
    providerExecuted: z$1.optional(z$1.boolean()),
    providerMetadata: z$1.optional(providerMetadataSchema$1)
  }),
  z$1.looseObject({
    type: z$1.literal("tool-output-available"),
    toolCallId: z$1.string(),
    output: z$1.unknown(),
    providerExecuted: z$1.optional(z$1.boolean()),
    providerMetadata: z$1.optional(providerMetadataSchema$1),
    toolMetadata: z$1.optional(toolMetadataSchema$1),
    dynamic: z$1.optional(z$1.boolean()),
    preliminary: z$1.optional(z$1.boolean())
  }),
  z$1.looseObject({
    type: z$1.literal("tool-output-error"),
    toolCallId: z$1.string(),
    errorText: z$1.string(),
    providerExecuted: z$1.optional(z$1.boolean()),
    providerMetadata: z$1.optional(providerMetadataSchema$1),
    toolMetadata: z$1.optional(toolMetadataSchema$1),
    dynamic: z$1.optional(z$1.boolean())
  }),
  z$1.looseObject({
    type: z$1.literal("tool-output-denied"),
    toolCallId: z$1.string()
  }),
  z$1.looseObject({
    type: z$1.literal("reasoning-start"),
    id: z$1.string(),
    providerMetadata: z$1.optional(providerMetadataSchema$1)
  }),
  z$1.looseObject({
    type: z$1.literal("reasoning-delta"),
    id: z$1.string(),
    delta: z$1.string(),
    providerMetadata: z$1.optional(providerMetadataSchema$1)
  }),
  z$1.looseObject({
    type: z$1.literal("reasoning-end"),
    id: z$1.string(),
    providerMetadata: z$1.optional(providerMetadataSchema$1)
  }),
  z$1.looseObject({
    type: z$1.literal("custom"),
    kind: z$1.pipe(z$1.string(), z$1.transform((value) => value)),
    providerMetadata: z$1.optional(providerMetadataSchema$1)
  }),
  z$1.looseObject({
    type: z$1.literal("source-url"),
    sourceId: z$1.string(),
    url: z$1.string(),
    title: z$1.optional(z$1.string()),
    providerMetadata: z$1.optional(providerMetadataSchema$1)
  }),
  z$1.looseObject({
    type: z$1.literal("source-document"),
    sourceId: z$1.string(),
    mediaType: z$1.string(),
    title: z$1.string(),
    filename: z$1.optional(z$1.string()),
    providerMetadata: z$1.optional(providerMetadataSchema$1)
  }),
  z$1.looseObject({
    type: z$1.literal("file"),
    url: z$1.string(),
    mediaType: z$1.string(),
    providerMetadata: z$1.optional(providerMetadataSchema$1)
  }),
  z$1.looseObject({
    type: z$1.literal("reasoning-file"),
    url: z$1.string(),
    mediaType: z$1.string(),
    providerMetadata: z$1.optional(providerMetadataSchema$1)
  }),
  z$1.looseObject({
    type: z$1.literal("steering-message"),
    id: z$1.string(),
    parts: z$1.array(z$1.union([z$1.looseObject({
      type: z$1.literal("text"),
      text: z$1.string(),
      providerMetadata: z$1.optional(providerMetadataSchema$1)
    }), z$1.looseObject({
      type: z$1.literal("file"),
      mediaType: z$1.string(),
      url: z$1.string(),
      filename: z$1.optional(z$1.string()),
      providerReference: z$1.optional(z$1.record(z$1.string(), z$1.string())),
      providerMetadata: z$1.optional(providerMetadataSchema$1)
    })]))
  }),
  z$1.looseObject({
    type: z$1.custom((value) => typeof value === "string" && value.startsWith("data-"), { message: 'Type must start with "data-"' }),
    id: z$1.optional(z$1.string()),
    data: z$1.unknown(),
    transient: z$1.optional(z$1.boolean())
  }),
  z$1.looseObject({ type: z$1.literal("start-step") }),
  z$1.looseObject({ type: z$1.literal("finish-step") }),
  z$1.looseObject({ type: z$1.literal("reset-step") }),
  z$1.looseObject({
    type: z$1.literal("start"),
    messageId: z$1.optional(z$1.string()),
    messageMetadata: z$1.optional(z$1.unknown())
  }),
  z$1.looseObject({
    type: z$1.literal("finish"),
    finishReason: z$1.optional(z$1.enum([
      "stop",
      "length",
      "content-filter",
      "tool-calls",
      "error",
      "interrupted",
      "other"
    ])),
    messageMetadata: z$1.optional(z$1.unknown())
  }),
  z$1.looseObject({
    type: z$1.literal("abort"),
    reason: z$1.optional(z$1.string())
  }),
  z$1.looseObject({
    type: z$1.literal("message-metadata"),
    messageMetadata: z$1.unknown()
  })
])));
function createAsyncIterableStream(source) {
  return asAsyncIterableStream(source.pipeThrough(new TransformStream()));
}
function asAsyncIterableStream(stream) {
  stream[Symbol.asyncIterator] = function() {
    const reader = this.getReader();
    let finished = false;
    async function cleanup(cancelStream) {
      if (finished) return;
      finished = true;
      try {
        if (cancelStream) await reader.cancel?.();
      } finally {
        try {
          reader.releaseLock();
        } catch {
        }
      }
    }
    return {
      /**
      * Reads the next chunk from the stream.
      * @returns A promise resolving to the next IteratorResult.
      */
      async next() {
        if (finished) return {
          done: true,
          value: void 0
        };
        let result;
        try {
          result = await reader.read();
        } catch (error) {
          await cleanup(false);
          throw error;
        }
        const { done, value } = result;
        if (done) {
          await cleanup(true);
          return {
            done: true,
            value: void 0
          };
        }
        return {
          done: false,
          value
        };
      },
      /**
      * May be called on early exit (e.g., break from for-await) or after completion.
      * Ensures the stream is cancelled and resources are released.
      * @returns A promise resolving to a completed IteratorResult.
      */
      async return() {
        await cleanup(true);
        return {
          done: true,
          value: void 0
        };
      },
      /**
      * Called on early exit with error.
      * Ensures the stream is cancelled and resources are released, then rethrows the error.
      * @param err The error to throw.
      * @returns A promise that rejects with the provided error.
      */
      async throw(err) {
        await cleanup(true);
        throw err;
      }
    };
  };
  return stream;
}
function normalizeStreamProviderError(error) {
  if (isError(error) || AISDKError.isInstance(error) || StreamProviderError.isInstance(error)) return error;
  const outer = asRecord(error);
  if (outer == null) return error;
  const providerStreamError = isProviderStreamError(error);
  const details = providerStreamError ? outer : asRecord(asRecord(outer.response)?.error) ?? asRecord(outer.error) ?? outer;
  if (typeof details.message !== "string") return error;
  const type = getString(details.type) ?? getString(outer.type);
  const code = getStringOrNumber(details.code) ?? getStringOrNumber(outer.code);
  const explicitStatusCode = getHttpStatusCode(details.statusCode) ?? getHttpStatusCode(outer.statusCode) ?? getHttpStatusCode(details.status_code) ?? getHttpStatusCode(outer.status_code) ?? getHttpStatusCode(details.status) ?? getHttpStatusCode(outer.status) ?? getHttpStatusCode(details.code) ?? getHttpStatusCode(outer.code);
  const messageMetadata = inferExactMessageMetadata(details.message);
  const statusCode = explicitStatusCode ?? messageMetadata?.statusCode;
  const explicitRetryability = getBoolean(details.isRetryable) ?? getBoolean(outer.isRetryable) ?? getBoolean(details.is_retryable) ?? getBoolean(outer.is_retryable);
  return new StreamProviderError({
    message: details.message,
    type,
    code,
    statusCode,
    isRetryable: explicitRetryability ?? messageMetadata?.isRetryable ?? isRetryableStatusCode(statusCode),
    data: providerStreamError ? error.data : error
  });
}
function inferExactMessageMetadata(message) {
  switch (message.trim().toLowerCase()) {
    case "overloaded":
    case "overloaded error":
    case "model overloaded":
      return {
        statusCode: 503,
        isRetryable: true
      };
    case "internal server error":
      return {
        statusCode: 500,
        isRetryable: true
      };
    case "service unavailable":
      return {
        statusCode: 503,
        isRetryable: true
      };
    default:
      return;
  }
}
function isRetryableStatusCode(statusCode) {
  return statusCode != null && (statusCode === 408 || statusCode === 409 || statusCode === 429 || statusCode >= 500);
}
function asRecord(value) {
  return typeof value === "object" && value != null ? value : void 0;
}
function isError(value) {
  return value instanceof Error || Object.prototype.toString.call(value) === "[object Error]";
}
function getString(value) {
  return typeof value === "string" ? value : void 0;
}
function getStringOrNumber(value) {
  return typeof value === "string" || typeof value === "number" ? value : void 0;
}
function getBoolean(value) {
  return typeof value === "boolean" ? value : void 0;
}
function getHttpStatusCode(value) {
  const statusCode = typeof value === "string" && /^\d{3}$/.test(value) ? Number(value) : value;
  return typeof statusCode === "number" && Number.isInteger(statusCode) && statusCode >= 400 && statusCode <= 599 ? statusCode : void 0;
}
var originalGenerateId$3 = createIdGenerator({
  prefix: "aitxt",
  size: 24
});
var originalGenerateCallId$8 = createIdGenerator({
  prefix: "call",
  size: 24
});
async function streamLanguageModelCall({ model, tools, toolOrder, output, toolChoice, prompt, system, instructions, messages, allowSystemInMessages, download: download2, abortSignal, headers, includeRawChunks, providerOptions, repairToolCall, refineToolInput, executeLanguageModelCallInTelemetryContext = async ({ execute }) => await execute(), callId, toolsContext, experimental_sandbox: sandbox, _internal: { generateId: generateId2 = originalGenerateId$3, generateCallId = originalGenerateCallId$8, now: now$3 = now, collectContent = true } = {}, onStart, onLanguageModelCallStart, onLanguageModelCallEnd, ...callSettings }) {
  const resolvedModel = resolveLanguageModel(model);
  const effectiveCallId = callId ?? generateCallId();
  const standardizedPrompt = await standardizePrompt({
    instructions,
    system,
    prompt,
    messages,
    allowSystemInMessages
  });
  const promptMessages = await convertToLanguageModelPrompt({
    prompt: {
      instructions: standardizedPrompt.instructions,
      messages: standardizedPrompt.messages
    },
    supportedUrls: await resolvedModel.supportedUrls,
    download: download2,
    abortSignal,
    provider: resolvedModel.provider.split(".")[0]
  });
  const stepTools = await prepareTools({
    tools,
    toolOrder,
    toolsContext,
    experimental_sandbox: sandbox
  });
  const stepToolChoice = prepareToolChoice({ toolChoice });
  await notify({
    event: { promptMessages },
    callbacks: onStart
  });
  const languageModelCallStartEvent = {
    callId: effectiveCallId,
    provider: resolvedModel.provider,
    modelId: resolvedModel.modelId,
    instructions: standardizedPrompt.instructions,
    messages: standardizedPrompt.messages,
    tools: stepTools,
    ...callSettings
  };
  await notify({
    event: languageModelCallStartEvent,
    callbacks: onLanguageModelCallStart
  });
  const callStartTimestampMs = now$3();
  const { stream: languageModelStream, response, request } = await executeLanguageModelCallInTelemetryContext({
    ...languageModelCallStartEvent,
    execute: async () => {
      const result = await resolvedModel.doStream({
        ...callSettings,
        tools: stepTools,
        toolChoice: stepToolChoice,
        responseFormat: await output?.responseFormat,
        prompt: promptMessages,
        providerOptions,
        abortSignal,
        headers,
        includeRawChunks
      });
      return {
        ...result,
        ...result.request && { request: sanitizeRequestMetadata(result.request) }
      };
    }
  });
  return {
    stream: createAsyncIterableStream(languageModelStream.pipeThrough(createLanguageModelV4StreamPartToLanguageModelStreamPartTransform({
      tools,
      instructions: standardizedPrompt.instructions,
      messages: standardizedPrompt.messages,
      repairToolCall,
      refineToolInput,
      download: download2,
      abortSignal,
      callId: effectiveCallId,
      provider: resolvedModel.provider,
      modelId: resolvedModel.modelId,
      toolChoice: stepToolChoice,
      generateId: generateId2,
      now: now$3,
      callStartTimestampMs,
      request,
      onLanguageModelCallEnd,
      collectContent
    }))),
    response,
    request
  };
}
function createLanguageModelV4StreamPartToLanguageModelStreamPartTransform({ tools, instructions, messages, repairToolCall, refineToolInput, download: download2, abortSignal, callId, provider, modelId, toolChoice, generateId: generateId2, now: now2, callStartTimestampMs, request, onLanguageModelCallEnd, collectContent }) {
  const toolCallsByToolCallId = /* @__PURE__ */ new Map();
  const modelCallContent = [];
  const rawModelCallContent = [];
  const textPartIndexes = /* @__PURE__ */ new Map();
  const reasoningPartIndexes = /* @__PURE__ */ new Map();
  const rawTextPartIndexes = /* @__PURE__ */ new Map();
  const rawReasoningPartIndexes = /* @__PURE__ */ new Map();
  let responseId = generateId2();
  let responseModelId = modelId;
  let timeToFirstOutputMs;
  let previousOutputChunkTimestampMs;
  const timeBetweenOutputChunksMs = [];
  const withholdToolParts = toolChoice.type === "none";
  return new TransformStream({ async transform(chunk, controller) {
    if (isOutputChunk(chunk)) {
      const outputChunkTimestampMs = now2();
      if (timeToFirstOutputMs == null) timeToFirstOutputMs = outputChunkTimestampMs - callStartTimestampMs;
      else if (previousOutputChunkTimestampMs != null) timeBetweenOutputChunksMs.push(outputChunkTimestampMs - previousOutputChunkTimestampMs);
      previousOutputChunkTimestampMs = outputChunkTimestampMs;
    }
    if (withholdToolParts && (chunk.type === "tool-input-start" || chunk.type === "tool-input-delta" || chunk.type === "tool-input-end")) return;
    switch (chunk.type) {
      case "error":
        controller.enqueue({
          type: "error",
          error: normalizeStreamProviderError(chunk.error)
        });
        break;
      case "text-start":
        upsertTextContentPart({
          enabled: collectContent,
          content: modelCallContent,
          rawContent: rawModelCallContent,
          partIndexes: textPartIndexes,
          rawPartIndexes: rawTextPartIndexes,
          id: chunk.id,
          type: "text",
          providerMetadata: chunk.providerMetadata
        });
        controller.enqueue(chunk);
        break;
      case "text-delta":
        upsertTextContentPart({
          enabled: collectContent,
          content: modelCallContent,
          rawContent: rawModelCallContent,
          partIndexes: textPartIndexes,
          rawPartIndexes: rawTextPartIndexes,
          id: chunk.id,
          type: "text",
          textDelta: chunk.delta,
          providerMetadata: chunk.providerMetadata
        });
        controller.enqueue({
          type: "text-delta",
          id: chunk.id,
          text: chunk.delta,
          providerMetadata: chunk.providerMetadata
        });
        break;
      case "text-end":
        upsertTextContentPart({
          enabled: collectContent,
          content: modelCallContent,
          rawContent: rawModelCallContent,
          partIndexes: textPartIndexes,
          rawPartIndexes: rawTextPartIndexes,
          id: chunk.id,
          type: "text",
          providerMetadata: chunk.providerMetadata
        });
        textPartIndexes.delete(chunk.id);
        rawTextPartIndexes.delete(chunk.id);
        controller.enqueue(chunk);
        break;
      case "reasoning-start":
        upsertTextContentPart({
          enabled: collectContent,
          content: modelCallContent,
          rawContent: rawModelCallContent,
          partIndexes: reasoningPartIndexes,
          rawPartIndexes: rawReasoningPartIndexes,
          id: chunk.id,
          type: "reasoning",
          providerMetadata: chunk.providerMetadata
        });
        controller.enqueue(chunk);
        break;
      case "reasoning-delta":
        upsertTextContentPart({
          enabled: collectContent,
          content: modelCallContent,
          rawContent: rawModelCallContent,
          partIndexes: reasoningPartIndexes,
          rawPartIndexes: rawReasoningPartIndexes,
          id: chunk.id,
          type: "reasoning",
          textDelta: chunk.delta,
          providerMetadata: chunk.providerMetadata
        });
        controller.enqueue({
          type: "reasoning-delta",
          id: chunk.id,
          text: chunk.delta,
          providerMetadata: chunk.providerMetadata
        });
        break;
      case "reasoning-end":
        upsertTextContentPart({
          enabled: collectContent,
          content: modelCallContent,
          rawContent: rawModelCallContent,
          partIndexes: reasoningPartIndexes,
          rawPartIndexes: rawReasoningPartIndexes,
          id: chunk.id,
          type: "reasoning",
          providerMetadata: chunk.providerMetadata
        });
        reasoningPartIndexes.delete(chunk.id);
        rawReasoningPartIndexes.delete(chunk.id);
        controller.enqueue(chunk);
        break;
      case "file":
      case "reasoning-file": {
        const file = new DefaultGeneratedFileWithType({
          data: await resolveGeneratedFileData({
            data: chunk.data,
            download: download2,
            abortSignal
          }),
          mediaType: chunk.mediaType
        });
        if (collectContent) modelCallContent.push({
          type: chunk.type,
          file,
          ...chunk.providerMetadata != null ? { providerMetadata: chunk.providerMetadata } : {}
        });
        if (collectContent) rawModelCallContent.push(chunk);
        controller.enqueue({
          type: chunk.type,
          file,
          providerMetadata: chunk.providerMetadata
        });
        break;
      }
      case "finish": {
        const usage = asLanguageModelUsage(chunk.usage);
        const responseTimeMs = now2() - callStartTimestampMs;
        const performance = {
          responseTimeMs,
          effectiveOutputTokensPerSecond: calculateTokensPerSecond({
            tokens: usage.outputTokens,
            durationMs: responseTimeMs
          }),
          outputTokensPerSecond: timeToFirstOutputMs == null ? void 0 : calculateTokensPerSecond({
            tokens: usage.outputTokens,
            durationMs: responseTimeMs - timeToFirstOutputMs
          }),
          inputTokensPerSecond: timeToFirstOutputMs == null ? void 0 : calculateTokensPerSecond({
            tokens: usage.inputTokens,
            durationMs: timeToFirstOutputMs
          }),
          effectiveTotalTokensPerSecond: calculateTokensPerSecond({
            tokens: sumTokenCounts(usage.inputTokens, usage.outputTokens),
            durationMs: responseTimeMs
          }),
          timeToFirstOutputMs,
          timeBetweenOutputChunksMs: timeBetweenOutputChunksMs.length > 0 ? calculateOutputChunkTimingStats(timeBetweenOutputChunksMs) : void 0
        };
        await notify({
          event: {
            callId,
            provider,
            modelId: responseModelId,
            finishReason: chunk.finishReason.unified,
            usage,
            content: modelCallContent,
            responseId,
            ...request?.url != null ? { request: { url: getRequestOrigin(request.url) } } : {},
            ...chunk.providerMetadata != null ? { providerMetadata: chunk.providerMetadata } : {},
            performance
          },
          callbacks: onLanguageModelCallEnd
        });
        const enforcedToolChoice = toolChoice.type === "auto" ? void 0 : toolChoice;
        const toolChoiceViolationError = enforcedToolChoice != null && (enforcedToolChoice.type === "none" ? toolCallsByToolCallId.size > 0 : chunk.finishReason.unified !== "interrupted" && ![...toolCallsByToolCallId.values()].some((toolCall) => enforcedToolChoice.type === "required" || toolCall.toolName === enforcedToolChoice.toolName)) ? new ToolChoiceViolationError({
          toolChoice: enforcedToolChoice,
          finishReason: chunk.finishReason.unified,
          provider,
          modelId,
          content: rawModelCallContent
        }) : void 0;
        controller.enqueue({
          type: "model-call-end",
          finishReason: toolChoiceViolationError == null ? chunk.finishReason.unified : "error",
          rawFinishReason: chunk.finishReason.raw,
          usage,
          providerMetadata: chunk.providerMetadata,
          performance
        });
        if (toolChoiceViolationError != null) {
          controller.enqueue({
            type: "error",
            error: toolChoiceViolationError
          });
          break;
        }
        break;
      }
      case "tool-call":
        if (collectContent) rawModelCallContent.push(chunk);
        try {
          const toolCall = await parseToolCall({
            toolCall: chunk,
            tools,
            repairToolCall: withholdToolParts ? void 0 : repairToolCall,
            refineToolInput: withholdToolParts ? void 0 : refineToolInput,
            instructions,
            messages,
            abortSignal
          });
          toolCallsByToolCallId.set(toolCall.toolCallId, toolCall);
          if (collectContent) modelCallContent.push(toolCall);
          if (withholdToolParts) break;
          controller.enqueue(toolCall);
          if (toolCall.invalid) {
            if (!toolCall.providerExecuted) controller.enqueue({
              type: "tool-error",
              toolCallId: toolCall.toolCallId,
              toolName: toolCall.toolName,
              input: toolCall.input,
              error: getErrorMessage(toolCall.error),
              dynamic: true,
              title: toolCall.title,
              ...toolCall.toolMetadata != null ? { toolMetadata: toolCall.toolMetadata } : {}
            });
            break;
          }
        } catch (error) {
          controller.enqueue({
            type: "error",
            error
          });
        }
        break;
      case "tool-approval-request": {
        if (collectContent) rawModelCallContent.push(chunk);
        if (withholdToolParts) break;
        const toolCall = toolCallsByToolCallId.get(chunk.toolCallId);
        if (toolCall == null) {
          controller.enqueue({
            type: "error",
            error: new ToolCallNotFoundForApprovalError({
              toolCallId: chunk.toolCallId,
              approvalId: chunk.approvalId
            })
          });
          break;
        }
        const toolApprovalRequest = {
          type: "tool-approval-request",
          approvalId: chunk.approvalId,
          toolCall
        };
        controller.enqueue(toolApprovalRequest);
        if (collectContent) modelCallContent.push(toolApprovalRequest);
        break;
      }
      case "tool-result": {
        if (collectContent) rawModelCallContent.push(chunk);
        const toolName = chunk.toolName;
        const toolCall = toolCallsByToolCallId.get(chunk.toolCallId);
        const toolResultPart = chunk.isError ? {
          type: "tool-error",
          toolCallId: chunk.toolCallId,
          toolName,
          input: toolCall?.input,
          providerExecuted: true,
          error: chunk.result,
          dynamic: chunk.dynamic,
          ...chunk.providerMetadata != null ? { providerMetadata: chunk.providerMetadata } : {},
          ...toolCall?.toolMetadata != null ? { toolMetadata: toolCall.toolMetadata } : {}
        } : {
          type: "tool-result",
          toolCallId: chunk.toolCallId,
          toolName,
          input: toolCall?.input,
          output: chunk.result,
          providerExecuted: true,
          dynamic: chunk.dynamic,
          ...chunk.providerMetadata != null ? { providerMetadata: chunk.providerMetadata } : {},
          ...toolCall?.toolMetadata != null ? { toolMetadata: toolCall.toolMetadata } : {}
        };
        if (!withholdToolParts) controller.enqueue(toolResultPart);
        if (collectContent) modelCallContent.push(toolResultPart);
        break;
      }
      case "tool-input-start": {
        const tool2 = getOwn(tools, chunk.toolName);
        controller.enqueue({
          ...chunk,
          dynamic: chunk.dynamic ?? tool2?.type === "dynamic",
          title: tool2?.title,
          ...tool2?.metadata != null ? { toolMetadata: tool2.metadata } : {}
        });
        break;
      }
      case "stream-start":
        controller.enqueue({
          type: "model-call-start",
          warnings: chunk.warnings
        });
        break;
      case "response-metadata":
        responseId = chunk.id ?? responseId;
        responseModelId = chunk.modelId ?? responseModelId;
        controller.enqueue({
          type: "model-call-response-metadata",
          id: chunk.id,
          timestamp: chunk.timestamp,
          modelId: chunk.modelId
        });
        break;
      default:
        if (chunk.type === "custom" || chunk.type === "source") {
          if (collectContent) modelCallContent.push(chunk);
          if (collectContent) rawModelCallContent.push(chunk);
        }
        controller.enqueue(chunk);
    }
  } });
}
function isOutputChunk(chunk) {
  return chunk.type === "text-delta" && chunk.delta.length > 0 || chunk.type === "reasoning-delta" && chunk.delta.length > 0 || chunk.type === "tool-input-delta" && chunk.delta.length > 0 || chunk.type === "file" || chunk.type === "reasoning-file" || chunk.type === "tool-call";
}
function calculateOutputChunkTimingStats(timingsMs) {
  const sortedTimingsMs = [...timingsMs].sort((a, b) => a - b);
  const sum = timingsMs.reduce((sum2, timingMs) => sum2 + timingMs, 0);
  return {
    min: sortedTimingsMs[0],
    p10: calculateNearestRankPercentile(sortedTimingsMs, 0.1),
    median: calculateNearestRankPercentile(sortedTimingsMs, 0.5),
    avg: sum / timingsMs.length,
    p90: calculateNearestRankPercentile(sortedTimingsMs, 0.9),
    max: sortedTimingsMs[sortedTimingsMs.length - 1]
  };
}
function calculateNearestRankPercentile(sortedValues, percentile) {
  return sortedValues[Math.ceil(percentile * sortedValues.length) - 1];
}
function upsertTextContentPart({ enabled, content, rawContent, partIndexes, rawPartIndexes, id, type, textDelta, providerMetadata }) {
  if (!enabled) return;
  let partIndex = partIndexes.get(id);
  if (partIndex == null) {
    partIndex = content.push({
      type,
      text: "",
      ...providerMetadata != null ? { providerMetadata } : {}
    }) - 1;
    partIndexes.set(id, partIndex);
  }
  let rawPartIndex = rawPartIndexes.get(id);
  if (rawPartIndex == null) {
    rawPartIndex = rawContent.push({
      type,
      text: "",
      ...providerMetadata != null ? { providerMetadata } : {}
    }) - 1;
    rawPartIndexes.set(id, rawPartIndex);
  }
  const part = content[partIndex];
  const rawPart = rawContent[rawPartIndex];
  if (textDelta != null) {
    part.text += textDelta;
    rawPart.text += textDelta;
  }
  if (providerMetadata != null) {
    part.providerMetadata = providerMetadata;
    rawPart.providerMetadata = providerMetadata;
  }
}
var originalGenerateId$2 = createIdGenerator({
  prefix: "aitxt",
  size: 24
});
var originalGenerateCallId$7 = createIdGenerator({
  prefix: "call",
  size: 24
});
function findInvalidJsonValuePath(value, path = [], visited = /* @__PURE__ */ new WeakSet()) {
  switch (typeof value) {
    case "number":
      return Number.isFinite(value) ? void 0 : [...path];
    case "bigint":
    case "symbol":
    case "function":
      return [...path];
    case "object": {
      if (value === null || visited.has(value)) return;
      visited.add(value);
      const keys = Array.isArray(value) ? value.keys() : Object.keys(value);
      for (const key of keys) {
        if (key === "__proto__") continue;
        path.push(key);
        const invalidPath = findInvalidJsonValuePath(value[key], path, visited);
        if (invalidPath != null) return invalidPath;
        path.pop();
      }
      return;
    }
    default:
      return;
  }
}
function withJsonValueCheck(schema, jsonValuePath = []) {
  return z$1.pipe(z$1.unknown().check((context) => {
    let jsonValue = context.value;
    for (const key of jsonValuePath) jsonValue = jsonValue != null && typeof jsonValue === "object" ? jsonValue[key] : void 0;
    const invalidPath = findInvalidJsonValuePath(jsonValue);
    if (invalidPath != null) context.issues.push({
      code: "custom",
      message: "Invalid JSON value. Expected null, a string, a finite number, a boolean, an array, or an object.",
      input: context.value,
      path: [...jsonValuePath, ...invalidPath]
    });
  }), schema);
}
var toolMetadataSchema = withJsonValueCheck(z$1.record(z$1.string(), z$1.optional(jsonValueSchema)));
var providerMetadataSchema = withJsonValueCheck(providerMetadataSchema$1);
var providerReferenceSchema$1 = z$1.record(z$1.string(), z$1.string());
var uiCitationSchema = withJsonValueCheck(citationSchema, ["source", "providerMetadata"]);
function arrayUntilFirstInvalidElement(selectElementSchema) {
  return z$1.pipe(z$1.array(z$1.unknown()), z$1.transform((elements, context) => {
    const validatedElements = [];
    for (const [index, element] of elements.entries()) {
      const result = z$1.safeParse(selectElementSchema(element), element);
      if (!result.success) {
        for (const issue of result.error.issues) context.issues.push({
          ...issue,
          path: [index, ...issue.path]
        });
        return z$1.NEVER;
      }
      validatedElements.push(result.data);
    }
    return validatedElements;
  }));
}
var uiMessagesSchema = lazySchema(() => {
  const approvalRequestedSchema = z$1.object({
    id: z$1.string(),
    approved: z$1.optional(z$1.never()),
    descriptor: z$1.optional(z$1.unknown()),
    requestReason: z$1.optional(z$1.string()),
    reason: z$1.optional(z$1.never()),
    isAutomatic: z$1.optional(z$1.boolean()),
    signature: z$1.optional(z$1.string()),
    inputSchemaInput: z$1.optional(z$1.unknown())
  });
  const approvalRespondedSchema = z$1.extend(approvalRequestedSchema, {
    approved: z$1.boolean(),
    reason: z$1.optional(z$1.string())
  });
  const approvalGrantedSchema = z$1.extend(approvalRespondedSchema, { approved: z$1.literal(true) });
  const approvalDeniedSchema = z$1.extend(approvalRespondedSchema, { approved: z$1.literal(false) });
  const steeringMessagePartSchema = z$1.discriminatedUnion("type", [z$1.object({
    type: z$1.literal("text"),
    text: z$1.string(),
    providerMetadata: z$1.optional(providerMetadataSchema)
  }), z$1.object({
    type: z$1.literal("file"),
    mediaType: z$1.string(),
    filename: z$1.optional(z$1.string()),
    url: z$1.string(),
    providerReference: z$1.optional(providerReferenceSchema$1),
    providerMetadata: z$1.optional(providerMetadataSchema)
  })]);
  const invalidPartTypeMessage = 'Invalid UI message part type. Expected a known part type (for example "text" or "dynamic-tool") or a type starting with "data-" or "tool-".';
  const staticPartSchema = z$1.discriminatedUnion("type", [
    z$1.object({
      type: z$1.literal("text"),
      text: z$1.string(),
      citations: z$1.optional(arrayUntilFirstInvalidElement(() => uiCitationSchema)),
      state: z$1.optional(z$1.enum(["streaming", "done"])),
      providerMetadata: z$1.optional(providerMetadataSchema)
    }),
    z$1.object({
      type: z$1.literal("reasoning"),
      id: z$1.optional(z$1.string()),
      text: z$1.string(),
      state: z$1.optional(z$1.enum(["streaming", "done"])),
      providerMetadata: z$1.optional(providerMetadataSchema)
    }),
    z$1.object({
      type: z$1.literal("custom"),
      kind: z$1.string(),
      providerMetadata: z$1.optional(providerMetadataSchema)
    }),
    z$1.object({
      type: z$1.literal("source-url"),
      sourceId: z$1.string(),
      url: z$1.string(),
      title: z$1.optional(z$1.string()),
      providerMetadata: z$1.optional(providerMetadataSchema)
    }),
    z$1.object({
      type: z$1.literal("source-document"),
      sourceId: z$1.string(),
      mediaType: z$1.string(),
      title: z$1.string(),
      filename: z$1.optional(z$1.string()),
      providerMetadata: z$1.optional(providerMetadataSchema)
    }),
    z$1.object({
      type: z$1.literal("file"),
      mediaType: z$1.string(),
      filename: z$1.optional(z$1.string()),
      url: z$1.string(),
      providerReference: z$1.optional(providerReferenceSchema$1),
      providerMetadata: z$1.optional(providerMetadataSchema)
    }),
    z$1.object({
      type: z$1.literal("reasoning-file"),
      mediaType: z$1.string(),
      url: z$1.string(),
      providerMetadata: z$1.optional(providerMetadataSchema)
    }),
    z$1.object({
      type: z$1.literal("steering-message"),
      id: z$1.string(),
      parts: arrayUntilFirstInvalidElement(() => steeringMessagePartSchema)
    }),
    z$1.object({ type: z$1.literal("step-start") })
  ], { error: (issue) => issue.code === "invalid_union" ? invalidPartTypeMessage : void 0 });
  const dataPartSchema = z$1.object({
    type: z$1.string().check(z$1.startsWith("data-")),
    id: z$1.optional(z$1.string()),
    data: z$1.unknown()
  });
  const dynamicToolPartSchema = z$1.discriminatedUnion("state", [
    z$1.object({
      type: z$1.literal("dynamic-tool"),
      dynamic: z$1.optional(z$1.literal(false)),
      toolName: z$1.string(),
      toolCallId: z$1.string(),
      title: z$1.optional(z$1.string()),
      toolMetadata: z$1.optional(toolMetadataSchema),
      state: z$1.literal("input-streaming"),
      input: z$1.optional(z$1.unknown()),
      rawInput: z$1.optional(z$1.string()),
      inputEncoding: z$1.optional(z$1.enum(["json", "text"])),
      providerExecuted: z$1.optional(z$1.boolean()),
      callProviderMetadata: z$1.optional(providerMetadataSchema),
      output: z$1.optional(z$1.never()),
      errorText: z$1.optional(z$1.never()),
      approval: z$1.optional(z$1.never())
    }),
    z$1.object({
      type: z$1.literal("dynamic-tool"),
      dynamic: z$1.optional(z$1.literal(false)),
      toolName: z$1.string(),
      toolCallId: z$1.string(),
      title: z$1.optional(z$1.string()),
      toolMetadata: z$1.optional(toolMetadataSchema),
      state: z$1.literal("input-available"),
      input: z$1.unknown(),
      providerExecuted: z$1.optional(z$1.boolean()),
      output: z$1.optional(z$1.never()),
      errorText: z$1.optional(z$1.never()),
      callProviderMetadata: z$1.optional(providerMetadataSchema),
      approval: z$1.optional(z$1.never())
    }),
    z$1.object({
      type: z$1.literal("dynamic-tool"),
      dynamic: z$1.optional(z$1.literal(false)),
      toolName: z$1.string(),
      toolCallId: z$1.string(),
      title: z$1.optional(z$1.string()),
      toolMetadata: z$1.optional(toolMetadataSchema),
      state: z$1.literal("approval-requested"),
      input: z$1.unknown(),
      providerExecuted: z$1.optional(z$1.boolean()),
      output: z$1.optional(z$1.never()),
      errorText: z$1.optional(z$1.never()),
      callProviderMetadata: z$1.optional(providerMetadataSchema),
      approval: approvalRequestedSchema
    }),
    z$1.object({
      type: z$1.literal("dynamic-tool"),
      dynamic: z$1.optional(z$1.literal(false)),
      toolName: z$1.string(),
      toolCallId: z$1.string(),
      title: z$1.optional(z$1.string()),
      toolMetadata: z$1.optional(toolMetadataSchema),
      state: z$1.literal("approval-responded"),
      input: z$1.unknown(),
      providerExecuted: z$1.optional(z$1.boolean()),
      output: z$1.optional(z$1.never()),
      errorText: z$1.optional(z$1.never()),
      callProviderMetadata: z$1.optional(providerMetadataSchema),
      approval: approvalRespondedSchema
    }),
    z$1.object({
      type: z$1.literal("dynamic-tool"),
      dynamic: z$1.optional(z$1.literal(false)),
      toolName: z$1.string(),
      toolCallId: z$1.string(),
      title: z$1.optional(z$1.string()),
      toolMetadata: z$1.optional(toolMetadataSchema),
      state: z$1.literal("output-available"),
      input: z$1.unknown(),
      providerExecuted: z$1.optional(z$1.boolean()),
      output: z$1.unknown(),
      errorText: z$1.optional(z$1.never()),
      callProviderMetadata: z$1.optional(providerMetadataSchema),
      resultProviderMetadata: z$1.optional(providerMetadataSchema),
      preliminary: z$1.optional(z$1.boolean()),
      approval: z$1.optional(approvalGrantedSchema)
    }),
    z$1.object({
      type: z$1.literal("dynamic-tool"),
      dynamic: z$1.optional(z$1.literal(false)),
      toolName: z$1.string(),
      toolCallId: z$1.string(),
      title: z$1.optional(z$1.string()),
      toolMetadata: z$1.optional(toolMetadataSchema),
      state: z$1.literal("output-error"),
      input: z$1.optional(z$1.unknown()),
      rawInput: z$1.optional(z$1.unknown()),
      providerExecuted: z$1.optional(z$1.boolean()),
      output: z$1.optional(z$1.never()),
      errorText: z$1.string(),
      callProviderMetadata: z$1.optional(providerMetadataSchema),
      resultProviderMetadata: z$1.optional(providerMetadataSchema),
      approval: z$1.optional(approvalGrantedSchema)
    }),
    z$1.object({
      type: z$1.literal("dynamic-tool"),
      dynamic: z$1.optional(z$1.literal(false)),
      toolName: z$1.string(),
      toolCallId: z$1.string(),
      title: z$1.optional(z$1.string()),
      toolMetadata: z$1.optional(toolMetadataSchema),
      state: z$1.literal("output-denied"),
      input: z$1.unknown(),
      providerExecuted: z$1.optional(z$1.boolean()),
      output: z$1.optional(z$1.never()),
      errorText: z$1.optional(z$1.never()),
      callProviderMetadata: z$1.optional(providerMetadataSchema),
      approval: approvalDeniedSchema
    })
  ]);
  const toolPartSchema = z$1.discriminatedUnion("state", [
    z$1.object({
      type: z$1.string().check(z$1.startsWith("tool-")),
      toolCallId: z$1.string(),
      title: z$1.optional(z$1.string()),
      toolMetadata: z$1.optional(toolMetadataSchema),
      state: z$1.literal("input-streaming"),
      providerExecuted: z$1.optional(z$1.boolean()),
      callProviderMetadata: z$1.optional(providerMetadataSchema),
      input: z$1.optional(z$1.unknown()),
      rawInput: z$1.optional(z$1.string()),
      inputEncoding: z$1.optional(z$1.enum(["json", "text"])),
      output: z$1.optional(z$1.never()),
      errorText: z$1.optional(z$1.never()),
      approval: z$1.optional(z$1.never())
    }),
    z$1.object({
      type: z$1.string().check(z$1.startsWith("tool-")),
      toolCallId: z$1.string(),
      title: z$1.optional(z$1.string()),
      toolMetadata: z$1.optional(toolMetadataSchema),
      state: z$1.literal("input-available"),
      providerExecuted: z$1.optional(z$1.boolean()),
      input: z$1.unknown(),
      output: z$1.optional(z$1.never()),
      errorText: z$1.optional(z$1.never()),
      callProviderMetadata: z$1.optional(providerMetadataSchema),
      approval: z$1.optional(z$1.never())
    }),
    z$1.object({
      type: z$1.string().check(z$1.startsWith("tool-")),
      toolCallId: z$1.string(),
      title: z$1.optional(z$1.string()),
      toolMetadata: z$1.optional(toolMetadataSchema),
      state: z$1.literal("approval-requested"),
      input: z$1.unknown(),
      providerExecuted: z$1.optional(z$1.boolean()),
      output: z$1.optional(z$1.never()),
      errorText: z$1.optional(z$1.never()),
      callProviderMetadata: z$1.optional(providerMetadataSchema),
      approval: approvalRequestedSchema
    }),
    z$1.object({
      type: z$1.string().check(z$1.startsWith("tool-")),
      toolCallId: z$1.string(),
      title: z$1.optional(z$1.string()),
      toolMetadata: z$1.optional(toolMetadataSchema),
      state: z$1.literal("approval-responded"),
      input: z$1.unknown(),
      providerExecuted: z$1.optional(z$1.boolean()),
      output: z$1.optional(z$1.never()),
      errorText: z$1.optional(z$1.never()),
      callProviderMetadata: z$1.optional(providerMetadataSchema),
      approval: approvalRespondedSchema
    }),
    z$1.object({
      type: z$1.string().check(z$1.startsWith("tool-")),
      toolCallId: z$1.string(),
      title: z$1.optional(z$1.string()),
      toolMetadata: z$1.optional(toolMetadataSchema),
      state: z$1.literal("output-available"),
      providerExecuted: z$1.optional(z$1.boolean()),
      input: z$1.unknown(),
      output: z$1.unknown(),
      errorText: z$1.optional(z$1.never()),
      callProviderMetadata: z$1.optional(providerMetadataSchema),
      resultProviderMetadata: z$1.optional(providerMetadataSchema),
      preliminary: z$1.optional(z$1.boolean()),
      approval: z$1.optional(approvalGrantedSchema)
    }),
    z$1.object({
      type: z$1.string().check(z$1.startsWith("tool-")),
      toolCallId: z$1.string(),
      title: z$1.optional(z$1.string()),
      toolMetadata: z$1.optional(toolMetadataSchema),
      state: z$1.literal("output-error"),
      providerExecuted: z$1.optional(z$1.boolean()),
      input: z$1.optional(z$1.unknown()),
      rawInput: z$1.optional(z$1.unknown()),
      output: z$1.optional(z$1.never()),
      errorText: z$1.string(),
      callProviderMetadata: z$1.optional(providerMetadataSchema),
      resultProviderMetadata: z$1.optional(providerMetadataSchema),
      approval: z$1.optional(approvalGrantedSchema)
    }),
    z$1.object({
      type: z$1.string().check(z$1.startsWith("tool-")),
      toolCallId: z$1.string(),
      title: z$1.optional(z$1.string()),
      toolMetadata: z$1.optional(toolMetadataSchema),
      state: z$1.literal("output-denied"),
      providerExecuted: z$1.optional(z$1.boolean()),
      input: z$1.unknown(),
      output: z$1.optional(z$1.never()),
      errorText: z$1.optional(z$1.never()),
      callProviderMetadata: z$1.optional(providerMetadataSchema),
      approval: approvalDeniedSchema
    })
  ]);
  const messageSchema = z$1.object({
    id: z$1.string(),
    role: z$1.enum([
      "system",
      "user",
      "assistant"
    ]),
    metadata: z$1.optional(z$1.unknown()),
    parts: arrayUntilFirstInvalidElement((part) => {
      const type = part?.type;
      if (typeof type === "string") {
        if (type.startsWith("data-")) return dataPartSchema;
        if (type.startsWith("tool-")) return toolPartSchema;
        if (type === "dynamic-tool") return dynamicToolPartSchema;
      }
      return staticPartSchema;
    })
  }).check((context) => {
    const message = context.value;
    if (message.role !== "assistant" && message.parts.length === 0) context.issues.push({
      continue: true,
      origin: "array",
      code: "too_small",
      minimum: 1,
      inclusive: true,
      input: message.parts,
      path: ["parts"],
      message: "Message must contain at least one part"
    });
  });
  return zodSchema(arrayUntilFirstInvalidElement(() => messageSchema).check(z$1.minLength(1, "Messages array must not be empty")));
});
var originalGenerateCallId$6 = createIdGenerator({
  prefix: "call",
  size: 24
});
var originalGenerateCallId$5 = createIdGenerator({
  prefix: "call",
  size: 24
});
var textEncoder = new TextEncoder();
var originalGenerateCallId$4 = createIdGenerator({
  prefix: "call",
  size: 24
});
var originalGenerateId$1 = createIdGenerator({
  prefix: "aiobj",
  size: 24
});
function createDownload(options) {
  const download$1 = ({ url: url2, abortSignal }) => download({
    url: url2,
    maxBytes: options?.maxBytes,
    abortSignal,
    fetch: options?.fetch
  });
  return ((requests) => Array.isArray(requests) ? Promise.all(requests.map((request) => request.isUrlSupportedByModel ? null : download$1(request))) : download$1(requests));
}
var { atob: atob$1 } = globalThis;
var originalGenerateId = createIdGenerator({
  prefix: "aiobj",
  size: 24
});
var originalGenerateCallId$3 = createIdGenerator({
  prefix: "call",
  size: 24
});
var defaultDownload$1 = createDownload();
var fileInlineDataSchema = z2.union([
  z2.string(),
  z2.custom(isUint8Array, { message: "Must be a Uint8Array" }),
  z2.custom(isArrayBuffer, { message: "Must be an ArrayBuffer" }),
  z2.custom(isBuffer, { message: "Must be a Buffer" })
]);
var providerReferenceSchema = z2.record(z2.string(), z2.string());
var textPartSchema = z2.object({
  type: z2.literal("text"),
  text: z2.string(),
  providerOptions: providerMetadataSchema$1.optional()
});
var imagePartSchema = z2.object({
  type: z2.literal("image"),
  image: z2.union([
    fileInlineDataSchema,
    z2.instanceof(URL),
    providerReferenceSchema
  ]),
  mediaType: z2.string().optional(),
  providerOptions: providerMetadataSchema$1.optional()
});
var taggedFileDataSchema = z2.discriminatedUnion("type", [
  z2.object({
    type: z2.literal("data"),
    data: fileInlineDataSchema
  }),
  z2.object({
    type: z2.literal("url"),
    url: z2.instanceof(URL)
  }),
  z2.object({
    type: z2.literal("reference"),
    reference: providerReferenceSchema
  }),
  z2.object({
    type: z2.literal("text"),
    text: z2.string()
  })
]);
var taggedReasoningFileDataSchema = z2.discriminatedUnion("type", [z2.object({
  type: z2.literal("data"),
  data: fileInlineDataSchema
}), z2.object({
  type: z2.literal("url"),
  url: z2.instanceof(URL)
})]);
var filePartSchema = z2.object({
  type: z2.literal("file"),
  data: z2.union([
    taggedFileDataSchema,
    fileInlineDataSchema,
    z2.instanceof(URL),
    providerReferenceSchema
  ]),
  filename: z2.string().optional(),
  mediaType: z2.string(),
  providerOptions: providerMetadataSchema$1.optional()
});
var reasoningPartSchema = z2.object({
  type: z2.literal("reasoning"),
  text: z2.string(),
  providerOptions: providerMetadataSchema$1.optional()
});
var customPartSchema = z2.object({
  type: z2.literal("custom"),
  kind: z2.string().transform((value) => value),
  providerOptions: providerMetadataSchema$1.optional()
});
var reasoningFilePartSchema = z2.object({
  type: z2.literal("reasoning-file"),
  data: z2.union([
    taggedReasoningFileDataSchema,
    fileInlineDataSchema,
    z2.instanceof(URL)
  ]),
  mediaType: z2.string(),
  providerOptions: providerMetadataSchema$1.optional()
});
var toolCallPartSchema = z2.object({
  type: z2.literal("tool-call"),
  toolCallId: z2.string(),
  toolName: z2.string(),
  input: z2.unknown(),
  providerOptions: providerMetadataSchema$1.optional(),
  providerExecuted: z2.boolean().optional()
});
var outputSchema = z2.discriminatedUnion("type", [
  z2.object({
    type: z2.literal("text"),
    value: z2.string(),
    providerOptions: providerMetadataSchema$1.optional()
  }),
  z2.object({
    type: z2.literal("json"),
    value: jsonValueSchema,
    providerOptions: providerMetadataSchema$1.optional()
  }),
  z2.object({
    type: z2.literal("execution-denied"),
    reason: z2.string().optional(),
    providerOptions: providerMetadataSchema$1.optional()
  }),
  z2.object({
    type: z2.literal("error-text"),
    value: z2.string(),
    providerOptions: providerMetadataSchema$1.optional()
  }),
  z2.object({
    type: z2.literal("error-json"),
    value: jsonValueSchema,
    providerOptions: providerMetadataSchema$1.optional()
  }),
  z2.object({
    type: z2.literal("content"),
    value: z2.array(z2.union([
      z2.object({
        type: z2.literal("text"),
        text: z2.string(),
        providerOptions: providerMetadataSchema$1.optional()
      }),
      z2.object({
        type: z2.literal("file"),
        data: taggedFileDataSchema,
        mediaType: z2.string(),
        filename: z2.string().optional(),
        providerOptions: providerMetadataSchema$1.optional()
      }),
      z2.object({
        type: z2.literal("file-data"),
        data: z2.string(),
        mediaType: z2.string(),
        filename: z2.string().optional(),
        providerOptions: providerMetadataSchema$1.optional()
      }),
      z2.object({
        type: z2.literal("file-url"),
        url: z2.string(),
        mediaType: z2.string().optional(),
        providerOptions: providerMetadataSchema$1.optional()
      }),
      z2.object({
        type: z2.literal("file-id"),
        fileId: z2.union([z2.string(), z2.record(z2.string(), z2.string())]),
        providerOptions: providerMetadataSchema$1.optional()
      }),
      z2.object({
        type: z2.literal("file-reference"),
        providerReference: z2.record(z2.string(), z2.string()),
        providerOptions: providerMetadataSchema$1.optional()
      }),
      z2.object({
        type: z2.literal("image-data"),
        data: z2.string(),
        mediaType: z2.string(),
        providerOptions: providerMetadataSchema$1.optional()
      }),
      z2.object({
        type: z2.literal("image-url"),
        url: z2.string(),
        providerOptions: providerMetadataSchema$1.optional()
      }),
      z2.object({
        type: z2.literal("image-file-id"),
        fileId: z2.union([z2.string(), z2.record(z2.string(), z2.string())]),
        providerOptions: providerMetadataSchema$1.optional()
      }),
      z2.object({
        type: z2.literal("image-file-reference"),
        providerReference: z2.record(z2.string(), z2.string()),
        providerOptions: providerMetadataSchema$1.optional()
      }),
      z2.object({
        type: z2.literal("custom"),
        providerOptions: providerMetadataSchema$1.optional()
      })
    ]))
  })
]);
var toolResultPartSchema = z2.object({
  type: z2.literal("tool-result"),
  toolCallId: z2.string(),
  toolName: z2.string(),
  output: outputSchema,
  providerOptions: providerMetadataSchema$1.optional()
});
var toolApprovalRequestSchema = z2.object({
  type: z2.literal("tool-approval-request"),
  approvalId: z2.string(),
  toolCallId: z2.string(),
  reason: z2.string().optional(),
  isAutomatic: z2.boolean().optional(),
  signature: z2.string().optional(),
  inputSchemaInput: z2.unknown().optional()
});
var toolApprovalResponseSchema = z2.object({
  type: z2.literal("tool-approval-response"),
  approvalId: z2.string(),
  approved: z2.boolean(),
  reason: z2.string().optional()
});
var systemModelMessageSchema = z2.object({
  role: z2.literal("system"),
  content: z2.string(),
  providerOptions: providerMetadataSchema$1.optional()
});
var userModelMessageSchema = z2.object({
  role: z2.literal("user"),
  content: z2.union([z2.string(), z2.array(z2.union([
    textPartSchema,
    imagePartSchema,
    filePartSchema
  ]))]),
  providerOptions: providerMetadataSchema$1.optional()
});
var assistantModelMessageSchema = z2.object({
  role: z2.literal("assistant"),
  content: z2.union([z2.string(), z2.array(z2.union([
    textPartSchema,
    customPartSchema,
    filePartSchema,
    reasoningPartSchema,
    reasoningFilePartSchema,
    toolCallPartSchema,
    toolResultPartSchema,
    toolApprovalRequestSchema
  ]))]),
  providerOptions: providerMetadataSchema$1.optional()
});
var toolModelMessageSchema = z2.object({
  role: z2.literal("tool"),
  content: z2.array(z2.union([toolResultPartSchema, toolApprovalResponseSchema])),
  providerOptions: providerMetadataSchema$1.optional()
});
var modelMessageSchema = z2.union([
  systemModelMessageSchema,
  userModelMessageSchema,
  assistantModelMessageSchema,
  toolModelMessageSchema
]);
var setupSchema = z$1.object({
  token: z$1.string().check(z$1.refine((value) => value.trim().length > 0)),
  url: z$1.string().check(z$1.refine((value) => {
    try {
      const url2 = new URL(value);
      return (url2.protocol === "ws:" || url2.protocol === "wss:") && url2.hostname !== "";
    } catch {
      return false;
    }
  })),
  expiresAt: z$1.optional(z$1.number().check(z$1.positive()).check(z$1.maximum(Number.MAX_SAFE_INTEGER))),
  tools: z$1.optional(z$1.array(z$1.object({
    type: z$1.literal("function"),
    name: z$1.string().check(z$1.minLength(1)),
    description: z$1.optional(z$1.string()),
    parameters: z$1.record(z$1.string(), z$1.unknown())
  })))
});
var name4 = "AI_NoSuchProviderError";
var marker4 = `vercel.ai.error.${name4}`;
var symbol4 = Symbol.for(marker4);
var originalGenerateCallId$2 = createIdGenerator({
  prefix: "call",
  size: 24
});
var originalGenerateCallId$1 = createIdGenerator({
  prefix: "call",
  size: 24
});
var defaultDownload = createDownload();
var originalGenerateCallId = createIdGenerator({
  prefix: "call",
  size: 24
});

export {
  AISDKError,
  APICallError,
  getErrorMessage,
  InvalidPromptError,
  InvalidResponseDataError,
  TooManyEmbeddingValuesForCallError,
  UnsupportedFunctionalityError,
  WORKFLOW_SERIALIZE,
  WORKFLOW_DESERIALIZE,
  asArray,
  combineHeaders,
  convertBase64ToUint8Array,
  convertUint8ArrayToBase64,
  isUint8Array,
  isArrayBuffer,
  convertToBase64,
  convertToFormData,
  createLanguageModelResponseMetadata,
  createNullLanguageModelUsage,
  getRuntimeEnvironmentUserAgent,
  withUserAgentSuffix,
  detectMediaType,
  getTopLevelMediaType,
  isFullMediaType,
  cancelResponseBody,
  DownloadError,
  fetchUntrustedUrl,
  DEFAULT_MAX_DOWNLOAD_SIZE,
  readResponseWithSizeLimit,
  downloadBlob,
  filterNullable,
  createIdGenerator,
  generateId,
  getFromApi,
  isBuffer,
  isProviderReference,
  isUrlSupported,
  isCustomReasoning,
  secureJsonParse,
  lazySchema,
  jsonSchema,
  asSchema,
  zodSchema,
  validateTypes,
  safeValidateTypes,
  safeParseJSON,
  parseProviderOptions,
  resolveProviderOptions,
  postJsonToApi,
  postFormDataToApi,
  tool,
  dynamicTool,
  withTelemetryRedaction,
  redactTelemetryValue,
  resolve,
  resolveWith,
  resolveFullMediaType,
  resolveProviderReference,
  retryWithExponentialBackoff,
  createJsonErrorResponseHandler,
  createEventSourceResponseHandler,
  createJsonResponseHandler,
  createBinaryResponseHandler,
  createStatusCodeErrorResponseHandler,
  serializeModelOptions,
  StreamingToolCallTracker,
  withoutTrailingSlash,
  stringifyWithBigIntAndCycles,
  GatewayError,
  gateway,
  InvalidToolInputError,
  NoOutputGeneratedError,
  ToolChoiceViolationError,
  DefaultGeneratedFile,
  output_exports,
  generateText,
  streamLanguageModelCall
};
