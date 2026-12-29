import type { StyleSpec } from "@mygo-tsx/core";
import { HeadlessProgress, type HeadlessProgressProps } from "../headless/display/index";
import { mergeStyle } from "../headless/utils";
import { uiarcTheme } from "./styles";
import { TypeScale } from "../theme";

export interface UIArcProgressProps extends HeadlessProgressProps {}

/** UIArc progress: labelled completion bar with percentage readout. */
export function UIArcProgress(props: UIArcProgressProps): unknown {
  const { t } = uiarcTheme();
  const style = mergeStyle(
    (): StyleSpec => ({ w: "fill", minW: 0, maxW: 320, gap: 6 }),
    props.style
  );
  const headerStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      justify: "spaceBetween",
      w: "fill",
      gap: 8,
    }),
    props.headerStyle
  );
  const labelStyle = mergeStyle(
    () => ({
      fg: t().textSecondary,
      fontSize: 13,
      fontWeight: 500,
      noWrap: true,
    }),
    props.labelStyle
  );
  const valueStyle = mergeStyle(
    () => ({
      fg: t().textMuted,
      fontSize: TypeScale.xs,
      fontWeight: 500,
      fontFeatures: "tnum",
      noWrap: true,
    }),
    props.valueStyle
  );
  const trackStyle = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      h: 8,
      minH: 8,
      radius: 4,
      bg: t().surfaceMuted,
      overflow: "clip",
    }),
    props.trackStyle
  );
  const fillStyle = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      h: "fill",
      radius: 4,
      bg: t().accent,
      animate: { colors: true },
    }),
    props.fillStyle
  );
  return (
    <HeadlessProgress
      {...props}
      style={style}
      headerStyle={headerStyle}
      labelStyle={labelStyle}
      valueStyle={valueStyle}
      trackStyle={trackStyle}
      fillStyle={fillStyle}
    />
  );
}
