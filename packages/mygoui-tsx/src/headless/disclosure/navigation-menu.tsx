import {
  ButtonBase,
  For,
  Overlay,
  Row,
  Show,
  Text,
  afterNextFrame,
  createRef,
} from "@mygo-tsx/core";
import type {
  EventPayload,
  NodeHandle,
  OverlayMotionSpec,
  Reactive,
  RefObject,
  StyleSpec,
} from "@mygo-tsx/core";
import { useStringControl } from "../hooks";
import { readReactive, strOf } from "../../shared/reactive";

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
  /** Extra style merged while a grouped trigger's panel is open. */
  triggerOpenStyle?: StyleSpec | (() => StyleSpec);
  labelStyle?: StyleSpec | (() => StyleSpec);
  indicatorStyle?: StyleSpec | (() => StyleSpec);
  panelStyle?: StyleSpec | (() => StyleSpec);
  panelMotion?: OverlayMotionSpec;
  panelTitleStyle?: StyleSpec | (() => StyleSpec);
  linkStyle?: StyleSpec | (() => StyleSpec);
  linkLabelStyle?: StyleSpec | (() => StyleSpec);
  contentStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  hoverDelay?: number;
  closeDelay?: number;
  renderIndicator?: (open: () => boolean) => unknown;
  onChange?: (value: string) => void;
  onOpenChange?: (value: string) => void;
}

function asItems(raw: unknown): NavMenuItem[] {
  return Array.isArray(raw) ? (raw as NavMenuItem[]) : [];
}

function resolveStyle(v?: StyleSpec | (() => StyleSpec)): StyleSpec {
  if (!v) return {};
  return typeof v === "function" ? (v as () => StyleSpec)() : v;
}

function hasLinks(item: NavMenuItem): boolean {
  return Array.isArray(item.links) && item.links.length > 0;
}

/**
 * Navigation landmark combining direct links with grouped disclosure panels,
 * matching the mygoui v0.6.0 reference: root is a navigation landmark, the
 * list is an unnamed horizontal group, grouped triggers are button-role
 * popups (aria-expanded) anchored to a 50ms-delay hover/click popup panel,
 * direct entries and panel entries are link-role buttons. Panels stay open
 * while hovering their content, dismiss on Escape/outside press, and the
 * first panel link receives focus when opened with ArrowDown.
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
  const label = () => (props.label !== undefined ? strOf(props.label) : "Navigation");
  const disabled = () => Boolean(readReactive(props.disabled, false));
  const topRefs = new Map<string, RefObject<NodeHandle>>();
  const topRefFor = (key: string): RefObject<NodeHandle> => {
    let ref = topRefs.get(key);
    if (!ref) {
      ref = createRef<NodeHandle>();
      topRefs.set(key, ref);
    }
    return ref;
  };
  const linkRefs = new Map<string, RefObject<NodeHandle>>();
  const linkKey = (itemValue: string, linkValue: string) => itemValue + "\u0000" + linkValue;
  const linkRefFor = (itemValue: string, linkValue: string): RefObject<NodeHandle> => {
    const key = linkKey(itemValue, linkValue);
    let ref = linkRefs.get(key);
    if (!ref) {
      ref = createRef<NodeHandle>();
      linkRefs.set(key, ref);
    }
    return ref;
  };
  const focusTopSibling = (value: string, step: number) => {
    const list = items();
    if (list.length === 0) return false;
    const at = list.findIndex((it) => it.value === value);
    if (at < 0) return false;
    for (let n = 1; n <= list.length; n++) {
      const idx = ((at + step * n) % list.length + list.length) % list.length;
      const ref = topRefs.get(list[idx].value);
      if (ref?.current) {
        ref.current.focus({ preventScroll: true });
        return true;
      }
    }
    return false;
  };
  const focusPanelLink = (itemValue: string, index: number) => {
    const item = items().find((it) => it.value === itemValue);
    const links = item?.links || [];
    if (links.length === 0) return;
    const idx = ((index % links.length) + links.length) % links.length;
    linkRefs.get(linkKey(itemValue, links[idx].value))?.current?.focus({ preventScroll: true });
  };
  const focusFirstLinkSoon = (itemValue: string) => {
    const attempt = (tries: number) => {
      const item = items().find((it) => it.value === itemValue);
      const first = item?.links?.[0];
      if (first) {
        const handle = linkRefs.get(linkKey(itemValue, first.value))?.current;
        if (handle) {
          handle.focus({ preventScroll: true });
          return;
        }
      }
      if (tries > 0) afterNextFrame(() => attempt(tries - 1));
    };
    afterNextFrame(() => attempt(2));
  };
  const onTopKeyDown = (event: EventPayload, value: string, isTrigger: boolean): boolean | void => {
    const mods = event.mods;
    if (mods && ((Array.isArray(mods) && mods.length > 0) || (typeof mods === "string" && mods !== ""))) {
      return false;
    }
    const key = String(event.key || "").toLowerCase();
    if (key === "left" || key === "right") {
      focusTopSibling(value, key === "right" ? 1 : -1);
      return true;
    }
    if (isTrigger) {
      if (key === "down") {
        const item = items().find((it) => it.value === value);
        if (!item || !hasLinks(item)) return false;
        if (openCtrl.read() === value) {
          focusFirstLinkSoon(value);
          return true;
        }
        openCtrl.sync(value);
        focusFirstLinkSoon(value);
        return true;
      }
      if (key === "escape") {
        if (openCtrl.read() === value) {
          openCtrl.sync("");
          return true;
        }
        return false;
      }
    }
    return false;
  };
  const closePanel = (itemValue: string, focusTrigger: boolean) => {
    if (openCtrl.read() === itemValue) openCtrl.sync("");
    if (focusTrigger) topRefs.get(itemValue)?.current?.focus({ preventScroll: true });
  };
  const activate = (value: string) => {
    activeCtrl.sync(value);
    openCtrl.sync("");
  };
  const activeContent = (): string => {
    const value = activeCtrl.read();
    if (value === "") return "";
    const found = items().find((it) => it.value === value);
    if (!found || hasLinks(found)) return "";
    return found.content || "";
  };
  return (
    <Row
      role="navigation"
      label={label}
      style={props.style}
      hidden={props.hidden}
      key={props.key}
    >
      <Row role="group" orientation="horizontal" focusGroup="horizontal" style={props.listStyle}>
        <For each={items} key={(item: NavMenuItem) => item.value}>
          {(item: NavMenuItem) => {
            const open = () => openCtrl.read() === item.value;
            if (hasLinks(item)) {
              const trigger = (
                <ButtonBase
                  ref={(handle: NodeHandle | null) => {
                    topRefFor(item.value).current = handle;
                  }}
                  label={item.label}
                  role="button"
                  accessExpanded={open}
                  disabled={props.disabled}
                  style={() => {
                    const base = resolveStyle(props.triggerStyle);
                    if (!open()) return base;
                    const opened = resolveStyle(props.triggerOpenStyle);
                    return { ...base, ...opened };
                  }}
                  onKeyDown={(event: EventPayload) => onTopKeyDown(event, item.value, true)}
                  onClick={() => {
                    if (disabled()) return;
                    openCtrl.sync(open() ? "" : item.value);
                  }}
                >
                  <Text style={props.labelStyle}>{item.label}</Text>
                  {props.renderIndicator ? (
                    props.renderIndicator(open)
                  ) : (
                    <Text style={props.indicatorStyle}>{() => (open() ? "â–²" : "â–¼")}</Text>
                  )}
                </ButtonBase>
              );
              const links = item.links || [];
              return (
                <Overlay
                  open={open}
                  onChange={(event: EventPayload) => {
                    const next = Boolean(event.value);
                    if (next) {
                      if (!disabled()) openCtrl.sync(item.value);
                    } else if (openCtrl.read() === item.value) {
                      openCtrl.sync("");
                    }
                  }}
                  trigger={trigger}
                  triggerMode="hover"
                  hoverDelay={props.hoverDelay ?? 50}
                  leaveDelay={props.closeDelay ?? 50}
                  placement="bottom"
                  align="start"
                  offset={4}
                  disabled={props.disabled}
                  tabStop={false}
                  motion={props.panelMotion}
                  style={props.panelStyle}
                >
                  <For each={() => links} key={(link: NavMenuLink) => link.value}>
                    {(link: NavMenuLink) => (
                      <ButtonBase
                        ref={(handle: NodeHandle | null) => {
                          linkRefFor(item.value, link.value).current = handle;
                        }}
                        label={link.label}
                        role="link"
                        style={props.linkStyle}
                        onKeyDown={(event: EventPayload) => {
                          const key = String(event.key || "").toLowerCase();
                          const mods = event.mods;
                          if (mods && ((Array.isArray(mods) && mods.length > 0) || (typeof mods === "string" && mods !== ""))) {
                            return false;
                          }
                          if (key === "escape") {
                            closePanel(item.value, true);
                            return true;
                          }
                          if (key === "down" || key === "up") {
                            const at = links.findIndex((l) => l.value === link.value);
                            focusPanelLink(item.value, at + (key === "down" ? 1 : -1));
                            return true;
                          }
                          return false;
                        }}
                        onClick={() => {
                          activeCtrl.sync(link.value);
                          closePanel(item.value, true);
                        }}
                      >
                        <Text style={props.linkLabelStyle}>{link.label}</Text>
                      </ButtonBase>
                    )}
                  </For>
                </Overlay>
              );
            }
            return (
              <ButtonBase
                ref={(handle: NodeHandle | null) => {
                  topRefFor(item.value).current = handle;
                }}
                label={item.label}
                role="link"
                disabled={props.disabled}
                style={props.triggerStyle}
                onKeyDown={(event: EventPayload) => onTopKeyDown(event, item.value, false)}
                onClick={() => {
                  if (disabled()) return;
                  activate(item.value);
                }}
              >
                <Text style={props.labelStyle}>{item.label}</Text>
              </ButtonBase>
            );
          }}
        </For>
      </Row>
      <Show when={() => activeContent() !== ""}>
        <Text style={props.contentStyle}>{activeContent}</Text>
      </Show>
    </Row>
  );
}
