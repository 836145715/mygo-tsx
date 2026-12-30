import { Box, Column } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { mergeStyle } from "../shared/style";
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

/** Breathing placeholder block: 14px r6 Surface/BorderStrong mix, hidden from a11y. */
export function UIArcSkeleton(props: UIArcSkeletonProps = {}): unknown {
  const { t } = uiarcTheme();
  const lines = props.lines === undefined ? 1 : Math.max(1, Math.round(Number(props.lines)));
  const height = props.height === undefined ? 14 : props.height;
  const radius = props.radius === undefined ? (props.circle ? 9999 : 6) : props.radius;
  const blockStyle = (idx: number): StyleSpec => {
    const w = props.width !== undefined && idx === 0 ? props.width : "fill";
    return {
      w,
      h: height,
      minH: height,
      radius,
      bg: mixOklab(t().surface, t().borderStrong, 0.38),
      shrink: 0,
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
