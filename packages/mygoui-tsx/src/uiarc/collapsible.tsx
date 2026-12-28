import type { StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessCollapsible,
  type HeadlessCollapsibleProps,
} from "../headless/disclosure/index";
import { mergeStyle, tokensOf } from "../headless/utils";
import { TypeScale } from "../theme";
import { UIArcIcon } from "./icons";
import { uiarcMotion } from "./styles";

export interface UIArcCollapsibleProps extends HeadlessCollapsibleProps {}

/** UIArc collapsible: header trigger with rotating chevron and inset panel. */
export function UIArcCollapsible(props: UIArcCollapsibleProps): unknown {
  const { app, t } = tokensOf();
  const reduce = () => app.reduceMotion.get();
  const style = mergeStyle(
    (): StyleSpec => ({ w: "fill", minW: 0, gap: 0 }),
    props.style
  );
  const triggerStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      w: "fill",
      minW: 0,
      h: 38,
      minH: 38,
      px: 10,
      py: 0,
      radius: 10,
      borderWidth: 0,
      bg: "#00000000",
      fg: t().foreground,
      cursor: "pointer",
      hover: { bg: t().surfaceHover },
      animate: uiarcMotion(reduce()),
    }),
    props.triggerStyle
  );
  const titleStyle = mergeStyle(
    () => ({
      fg: t().foreground,
      fontSize: TypeScale.sm,
      fontWeight: TypeScale.labelWeight,
      grow: 1,
      noWrap: true,
    }),
    props.titleStyle
  );
  const panelStyle = mergeStyle(
    () => ({
      w: "fill",
      minW: 0,
      pl: 10,
      pr: 10,
      pt: 4,
      pb: 8,
      gap: 8,
    }),
    props.panelStyle
  );
  const renderIndicator =
    props.renderIndicator ||
    ((open: () => boolean) => (
      <UIArcIcon
        name="ChevronRight"
        size={15}
        tone="muted"
        style={() => ({
          rotate: open() ? 90 : 0,
          animate: { duration: reduce() ? 0 : 140, easing: "easeOut", pose: true },
        })}
      />
    ));
  return (
    <HeadlessCollapsible
      {...props}
      style={style}
      triggerStyle={triggerStyle}
      titleStyle={titleStyle}
      panelStyle={panelStyle}
      renderIndicator={renderIndicator}
    />
  );
}
