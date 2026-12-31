// Measured sliding indicator shared by UIArc Tabs, TabsUnderline and
// SegmentedControl. It mirrors the reference headless.SlidingIndicator: one
// surface/underline overlay tracks the active item's measured bounds and
// animates between them with the Snappy spring.
import { Box, effect, onCleanup, signal } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import { cancelTimer, scheduleTimer, type TimerHandle } from "../shared/timers";
import { uiarcControlMotion, uiarcReduce } from "./controls-helpers";
import { uiarcSpring, uiarcTheme } from "./styles";

export function shortcutTokens(raw: string): string[] {
  if (raw === "") return [];
  const parts = raw.split("+");
  const out: string[] = [];
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    if (part !== "") out.push(part);
    else if (i === parts.length - 1 && out.length > 0) out.push("+");
  }
  return out;
}

export interface SlidingIndicatorController {
  listRef: (node: any) => void;
  itemRef: (index: number) => (node: any) => void;
  node: unknown;
}

export interface SlidingIndicatorRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface SlidingIndicatorOptions {
  kind: "raised" | "underline";
  /** Their active item index or -1 when nothing is selected. */
  activeIndex: () => number;
  count: () => number;
  /** Default item corner radius (14 for Tabs, 15 for Segmented). */
  radius: number;
  /** Optional deterministic layout measurement independent of NodeHandle frames. */
  measure?: () => SlidingIndicatorRect | null;
}

/** Create the measured indicator node plus the ref callbacks for list/items. */
export function createSlidingIndicator(
  options: SlidingIndicatorOptions
): SlidingIndicatorController {
  const { t, reduce } = uiarcTheme();
  const left = signal(0);
  const top = signal(0);
  const width = signal(0);
  const height = signal(0);
  const ready = signal(false);
  let listNode: any = null;
  const itemNodes: any[] = [];
  let timer: TimerHandle = null;

  const measure = (): void => {
    const idx = options.activeIndex();
    if (idx < 0 || idx >= options.count()) {
      ready.set(false);
      return;
    }
    if (options.measure) {
      const rect = options.measure();
      if (!rect) {
        ready.set(false);
        return;
      }
      left.set(rect.left);
      top.set(rect.top);
      width.set(rect.width);
      height.set(rect.height);
      ready.set(true);
      return;
    }
    const item = itemNodes[idx];
    if (!listNode || !item) return;
    try {
      const lb = listNode.bounds();
      const ib = item.bounds();
      if (!lb || !ib || !(ib.width > 0) || !(ib.height > 0)) {
        ready.set(false);
        return;
      }
      left.set(ib.x - lb.x);
      top.set(ib.y - lb.y);
      width.set(ib.width);
      height.set(ib.height);
      ready.set(true);
    } catch (_) {
      // Bounds are unavailable before first layout / in headless tests.
      ready.set(false);
    }
  };
  const scheduleMeasure = (): void => {
    measure();
    if (timer === null) {
      timer = scheduleTimer(() => {
        timer = null;
        measure();
      }, 32);
    }
  };
  onCleanup(() => {
    cancelTimer(timer);
    timer = null;
  });
  effect(() => {
    // Re-measure whenever selection or item count changes.
    options.activeIndex();
    options.count();
    scheduleMeasure();
  });
  const listRef = (node: any): void => {
    listNode = node;
    if (node) scheduleMeasure();
  };
  const itemRef = (index: number) => (node: any): void => {
    if (node) {
      itemNodes[index] = node;
      scheduleMeasure();
    } else if (itemNodes[index] === node) {
      itemNodes[index] = undefined;
    }
  };

  let node: unknown;
  if (options.kind === "underline") {
    node = (
      <Box
        style={(): StyleSpec => {
          const red = uiarcReduce(reduce);
          const motion = red
            ? { duration: -1, colors: true, position: true, width: true, pose: true }
            : {
                spring: uiarcSpring("snappy"),
                colors: true,
                position: true,
                width: true,
                pose: true,
              };
          return {
            position: "absolute",
            left: left.get(),
            bottom: 0,
            w: width.get(),
            h: 2,
            minH: 2,
            radius: 0,
            bg: t().foreground,
            opacity: ready.get() ? 1 : 0,
            zIndex: 0,
            animate: motion as any,
          };
        }}
      />
    );
  } else {
    node = (
      <Box
        style={(): StyleSpec => {
          const tk = t();
          const red = uiarcReduce(reduce);
          const motion = red
            ? {
                duration: -1,
                colors: true,
                shadow: true,
                position: true,
                width: true,
                height: true,
                pose: true,
              }
            : {
                spring: uiarcSpring("snappy"),
                colors: true,
                shadow: true,
                position: true,
                width: true,
                height: true,
                pose: true,
              };
          const itemH = height.get();
          const radius =
            itemH > 0 && itemH <= 32
              ? Math.min(options.radius, Math.max(itemH * 0.28, 6))
              : options.radius;
          return {
            position: "absolute",
            left: left.get(),
            top: top.get(),
            w: width.get(),
            h: height.get(),
            radius,
            borderWidth: 1,
            borderColor: tk.border,
            bg: tk.surface,
            shadow: tk.shadows.resting,
            opacity: ready.get() ? 1 : 0,
            zIndex: 0,
            animate: motion as any,
          };
        }}
      />
    );
  }
  return { listRef, itemRef, node };
}

export { uiarcControlMotion };
