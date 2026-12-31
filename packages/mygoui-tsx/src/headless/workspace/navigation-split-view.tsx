import { ButtonBase, Column, For, Row, Show, Text, signal } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { isSignalLike, readReactive, strOf } from "../../shared/reactive";
import { mergeStyle } from "../../shared/style";
import type { SidebarNavItem } from "./sidebar";

export interface NavigationSplitItem extends SidebarNavItem {}

export interface HeadlessNavigationSplitViewProps {
  label?: Reactive<string>;
  sidebarLabel?: Reactive<string>;
  items: Reactive<NavigationSplitItem[]>;
  value?: Reactive<string>;
  defaultValue?: string;
  onSelect?: (item: NavigationSplitItem) => void;
  detail?: unknown;
  renderDetail?: (item: NavigationSplitItem | undefined) => unknown;
  emptyLabel?: Reactive<string>;
  sidebarWidth?: number;
  sidebarOpen?: Reactive<boolean>;
  defaultSidebarOpen?: boolean;
  /** Hide the sidebar header row (title + collapse button) while keeping its accessible label. */
  hideSidebarHeader?: boolean;
  onSidebarOpenChange?: (open: boolean) => void;
  collapseLabel?: Reactive<string>;
  expandLabel?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  sidebarStyle?: StyleSpec | (() => StyleSpec);
  sidebarHeaderStyle?: StyleSpec | (() => StyleSpec);
  sidebarTitleStyle?: StyleSpec | (() => StyleSpec);
  toggleStyle?: StyleSpec | (() => StyleSpec);
  itemStyle?: StyleSpec | (() => StyleSpec);
  activeItemStyle?: StyleSpec | (() => StyleSpec);
  itemLabelStyle?: StyleSpec | (() => StyleSpec);
  detailStyle?: StyleSpec | (() => StyleSpec);
  detailHeaderStyle?: StyleSpec | (() => StyleSpec);
  detailTitleStyle?: StyleSpec | (() => StyleSpec);
  detailBodyStyle?: StyleSpec | (() => StyleSpec);
  emptyStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
}

function asItems(raw: unknown): NavigationSplitItem[] {
  return Array.isArray(raw) ? (raw as NavigationSplitItem[]) : [];
}

/**
 * Navigation split view: a selectable sidebar list beside a detail pane.
 * Clicking an item updates selection (controlled or uncontrolled) and the
 * detail pane renders the custom `detail`/`renderDetail` content or the
 * selected item's content. The sidebar can be collapsed into a compact rail
 * with an accessible expand toggle in the detail header.
 */
export function HeadlessNavigationSplitView(
  props: HeadlessNavigationSplitViewProps = { items: [] }
): unknown {
  const items = (): NavigationSplitItem[] => asItems(readReactive(props.items, []));
  const internalValue = signal(props.defaultValue ?? "");
  const internalOpen = signal(props.defaultSidebarOpen === undefined ? true : props.defaultSidebarOpen);
  const selectedId = (): string => {
    const raw = props.value !== undefined ? strOf(props.value) : internalValue.get();
    const list = items();
    if (raw && list.some((item) => item.id === raw)) return raw;
    return list.length > 0 ? list[0].id : "";
  };
  const selectedItem = (): NavigationSplitItem | undefined => {
    const id = selectedId();
    return items().find((item) => item.id === id);
  };
  const sidebarOpen = (): boolean => {
    if (props.sidebarOpen !== undefined) return Boolean(readReactive(props.sidebarOpen, true));
    return internalOpen.get();
  };
  const setSidebarOpen = (next: boolean) => {
    if (props.sidebarOpen === undefined) {
      internalOpen.set(next);
    } else if (isSignalLike<boolean>(props.sidebarOpen)) {
      props.sidebarOpen.set(next);
    }
    if (props.onSidebarOpenChange) props.onSidebarOpenChange(next);
  };
  const selectItem = (item: NavigationSplitItem) => {
    if (item.disabled || Boolean(readReactive(props.disabled, false))) return;
    if (props.value === undefined) {
      internalValue.set(item.id);
    } else if (isSignalLike<string>(props.value)) {
      props.value.set(item.id);
    }
    if (props.onSelect) props.onSelect(item);
  };
  const title = () => (props.label !== undefined ? strOf(props.label) : "Navigation split view");
  const sidebarLabel = () =>
    props.sidebarLabel !== undefined ? strOf(props.sidebarLabel) : "Navigation";
  const collapseLabel = () =>
    props.collapseLabel !== undefined ? strOf(props.collapseLabel) : "Collapse sidebar";
  const expandLabel = () =>
    props.expandLabel !== undefined ? strOf(props.expandLabel) : "Expand sidebar";
  const emptyLabel = () =>
    props.emptyLabel !== undefined ? strOf(props.emptyLabel) : "Select an item";
  const sidebarWidth = props.sidebarWidth ?? 180;

  const rootStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      w: "fill",
      minW: 0,
      minH: 0,
      align: "stretch",
      gap: 8,
    }),
    props.style
  );
  const sidebarStyle = mergeStyle(
    (): StyleSpec => ({
      w: sidebarWidth,
      minW: 0,
      shrink: 0,
      gap: 4,
      align: "start",
    }),
    props.sidebarStyle
  );
  const detailStyle = mergeStyle(
    (): StyleSpec => ({
      grow: 1,
      w: "fill",
      minW: 0,
      gap: 6,
      align: "start",
    }),
    props.detailStyle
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
      radius: 6,
      cursor: "pointer",
    }),
    props.itemStyle
  );
  const activeItemStyle = mergeStyle((): StyleSpec => ({}), props.activeItemStyle);

  return (
    <Row
      role="region"
      label={props.label ?? (() => title())}
      style={rootStyle}
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
    >
      <Show when={sidebarOpen}>
        <Column role="navigation" label={sidebarLabel} style={sidebarStyle}>
          <Show when={() => props.hideSidebarHeader !== true}>
          <Row style={mergeStyle((): StyleSpec => ({ direction: "horizontal", align: "center", gap: 6, w: "fill", minW: 0 }), props.sidebarHeaderStyle)}>
            <Text style={props.sidebarTitleStyle}>{sidebarLabel}</Text>
            <ButtonBase
              label={collapseLabel}
              role="button"
              style={props.toggleStyle}
              onClick={() => setSidebarOpen(false)}
            >
              <Text style={{ noWrap: true }}>«</Text>
            </ButtonBase>
          </Row>
          </Show>
          <For each={() => items()} key={(item: NavigationSplitItem) => item.id}>
            {(item: NavigationSplitItem) => (
              <ButtonBase
                label={item.label}
                role="button"
                checked={() => selectedId() === item.id}
                accessSelected={() => selectedId() === item.id}
                disabled={item.disabled}
                style={() => {
                  const base = itemStyle() as StyleSpec;
                  if (selectedId() !== item.id) return base;
                  return { ...base, ...(activeItemStyle() as StyleSpec) };
                }}
                onClick={() => selectItem(item)}
              >
                <Text style={props.itemLabelStyle}>{item.label}</Text>
              </ButtonBase>
            )}
          </For>
        </Column>
      </Show>
      <Column style={detailStyle}>
        <Row style={mergeStyle((): StyleSpec => ({ direction: "horizontal", align: "center", gap: 8, w: "fill", minW: 0 }), props.detailHeaderStyle)}>
          <Show when={() => !sidebarOpen()}>
            <ButtonBase
              label={expandLabel}
              role="button"
              style={props.toggleStyle}
              onClick={() => setSidebarOpen(true)}
            >
              <Text style={{ noWrap: true }}>»</Text>
            </ButtonBase>
          </Show>
          <Text style={props.detailTitleStyle}>{() => selectedItem()?.label || emptyLabel()}</Text>
        </Row>
        <Column style={mergeStyle((): StyleSpec => ({ w: "fill", minW: 0, gap: 6 }), props.detailBodyStyle)}>
          <For
            each={() => {
              const item = selectedItem();
              return item ? [item] : [];
            }}
            key={(item: NavigationSplitItem) => item.id}
          >
            {(item: NavigationSplitItem) =>
              props.renderDetail ? (
                props.renderDetail(item)
              ) : props.detail !== undefined ? (
                props.detail
              ) : (
                <Text style={props.emptyStyle}>{item.content || item.label}</Text>
              )
            }
          </For>
          <Show when={() => selectedItem() === undefined}>
            <Text style={props.emptyStyle}>{emptyLabel}</Text>
          </Show>
        </Column>
      </Column>
    </Row>
  );
}
