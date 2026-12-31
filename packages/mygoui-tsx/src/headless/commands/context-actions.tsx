import { Box, ButtonBase, Column, For, Row, Show, Text, createRef, effect, signal } from "@mygo-tsx/core";
import type { EventPayload, MenuItemDef, NodeHandle, Reactive, StyleSpec } from "@mygo-tsx/core";
import { useOpenControl } from "../hooks";
import { readReactive, strOf } from "../../shared/reactive";
import { consumeKey, isNavKey } from "./keyboard";
import { resolveCommandItemStyle, type CommandItemStyle } from "./model";

export interface ContextActionItem extends MenuItemDef {
  description?: string;
  shortcut?: string;
  /** Checked items report menuitemradio instead of menuitemcheckbox. */
  radio?: boolean;
  /** Nested submenu entries opened from this row. */
  submenu?: ContextActionItem[];
}

export type ContextActionsTargetState = {
  open: () => boolean;
  toggle: () => void;
  openNow: () => void;
};

export interface HeadlessContextActionsProps {
  targetLabel: Reactive<string>;
  items: Reactive<ContextActionItem[]>;
  open?: Reactive<boolean>;
  defaultOpen?: boolean;
  label?: Reactive<string>;
  openOn?: "click" | "context" | "both";
  renderTarget?: (state: ContextActionsTargetState) => unknown;
  onOpenChange?: (open: boolean) => void;
  onSelect?: (value: string, item: ContextActionItem) => void;
  style?: StyleSpec | (() => StyleSpec);
  targetStyle?: StyleSpec | (() => StyleSpec);
  menuStyle?: StyleSpec | (() => StyleSpec);
  itemStyle?: CommandItemStyle;
  separatorStyle?: StyleSpec | (() => StyleSpec);
  shortcutStyle?: StyleSpec | (() => StyleSpec);
  descriptionStyle?: StyleSpec | (() => StyleSpec);
  backdropStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
}

function asActions(raw: unknown): ContextActionItem[] {
  return Array.isArray(raw) ? (raw as ContextActionItem[]) : [];
}

/**
 * Contextual action menu attached to a focusable target. The trigger opens
 * from activation/right-click (controlled by `openOn`); the popup is a
 * role=menu with menuitem/menuitemcheckbox roles, arrow/Home/End navigation
 * and Escape/outside-press dismissal implemented through G25 consumable keys
 * and ref focus. Selecting an item closes the panel and restores focus.
 */
export function HeadlessContextActions(props: HeadlessContextActionsProps): unknown {
  const ctrl = useOpenControl({
    open: props.open,
    defaultOpen: props.defaultOpen,
    onChange: props.onOpenChange,
  });
  const openOn = props.openOn || "both";
  const targetRef = createRef<NodeHandle>();
  const itemRefs = new Map<number, NodeHandle>();
  const pendingFocus = signal(false);
  let wasOpen = false;

  const items = (): ContextActionItem[] => asActions(readReactive<ContextActionItem[]>(props.items, []));
  const enabledIndexes = (): number[] => {
    const list = items();
    const out: number[] = [];
    for (let i = 0; i < list.length; i++) {
      if (!list[i].separator && !list[i].disabled) out.push(i);
    }
    return out;
  };
  const deferFocus = (handle: NodeHandle | null | undefined) => {
    if (!handle) return;
    // Wait one microtask so newly mounted host nodes are committed before the
    // focus action runs (G25 ref callbacks fire during the reactive flush).
    Promise.resolve().then(() => {
      handle.focus({ preventScroll: true, focusVisible: true });
    });
  };
  const focusAt = (slot: number) => {
    const enabled = enabledIndexes();
    if (enabled.length === 0) {
      targetRef.current?.focus({ preventScroll: true });
      return;
    }
    const idx = ((slot % enabled.length) + enabled.length) % enabled.length;
    const handle = itemRefs.get(enabled[idx]);
    deferFocus(handle);
  };
  const moveFocus = (key: string) => {
    const enabled = enabledIndexes();
    if (enabled.length === 0) return;
    let current = -1;
    enabled.forEach((idx, slot) => {
      const handle = itemRefs.get(idx);
      if (handle && handle.id === currentFocusId) current = slot;
    });
    if (key === "home") {
      focusAt(0);
      return;
    }
    if (key === "end") {
      focusAt(enabled.length - 1);
      return;
    }
    if (current < 0) {
      focusAt(key === "up" ? enabled.length - 1 : 0);
      return;
    }
    focusAt(key === "down" ? current + 1 : current - 1);
  };
  // Track the focused item id cheaply from focus events on each row.
  let currentFocusId = -1;
  const close = () => {
    pendingFocus.set(false);
    ctrl.sync(false);
    targetRef.current?.focus({ preventScroll: true });
  };
  effect(() => {
    const open = ctrl.read();
    if (open && !wasOpen) {
      wasOpen = true;
      pendingFocus.set(true);
    } else if (!open) {
      wasOpen = false;
      pendingFocus.set(false);
    }
  });
  const pick = (item: ContextActionItem) => {
    if (item.disabled) return;
    const value = item.value === undefined ? item.label : item.value;
    if (props.onSelect) props.onSelect(value, item);
    pendingFocus.set(false);
    ctrl.sync(false);
    targetRef.current?.focus({ preventScroll: true });
  };
  const onMenuKeyDown = (event: EventPayload): boolean | void => {
    const key = String(event.key || "");
    if (key === "escape") {
      consumeKey(event);
      close();
      return true;
    }
    if (isNavKey(key)) {
      consumeKey(event);
      moveFocus(key);
      return true;
    }
    return false;
  };
  const onTargetKeyDown = (event: EventPayload): boolean | void => {
    if (props.disabled !== undefined && Boolean(readReactive(props.disabled))) return false;
    const key = String(event.key || "");
    if (key === "escape" && ctrl.read()) {
      consumeKey(event);
      close();
      return true;
    }
    if (key === "enter" || key === "space") {
      consumeKey(event);
      if (ctrl.read()) {
        pendingFocus.set(false);
        ctrl.sync(false);
      } else {
        pendingFocus.set(true);
        ctrl.sync(true);
      }
      return true;
    }
    if (ctrl.read() && (key === "down" || key === "up")) {
      consumeKey(event);
      focusAt(key === "down" ? 0 : -1);
      return true;
    }
    return false;
  };
  const state: ContextActionsTargetState = {
    open: () => ctrl.read(),
    toggle: () => {
      pendingFocus.set(!ctrl.read());
      ctrl.sync(!ctrl.read());
    },
    openNow: () => {
      pendingFocus.set(true);
      ctrl.sync(true);
    },
  };
  const rootStyle = (): StyleSpec => {
    const raw = typeof props.style === "function" ? props.style() : props.style || {};
    return { position: "relative", w: "fit", zIndex: 30, ...(raw as any) };
  };
  const menuStyle = (): StyleSpec => {
    const raw = typeof props.menuStyle === "function" ? props.menuStyle() : props.menuStyle || {};
    return {
      position: "absolute",
      top: 38,
      left: 0,
      zIndex: 25,
      p: 4,
      minW: 190,
      gap: 2,
      radius: 10,
      ...(raw as any),
    };
  };
  const backdropStyle = (): StyleSpec => {
    const raw =
      typeof props.backdropStyle === "function" ? props.backdropStyle() : props.backdropStyle || {};
    return {
      position: "absolute",
      top: -1200,
      left: -1200,
      w: 2400,
      h: 2400,
      zIndex: 24,
      bg: "#00000000",
      ...(raw as any),
    };
  };
  const label = () => {
    if (props.label !== undefined) return strOf(props.label);
    return strOf(props.targetLabel);
  };
  return (
    <Column style={rootStyle} hidden={props.hidden} disabled={props.disabled} key={props.key}>
      <Box
        ref={targetRef}
        label={props.targetLabel}
        role="button"
        focusable
        accessExpanded={ctrl.read}
        disabled={props.disabled}
        style={props.targetStyle}
        onClick={() => {
          if (props.disabled !== undefined && Boolean(readReactive(props.disabled))) return;
          if (openOn === "context") return;
          state.toggle();
        }}
        onKeyDown={onTargetKeyDown}
        onPointer={(e: EventPayload) => {
          if (props.disabled !== undefined && Boolean(readReactive(props.disabled))) return;
          if (openOn === "click") return;
          if (Number(e.button) === 1 && e.kind === "press") state.openNow();
        }}
      >
        {props.renderTarget ? (
          props.renderTarget(state)
        ) : (
          <Row style={{ direction: "horizontal", align: "center", gap: 6, w: "fill", justify: "center" }}>
            <Text style={{ noWrap: true }}>{() => strOf(props.targetLabel)}</Text>
          </Row>
        )}
      </Box>
      <Show when={ctrl.read}>
        <Box
          label="context-actions-backdrop"
          accessHidden
          style={backdropStyle}
          onClick={() => {
            pendingFocus.set(false);
            ctrl.sync(false);
          }}
        />
        <Column role="menu" label={label} style={menuStyle}>
          <For
            each={items}
            key={(item: ContextActionItem, index: number) =>
              item.separator ? "sep-" + index : item.value === undefined ? "item-" + item.label + "-" + index : "item-" + item.value
            }
          >
            {(item: ContextActionItem, index: number) =>
              item.separator ? (
                <Box
                  role="separator"
                  orientation="horizontal"
                  style={props.separatorStyle || { w: "fill", h: 1, shrink: 0 }}
                />
              ) : (
                <ButtonBase
                  ref={(handle: NodeHandle | null) => {
                    if (handle) {
                      itemRefs.set(index, handle);
                      if (ctrl.read() && pendingFocus.get()) {
                        pendingFocus.set(false);
                        deferFocus(handle);
                      }
                    } else {
                      itemRefs.delete(index);
                    }
                  }}
                  label={item.label}
                  role={item.checked !== undefined ? "menuitemcheckbox" : "menuitem"}
                  checked={item.checked}
                  disabled={item.disabled}
                  style={resolveCommandItemStyle(props.itemStyle, item as any)}
                  onFocusChange={(e: EventPayload) => {
                    if (e.value) currentFocusId = (e.target as number) ?? currentFocusId;
                  }}
                  onKeyDown={onMenuKeyDown}
                  onClick={() => pick(item)}
                >
                  <Row style={{ direction: "horizontal", align: "center", gap: 8, w: "fill", minW: 0 }}>
                    <Text style={{ noWrap: true, grow: 1 }}>{item.label}</Text>
                    {item.description ? (
                      <Text style={props.descriptionStyle}>{item.description}</Text>
                    ) : null}
                    {item.shortcut ? (
                      <Text style={props.shortcutStyle}>{item.shortcut}</Text>
                    ) : null}
                    {item.checked ? <Text style={{ noWrap: true }}>✓</Text> : null}
                  </Row>
                </ButtonBase>
              )
            }
          </For>
        </Column>
      </Show>
    </Column>
  );
}
