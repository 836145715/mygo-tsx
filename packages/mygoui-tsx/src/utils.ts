// Shared component helpers (text getters, labels, style merging, sizes).

import type { EventPayload, Reactive, Signal, StyleSpec } from "@mygo-tsx/core";
import type { LooseSize, Size } from "./types";

export type TextSource = string | number | (() => string | number) | Signal<unknown> | TextSource[];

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

export function normalizeSize(size?: LooseSize): Size {
  switch (size) {
    case "sm":
    case "small":
      return "small";
    case "lg":
    case "large":
      return "large";
    default:
      return "medium";
  }
}
