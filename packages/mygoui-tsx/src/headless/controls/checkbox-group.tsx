import { CheckboxBase, Column, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { ariaProps, type AriaProps } from "../../shared/aria";
import { useValueControl } from "../hooks";
import { mergeStyle } from "../../shared/style";

export interface HeadlessCheckboxOption {
  value: string;
  label: string;
  description?: string;
  disabled?: boolean;
}

export interface HeadlessCheckboxGroupState {
  all: () => boolean;
  some: () => boolean;
  mixed: () => boolean;
  selected: () => string[];
  toggleAll: () => void;
  toggle: (value: string) => void;
}

export interface HeadlessCheckboxGroupProps extends AriaProps {
  style?: StyleSpec | (() => StyleSpec);
  label?: Reactive<string>;
  parentLabel?: string;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  items: HeadlessCheckboxOption[];
  parentStyle?: StyleSpec | (() => StyleSpec);
  itemStyle?: StyleSpec | (() => StyleSpec);
  indent?: number;
  value?: Reactive<string[]>;
  defaultValue?: string[];
  onChange?: (selected: string[]) => void;
  renderParent?: (state: HeadlessCheckboxGroupState) => unknown;
  renderItem?: (
    item: HeadlessCheckboxOption,
    state: HeadlessCheckboxGroupState & { checked: () => boolean }
  ) => unknown;
  children?: unknown;
}

/**
 * Checkbox group with a mixed-capable parent checkbox: parent toggles all
 * visible enabled items and reports checked/mixed/unchecked; items remain
 * individually focusable checkboxes. Unstyled by default: pass renderParent /
 * renderItem and style hooks (the UIArc CheckboxGroup supplies the visuals).
 */
export function HeadlessCheckboxGroup(
  props: HeadlessCheckboxGroupProps
): unknown {
  const items = props.items || [];
  const enabledItems = items.filter((it) => !it.disabled);
  const { read, sync } = useValueControl<string[]>({
    value: props.value,
    defaultValue: props.defaultValue !== undefined ? props.defaultValue.slice() : [],
    onChange: props.onChange,
    onChangePolicy: "delegate",
    normalize: (raw) => (Array.isArray(raw) ? raw.map(String) : []),
  });
  const selectedCount = (): number => {
    const sel = read();
    return items.filter((it) => sel.includes(it.value)).length;
  };
  const all = (): boolean => items.length > 0 && selectedCount() === items.length;
  const some = (): boolean => selectedCount() > 0;
  const mixed = (): boolean => some() && !all();
  const isChecked = (key: string): boolean => read().includes(key);
  const toggle = (key: string): void => {
    const item = items.find((it) => it.value === key);
    if (item && item.disabled) return;
    const cur = read();
    const next = cur.includes(key)
      ? cur.filter((k) => k !== key)
      : cur.concat([key]);
    sync(next);
  };
  const toggleAll = (): void => {
    const cur = read();
    const allOn = all();
    let next: string[];
    if (allOn) {
      next = cur.filter((k) => !enabledItems.some((it) => it.value === k));
    } else {
      const kept = cur.filter((k) =>
        items.some((it) => it.value === k && it.disabled)
      );
      const allKeys = enabledItems.map((it) => it.value);
      next = cur.concat(allKeys.filter((k) => !cur.includes(k)));
      for (const k of kept) {
        if (!next.includes(k)) next.push(k);
      }
    }
    sync(next);
  };
  const groupState: HeadlessCheckboxGroupState = {
    all,
    some,
    mixed,
    selected: read,
    toggleAll,
    toggle,
  };
  const rowStyle = (
    override?: StyleSpec | (() => StyleSpec),
    marginStart?: number
  ) =>
    mergeStyle(
      () => ({
        direction: "horizontal",
        align: "center",
        gap: 9,
        shrink: 0,
        ...(marginStart !== undefined ? { marginStart } : {}),
      }),
      override
    );

  const parentChildren = props.renderParent
    ? props.renderParent(groupState)
    : <Text style={{ noWrap: true }}>{props.parentLabel || "All"}</Text>;

  const indent = props.indent === undefined ? 18 : props.indent;
  const itemNodes = items.map((item) => {
    const checked = () => isChecked(item.value);
    const state = {
      ...groupState,
      checked,
    };
    const content = props.renderItem
      ? props.renderItem(item, state)
      : <Text style={{ noWrap: true }}>{item.label}</Text>;
    return (
      <CheckboxBase
        key={item.value}
        label={item.label}
        disabled={item.disabled || undefined}
        group
        style={rowStyle(props.itemStyle, indent)}
        checked={checked}
        onChange={() => toggle(item.value)}
      >
        {content}
      </CheckboxBase>
    );
  });

  const rootStyle = mergeStyle(
    () => ({
      direction: "vertical",
      alignSelf: "start",
      gap: 0,
    }),
    props.style
  );
  return (
    <Column
      {...ariaProps(props)}
      role="group"
      label={props.label}
      disabled={props.disabled}
      hidden={props.hidden}
      style={rootStyle}
    >
      <CheckboxBase
        label={props.parentLabel || "All"}
        style={rowStyle(props.parentStyle)}
        group
        checked={all}
        mixed={mixed}
        onChange={() => toggleAll()}
      >
        {parentChildren}
      </CheckboxBase>
      {itemNodes}
    </Column>
  );
}
