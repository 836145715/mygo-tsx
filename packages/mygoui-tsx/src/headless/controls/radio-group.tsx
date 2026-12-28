import { RadioBase, RadioGroup as CoreRadioGroup, Text, signal } from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import { mergeStyle, tokensOf, readReactive, isSignalLike } from "../utils";

export interface HeadlessRadioOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface HeadlessRadioRenderState {
  selected: () => boolean;
  value: () => string;
  select: () => void;
}

export interface HeadlessRadioGroupProps {
  style?: StyleSpec | (() => StyleSpec);
  itemStyle?: StyleSpec | (() => StyleSpec);
  label?: Reactive<string>;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  value?: Reactive<string>;
  defaultValue?: string;
  onChange?: (value: string) => void;
  orientation?: "horizontal" | "vertical";
  items?: HeadlessRadioOption[];
  renderItem?: (item: HeadlessRadioOption, state: HeadlessRadioRenderState) => unknown;
  children?: unknown;
}

/**
 * Radio group with one Tab stop and arrow-key selection (MyGo RadioBase /
 * RadioGroup). Controlled value, uncontrolled defaultValue or a writable
 * Signal all work; disabled items are skipped by navigation.
 */
export function HeadlessRadioGroup(props: HeadlessRadioGroupProps = {}): unknown {
  const { t } = tokensOf();
  const internal = signal(props.defaultValue !== undefined ? props.defaultValue : "");
  const controlled = props.value !== undefined;
  const source = props.value;
  const tick = signal(0);
  const read = (): string => {
    tick.get();
    const v = controlled ? readReactive<string>(source as any, "") : internal.get();
    return v === undefined || v === null ? "" : String(v);
  };
  const write = (next: string): void => {
    if (props.onChange) {
      props.onChange(next);
      return;
    }
    if (controlled) {
      if (isSignalLike<string>(source)) source.set(next);
    } else {
      internal.set(next);
    }
  };
  const items = props.items || [];
  const orientation = props.orientation || "vertical";
  const nodes = items.map((item) => {
    const selected = () => read() === item.value;
    const state: HeadlessRadioRenderState = {
      selected,
      value: read,
      select: () => {
        write(item.value);
        tick.update((n) => n + 1);
      },
    };
    const content = props.renderItem
      ? props.renderItem(item, state)
      : <Text style={{ noWrap: true }}>{item.label}</Text>;
    return (
      <RadioBase
        key={item.value}
        value={item.value}
        label={item.label}
        disabled={item.disabled || undefined}
        style={props.itemStyle}
      >
        {content}
      </RadioBase>
    );
  });
  const baseStyle = (): StyleSpec => ({
    direction: orientation === "horizontal" ? "horizontal" : "vertical",
    align: orientation === "horizontal" ? "center" : "start",
    gap: 4,
    animate: { colors: true },
  });
  return (
    <CoreRadioGroup
      style={mergeStyle(baseStyle, props.style)}
      label={props.label}
      disabled={props.disabled}
      hidden={props.hidden}
      orientation={orientation}
      focusGroup={orientation}
      value={read}
      onChange={(e: EventPayload<string>) => {
        write(e.value === undefined ? "" : String(e.value));
        tick.update((n) => n + 1);
      }}
      key={props.key}
    >
      {nodes}
    </CoreRadioGroup>
  );
}
