import { Box, ButtonBase, Column, For, Row, ScrollView, Show, Text, createRef, signal } from "@mygo-tsx/core";
import type { EventPayload, NodeHandle, Reactive, ScrollbarStyleSpec, ScrollFadeSpec, Signal, StyleSpec } from "@mygo-tsx/core";
import { readReactive, strOf } from "../../shared/reactive";
import { mergeStyle } from "../../shared/style";
import { isSignalLike } from "../../shared/reactive";
import { consumeKey } from "../commands/keyboard";

export interface SidebarNavItem {
  id: string;
  label: string;
  /** Optional short glyph/icon label rendered before the item label. */
  icon?: string;
  badge?: string;
  disabled?: boolean;
  /** Optional detail copy for split-view style consumers. */
  content?: string;
}

export interface SidebarNavGroup {
  id: string;
  label: string;
  items: SidebarNavItem[];
  disabled?: boolean;
  /** Initial expanded state for the group (defaults to true). */
  open?: boolean;
  /** Optional right-aligned tabular-nums count label. */
  count?: string;
}

export interface HeadlessSidebarProps {
  label?: Reactive<string>;
  title?: Reactive<string>;
  groups?: Reactive<SidebarNavGroup[]>;
  items?: Reactive<SidebarNavItem[]>;
  selected?: Reactive<string>;
  defaultSelected?: string;
  onSelect?: (id: string, item: SidebarNavItem) => void;
  collapsed?: Reactive<boolean>;
  defaultCollapsed?: boolean;
  onCollapsedChange?: (collapsed: boolean) => void;
  collapsible?: boolean;
  collapseLabel?: Reactive<string>;
  expandLabel?: Reactive<string>;
  header?: unknown;
  footer?: unknown;
  renderIcon?: (item: SidebarNavItem) => unknown;
  renderBadge?: (badge: string) => unknown;
  renderGroupChevron?: (open: boolean) => unknown;
  renderCollapseIcon?: (collapsed: boolean) => unknown;
  borderless?: boolean;
  /** Fade the scrollable body edges (reference 28 DIP reachable fade). */
  fadeEdges?: boolean;
  /** Overlay scrollbar style (theme tokens supplied by the styled layer). */
  scrollbar?: ScrollbarStyleSpec | (() => ScrollbarStyleSpec);
  style?: StyleSpec | (() => StyleSpec);
  bodyStyle?: StyleSpec | (() => StyleSpec);
  headerStyle?: StyleSpec | (() => StyleSpec);
  titleStyle?: StyleSpec | (() => StyleSpec);
  collapseButtonStyle?: StyleSpec | (() => StyleSpec);
  groupStyle?: StyleSpec | (() => StyleSpec);
  groupHeaderStyle?: StyleSpec | (() => StyleSpec);
  panelStyle?: StyleSpec | (() => StyleSpec);
  groupLabelStyle?: StyleSpec | (() => StyleSpec);
  groupCountStyle?: StyleSpec | (() => StyleSpec);
  itemsStyle?: StyleSpec | (() => StyleSpec);
  itemStyle?: StyleSpec | (() => StyleSpec);
  activeItemStyle?: StyleSpec | (() => StyleSpec);
  itemLabelStyle?: StyleSpec | (() => StyleSpec);
  iconStyle?: StyleSpec | (() => StyleSpec);
  badgeStyle?: StyleSpec | (() => StyleSpec);
  footerStyle?: StyleSpec | (() => StyleSpec);
  emptyStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
}

function asGroups(groups: unknown): SidebarNavGroup[] {
  return Array.isArray(groups) ? (groups as SidebarNavGroup[]) : [];
}

function asItems(items: unknown): SidebarNavItem[] {
  return Array.isArray(items) ? (items as SidebarNavItem[]) : [];
}

function hasMods(event: EventPayload): boolean {
  const mods = event.mods;
  return Boolean(Array.isArray(mods) ? mods.length > 0 : typeof mods === "string" && mods !== "");
}

/**
 * Sidebar navigation tree: grouped items with collapsible sections, single
 * selection, optional rail collapse mode, native scrolling body and the
 * reference tree keyboard model (arrows/Home/End/type-ahead on the focusable
 * root, Enter/Space on section headers).
 */
export function HeadlessSidebar(props: HeadlessSidebarProps = {}): unknown {
  const rootRef = createRef<NodeHandle>();
  const internalSelected = signal(props.defaultSelected ?? "");
  const internalCollapsed = signal(Boolean(props.defaultCollapsed));
  const groupOpenMap = new Map<string, Signal<boolean>>();
  const flatOpen = signal(true);

  const groups = (): SidebarNavGroup[] => {
    const explicit = asGroups(readReactive(props.groups, []));
    if (explicit.length > 0) return explicit;
    const flat = asItems(readReactive(props.items, []));
    if (flat.length === 0) return [];
    return [{ id: "__flat__", label: "", items: flat }];
  };
  const selected = (): string => {
    if (props.selected !== undefined) return strOf(props.selected);
    return internalSelected.get();
  };
  const collapsed = (): boolean => {
    if (props.collapsed !== undefined) return Boolean(readReactive(props.collapsed, false));
    return internalCollapsed.get();
  };
  const label = () => (props.label !== undefined ? strOf(props.label) : "Sidebar");
  const title = () => (props.title !== undefined ? strOf(props.title) : "");
  const collapseLabel = () =>
    props.collapseLabel !== undefined ? strOf(props.collapseLabel) : "Collapse sidebar";
  const expandLabel = () =>
    props.expandLabel !== undefined ? strOf(props.expandLabel) : "Expand sidebar";

  const groupOpen = (group: SidebarNavGroup): boolean => {
    if (group.open !== undefined && !groupOpenMap.has(group.id)) {
      groupOpenMap.set(group.id, signal(group.open));
    }
    let sig = groupOpenMap.get(group.id);
    if (!sig) {
      sig = signal(true);
      groupOpenMap.set(group.id, sig);
    }
    return sig.get();
  };
  const toggleGroup = (group: SidebarNavGroup) => {
    if (group.disabled) return;
    let sig = groupOpenMap.get(group.id);
    if (!sig) {
      sig = signal(group.open === undefined ? true : group.open);
      groupOpenMap.set(group.id, sig);
    }
    sig.set(!sig.get());
  };
  const flatGroupOpen = (): boolean => flatOpen.get();

  const writeSelected = (id: string, item: SidebarNavItem) => {
    if (props.selected === undefined) {
      internalSelected.set(id);
    } else if (isSignalLike<string>(props.selected)) {
      props.selected.set(id);
    }
    if (props.onSelect) props.onSelect(id, item);
  };
  const selectItem = (item: SidebarNavItem) => {
    if (item.disabled || Boolean(readReactive(props.disabled, false))) return;
    writeSelected(item.id, item);
    rootRef.current?.focus({ preventScroll: true });
  };
  const toggleCollapsed = () => {
    if (Boolean(readReactive(props.disabled, false))) return;
    const next = !collapsed();
    if (props.collapsed === undefined) {
      internalCollapsed.set(next);
    } else if (isSignalLike<boolean>(props.collapsed)) {
      props.collapsed.set(next);
    }
    if (props.onCollapsedChange) props.onCollapsedChange(next);
  };

  const enabledItems = (): SidebarNavItem[] => {
    const out: SidebarNavItem[] = [];
    for (const group of groups()) {
      const isFlat = group.id === "__flat__";
      if (!isFlat && !collapsed() && !groupOpen(group)) continue;
      for (const item of group.items || []) {
        if (item.disabled || Boolean(readReactive(props.disabled, false))) continue;
        out.push(item);
      }
    }
    return out;
  };
  const onRootKeyDown = (event: EventPayload): boolean | void => {
    if (hasMods(event)) return false;
    if (Boolean(readReactive(props.disabled, false))) return false;
    const key = String(event.key || "").toLowerCase();
    const items = enabledItems();
    if (items.length === 0) return false;
    const cur = selected();
    const at = items.findIndex((it) => it.id === cur);
    let to = -1;
    if (key === "down") {
      to = Math.min(at + 1, items.length - 1);
    } else if (key === "up") {
      to = Math.max(at - 1, 0);
    } else if (key === "home") {
      to = 0;
    } else if (key === "end") {
      to = items.length - 1;
    } else if (key.length === 1) {
      // Type-ahead: repeated single letters cycle from the current item.
      for (let d = 1; d <= items.length; d++) {
        const idx = (((at < 0 ? 0 : at) + d) % items.length + items.length) % items.length;
        if ((items[idx].label || "").toLowerCase().startsWith(key)) {
          to = idx;
          break;
        }
      }
    }
    if (to >= 0 && to < items.length) {
      const target = items[to];
      if (target.id !== cur) writeSelected(target.id, target);
      consumeKey(event);
      return true;
    }
    return false;
  };

  const rootStyle = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      minH: 0,
      gap: 0,
      p: 0,
      align: "stretch",
    }),
    props.style
  );
  const bodyStyle = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      grow: 1,
      minW: 0,
      minH: 0,
      p: 10,
      gap: 2,
    }),
    props.bodyStyle
  );
  const headerStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      gap: 8,
      w: "fill",
      minW: 0,
    }),
    props.headerStyle
  );
  const groupStyle = mergeStyle(
    (): StyleSpec => ({ w: "fill", minW: 0, gap: 2, align: "start", shrink: 0, pt: 8 }),
    props.groupStyle
  );
  const groupHeaderStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      gap: 6,
      w: "fill",
      minW: 0,
      px: 8,
      py: 5,
      radius: 8,
      shrink: 0,
      cursor: "pointer",
    }),
    props.groupHeaderStyle
  );
  const panelStyle = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      gap: 2,
      pt: 0,
      pr: 0,
      pb: 0,
      pl: 17,
      shrink: 0,
      align: "start",
    }),
    props.panelStyle
  );
  const itemsStyle = mergeStyle(
    (): StyleSpec => ({ w: "fill", minW: 0, gap: 2, align: "start", shrink: 0 }),
    props.itemsStyle
  );
  const itemStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      gap: 8,
      w: "fill",
      minW: 0,
      px: 10,
      py: 7,
      radius: 8,
      noWrap: true,
      shrink: 0,
      cursor: "pointer",
    }),
    props.itemStyle
  );
  const activeItemStyle = mergeStyle(
    (): StyleSpec => ({}),
    props.activeItemStyle
  );

  const renderItemCell = (item: SidebarNavItem) => {
    const isActive = () => selected() === item.id;
    const glyph = () => (item.icon ? item.icon : item.label.slice(0, 1).toUpperCase());
    const disabledItem = () => Boolean(item.disabled) || Boolean(readReactive(props.disabled, false));
    const accessLabel = () => item.label + (item.badge ? " " + item.badge : "");
    return (
      <Box
        role="treeitem"
        label={accessLabel}
        accessSelected={isActive}
        disabled={disabledItem}
        style={() => {
          const base = itemStyle() as StyleSpec;
          if (!isActive()) return base;
          return { ...base, ...(activeItemStyle() as StyleSpec) };
        }}
        onClick={() => selectItem(item)}
      >
        {props.renderIcon ? (
          props.renderIcon(item)
        ) : item.icon ? (
          <Text style={props.iconStyle}>{glyph()}</Text>
        ) : null}
        <Show when={() => !collapsed()}>
          <Text style={props.itemLabelStyle}>{item.label}</Text>
        </Show>
        <Show when={() => !collapsed() && !!item.badge}>
          {props.renderBadge ? (
            props.renderBadge(item.badge || "")
          ) : (
            <Text style={props.badgeStyle}>{item.badge || ""}</Text>
          )}
        </Show>
      </Box>
    );
  };

  const renderHeader = () => (
    <Row style={headerStyle}>
      <Show when={() => title() !== ""}>
        <Text style={props.titleStyle}>{title}</Text>
      </Show>
      {props.collapsible ? (
        <ButtonBase
          label={() => (collapsed() ? expandLabel() : collapseLabel())}
          role="button"
          disabled={props.disabled}
          style={props.collapseButtonStyle}
          onClick={toggleCollapsed}
        >
          {props.renderCollapseIcon ? (
            <Show when={collapsed} fallback={props.renderCollapseIcon(false)}>
              {props.renderCollapseIcon(true)}
            </Show>
          ) : (
            <Text style={{ noWrap: true }}>{() => (collapsed() ? "»" : "«")}</Text>
          )}
        </ButtonBase>
      ) : null}
    </Row>
  );

  const hasCustomHeader = props.header !== undefined && props.header !== null;
  const fadeSpec = (): ScrollFadeSpec =>
    props.fadeEdges
      ? { size: 28, mode: "reachable", edges: "vertical" }
      : false;
  return (
    <Column
      role="tree"
      label={label}
      focusable
      ref={rootRef}
      style={rootStyle}
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
      onKeyDown={onRootKeyDown}
    >
      {hasCustomHeader ? (
        props.header
      ) : props.collapsible || title() !== "" ? (
        renderHeader()
      ) : null}
      <ScrollView
        keepScrollbars={false}
        scrollbar={props.scrollbar}
        scrollbarInsets={props.fadeEdges ? { top: 10, bottom: 10 } : undefined}
        fadeEdges={fadeSpec}
        style={bodyStyle}
      >
        <Show when={() => groups().length === 0}>
          <Text style={props.emptyStyle}>No navigation items</Text>
        </Show>
        <For each={() => groups()} key={(group: SidebarNavGroup) => group.id}>
          {(group: SidebarNavGroup) => {
            const isFlat = group.id === "__flat__";
            const isOpen = () => (isFlat ? flatGroupOpen() : groupOpen(group));
            return (
              <Column style={groupStyle}>
                <Show when={() => !isFlat && !collapsed()}>
                  <Box
                    role="treeitem"
                    label={group.label}
                    accessExpanded={isOpen}
                    focusable
                    disabled={() => Boolean(group.disabled) || Boolean(readReactive(props.disabled, false))}
                    style={groupHeaderStyle}
                    onClick={() => toggleGroup(group)}
                    onKeyDown={(event: EventPayload): boolean | void => {
                      if (hasMods(event)) return false;
                      if (Boolean(group.disabled) || Boolean(readReactive(props.disabled, false))) return false;
                      const key = String(event.key || "").toLowerCase();
                      if (key === "enter" || key === "space") {
                        toggleGroup(group);
                        consumeKey(event);
                        return true;
                      }
                      return false;
                    }}
                  >
                    {props.renderGroupChevron ? (
                      <Show when={isOpen} fallback={props.renderGroupChevron(false)}>
                        {props.renderGroupChevron(true)}
                      </Show>
                    ) : (
                      <Text style={props.groupLabelStyle}>{() => (isOpen() ? "▾" : "▸")}</Text>
                    )}
                    <Text style={props.groupLabelStyle}>{group.label}</Text>
                    <Show when={() => group.count !== undefined && group.count !== ""}>
                      <Text
                        style={mergeStyle(
                          () => ({
                            fontSize: 12,
                            fontWeight: 400,
                            fontFeatures: "tnum",
                            noWrap: true,
                            shrink: 0,
                          }),
                          props.groupCountStyle
                        )}
                      >
                        {group.count || ""}
                      </Text>
                    </Show>
                  </Box>
                </Show>
                <Show when={() => isFlat || collapsed() || isOpen()}>
                  <Column style={panelStyle}>
                    <Column style={itemsStyle}>
                      <For each={() => group.items || []} key={(item: SidebarNavItem) => item.id}>
                        {(item: SidebarNavItem) => renderItemCell(item)}
                      </For>
                    </Column>
                  </Column>
                </Show>
              </Column>
            );
          }}
        </For>
      </ScrollView>
      <Show when={() => props.footer !== undefined && props.footer !== null}>
        <Column style={mergeStyle(() => ({ w: "fill", minW: 0, gap: 6, shrink: 0 }), props.footerStyle)}>
          {props.footer}
        </Column>
      </Show>
    </Column>
  );
}
