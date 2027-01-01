// Shared Overlay-based drawn menu panel for DropdownMenu, ContextMenu, Menu,
// Menubar and SplitButton. Renders reference menu panel/row geometry, check
// marks, descriptions/shortcuts and roving keyboard focus.

import { Box, ButtonBase, Column, For, Overlay, Text, createRef, effect, signal } from "@mygo-tsx/core";
import type { EventPayload, MenuItemDef, NodeHandle, OverlayMotionSpec, Reactive, StyleSpec } from "@mygo-tsx/core";
import { consumeKey, isNavKey } from "../headless/commands/keyboard";
import { resolveCommandItemStyle, type CommandItemStyle } from "../headless/commands/model";
import { TypeScale, type Tokens } from "../theme";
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
  /** Where focus goes when the panel opens: its own menu panel (root menu
   *  button click), the first item (keyboard-opened submenu), or nowhere
   *  (pointer-opened submenu, which leaves the keyboard on its parent row). */
  openFocus?: () => "panel" | "first" | "none";
  /** Element focus returns to on Escape/close (defaults to anchor). */
  focusReturn?: { current: NodeHandle | null };
  /** Panel enter/exit motion override. Submenus inherit their parent's. */
  motion?: OverlayMotionSpec;
}

export function ArcMenuOverlay(props: ArcMenuOverlayProps): unknown {
  const { t } = props;
  const itemRefs = new Map<number, NodeHandle>();
  const panelRef = createRef<NodeHandle>();
  // Content must disappear before the open=false op so MyGo's exit frame
  // keeps only the blank panel surface (reference retires panel children
  // immediately when the menu starts leaving).
  const contentVisible = signal(true);
  let activeIndex = -1;
  let wasOpen = false;
  let openSubmenuIndex = -1;
  let openSubmenuClose: (() => void) | null = null;

  const closeSubmenu = (except: number) => {
    if (openSubmenuIndex !== -1 && openSubmenuIndex !== except && openSubmenuClose) {
      const close = openSubmenuClose;
      openSubmenuIndex = -1;
      openSubmenuClose = null;
      close();
    }
  };

  const enabledIndexes = (): number[] => {
    const out: number[] = [];
    const list = props.items();
    for (let i = 0; i < list.length; i++) {
      if (!list[i].separator && !list[i].disabled) out.push(i);
    }
    return out;
  };
  const focusAt = (slot: number, focusVisible = true) => {
    const enabled = enabledIndexes();
    if (enabled.length === 0) return;
    const idx = ((slot % enabled.length) + enabled.length) % enabled.length;
    activeIndex = enabled[idx];
    Promise.resolve().then(() => {
      itemRefs.get(enabled[idx])?.focus({ preventScroll: true, focusVisible });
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
    contentVisible.set(false);
    props.setOpen(false);
    if (focusTrigger) (props.focusReturn || props.anchor).current?.focus({ preventScroll: true });
  };
  const pickRow = (item: ArcMenuEntry) => {
    if (item.disabled) return;
    contentVisible.set(false);
    props.onPick(item);
    if (props.open()) contentVisible.set(true);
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
      contentVisible.set(true);
      activeIndex = -1;
      const mode = props.openFocus ? props.openFocus() : "panel";
      if (mode === "panel") {
        Promise.resolve().then(() => {
          panelRef.current?.focus({ preventScroll: true, focusVisible: false });
        });
      } else if (mode === "first") {
        focusAt(0);
      }
    } else if (!open) {
      wasOpen = false;
      contentVisible.set(false);
      activeIndex = -1;
      openSubmenuIndex = -1;
      openSubmenuClose = null;
    }
  });

  const panelStyle = (): StyleSpec => {
    const base = arcMenuPanelFace(t);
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
  const marks = (): boolean => {
    const list = props.items();
    for (let i = 0; i < list.length; i++) {
      if (!list[i].separator && list[i].checked !== undefined) return true;
    }
    return false;
  };
  const markGlyph = (item: ArcMenuEntry): string => {
    if (!item.checked) return "";
    return item.radio ? "\u2022" : "\u2713";
  };
  const hoverRow = (index: number, focus: boolean) => {
    if (index !== openSubmenuIndex) closeSubmenu(-1);
    activeIndex = index;
    if (focus) {
      itemRefs.get(index)?.focus({ preventScroll: true, focusVisible: false });
    }
  };
  const labelTextStyle: StyleSpec = { noWrap: true, fontSize: TypeScale.sm };
  return (
    <Overlay
      ref={(handle: any) => {
        panelRef.current = handle as NodeHandle | null;
      }}
      open={props.open}
      onChange={(e: EventPayload) => {
        const next = Boolean(e.value);
        if (!next) contentVisible.set(false);
        props.setOpen(next);
      }}
      triggerMode="manual"
      anchor={props.anchor}
      placement={props.placement || "bottom"}
      align={props.align || "start"}
      offset={props.offset === undefined ? 4 : props.offset}
      role={props.role || "menu"}
      label={props.label}
      focusable={true}
      onKeyDown={onMenuKeyDown}
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
      motion={props.motion || arcMenuMotion(props.reduce)}
      style={panelStyle}
    >
      <Column
        style={() => ({
          w: "fill",
          minW: 0,
          gap: 0,
          opacity: contentVisible.get() ? 1 : 0,
          animate: { duration: 1, easing: "linear", exitDuration: 1, opacity: true },
          exit: { opacity: 0 },
        })}
      >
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
                reduce={props.reduce}
                item={item}
                marks={marks()}
                rowStyle={() => baseItem(item)}
                labelTextStyle={labelTextStyle}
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
                onHover={() => {
                  closeSubmenu(index);
                  activeIndex = index;
                }}
                onSubmenuOpen={(closeFn) => {
                  closeSubmenu(index);
                  openSubmenuIndex = index;
                  openSubmenuClose = closeFn;
                }}
                onSubmenuClose={() => {
                  if (openSubmenuIndex === index) {
                    openSubmenuIndex = -1;
                    openSubmenuClose = null;
                  }
                }}
                onPick={(sub) => {
                  pickRow(sub);
                }}
                motion={props.motion}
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
                onPointerEnter={() => {
                  if (item.disabled) return;
                  hoverRow(index, true);
                }}
                onKeyDown={onMenuKeyDown}
                onClick={() => {
                  if (item.disabled) return;
                  pickRow(item);
                }}
              >
                {marks() ? (
                  <Text style={{ w: 12, shrink: 0, fontSize: TypeScale.sm, fg: t.foreground }}>
                    {markGlyph(item)}
                  </Text>
                ) : null}
                <Column style={{ grow: 1, minW: 0 }}>
                  <Text style={labelTextStyle}>{item.label}</Text>
                  {item.description ? <Text style={descriptionStyle}>{item.description}</Text> : null}
                </Column>
                {item.shortcut ? <Text style={shortcutStyle}>{item.shortcut}</Text> : null}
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
  marks: boolean;
  rowStyle: () => StyleSpec;
  labelTextStyle: StyleSpec;
  submenuStyle?: StyleSpec | (() => StyleSpec);
  itemStyle?: CommandItemStyle;
  separatorStyle?: StyleSpec | (() => StyleSpec);
  shortcutStyle?: StyleSpec | (() => StyleSpec);
  descriptionStyle?: StyleSpec | (() => StyleSpec);
  motion?: OverlayMotionSpec;
  registerRef: (handle: NodeHandle | null) => void;
  onFocus: (focused: boolean) => void;
  onHover: () => void;
  onSubmenuOpen: (close: () => void) => void;
  onSubmenuClose: () => void;
  onPick: (item: ArcMenuEntry) => void;
}): unknown {
  const { t } = props;
  const { item } = props;
  const open = signal(false);
  const openFocus = signal<"panel" | "first" | "none">("none");
  const rowRef = createRef<NodeHandle>();
  const subItems = (): ArcMenuEntry[] => item.submenu || [];
  const close = () => open.set(false);
  effect(() => {
    if (!open.get()) props.onSubmenuClose();
  });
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
        onPointerEnter={() => {
          if (item.disabled) return;
          props.onHover();
          rowRef.current?.focus({ preventScroll: true, focusVisible: false });
          if (!open.get()) {
            openFocus.set("none");
            props.onSubmenuOpen(close);
            open.set(true);
          }
        }}
        onKeyDown={(event: EventPayload) => {
          const key = String(event.key || "").toLowerCase();
          if (key === "right" || key === "enter") {
            consumeKey(event);
            openFocus.set("first");
            props.onSubmenuOpen(close);
            open.set(true);
            return true;
          }
          if (key === "left" && open.get()) {
            consumeKey(event);
            open.set(false);
            rowRef.current?.focus({ preventScroll: true });
            return true;
          }
          return false;
        }}
        onClick={() => {
          if (item.disabled) return;
          if (!open.get()) {
            openFocus.set("first");
            props.onSubmenuOpen(close);
            open.set(true);
          }
        }}
      >
        {props.marks ? (
          <Text style={{ w: 12, shrink: 0, fontSize: TypeScale.sm, fg: t.foreground }}>{""}</Text>
        ) : null}
        <Column style={{ grow: 1, minW: 0 }}>
          <Text style={props.labelTextStyle}>{item.label}</Text>
          {item.description ? (
            <Text style={{ fg: t.textMuted, fontSize: TypeScale.xs, noWrap: true, shrink: 0 }}>
              {item.description}
            </Text>
          ) : null}
        </Column>
        {item.shortcut ? (
          <Text style={{ fg: t.textMuted, fontSize: TypeScale.xs, fontFamily: "monospace", noWrap: true, shrink: 0 }}>
            {item.shortcut}
          </Text>
        ) : null}
        <Text style={{ fg: t.textMuted, fontSize: TypeScale.sm, noWrap: true, shrink: 0 }}>{"\u203A"}</Text>
      </ButtonBase>
      <ArcMenuOverlay
        t={t}
        reduce={props.reduce}
        open={() => open.get()}
        setOpen={(next) => open.set(next)}
        openFocus={() => openFocus.get()}
        anchor={rowRef}
        label={() => item.label}
        items={subItems}
        onPick={(sub) => {
          props.onPick(sub);
          if (!sub.submenu) open.set(false);
        }}
        placement="right"
        align="start"
        offset={2}
        panelStyle={props.submenuStyle}
        itemStyle={props.itemStyle}
        separatorStyle={props.separatorStyle}
        shortcutStyle={props.shortcutStyle}
        descriptionStyle={props.descriptionStyle}
        motion={props.motion}
        disabled={item.disabled}
        minWidth={160}
      />
    </Column>
  );
}

/** Shared reference button face for menu triggers (Small 36px r18 px12, or
 *  Medium 44px r18 px16 for Menu/DropdownMenu). */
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
    // Reference menuBarButton uses buttonFaceFor(Ghost) which has no border;
    // Secondary menu/dropdown triggers keep buildButton's 1px outline.
    borderWidth: variant === "ghost" ? 0 : 1,
    fontSize: TypeScale.sm,
    fontWeight: TypeScale.labelWeight,
    cursor: "pointer",
    ...face,
    disabled: { ...(face.disabled || {}), cursor: "default" },
    animate: reduce
      ? { duration: -1, colors: true, pose: true, shadow: true }
      : { spring: { duration: 260, bounce: 0 }, colors: true, pose: true, shadow: true },
    // Reference menu triggers use buildButton(..., false): press changes the
    // face color but never scales the anchor before popups measure it.
    pressed: { ...(face.pressed || {}) },
  };
  if (open && variant === "ghost") {
    base.bg = t.surfaceMuted;
    base.fg = t.foreground;
  }
  return overrides ? { ...base, ...overrides } : base;
}
