// Imperative node handles and refs.
//
// A `ref` prop on any host element (Box, Input, Button, Select, ...) receives a
// NodeHandle once the node mounts and `null` when it unmounts. Handle methods
// schedule the native MyGo action (focus / SetChanged) on the UI thread through
// the __mygo_bridge host functions; they are safe to call from event handlers.
import {
  focusNode as bridgeFocusNode,
  setChangedNode as bridgeSetChangedNode,
  nodeBounds as bridgeNodeBounds,
  scrollIntoView as bridgeScrollIntoView,
  scrollTo as bridgeScrollTo,
  scrollBy as bridgeScrollBy,
  scrollMetrics as bridgeScrollMetrics,
} from "__mygo_bridge";
import { reportError } from "./errors";
import {
  parseBridgeScrollMetrics,
  type ScrollByOptions,
  type ScrollMetrics,
  type ScrollToOptions,
} from "./scroll";

export interface FocusOptions {
  /** Leave surrounding scroll containers where they are (MyGo FocusOptions.PreventScroll). */
  preventScroll?: boolean;
  /** Show the focus ring as keyboard focus does, even after a pointer. */
  focusVisible?: boolean;
  /** Focus without a ring, FocusVisible style or tooltip. */
  noRing?: boolean;
}

/** Element bounds in host window DIPs, as measured on the last laid-out frame. */
export interface NodeBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ScrollIntoViewOptions {
  /** Where the element lands in its scroll containers (default "nearest"). */
  align?: "nearest" | "start" | "center" | "end";
  /** Scroll only the innermost scroll container around the element. */
  nearestContainer?: boolean;
  /** Declarative scroll animation (native MyGo ScrollIntoView Animation). */
  animation?: unknown;
}

function parseBridgeBounds(raw: unknown): NodeBounds | null {
  if (typeof raw !== "string" || raw === "") return null;
  try {
    const v = JSON.parse(raw);
    if (!v || typeof v !== "object" || !v.valid) return null;
    const x = Number(v.x);
    const y = Number(v.y);
    const width = Number(v.width);
    const height = Number(v.height);
    if (![x, y, width, height].every(Number.isFinite)) return null;
    return { x, y, width, height };
  } catch (_) {
    return null;
  }
}

export interface NodeHandle {
  /** Session-scoped node handle of the host element. */
  readonly id: number;
  /** Give this element keyboard focus (native ui.Element.Focus). */
  focus(options?: FocusOptions): void;
  /** Run the element's native change handler (native ui.Element.SetChanged). */
  setChanged(): void;
  /**
   * Bounds of the element in window DIPs from the last laid-out frame, or null
   * before the first measurement frame. The first call starts measuring the
   * node on subsequent frames (native ui.Element.Bounds).
   */
  bounds(): NodeBounds | null;
  /** Scroll the element into view (native ui.Element.ScrollIntoView). */
  scrollIntoView(options?: ScrollIntoViewOptions): void;
  /**
   * Scroll this scroll container (native ui.Element.ScrollTo). Missing axes
   * keep their current offset; "end" reaches the scroll end; animated uses
   * the native spring and honors reduced motion.
   */
  scrollTo(options: ScrollToOptions): void;
  /** Scroll this scroll container by DIP deltas (tracked ScrollView). */
  scrollBy(options: ScrollByOptions): void;
  /**
   * Last-frame scroll metrics (offset/viewport/content/edges), or null before
   * the first layout frame. Cached on the UI thread; no frame loop.
   */
  getScrollMetrics(): ScrollMetrics | null;
}

export interface RefObject<T = NodeHandle> {
  current: T | null;
}

export type RefCallback<T = NodeHandle> = (handle: T | null) => void;

export type Ref<T = NodeHandle> = RefObject<T> | RefCallback<T>;

/** Create a mutable ref object to attach with `<Input ref={inputRef} />`. */
export function createRef<T = NodeHandle>(): RefObject<T> {
  return { current: null };
}

/** Shorthand alias for createRef(). */
export function ref<T = NodeHandle>(): RefObject<T> {
  return { current: null };
}

class NodeHandleImpl implements NodeHandle {
  readonly id: number;

  constructor(id: number) {
    this.id = id;
  }

  focus(options?: FocusOptions): void {
    try {
      bridgeFocusNode(this.id, options);
    } catch (err) {
      reportError(err);
    }
  }

  setChanged(): void {
    try {
      bridgeSetChangedNode(this.id);
    } catch (err) {
      reportError(err);
    }
  }

  bounds(): NodeBounds | null {
    try {
      return parseBridgeBounds(bridgeNodeBounds(this.id));
    } catch (err) {
      reportError(err);
      return null;
    }
  }

  scrollIntoView(options?: ScrollIntoViewOptions): void {
    try {
      bridgeScrollIntoView(this.id, options);
    } catch (err) {
      reportError(err);
    }
  }

  scrollTo(options: ScrollToOptions): void {
    try {
      bridgeScrollTo(this.id, options || {});
    } catch (err) {
      reportError(err);
    }
  }

  scrollBy(options: ScrollByOptions): void {
    try {
      bridgeScrollBy(this.id, options || {});
    } catch (err) {
      reportError(err);
    }
  }

  getScrollMetrics(): ScrollMetrics | null {
    try {
      return parseBridgeScrollMetrics(bridgeScrollMetrics(this.id));
    } catch (err) {
      reportError(err);
      return null;
    }
  }
}

/** @internal Create the handle stored in a host node's ref. */
export function __mygo_node_handle(id: number): NodeHandle {
  return new NodeHandleImpl(id);
}
