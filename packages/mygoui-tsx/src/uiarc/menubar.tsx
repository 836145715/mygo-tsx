import { ButtonBase, Column, Row, Text, createRef } from "@mygo-tsx/core";
import type { EventPayload, MenuItemDef, NodeHandle, Reactive, StyleSpec } from "@mygo-tsx/core";
import { useStringControl } from "../headless/hooks";
import type { HeadlessMenubarProps, MenubarMenu, MenuItemStyle } from "../headless/overlays/index";
import { readReactive } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { ArcMenuOverlay, arcTriggerButtonStyle, type ArcMenuEntry } from "./menu-panel";
import { uiarcTheme } from "./styles";

export interface UIArcMenubarMenu {
  id?: string;
  label: string;
  items: ArcMenuEntry[];
}

export interface UIArcMenubarProps extends Omit<HeadlessMenubarProps, "menus" | "onSelect"> {
  menus: Reactive<UIArcMenubarMenu[]>;
  onSelect?: (menu: UIArcMenubarMenu, value: string, item: ArcMenuEntry) => void;
}

function asMenus(raw: unknown): UIArcMenubarMenu[] {
  return Array.isArray(raw) ? (raw as UIArcMenubarMenu[]) : [];
}

function menuId(menu: MenubarMenu): string {
  return menu.id !== undefined ? menu.id : menu.label;
}

function resolveMenuItem(style: MenuItemStyle | undefined, item: MenuItemDef): StyleSpec | undefined {
  if (style === undefined) return undefined;
  if (typeof style === "function") {
    const out = (style as any).length >= 1 ? (style as any)(item) : (style as () => StyleSpec)();
    return typeof out === "function" ? out() : out;
  }
  return style;
}

/** UIArc menubar: Ghost Small triggers in a row, each opening an Overlay menu. */
export function UIArcMenubar(props: UIArcMenubarProps): unknown {
  const { t, reduce } = uiarcTheme();
  const openCtrl = useStringControl({
    value: props.openMenu,
    defaultValue: props.defaultOpenMenu ?? "",
    onChange: props.onOpenMenuChange,
  });
  const menus = (): UIArcMenubarMenu[] => asMenus(readReactive<UIArcMenubarMenu[]>(props.menus, []));
  const openId = () => openCtrl.read();
  const refs = new Map<string, { current: NodeHandle | null }>();
  const refFor = (id: string): { current: NodeHandle | null } => {
    let r = refs.get(id);
    if (!r) {
      r = createRef<NodeHandle>();
      refs.set(id, r);
    }
    return r;
  };
  const rootStyle = mergeStyle(
    (): StyleSpec => ({ w: "fit", minW: 0, gap: 0, align: "start" }),
    props.style
  );
  const listStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      gap: 2,
      w: "fit",
    }),
    props.listStyle
  );
  const labelStyle = mergeStyle(
    (): StyleSpec => ({
      fg: t().foreground,
      fontSize: TypeScale.sm,
      noWrap: true,
      maxLines: 1,
    }),
    props.labelStyle
  );
  const pick = (menu: UIArcMenubarMenu, item: ArcMenuEntry) => {
    if (item.disabled) return;
    const value = item.value === undefined ? item.label : item.value;
    if (props.onSelect) props.onSelect(menu, value, item);
    openCtrl.sync("");
    refFor(menuId(menu)).current?.focus({ preventScroll: true });
  };
  return (
    <Column style={rootStyle} hidden={props.hidden} key={props.key}>
      <Row
        role="menubar"
        label={props.label}
        orientation="horizontal"
        focusGroup="horizontal"
        style={listStyle}
      >
        {menus().map((menu) => {
          const id = menuId(menu);
          const open = () => openId() === id;
          const ref = refFor(id);
          // Reference menubar triggers (RoleMenuItem inside RoleMenuBar) open
          // on pointer press; the following release click is consumed.
          let pointerPressed = false;
          return (
            <ButtonBase
              key={id}
              ref={(handle: NodeHandle | null) => {
                ref.current = handle;
              }}
              label={menu.label}
              role="menuitem"
              accessExpanded={open}
              disabled={props.disabled}
              style={() => {
                const base = arcTriggerButtonStyle(t(), reduce(), "ghost", open(), { minH: 36, px: 12 });
                const custom = typeof props.triggerStyle === "function" ? props.triggerStyle() : props.triggerStyle;
                return custom ? { ...base, ...custom } : base;
              }}
              onPointer={(event: EventPayload) => {
                if (event.kind === "press" && Number(event.button) === 0) {
                  pointerPressed = true;
                  openCtrl.sync(open() ? "" : id);
                }
              }}
              onClick={() => {
                if (pointerPressed) {
                  pointerPressed = false;
                  return;
                }
                openCtrl.sync(open() ? "" : id);
              }}
            >
              <Text style={labelStyle}>{menu.label}</Text>
            </ButtonBase>
          );
        })}
      </Row>
      {menus().map((menu) => {
        const id = menuId(menu);
        const open = () => openId() === id;
        return (
          <ArcMenuOverlay
            key={"menu-" + id}
            t={t()}
            reduce={reduce()}
            open={open}
            setOpen={(next) => openCtrl.sync(next ? id : "")}
            anchor={refFor(id)}
            label={() => menu.label}
            items={() => menu.items as ArcMenuEntry[]}
            onPick={(item) => pick(menu, item)}
            placement="bottom"
            align="start"
            offset={4}
            panelStyle={props.menuStyle}
            itemStyle={
              props.itemStyle
                ? (item) => resolveMenuItem(props.itemStyle, item) || {}
                : undefined
            }
            separatorStyle={props.separatorStyle}
            disabled={props.disabled}
            minWidth={160}
          />
        );
      })}
    </Column>
  );
}
