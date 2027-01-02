import { Box, Column, Draw, Overlay, Row, Text, createRef, onCleanup, signal } from "@mygo-tsx/core";
import type { DrawLayer, EventPayload, NodeHandle, Reactive, StyleSpec } from "@mygo-tsx/core";
import type { HeadlessMeterProps } from "../headless/display/index";
import { readReactive, strOf } from "../shared/reactive";
import { cancelTimer, scheduleTimer, type TimerHandle } from "../shared/timers";
import { mergeStyle } from "../shared/style";
import { MotionTokens, TypeScale, type Tokens } from "../theme";
import { arcTooltipFace, arcTooltipMotion } from "./overlay-styles";
import { uiarcSpring, uiarcTheme } from "./styles";

export interface UIArcMeterProps extends HeadlessMeterProps {
  /** Optional unit rendered after the current/max reading (e.g. "GB"). */
  unit?: Reactive<string>;
  /** Overrides the reading text when set. */
  valueLabel?: Reactive<string>;
  /** Threshold display label used by the hover tooltip. */
  nearLimitLabel?: Reactive<string>;
  overLimitLabel?: Reactive<string>;
  /** Fraction thresholds where the meter turns warning/danger (defaults .80/.95). */
  warnAt?: number;
  dangerAt?: number;
}

const METER_HEIGHT = 10;
const METER_RADIUS = 5;

function meterLabelText(
  props: UIArcMeterProps,
  v: number,
  maxVal: number,
  fraction: number
): string {
  const valueLabel = strOf(props.valueLabel);
  if (valueLabel !== "") return valueLabel;
  if (props.format) return props.format(v, fraction);
  const unit = strOf(props.unit);
  const safe = Number.isFinite(v) ? v : 0;
  if (unit !== "") {
    return Math.round(safe) + " / " + Math.round(maxVal) + " " + unit;
  }
  return Math.round(Math.min(fraction * 100, 999)) + "%";
}

/** UIArc meter: labelled usage header with semantic threshold dot/readout, 10px drawn bar and hover threshold tooltip. */
export function UIArcMeter(props: UIArcMeterProps): unknown {
  const { t, reduce } = uiarcTheme();
  const meterRef = createRef<NodeHandle>();
  const width = signal(0);
  const tipOpen = signal(false);
  let tipTimer: TimerHandle = null;
  onCleanup(() => {
    cancelTimer(tipTimer);
    tipTimer = null;
  });
  const value = () => Number(readReactive(props.value, 0));
  const min = () => Number(readReactive(props.min, 0));
  const maxVal = () => {
    const m = Number(readReactive(props.max, 100));
    return m > 0 ? m : 100;
  };
  const fraction = () => {
    const v = value();
    if (!Number.isFinite(v)) return 0;
    return Math.max(0, v / maxVal());
  };
  const warnAt = () => (props.warnAt && props.warnAt > 0 ? props.warnAt : 0.8);
  const dangerAt = () => (props.dangerAt && props.dangerAt > 0 ? props.dangerAt : 0.95);
  const nearLabel = () => strOf(props.nearLimitLabel) || "Near limit";
  const overLabel = () => strOf(props.overLimitLabel) || "Over limit";
  const thresholdLabel = () => {
    const f = fraction();
    if (f >= dangerAt()) return overLabel();
    if (f >= warnAt()) return nearLabel();
    return "";
  };
  const dotColor = (tk: Tokens): string => {
    const f = fraction();
    if (f >= dangerAt()) return tk.danger;
    if (f >= warnAt()) return tk.warning;
    return tk.borderStrong;
  };
  const valueColor = (tk: Tokens): string => {
    const f = fraction();
    if (f >= dangerAt()) return tk.danger;
    if (f >= warnAt()) return tk.warning;
    return tk.textSecondary;
  };
  const outerStyle = mergeStyle(
    (): StyleSpec => ({ minW: 0, gap: 8 }),
    props.style
  );
  const headerStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      justify: "spaceBetween",
      w: "fill",
      gap: 12,
      shrink: 0,
    }),
    props.headerStyle
  );
  const labelStyle = mergeStyle(
    (): StyleSpec => ({
      fg: t().foreground,
      fontSize: TypeScale.sm,
      fontWeight: TypeScale.labelWeight,
      grow: 1,
      minW: 0,
      singleLine: true,
    }),
    props.labelStyle
  );
  const valueStyle = mergeStyle(
    (): StyleSpec => ({
      fg: valueColor(t()),
      fontSize: TypeScale.xs,
      fontWeight: TypeScale.labelWeight,
      fontFeatures: "tnum",
      singleLine: true,
      shrink: 0,
      animate: reduce() ? undefined : { duration: MotionTokens.duration.fast, easing: MotionTokens.ease.standard, colors: true },
    }),
    props.valueStyle
  );
  const meterStyle = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 60,
      h: METER_HEIGHT,
      minH: METER_HEIGHT,
      radius: 9999,
      shrink: 0,
    }),
    props.trackStyle
  );
  const prime = () => {
    try {
      const b = meterRef.current?.bounds();
      if (b && b.width > 0) width.set(b.width);
    } catch (_) {
      // bounds unavailable before layout
    }
  };
  const layers = (): DrawLayer[] => {
    const tk = t();
    const f = fraction();
    const frac = Math.max(0, Math.min(1, f));
    const fillColor = f >= dangerAt() ? tk.danger : f >= warnAt() ? tk.warning : tk.control.fill;
    const out: DrawLayer[] = [
      {
        shape: "rect",
        x: 0,
        y: 0,
        w: 1,
        h: 1,
        radius: METER_RADIUS,
        fill: tk.surfaceMuted,
      },
    ];
    if (frac > 0) {
      const w = width.get();
      const minFrac = w > 0 ? METER_HEIGHT / w : 0;
      const fw = Math.min(1, Math.max(frac, minFrac));
      out.push({
        shape: "rect",
        x: 0,
        y: 0,
        w: fw,
        h: 1,
        radius: METER_RADIUS,
        fill: fillColor,
      });
    }
    out.push({
      shape: "rect",
      x: 0,
      y: 0,
      w: 1,
      h: 1,
      radius: METER_RADIUS,
      fill: null,
      stroke: tk.border,
      strokeWidth: 1,
    });
    return out;
  };
  const range = () => {
    const lo = Math.min(min(), maxVal());
    const hi = Math.max(min(), maxVal());
    const v = value();
    const now = Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : lo;
    return { min: lo, max: hi, now };
  };
  const cancelTip = () => {
    cancelTimer(tipTimer);
    tipTimer = null;
  };
  const scheduleTip = () => {
    cancelTip();
    if (thresholdLabel() === "") return;
    tipTimer = scheduleTimer(() => {
      tipTimer = null;
      if (thresholdLabel() !== "") tipOpen.set(true);
    }, 600);
  };
  const hideTip = () => {
    cancelTip();
    tipOpen.set(false);
  };
  const label = () => strOf(props.label);
  const readout = () => meterLabelText(props, value(), maxVal(), fraction());
  const tipText = () => thresholdLabel();
  return (
    <Column
      style={outerStyle}
      hidden={props.hidden}
      key={props.key}
    >
      <Row style={headerStyle}>
        {label() !== "" ? (
          <Text style={labelStyle}>{() => label()}</Text>
        ) : (
          <Box style={{ grow: 1 }} />
        )}
        <Row style={{ direction: "horizontal", align: "center", gap: 6, shrink: 0 }}>
          <Box
            accessHidden
            style={(): StyleSpec => ({
              w: 6,
              h: 6,
              minW: 6,
              minH: 6,
              radius: 9999,
              shrink: 0,
              bg: dotColor(t()),
              animate: reduce()
                ? undefined
                : { duration: MotionTokens.duration.fast, easing: MotionTokens.ease.standard, colors: true },
            })}
          />
          <Text style={valueStyle}>{() => readout()}</Text>
        </Row>
      </Row>
      <Draw
        role="meter"
        label={props.label}
        orientation="horizontal"
        range={range}
        disabled={props.disabled}
        ref={(node: NodeHandle | null) => {
          meterRef.current = node;
          if (node) prime();
        }}
        style={meterStyle}
        layers={layers}
        motion={reduce() ? undefined : ({ spring: uiarcSpring("smooth"), colors: true } as any)}
        onPointerEnter={scheduleTip}
        onPointerLeave={hideTip}
      />
      <Box style={{ position: "absolute", top: 0, left: 0, w: 0, h: 0, minW: 0, minH: 0 }}>
        <Overlay
          open={tipOpen}
          onChange={(e: EventPayload) => tipOpen.set(Boolean(e.value))}
          triggerMode="manual"
          anchor={meterRef}
          placement="top"
          align="center"
          offset={6}
          role="tooltip"
          label={tipText}
          motion={arcTooltipMotion(reduce())}
          style={arcTooltipFace(t())}
        >
          <Text style={() => ({ fg: t().background, fontSize: TypeScale.xs, fontWeight: TypeScale.bodyWeight })}>
            {() => tipText()}
          </Text>
        </Overlay>
      </Box>
    </Column>
  );
}
