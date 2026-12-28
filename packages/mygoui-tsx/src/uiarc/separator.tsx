import type { StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessSeparator,
  type HeadlessSeparatorProps,
} from "../headless/display/index";
import { mergeStyle, tokensOf } from "../headless/utils";
import { uiarcMotion } from "./styles";

export interface UIArcSeparatorProps extends HeadlessSeparatorProps {}

/** UIArc separator: hairline rule that follows light/dark theme tokens. */
export function UIArcSeparator(props: UIArcSeparatorProps = {}): unknown {
  const { app, t } = tokensOf();
  const reduce = () => app.reduceMotion.get();
  const style = mergeStyle(
    (): StyleSpec => ({
      bg: t().border,
      animate: uiarcMotion(reduce()),
    }),
    props.style
  );
  return <HeadlessSeparator {...props} style={style} />;
}
