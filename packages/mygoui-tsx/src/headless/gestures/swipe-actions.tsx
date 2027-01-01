import { ButtonBase, Column, For, Row, Show, Text, signal } from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import { useValueControl } from "../hooks";
import { readReactive } from "../../shared/reactive";
import { resolveStyleSpec } from "../../shared/style";
import {
  clampValue,
  consumeGestureKey,
  isPrimaryPointer,
  pointerKind,
  pointerPoint,
} from "./utils";

export type SwipeActionTone = "neutral" | "accent" | "danger";

export interface SwipeActionDef {
  id: string;
  label: string;
  tone?: SwipeActionTone;
}

export interface SwipeActionItem {
  id: string;
  label: string;
  description?: string;
  actions?: SwipeActionDef[];
}

export interface HeadlessSwipeActionsProps {
  items: Reactive<SwipeActionItem[]>;
  actions?: Reactive<SwipeActionDef[]>;
  openId?: Reactive<string | null>;
  defaultOpenId?: string | null;
  threshold?: number;
  actionWidth?: number;
  label?: Reactive<string>;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  onOpenChange?: (id: string | null) => void;
  onAction?: (actionId: string, itemId: string, action: SwipeActionDef) => void;
  style?: StyleSpec | (() => StyleSpec);
  rowStyle?: StyleSpec | (() => StyleSpec);
  contentStyle?: StyleSpec | (() => StyleSpec);
  actionsStyle?: StyleSpec | (() => StyleSpec);
  actionStyle?: StyleSpec | (() => StyleSpec);
  actionStyleFor?: (action: SwipeActionDef, item: SwipeActionItem) => StyleSpec | (() => StyleSpec);
  labelStyle?: StyleSpec | (() => StyleSpec);
  descriptionStyle?: StyleSpec | (() => StyleSpec);
  toggleStyle?: StyleSpec | (() => StyleSpec);
  renderToggle?: (item: SwipeActionItem, open: () => boolean) => unknown;
}

interface SwipeDrag {
  id: string;
  startX: number;
  startOffset: number;
}

function normalizeItems(raw: unknown): SwipeActionItem[] {
  if (!Array.isArray(raw)) return [];
  const out: SwipeActionItem[] = [];
  for (let i = 0; i < raw.length; i++) {
    const entry = raw[i];
    if (entry && typeof entry === "object") {
      const obj = entry as Record<string, unknown>;
      const id = String(obj.id ?? i);
      const label = String(obj.label ?? obj.title ?? id);
      const actions = Array.isArray(obj.actions)
        ? (obj.actions as SwipeActionDef[])
        : undefined;
      out.push({
        id,
        label,
        description: obj.description === undefined ? undefined : String(obj.description),
        actions,
      });
    } else if (typeof entry === "string" || typeof entry === "number") {
      out.push({ id: String(entry), label: String(entry) });
    }
  }
  return out;
}

/** Normalize null/undefined open state to null and other values to string id. */
function normalizeOpen(raw: unknown): string | null {
  if (raw === null || raw === undefined || raw === "") return null;
  return String(raw);
}

/**
 * Swipeable action row list. Pointer drags translate the content row to
 * reveal per-item action buttons; releasing past `threshold` opens the row,
 * otherwise it snaps closed. Keyboard users can focus a row and use
 * Left/Right/Escape/Enter/Space, and each row exposes an explicit
 * Show/Hide actions button as a non-pointer fallback.
 */
export function HeadlessSwipeActions(props: HeadlessSwipeActionsProps): unknown {
  const openCtrl = useValueControl<string | null>({
    value: props.openId,
    defaultValue: props.defaultOpenId ?? null,
    onChange: props.onOpenChange,
    normalize: normalizeOpen,
  });
  const drag = signal<SwipeDrag | null>(null);
  const dragOffset = signal(0);
  const items = () => normalizeItems(readReactive<SwipeActionItem[]>(props.items, []));
  const disabled = () => Boolean(readReactive(props.disabled, false));
  const openId = () => openCtrl.read();
  const actionWidth = () => Math.max(1, Number(props.actionWidth ?? 88) || 88);
  const threshold = () => Math.max(1, Number(props.threshold ?? 44) || 44);
  const actionsFor = (item: SwipeActionItem): SwipeActionDef[] => {
    if (item.actions && item.actions.length > 0) return item.actions;
    const shared = readReactive<SwipeActionDef[]>(props.actions, []);
    return Array.isArray(shared) ? shared : [];
  };
  const widthFor = (item: SwipeActionItem): number =>
    actionWidth() * Math.max(1, actionsFor(item).length);
  const offsetFor = (item: SwipeActionItem): number => {
    const cur = drag.get();
    if (cur && cur.id === item.id) return clampValue(dragOffset.get(), 0, widthFor(item));
    return openId() === item.id ? widthFor(item) : 0;
  };
  const setOpen = (id: string | null) => {
    if (openId() === id) return;
    openCtrl.sync(id);
  };
  const runAction = (item: SwipeActionItem, action: SwipeActionDef) => {
    if (disabled()) return;
    setOpen(null);
    if (props.onAction) props.onAction(action.id, item.id, action);
  };
  const onPointer = (item: SwipeActionItem, event: EventPayload) => {
    if (disabled()) return;
    const kind = pointerKind(event);
    if (kind === "press") {
      if (!isPrimaryPointer(event)) return;
      const startX = pointerPoint(event).x;
      const startOffset = openId() === item.id ? widthFor(item) : 0;
      drag.set({ id: item.id, startX, startOffset });
      dragOffset.set(startOffset);
      return;
    }
    if (kind === "move") {
      const cur = drag.get();
      if (!cur || cur.id !== item.id) return;
      const delta = cur.startX - pointerPoint(event).x;
      dragOffset.set(clampValue(cur.startOffset + delta, 0, widthFor(item)));
      return;
    }
    if (kind === "release" || kind === "cancel") {
      const cur = drag.get();
      if (!cur || cur.id !== item.id) return;
      const offset = dragOffset.get();
      drag.set(null);
      dragOffset.set(0);
      if (kind === "cancel") return;
      setOpen(offset >= threshold() ? item.id : null);
    }
  };
  const onKeyDown = (item: SwipeActionItem, event: EventPayload): boolean | void => {
    if (disabled()) return false;
    const key = String(event.key || "");
    if (key === "left") {
      setOpen(item.id);
      return consumeGestureKey(event);
    }
    if (key === "right" || key === "escape") {
      setOpen(null);
      return consumeGestureKey(event);
    }
    if (key === "enter" || key === "space") {
      setOpen(openId() === item.id ? null : item.id);
      return consumeGestureKey(event);
    }
    return false;
  };
  const toggle = (item: SwipeActionItem) => {
    if (disabled()) return;
    setOpen(openId() === item.id ? null : item.id);
  };
  return (
    <Column
      role="list"
      label={props.label ?? "Swipe actions"}
      style={props.style}
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
    >
      <For each={items} key={(item: SwipeActionItem) => item.id}>
        {(item: SwipeActionItem) => {
          const isOpen = () => openId() === item.id;
          const acts = () => actionsFor(item);
          const width = () => widthFor(item);
          return (
            <Row
              role="listitem"
              label={item.label}
              style={(): StyleSpec => ({
                position: "relative",
                direction: "horizontal",
                align: "center",
                w: "fill",
                minW: 0,
                shrink: 0,
                overflow: "clip",
                ...resolveStyleSpec(props.rowStyle),
              })}
            >
              <Row
                role="group"
                label={"Swipe actions for " + item.label}
                focusable={!disabled()}
                disabled={props.disabled}
                onPointer={(event: EventPayload) => onPointer(item, event)}
                onKeyDown={(event: EventPayload) => onKeyDown(item, event)}
                style={(): StyleSpec => ({
                  direction: "horizontal",
                  align: "center",
                  gap: 8,
                  w: "fill",
                  minW: 0,
                  shrink: 0,
                  x: -offsetFor(item),
                  ...resolveStyleSpec(props.contentStyle),
                })}
              >
                <Column style={{ grow: 1, minW: 0, gap: 2 }}>
                  <Text
                    style={(): StyleSpec => ({
                      noWrap: true,
                      ...resolveStyleSpec(props.labelStyle),
                    })}
                  >
                    {item.label}
                  </Text>
                  <Show when={() => Boolean(item.description)}>
                    <Text
                      style={(): StyleSpec => ({
                        noWrap: true,
                        ...resolveStyleSpec(props.descriptionStyle),
                      })}
                    >
                      {item.description || ""}
                    </Text>
                  </Show>
                </Column>
                {props.renderToggle ? (
                  props.renderToggle(item, isOpen)
                ) : (
                  <ButtonBase
                    label={() =>
                      (isOpen() ? "Hide actions for " : "Show actions for ") + item.label
                    }
                    disabled={props.disabled}
                    style={(): StyleSpec => ({
                      w: "fit",
                      shrink: 0,
                      ...resolveStyleSpec(props.toggleStyle),
                    })}
                    onClick={() => toggle(item)}
                  >
                    <Text style={{ noWrap: true }}>{() => (isOpen() ? "Hide" : "Actions")}</Text>
                  </ButtonBase>
                )}
              </Row>
              <Show when={() => offsetFor(item) > 0}>
                <Row
                  style={(): StyleSpec => ({
                    position: "absolute",
                    top: 0,
                    right: 0,
                    h: "fill",
                    w: width(),
                    direction: "horizontal",
                    align: "center",
                    justify: "end",
                    ...resolveStyleSpec(props.actionsStyle),
                  })}
                >
                <For each={acts} key={(action: SwipeActionDef) => action.id}>
                  {(action: SwipeActionDef) => (
                    <ButtonBase
                      label={action.label}
                      accessHidden={() => !isOpen()}
                      disabled={props.disabled}
                      style={(): StyleSpec => ({
                        h: "fill",
                        minW: actionWidth(),
                        w: actionWidth(),
                        px: 0,
                        py: 0,
                        radius: 0,
                        borderWidth: 0,
                        ...resolveStyleSpec(props.actionStyle),
                        ...resolveStyleSpec(props.actionStyleFor?.(action, item)),
                      })}
                      onClick={() => runAction(item, action)}
                    >
                      <Text style={{ noWrap: true }}>{action.label}</Text>
                    </ButtonBase>
                  )}
                  </For>
                </Row>
              </Show>
            </Row>
          );
        }}
      </For>
    </Column>
  );
}
