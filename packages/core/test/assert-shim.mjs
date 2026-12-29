// Minimal node:assert/strict shim for running the core/mygoui-tsx unit tests
// inside moejs without Node. Implements the synchronous strict assert methods
// used by the suites: ok, equal, strictEqual, deepEqual/deepStrictEqual, match
// and doesNotThrow. Unsupported methods throw an explicit shim error instead
// of silently behaving like undefined.

function formatValue(value, depth = 0, seen = new Set()) {
  if (value === undefined) return "undefined";
  if (value === null) return "null";
  if (typeof value === "string") return JSON.stringify(value);
  if (typeof value === "bigint") return String(value) + "n";
  if (typeof value === "symbol") return String(value);
  if (typeof value === "number") return Object.is(value, -0) ? "-0" : String(value);
  if (typeof value === "boolean") return String(value);
  if (typeof value === "function") return "[Function" + (value.name ? ": " + value.name : "") + "]";
  if (seen.has(value)) return "[Circular]";
  if (depth > 3) return Array.isArray(value) ? "[Array]" : "[Object]";
  seen.add(value);
  try {
    if (value instanceof Error) return value.name + ": " + value.message;
    if (value instanceof Date) return "Date(" + value.toISOString() + ")";
    if (value instanceof RegExp) return String(value);
    if (typeof Map !== "undefined" && value instanceof Map) {
      const parts = [];
      value.forEach((v, k) => parts.push(formatValue(k, depth + 1, seen) + " => " + formatValue(v, depth + 1, seen)));
      return "Map{" + parts.join(", ") + "}";
    }
    if (typeof Set !== "undefined" && value instanceof Set) {
      const parts = [];
      value.forEach((v) => parts.push(formatValue(v, depth + 1, seen)));
      return "Set{" + parts.join(", ") + "}";
    }
    if (typeof ArrayBuffer !== "undefined" && ArrayBuffer.isView(value)) {
      if (typeof DataView !== "undefined" && value instanceof DataView) {
        const bytes = [];
        for (let i = 0; i < value.byteLength; i++) bytes.push(value.getUint8(i));
        return "DataView[" + bytes.join(", ") + "]";
      }
      return value.constructor.name + "[" + Array.prototype.join.call(value, ", ") + "]";
    }
    if (Array.isArray(value)) {
      return "[" + value.map((item) => formatValue(item, depth + 1, seen)).join(", ") + "]";
    }
    const keys = ownEnumerableStringKeys(value);
    const symbols = ownEnumerableSymbolKeys(value);
    const body = keys
      .map((key) => key + ": " + formatValue(value[key], depth + 1, seen))
      .concat(symbols.map((sym) => String(sym) + ": " + formatValue(value[sym], depth + 1, seen)))
      .join(", ");
    return "{" + body + "}";
  } finally {
    seen.delete(value);
  }
}

function fail(message, actual, expected, operator) {
  const details =
    operator === "ok"
      ? "actual: " + formatValue(actual)
      : "expected: " + formatValue(expected) + "\n  actual: " + formatValue(actual);
  const err = new Error((message ? message + "\n  " : "AssertionError: ") + details);
  err.name = "AssertionError";
  err.actual = actual;
  err.expected = expected;
  err.operator = operator;
  throw err;
}

function isObjectLike(value) {
  return typeof value === "object" && value !== null;
}

function ownEnumerableStringKeys(value) {
  return Object.keys(value).sort();
}

function ownEnumerableSymbolKeys(value) {
  if (typeof Object.getOwnPropertySymbols !== "function") return [];
  const symbols = Object.getOwnPropertySymbols(value);
  const out = [];
  for (let i = 0; i < symbols.length; i++) {
    if (Object.prototype.propertyIsEnumerable.call(value, symbols[i])) out.push(symbols[i]);
  }
  return out;
}

function deepEqualInner(actual, expected, pairs) {
  if (Object.is(actual, expected)) return true;
  if (!isObjectLike(actual) || !isObjectLike(expected)) return false;
  if (Object.getPrototypeOf(actual) !== Object.getPrototypeOf(expected)) return false;

  for (let i = 0; i < pairs.length; i++) {
    if (pairs[i][0] === actual && pairs[i][1] === expected) return true;
  }
  pairs.push([actual, expected]);

  if (actual instanceof Date || expected instanceof Date) {
    return actual instanceof Date && expected instanceof Date && Object.is(actual.getTime(), expected.getTime());
  }
  if (actual instanceof RegExp || expected instanceof RegExp) {
    return actual instanceof RegExp && expected instanceof RegExp &&
      actual.source === expected.source && actual.flags === expected.flags;
  }
  if (typeof Map !== "undefined" && (actual instanceof Map || expected instanceof Map)) {
    if (!(actual instanceof Map) || !(expected instanceof Map)) return false;
    if (actual.size !== expected.size) return false;
    const expectedEntries = [];
    expected.forEach((v, k) => expectedEntries.push([k, v]));
    const used = new Array(expectedEntries.length).fill(false);
    let matchedAll = true;
    actual.forEach((actualValue, actualKey) => {
      if (!matchedAll) return;
      let matched = false;
      for (let i = 0; i < expectedEntries.length; i++) {
        if (used[i]) continue;
        const trialPairs = pairs.slice();
        if (
          deepEqualInner(actualKey, expectedEntries[i][0], trialPairs) &&
          deepEqualInner(actualValue, expectedEntries[i][1], trialPairs)
        ) {
          used[i] = true;
          matched = true;
          break;
        }
      }
      if (!matched) matchedAll = false;
    });
    return matchedAll;
  }
  if (typeof Set !== "undefined" && (actual instanceof Set || expected instanceof Set)) {
    if (!(actual instanceof Set) || !(expected instanceof Set)) return false;
    if (actual.size !== expected.size) return false;
    const expectedValues = [];
    expected.forEach((v) => expectedValues.push(v));
    const used = new Array(expectedValues.length).fill(false);
    let matchedAll = true;
    actual.forEach((actualValue) => {
      if (!matchedAll) return;
      let matched = false;
      for (let i = 0; i < expectedValues.length; i++) {
        if (used[i]) continue;
        const trialPairs = pairs.slice();
        if (deepEqualInner(actualValue, expectedValues[i], trialPairs)) {
          used[i] = true;
          matched = true;
          break;
        }
      }
      if (!matched) matchedAll = false;
    });
    return matchedAll;
  }
  if (typeof ArrayBuffer !== "undefined" && (ArrayBuffer.isView(actual) || ArrayBuffer.isView(expected))) {
    if (!ArrayBuffer.isView(actual) || !ArrayBuffer.isView(expected)) return false;
    const actualIsView = typeof DataView !== "undefined" && actual instanceof DataView;
    const expectedIsView = typeof DataView !== "undefined" && expected instanceof DataView;
    if (actualIsView || expectedIsView) {
      if (!actualIsView || !expectedIsView || actual.byteLength !== expected.byteLength) return false;
      for (let i = 0; i < actual.byteLength; i++) {
        if (actual.getUint8(i) !== expected.getUint8(i)) return false;
      }
      return true;
    }
    if (actual.length !== expected.length) return false;
    for (let i = 0; i < actual.length; i++) {
      if (!Object.is(actual[i], expected[i])) return false;
    }
    return true;
  }
  if (typeof ArrayBuffer !== "undefined" && (actual instanceof ArrayBuffer || expected instanceof ArrayBuffer)) {
    if (!(actual instanceof ArrayBuffer) || !(expected instanceof ArrayBuffer)) return false;
    if (actual.byteLength !== expected.byteLength) return false;
    const a = new Uint8Array(actual);
    const e = new Uint8Array(expected);
    for (let i = 0; i < a.length; i++) {
      if (a[i] !== e[i]) return false;
    }
    return true;
  }
  if (actual instanceof Error || expected instanceof Error) {
    if (!(actual instanceof Error) || !(expected instanceof Error)) return false;
    if (actual.name !== expected.name || actual.message !== expected.message) return false;
    const actualHasCause = Object.prototype.hasOwnProperty.call(actual, "cause");
    const expectedHasCause = Object.prototype.hasOwnProperty.call(expected, "cause");
    if (actualHasCause !== expectedHasCause) return false;
    if (actualHasCause && !deepEqualInner(actual.cause, expected.cause, pairs)) return false;
  }
  const actualIsArray = Array.isArray(actual);
  const expectedIsArray = Array.isArray(expected);
  if (actualIsArray !== expectedIsArray) return false;
  if (actualIsArray) {
    if (actual.length !== expected.length) return false;
    for (let i = 0; i < actual.length; i++) {
      if (!deepEqualInner(actual[i], expected[i], pairs)) return false;
    }
    return true;
  }

  const actualKeys = ownEnumerableStringKeys(actual);
  const expectedKeys = ownEnumerableStringKeys(expected);
  if (actualKeys.length !== expectedKeys.length) return false;
  for (let i = 0; i < actualKeys.length; i++) {
    if (actualKeys[i] !== expectedKeys[i]) return false;
  }
  for (let i = 0; i < actualKeys.length; i++) {
    const key = actualKeys[i];
    if (!deepEqualInner(actual[key], expected[key], pairs)) return false;
  }
  const actualSymbols = ownEnumerableSymbolKeys(actual);
  const expectedSymbols = ownEnumerableSymbolKeys(expected);
  if (actualSymbols.length !== expectedSymbols.length) return false;
  for (let i = 0; i < actualSymbols.length; i++) {
    const sym = actualSymbols[i];
    let found = false;
    for (let j = 0; j < expectedSymbols.length; j++) {
      if (expectedSymbols[j] === sym) {
        found = true;
        break;
      }
    }
    if (!found) return false;
    if (!deepEqualInner(actual[sym], expected[sym], pairs)) return false;
  }
  return true;
}

function deepEqual(actual, expected, message) {
  if (!deepEqualInner(actual, expected, [])) {
    fail(message, actual, expected, "deepEqual");
  }
}

function unsupportedAssertion(prop) {
  throw new Error(
    'assert-shim: unsupported assertion "' + String(prop) +
    '" (supported: ok, equal, strictEqual, deepEqual, deepStrictEqual, match, doesNotThrow)'
  );
}

const assertMethods = {
  ok(value, message) {
    if (!value) fail(message, value, true, "ok");
  },
  equal(actual, expected, message) {
    if (!Object.is(actual, expected)) fail(message, actual, expected, "strictEqual");
  },
  strictEqual(actual, expected, message) {
    if (!Object.is(actual, expected)) fail(message, actual, expected, "strictEqual");
  },
  deepEqual,
  deepStrictEqual: deepEqual,
  match(string, regexp, message) {
    if (!(regexp instanceof RegExp)) {
      throw new TypeError("The \"regexp\" argument must be an instance of RegExp");
    }
    const text = String(string);
    regexp.lastIndex = 0;
    if (!regexp.test(text)) fail(message, text, regexp, "match");
  },
  doesNotThrow(fn, error, message) {
    if (typeof error === "string") {
      message = error;
      error = undefined;
    }
    if (typeof fn !== "function") {
      throw new TypeError("The \"fn\" argument must be of type function");
    }
    if (fn.constructor && fn.constructor.name === "AsyncFunction") {
      fail("assert-shim: doesNotThrow does not support async functions", fn, undefined, "doesNotThrow");
    }
    try {
      const result = fn();
      if (
        result !== null &&
        (typeof result === "object" || typeof result === "function") &&
        typeof result.then === "function"
      ) {
        fail("assert-shim: doesNotThrow does not support returned promises; await the promise explicitly", result, undefined, "doesNotThrow");
      }
    } catch (thrown) {
      if (thrown && thrown.name === "AssertionError" && thrown.operator === "doesNotThrow") throw thrown;
      if (error !== undefined) {
        let matched = false;
        if (error instanceof RegExp) {
          error.lastIndex = 0;
          matched = error.test(String(thrown && thrown.message !== undefined ? thrown.message : thrown));
        } else if (typeof error === "function") {
          matched = thrown instanceof error;
        } else {
          matched = true;
        }
        if (!matched) throw thrown;
      }
      fail(message, thrown, undefined, "doesNotThrow");
    }
  },
};

const assert = new Proxy(assertMethods, {
  get(target, prop, receiver) {
    if (typeof prop === "symbol") return target[prop];
    if (Object.prototype.hasOwnProperty.call(target, prop)) return target[prop];
    if (prop === "__esModule") return undefined;
    if (prop === "default") return receiver;
    if (prop === "then" || prop === "toJSON") return undefined;
    return unsupportedAssertion(prop);
  },
});

export default assert;
