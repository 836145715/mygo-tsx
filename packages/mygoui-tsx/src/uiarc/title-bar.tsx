import type { StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessTitleBar,
  type HeadlessTitleBarProps,
} from "../headless/workspace/index";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { uiarcIconButton, uiarcMotion, uiarcTheme } from "./styles";

export interface UIArcTitleBarProps extends HeadlessTitleBarProps {}

/** UIArc title bar: window-like chrome strip with token surfaces, title/subtitle and window control buttons. */
export function UIArcTitleBar(props: UIArcTitleBarProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const style = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      gap: 8,
      w: "fill",
      minW: 0,
      h: 36,
      minH: 36,
      px: 10,
      py: 0,
      bg: t().surfaceMuted,
      borderWidth: 0,
      radius: 0,
      animate: uiarcMotion(reduce()),
    }),
    props.style
  );
  const titleStyle = mergeStyle(
    (): StyleSpec => ({
      fg: t().foreground,
      fontSize: TypeScale.sm,
      fontWeight: 600,
      noWrap: true,
    }),
    props.titleStyle
  );
  const subtitleStyle = mergeStyle(
    (): StyleSpec => ({
      fg: t().textMuted,
      fontSize: TypeScale.xs,
      noWrap: true,
    }),
    props.subtitleStyle
  );
  const controlStyle = mergeStyle(
    (): StyleSpec => ({
      ...uiarcIconButton(t(), reduce(), {
        w: 26,
        h: 26,
        minW: 26,
        minH: 26,
        radius: 6,
        fontSize: TypeScale.sm,
      }),
      fg: t().textSecondary,
    }),
    props.controlStyle
  );
  const closeControlStyle = mergeStyle(
    (): StyleSpec => ({
      ...uiarcIconButton(t(), reduce(), {
        w: 26,
        h: 26,
        minW: 26,
        minH: 26,
        radius: 6,
        fontSize: TypeScale.sm,
      }),
      fg: t().textSecondary,
      hover: { bg: t().danger, fg: t().accentForeground },
      pressed: { bg: t().danger, fg: t().accentForeground },
    }),
    props.closeControlStyle
  );
  const leadingStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      gap: 6,
      shrink: 0,
    }),
    props.leadingStyle
  );
  const trailingStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      gap: 6,
      shrink: 0,
    }),
    props.trailingStyle
  );
  const controlsStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      gap: 4,
      shrink: 0,
    }),
    props.controlsStyle
  );
  return (
    <HeadlessTitleBar
      {...props}
      style={style}
      titleStyle={titleStyle}
      subtitleStyle={subtitleStyle}
      controlStyle={controlStyle}
      closeControlStyle={closeControlStyle}
      leadingStyle={leadingStyle}
      trailingStyle={trailingStyle}
      controlsStyle={controlsStyle}
    />
  );
}
