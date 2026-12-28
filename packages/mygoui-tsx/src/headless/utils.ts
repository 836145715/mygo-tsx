import type { Reactive, Signal, StyleSpec } from "@mygo-tsx/core";
import { currentAppearance } from "../appearance";
import { Palette, type Tokens } from "../theme";
import type { HeadlessControlState, HeadlessTriStateControlState } from "./types";

export function isSignalLike<T>(v: unknown): v is Signal<T> {
  return (
    !!v &&
    typeof v === "object" &&
    typeof (v as any).get === "function" &&
    typeof (v as any).set === "function"
  );
}

export function readReactive<T>(v: Reactive<T> | undefined, fallback?: T): T {
  if (typeof v === "function") return (v as () => T)();
  if (isSignalLike<T>(v)) return v.get();
  return v === undefined ? (fallback as T) : (v as T);
}

export function boolOf(v: Reactive<boolean> | undefined): boolean {
  return Boolean(readReactive(v, false));
}

export function strOf(v: Reactive<string> | undefined): string {
  const x = readReactive(v, "");
  return x === undefined || x === null ? "" : String(x);
}

export function isDisabled(props: { disabled?: Reactive<boolean> }): boolean {
  return boolOf(props.disabled);
}

export function mergeStyle(
  base: () => StyleSpec,
  override?: StyleSpec | (() => StyleSpec)
): () => StyleSpec {
  return () => {
    const b = base();
    const o = typeof override === "function" ? override() : override;
    return o ? { ...b, ...o } : b;
  };
}

export function renderChildren(
  children: unknown,
  state: HeadlessControlState
): unknown {
  if (typeof children === "function") {
    try {
      return (children as (s: HeadlessControlState) => unknown)(state);
    } catch (_) {
      return children;
    }
  }
  return children;
}

export function renderTriStateChildren(
  children: unknown,
  state: HeadlessTriStateControlState
): unknown {
  if (typeof children === "function") {
    try {
      return (children as (s: HeadlessTriStateControlState) => unknown)(state);
    } catch (_) {
      return children;
    }
  }
  return children;
}

export function tokensOf(): { app: ReturnType<typeof currentAppearance>; t: () => Tokens } {
  const app = currentAppearance();
  return {
    app,
    t: () => Palette(app.dark.get(), app.accent.get()),
  };
}

export const controlMotion = (): StyleSpec["animate"] => ({
  spring: "snappy",
  colors: true,
  pose: true,
  opacity: true,
});
