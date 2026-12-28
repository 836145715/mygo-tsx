import type { StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessListbox,
  type HeadlessListboxProps,
} from "../headless/pickers/index";
import { mergeStyle, tokensOf } from "../headless/utils";
import { uiarcPanelFace, uiarcRowFace } from "./styles";

export interface UIArcListboxProps extends HeadlessListboxProps {}

/** UIArc listbox: persistent bordered surface with selected row highlight. */
export function UIArcListbox(props: UIArcListboxProps): unknown {
  const { app, t } = tokensOf();
  const reduce = () => app.reduceMotion.get();
  const orientation = props.orientation || "vertical";
  const style = mergeStyle(
    (): StyleSpec => ({
      ...uiarcPanelFace(t(), reduce()),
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
  const optionStyle = mergeStyle(
    (): StyleSpec => ({
      ...uiarcRowFace(t(), reduce()),
      w: "fill",
    }),
    props.optionStyle
  );
  return (
    <HeadlessListbox
      {...props}
      orientation={orientation}
      style={style}
      optionStyle={optionStyle}
    />
  );
}
