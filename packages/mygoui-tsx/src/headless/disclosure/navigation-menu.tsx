import { ButtonBase, Column, For, Row, Show, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { useStringControl } from "../hooks";
import { readReactive } from "../../shared/reactive";

export interface NavMenuLink {
  value: string;
  label: string;
}

export interface NavMenuItem {
  value: string;
  label: string;
  content?: string;
  links?: NavMenuLink[];
}

export interface HeadlessNavigationMenuProps {
  items: Reactive<NavMenuItem[]>;
  active?: Reactive<string>;
  defaultValue?: string;
  /** Value of the item whose grouped panel is open ("" = none). */
  openValue?: Reactive<string>;
  defaultOpenValue?: string;
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  listStyle?: StyleSpec | (() => StyleSpec);
  triggerStyle?: StyleSpec | (() => StyleSpec);
  labelStyle?: StyleSpec | (() => StyleSpec);
  indicatorStyle?: StyleSpec | (() => StyleSpec);
  panelStyle?: StyleSpec | (() => StyleSpec);
  panelTitleStyle?: StyleSpec | (() => StyleSpec);
  linkStyle?: StyleSpec | (() => StyleSpec);
  linkLabelStyle?: StyleSpec | (() => StyleSpec);
  contentStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  onChange?: (value: string) => void;
  onOpenChange?: (value: string) => void;
}

function asItems(raw: unknown): NavMenuItem[] {
  return Array.isArray(raw) ? (raw as NavMenuItem[]) : [];
}

/**
 * Navigation bar combining direct links with grouped nav panels. Top-level
 * triggers share a horizontal FocusGroup and expose aria-expanded; choosing
 * a link activates it and closes any open panel. Panels are named regions
 * containing link-role menu items.
 */
export function HeadlessNavigationMenu(props: HeadlessNavigationMenuProps): unknown {
  const activeCtrl = useStringControl({
    value: props.active,
    defaultValue: props.defaultValue ?? "",
    onChange: props.onChange,
  });
  const openCtrl = useStringControl({
    value: props.openValue,
    defaultValue: props.defaultOpenValue ?? "",
    onChange: props.onOpenChange,
  });
  const items = () => asItems(readReactive<NavMenuItem[]>(props.items, []));
  const activate = (value: string) => {
    activeCtrl.sync(value);
    openCtrl.sync("");
  };
  const clickItem = (item: NavMenuItem) => {
    if (item.links && item.links.length > 0) {
      const opening = openCtrl.read() === item.value;
      openCtrl.sync(opening ? "" : item.value);
      if (opening) activeCtrl.sync(item.value);
      return;
    }
    activate(item.value);
  };
  return (
    <Column
      role="navigation"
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
        <For each={items} key={(item: NavMenuItem) => item.value}>
          {(item: NavMenuItem) => (
            <ButtonBase
              label={item.label}
              role="menubutton"
              checked={() => activeCtrl.read() === item.value}
              accessExpanded={() => openCtrl.read() === item.value}
              disabled={props.disabled}
              style={props.triggerStyle}
              onClick={() => clickItem(item)}
            >
              <Row style={{ direction: "horizontal", align: "center", gap: 5 }}>
                <Text style={props.labelStyle}>{item.label}</Text>
                {item.links && item.links.length > 0 ? (
                  <Text style={props.indicatorStyle}>
                    {() => (openCtrl.read() === item.value ? "▲" : "▼")}
                  </Text>
                ) : null}
              </Row>
            </ButtonBase>
          )}
        </For>
      </Row>
      <For
        each={() => items().filter((item) => item.links && item.links.length > 0)}
        key={(item: NavMenuItem) => item.value}
      >
        {(item: NavMenuItem) => (
          <Show when={() => openCtrl.read() === item.value}>
            <Column role="region" label={item.label} style={props.panelStyle}>
              <Text style={props.panelTitleStyle}>{item.label}</Text>
              <Column role="menu" style={{ w: "fill", gap: 2 }}>
                <For each={() => item.links || []} key={(link: NavMenuLink) => link.value}>
                  {(link: NavMenuLink) => (
                    <ButtonBase
                      label={link.label}
                      role="menuitem"
                      checked={() => activeCtrl.read() === link.value}
                      accessSelected={() => activeCtrl.read() === link.value}
                      style={props.linkStyle}
                      onClick={() => activate(link.value)}
                    >
                      <Text style={props.linkLabelStyle}>{link.label}</Text>
                    </ButtonBase>
                  )}
                </For>
              </Column>
              {item.content ? <Text style={props.contentStyle}>{item.content}</Text> : null}
            </Column>
          </Show>
        )}
      </For>
      <Text style={props.contentStyle}>
        {() => {
          const activeValue = activeCtrl.read();
          if (activeValue === "") return "";
          const found = items().find((it) => it.value === activeValue);
          if (!found) return activeValue;
          if (found.links) return "";
          return found.content || found.label;
        }}
      </Text>
    </Column>
  );
}
