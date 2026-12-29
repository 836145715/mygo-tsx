// Reactive value and text helpers shared by base components, headless controls
// and UIArc components. This module has no theme/appearance dependency.

import type { Reactive, Signal } from "@mygo-tsx/core";

export type TextSource = string | number | (() => string | number) | Signal<unknown> | TextSource[];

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

export function toTextGetter(raw: unknown, fallback = ""): () => string {
  if (typeof raw === "function") {
    return () => {
      const v = (raw as () => unknown)();
      return v === undefined || v === null ? "" : String(v);
    };
  }
  if (raw && typeof raw === "object" && typeof (raw as any).get === "function") {
    const sig = raw as Signal<unknown>;
    return () => {
      const v = sig.get();
      return v === undefined || v === null ? "" : String(v);
    };
  }
  if (Array.isArray(raw)) {
    const parts = raw.map((item) => toTextGetter(item, ""));
    return () => parts.map((p) => p()).join("");
  }
  if (raw === undefined || raw === null || typeof raw === "boolean" || typeof raw === "object") {
    return () => fallback;
  }
  const s = String(raw);
  return () => s;
}

export function propText(props: any, fallback = ""): () => string {
  const raw: TextSource | unknown = props.text !== undefined ? props.text : props.children;
  return toTextGetter(raw, fallback);
}

export function labelProp(props: any, text: () => string): Reactive<string> {
  if (props.label !== undefined) return props.label;
  return () => text();
}
