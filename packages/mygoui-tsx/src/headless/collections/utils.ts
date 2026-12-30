// Pure helpers shared by the Headless collection components (virtualization,
// trees, grids and reorderable lists). No theme or appearance dependency.

import type { StyleSpec } from "@mygo-tsx/core";

export function clampNumber(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min;
  if (n < min) return min;
  if (n > max) return max;
  return n;
}

export function asArray<T>(raw: unknown): T[] {
  return Array.isArray(raw) ? (raw as T[]) : [];
}

export function asStringArray(raw: unknown): string[] {
  return Array.isArray(raw) ? raw.map((x) => String(x)) : [];
}

export function itemText(item: unknown, index = 0): string {
  if (item === undefined || item === null) return "";
  if (typeof item === "string" || typeof item === "number" || typeof item === "boolean") {
    return String(item);
  }
  if (typeof item === "object") {
    const obj = item as Record<string, unknown>;
    for (const key of ["label", "title", "name", "text", "id"]) {
      const v = obj[key];
      if (v !== undefined && v !== null && typeof v !== "object") return String(v);
    }
  }
  return String(index);
}

export function keyText(item: unknown, index: number, getKey?: (item: any, index: number) => string | number): string {
  if (getKey) return String(getKey(item, index));
  if (item && typeof item === "object") {
    const obj = item as Record<string, unknown>;
    if (obj.id !== undefined && obj.id !== null) return String(obj.id);
    if (obj.key !== undefined && obj.key !== null) return String(obj.key);
  }
  return String(index);
}

/** Resolve a StyleSpec or getter into a plain spec at the current reactive read. */
export function resolveStyle(v: StyleSpec | (() => StyleSpec) | undefined): StyleSpec {
  if (!v) return {};
  return typeof v === "function" ? (v as () => StyleSpec)() : v;
}

export function mergeSpec(base: StyleSpec, extra?: StyleSpec | (() => StyleSpec)): StyleSpec {
  const e = resolveStyle(extra);
  return { ...base, ...e };
}
