import { Column, Row, Slider as CoreSlider, Text, signal } from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import { strOf, readReactive, isSignalLike } from "../../shared/reactive";
import { mergeStyle } from "../../shared/style";

export interface HeadlessSliderProps {
  style?: StyleSpec | (() => StyleSpec);
  controlStyle?: StyleSpec | (() => StyleSpec);
  labelStyle?: StyleSpec | (() => StyleSpec);
  valueStyle?: StyleSpec | (() => StyleSpec);
  label?: Reactive<string>;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  value?: Reactive<number>;
  defaultValue?: number;
  min?: number;
  max?: number;
  step?: number;
  orientation?: "horizontal" | "vertical";
  format?: (value: number) => string;
  showValue?: boolean;
  showLabel?: boolean;
  onChange?: (value: number) => void;
}

/**
 * Single-thumb headless slider: arrow/Home/End keys, pointer drag, role=slider.
 * Unstyled layout by default; UIArc Slider supplies the control/label styles.
 */
export function HeadlessSlider(props: HeadlessSliderProps = {}): unknown {
  const min = props.min === undefined ? 0 : Number(props.min);
  const max = props.max === undefined ? 100 : Number(props.max);
  const step = props.step === undefined ? 0 : Math.max(0, Number(props.step));
  const orientation = props.orientation || "horizontal";
  const initial = props.defaultValue !== undefined ? Number(props.defaultValue) : min;
  const internal = signal(initial);
  const controlled = props.value !== undefined;
  const source = props.value;
  const tick = signal(0);
  const read = (): number => {
    tick.get();
    const v = controlled ? readReactive<number>(source as any, initial) : internal.get();
    const n = Number(v);
    return Number.isFinite(n) ? n : min;
  };
  const write = (next: number): void => {
    if (props.onChange) {
      props.onChange(next);
      return;
    }
    if (controlled) {
      if (isSignalLike<number>(source)) source.set(next);
    } else {
      internal.set(next);
    }
  };
  const format = props.format || ((v: number) => String(Math.round(v * 100) / 100));
  const labelText = () => strOf(props.label);
  const showLabel = props.showLabel !== false;
  const showValue = props.showValue !== false;
  const rootStyle = mergeStyle(
    () => ({
      w: "fill",
      gap: 8,
      direction: orientation === "vertical" ? "horizontal" : "vertical",
    }),
    props.style
  );
  const controlStyle = mergeStyle(
    () => ({
      w: "fill",
      h: orientation === "vertical" ? 180 : 36,
      direction: "horizontal",
      align: "center",
      justify: "center",
    }),
    props.controlStyle
  );
  const labelRowStyle: StyleSpec = {
    direction: "horizontal",
    justify: "spaceBetween",
    align: "center",
    gap: 8,
    w: "fill",
  };
  const labelNode = showLabel ? (
    <Text style={mergeStyle(() => ({ noWrap: true }), props.labelStyle)}>
      {labelText}
    </Text>
  ) : null;
  const valueNode = showValue ? (
    <Text style={mergeStyle(() => ({ noWrap: true }), props.valueStyle)}>
      {() => {
        const v = read();
        try {
          return format(v);
        } catch (_) {
          return String(v);
        }
      }}
    </Text>
  ) : null;
  return (
    <Column style={rootStyle} disabled={props.disabled} hidden={props.hidden} key={props.key}>
      <CoreSlider
        style={controlStyle}
        label={props.label}
        disabled={props.disabled}
        value={read}
        min={min}
        max={max}
        step={step}
        orientation={orientation}
        onChange={(e: EventPayload<number>) => {
          const next = Number(e.value);
          write(Number.isFinite(next) ? next : read());
          tick.update((n) => n + 1);
        }}
      />
      <Row style={labelRowStyle}>
        {labelNode}
        {valueNode}
      </Row>
    </Column>
  );
}
