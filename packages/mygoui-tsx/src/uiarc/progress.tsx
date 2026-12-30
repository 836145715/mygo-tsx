import { Box, Column, Grid, Row, Show, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { readReactive, strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import type { HeadlessProgressProps } from "../headless/display/index";
import { uiarcTheme } from "./styles";

export interface UIArcProgressProps extends HeadlessProgressProps {
  /** Show the ProgressWith header row (label + value) above the 7px track. */
  showValue?: boolean;
}

export interface UIArcProgressWithProps extends HeadlessProgressProps {
  showValue?: boolean;
}

interface ProgressState {
  indeterminate: boolean;
  nan: boolean;
  ratio: number;
  raw: number;
}

function progressState(value: number, min: number, max: number): ProgressState {
  if (!Number.isFinite(value)) return { indeterminate: false, nan: true, ratio: 0, raw: value };
  if (value < 0) return { indeterminate: true, nan: false, ratio: 0, raw: value };
  if (!(max > min)) return { indeterminate: false, nan: false, ratio: 0, raw: value };
  const ratio = Math.max(0, Math.min(1, (value - min) / (max - min)));
  return { indeterminate: false, nan: false, ratio, raw: value };
}

function ProgressTrack(props: UIArcProgressProps, state: () => ProgressState): unknown {
  const { t } = uiarcTheme();
  const label = () => strOf(props.label);
  const trackStyle = mergeStyle(
    (): StyleSpec => ({
      position: "relative",
      w: "fill",
      minW: 40,
      h: 7,
      minH: 7,
      radius: 9999,
      borderWidth: 1,
      borderColor: t().border,
      bg: t().surfaceMuted,
      overflow: "clip",
      shrink: 0,
    }),
    props.trackStyle
  );
  const fillStyle = mergeStyle(
    (): StyleSpec => {
      const s = state();
      return {
        w: "fill",
        h: "fill",
        radius: 9999,
        bg: s.indeterminate ? t().control.fill : s.ratio >= 1 ? t().success : t().control.fill,
        animate: { colors: true },
      };
    },
    props.fillStyle
  );
  const columns = (): string => {
    const s = state();
    if (s.indeterminate) {
      // Reduce-motion resting phase (.35): x=.142W, width=.32W.
      return "0.142fr 0.32fr 0.538fr";
    }
    const a = Math.round(s.ratio * 1000) / 1000;
    const b = Math.round((1 - s.ratio) * 1000) / 1000;
    return a + "fr " + b + "fr";
  };
  return (
    <Column
      role="progressbar"
      label={label}
      orientation="horizontal"
      style={trackStyle}
      disabled={props.disabled}
      hidden={props.hidden}
      key={props.key}
    >
      <Grid columns={columns} style={{ w: "fill", h: "fill" }}>
        <Show when={() => state().indeterminate}>
          <Box style={{ w: "fill", h: "fill" }} />
        </Show>
        <Box style={fillStyle} />
        <Box style={{ w: "fill", h: "fill" }} />
      </Grid>
    </Column>
  );
}

interface HeaderOptions {
  label?: Reactive<string>;
  valueText: () => string;
  complete: () => boolean;
  labelStyle?: StyleSpec | (() => StyleSpec);
  valueStyle?: StyleSpec | (() => StyleSpec);
  headerStyle?: StyleSpec | (() => StyleSpec);
}

function ProgressHeader(opts: HeaderOptions): unknown {
  const { t } = uiarcTheme();
  const headerStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      justify: "spaceBetween",
      gap: 12,
      w: "fill",
      minW: 0,
    }),
    opts.headerStyle
  );
  const labelStyle = mergeStyle(
    (): StyleSpec => ({
      fg: t().textSecondary,
      fontSize: TypeScale.sm,
      fontWeight: TypeScale.labelWeight,
      grow: 1,
      minW: 0,
      noWrap: true,
    }),
    opts.labelStyle
  );
  const valueStyle = mergeStyle(
    (): StyleSpec => ({
      fg: opts.complete() ? t().success : t().textMuted,
      fontSize: TypeScale.xs,
      fontFeatures: "tnum",
      shrink: 0,
      noWrap: true,
    }),
    opts.valueStyle
  );
  const label = () => strOf(opts.label);
  return (
    <Row style={headerStyle}>
      <Show when={() => label() !== ""} fallback={<Box style={{ grow: 1 }} />}>
        <Text style={labelStyle}>{() => label()}</Text>
      </Show>
      <Show when={() => Boolean(opts.valueText) && opts.valueText() !== ""}>
        <Text style={valueStyle}>{() => opts.valueText()}</Text>
      </Show>
    </Row>
  );
}

function stateGetter(props: UIArcProgressProps): () => ProgressState {
  return () => {
    const value = Number(readReactive(props.value, 0));
    const min = Number(readReactive(props.min, 0));
    const max = Number(readReactive(props.max, 1));
    return progressState(value, min, max);
  };
}

function formatPercent(state: ProgressState): string {
  if (state.indeterminate || state.nan || !Number.isFinite(state.raw)) return "…";
  return Math.round(Math.max(0, Math.min(1, state.ratio)) * 100) + "%";
}

/**
 * UIArc linear progress: 7px SurfaceMuted track with 1px Border and
 * Control.Fill (Success at 100%). Negative values render the indeterminate
 * segment resting at the reduced-motion phase.
 */
export function UIArcProgress(props: UIArcProgressProps): unknown {
  const state = stateGetter(props);
  const headerEnabled =
    props.showValue === true ||
    (props.showValue === undefined &&
      (props.format !== undefined ||
        props.headerStyle !== undefined ||
        props.labelStyle !== undefined ||
        props.valueStyle !== undefined));
  if (!headerEnabled) {
    return ProgressTrack(props, state);
  }
  const valueText = (): string => {
    const s = state();
    if (s.indeterminate || s.nan) return "…";
    if (props.format) {
      return props.format(Number(readReactive(props.value, 0)), s.ratio);
    }
    return Math.round(s.ratio * 100) + "%";
  };
  const outerStyle = mergeStyle(
    (): StyleSpec => ({ w: "fill", minW: 0, gap: 8 }),
    props.style
  );
  return (
    <Column style={outerStyle} hidden={props.hidden} key={props.key}>
      <ProgressHeader
        label={props.label}
        valueText={valueText}
        complete={() => state().ratio >= 1}
        labelStyle={props.labelStyle}
        valueStyle={props.valueStyle}
        headerStyle={props.headerStyle}
      />
      {ProgressTrack({ ...props, hidden: undefined, key: undefined, style: undefined }, state)}
    </Column>
  );
}

/**
 * Reference ProgressWith layout: optional label/percentage header (tabular
 * nums, Success tint at 100%) above the 7px linear Progress track.
 */
export function UIArcProgressWith(props: UIArcProgressWithProps): unknown {
  const state = stateGetter(props);
  const label = () => strOf(props.label);
  const showHeader = () => label() !== "" || Boolean(props.showValue);
  const outerStyle = mergeStyle(
    (): StyleSpec => ({ w: "fill", minW: 0, gap: 8 }),
    props.style
  );
  const valueText = (): string => {
    const s = state();
    if (s.indeterminate || s.nan) return "…";
    if (props.format) {
      return props.format(Number(readReactive(props.value, 0)), s.ratio);
    }
    return formatPercent(s);
  };
  return (
    <Column style={outerStyle} hidden={props.hidden} key={props.key}>
      <Show when={showHeader}>
        <ProgressHeader
          label={props.label}
          valueText={() => (props.showValue ? valueText() : "")}
          complete={() => state().ratio >= 1}
          labelStyle={props.labelStyle}
          valueStyle={props.valueStyle}
          headerStyle={props.headerStyle}
        />
      </Show>
      {ProgressTrack({ ...props, hidden: undefined, key: undefined, style: undefined }, state)}
    </Column>
  );
}
