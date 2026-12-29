import { RadioBase, RadioGroup as CoreRadioGroup, Text } from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import { useValueControl } from "../hooks";
import { mergeStyle } from "../../shared/style";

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
  const { read, sync } = useValueControl<string>({
    value: props.value,
    defaultValue: props.defaultValue !== undefined ? props.defaultValue : "",
    onChange: props.onChange,
    onChangePolicy: "delegate",
    normalize: (raw) => (raw === undefined || raw === null ? "" : String(raw)),
  });
  const items = props.items || [];
  const orientation = props.orientation || "vertical";
  const nodes = items.map((item) => {
    const selected = () => read() === item.value;
    const state: HeadlessRadioRenderState = {
      selected,
      value: read,
      select: () => sync(item.value),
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
        sync(e.value === undefined ? "" : String(e.value));
      }}
      key={props.key}
    >
      {nodes}
    </CoreRadioGroup>
  );
}
