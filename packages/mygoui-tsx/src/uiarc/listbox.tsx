import type { StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessListbox,
  type HeadlessListboxProps,
} from "../headless/pickers/index";
import { mergeStyle } from "../headless/utils";
import { uiarcPanelFace, uiarcRowFace, uiarcTheme } from "./styles";

export interface UIArcListboxProps extends HeadlessListboxProps {}

/** UIArc listbox: persistent bordered surface with selected row highlight. */
export function UIArcListbox(props: UIArcListboxProps): unknown {
  const { t, reduce } = uiarcTheme();
  const orientation = props.orientation || "vertical";
  const style = mergeStyle(
    (): StyleSpec =>
      uiarcPanelFace(t(), reduce(), {
        p: 4,
        gap: 2,
        w: "fill",
        maxW: 280,
        alignSelf: "start",
        radius: 12,
        shadow: t().shadows.resting,
      }),
    props.style
  );
  const optionStyle = mergeStyle(() => uiarcRowFace(t(), reduce()), props.optionStyle);
  return (
    <HeadlessListbox
      {...props}
      orientation={orientation}
      style={style}
      optionStyle={optionStyle}
    />
  );
}
