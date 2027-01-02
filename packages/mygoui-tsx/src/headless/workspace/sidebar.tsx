import {
  ButtonBase,
  Column,
  For,
  Row,
  ScrollView,
  Show,
  Text,
  createRef,
  signal,
} from "@mygo-tsx/core";
import type {
  EventPayload,
  NodeHandle,
  Reactive,
  ScrollbarStyleSpec,
  ScrollFadeSpec,
  Signal,
  StyleSpec,
} from "@mygo-tsx/core";
import { consumeKey } from "../commands/keyboard";
import { isSignalLike, readReactive, strOf } from "../../shared/reactive";
import { mergeStyle } from "../../shared/style";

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

function hasBlockingMods(mods: unknown): boolean {
  if (!mods) return false;
  if (Array.isArray(mods)) {
    return mods.some((m) => String(m).toLowerCase() !== "shift");
  }
  if (typeof mods === "string") {
    return mods.split(/[+,]/).some((m) => m.trim() !== "" && m.trim().toLowerCase() !== "shift");
  }
  return false;
}

/**
 * Sidebar navigation tree: a single focusable RoleTree root, RoleTreeItem rows
 * with selection, optional collapsible groups with native spring collapse, and
 * a native scroll viewport (reference headless Sidebar / SidebarSection).
 */
export function HeadlessSidebar(props: HeadlessSidebarProps = {}): unknown {
  const internalSelected = signal(props.defaultSelected ?? "");
  const internalCollapsed = signal(Boolean(props.defaultCollapsed));
  const groupOpenMap = new Map<string, Signal<boolean>>();
  const rootRef = createRef<NodeHandle>();
  const itemRefs = new Map<string, NodeHandle | null>();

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
  const rootDisabled = (): boolean => Boolean(readReactive(props.disabled, false));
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
    if (group.disabled || rootDisabled()) return;
    let sig = groupOpenMap.get(group.id);
    if (!sig) {
      sig = signal(group.open === undefined ? true : group.open);
      groupOpenMap.set(group.id, sig);
    }
    sig.set(!sig.get());
  };

  const writeSelected = (id: string, item: SidebarNavItem | null) => {
    if (props.selected === undefined) {
      internalSelected.set(id);
    } else if (isSignalLike<string>(props.selected)) {
      props.selected.set(id);
    }
    if (item && props.onSelect) props.onSelect(id, item);
  };
  const selectItem = (item: SidebarNavItem) => {
    if (item.disabled || rootDisabled()) return;
    writeSelected(item.id, item);
    rootRef.current?.focus();
  };
  const visibleItems = (): SidebarNavItem[] => {
    const out: SidebarNavItem[] = [];
    for (const group of groups()) {
      const isFlat = group.id === "__flat__";
      const open = isFlat ? true : groupOpen(group);
      if (!isFlat && (collapsed() || !open)) continue;
      for (const item of group.items || []) {
        if (!item.disabled) out.push(item);
      }
    }
    return out;
  };

  const onRootKeyDown = (event: EventPayload): boolean | void => {
    if (rootDisabled() || hasBlockingMods(event.mods)) return false;
    const key = String(event.key || "").toLowerCase();
    const items = visibleItems();
    if (items.length === 0) return false;
    const cur = selected();
    let at = -1;
    for (let i = 0; i < items.length; i++) {
      if (items[i].id === cur) {
        at = i;
        break;
      }
    }
    let to = -1;
    switch (key) {
      case "arrowdown":
      case "down":
        to = Math.min(at + 1, items.length - 1);
        break;
      case "arrowup":
      case "up":
        to = Math.max(at - 1, 0);
        break;
      case "home":
        to = 0;
        break;
      case "end":
        to = items.length - 1;
        break;
      default:
        if (key.length === 1) {
          // Reference type-ahead cycles matching item labels from the current row.
          for (let d = 1; d <= items.length; d++) {
            const idx = (((at < 0 ? 0 : at) + d) % items.length + items.length) % items.length;
            if ((items[idx].label || "").toLowerCase().startsWith(key)) {
              to = idx;
              break;
            }
          }
        }
        if (to < 0) return false;
        break;
    }
    if (to >= 0 && to < items.length) {
      consumeKey(event);
      writeSelected(items[to].id, items[to]);
      itemRefs.get(items[to].id)?.scrollIntoView({});
      return true;
    }
    return false;
  };

  const toggleCollapsed = () => {
    if (rootDisabled()) return;
    const next = !collapsed();
    if (props.collapsed === undefined) {
      internalCollapsed.set(next);
    } else if (isSignalLike<boolean>(props.collapsed)) {
      props.collapsed.set(next);
    }
    if (props.onCollapsedChange) props.onCollapsedChange(next);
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
      direction: "vertical",
      w: "fill",
      minW: 0,
      grow: 1,
      minH: 0,
      gap: 2,
      p: 10,
      align: "stretch",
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
      px: 6,
      py: 4,
      radius: 6,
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
  const groupLabelStyle = mergeStyle(
    (): StyleSpec => ({ grow: 1, minW: 0, noWrap: true }),
    props.groupLabelStyle
  );
  const groupCountStyle = mergeStyle(
    (): StyleSpec => ({ shrink: 0, noWrap: true }),
    props.groupCountStyle
  );
  const itemsStyle = mergeStyle(
    (): StyleSpec => ({ w: "fill", minW: 0, gap: 2, align: "stretch", shrink: 0 }),
    props.itemsStyle
  );
  const itemStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      gap: 8,
      w: "fill",
      minW: 0,
      px: 8,
      py: 6,
      radius: 8,
      shrink: 0,
      cursor: "pointer",
    }),
    props.itemStyle
  );
  const activeItemStyle = mergeStyle(
    (): StyleSpec => ({}),
    props.activeItemStyle
  );
  const itemLabelStyle = mergeStyle(
    (): StyleSpec => ({ grow: 1, minW: 0, noWrap: true }),
    props.itemLabelStyle
  );
  const iconStyle = mergeStyle(
    (): StyleSpec => ({ shrink: 0 }),
    props.iconStyle
  );
  const badgeStyle = mergeStyle(
    (): StyleSpec => ({ shrink: 0, noWrap: true }),
    props.badgeStyle
  );
  const footerStyle = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      gap: 6,
      shrink: 0,
    }),
    props.footerStyle
  );
  const emptyStyle = mergeStyle(
    (): StyleSpec => ({ px: 10, py: 6, noWrap: true }),
    props.emptyStyle
  );

  const renderIcon = (item: SidebarNavItem) => {
    if (props.renderIcon) return props.renderIcon(item);
    if (item.icon) {
      return <Text style={iconStyle}>{item.icon}</Text>;
    }
    return null;
  };

  const renderItemCell = (item: SidebarNavItem) => {
    const isActive = () => selected() === item.id;
    const isDisabled = () => Boolean(item.disabled) || rootDisabled();
    return (
      <Row
        ref={(node: NodeHandle | null) => {
          if (node) itemRefs.set(item.id, node);
          else itemRefs.delete(item.id);
        }}
        role="treeitem"
        checked={isActive}
        disabled={isDisabled}
        style={(): StyleSpec => {
          const base = itemStyle() as StyleSpec;
          if (!isActive()) return base;
          return { ...base, ...(activeItemStyle() as StyleSpec) };
        }}
        onClick={() => selectItem(item)}
      >
        <Show when={() => !collapsed() || !!item.icon || props.renderIcon !== undefined}>
          {renderIcon(item)}
        </Show>
        <Show when={() => !collapsed()}>
          <Text style={itemLabelStyle}>{item.label}</Text>
        </Show>
        <Show when={() => !collapsed() && !!item.badge}>
          {props.renderBadge ? (
            props.renderBadge(item.badge || "")
          ) : (
            <Text style={badgeStyle}>{item.badge || ""}</Text>
          )}
        </Show>
      </Row>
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
  const hasGroups = () => {
    const gs = groups();
    return gs.length > 0 && !(gs.length === 1 && gs[0].id === "__flat__");
  };
  const flatItems = () => {
    const gs = groups();
    if (gs.length === 1 && gs[0].id === "__flat__") return gs[0].items || [];
    return [];
  };
  const fadeSpec = (): ScrollFadeSpec =>
    props.fadeEdges
      ? { size: 28, mode: "reachable", edges: "vertical" }
      : false;

  const renderGroup = (group: SidebarNavGroup) => {
    const isOpen = () => groupOpen(group);
    return (
      <Column style={groupStyle}>
        <Row
          role="treeitem"
          label={group.label}
          accessExpanded={isOpen}
          focusable
          disabled={() => Boolean(group.disabled) || rootDisabled()}
          style={groupHeaderStyle}
          onClick={() => toggleGroup(group)}
          onKeyDown={(event: EventPayload): boolean | void => {
            if (hasBlockingMods(event.mods)) return false;
            if (Boolean(group.disabled) || rootDisabled()) return false;
            const key = String(event.key || "").toLowerCase();
            if (key === "enter" || key === " " || key === "space") {
              consumeKey(event);
              toggleGroup(group);
              return true;
            }
            return false;
          }}
        >
          <Show
            when={isOpen}
            fallback={
              props.renderGroupChevron ? (
                props.renderGroupChevron(false)
              ) : (
                <Text style={groupLabelStyle}>{"▸"}</Text>
              )
            }
          >
            {props.renderGroupChevron ? (
              props.renderGroupChevron(true)
            ) : (
              <Text style={groupLabelStyle}>{"▾"}</Text>
            )}
          </Show>
          <Text style={groupLabelStyle}>{group.label}</Text>
          <Show when={() => group.count !== undefined && group.count !== ""}>
            <Text style={groupCountStyle}>{group.count || ""}</Text>
          </Show>
        </Row>
        <Show when={() => collapsed() || isOpen()}>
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
  };

  return (
    <Column
      ref={rootRef}
      role="tree"
      label={label}
      focusable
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
          <Text style={emptyStyle}>No navigation items</Text>
        </Show>
        <Show when={hasGroups}>
          <For each={() => groups()} key={(group: SidebarNavGroup) => group.id}>
            {(group: SidebarNavGroup) => renderGroup(group)}
          </For>
        </Show>
        <For each={flatItems} key={(item: SidebarNavItem) => item.id}>
          {(item: SidebarNavItem) => renderItemCell(item)}
        </For>
      </ScrollView>
      <Show when={() => props.footer !== undefined && props.footer !== null}>
        <Column style={footerStyle}>{props.footer}</Column>
      </Show>
    </Column>
  );
}
