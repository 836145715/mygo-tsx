import { Column, Row, Text, ToggleBase, signal } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { mergeStyle, tokensOf, readReactive, isSignalLike } from "../utils";

export interface HeadlessToggleOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface HeadlessToggleRenderState {
  checked: () => boolean;
  select: () => void;
}

export interface HeadlessToggleGroupProps {
  style?: StyleSpec | (() => StyleSpec);
  itemStyle?: StyleSpec | (() => StyleSpec);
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
  renderItem?: (item: HeadlessToggleOption, state: HeadlessToggleRenderState) => unknown;
  children?: unknown;
}

/**
 * Toggle group with roving focus: Tab enters once, arrows/Home/End move
 * focus without changing selection; Space/Enter or click toggles. Supports
 * single (optionally allowEmpty) and multiple selection.
 */
export function HeadlessToggleGroup(props: HeadlessToggleGroupProps = {}): unknown {
  const { t } = tokensOf();
  const mode = props.mode || "single";
  const initial =
    props.defaultValue !== undefined
      ? props.defaultValue
      : props.defaultModeValue !== undefined
      ? props.defaultModeValue
      : mode === "multiple"
      ? []
      : "";
  const internal = signal<any>(initial);
  const controlled = props.value !== undefined;
  const source = props.value;
  const tick = signal(0);
  const read = (): string | string[] => {
    tick.get();
    const v = controlled ? readReactive<any>(source as any, initial) : internal.get();
    if (mode === "multiple") {
      return Array.isArray(v) ? v.map(String) : [];
    }
    return v === undefined || v === null || Array.isArray(v) ? "" : String(v);
  };
  const write = (next: string | string[]): void => {
    if (props.onChange) {
      props.onChange(next);
      return;
    }
    if (controlled) {
      if (isSignalLike<string | string[]>(source)) source.set(next);
    } else {
      internal.set(next);
    }
  };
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
    if (changed) write(next);
    tick.update((n) => n + 1);
  };
  const items = props.items || [];
  const orientation = props.orientation || "horizontal";
  const itemNodes = items.map((item) => {
    const checked = () => selected(item.value);
    const state: HeadlessToggleRenderState = {
      checked,
      select: () => select(item.value),
    };
    const content = props.renderItem
      ? props.renderItem(item, state)
      : <Text style={{ noWrap: true }}>{item.label}</Text>;
    return (
      <ToggleBase
        key={item.value}
        label={item.label}
        disabled={item.disabled || undefined}
        style={props.itemStyle}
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
    animate: { colors: true },
  });
  const rootProps = {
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
    return <Column {...rootProps}>{itemNodes}</Column>;
  }
  return <Row {...rootProps}>{itemNodes}</Row>;
}
