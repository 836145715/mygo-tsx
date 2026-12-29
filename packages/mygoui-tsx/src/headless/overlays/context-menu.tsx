import { Box, ButtonBase, Column, For, Row, Show, Text } from "@mygo-tsx/core";
import type { EventPayload, MenuItemDef, Reactive, StyleSpec } from "@mygo-tsx/core";
import { useOpenControl } from "../hooks";
import { readReactive, strOf } from "../../shared/reactive";

export type MenuItemStyle =
  | StyleSpec
  | (() => StyleSpec)
  | ((item: MenuItemDef) => StyleSpec | (() => StyleSpec));

export function resolveMenuItemStyle(
  style: MenuItemStyle | undefined,
  item: MenuItemDef
): StyleSpec | (() => StyleSpec) | undefined {
  if (style === undefined) return undefined;
  if (typeof style === "function") {
    if ((style as any).length >= 1) return (style as any)(item);
    return style as () => StyleSpec;
  }
  return style;
}

export interface HeadlessContextMenuProps {
  targetLabel: Reactive<string>;
  items: Reactive<MenuItemDef[]>;
  open?: Reactive<boolean>;
  defaultOpen?: boolean;
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  targetStyle?: StyleSpec | (() => StyleSpec);
  menuStyle?: StyleSpec | (() => StyleSpec);
  itemStyle?: MenuItemStyle;
  separatorStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  onOpenChange?: (open: boolean) => void;
  onSelect?: (value: string, item: MenuItemDef) => void;
}

function asItems(raw: unknown): MenuItemDef[] {
  return Array.isArray(raw) ? (raw as MenuItemDef[]) : [];
}

/**
 * Contextual actions attached to a focusable target. Right-clicking the
 * target (pointer button 1) or activating it opens a named menu panel
 * positioned over the target; menu items carry menu/menuitem/
 * menuitemcheckbox/separator roles and Enter/Space activation. Escape cannot
 * be consumed from TSX keys (G25), so choosing an item or activating the
 * target closes the menu.
 */
export function HeadlessContextMenu(props: HeadlessContextMenuProps): unknown {
  const ctrl = useOpenControl({
    open: props.open,
    defaultOpen: props.defaultOpen,
    onChange: props.onOpenChange,
  });
  const items = (): MenuItemDef[] => asItems(readReactive<MenuItemDef[]>(props.items, []));
  const close = () => ctrl.sync(false);
  const pick = (item: MenuItemDef) => {
    if (item.disabled) return;
    const value = item.value === undefined ? item.label : item.value;
    if (props.onSelect) props.onSelect(value, item);
    close();
  };
  const rootStyle = (): StyleSpec => {
    const raw = typeof props.style === "function" ? props.style() : props.style || {};
    return { position: "relative", w: "fit", zIndex: 30, ...(raw as any) };
  };
  const menuStyle = (): StyleSpec => {
    const raw = typeof props.menuStyle === "function" ? props.menuStyle() : props.menuStyle || {};
    return {
      position: "absolute",
      top: 34,
      left: 0,
      zIndex: 25,
      p: 4,
      minW: 180,
      gap: 2,
      radius: 10,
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
        label={props.targetLabel}
        role="button"
        focusable
        accessExpanded={ctrl.read}
        disabled={props.disabled}
        style={props.targetStyle}
        onClick={() => ctrl.sync(true)}
        onKeyDown={(e: EventPayload) => {
          if (e.key === "enter" || e.key === "space") ctrl.sync(true);
        }}
        onPointer={(e: EventPayload) => {
          if (Number(e.button) === 1 && e.kind === "press") {
            ctrl.sync(true);
          }
        }}
      >
        <Row style={{ direction: "horizontal", align: "center", gap: 6, w: "fill", justify: "center" }}>
          <Text style={{ noWrap: true }}>{() => strOf(props.targetLabel)}</Text>
        </Row>
      </Box>
      <Show when={ctrl.read}>
        <Column role="menu" label={label} style={menuStyle}>
          <For each={items} key={(item: MenuItemDef, index: number) => (item.separator ? "sep-" + index : item.value === undefined ? item.label : item.value)}>
            {(item: MenuItemDef) =>
              item.separator ? (
                <Box
                  role="separator"
                  orientation="horizontal"
                  style={props.separatorStyle || { w: "fill", h: 1, shrink: 0 }}
                />
              ) : (
                <ButtonBase
                  label={item.label}
                  role={item.checked !== undefined ? "menuitemcheckbox" : "menuitem"}
                  checked={item.checked}
                  disabled={item.disabled}
                  style={resolveMenuItemStyle(props.itemStyle, item)}
                  onClick={() => pick(item)}
                >
                  <Row style={{ direction: "horizontal", align: "center", gap: 8, w: "fill" }}>
                    <Text style={{ noWrap: true, grow: 1 }}>{item.label}</Text>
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
