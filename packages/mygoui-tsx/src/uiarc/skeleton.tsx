import { Box, Column, effect, onCleanup, signal } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { mergeStyle } from "../shared/style";
import { cancelTimer, scheduleTimer, type TimerHandle } from "../shared/timers";
import { mixOklab } from "../theme";
import { uiarcTheme } from "./styles";

export interface UIArcSkeletonProps {
  width?: number | "fill" | "fit";
  height?: number;
  radius?: number;
  lines?: number;
  circle?: boolean;
  label?: Reactive<string>;
  style?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}

const BREATH_MS = 900;

/** Breathing placeholder block: 14px r6 Surface/BorderStrong mix, 900ms easeInOut pulse, static under ReduceMotion. */
export function UIArcSkeleton(props: UIArcSkeletonProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const lines = props.lines === undefined ? 1 : Math.max(1, Math.round(Number(props.lines)));
  const height = props.height === undefined ? 14 : props.height;
  const radius = props.radius === undefined ? (props.circle ? 9999 : 6) : props.radius;
  const low = signal(false);
  let timer: TimerHandle = null;
  const tick = () => {
    if (reduce()) {
      low.set(false);
      timer = null;
      return;
    }
    low.set(!low.get());
    timer = scheduleTimer(tick, BREATH_MS);
  };
  effect(() => {
    if (reduce()) {
      if (timer !== null) {
        cancelTimer(timer);
        timer = null;
      }
      low.set(false);
      return;
    }
    if (timer === null) {
      timer = scheduleTimer(tick, BREATH_MS);
    }
  });
  onCleanup(() => {
    cancelTimer(timer);
    timer = null;
  });

  const blockStyle = (idx: number): StyleSpec => {
    const w = props.width !== undefined && idx === 0 ? props.width : "fill";
    const tk = t();
    return {
      w,
      h: height,
      minH: height,
      radius,
      bg: mixOklab(tk.surface, tk.borderStrong, 0.38),
      opacity: reduce() ? 1 : low.get() ? 0.52 : 1,
      shrink: 0,
      animate: reduce()
        ? { duration: -1, opacity: true }
        : { duration: BREATH_MS, easing: "easeInOut", opacity: true },
    };
  };
  if (lines === 1) {
    return (
      <Box
        accessHidden={props.label === undefined ? true : undefined}
        role={props.label !== undefined ? "status" : undefined}
        label={props.label}
        style={mergeStyle(() => blockStyle(0), props.style)}
        hidden={props.hidden}
        key={props.key}
      />
    );
  }
  return (
    <Column
      role="status"
      label={props.label || (() => "Loading content")}
      style={mergeStyle(
        (): StyleSpec => ({ w: "fill", minW: 0, gap: 8, align: "start" }),
        props.style
      )}
      hidden={props.hidden}
      key={props.key}
    >
      {Array.from({ length: lines }, (_, i) => (
        <Box key={i} style={() => blockStyle(i)} accessHidden />
      ))}
    </Column>
  );
}
