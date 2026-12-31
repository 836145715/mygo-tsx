import type { Reactive } from "@mygo-tsx/core";
import { isSignalLike, readReactive } from "../../shared/reactive";

export interface SplitLimits {
  firstMin?: number;
  firstMax?: number;
  secondMin?: number;
  secondMax?: number;
}

/** Sizing and collapse options for a retained navigation or inspector pane. */
export interface HeadlessPaneOptions {
  /** Controlled pane width in DIPs. */
  width?: Reactive<number>;
  /** Hide the pane while retaining its mounted contents. */
  collapsed?: Reactive<boolean>;
  /** Limits in visual reading order: first applies to content, second to the trailing pane. */
  limits?: SplitLimits;
  /** Initial width without a width signal and double-click/drag reset target. */
  reset?: number;
  /** Accessible name for the resize splitter. */
  label?: string;
}

export const SPLIT_MIN_PANE = 40;

function swapLimits(lim: SplitLimits): SplitLimits {
  return {
    firstMin: lim.secondMin,
    firstMax: lim.secondMax,
    secondMin: lim.firstMin,
    secondMax: lim.firstMax,
  };
}

function num(v: unknown, fallback = 0): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

/**
 * Clamp a pane width against limits in visual reading order. `end` describes
 * the trailing inspector pane whose limits are swapped before clamping, and
 * which always reserves the first pane's minimum.
 */
export function clampPaneWidth(
  v: number,
  total: number,
  limits: SplitLimits,
  end: boolean
): number {
  const lim = end ? swapLimits(limits) : limits;
  const firstMin = Math.max(num(lim.firstMin), SPLIT_MIN_PANE);
  const secondMin = Math.max(num(lim.secondMin), SPLIT_MIN_PANE);
  let out = Number.isFinite(v) ? v : firstMin;
  if (num(lim.firstMax) > 0) {
    out = Math.min(out, Math.max(num(lim.firstMax), firstMin));
  }
  if (total > 0) {
    const secondMax = num(lim.secondMax);
    if (secondMax > 0) {
      let at = total - Math.max(secondMax, secondMin);
      if (num(lim.firstMax) > 0) {
        at = Math.min(at, Math.max(num(lim.firstMax), firstMin));
      }
      out = Math.max(out, at);
    }
    out = Math.min(out, total - secondMin);
  }
  return Math.max(out, firstMin);
}

export function paneWidthRange(
  total: number,
  width: number,
  limits: SplitLimits,
  end: boolean
): { min: number; max: number; now: number } {
  const lo = clampPaneWidth(0, total, limits, end);
  const hi = clampPaneWidth(total, total, limits, end);
  let at = clampPaneWidth(width, total, limits, end);
  if (end) {
    const position = (w: number) => clampPaneWidth(total - w, 0, limits, false);
    return { min: position(hi), max: position(lo), now: position(at) };
  }
  return { min: lo, max: hi, now: at };
}

export function paneWidthReader(
  pane: HeadlessPaneOptions | undefined,
  fallbackReset: number
): () => number {
  const fallback = num(pane?.reset, fallbackReset);
  return () => num(readReactive(pane?.width, fallback), fallback);
}

export function paneWidthWriter(pane: HeadlessPaneOptions | undefined): (next: number) => void {
  return (next: number) => {
    const width = pane?.width;
    if (isSignalLike<number>(width)) width.set(next);
  };
}
