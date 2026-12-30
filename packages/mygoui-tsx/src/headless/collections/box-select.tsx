import { Box, For, Show, Text, signal } from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import { useValueControl } from "../hooks";
import { readReactive } from "../../shared/reactive";
import { asArray, asStringArray, resolveStyle } from "./utils";

export interface BoxSelectItem {
  id: string;
  label?: string;
  x: number;
  y: number;
  w?: number;
  h?: number;
}

export interface BoxSelectProps {
  items: Reactive<BoxSelectItem[]>;
  selected?: Reactive<string[]>;
  defaultSelected?: string[];
  onSelectionChange?: (ids: string[]) => void;
  label?: Reactive<string>;
  width?: number;
  height?: number;
  style?: StyleSpec | (() => StyleSpec);
  itemStyle?: (
    item: BoxSelectItem,
    state: { selected: () => boolean }
  ) => StyleSpec | (() => StyleSpec);
  marqueeStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
}

interface Marquee {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  base: string[];
}

function itemWidth(item: BoxSelectItem): number {
  return Math.max(1, Number(item.w ?? 88) || 88);
}

function itemHeight(item: BoxSelectItem): number {
  return Math.max(1, Number(item.h ?? 56) || 56);
}

function marqueeHits(m: Marquee, item: BoxSelectItem): boolean {
  const rx = Math.min(m.x1, m.x2);
  const ry = Math.min(m.y1, m.y2);
  const rw = Math.abs(m.x2 - m.x1);
  const rh = Math.abs(m.y2 - m.y1);
  const iw = itemWidth(item);
  const ih = itemHeight(item);
  if (rw < 1 && rh < 1) {
    return m.x1 >= item.x && m.x1 <= item.x + iw && m.y1 >= item.y && m.y1 <= item.y + ih;
  }
  return item.x < rx + rw && item.x + iw > rx && item.y < ry + rh && item.y + ih > ry;
}

function unique(ids: string[]): string[] {
  const out: string[] = [];
  for (const id of ids) if (!out.includes(id)) out.push(id);
  return out;
}

/**
 * Marquee selection surface. Items are positioned in container coordinates
 * (`x`/`y`/`w`/`h`); pressing the primary pointer and dragging paints a
 * selection rectangle whose intersecting items become selected. Hold Shift or
 * Ctrl to add to the existing selection, press a single item to pick it,
 * Ctrl/Cmd+A selects all and Escape clears.
 */
export function HeadlessBoxSelect(props: BoxSelectProps): unknown {
  const selectedCtrl = useValueControl<string[]>({
    value: props.selected,
    defaultValue: props.defaultSelected ?? [],
    onChange: props.onSelectionChange,
    normalize: asStringArray,
  });
  const drag = signal<Marquee | null>(null);
  const activeId = signal("");
  const anchorId = signal("");
  const items = () => asArray<BoxSelectItem>(readReactive<BoxSelectItem[]>(props.items, []));
  const selectedIds = () => asStringArray(selectedCtrl.read());
  const isSelected = (id: string) => selectedIds().includes(id);
  const disabled = () => Boolean(readReactive(props.disabled, false));
  const width = () => Math.max(1, Number(props.width ?? 340) || 340);
  const height = () => Math.max(1, Number(props.height ?? 190) || 190);
  const ordered = () => items().slice().sort((a, b) => a.y - b.y || a.x - b.x);
  const centerOf = (it: BoxSelectItem) => ({ x: it.x + itemWidth(it) / 2, y: it.y + itemHeight(it) / 2 });
  const neighbor = (cur: BoxSelectItem, key: string): BoxSelectItem | null => {
    const c = centerOf(cur);
    let best: BoxSelectItem | null = null;
    let bestScore = Number.POSITIVE_INFINITY;
    for (const it of ordered()) {
      if (it.id === cur.id) continue;
      const p = centerOf(it);
      const dx = p.x - c.x;
      const dy = p.y - c.y;
      let ok = false;
      let score = 0;
      if (key === "right" && dx > 1) {
        ok = true;
        score = dx + Math.abs(dy) * 2;
      } else if (key === "left" && dx < -1) {
        ok = true;
        score = -dx + Math.abs(dy) * 2;
      } else if (key === "down" && dy > 1) {
        ok = true;
        score = dy + Math.abs(dx) * 2;
      } else if (key === "up" && dy < -1) {
        ok = true;
        score = -dy + Math.abs(dx) * 2;
      }
      if (ok && score < bestScore) {
        best = it;
        bestScore = score;
      }
    }
    return best;
  };
  const applyMarquee = (m: Marquee, commit: boolean) => {
    const hits = items().filter((it) => marqueeHits(m, it)).map((it) => it.id);
    const next = unique([...m.base, ...hits]);
    const cur = selectedIds();
    if (next.length !== cur.length || next.some((id, i) => id !== cur[i])) {
      selectedCtrl.sync(next);
    } else if (commit && next.length === 0 && cur.length > 0) {
      selectedCtrl.sync([]);
    }
  };
  const onPointer = (e: EventPayload) => {
    if (disabled()) return;
    const kind = String(e.kind || "");
    const x = Number(e.x ?? 0);
    const y = Number(e.y ?? 0);
    const button = e.button === undefined ? 0 : Number(e.button);
    const mods = Array.isArray(e.mods) ? (e.mods as unknown[]).map(String) : [];
    const additive = mods.includes("shift") || mods.includes("ctrl") || mods.includes("super");
    if (kind === "press") {
      if (button !== 0) return;
      const m: Marquee = { x1: x, y1: y, x2: x, y2: y, base: additive ? selectedIds() : [] };
      drag.set(m);
      const pressedHits = items().filter((it) => marqueeHits(m, it));
      if (pressedHits.length > 0) {
        activeId.set(pressedHits[0].id);
        anchorId.set(pressedHits[0].id);
      }
      if (!additive) {
        // Clear stale selection immediately unless the press lands on an item.
        const hits = items().filter((it) => marqueeHits(m, it)).map((it) => it.id);
        if (hits.length === 0 && selectedIds().length > 0) selectedCtrl.sync([]);
      }
      return;
    }
    if (kind === "move") {
      const cur = drag.get();
      if (!cur) return;
      const next: Marquee = { ...cur, x2: x, y2: y };
      drag.set(next);
      applyMarquee(next, false);
      return;
    }
    if (kind === "release" || kind === "cancel") {
      const cur = drag.get();
      if (!cur) return;
      if (kind === "release") {
        const next: Marquee = { ...cur, x2: x, y2: y };
        applyMarquee(next, true);
      }
      drag.set(null);
    }
  };
  const onKeyDown = (e: EventPayload): boolean | void => {
    if (disabled()) return false;
    const key = String(e.key || "");
    const mods = Array.isArray(e.mods) ? (e.mods as unknown[]).map(String) : [];
    if (key === "escape") {
      selectedCtrl.sync([]);
      activeId.set("");
      anchorId.set("");
      return true;
    }
    if (key === "a" && (mods.includes("ctrl") || mods.includes("super"))) {
      selectedCtrl.sync(items().map((it) => it.id));
      return true;
    }
    if (key === "left" || key === "right" || key === "up" || key === "down") {
      const list = ordered();
      if (list.length === 0) return false;
      const shift = mods.includes("shift");
      let cur: BoxSelectItem | undefined = list.find((it) => it.id === activeId.get());
      if (!cur) {
        cur = (shift && anchorId.get() ? list.find((it) => it.id === anchorId.get()) : undefined) || list[0];
      }
      const next = neighbor(cur, key) || cur;
      const fromId = shift ? anchorId.get() || cur.id : next.id;
      if (shift) {
        const a = list.findIndex((it) => it.id === fromId);
        const b = list.findIndex((it) => it.id === next.id);
        if (a >= 0 && b >= 0) {
          const lo = Math.min(a, b);
          const hi = Math.max(a, b);
          selectedCtrl.sync(list.slice(lo, hi + 1).map((it) => it.id));
        }
        activeId.set(next.id);
        anchorId.set(fromId);
      } else {
        selectedCtrl.sync([next.id]);
        activeId.set(next.id);
        anchorId.set(next.id);
      }
      return true;
    }
    return false;
  };
  const rect = () => {
    const m = drag.get();
    if (!m) return { x: 0, y: 0, w: 0, h: 0 };
    return {
      x: Math.min(m.x1, m.x2),
      y: Math.min(m.y1, m.y2),
      w: Math.abs(m.x2 - m.x1),
      h: Math.abs(m.y2 - m.y1),
    };
  };
  return (
    <Box
      role="listbox"
      label={props.label ?? "Box selection"}
      focusable
      onPointer={onPointer}
      onKeyDown={onKeyDown}
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
      style={() => ({
        position: "relative",
        w: width(),
        h: height(),
        minW: 0,
        minH: 0,
        overflow: "clip",
        ...resolveStyle(props.style),
      })}
    >
      <For each={() => items()} key={(item: BoxSelectItem) => item.id}>
        {(item: BoxSelectItem) => {
          const state = { selected: () => isSelected(item.id) };
          return (
            <Box
              role="option"
              label={item.label ?? item.id}
              accessSelected={() => isSelected(item.id)}
              style={() => ({
                position: "absolute",
                left: item.x,
                top: item.y,
                w: itemWidth(item),
                h: itemHeight(item),
                direction: "horizontal",
                align: "center",
                justify: "center",
                ...resolveStyle(props.itemStyle?.(item, state)),
              })}
            >
              <Text style={{ noWrap: true }}>{item.label ?? item.id}</Text>
            </Box>
          );
        }}
      </For>
      <Show when={() => drag.get() !== null}>
        <Box
          label="box-select-marquee"
          style={() => {
            const r = rect();
            return {
              position: "absolute",
              left: r.x,
              top: r.y,
              w: r.w,
              h: r.h,
              ...resolveStyle(props.marqueeStyle),
            };
          }}
        />
      </Show>
    </Box>
  );
}
