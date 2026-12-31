// Text measurement backed by MyGo's native ShapeText. The call is synchronous
// (the Go text system guards its cache), has no frame loop, and caches recent
// results in JS to avoid re-shaping identical text/style/width queries.
import { measureText as bridgeMeasureText } from "__mygo_bridge";
import { reportError } from "./errors";
import { resolveStyleSpec } from "./style";
import { isSignalLike } from "./text";

export interface TextMeasureLine {
  x: number;
  y: number;
  width: number;
  height: number;
  baseline: number;
  ascent: number;
  descent: number;
  /** First rune index of the line. */
  start: number;
  /** End rune index (exclusive). */
  end: number;
}

export interface TextMetrics {
  /** Width of the longest line in DIPs. */
  width: number;
  /** Total height of all lines in DIPs. */
  height: number;
  lineCount: number;
  /** True when maxLines/singleLine cut the text. */
  truncated: boolean;
  lines: TextMeasureLine[];
}

export interface TextMeasureOptions {
  /** StyleSpec (or getter / Signal) providing typography and wrapping fields. */
  style?: unknown;
  /** Wrap width in DIPs; 0 or omitted measures without wrapping. */
  maxWidth?: number;
}

function emptyMetrics(): TextMetrics {
  return { width: 0, height: 0, lineCount: 0, truncated: false, lines: [] };
}

function normalizeMetrics(raw: any): TextMetrics {
  if (!raw || typeof raw !== "object") return emptyMetrics();
  const num = (v: any) => {
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
  };
  const lines: TextMeasureLine[] = Array.isArray(raw.lines)
    ? raw.lines.map((line: any) => ({
        x: num(line?.x),
        y: num(line?.y),
        width: num(line?.width),
        height: num(line?.height),
        baseline: num(line?.baseline),
        ascent: num(line?.ascent),
        descent: num(line?.descent),
        start: num(line?.start),
        end: num(line?.end),
      }))
    : [];
  return {
    width: num(raw.width),
    height: num(raw.height),
    lineCount: Math.max(0, Math.floor(num(raw.lineCount))),
    truncated: raw.truncated === true,
    lines,
  };
}

function cloneMetrics(m: TextMetrics): TextMetrics {
  return { ...m, lines: m.lines.map((l) => ({ ...l })) };
}

const cache = new Map<string, TextMetrics>();
const CACHE_LIMIT = 256;

function resolveMeasureStyle(style: unknown): unknown {
  if (style === undefined || style === null) return {};
  let s: any = style;
  if (isSignalLike(s)) s = s.get();
  else if (typeof s === "function") s = s();
  if (s && typeof s === "object" && !Array.isArray(s)) s = resolveStyleSpec(s);
  return s ?? {};
}

/**
 * Measure text layout (width, height, line count, truncation and line boxes)
 * with the native text shaper, optionally wrapped at maxWidth and styled with
 * a StyleSpec. Deterministic and synchronous; no frame or UI callback needed.
 */
export function measureText(text: string, options: TextMeasureOptions = {}): TextMetrics {
  const str = text === undefined || text === null ? "" : String(text);
  let maxWidth = Number(options?.maxWidth);
  if (!Number.isFinite(maxWidth) || maxWidth < 0) maxWidth = 0;
  const spec = resolveMeasureStyle(options?.style);
  let styleJSON = "{}";
  try {
    styleJSON = JSON.stringify(spec) || "{}";
  } catch (_) {
    styleJSON = "{}";
  }
  const key = maxWidth + "|" + styleJSON + "|" + str;
  const cached = cache.get(key);
  if (cached) {
    cache.delete(key);
    cache.set(key, cached);
    return cloneMetrics(cached);
  }
  let metrics = emptyMetrics();
  try {
    const raw = bridgeMeasureText(str, styleJSON, maxWidth);
    if (typeof raw === "string" && raw !== "") {
      metrics = normalizeMetrics(JSON.parse(raw));
    }
  } catch (err) {
    reportError(err);
    return emptyMetrics();
  }
  cache.set(key, metrics);
  if (cache.size > CACHE_LIMIT) {
    const first = cache.keys().next();
    if (!first.done) cache.delete(first.value);
  }
  return cloneMetrics(metrics);
}

