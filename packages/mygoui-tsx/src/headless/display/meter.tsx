import { Box, Column, Grid, Row, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { readReactive, strOf } from "../../shared/reactive";

export interface HeadlessMeterProps {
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

export function meterFraction(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return 0;
  if (!(max > min)) return 0;
  const f = (value - min) / (max - min);
  return Math.max(0, Math.min(1, f));
}

/**
 * Measured quantity within a known range (role=meter). The track is split by
 * a reactive two-column Grid, so style tokens/fill paint with plain boxes and
 * no fixed colors live in the headless layer.
 */
export function HeadlessMeter(props: HeadlessMeterProps): unknown {
  const value = () => Number(readReactive(props.value, 0));
  const min = () => Number(readReactive(props.min, 0));
  const max = () => Number(readReactive(props.max, 100));
  const ratio = () => meterFraction(value(), min(), max());
  const label = () => strOf(props.label);
  const display = (): string => {
    if (props.format) return props.format(value(), ratio());
    return String(Math.round(value()));
  };
  const columns = () => {
    const r = ratio();
    const a = Math.round(r * 1000) / 1000;
    const b = Math.round((1 - r) * 1000) / 1000;
    return a + "fr " + b + "fr";
  };
  return (
    <Column
      role="meter"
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
