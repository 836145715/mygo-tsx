// Shared Overlay-based drawn menu panel for DropdownMenu, ContextMenu, Menu,
// Menubar and SplitButton. Renders reference menu panel/row geometry, check
// glyphs, descriptions/shortcuts and roving keyboard focus.

import { Box, ButtonBase, Column, For, Overlay, Row, Show, Text, createRef, effect, signal } from "@mygo-tsx/core";
import type { EventPayload, MenuItemDef, NodeHandle, Reactive, StyleSpec } from "@mygo-tsx/core";
import { consumeKey, isNavKey } from "../headless/commands/keyboard";
import { resolveCommandItemStyle, type CommandItemStyle } from "../headless/commands/model";
import { TypeScale, type Tokens } from "../theme";
import { UIArcIcon } from "./icons";
import { ArcCheckGlyph } from "./overlay-parts";
import { arcButtonFace, arcMenuMotion, arcMenuPanelFace, arcMenuRowFace, arcMenuSeparatorStyle } from "./overlay-styles";

export interface ArcMenuEntry extends MenuItemDef {
  description?: string;
  shortcut?: string;
  /** Checked items report menuitemradio instead of menuitemcheckbox. */
  radio?: boolean;
  /** Nested submenu entries opened from this row. */
  submenu?: ArcMenuEntry[];
}

export interface ArcMenuOverlayProps {
  t: Tokens;
  reduce: boolean;
  open: () => boolean;
  setOpen: (next: boolean) => void;
  /** Anchor ref attached to the trigger element rendered as a sibling. */
  anchor: { current: NodeHandle | null };
  label: () => string;
  items: () => ArcMenuEntry[];
  onPick: (item: ArcMenuEntry) => void;
  placement?: "top" | "bottom" | "left" | "right";
  align?: "start" | "center" | "end";
  offset?: number;
  panelStyle?: StyleSpec | (() => StyleSpec);
  itemStyle?: CommandItemStyle;
  separatorStyle?: StyleSpec | (() => StyleSpec);
  shortcutStyle?: StyleSpec | (() => StyleSpec);
  descriptionStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  role?: string;
  minWidth?: number;
}

export function ArcMenuOverlay(props: ArcMenuOverlayProps): unknown {
  const { t, reduce } = props;
  const itemRefs = new Map<number, NodeHandle>();
  let activeIndex = -1;
  let wasOpen = false;

  const enabledIndexes = (): number[] => {
    const out: number[] = [];
    const list = props.items();
    for (let i = 0; i < list.length; i++) {
      if (!list[i].separator && !list[i].disabled) out.push(i);
    }
    return out;
  };
  const focusAt = (slot: number) => {
    const enabled = enabledIndexes();
    if (enabled.length === 0) return;
    const idx = ((slot % enabled.length) + enabled.length) % enabled.length;
    activeIndex = enabled[idx];
    Promise.resolve().then(() => {
      itemRefs.get(enabled[idx])?.focus({ preventScroll: true, focusVisible: true });
    });
  };
  const moveFocus = (key: string) => {
    const enabled = enabledIndexes();
    if (enabled.length === 0) return;
    const currentSlot = enabled.indexOf(activeIndex);
    if (key === "home") {
      focusAt(0);
      return;
    }
    if (key === "end") {
      focusAt(enabled.length - 1);
      return;
    }
    if (currentSlot < 0) {
      focusAt(key === "up" ? enabled.length - 1 : 0);
      return;
    }
    focusAt(key === "down" ? currentSlot + 1 : currentSlot - 1);
  };
  const close = (focusTrigger: boolean) => {
    props.setOpen(false);
    if (focusTrigger) props.anchor.current?.focus({ preventScroll: true });
  };
  const onMenuKeyDown = (event: EventPayload): boolean | void => {
    const key = String(event.key || "").toLowerCase();
    if (key === "escape") {
      consumeKey(event);
      close(true);
      return true;
    }
    if (isNavKey(key)) {
      consumeKey(event);
      moveFocus(key);
      return true;
    }
    return false;
  };
  effect(() => {
    const open = props.open();
    if (open && !wasOpen) {
      wasOpen = true;
      activeIndex = -1;
      focusAt(0);
    } else if (!open) {
      wasOpen = false;
      activeIndex = -1;
    }
  });

  const panelStyle = (): StyleSpec => {
    const base = arcMenuPanelFace(t, { maxW: 280 });
    if (props.minWidth !== undefined) base.minW = props.minWidth;
    const extra = typeof props.panelStyle === "function" ? props.panelStyle() : props.panelStyle;
    return extra ? { ...base, ...extra } : base;
  };
  const baseItem = (item: ArcMenuEntry): StyleSpec => {
    const row = arcMenuRowFace(t, {
      fg: item.danger ? t.danger : t.foreground,
    });
    const override = resolveCommandItemStyle(props.itemStyle, item as any);
    const o = typeof override === "function" ? override() : override;
    return o ? { ...row, ...o } : row;
  };
  const shortcutStyle = (): StyleSpec => ({
    fg: t.textMuted,
    fontSize: TypeScale.xs,
    fontFamily: "monospace",
    noWrap: true,
    shrink: 0,
    ...(typeof props.shortcutStyle === "function" ? props.shortcutStyle() : props.shortcutStyle || {}),
  });
  const descriptionStyle = (): StyleSpec => ({
    fg: t.textMuted,
    fontSize: TypeScale.xs,
    noWrap: true,
    shrink: 0,
    ...(typeof props.descriptionStyle === "function" ? props.descriptionStyle() : props.descriptionStyle || {}),
  });
  const separatorStyle = (): StyleSpec => {
    const base = arcMenuSeparatorStyle(t);
    const o = typeof props.separatorStyle === "function" ? props.separatorStyle() : props.separatorStyle;
    return o ? { ...base, ...o } : base;
  };
  return (
    <Overlay
      open={props.open}
      onChange={(e: EventPayload) => props.setOpen(Boolean(e.value))}
      triggerMode="manual"
      anchor={props.anchor}
      placement={props.placement || "bottom"}
      align={props.align || "start"}
      offset={props.offset === undefined ? 6 : props.offset}
      label={props.label}
      role={props.role || "menu"}
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
      motion={arcMenuMotion(reduce)}
      style={panelStyle}
    >
      <Column style={{ w: "fill", minW: 0, gap: 0 }} onKeyDown={onMenuKeyDown}>
        <For
          each={() => props.items()}
          key={(item: ArcMenuEntry, index: number) =>
            item.separator ? "sep-" + index : item.value === undefined ? "item-" + item.label + "-" + index : "item-" + item.value
          }
        >
          {(item: ArcMenuEntry, index: number) =>
            item.separator ? (
              <Box role="separator" orientation="horizontal" style={separatorStyle} />
            ) : item.submenu && item.submenu.length > 0 ? (
              <ArcSubmenuRow
                t={t}
                reduce={reduce}
                item={item}
                rowStyle={() => baseItem(item)}
                submenuStyle={props.panelStyle}
                itemStyle={props.itemStyle}
                separatorStyle={props.separatorStyle}
                shortcutStyle={props.shortcutStyle}
                descriptionStyle={props.descriptionStyle}
                registerRef={(handle: NodeHandle | null) => {
                  if (handle) itemRefs.set(index, handle);
                  else itemRefs.delete(index);
                }}
                onFocus={(focus) => {
                  if (focus) activeIndex = index;
                }}
                onPick={(sub) => {
                  if (sub.disabled) return;
                  props.onPick(sub);
                }}
              />
            ) : (
              <ButtonBase
                ref={(handle: NodeHandle | null) => {
                  if (handle) itemRefs.set(index, handle);
                  else itemRefs.delete(index);
                }}
                label={item.label}
                role={item.radio ? "menuitemradio" : item.checked !== undefined ? "menuitemcheckbox" : "menuitem"}
                checked={item.checked}
                disabled={item.disabled}
                style={() => baseItem(item)}
                onFocusChange={(e: EventPayload) => {
                  if (e.value) activeIndex = index;
                }}
                onKeyDown={onMenuKeyDown}
                onClick={() => {
                  if (item.disabled) return;
                  props.onPick(item);
                }}
              >
                <Row style={{ direction: "horizontal", align: "center", gap: 8, w: "fill", minW: 0 }}>
                  <Text style={{ noWrap: true, grow: 1, minW: 0, fontSize: TypeScale.sm }}>{item.label}</Text>
                  {item.description ? <Text style={descriptionStyle}>{item.description}</Text> : null}
                  {item.shortcut ? <Text style={shortcutStyle}>{item.shortcut}</Text> : null}
                  <Show when={() => item.checked === true}>
                    <ArcCheckGlyph reduce={reduce} />
                  </Show>
                </Row>
              </ButtonBase>
            )
          }
        </For>
      </Column>
    </Overlay>
  );
}

function ArcSubmenuRow(props: {
  t: Tokens;
  reduce: boolean;
  item: ArcMenuEntry;
  rowStyle: () => StyleSpec;
  submenuStyle?: StyleSpec | (() => StyleSpec);
  itemStyle?: CommandItemStyle;
  separatorStyle?: StyleSpec | (() => StyleSpec);
  shortcutStyle?: StyleSpec | (() => StyleSpec);
  descriptionStyle?: StyleSpec | (() => StyleSpec);
  registerRef: (handle: NodeHandle | null) => void;
  onFocus: (focused: boolean) => void;
  onPick: (item: ArcMenuEntry) => void;
}): unknown {
  const { t, reduce, item } = props;
  const open = signal(false);
  const rowRef = createRef<NodeHandle>();
  const subItems = (): ArcMenuEntry[] => item.submenu || [];
  return (
    <Column style={{ w: "fill", minW: 0, gap: 0, position: "relative" }}>
      <ButtonBase
        ref={(handle: NodeHandle | null) => {
          rowRef.current = handle;
          props.registerRef(handle);
        }}
        label={item.label}
        role="menuitem"
        disabled={item.disabled}
        accessExpanded={() => open.get()}
        style={() => props.rowStyle()}
        onFocusChange={(e: EventPayload) => {
          if (e.value) props.onFocus(true);
        }}
        onKeyDown={(event: EventPayload) => {
          const key = String(event.key || "").toLowerCase();
          if (key === "right" || (key === "enter" && open.get())) {
            consumeKey(event);
            open.set(true);
            return true;
          }
          if (key === "left" && open.get()) {
            consumeKey(event);
            open.set(false);
            return true;
          }
          return false;
        }}
        onPointerEnter={() => {
          if (!item.disabled) open.set(true);
        }}
        onClick={() => {
          if (!item.disabled) open.set(!open.get());
        }}
      >
        <Row style={{ direction: "horizontal", align: "center", gap: 8, w: "fill", minW: 0 }}>
          <Text style={{ noWrap: true, grow: 1, minW: 0, fontSize: TypeScale.sm }}>{item.label}</Text>
          {item.shortcut ? (
            <Text style={{ fg: t.textMuted, fontSize: TypeScale.xs, fontFamily: "monospace", noWrap: true, shrink: 0 }}>
              {item.shortcut}
            </Text>
          ) : null}
          <UIArcIcon name="ChevronRight" size={14} tone="muted" accessHidden />
        </Row>
      </ButtonBase>
      <ArcMenuOverlay
        t={t}
        reduce={reduce}
        open={open.get}
        setOpen={(next) => open.set(next)}
        anchor={rowRef}
        label={() => item.label}
        items={subItems}
        onPick={(sub) => {
          props.onPick(sub);
          if (!sub.submenu) open.set(false);
        }}
        placement="right"
        align="start"
        offset={4}
        panelStyle={props.submenuStyle}
        itemStyle={props.itemStyle}
        separatorStyle={props.separatorStyle}
        shortcutStyle={props.shortcutStyle}
        descriptionStyle={props.descriptionStyle}
        disabled={item.disabled}
        minWidth={160}
      />
    </Column>
  );
}

/** Shared reference button face for menu triggers (36px Small, r18, px12). */
export function arcTriggerButtonStyle(
  t: Tokens,
  reduce: boolean,
  variant: "secondary" | "ghost" | "primary" | "danger",
  open: boolean,
  overrides?: StyleSpec
): StyleSpec {
  const face = arcButtonFace(t, variant);
  const base: StyleSpec = {
    direction: "horizontal",
    align: "center",
    justify: "center",
    w: "fit",
    h: "fit",
    minH: 36,
    px: 12,
    py: 0,
    gap: 8,
    shrink: 0,
    radius: 18,
    borderWidth: 1,
    fontSize: TypeScale.sm,
    fontWeight: TypeScale.labelWeight,
    cursor: "pointer",
    ...face,
    disabled: { ...(face.disabled || {}), cursor: "default" },
    animate: reduce
      ? { duration: -1, colors: true, pose: true, shadow: true }
      : { spring: { duration: 260, bounce: 0 }, colors: true, pose: true, shadow: true },
    pressed: { ...(face.pressed || {}), scale: reduce ? 1 : 0.97 },
  };
  if (open) {
    base.bg = t.surfaceMuted;
    base.fg = t.foreground;
    base.borderColor = t.borderStrong;
  }
  return overrides ? { ...base, ...overrides } : base;
}
