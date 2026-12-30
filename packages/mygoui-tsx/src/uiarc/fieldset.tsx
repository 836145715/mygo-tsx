import type { StyleSpec } from "@mygo-tsx/core";
import { HeadlessFieldset, type HeadlessFieldsetProps } from "../headless/inputs/index";
import { mergeStyle } from "../shared/style";
import { fieldsetFaceStyle } from "./inputs-helpers";
import { uiarcTheme } from "./styles";

export interface UIArcFieldsetProps extends HeadlessFieldsetProps {}

/** UIArc fieldset: plain gap12 group with 14/Medium legend (no card chrome). */
export function UIArcFieldset(props: UIArcFieldsetProps): unknown {
  const { t } = uiarcTheme();
  const style = mergeStyle(
    () => fieldsetFaceStyle(),
    props.style
  );
  const legendStyle = mergeStyle(
    (): StyleSpec => ({
      fg: t().foreground,
      fontSize: 14,
      fontWeight: 500,
      noWrap: false,
    }),
    props.legendStyle
  );
  return <HeadlessFieldset {...props} style={style} legendStyle={legendStyle} />;
}
