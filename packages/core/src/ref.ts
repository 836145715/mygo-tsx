// Imperative node handles and refs.
//
// A `ref` prop on any host element (Box, Input, Button, Select, ...) receives a
// NodeHandle once the node mounts and `null` when it unmounts. Handle methods
// schedule the native MyGo action (focus / SetChanged) on the UI thread through
// the __mygo_bridge host functions; they are safe to call from event handlers.
import {
  focusNode as bridgeFocusNode,
  setChangedNode as bridgeSetChangedNode,
  setActiveDescendantNode as bridgeSetActiveDescendantNode,
  nodeBounds as bridgeNodeBounds,
  scrollIntoView as bridgeScrollIntoView,
  scrollTo as bridgeScrollTo,
  scrollBy as bridgeScrollBy,
  scrollMetrics as bridgeScrollMetrics,
  inputSelection as bridgeInputSelection,
  inputSetSelection as bridgeInputSetSelection,
  inputSelectAll as bridgeInputSelectAll,
  inputReplaceText as bridgeInputReplaceText,
  inputInsertText as bridgeInputInsertText,
} from "__mygo_bridge";
import { reportError } from "./errors";
import {
  parseBridgeScrollMetrics,
  type ScrollByOptions,
  type ScrollMetrics,
  type ScrollToOptions,
} from "./scroll";
import type { NodeReference } from "../index";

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

/** Rune selection of an Input/TextArea; start === end is the caret. */
export interface InputSelection {
  readonly start: number;
  readonly end: number;
}

function parseBridgeSelection(raw: unknown): InputSelection | null {
  if (typeof raw !== "string" || raw === "") return null;
  try {
    const v = JSON.parse(raw);
    if (!v || typeof v !== "object" || v.valid !== true) return null;
    const start = Number(v.start);
    const end = Number(v.end);
    if (!Number.isFinite(start) || !Number.isFinite(end)) return null;
    return { start, end };
  } catch (_) {
    return null;
  }
}

function selectionOffset(v: unknown, fallback = 0): number {
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0) return fallback;
  return Math.floor(n);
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
   * Set this element's aria-activedescendant to target (native
   * ui.Element.ActiveDescendant); null/undefined or 0 clears it. The target is
   * a NodeHandle, RefObject, numeric node id or array of those.
   */
  setActiveDescendant(target?: NodeReference | null): void;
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

function nodeReferenceID(value: any): number {
  if (value === null || value === undefined) return 0;
  if (typeof value === "number") {
    if (!Number.isFinite(value) || value <= 0) return 0;
    return Math.floor(value);
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      const id = nodeReferenceID(item);
      if (id !== 0) return id;
    }
    return 0;
  }
  if (typeof value === "object") {
    if ("current" in value) return nodeReferenceID(value.current);
    if ("id" in value) return nodeReferenceID(value.id);
  }
  return 0;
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

  setActiveDescendant(target?: NodeReference | null): void {
    try {
      bridgeSetActiveDescendantNode(this.id, nodeReferenceID(target));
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

  /**
   * Last-frame rune selection of an Input/TextArea (start === end is the
   * caret), or null before the first measured frame. The first call marks the
   * input for measurement on the next frame.
   */
  getSelection(): InputSelection | null {
    try {
      return parseBridgeSelection(bridgeInputSelection(this.id));
    } catch (err) {
      reportError(err);
      return null;
    }
  }

  /** Select runes [start, end) (omitted end = caret at start); clamped natively. */
  setSelection(start: number, end?: number): void {
    try {
      const s = selectionOffset(start, 0);
      const e = end === undefined ? s : selectionOffset(end, s);
      bridgeInputSetSelection(this.id, s, e);
    } catch (err) {
      reportError(err);
    }
  }

  /** Put the caret at rune index (collapsed selection). */
  setCaret(index: number): void {
    this.setSelection(index, index);
  }

  /** Select the entire input text with the caret at its end. */
  selectAll(): void {
    try {
      bridgeInputSelectAll(this.id);
    } catch (err) {
      reportError(err);
    }
  }

  /** Replace runes [start, end) with text as one native undoable edit. */
  replaceText(start: number, end: number, text: string): void {
    try {
      const s = selectionOffset(start, 0);
      const e = selectionOffset(end, s);
      bridgeInputReplaceText(this.id, s, e, String(text ?? ""));
    } catch (err) {
      reportError(err);
    }
  }

  /** Replace the current selection (or insert at the caret) with text. */
  insertText(text: string): void {
    try {
      bridgeInputInsertText(this.id, String(text ?? ""));
    } catch (err) {
      reportError(err);
    }
  }
}

/** @internal Create the handle stored in a host node's ref. */
export function __mygo_node_handle(id: number): NodeHandle {
  return new NodeHandleImpl(id);
}
