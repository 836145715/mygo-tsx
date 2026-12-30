import type { StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessSeparator,
  type HeadlessSeparatorProps,
} from "../headless/display/index";
import { mergeStyle } from "../shared/style";
import { uiarcTheme } from "./styles";

export interface UIArcSeparatorProps extends HeadlessSeparatorProps {}

/** UIArc separator: 1px BorderSubtle divider that follows light/dark tokens. */
export function UIArcSeparator(props: UIArcSeparatorProps = {}): unknown {
  const { t } = uiarcTheme();
  const style = mergeStyle(
    (): StyleSpec => ({
      bg: t().borderSubtle,
    }),
    props.style
  );
  return <HeadlessSeparator {...props} style={style} />;
}
