// Render-prop helpers shared by headless controls. A throwing render-prop
// falls back to the raw children so the runtime can surface the failure.

import type { HeadlessControlState, HeadlessTriStateControlState } from "./types";

export function renderChildren(children: unknown, state: HeadlessControlState): unknown {
  if (typeof children === "function") {
    try {
      return (children as (s: HeadlessControlState) => unknown)(state);
    } catch (_) {
      return children;
    }
  }
  return children;
}

export function renderTriStateChildren(children: unknown, state: HeadlessTriStateControlState): unknown {
  if (typeof children === "function") {
    try {
      return (children as (s: HeadlessTriStateControlState) => unknown)(state);
    } catch (_) {
      return children;
    }
  }
  return children;
}
