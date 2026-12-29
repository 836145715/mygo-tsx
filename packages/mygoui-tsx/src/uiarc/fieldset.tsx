import type { StyleSpec } from "@mygo-tsx/core";
import { HeadlessFieldset, type HeadlessFieldsetProps } from "../headless/inputs/index";
import { mergeStyle } from "../headless/utils";
import { uiarcTheme } from "./styles";
import { TypeScale } from "../theme";

export interface UIArcFieldsetProps extends HeadlessFieldsetProps {}

/** UIArc fieldset: medium legend above grouped fields. */
export function UIArcFieldset(props: UIArcFieldsetProps): unknown {
  const { t } = uiarcTheme();
  const style = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      gap: 10,
      p: 14,
      radius: 14,
      borderWidth: 1,
      borderColor: t().borderSubtle,
      bg: t().surface,
    }),
    props.style
  );
  const legendStyle = mergeStyle(
    () => ({
      fg: t().foreground,
      fontSize: 14,
      fontWeight: TypeScale.labelWeight,
      noWrap: false,
    }),
    props.legendStyle
  );
  return <HeadlessFieldset {...props} style={style} legendStyle={legendStyle} />;
}
