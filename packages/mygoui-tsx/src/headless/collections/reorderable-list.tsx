import { Box, ButtonBase, Column, For, Row, Text, signal } from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import { useValueControl } from "../hooks";
import { readReactive, strOf } from "../../shared/reactive";
import { asArray, asStringArray, clampNumber, resolveStyle } from "./utils";

export interface ReorderableItem {
  id: string;
  label: string;
  description?: string;
  [key: string]: unknown;
}

export interface ReorderableListProps {
  items: Reactive<ReorderableItem[]>;
  order?: Reactive<string[]>;
  defaultOrder?: string[];
  onReorder?: (ids: string[], items: ReorderableItem[]) => void;
  /** Reference-style callback exposing moved row indices and insertion index. */
  onReorderRows?: (rows: number[], to: number) => void;
  /** Display 1-based tabular-nums position badge at row end. */
  showPosition?: boolean;
  positionStyle?: StyleSpec | (() => StyleSpec);
  /** Draw subtle 1px row dividers (default false). */
  showDividers?: boolean;
  /** Divider color token/hex used when showDividers is true. */
  dividerColor?: string;
  label?: Reactive<string>;
  rowHeight?: number;
  style?: StyleSpec | (() => StyleSpec);
  rowStyle?: (
    item: ReorderableItem,
    index: number,
    state: { dragging: () => boolean; dropTarget: () => boolean }
  ) => StyleSpec | (() => StyleSpec);
  handleStyle?:
    | StyleSpec
    | (() => StyleSpec)
    | ((
        item: ReorderableItem,
        state: { dragging: () => boolean; dropTarget: () => boolean }
      ) => StyleSpec | (() => StyleSpec));
  buttonStyle?: StyleSpec | (() => StyleSpec);
  labelStyle?: StyleSpec | (() => StyleSpec);
  descriptionStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  renderHandle?: (item: ReorderableItem, state: { dragging: () => boolean }) => unknown;
  renderMoveUp?: (item: ReorderableItem, disabled: () => boolean) => unknown;
  renderMoveDown?: (item: ReorderableItem, disabled: () => boolean) => unknown;
}

interface DragState {
  id: string;
  from: number;
  startY: number;
  target: number;
}

/**
 * Vertical list whose order can be changed with move-up/move-down buttons,
 * Arrow Up/Down on the drag handle, or pointer drag on the handle using G25
 * pointer events (windowY delta / rowHeight -> target index). The resulting
 * id order is emitted through `onReorder` and kept locally when uncontrolled.
 */
export function HeadlessReorderableList(props: ReorderableListProps): unknown {
  const orderCtrl = useValueControl<string[]>({
    value: props.order,
    defaultValue: props.defaultOrder ?? [],
    normalize: asStringArray,
  });
  const drag = signal<DragState | null>(null);
  const items = () => asArray<ReorderableItem>(readReactive<ReorderableItem[]>(props.items, []));
  const disabled = () => Boolean(readReactive(props.disabled, false));
  const orderIds = () => asStringArray(orderCtrl.read());
  const ordered = (): ReorderableItem[] => {
    const list = items();
    const ids = orderIds();
    if (ids.length === 0) return list.slice();
    const byId = new Map<string, ReorderableItem>();
    for (const item of list) byId.set(item.id, item);
    const out: ReorderableItem[] = [];
    for (const id of ids) {
      const item = byId.get(id);
      if (item) {
        out.push(item);
        byId.delete(id);
      }
    }
    for (const item of list) {
      if (byId.has(item.id)) out.push(item);
    }
    return out;
  };
  const moveItem = (from: number, to: number) => {
    if (disabled()) return;
    const list = ordered();
    if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return;
    const next = list.slice();
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    const ids = next.map((item) => item.id);
    orderCtrl.sync(ids);
    if (props.onReorder) props.onReorder(ids, next);
    if (props.onReorderRows) props.onReorderRows([from], to);
  };
  const onHandlePointer = (index: number, e: EventPayload) => {
    if (disabled()) return;
    const kind = String(e.kind || "");
    const button = e.button === undefined ? 0 : Number(e.button);
    const list = ordered();
    const item = list[index];
    if (!item) return;
    const y = Number(e.windowY !== undefined ? e.windowY : e.y ?? 0);
    if (kind === "press") {
      if (button !== 0) return;
      drag.set({ id: item.id, from: index, startY: y, target: index });
      return;
    }
    if (kind === "move") {
      const cur = drag.get();
      if (!cur) return;
      const rowH = Math.max(1, Number(props.rowHeight ?? 40) || 40);
      const target = clampNumber(cur.from + Math.round((y - cur.startY) / rowH), 0, list.length - 1);
      if (target !== cur.target) drag.set({ ...cur, target });
      return;
    }
    if (kind === "release" || kind === "cancel") {
      const cur = drag.get();
      if (!cur) return;
      drag.set(null);
      if (kind === "release") moveItem(cur.from, cur.target);
    }
  };
  const onHandleKeyDown = (index: number, e: EventPayload): boolean | void => {
    if (disabled()) return false;
    const key = String(e.key || "");
    if (!key) return false;
    const last = Math.max(0, ordered().length - 1);
    switch (key) {
      case "up":
        moveItem(index, Math.max(0, index - 1));
        return true;
      case "down":
        moveItem(index, Math.min(last, index + 1));
        return true;
      case "home":
        moveItem(index, 0);
        return true;
      case "end":
        moveItem(index, last);
        return true;
      default:
        return false;
    }
  };
  return (
    <Column
      role="list"
      label={props.label ?? "Reorderable list"}
      style={props.style}
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
    >
      <For each={ordered} key={(item: ReorderableItem, index: number) => item.id + "@" + index}>
        {(item: ReorderableItem, index: number) => {
          const state = {
            dragging: () => drag.get()?.id === item.id,
            dropTarget: () => drag.get()?.target === index,
          };
          const atStart = index <= 0;
          const atEnd = index >= ordered().length - 1;
          return (
            <Row
              role="listitem"
              label={item.label}
              style={() => ({
                position: "relative",
                direction: "horizontal",
                align: "center",
                gap: 8,
                w: "fill",
                minW: 0,
                h: Math.max(1, Number(props.rowHeight ?? 40) || 40),
                minH: Math.max(1, Number(props.rowHeight ?? 40) || 40),
                shrink: 0,
                ...resolveStyle(props.rowStyle?.(item, index, state)),
              })}
            >
              <Box
                role="button"
                label={"Drag " + (strOf(item.label) || item.id)}
                focusable={!disabled()}
                style={() => {
                  const hs = props.handleStyle;
                  const resolved =
                    typeof hs === "function"
                      ? (hs as any).length >= 2
                        ? resolveStyle((hs as any)(item, state))
                        : resolveStyle(hs as () => StyleSpec)
                      : hs || {};
                  return {
                    w: 26,
                    h: 26,
                    minW: 26,
                    minH: 26,
                    shrink: 0,
                    direction: "horizontal",
                    align: "center",
                    justify: "center",
                    ...resolved,
                  };
                }}
                onPointer={(e: EventPayload) => onHandlePointer(index, e)}
                onKeyDown={(e: EventPayload) => onHandleKeyDown(index, e)}
              >
                {props.renderHandle ? (
                  props.renderHandle(item, state)
                ) : (
                  <Text style={{ noWrap: true }}>⋮⋮</Text>
                )}
              </Box>
              <Column style={{ grow: 1, minW: 0, gap: 0 }}>
                <Text style={() => ({ noWrap: true, ...resolveStyle(props.labelStyle) })}>
                  {item.label}
                </Text>
                {item.description ? (
                  <Text style={() => ({ noWrap: true, ...resolveStyle(props.descriptionStyle) })}>
                    {item.description}
                  </Text>
                ) : null}
              </Column>
              <ButtonBase
                label={"Move " + (strOf(item.label) || item.id) + " up"}
                disabled={() => atStart || disabled()}
                style={props.buttonStyle}
                onClick={() => moveItem(index, index - 1)}
              >
                {props.renderMoveUp ? (
                  props.renderMoveUp(item, () => atStart || disabled())
                ) : (
                  <Text style={{ noWrap: true }}>↑</Text>
                )}
              </ButtonBase>
              <ButtonBase
                label={"Move " + (strOf(item.label) || item.id) + " down"}
                disabled={() => atEnd || disabled()}
                style={props.buttonStyle}
                onClick={() => moveItem(index, index + 1)}
              >
                {props.renderMoveDown ? (
                  props.renderMoveDown(item, () => atEnd || disabled())
                ) : (
                  <Text style={{ noWrap: true }}>↓</Text>
                )}
              </ButtonBase>
              {props.showPosition ? (
                <Text
                  style={() => ({
                    fontSize: 12,
                    fontFeatures: "tnum",
                    shrink: 0,
                    noWrap: true,
                    ...resolveStyle(props.positionStyle),
                  })}
                >
                  {String(index + 1).padStart(2, "0")}
                </Text>
              ) : null}
              {props.showDividers ? (
                <Box
                  style={() => ({
                    position: "absolute",
                    left: 0,
                    right: 0,
                    bottom: 0,
                    h: 1,
                    minH: 1,
                    bg: props.dividerColor || "#00000000",
                  })}
                />
              ) : null}
            </Row>
          );
        }}
      </For>
    </Column>
  );
}
