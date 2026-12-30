// Shared native ScrollView metrics/control adapter for windowed collections
// and viewers. It keeps the existing numeric controlled offset API while also
// wiring the native ScrollView write-back signals (scrollOffset/viewportSize/
// contentSize/edges) and imperative scrollTo/scrollBy ref so wheel, keyboard,
// programmatic First/Last and FollowEnd stay in sync.

import { createRef, effect, signal } from "@mygo-tsx/core";
import type {
  Reactive,
  RefObject,
  ScrollEdges,
  ScrollOffset,
  ScrollSize,
  Signal,
} from "@mygo-tsx/core";
import { isSignalLike, readReactive } from "./reactive";

export interface ScrollMetricsLike {
  offset: ScrollOffset;
  maxOffset: ScrollOffset;
  viewport: ScrollSize;
  content: ScrollSize;
  edges: ScrollEdges;
  scrolling?: boolean;
}

export interface VirtualScrollOptions {
  scrollOffset?: Reactive<number>;
  defaultScrollOffset?: number;
  onScrollOffsetChange?: (offset: number) => void;
  /** Reactive follow-end intent forwarded to ScrollView. */
  followEnd?: Reactive<boolean>;
  /** Called after native metrics arrive (after the numeric offset sync). */
  onMetrics?: (event: ScrollMetricsLike) => void;
}

export interface VirtualScrollController {
  /** Current logical vertical offset (clamped by callers). */
  offset: () => number;
  /** Update the logical offset and scroll the native viewport to it. */
  setOffset: (next: number, options?: { animated?: boolean; scroll?: boolean }) => void;
  scrollBy: (delta: number, options?: { animated?: boolean }) => void;
  /** Jump to the end using the native "end" target (also updates numeric offset if known). */
  scrollToEnd: (animated?: boolean, maxOffset?: number) => void;
  scrollRef: RefObject;
  scrollOffset: Signal<ScrollOffset>;
  viewportSize: Signal<ScrollSize>;
  contentSize: Signal<ScrollSize>;
  edges: Signal<ScrollEdges>;
  /** Native viewport height when measured, else the caller fallback. */
  viewportHeight: (fallback: number) => number;
  /** Native viewport width when measured, else the caller fallback. */
  viewportWidth: (fallback: number) => number;
  /** Props spread onto the component's ScrollView. */
  scrollProps: () => Record<string, any>;
  /** Last offset reported by native scroll metrics. */
  lastNativeOffset: () => ScrollOffset;
}

const EMPTY_EDGES: ScrollEdges = {
  top: false,
  bottom: false,
  left: false,
  right: false,
  atStart: true,
  atEnd: true,
};

function finiteOr(value: unknown, fallback: number): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

export function createVirtualScroll(opts: VirtualScrollOptions = {}): VirtualScrollController {
  const controlled = opts.scrollOffset !== undefined;
  const internal = signal<number>(finiteOr(opts.defaultScrollOffset, 0));
  const nativeOffset = signal<ScrollOffset>({ x: 0, y: finiteOr(opts.defaultScrollOffset, 0) });
  const nativeViewport = signal<ScrollSize>({ width: 0, height: 0 });
  const nativeContent = signal<ScrollSize>({ width: 0, height: 0 });
  const nativeEdges = signal<ScrollEdges>({ ...EMPTY_EDGES });
  const scrollRef = createRef();
  let lastY = 0;
  let pendingY: number | null = finiteOr(opts.defaultScrollOffset, 0) || null;
  let pendingEnd = false;

  const readOffset = (): number => {
    if (controlled) return finiteOr(readReactive<number>(opts.scrollOffset, 0), 0);
    return finiteOr(internal.get(), 0);
  };

  const writeOffset = (next: number): void => {
    const value = finiteOr(next, 0);
    if (controlled) {
      if (opts.onScrollOffsetChange) {
        opts.onScrollOffsetChange(value);
      } else if (isSignalLike<number>(opts.scrollOffset)) {
        (opts.scrollOffset as Signal<number>).set(value);
      }
      return;
    }
    internal.set(value);
    if (opts.onScrollOffsetChange) opts.onScrollOffsetChange(value);
  };

  const callNativeScroll = (y: number, animated = false): void => {
    const handle = scrollRef.current;
    if (!handle || typeof handle.scrollTo !== "function") {
      pendingY = y;
      return;
    }
    pendingY = null;
    lastY = y;
    handle.scrollTo({ y, animated });
  };

  const setOffset = (next: number, options: { animated?: boolean; scroll?: boolean } = {}): void => {
    const value = finiteOr(next, 0);
    writeOffset(value);
    if (options.scroll !== false) callNativeScroll(value, Boolean(options.animated));
  };

  const scrollBy = (delta: number, options: { animated?: boolean } = {}): void => {
    const value = readOffset() + finiteOr(delta, 0);
    setOffset(value, options);
  };

  const scrollToEnd = (animated = false, maxOffset?: number): void => {
    if (maxOffset !== undefined && Number.isFinite(maxOffset)) {
      setOffset(maxOffset, { animated });
      return;
    }
    const handle = scrollRef.current;
    if (handle && typeof handle.scrollTo === "function") {
      handle.scrollTo({ y: "end", animated });
    } else {
      pendingEnd = true;
    }
  };

  // Keep native scroll in sync when a controlled signal or numeric state
  // changes from outside (e.g. First/Last buttons or programmatic offset).
  effect(() => {
    const value = readOffset();
    if (Math.abs(value - lastY) <= 0.5) return;
    const handle = scrollRef.current;
    if (!handle || typeof handle.scrollTo !== "function") {
      pendingY = value;
      return;
    }
    lastY = value;
    handle.scrollTo({ y: value });
  });

  const attachRef = (handle: any): void => {
    scrollRef.current = handle;
    if (!handle) return;
    if (pendingEnd) {
      pendingEnd = false;
      handle.scrollTo({ y: "end" });
      return;
    }
    if (pendingY !== null && Number.isFinite(pendingY)) {
      const target = pendingY;
      pendingY = null;
      lastY = target;
      handle.scrollTo({ y: target });
    }
  };

  const handleMetrics = (event: any): void => {
    if (!event || typeof event !== "object") return;
    const off = event.offset;
    if (off && typeof off === "object") {
      const y = finiteOr(off.y, lastY);
      lastY = y;
      if (Math.abs(readOffset() - y) > 0.25) writeOffset(y);
    }
    if (opts.onMetrics) opts.onMetrics(event as ScrollMetricsLike);
  };

  return {
    offset: readOffset,
    setOffset,
    scrollBy,
    scrollToEnd,
    scrollRef,
    scrollOffset: nativeOffset,
    viewportSize: nativeViewport,
    contentSize: nativeContent,
    edges: nativeEdges,
    viewportHeight: (fallback: number) => {
      const h = nativeViewport.get().height;
      return h > 0 ? h : fallback;
    },
    viewportWidth: (fallback: number) => {
      const w = nativeViewport.get().width;
      return w > 0 ? w : fallback;
    },
    lastNativeOffset: () => nativeOffset.get(),
    scrollProps: () => ({
      ref: attachRef,
      scrollOffset: nativeOffset,
      viewportSize: nativeViewport,
      contentSize: nativeContent,
      edges: nativeEdges,
      onScrollMetrics: handleMetrics,
      followEnd: opts.followEnd !== undefined ? () => Boolean(readReactive(opts.followEnd, false)) : undefined,
    }),
  };
}
