import { Box, Column, Draw, For, Row, Show, Text, createRef, effect, onCleanup, signal } from "@mygo-tsx/core";
import type { DrawLayer, Reactive, StyleSpec } from "@mygo-tsx/core";
import { readReactive, strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { cancelTimer, scheduleTimer, type TimerHandle } from "../shared/timers";
import { TypeScale } from "../theme";
import type { HeadlessProgressProps } from "../headless/display/index";
import { uiarcSpring, uiarcTheme } from "./styles";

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

const TRACK_H = 7;
const TRACK_RADIUS = 3.5;
const SWEEP_PERIOD = 1400;
const SWEEP_WIDTH = 0.32;

function ProgressTrack(props: UIArcProgressProps, state: () => ProgressState): unknown {
  const { t, reduce } = uiarcTheme();
  const label = () => strOf(props.label);
  const width = signal(240);
  const handleRef = createRef();
  const cycle = signal(0);
  let cycleId = 0;
  const phase = signal(reduce() ? 0.35 : 0);
  let loopTimer: TimerHandle = null;
  let stepTimer: TimerHandle = null;
  const stopTimers = () => {
    if (loopTimer !== null) {
      cancelTimer(loopTimer);
      loopTimer = null;
    }
    if (stepTimer !== null) {
      cancelTimer(stepTimer);
      stepTimer = null;
    }
  };
  const prime = () => {
    try {
      const b = handleRef.current?.bounds();
      if (b && b.width > 0) width.set(b.width);
    } catch (_) {
      // bounds unavailable in headless tests
    }
  };
  const ref = (node: any) => {
    handleRef.current = node;
    if (node) prime();
  };
  const runSweep = () => {
    if (reduce() || !state().indeterminate) {
      stopTimers();
      return;
    }
    cycleId += 1;
    cycle.set(cycleId);
    phase.set(0);
    stepTimer = scheduleTimer(() => {
      stepTimer = null;
      phase.set(1);
    }, 16);
    loopTimer = scheduleTimer(() => {
      loopTimer = null;
      runSweep();
    }, SWEEP_PERIOD);
  };
  effect(() => {
    const ind = state().indeterminate && !reduce();
    if (ind) {
      if (loopTimer === null) runSweep();
    } else {
      stopTimers();
    }
  });
  onCleanup(() => stopTimers());

  const trackStyle = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 40,
      h: TRACK_H,
      minH: TRACK_H,
      radius: 9999,
      shrink: 0,
    }),
    props.trackStyle
  );
  const drawStyle: StyleSpec = {
    w: "fill",
    h: "fill",
    minW: 0,
    radius: 9999,
  };

  const layers = (): DrawLayer[] => {
    const tk = t();
    const s = state();
    const w = width.get();
    const out: DrawLayer[] = [
      {
        shape: "rect",
        x: 0,
        y: 0,
        w: 1,
        h: 1,
        radius: TRACK_RADIUS,
        fill: tk.surfaceMuted,
      },
    ];
    if (s.indeterminate) {
      const p = reduce() ? 0.35 : phase.get();
      const x = -SWEEP_WIDTH + (1 + SWEEP_WIDTH) * p;
      out.push({
        shape: "rect",
        x,
        y: 0,
        w: SWEEP_WIDTH,
        h: 1,
        radius: TRACK_RADIUS,
        fill: tk.control.fill,
      });
    } else if (s.ratio > 0) {
      const minFrac = w > 0 ? TRACK_H / w : 0;
      const frac = Math.min(1, Math.max(s.ratio, minFrac));
      out.push({
        shape: "rect",
        x: 0,
        y: 0,
        w: frac,
        h: 1,
        radius: TRACK_RADIUS,
        fill: s.ratio >= 1 ? tk.success : tk.control.fill,
      });
    }
    out.push({
      shape: "rect",
      x: 0,
      y: 0,
      w: 1,
      h: 1,
      radius: TRACK_RADIUS,
      fill: null,
      stroke: tk.border,
      strokeWidth: 1,
    });
    return out;
  };

  return (
    <Column
      role="progressbar"
      label={label}
      orientation="horizontal"
      style={trackStyle}
      disabled={props.disabled}
      hidden={props.hidden}
    >
      <For each={() => [{ id: cycle.get() }]} key={(item: { id: number }) => item.id}>
        {(item: { id: number }) => (
          <Draw
            key={item.id}
            ref={ref}
            style={drawStyle}
            clip={{ radius: TRACK_RADIUS }}
            layers={layers}
            motion={(() =>
              reduce()
                ? undefined
                : state().indeterminate
                  ? { duration: SWEEP_PERIOD, easing: "linear", colors: true }
                  : { spring: uiarcSpring("smooth"), colors: true }) as any}
          />
        )}
      </For>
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
 * sweep via Draw + native motion (static .35 phase under ReduceMotion).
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
