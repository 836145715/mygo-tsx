import { Box } from "@mygo-tsx/core";
import type { StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessSplitPane,
  type HeadlessSplitPaneProps,
} from "../headless/workspace/index";
import { mergeStyle } from "../shared/style";
import { uiarcMotion, uiarcTheme } from "./styles";

export interface UIArcSplitPaneProps extends HeadlessSplitPaneProps {
  /** Keep the centered grip pill visible at rest (reference GripAlways). */
  gripAlways?: boolean;
}

/**
 * UIArc split pane: reference hairline divider with 4×32 centered pill grip,
 * 12px invisible hit-slop handle and card-free panes.
 */
export function UIArcSplitPane(props: UIArcSplitPaneProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const orientation = props.orientation || "horizontal";
  const horizontal = orientation === "horizontal";
  const style = mergeStyle(
    (): StyleSpec => ({
      direction: horizontal ? "horizontal" : "vertical",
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
      align: "start",
      minW: 0,
    }),
    props.firstStyle
  );
  const secondStyle = mergeStyle(
    (): StyleSpec => ({
      align: "start",
      minW: 0,
    }),
    props.secondStyle
  );
  const handleStyle = mergeStyle(
    (): StyleSpec => ({
      position: "relative",
      w: horizontal ? 12 : "fill",
      minW: horizontal ? 12 : 0,
      h: horizontal ? "fill" : 12,
      minH: horizontal ? 0 : 12,
      shrink: 0,
      radius: 0,
      borderWidth: 0,
      bg: "#00000000",
      cursor: horizontal ? "ew-resize" : "ns-resize",
      align: "center",
      justify: "center",
      hover: { bg: "#00000000" },
      focused: { bg: "#00000000" },
      animate: uiarcMotion(reduce()),
    }),
    props.handleStyle
  );
  const divider = (hovered: () => boolean, dragging: () => boolean) => (
    <Box
      accessHidden
      style={(): StyleSpec => {
        const tk = t();
        const active = hovered() || dragging();
        return {
          position: "absolute",
          left: horizontal ? 5.5 : 0,
          top: horizontal ? 0 : 5.5,
          w: horizontal ? 1 : "fill",
          h: horizontal ? "fill" : 1,
          bg: active ? tk.borderStrong : tk.border,
          animate: uiarcMotion(reduce()),
        };
      }}
    />
  );
  const grip = (hovered: () => boolean, dragging: () => boolean) => (
    <Box
      accessHidden
      style={(): StyleSpec => {
        const tk = t();
        const active = hovered() || dragging();
        const rest = props.gripAlways === true;
        return {
          w: horizontal ? 4 : 32,
          minW: horizontal ? 4 : 32,
          h: horizontal ? 32 : 4,
          minH: horizontal ? 32 : 4,
          radius: 9999,
          bg: dragging() ? tk.foreground : active ? tk.borderStrong : tk.borderStrong,
          opacity: rest ? (active ? 1 : 0.72) : active ? 1 : 0,
          shrink: 0,
          animate: uiarcMotion(reduce()),
        };
      }}
    />
  );
  return (
    <HeadlessSplitPane
      {...props}
      orientation={orientation}
      style={style}
      firstStyle={firstStyle}
      secondStyle={secondStyle}
      handleStyle={handleStyle}
      renderDivider={(state) => divider(state.hovered, state.dragging)}
      renderGrip={(state) => grip(state.hovered, state.dragging)}
    />
  );
}
