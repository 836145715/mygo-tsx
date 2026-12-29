// Minimal node:assert/strict shim for running the core/mygoui-tsx unit tests
// inside moejs without Node. Implements the strict assert methods used by the
// suites: ok, equal, strictEqual, deepEqual, match and doesNotThrow.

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
    if (Array.isArray(value)) {
      return "[" + value.map((item) => formatValue(item, depth + 1, seen)).join(", ") + "]";
    }
    const keys = Object.keys(value);
    const body = keys
      .map((key) => key + ": " + formatValue(value[key], depth + 1, seen))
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

function deepEqualInner(actual, expected, pairs) {
  if (Object.is(actual, expected)) return true;
  if (!isObjectLike(actual) || !isObjectLike(expected)) return false;
  if (Object.getPrototypeOf(actual) !== Object.getPrototypeOf(expected)) return false;

  for (const [a, b] of pairs) {
    if (a === actual && b === expected) return true;
  }
  pairs.push([actual, expected]);

  if (actual instanceof Date || expected instanceof Date) {
    return actual instanceof Date && expected instanceof Date && Object.is(actual.getTime(), expected.getTime());
  }
  if (actual instanceof RegExp || expected instanceof RegExp) {
    return actual instanceof RegExp && expected instanceof RegExp && String(actual) === String(expected);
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

  const actualKeys = Object.keys(actual).sort();
  const expectedKeys = Object.keys(expected).sort();
  if (actualKeys.length !== expectedKeys.length) return false;
  for (let i = 0; i < actualKeys.length; i++) {
    if (actualKeys[i] !== expectedKeys[i]) return false;
  }
  for (const key of actualKeys) {
    if (!deepEqualInner(actual[key], expected[key], pairs)) return false;
  }
  return true;
}

function deepEqual(actual, expected, message) {
  if (!deepEqualInner(actual, expected, [])) {
    fail(message, actual, expected, "deepEqual");
  }
}

const assert = {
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
    try {
      fn();
    } catch (thrown) {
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

export default assert;
