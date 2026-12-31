import { ButtonBase, Column, For, Row, Show, Text, signal } from "@mygo-tsx/core";
import type { Reactive, Signal, StyleSpec } from "@mygo-tsx/core";
import { readReactive, strOf } from "../../shared/reactive";
import { mergeStyle } from "../../shared/style";
import { isSignalLike } from "../../shared/reactive";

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
  renderGroupChevron?: (open: boolean) => unknown;
  renderCollapseIcon?: (collapsed: boolean) => unknown;
  borderless?: boolean;
  style?: StyleSpec | (() => StyleSpec);
  headerStyle?: StyleSpec | (() => StyleSpec);
  titleStyle?: StyleSpec | (() => StyleSpec);
  collapseButtonStyle?: StyleSpec | (() => StyleSpec);
  groupStyle?: StyleSpec | (() => StyleSpec);
  groupHeaderStyle?: StyleSpec | (() => StyleSpec);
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

/**
 * Sidebar navigation: grouped items with collapsible group headers, single
 * selection, optional rail collapse mode and accessible navigation roles.
 * Selection and collapse can be controlled via Signals/getters or left
 * uncontrolled with defaults and change callbacks.
 */
export function HeadlessSidebar(props: HeadlessSidebarProps = {}): unknown {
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

  const selectItem = (item: SidebarNavItem) => {
    if (item.disabled || Boolean(readReactive(props.disabled, false))) return;
    if (props.selected === undefined) {
      internalSelected.set(item.id);
    } else if (isSignalLike<string>(props.selected)) {
      props.selected.set(item.id);
    }
    if (props.onSelect) props.onSelect(item.id, item);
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

  const rootStyle = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      gap: 6,
      align: "start",
    }),
    props.style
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
    (): StyleSpec => ({ w: "fill", minW: 0, gap: 2, align: "start" }),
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
      cursor: "pointer",
    }),
    props.groupHeaderStyle
  );
  const itemsStyle = mergeStyle(
    (): StyleSpec => ({ w: "fill", minW: 0, gap: 2, align: "start" }),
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
    return (
      <ButtonBase
        label={item.label}
        role="button"
        checked={isActive}
        accessSelected={isActive}
        disabled={() => Boolean(item.disabled) || Boolean(readReactive(props.disabled, false))}
        style={() => {
          const base = itemStyle() as StyleSpec;
          if (!isActive()) return base;
          return { ...base, ...(activeItemStyle() as StyleSpec) };
        }}
        onClick={() => selectItem(item)}
      >
        <Row style={{ direction: "horizontal", align: "center", gap: 8, w: "fill", minW: 0 }}>
          <Show when={() => !collapsed()}>
            {props.renderIcon ? (
              props.renderIcon(item)
            ) : item.icon ? (
              <Text style={props.iconStyle}>{glyph}</Text>
            ) : null}
          </Show>
          <Show when={() => collapsed()}>
            {props.renderIcon ? (
              props.renderIcon(item)
            ) : (
              <Text style={props.iconStyle}>{glyph()}</Text>
            )}
          </Show>
          <Show when={() => !collapsed()}>
            <Text style={props.itemLabelStyle}>{item.label}</Text>
          </Show>
          <Show when={() => !collapsed() && !!item.badge}>
            <Text style={props.badgeStyle}>{item.badge || ""}</Text>
          </Show>
        </Row>
      </ButtonBase>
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
  return (
    <Column
      role="navigation"
      label={label}
      style={rootStyle}
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
    >
      {hasCustomHeader ? (
        props.header
      ) : props.collapsible || title() !== "" ? (
        renderHeader()
      ) : null}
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
                <ButtonBase
                  label={group.label}
                  role="button"
                  accessExpanded={isOpen}
                  disabled={() => Boolean(group.disabled) || Boolean(readReactive(props.disabled, false))}
                  style={groupHeaderStyle}
                  onClick={() => toggleGroup(group)}
                >
                  <Row style={{ direction: "horizontal", align: "center", gap: 6, w: "fill", minW: 0 }}>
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
                  </Row>
                </ButtonBase>
              </Show>
              <Show when={() => isFlat || collapsed() || isOpen()}>
                <Column style={itemsStyle}>
                  <For each={() => group.items || []} key={(item: SidebarNavItem) => item.id}>
                    {(item: SidebarNavItem) => renderItemCell(item)}
                  </For>
                </Column>
              </Show>
            </Column>
          );
        }}
      </For>
      <Show when={() => props.footer !== undefined && props.footer !== null}>
        <Column style={mergeStyle(() => ({ w: "fill", minW: 0, gap: 6 }), props.footerStyle)}>
          {props.footer}
        </Column>
      </Show>
    </Column>
  );
}
