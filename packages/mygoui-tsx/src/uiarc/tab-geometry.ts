// Synchronous tab indicator geometry. UIArc Tabs computes each item rect from
// the shared label text metrics and the tray/tab spacing styles so the sliding
// indicator can lay out on the first frame without an async bounds snapshot.
import { measureText } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import { readReactive } from "../shared/reactive";
import { resolveStyleSpec } from "../shared/style";

export interface TabGeometryItem {
  label: string;
}

export interface TabGeometryOptions {
  items: () => TabGeometryItem[];
  activeIndex: () => number;
  listStyle: () => StyleSpec;
  tabStyle: () => StyleSpec;
  activeTabStyle?: StyleSpec | (() => StyleSpec);
  labelStyle: () => StyleSpec;
}

function numberValue(v: unknown): number | undefined {
  const raw = typeof v === "function" ? (v as () => unknown)() : v;
  return typeof raw === "number" && Number.isFinite(raw) ? raw : undefined;
}

function field(spec: StyleSpec, key: string): number | undefined {
  return numberValue((spec as Record<string, unknown>)[key]);
}

function firstField(spec: StyleSpec, keys: string[], fallback: number): number {
  for (const key of keys) {
    const n = field(spec, key);
    if (n !== undefined) return n;
  }
  return fallback;
}

function horizontalPadding(spec: StyleSpec): number {
  return firstField(spec, ["px"], firstField(spec, ["p"], 0));
}

function verticalPadding(spec: StyleSpec): number {
  return firstField(spec, ["py"], firstField(spec, ["p"], 0));
}

function sideBorder(spec: StyleSpec, side: "Top" | "Right" | "Bottom" | "Left"): number {
  return firstField(spec, ["border" + side + "Width", "borderWidth"], 0);
}

function itemSpec(base: StyleSpec, active: StyleSpec, isActive: boolean): StyleSpec {
  return isActive ? { ...base, ...active } : base;
}

function itemRect(
  label: string,
  spec: StyleSpec,
  labelSpec: StyleSpec
): { width: number; height: number } {
  const measured = measureText(label, { style: labelSpec });
  const padX = horizontalPadding(spec);
  const padY = verticalPadding(spec);
  const borderX = sideBorder(spec, "Left") + sideBorder(spec, "Right");
  const borderY = sideBorder(spec, "Top") + sideBorder(spec, "Bottom");
  const minH = firstField(spec, ["minH"], 0);
  const width = measured.width + padX * 2 + borderX;
  const height = Math.max(minH, measured.height + padY * 2 + borderY);
  return { width, height };
}

/**
 * Build a geometry provider for createSlidingIndicator. The returned rect is
 * relative to the tablist box and includes the tray border/padding inset.
 */
export function createTabGeometry(
  options: TabGeometryOptions
): (index: number) => { left: number; top: number; width: number; height: number } | null {
  return (index: number) => {
    const list = options.items();
    if (index < 0 || index >= list.length) return null;
    const listSpec = resolveStyleSpec(options.listStyle() as StyleSpec);
    const baseSpec = resolveStyleSpec(options.tabStyle() as StyleSpec);
    const activeSpec = resolveStyleSpec(
      readReactive(options.activeTabStyle, {}) as StyleSpec
    );
    const labelSpec = resolveStyleSpec(options.labelStyle() as StyleSpec);
    const insetX =
      sideBorder(listSpec, "Left") + horizontalPadding(listSpec);
    const insetY = sideBorder(listSpec, "Top") + verticalPadding(listSpec);
    const gap = firstField(listSpec, ["gap"], 0);
    const active = options.activeIndex();
    let cursor = insetX;
    for (let i = 0; i < index; i++) {
      const isActive = i === active;
      const rect = itemRect(
        String(list[i].label ?? ""),
        itemSpec(baseSpec, activeSpec, isActive),
        labelSpec
      );
      cursor += rect.width + gap;
    }
    const rect = itemRect(
      String(list[index].label ?? ""),
      itemSpec(baseSpec, activeSpec, index === active),
      labelSpec
    );
    return { left: cursor, top: insetY, width: rect.width, height: rect.height };
  };
}
