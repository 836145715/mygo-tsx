import { ButtonBase, Column, For, Row, Show, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { useStringControl } from "../hooks";
import { readReactive } from "../../shared/reactive";

export interface TabItem {
  value: string;
  label: string;
  content?: string;
}

export interface HeadlessTabsProps {
  tabs: Reactive<TabItem[]>;
  value?: Reactive<string>;
  defaultValue?: string;
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  listStyle?: StyleSpec | (() => StyleSpec);
  /** Optional leading child inside the tablist (e.g. a sliding indicator). */
  listLeading?: unknown;
  /** Ref callback for each tab button, used to measure indicator bounds. */
  tabRef?: (tab: TabItem, index: number) => any;
  /** Ref callback for the tablist container. */
  listRef?: (node: any) => void;
  tabStyle?: StyleSpec | (() => StyleSpec);
  activeTabStyle?: StyleSpec | (() => StyleSpec);
  labelStyle?: StyleSpec | (() => StyleSpec);
  panelStyle?: StyleSpec | (() => StyleSpec);
  contentStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  onChange?: (value: string) => void;
  renderPanel?: (item: TabItem) => unknown;
}

function asTabs(raw: unknown): TabItem[] {
  return Array.isArray(raw) ? (raw as TabItem[]) : [];
}

/**
 * Tab list plus one mounted panel. Buttons have role=tab, aria-selected and
 * share a horizontal FocusGroup (Left/Right move focus, Enter/Space selects).
 * The panel has role=tabpanel named by the active tab. Automatic activation
 * on arrow focus is not available without consumable keys (G25).
 */
export function HeadlessTabs(props: HeadlessTabsProps): unknown {
  const valueCtrl = useStringControl({
    value: props.value,
    defaultValue: props.defaultValue ?? "",
    onChange: props.onChange,
  });
  const tabs = () => asTabs(readReactive<TabItem[]>(props.tabs, []));
  const active = (): string => {
    const cur = valueCtrl.read();
    const list = tabs();
    if (list.some((t) => t.value === cur)) return cur;
    return list.length > 0 ? list[0].value : "";
  };
  const select = (value: string) => valueCtrl.sync(value);
  // Precompute initial reactive label helper; each tab renders its own panel
  // branch keyed by tab value so panel content never goes stale.
  return (
    <Column
      style={props.style}
      hidden={props.hidden}
      key={props.key}
    >
      <Row
        ref={props.listRef}
        role="tablist"
        label={props.label}
        orientation="horizontal"
        focusGroup="horizontal"
        style={props.listStyle}
      >
        {props.listLeading !== undefined ? props.listLeading : null}
        <For each={tabs} key={(tab: TabItem) => tab.value}>
          {(tab: TabItem, index: number) => (
            <ButtonBase
              ref={props.tabRef ? props.tabRef(tab, index) : undefined}
              label={tab.label}
              role="tab"
              checked={() => active() === tab.value}
              accessSelected={() => active() === tab.value}
              disabled={props.disabled}
              style={() => {
                const base = readReactive(props.tabStyle, {}) as StyleSpec;
                const on = readReactive(props.activeTabStyle, {}) as StyleSpec;
                return active() === tab.value ? { ...base, ...on } : base;
              }}
              onClick={() => select(tab.value)}
            >
              <Text style={props.labelStyle}>{tab.label}</Text>
            </ButtonBase>
          )}
        </For>
      </Row>
      <For each={tabs} key={(tab: TabItem) => tab.value}>
        {(tab: TabItem) => {
          const content =
            tab.content === undefined || tab.content === null ? "" : String(tab.content);
          if (props.renderPanel === undefined && content === "") return null;
          return (
            <Show when={() => active() === tab.value}>
              <Column role="tabpanel" label={tab.label} style={props.panelStyle}>
                {props.renderPanel ? (
                  props.renderPanel(tab)
                ) : (
                  <Text style={props.contentStyle}>{content}</Text>
                )}
              </Column>
            </Show>
          );
        }}
      </For>
    </Column>
  );
}
