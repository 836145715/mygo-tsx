import type { StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessBreadcrumb,
  type HeadlessBreadcrumbProps,
} from "../headless/workspace/index";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { uiarcMotion, uiarcTheme } from "./styles";

export interface UIArcBreadcrumbProps extends HeadlessBreadcrumbProps {}

/** UIArc breadcrumb: token-styled trail with hoverable ancestors and muted separators. */
export function UIArcBreadcrumb(props: UIArcBreadcrumbProps): unknown {
  const { t, reduce } = uiarcTheme();
  const style = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      gap: 2,
      w: "fill",
      minW: 0,
      wrap: true,
      animate: uiarcMotion(reduce()),
    }),
    props.style
  );
  const itemStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      w: "fit",
      minW: 0,
      px: 6,
      py: 3,
      radius: 6,
      borderWidth: 0,
      bg: "#00000000",
      fg: t().textSecondary,
      fontSize: TypeScale.xs,
      fontWeight: TypeScale.labelWeight,
      cursor: "pointer",
      hover: { bg: t().surfaceHover, fg: t().foreground },
      pressed: { bg: t().surfacePressed },
      disabled: { opacity: 0.45, cursor: "default" },
      animate: uiarcMotion(reduce()),
    }),
    props.itemStyle
  );
  const currentStyle = mergeStyle(
    (): StyleSpec => ({
      px: 6,
      py: 3,
      radius: 6,
      fg: t().foreground,
      fontSize: TypeScale.xs,
      fontWeight: 600,
      noWrap: true,
    }),
    props.currentStyle
  );
  const separatorStyle = mergeStyle(
    (): StyleSpec => ({
      fg: t().textMuted,
      fontSize: TypeScale.sm,
      noWrap: true,
      shrink: 0,
    }),
    props.separatorStyle
  );
  const labelStyle = mergeStyle(
    (): StyleSpec => ({
      fg: t().textSecondary,
      fontSize: TypeScale.xs,
      fontWeight: TypeScale.labelWeight,
      noWrap: true,
    }),
    props.labelStyle
  );
  return (
    <HeadlessBreadcrumb
      {...props}
      style={style}
      itemStyle={itemStyle}
      currentStyle={currentStyle}
      separatorStyle={separatorStyle}
      labelStyle={labelStyle}
    />
  );
}
