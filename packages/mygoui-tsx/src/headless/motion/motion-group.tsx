import { Column, For, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { readReactive, strOf } from "../../shared/reactive";
import { resolveStyleSpec } from "../../shared/style";

export interface MotionGroupItem {
  id?: string | number;
  key?: string | number;
  label?: string;
  text?: string;
  content?: unknown;
}

export interface HeadlessMotionGroupProps {
  items: Reactive<Array<MotionGroupItem | string | number>>;
  label?: Reactive<string>;
  stagger?: number;
  duration?: number;
  delay?: number;
  enterFrom?: "up" | "down" | "fade" | "scale";
  replay?: Reactive<number>;
  reducedMotion?: Reactive<boolean>;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  style?: StyleSpec | (() => StyleSpec);
  itemStyle?: StyleSpec | (() => StyleSpec);
  textStyle?: StyleSpec | (() => StyleSpec);
  renderItem?: (
    item: MotionGroupItem,
    index: number,
    state: { reduce: () => boolean; replay: () => number }
  ) => unknown;
}

interface NormalizedMotionItem {
  id: string;
  label: string;
  content?: unknown;
}

function normalizeItems(raw: unknown): NormalizedMotionItem[] {
  if (!Array.isArray(raw)) return [];
  const out: NormalizedMotionItem[] = [];
  for (let i = 0; i < raw.length; i++) {
    const entry = raw[i];
    if (entry && typeof entry === "object") {
      const obj = entry as Record<string, unknown>;
      const id = String(obj.id ?? obj.key ?? i);
      const label = String(obj.label ?? obj.text ?? obj.title ?? id);
      out.push({ id, label, content: obj.content });
    } else if (entry !== undefined && entry !== null) {
      out.push({ id: String(entry), label: String(entry) });
    }
  }
  return out;
}

function enterPose(mode: HeadlessMotionGroupProps["enterFrom"]): {
  enter: { opacity: number; y?: number; scale?: number };
  exit: { opacity: number; y?: number; scale?: number };
} {
  if (mode === "fade") return { enter: { opacity: 0 }, exit: { opacity: 0 } };
  if (mode === "down") return { enter: { opacity: 0, y: -12 }, exit: { opacity: 0, y: 6 } };
  if (mode === "scale") return { enter: { opacity: 0, scale: 0.92 }, exit: { opacity: 0, scale: 0.96 } };
  return { enter: { opacity: 0, y: 12 }, exit: { opacity: 0, y: -6 } };
}

/**
 * Staggered enter/exit orchestration for a keyed item collection. Each item
 * uses declarative MyGo enter/exit/animate delays based on its index (no JS
 * frame loop); changing `items` animates entering/exiting keys, and changing
 * `replay` remounts the items so the enter stagger runs again.
 */
export function HeadlessMotionGroup(props: HeadlessMotionGroupProps): unknown {
  const items = () => normalizeItems(readReactive(props.items, []));
  const disabled = () => Boolean(readReactive(props.disabled, false));
  const reduce = () => disabled() || Boolean(readReactive(props.reducedMotion, false));
  const stagger = () => {
    const n = Number(props.stagger ?? 35);
    return Number.isFinite(n) && n >= 0 ? n : 35;
  };
  const duration = () => {
    const n = Number(props.duration ?? 220);
    return Number.isFinite(n) && n >= 0 ? n : 220;
  };
  const baseDelay = () => {
    const n = Number(props.delay ?? 0);
    return Number.isFinite(n) && n >= 0 ? n : 0;
  };
  const replay = () => Math.floor(Number(readReactive(props.replay, 0)) || 0);
  const pose = enterPose(props.enterFrom);
  return (
    <Column
      role="list"
      label={props.label ?? "Motion group"}
      style={props.style}
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
    >
      <For
        each={items}
        key={(item: NormalizedMotionItem, index: number) => item.id + "@" + index + "@" + replay()}
      >
        {(item: NormalizedMotionItem, index: number) => (
          <Column
            role="listitem"
            label={item.label}
            style={(): StyleSpec => {
              const off = reduce();
              const delayIndex = Math.min(index, 8);
              return {
                ...resolveStyleSpec(props.itemStyle),
                enter: pose.enter,
                exit: pose.exit,
                animate: {
                  duration: off ? 0 : duration(),
                  delay: off ? 0 : baseDelay() + delayIndex * stagger(),
                  easing: "easeOut",
                  opacity: true,
                  pose: true,
                  exitDuration: off ? 0 : Math.min(duration(), 180),
                  exitDelay: off ? 0 : delayIndex * stagger() * 0.5,
                },
              };
            }}
          >
            {props.renderItem ? (
              props.renderItem(item, index, { reduce, replay })
            ) : item.content !== undefined ? (
              item.content
            ) : (
              <Text style={props.textStyle}>{() => strOf(item.label)}</Text>
            )}
          </Column>
        )}
      </For>
    </Column>
  );
}
