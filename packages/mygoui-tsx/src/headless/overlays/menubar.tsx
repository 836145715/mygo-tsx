import { ButtonBase, Column, Row, Show, Text } from "@mygo-tsx/core";
import type { MenuItemDef, Reactive, StyleSpec } from "@mygo-tsx/core";
import { useStringControl } from "../hooks";
import { readReactive } from "../../shared/reactive";
import { resolveMenuItemStyle, type MenuItemStyle } from "./context-menu";

export interface MenubarMenu {
  id?: string;
  label: string;
  items: MenuItemDef[];
}

export interface HeadlessMenubarProps {
  label: Reactive<string>;
  menus: Reactive<MenubarMenu[]>;
  openMenu?: Reactive<string>;
  defaultOpenMenu?: string;
  style?: StyleSpec | (() => StyleSpec);
  listStyle?: StyleSpec | (() => StyleSpec);
  triggerStyle?: StyleSpec | (() => StyleSpec);
  labelStyle?: StyleSpec | (() => StyleSpec);
  menuStyle?: StyleSpec | (() => StyleSpec);
  itemStyle?: MenuItemStyle;
  separatorStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  onOpenMenuChange?: (id: string) => void;
  onSelect?: (menu: MenubarMenu, value: string, item: MenuItemDef) => void;
}

function asMenus(raw: unknown): MenubarMenu[] {
  return Array.isArray(raw) ? (raw as MenubarMenu[]) : [];
}

function menuId(menu: MenubarMenu): string {
  return menu.id !== undefined ? menu.id : menu.label;
}

/**
 * Several command menus in one row. Top-level triggers share a horizontal
 * FocusGroup (role=menubar/menubutton, aria-expanded) and open one menu panel
 * at a time; menu items are focusable buttons with menu item roles. Arrow
 * navigation inside open panels relies on Tab (bounded menu keys need
 * consumable keys, G22/G25).
 */
export function HeadlessMenubar(props: HeadlessMenubarProps): unknown {
  const openCtrl = useStringControl({
    value: props.openMenu,
    defaultValue: props.defaultOpenMenu ?? "",
    onChange: props.onOpenMenuChange,
  });
  const menus = () => asMenus(readReactive<MenubarMenu[]>(props.menus, []));
  const openId = () => openCtrl.read();
  const pick = (menu: MenubarMenu, item: MenuItemDef) => {
    if (item.disabled) return;
    const value = item.value === undefined ? item.label : item.value;
    if (props.onSelect) props.onSelect(menu, value, item);
    openCtrl.sync("");
  };
  return (
    <Column
      role="group"
      label={props.label}
      style={props.style}
      hidden={props.hidden}
      key={props.key}
    >
      <Row
        role="menubar"
        label={props.label}
        orientation="horizontal"
        focusGroup="horizontal"
        style={props.listStyle}
      >
        {menus().map((menu) => {
          const id = menuId(menu);
          return (
            <ButtonBase
              key={id}
              label={menu.label}
              role="menubutton"
              accessExpanded={() => openId() === id}
              disabled={props.disabled}
              style={props.triggerStyle}
              onClick={() => openCtrl.sync(openId() === id ? "" : id)}
            >
              <Text style={props.labelStyle}>{menu.label}</Text>
            </ButtonBase>
          );
        })}
      </Row>
      {menus().map((menu) => {
        const id = menuId(menu);
        return (
          <Show when={() => openId() === id}>
            <Column
              role="menu"
              label={menu.label}
              focusGroup="vertical"
              style={props.menuStyle}
            >
              {menu.items.map((item, index) =>
                item.separator ? (
                  <ButtonBase
                    key={"sep-" + index}
                    label="Separator"
                    accessHidden
                    disabled
                    style={props.separatorStyle || { w: "fill", h: 1, minH: 1, p: 0, borderWidth: 0 }}
                  >
                    {null}
                  </ButtonBase>
                ) : (
                  <ButtonBase
                    key={"item-" + index}
                    label={item.label}
                    role={item.checked !== undefined ? "menuitemcheckbox" : "menuitem"}
                    checked={item.checked}
                    disabled={item.disabled}
                    style={resolveMenuItemStyle(props.itemStyle, item)}
                    onClick={() => pick(menu, item)}
                  >
                    <Row style={{ direction: "horizontal", align: "center", gap: 8, w: "fill" }}>
                      <Text style={{ noWrap: true, grow: 1 }}>{item.label}</Text>
                      {item.checked ? <Text style={{ noWrap: true }}>✓</Text> : null}
                    </Row>
                  </ButtonBase>
                )
              )}
            </Column>
          </Show>
        );
      })}
    </Column>
  );
}
