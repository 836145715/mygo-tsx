import { Column, Row, Text, ToggleBase } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { ariaProps, type AriaProps } from "../../shared/aria";
import { useValueControl } from "../hooks";
import { mergeStyle } from "../../shared/style";

export interface HeadlessToggleOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface HeadlessToggleRenderState {
  checked: () => boolean;
  select: () => void;
  /** Reactive selection lookup for computing joined corners across siblings. */
  isChecked?: (value: string) => boolean;
}

export type HeadlessToggleItemStyle =
  | StyleSpec
  | (() => StyleSpec)
  | ((
      state: HeadlessToggleRenderState,
      item: HeadlessToggleOption,
      index: number
    ) => StyleSpec | (() => StyleSpec));

export interface HeadlessToggleGroupProps extends AriaProps {
  style?: StyleSpec | (() => StyleSpec);
  itemStyle?: HeadlessToggleItemStyle;
  label?: Reactive<string>;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  orientation?: "horizontal" | "vertical";
  mode?: "single" | "multiple";
  /** Single mode: string value; multiple mode: string[] value. */
  value?: Reactive<string | string[]>;
  defaultModeValue?: string | string[];
  defaultValue?: string | string[];
  allowEmpty?: boolean;
  onChange?: (value: string | string[]) => void;
  items?: HeadlessToggleOption[];
  renderItem?: (
    item: HeadlessToggleOption,
    state: HeadlessToggleRenderState,
    index?: number
  ) => unknown;
  /** Optional leading child inside the group (e.g. a sliding indicator). */
  leading?: unknown;
  /** Ref callback for each toggle item, used to measure indicator bounds. */
  itemRef?: (item: HeadlessToggleOption, index: number) => any;
  /** Ref callback for the group container. */
  rootRef?: (node: any) => void;
  children?: unknown;
}

/**
 * Toggle group with roving focus: Tab enters once, arrows/Home/End move
 * focus without changing selection; Space/Enter or click toggles. Supports
 * single (optionally allowEmpty) and multiple selection.
 */
export function HeadlessToggleGroup(props: HeadlessToggleGroupProps = {}): unknown {
  const mode = props.mode || "single";
  const initial =
    props.defaultValue !== undefined
      ? props.defaultValue
      : props.defaultModeValue !== undefined
      ? props.defaultModeValue
      : mode === "multiple"
      ? []
      : "";
  const { read, sync, refresh } = useValueControl<string | string[]>({
    value: props.value,
    defaultValue: initial,
    onChange: props.onChange,
    onChangePolicy: "delegate",
    normalize: (raw) => {
      if (mode === "multiple") {
        return Array.isArray(raw) ? raw.map(String) : [];
      }
      return raw === undefined || raw === null || Array.isArray(raw) ? "" : String(raw);
    },
  });
  const selected = (key: string): boolean => {
    const v = read();
    return Array.isArray(v) ? v.includes(key) : v === key;
  };
  const select = (key: string): void => {
    let changed = false;
    let next: string | string[] = "";
    if (mode === "multiple") {
      const cur = read() as string[];
      if (cur.includes(key)) {
        next = cur.filter((k) => k !== key);
      } else {
        next = cur.concat([key]);
      }
      changed = true;
    } else {
      const cur = read() as string;
      if (cur === key) {
        if (props.allowEmpty) {
          next = "";
          changed = true;
        }
      } else {
        next = key;
        changed = true;
      }
    }
    if (changed) sync(next);
    else refresh();
  };
  const items = props.items || [];
  const orientation = props.orientation || "horizontal";
  const itemNodes = items.map((item, index) => {
    const checked = () => selected(item.value);
    const state: HeadlessToggleRenderState = {
      checked,
      select: () => select(item.value),
      isChecked: selected,
    };
    const content = props.renderItem
      ? props.renderItem(item, state, index)
      : <Text style={{ noWrap: true }}>{item.label}</Text>;
    const rawStyle =
      typeof props.itemStyle === "function" && (props.itemStyle as any).length >= 2
        ? (props.itemStyle as any)(state, item, index)
        : props.itemStyle;
    return (
      <ToggleBase
        key={item.value}
        ref={props.itemRef ? props.itemRef(item, index) : undefined}
        label={item.label}
        disabled={item.disabled || undefined}
        style={rawStyle}
        checked={checked}
        onChange={() => select(item.value)}
      >
        {content}
      </ToggleBase>
    );
  });
  const baseStyle = (): StyleSpec => ({
    direction: orientation === "horizontal" ? "horizontal" : "vertical",
    align: orientation === "horizontal" ? "center" : "start",
    gap: 4,
  });
  const rootProps = {
    ...ariaProps(props as Record<string, unknown>),
    role: "group",
    orientation,
    focusGroup: orientation,
    label: props.label,
    disabled: props.disabled,
    hidden: props.hidden,
    style: mergeStyle(baseStyle, props.style),
    key: props.key,
  };
  if (orientation === "vertical") {
    return (
      <Column {...rootProps} ref={props.rootRef}>
        {props.leading !== undefined ? props.leading : null}
        {itemNodes}
      </Column>
    );
  }
  return (
    <Row {...rootProps} ref={props.rootRef}>
      {props.leading !== undefined ? props.leading : null}
      {itemNodes}
    </Row>
  );
}
