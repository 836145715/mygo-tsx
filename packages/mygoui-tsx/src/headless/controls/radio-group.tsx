import { RadioBase, RadioGroup as CoreRadioGroup, Text } from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import { ariaProps, type AriaProps } from "../../shared/aria";
import { useValueControl } from "../hooks";
import { mergeStyle } from "../../shared/style";

export interface HeadlessRadioOption {
  value: string;
  label: string;
  description?: string;
  meta?: string;
  disabled?: boolean;
}

export interface HeadlessRadioRenderState {
  selected: () => boolean;
  value: () => string;
  select: () => void;
}

export type HeadlessRadioItemStyle =
  | StyleSpec
  | (() => StyleSpec)
  | ((
      state: HeadlessRadioRenderState,
      item: HeadlessRadioOption
    ) => StyleSpec | (() => StyleSpec));

export interface HeadlessRadioGroupProps extends AriaProps {
  style?: StyleSpec | (() => StyleSpec);
  itemStyle?: HeadlessRadioItemStyle;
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
  /** Optional leading child inside the group (e.g. a sliding indicator). */
  leading?: unknown;
  /** Ref callback for each radio item, used to measure indicator bounds. */
  itemRef?: (item: HeadlessRadioOption, index: number) => any;
  /** Ref callback for the group container. */
  rootRef?: (node: any) => void;
  children?: unknown;
}

/**
 * Radio group with one Tab stop and arrow-key selection (MyGo RadioBase /
 * RadioGroup).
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
  const nodes = items.map((item, index) => {
    const selected = () => read() === item.value;
    const state: HeadlessRadioRenderState = {
      selected,
      value: read,
      select: () => sync(item.value),
    };
    const content = props.renderItem
      ? props.renderItem(item, state)
      : <Text style={{ noWrap: true }}>{item.label}</Text>;
    const rawStyle =
      typeof props.itemStyle === "function" && (props.itemStyle as any).length >= 2
        ? (props.itemStyle as any)(state, item)
        : props.itemStyle;
    return (
      <RadioBase
        key={item.value}
        ref={props.itemRef ? props.itemRef(item, index) : undefined}
        value={item.value}
        label={item.label}
        disabled={item.disabled || undefined}
        group
        style={rawStyle}
      >
        {content}
      </RadioBase>
    );
  });
  // Reference headless.RadioGroup only replaces the base gap; vertical groups
  // keep the default stretch alignment so rows share the widest label width.
  const baseStyle = (): StyleSpec =>
    orientation === "horizontal"
      ? { direction: "horizontal", align: "center", gap: 4 }
      : { gap: 0 };
  const aria = ariaProps(props as Record<string, unknown>);
  // Like the reference RadioGroup the visual orientation does not set
  // aria-orientation; horizontal/vertical only drives layout and roving.
  delete aria.orientation;
  return (
    <CoreRadioGroup
      {...aria}
      ref={props.rootRef}
      style={mergeStyle(baseStyle, props.style)}
      label={props.label}
      disabled={props.disabled}
      hidden={props.hidden}
      value={read}
      onChange={(e: EventPayload<string>) => {
        sync(e.value === undefined ? "" : String(e.value));
      }}
    >
      {props.leading !== undefined ? props.leading : null}
      {nodes}
    </CoreRadioGroup>
  );
}
