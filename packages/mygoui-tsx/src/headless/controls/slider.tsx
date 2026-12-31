import { Column, Row, Slider as CoreSlider, Text } from "@mygo-tsx/core";
import type { EventPayload, Reactive, SliderAppearance, StyleSpec } from "@mygo-tsx/core";
import { useValueControl } from "../hooks";
import { strOf } from "../../shared/reactive";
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
  /** Native track/thumb appearance; pointer and keyboard behavior stay native. */
  sliderAppearance?: Reactive<SliderAppearance | undefined>;
  format?: (value: number) => string;
  showValue?: boolean;
  showLabel?: boolean;
  onChange?: (value: number) => void;
}

/**
 * Single-thumb headless slider: arrow/Home/End keys, pointer drag, role=slider.
 * The layout and native paint can be customized separately.
 */
export function HeadlessSlider(props: HeadlessSliderProps = {}): unknown {
  return renderHeadlessSlider(props, { changePolicy: "delegate" });
}

/** Shared render path; UIArc keeps its uncontrolled change notification behavior. */
export function renderHeadlessSlider(props: HeadlessSliderProps, options: {
  changePolicy: "local" | "delegate";
  normalize?: (value: number, min: number, max: number, step: number) => number;
}): unknown {
  const min = props.min === undefined ? 0 : Number(props.min);
  const max = props.max === undefined ? 100 : Number(props.max);
  const step = props.step === undefined ? 0 : Math.max(0, Number(props.step));
  const orientation = props.orientation || "horizontal";
  const initial = props.defaultValue !== undefined ? Number(props.defaultValue) : min;
  const { read, sync } = useValueControl<number>({
    value: props.value,
    defaultValue: initial,
    onChange: props.onChange,
    onChangePolicy: options.changePolicy,
    normalize: (raw) => {
      const n = Number(raw);
      if (options.normalize) return options.normalize(n, min, max, step);
      return Number.isFinite(n) ? n : min;
    },
  });
  const format = props.format || ((v: number) => String(Math.round(v * 100) / 100));
  const valueText = () => {
    const v = read();
    try { return format(v); } catch (_) { return String(v); }
  };
  const labelText = () => strOf(props.label);
  const showLabel = props.showLabel !== false;
  const showValue = props.showValue !== false;
  const showRows = showLabel || showValue;
  const rootStyle = mergeStyle(
    () => ({
      w: "fill",
      gap: 8,
      direction: orientation === "vertical" ? "horizontal" : "vertical",
    }),
    props.style
  );
  const baseControlStyle = (): StyleSpec => ({
    w: "fill",
    h: orientation === "vertical" ? 180 : 36,
    direction: "horizontal",
    align: "center",
    justify: "center",
  });
  const controlStyle = mergeStyle(
    showRows ? baseControlStyle : mergeStyle(baseControlStyle, props.style),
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
      {valueText}
    </Text>
  ) : null;
  const control = (
    <CoreSlider
      style={controlStyle}
      label={props.label}
      disabled={props.disabled}
      hidden={showRows ? undefined : props.hidden}
      key={showRows ? undefined : props.key}
      value={read}
      valueText={props.format ? valueText : undefined}
      min={min}
      max={max}
      step={step > 0 ? step : undefined}
      orientation={orientation}
      sliderAppearance={props.sliderAppearance}
      onChange={(e: EventPayload<number>) => {
        const next = Number(e.value);
        sync(Number.isFinite(next) ? next : read());
      }}
    />
  );
  if (!showRows) return control;
  return (
    <Column style={rootStyle} disabled={props.disabled} hidden={props.hidden} key={props.key}>
      {control}
      <Row style={labelRowStyle}>
        {labelNode}
        {valueNode}
      </Row>
    </Column>
  );
}
