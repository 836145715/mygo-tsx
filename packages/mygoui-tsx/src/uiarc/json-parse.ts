// JSON document parsing, tree construction, search and copy helpers for
// UIArcJsonViewer. Parsed string input preserves exact number lexemes and
// rejects trailing data like the reference decoder.

import { mixOklab, type Tokens } from "../theme";

export type JsonNodeKind = "object" | "array" | "string" | "number" | "boolean" | "null";

export interface JsonNode {
  path: string;
  key: string;
  index: number;
  level: number;
  kind: JsonNodeKind;
  value: unknown;
  /** Exact number lexeme for parsed string input (undefined for JS numbers). */
  numberRaw?: string;
  displayValue: string;
  childCount: number;
  children: JsonNode[];
}

export interface JsonSearchResult {
  needle: string;
  ancestors: Set<string>;
  matches: JsonNode[];
}

export interface JsonVisibleRow {
  node: JsonNode;
  open: boolean;
}

export const MAX_JSON_DEPTH = 64;

type ParsedValue =
  | { kind: "object"; entries: Array<{ key: string; value: ParsedValue }> }
  | { kind: "array"; items: ParsedValue[] }
  | { kind: "string"; value: string }
  | { kind: "number"; raw: string }
  | { kind: "boolean"; value: boolean }
  | { kind: "null"; display?: string };

class JsonParseError extends Error {}

class JsonParser {
  private i = 0;
  constructor(private readonly src: string) {}

  parseDocument(): ParsedValue {
    this.skipWs();
    const value = this.parseValue();
    this.skipWs();
    if (this.i < this.src.length) {
      throw new JsonParseError(
        `unexpected data after JSON value at byte ${this.i}`
      );
    }
    return value;
  }

  private skipWs(): void {
    while (this.i < this.src.length) {
      const c = this.src[this.i];
      if (c === " " || c === "\t" || c === "\n" || c === "\r") this.i++;
      else break;
    }
  }

  private parseValue(): ParsedValue {
    this.skipWs();
    if (this.i >= this.src.length) throw new JsonParseError("unexpected end of JSON input");
    const c = this.src[this.i];
    if (c === "{") return this.parseObject();
    if (c === "[") return this.parseArray();
    if (c === '"') return { kind: "string", value: this.parseString() };
    if (c === "t") {
      this.expect("true");
      return { kind: "boolean", value: true };
    }
    if (c === "f") {
      this.expect("false");
      return { kind: "boolean", value: false };
    }
    if (c === "n") {
      this.expect("null");
      return { kind: "null" };
    }
    if (c === "-" || (c >= "0" && c <= "9")) return this.parseNumber();
    throw new JsonParseError(`invalid character '${c}' looking for beginning of value`);
  }

  private expect(word: string): void {
    if (!this.src.startsWith(word, this.i)) {
      throw new JsonParseError(`invalid character '${this.src[this.i] || ""}' looking for beginning of value`);
    }
    this.i += word.length;
  }

  private parseString(): string {
    const start = this.i;
    if (this.src[this.i] !== '"') throw new JsonParseError("expected string");
    this.i++;
    while (this.i < this.src.length) {
      const c = this.src[this.i];
      if (c === '"') {
        this.i++;
        const slice = this.src.slice(start, this.i);
        try {
          return JSON.parse(slice) as string;
        } catch (_) {
          throw new JsonParseError("invalid string escape");
        }
      }
      if (c === "\\") {
        const esc = this.src[this.i + 1];
        if (esc === "u") {
          const hex = this.src.slice(this.i + 2, this.i + 6);
          if (!/^[0-9a-fA-F]{4}$/.test(hex)) throw new JsonParseError("invalid unicode escape");
          this.i += 6;
          continue;
        }
        if (!'"\\/bfnrt'.includes(esc || "")) {
          throw new JsonParseError(`invalid escape character '${esc || ""}'`);
        }
        this.i += 2;
        continue;
      }
      if (c.charCodeAt(0) < 0x20) throw new JsonParseError("invalid control character in string");
      this.i++;
    }
    throw new JsonParseError("unexpected end of JSON input");
  }

  private parseNumber(): ParsedValue {
    const rest = this.src.slice(this.i);
    const m = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/.exec(rest);
    if (!m) throw new JsonParseError("invalid number literal");
    const raw = m[0];
    this.i += raw.length;
    return { kind: "number", raw };
  }

  private parseArray(): ParsedValue {
    this.i++; // [
    const items: ParsedValue[] = [];
    this.skipWs();
    if (this.src[this.i] === "]") {
      this.i++;
      return { kind: "array", items };
    }
    for (;;) {
      items.push(this.parseValue());
      this.skipWs();
      const c = this.src[this.i];
      if (c === ",") {
        this.i++;
        continue;
      }
      if (c === "]") {
        this.i++;
        return { kind: "array", items };
      }
      throw new JsonParseError("unexpected end of JSON array");
    }
  }

  private parseObject(): ParsedValue {
    this.i++; // {
    const map = new Map<string, ParsedValue>();
    this.skipWs();
    if (this.src[this.i] === "}") {
      this.i++;
      return { kind: "object", entries: [] };
    }
    for (;;) {
      this.skipWs();
      if (this.src[this.i] !== '"') throw new JsonParseError("expected object key string");
      const key = this.parseString();
      this.skipWs();
      if (this.src[this.i] !== ":") throw new JsonParseError("expected ':' after object key");
      this.i++;
      const value = this.parseValue();
      map.set(key, value);
      this.skipWs();
      const c = this.src[this.i];
      if (c === ",") {
        this.i++;
        continue;
      }
      if (c === "}") {
        this.i++;
        const entries = Array.from(map.entries())
          .sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
          .map(([key, value]) => ({ key, value }));
        return { kind: "object", entries };
      }
      throw new JsonParseError("unexpected end of JSON object");
    }
  }
}

function parseRawJson(raw: string): ParsedValue {
  return new JsonParser(raw).parseDocument();
}

function snapshotValue(value: unknown, active: Set<object>, depth: number): ParsedValue {
  if (value === null || value === undefined) return { kind: "null" };
  if (typeof value === "string") return { kind: "string", value };
  if (typeof value === "boolean") return { kind: "boolean", value };
  if (typeof value === "number") {
    if (!Number.isFinite(value)) return { kind: "null", display: "null" };
    return { kind: "number", raw: String(value) };
  }
  if (typeof value === "bigint") return { kind: "number", raw: value.toString() };
  if (typeof value !== "object") return { kind: "null", display: "null" };
  if (depth >= MAX_JSON_DEPTH) return { kind: "null", display: "[Max depth]" };
  if (active.has(value as object)) return { kind: "null", display: "[Circular]" };
  active.add(value as object);
  try {
    if (Array.isArray(value)) {
      return {
        kind: "array",
        items: value.map((item) =>
          item === undefined || typeof item === "function" || typeof item === "symbol"
            ? { kind: "null" }
            : snapshotValue(item, active, depth + 1)
        ),
      };
    }
    const entries: Array<{ key: string; value: ParsedValue }> = [];
    const keys = Object.keys(value as Record<string, unknown>).sort();
    for (const key of keys) {
      const item = (value as Record<string, unknown>)[key];
      if (item === undefined || typeof item === "function" || typeof item === "symbol") continue;
      entries.push({ key, value: snapshotValue(item, active, depth + 1) });
    }
    return { kind: "object", entries };
  } finally {
    active.delete(value as object);
  }
}

function isJsonIdent(key: string): boolean {
  if (key === "") return false;
  for (let i = 0; i < key.length; i++) {
    const c = key.charCodeAt(i);
    const isLetter =
      (c >= 97 && c <= 122) ||
      (c >= 65 && c <= 90) ||
      c === 95 ||
      c === 36 ||
      c > 127;
    const isDigit = c >= 48 && c <= 57;
    if (i === 0 && !isLetter) return false;
    if (!isLetter && !isDigit) return false;
  }
  return true;
}

function childJsonPath(parent: string, key: string, index: number): string {
  if (index >= 0) return parent + "[" + String(index) + "]";
  if (isJsonIdent(key)) return parent + "." + key;
  return parent + "[" + JSON.stringify(key) + "]";
}

export function formatJsonSummary(kind: JsonNodeKind, count: number): string {
  if (kind === "array") {
    return count === 1 ? "[1 item]" : `[${count} items]`;
  }
  return count === 1 ? "{1 key}" : `{${count} keys}`;
}

function buildJsonTree(
  value: ParsedValue,
  path: string,
  key: string,
  index: number,
  level: number
): JsonNode {
  const node: JsonNode = {
    path,
    key,
    index,
    level,
    kind: "null",
    value: null,
    displayValue: "null",
    childCount: 0,
    children: [],
  };
  switch (value.kind) {
    case "null":
      node.kind = "null";
      node.displayValue = value.display || "null";
      break;
    case "boolean":
      node.kind = "boolean";
      node.value = value.value;
      node.displayValue = value.value ? "true" : "false";
      break;
    case "string":
      node.kind = "string";
      node.value = value.value;
      node.displayValue = `"${value.value}"`;
      break;
    case "number":
      node.kind = "number";
      node.value = value.raw;
      node.numberRaw = value.raw;
      node.displayValue = value.raw;
      break;
    case "array":
      if (level >= MAX_JSON_DEPTH) {
        node.kind = "null";
        node.displayValue = "[Max depth]";
        break;
      }
      node.kind = "array";
      node.childCount = value.items.length;
      node.displayValue = formatJsonSummary("array", value.items.length);
      node.children = value.items.map((item, i) =>
        buildJsonTree(item, childJsonPath(path, "", i), "", i, level + 1)
      );
      break;
    case "object":
      if (level >= MAX_JSON_DEPTH) {
        node.kind = "null";
        node.displayValue = "[Max depth]";
        break;
      }
      node.kind = "object";
      node.childCount = value.entries.length;
      node.displayValue = formatJsonSummary("object", value.entries.length);
      node.children = value.entries.map((entry) =>
        buildJsonTree(entry.value, childJsonPath(path, entry.key, -1), entry.key, -1, level + 1)
      );
      break;
  }
  return node;
}

export interface BuiltJsonTree {
  root: JsonNode;
  ok: true;
}

export interface JsonParseFailure {
  ok: false;
  error: string;
}

/**
 * Normalize string/object input into a JSON tree rooted at `rootName`.
 * Strings are parsed strictly; objects are snapshotted with cycle detection.
 */
export function buildJsonDocument(
  input: unknown,
  rootName = "root"
): BuiltJsonTree | JsonParseFailure {
  let parsed: ParsedValue;
  try {
    if (typeof input === "string") {
      parsed = parseRawJson(input);
    } else {
      parsed = snapshotValue(input, new Set<object>(), 0);
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { ok: false, error: message };
  }
  return {
    ok: true,
    root: buildJsonTree(parsed, rootName, rootName, -1, 0),
  };
}

export function collectBranchesToDepth(node: JsonNode | null, depth: number, out: Set<string>): void {
  if (!node || (node.kind !== "object" && node.kind !== "array")) return;
  if (node.level < depth) {
    out.add(node.path);
    for (const child of node.children) collectBranchesToDepth(child, depth, out);
  }
}

export function collectAllBranches(node: JsonNode | null, out: Set<string>): void {
  if (!node || (node.kind !== "object" && node.kind !== "array")) return;
  out.add(node.path);
  for (const child of node.children) collectAllBranches(child, out);
}

function searchJsonTree(
  node: JsonNode | null,
  needle: string,
  ancestors: Set<string>,
  matches: JsonNode[]
): boolean {
  if (!node) return false;
  let hit = false;
  if (node.key !== "" && node.key.toLowerCase().includes(needle)) hit = true;
  if (
    node.kind !== "object" &&
    node.kind !== "array" &&
    node.displayValue.toLowerCase().includes(needle)
  ) {
    hit = true;
  }
  if (hit) matches.push(node);
  let childHit = false;
  for (const child of node.children) {
    if (searchJsonTree(child, needle, ancestors, matches)) childHit = true;
  }
  if (childHit) ancestors.add(node.path);
  return hit || childHit;
}

export function searchJsonDocument(root: JsonNode, rawQuery: string): JsonSearchResult {
  const needle = rawQuery.trim().toLowerCase();
  if (needle === "") {
    return { needle: "", ancestors: new Set<string>(), matches: [] };
  }
  const ancestors = new Set<string>();
  const matches: JsonNode[] = [];
  searchJsonTree(root, needle, ancestors, matches);
  return { needle, ancestors, matches };
}

export function isJsonAncestor(ancestor: string, path: string): boolean {
  if (ancestor === path) return true;
  return path.startsWith(ancestor + ".") || path.startsWith(ancestor + "[");
}

export function jsonNodeTypeName(kind: JsonNodeKind): string {
  switch (kind) {
    case "object":
      return "object";
    case "array":
      return "array";
    case "string":
      return "string";
    case "number":
      return "number";
    case "boolean":
      return "boolean";
    default:
      return "null";
  }
}

function prettyJson(node: JsonNode, indent: number): string {
  const pad = " ".repeat(indent);
  const childPad = " ".repeat(indent + 2);
  switch (node.kind) {
    case "string":
      return JSON.stringify(String(node.value));
    case "number":
      return node.numberRaw !== undefined ? node.numberRaw : String(node.value);
    case "boolean":
      return node.displayValue;
    case "null":
      return node.displayValue === "[Circular]" || node.displayValue === "[Max depth]"
        ? "null"
        : "null";
    case "array": {
      if (node.children.length === 0) return "[]";
      const items = node.children.map((child) => childPad + prettyJson(child, indent + 2));
      return "[\n" + items.join(",\n") + "\n" + pad + "]";
    }
    case "object": {
      if (node.children.length === 0) return "{}";
      const entries = node.children.map(
        (child) => childPad + JSON.stringify(child.key) + ": " + prettyJson(child, indent + 2)
      );
      return "{\n" + entries.join(",\n") + "\n" + pad + "}";
    }
  }
}

/** Payload copied by "Copy JSON" / "Copy value of <path>". */
export function jsonCopyPayload(node: JsonNode | null): string {
  if (!node) return "";
  if (node.kind === "string") return String(node.value);
  if (node.kind === "object" || node.kind === "array") return prettyJson(node, 0);
  if (node.kind === "number") {
    return node.numberRaw !== undefined ? node.numberRaw : String(node.value);
  }
  return node.displayValue;
}

/** Oklab value colors used by JSON tree leaves. */
export function jsonValueColor(kind: JsonNodeKind, t: Tokens): string {
  switch (kind) {
    case "string":
      return mixOklab(t.foreground, t.tones.green, 0.86);
    case "number":
      return mixOklab(t.foreground, t.tones.sky, 0.88);
    case "boolean":
      return mixOklab(t.foreground, t.tones.amber, t.dark ? 0.9 : 0.76);
    default:
      return t.textMuted;
  }
}

export interface JsonVisibleState {
  rows: JsonVisibleRow[];
  openByPath: Map<string, boolean>;
  rowIndexByPath: Map<string, number>;
}

export function computeJsonVisibleState(
  root: JsonNode,
  expanded: Set<string>,
  search: JsonSearchResult,
  closedWhileSearching: Set<string>
): JsonVisibleState {
  const rows: JsonVisibleRow[] = [];
  const openByPath = new Map<string, boolean>();
  const rowIndexByPath = new Map<string, number>();
  const walk = (node: JsonNode) => {
    const isBranch = node.kind === "object" || node.kind === "array";
    const isOpen =
      isBranch &&
      (expanded.has(node.path) ||
        (search.ancestors.has(node.path) && !closedWhileSearching.has(node.path)));
    rowIndexByPath.set(node.path, rows.length);
    rows.push({ node, open: isOpen });
    if (isOpen) {
      openByPath.set(node.path, true);
      for (const child of node.children) walk(child);
    }
  };
  walk(root);
  return { rows, openByPath, rowIndexByPath };
}
