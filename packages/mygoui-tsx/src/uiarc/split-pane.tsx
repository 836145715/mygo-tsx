import type { StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessSplitPane,
  type HeadlessSplitPaneProps,
} from "../headless/workspace/index";
import { mergeStyle } from "../shared/style";
import { uiarcMotion, uiarcTheme } from "./styles";

export interface UIArcSplitPaneProps extends HeadlessSplitPaneProps {}

/** UIArc split pane: token-styled panes with a draggable divider handle and keyboard resize support. */
export function UIArcSplitPane(props: UIArcSplitPaneProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const orientation = props.orientation || "horizontal";
  const style = mergeStyle(
    (): StyleSpec => ({
      direction: orientation === "horizontal" ? "horizontal" : "vertical",
      w: "fill",
      minW: 0,
      minH: 0,
      align: "stretch",
      gap: 0,
      animate: uiarcMotion(reduce()),
    }),
    props.style
  );
  const firstStyle = mergeStyle(
    (): StyleSpec => ({
      p: 8,
      radius: 10,
      borderWidth: 1,
      borderColor: t().border,
      bg: t().surface,
      gap: 6,
      align: "start",
      overflow: "clip",
    }),
    props.firstStyle
  );
  const secondStyle = mergeStyle(
    (): StyleSpec => ({
      p: 8,
      radius: 10,
      borderWidth: 1,
      borderColor: t().border,
      bg: t().surface,
      gap: 6,
      align: "start",
      overflow: "clip",
    }),
    props.secondStyle
  );
  const handleStyle = mergeStyle(
    (): StyleSpec => ({
      w: orientation === "horizontal" ? 10 : "fill",
      minW: orientation === "horizontal" ? 10 : 0,
      h: orientation === "horizontal" ? "fill" : 10,
      minH: orientation === "horizontal" ? 0 : 10,
      shrink: 0,
      radius: 5,
      bg: t().surfaceMuted,
      cursor: orientation === "horizontal" ? "ew-resize" : "ns-resize",
      align: "center",
      justify: "center",
      hover: { bg: t().surfaceHover },
      focused: { bg: t().accentSubtle },
      animate: uiarcMotion(reduce()),
    }),
    props.handleStyle
  );
  return (
    <HeadlessSplitPane
      {...props}
      orientation={orientation}
      style={style}
      firstStyle={firstStyle}
      secondStyle={secondStyle}
      handleStyle={handleStyle}
    />
  );
}
