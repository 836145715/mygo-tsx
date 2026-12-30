import { Box, Column } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { uiarcMotion, uiarcTheme } from "./styles";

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

/** Token-colored skeleton placeholder block with optional multi-line rows. */
export function UIArcSkeleton(props: UIArcSkeletonProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const lines = props.lines === undefined ? 1 : Math.max(1, Math.round(Number(props.lines)));
  const height = props.height === undefined ? 14 : props.height;
  const radius = props.radius === undefined ? (props.circle ? 9999 : 8) : props.radius;
  const label = () => strOf(props.label) || "Loading content";
  const block = (idx: number) => {
    const w = props.width !== undefined && idx === 0 ? props.width : "fill";
    return (
      <Box
        key={idx}
        style={(): StyleSpec => ({
          w,
          h: height,
          minH: height,
          radius,
          bg: t().surfaceMuted,
          overflow: "clip",
          animate: uiarcMotion(reduce()),
        })}
      >
        <Box
          style={(): StyleSpec => ({
            w: "fill",
            h: "fill",
            radius,
            bg: t().borderSubtle,
            animate: uiarcMotion(reduce()),
          })}
        />
      </Box>
    );
  };
  const style = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      gap: 8,
      align: "start",
    }),
    props.style
  );
  return (
    <Column
      role="status"
      label={label}
      style={style}
      hidden={props.hidden}
      key={props.key}
    >
      {Array.from({ length: lines }, (_, i) => block(i))}
    </Column>
  );
}
