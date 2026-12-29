import { Box, Column, Grid, Row, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { readReactive, strOf } from "../../shared/reactive";

export interface HeadlessProgressProps {
  value: Reactive<number>;
  min?: Reactive<number>;
  max?: Reactive<number>;
  label?: Reactive<string>;
  format?: (value: number, ratio: number) => string;
  style?: StyleSpec | (() => StyleSpec);
  headerStyle?: StyleSpec | (() => StyleSpec);
  labelStyle?: StyleSpec | (() => StyleSpec);
  valueStyle?: StyleSpec | (() => StyleSpec);
  trackStyle?: StyleSpec | (() => StyleSpec);
  fillStyle?: StyleSpec | (() => StyleSpec);
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
}

function progressFraction(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return 0;
  if (!(max > min)) return 0;
  const f = (value - min) / (max - min);
  return Math.max(0, Math.min(1, f));
}

/**
 * Task completion indicator (role=progressbar). Value may be expressed as a
 * 0..1 fraction (the default min/max are 0..1) and formatted for display.
 */
export function HeadlessProgress(props: HeadlessProgressProps): unknown {
  const value = () => Number(readReactive(props.value, 0));
  const min = () => Number(readReactive(props.min, 0));
  const max = () => Number(readReactive(props.max, 1));
  const ratio = () => progressFraction(value(), min(), max());
  const label = () => strOf(props.label);
  const display = (): string => {
    if (props.format) return props.format(value(), ratio());
    return Math.round(ratio() * 100) + "%";
  };
  const columns = () => {
    const r = ratio();
    const a = Math.round(r * 1000) / 1000;
    const b = Math.round((1 - r) * 1000) / 1000;
    return a + "fr " + b + "fr";
  };
  return (
    <Column
      role="progressbar"
      label={label}
      orientation="horizontal"
      style={props.style}
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
    >
      <Row style={props.headerStyle}>
        <Text style={props.labelStyle}>{() => label()}</Text>
        <Text style={props.valueStyle}>{() => display()}</Text>
      </Row>
      <Grid columns={columns} style={props.trackStyle}>
        <Box style={props.fillStyle} />
        <Box style={{ w: "fill", h: "fill" }} />
      </Grid>
    </Column>
  );
}
