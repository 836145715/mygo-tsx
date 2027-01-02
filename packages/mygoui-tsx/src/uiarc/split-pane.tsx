import type { SplitGripSpec, StyleSpec } from "@mygo-tsx/core";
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
 * 12px invisible hit-slop handle and card-free panes. Dividend painting,
 * hover/active progress and layout come from the native Split element.
 */
export function UIArcSplitPane(props: UIArcSplitPaneProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const orientation = props.orientation || "horizontal";
  const style = mergeStyle(
    (): StyleSpec => ({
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
      minW: 0,
    }),
    props.firstStyle
  );
  const secondStyle = mergeStyle(
    (): StyleSpec => ({
      minW: 0,
    }),
    props.secondStyle
  );
  const grip = (): SplitGripSpec => {
    const tk = t();
    return {
      always: props.gripAlways === true,
      dividerColor: tk.border,
      dividerHoverColor: tk.borderStrong,
      gripColor: tk.borderStrong,
      gripActiveColor: tk.foreground,
    };
  };
  return (
    <HeadlessSplitPane
      {...props}
      orientation={orientation}
      style={style}
      firstStyle={firstStyle}
      secondStyle={secondStyle}
      grip={grip}
    />
  );
}
