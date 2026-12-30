// Public scroll metric/control types shared by ScrollView and NodeHandle,
// plus the bridge parser/equality helpers (not re-exported from index).

export interface ScrollOffset {
  x: number;
  y: number;
}

export interface ScrollSize {
  width: number;
  height: number;
}

/**
 * Scroll edge reachability. top/bottom/left/right are true when more content
 * lies beyond that edge (top: content above the viewport, bottom: content
 * below, left/right along X). atStart/atEnd are true when no content is
 * hidden before/after the current offset on either axis.
 */
export interface ScrollEdges {
  top: boolean;
  bottom: boolean;
  left: boolean;
  right: boolean;
  atStart: boolean;
  atEnd: boolean;
}

/** Last-frame scroll metrics of a scroll container (DIPs). */
export interface ScrollMetrics {
  /** Current offset from the content start. */
  offset: ScrollOffset;
  /** Maximum reachable offset (content - viewport, clamped at 0). */
  maxOffset: ScrollOffset;
  /** Visible viewport box size. */
  viewport: ScrollSize;
  /** Content extent: viewport + maxOffset (scrollWidth/scrollHeight semantics). */
  content: ScrollSize;
  edges: ScrollEdges;
  /** True while a native animated scrollTo glide is in progress. */
  scrolling: boolean;
}

export interface ScrollToOptions {
  /** Target X offset in DIPs, "end" for the horizontal end, or omitted to keep X. */
  x?: number | "end";
  /** Target Y offset in DIPs, "end" for the vertical end, or omitted to keep Y. */
  y?: number | "end";
  /** Scroll smoothly with the native spring (MyGo honors reduced motion). */
  animated?: boolean;
  /** Declarative animation spec; takes precedence over animated. */
  animation?: any;
}

export interface ScrollByOptions {
  /** Horizontal delta in DIPs (default 0). */
  x?: number;
  /** Vertical delta in DIPs (default 0). */
  y?: number;
  /** Scroll smoothly with the native spring (MyGo honors reduced motion). */
  animated?: boolean;
  /** Declarative animation spec; takes precedence over animated. */
  animation?: any;
}

export interface ScrollFadeOptions {
  /** Maximum fade depth in DIPs (default 28). */
  size?: number;
  /**
   * "reachable" (default) fades only edges with content beyond them;
   * "always" keeps the configured edges faded regardless of scroll state.
   */
  mode?: "reachable" | "always";
  /** Edges that may fade: all (default), none, vertical, horizontal or a side list. */
  edges?: "all" | "none" | "vertical" | "horizontal" | Array<"top" | "bottom" | "left" | "right">;
  /** Set false to disable fading. */
  enabled?: boolean;
}

export type ScrollFadeSpec =
  | boolean
  | number
  | "reachable"
  | "always"
  | "none"
  | "vertical"
  | "horizontal"
  | ScrollFadeOptions;

export interface ScrollMetricsEvent {
  type: string;
  target: number;
  offset: ScrollOffset;
  maxOffset: ScrollOffset;
  viewport: ScrollSize;
  content: ScrollSize;
  edges: ScrollEdges;
  scrolling: boolean;
  [key: string]: unknown;
}

function finiteNumber(v: any): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

function parseOffset(v: any): ScrollOffset | null {
  if (!v || typeof v !== "object") return null;
  const x = v.x;
  const y = v.y;
  if (!finiteNumber(x) || !finiteNumber(y)) return null;
  return { x, y };
}

function parseSize(v: any): ScrollSize | null {
  if (!v || typeof v !== "object") return null;
  const width = v.width;
  const height = v.height;
  if (!finiteNumber(width) || !finiteNumber(height)) return null;
  return { width, height };
}

function parseEdges(v: any): ScrollEdges | null {
  if (!v || typeof v !== "object") return null;
  const top = v.top === true;
  const bottom = v.bottom === true;
  const left = v.left === true;
  const right = v.right === true;
  const atStart = typeof v.atStart === "boolean" ? v.atStart : !top && !left;
  const atEnd = typeof v.atEnd === "boolean" ? v.atEnd : !bottom && !right;
  return { top, bottom, left, right, atStart, atEnd };
}

export function parseBridgeScrollMetrics(raw: unknown): ScrollMetrics | null {
  if (typeof raw !== "string" || raw === "") return null;
  try {
    const v = JSON.parse(raw);
    if (!v || typeof v !== "object" || v.valid !== true) return null;
    const offset = parseOffset(v.offset);
    const viewport = parseSize(v.viewport);
    const content = parseSize(v.content);
    const edges = parseEdges(v.edges);
    const maxOffset = parseOffset(v.maxOffset) || { x: 0, y: 0 };
    if (!offset || !viewport || !content || !edges) return null;
    return {
      offset,
      maxOffset,
      viewport,
      content,
      edges,
      scrolling: v.scrolling === true,
    };
  } catch (_) {
    return null;
  }
}

export function sameScrollOffset(a: any, b: any): boolean {
  return !!a && !!b && a.x === b.x && a.y === b.y;
}

export function sameScrollSize(a: any, b: any): boolean {
  return !!a && !!b && a.width === b.width && a.height === b.height;
}

export function sameScrollEdges(a: any, b: any): boolean {
  return (
    !!a &&
    !!b &&
    a.top === b.top &&
    a.bottom === b.bottom &&
    a.left === b.left &&
    a.right === b.right &&
    a.atStart === b.atStart &&
    a.atEnd === b.atEnd
  );
}
