import { Box, ButtonBase, Column, For, Row, Show, Text, signal } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { isSignalLike, readReactive, strOf } from "../../shared/reactive";
import { mergeStyle } from "../../shared/style";

export interface DocumentTab {
  id: string;
  title: string;
  dirty?: boolean;
  closable?: boolean;
  /** Optional icon name (UIArc resolves Lucide names; headless renders via renderIcon). */
  icon?: string;
  /** Pinned tabs stay first-class and omit close/title chrome when iconic. */
  pinned?: boolean;
}

export interface HeadlessDocumentTabsProps {
  label?: Reactive<string>;
  tabs?: Reactive<DocumentTab[]>;
  defaultTabs?: DocumentTab[];
  onTabsChange?: (tabs: DocumentTab[]) => void;
  value?: Reactive<string>;
  defaultValue?: string;
  onChange?: (id: string) => void;
  onClose?: (id: string) => void;
  onAdd?: () => void;
  closable?: boolean;
  addable?: boolean;
  addLabel?: Reactive<string>;
  closeLabel?: Reactive<string>;
  overflowLabel?: Reactive<string>;
  maxVisible?: number;
  style?: StyleSpec | (() => StyleSpec);
  listStyle?: StyleSpec | (() => StyleSpec);
  cellStyle?: StyleSpec | (() => StyleSpec);
  tabStyle?: StyleSpec | (() => StyleSpec);
  activeTabStyle?: StyleSpec | (() => StyleSpec);
  titleStyle?: StyleSpec | (() => StyleSpec);
  dirtyStyle?: StyleSpec | (() => StyleSpec);
  closeStyle?: StyleSpec | (() => StyleSpec);
  addStyle?: StyleSpec | (() => StyleSpec);
  overflowStyle?: StyleSpec | (() => StyleSpec);
  menuStyle?: StyleSpec | (() => StyleSpec);
  menuItemStyle?: StyleSpec | (() => StyleSpec);
  emptyStyle?: StyleSpec | (() => StyleSpec);
  renderIcon?: (tab: DocumentTab) => unknown;
  renderCloseIcon?: () => unknown;
  renderAddIcon?: () => unknown;
  renderOverflowIcon?: () => unknown;
  iconStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
}

function asTabs(raw: unknown): DocumentTab[] {
  return Array.isArray(raw) ? (raw as DocumentTab[]) : [];
}

/**
 * Document tabs: selectable tabs with optional dirty markers, per-tab close
 * buttons, an add button and an overflow menu that lists tabs beyond
 * `maxVisible`. Selection and tab list can be controlled or uncontrolled.
 */
export function HeadlessDocumentTabs(props: HeadlessDocumentTabsProps = {}): unknown {
  const internalTabs = signal<DocumentTab[]>(props.defaultTabs ? [...props.defaultTabs] : []);
  const internalValue = signal(props.defaultValue ?? "");
  const overflowOpen = signal(false);
  const tabs = (): DocumentTab[] => {
    if (props.tabs !== undefined) return asTabs(readReactive(props.tabs, []));
    return internalTabs.get();
  };
  const selected = (): string => {
    const raw = props.value !== undefined ? strOf(props.value) : internalValue.get();
    const list = tabs();
    if (raw && list.some((tab) => tab.id === raw)) return raw;
    return list[0]?.id ?? "";
  };
  const setSelected = (id: string) => {
    if (props.value === undefined) {
      internalValue.set(id);
    } else if (isSignalLike<string>(props.value)) {
      props.value.set(id);
    }
    if (props.onChange) props.onChange(id);
  };
  const selectTab = (tab: DocumentTab) => {
    if (Boolean(readReactive(props.disabled, false))) return;
    setSelected(tab.id);
    overflowOpen.set(false);
  };
  const closeTab = (tab: DocumentTab) => {
    if (Boolean(readReactive(props.disabled, false))) return;
    if (props.closable === false || tab.closable === false || tab.pinned === true) return;
    const list = tabs();
    const index = list.findIndex((entry) => entry.id === tab.id);
    if (index < 0) return;
    const next = list.filter((entry) => entry.id !== tab.id);
    if (props.tabs === undefined) internalTabs.set(next);
    if (props.onTabsChange) props.onTabsChange(next);
    if (props.onClose) props.onClose(tab.id);
    if (selected() === tab.id) {
      const fallback = next[Math.min(index, next.length - 1)]?.id ?? "";
      if (props.value === undefined) {
        internalValue.set(fallback);
      } else if (isSignalLike<string>(props.value)) {
        props.value.set(fallback);
      }
      if (props.onChange) props.onChange(fallback);
    }
  };
  const addTab = () => {
    if (Boolean(readReactive(props.disabled, false))) return;
    if (props.onAdd) {
      props.onAdd();
      return;
    }
    if (props.tabs !== undefined) return;
    const list = tabs();
    const id = "tab-" + (list.length + 1);
    const next = [...list, { id, title: "Untitled " + (list.length + 1) }];
    internalTabs.set(next);
    setSelected(id);
  };

  const label = () => (props.label !== undefined ? strOf(props.label) : "Document tabs");
  const addLabel = () => (props.addLabel !== undefined ? strOf(props.addLabel) : "New tab");
  const closeLabel = () => (props.closeLabel !== undefined ? strOf(props.closeLabel) : "Close");
  const maxVisible = Math.max(0, props.maxVisible ?? 6);
  const visibleTabs = (): DocumentTab[] => tabs().slice(0, maxVisible);
  const hiddenTabs = (): DocumentTab[] => tabs().slice(maxVisible);
  const overflowLabel = () =>
    props.overflowLabel !== undefined
      ? strOf(props.overflowLabel)
      : "More tabs (" + hiddenTabs().length + ")";

  const rootStyle = mergeStyle(
    (): StyleSpec => ({ w: "fill", minW: 0, gap: 4, align: "start" }),
    props.style
  );
  const listStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      gap: 2,
      w: "fill",
      minW: 0,
      wrap: false,
    }),
    props.listStyle
  );
  const cellStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      gap: 2,
      w: "fit",
      shrink: 0,
    }),
    props.cellStyle
  );
  const tabStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      gap: 4,
      w: "fit",
      minW: 0,
      shrink: 0,
      px: 6,
      py: 4,
      radius: 6,
      cursor: "pointer",
    }),
    props.tabStyle
  );
  const activeTabStyle = mergeStyle((): StyleSpec => ({}), props.activeTabStyle);
  const closeStyle = mergeStyle(
    (): StyleSpec => ({
      w: "fit",
      minW: 0,
      px: 4,
      py: 2,
      radius: 4,
      cursor: "pointer",
    }),
    props.closeStyle
  );

  const tabCell = (tab: DocumentTab, fromMenu: boolean) => {
    const isActive = () => selected() === tab.id;
    return (
      <Row
        key={tab.id}
        style={() => {
          const base = (fromMenu
            ? mergeStyle(() => ({ w: "fill", minW: 0 }), props.menuItemStyle)()
            : cellStyle()) as StyleSpec;
          if (!isActive() || fromMenu) return base;
          return base;
        }}
      >
        <ButtonBase
          label={tab.title}
          role="tab"
          checked={isActive}
          accessSelected={isActive}
          disabled={props.disabled}
          style={fromMenu
            ? { direction: "horizontal", align: "center", gap: 4, w: "fill", minW: 0 }
            : () => {
                const base = tabStyle() as StyleSpec;
                if (!isActive()) return base;
                return { ...base, ...(activeTabStyle() as StyleSpec) };
              }}
          onClick={() => selectTab(tab)}
        >
          <Row style={{ direction: "horizontal", align: "center", gap: 7, minW: 0 }}>
            <Show when={() => Boolean(tab.icon) && props.renderIcon !== undefined}>
              {props.renderIcon ? props.renderIcon(tab) : null}
            </Show>
            <Show when={() => !(tab.pinned === true && tab.icon !== undefined && props.renderIcon !== undefined)}>
              <Text style={props.titleStyle}>{tab.title}</Text>
            </Show>
            <Show when={() => Boolean(tab.dirty)}>
              <Box
                accessHidden
                style={mergeStyle(
                  (): StyleSpec => ({
                    w: 6,
                    h: 6,
                    minW: 6,
                    minH: 6,
                    radius: 9999,
                    shrink: 0,
                  }),
                  props.dirtyStyle
                )}
              />
            </Show>
          </Row>
        </ButtonBase>
        <Show when={() => !fromMenu && props.closable !== false && tab.closable !== false && tab.pinned !== true}>
          <ButtonBase
            label={() => closeLabel() + " " + tab.title}
            role="button"
            disabled={props.disabled}
            style={closeStyle}
            onClick={() => closeTab(tab)}
          >
            {props.renderCloseIcon ? props.renderCloseIcon() : <Text style={{ noWrap: true }}>×</Text>}
          </ButtonBase>
        </Show>
      </Row>
    );
  };

  return (
    <Column
      role="region"
      label={label}
      style={rootStyle}
      hidden={props.hidden}
      key={props.key}
    >
      <Row role="tablist" label={label} orientation="horizontal" focusGroup="horizontal" style={listStyle}>
        <For each={() => visibleTabs()} key={(tab: DocumentTab) => tab.id}>
          {(tab: DocumentTab) => tabCell(tab, false)}
        </For>
        <Show when={() => Boolean(props.addable)}>
          <ButtonBase
            label={addLabel}
            role="button"
            disabled={props.disabled}
            style={props.addStyle}
            onClick={addTab}
          >
            {props.renderAddIcon ? props.renderAddIcon() : <Text style={{ noWrap: true }}>+</Text>}
          </ButtonBase>
        </Show>
        <Show when={() => hiddenTabs().length > 0}>
          <ButtonBase
            label={overflowLabel}
            role="button"
            accessExpanded={() => overflowOpen.get()}
            disabled={props.disabled}
            style={props.overflowStyle}
            onClick={() => overflowOpen.set(!overflowOpen.get())}
          >
            {props.renderOverflowIcon ? props.renderOverflowIcon() : <Text style={{ noWrap: true }}>⋯</Text>}
          </ButtonBase>
        </Show>
      </Row>
      <Show when={() => visibleTabs().length === 0}>
        <Text style={props.emptyStyle}>No open documents</Text>
      </Show>
      <Show when={() => overflowOpen.get() && hiddenTabs().length > 0}>
        <Column style={mergeStyle((): StyleSpec => ({ w: "fill", minW: 0, gap: 2 }), props.menuStyle)}>
          <For each={() => hiddenTabs()} key={(tab: DocumentTab) => tab.id}>
            {(tab: DocumentTab) => tabCell(tab, true)}
          </For>
        </Column>
      </Show>
    </Column>
  );
}
