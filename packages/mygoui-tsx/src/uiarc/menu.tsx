import type { StyleSpec } from "@mygo-tsx/core";
import { HeadlessMenu, type HeadlessMenuProps } from "../headless/overlays/index";
import { mergeStyle, tokensOf } from "../headless/utils";
import { TypeScale } from "../theme";
import { uiarcMotion } from "./styles";

export interface UIArcMenuProps extends HeadlessMenuProps {}

/** UIArc menu: styled trigger button over MyGo's native popup menu layer. */
export function UIArcMenu(props: UIArcMenuProps): unknown {
  const { app, t } = tokensOf();
  const reduce = () => app.reduceMotion.get();
  const triggerStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      justify: "center",
      w: "fit",
      h: 36,
      minH: 36,
      px: 12,
      gap: 6,
      radius: 10,
      borderWidth: 1,
      borderColor: t().border,
      bg: t().surface,
      fg: t().foreground,
      fontSize: TypeScale.sm,
      fontWeight: 500,
      cursor: "pointer",
      hover: { bg: t().surfaceMuted, borderColor: t().borderStrong },
      pressed: { bg: t().surfacePressed },
      animate: uiarcMotion(reduce()),
    }),
    props.style
  );
  return <HeadlessMenu {...props} style={triggerStyle} />;
}
