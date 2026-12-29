import type { StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessScrollArea,
  type HeadlessScrollAreaProps,
} from "../headless/display/index";
import { mergeStyle } from "../headless/utils";
import { uiarcTheme } from "./styles";

export interface UIArcScrollAreaProps extends HeadlessScrollAreaProps {}

/** UIArc scroll area: bordered surface with visible, draggable native bars. */
export function UIArcScrollArea(props: UIArcScrollAreaProps = {}): unknown {
  const { t } = uiarcTheme();
  const style = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      maxW: 340,
      h: 180,
      minH: 120,
      p: 10,
      gap: 6,
      radius: 14,
      borderWidth: 1,
      borderColor: t().border,
      bg: t().surface,
      direction: "vertical",
    }),
    props.style
  );
  const scrollbar =
    props.scrollbar ||
    (() => ({ thumbWidth: 6, trackWidth: 10, minLength: 28 }));
  return (
    <HeadlessScrollArea
      {...props}
      style={style}
      scrollbar={scrollbar}
      keepScrollbars={props.keepScrollbars === undefined ? true : props.keepScrollbars}
    />
  );
}
