// Native-clocked animated numeric values exposed as reactive signals.
// The animation loop and frame timing live in Go (MyGo ui.OnFrame); JS only
// receives value updates frame-synchronously and updates the signal, so TSX
// consumers (Text/ARIA/Draw thresholds) can read the current value without a
// JS frame loop, rAF or timers.
import {
  createAnimatedNumber as bridgeCreateAnimatedNumber,
  setAnimatedNumberTarget as bridgeSetAnimatedNumberTarget,
  destroyAnimatedNumber as bridgeDestroyAnimatedNumber,
} from "__mygo_bridge";
import { registerCallback, unregisterCallback } from "./bridge-ops";
import { reportError } from "./errors";
import { effect, onCleanup, signal, type Signal } from "./reactive";
import type { AnimationSpec, Reactive } from "../index";

export interface AnimatedNumberOptions {
  /** Animation spec; omitted uses MyGo's 400 ms smooth spring. */
  animation?: AnimationSpec;
  /** Starting value; omitted starts at the current target value. */
  initial?: number;
}

function finiteOrZero(v: unknown): number {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : 0;
}

function readTarget(target: Reactive<number>): number {
  if (typeof target === "function") return finiteOrZero((target as () => number)());
  if (target && typeof (target as any).get === "function") {
    return finiteOrZero((target as Signal<number>).get());
  }
  return finiteOrZero(target);
}

function isReactiveTarget(target: Reactive<number>): boolean {
  return (
    typeof target === "function" ||
    (!!target && typeof (target as any).get === "function")
  );
}

/**
 * Follow a reactive numeric target with a native-clocked animated value and
 * return a Signal reading the current value each frame. Non-finite targets
 * normalize to 0; reduced motion snaps to the target; component/effect owner
 * disposal stops the native animation. No JS frame loop is started.
 */
export function animatedNumber(
  target: Reactive<number>,
  options?: AnimatedNumberOptions
): Signal<number> {
  if (!isReactiveTarget(target)) {
    return signal(finiteOrZero(target));
  }
  const initial = options && options.initial !== undefined
    ? finiteOrZero(options.initial)
    : readTarget(target);
  const shown = signal(initial);
  let active = true;
  let live = false;
  let lastTarget = initial;
  const cbId = registerCallback((payload: any) => {
    if (!active || !payload || typeof payload !== "object") return;
    if (typeof payload.value !== "number" || !Number.isFinite(payload.value)) return;
    shown.set(payload.value);
  });
  try {
    bridgeCreateAnimatedNumber(cbId, initial, options && options.animation !== undefined ? options.animation : null);
    live = true;
  } catch (err) {
    reportError(err);
  }
  effect(() => {
    const next = readTarget(target);
    if (next === lastTarget) return;
    lastTarget = next;
    if (!live || !active) return;
    try {
      bridgeSetAnimatedNumberTarget(cbId, next);
    } catch (err) {
      reportError(err);
    }
  });
  onCleanup(() => {
    if (!active) return;
    active = false;
    if (live) {
      live = false;
      try {
        bridgeDestroyAnimatedNumber(cbId);
      } catch (err) {
        reportError(err);
      }
    }
    unregisterCallback(cbId);
  });
  return shown;
}
