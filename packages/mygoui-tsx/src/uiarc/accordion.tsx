import type { StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessAccordion,
  type HeadlessAccordionProps,
} from "../headless/disclosure/index";
import { mergeStyle, tokensOf } from "../headless/utils";
import { TypeScale } from "../theme";
import { UIArcIcon } from "./icons";
import { uiarcMotion } from "./styles";

export interface UIArcAccordionProps extends HeadlessAccordionProps {}

/** UIArc accordion: bordered surface, hover headers, rotating chevrons. */
export function UIArcAccordion(props: UIArcAccordionProps): unknown {
  const { app, t } = tokensOf();
  const reduce = () => app.reduceMotion.get();
  const style = mergeStyle(
    (): StyleSpec => ({
      w: "fill",
      minW: 0,
      gap: 0,
      borderWidth: 1,
      borderColor: t().border,
      radius: 14,
      bg: t().surface,
      overflow: "clip",
    }),
    props.style
  );
  const headerStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      w: "fill",
      minW: 0,
      h: 46,
      minH: 46,
      px: 14,
      py: 0,
      borderWidth: 0,
      bg: "#00000000",
      fg: t().foreground,
      cursor: "pointer",
      hover: { bg: t().surfaceHover },
      animate: uiarcMotion(reduce()),
    }),
    props.headerStyle
  );
  const titleStyle = mergeStyle(
    () => ({
      fg: t().foreground,
      fontSize: 14,
      fontWeight: TypeScale.labelWeight,
      grow: 1,
      minW: 0,
      noWrap: true,
    }),
    props.titleStyle
  );
  const panelStyle = mergeStyle(
    () => ({
      w: "fill",
      minW: 0,
      px: 14,
      pb: 12,
      pt: 2,
      gap: 6,
    }),
    props.panelStyle
  );
  const descriptionStyle = mergeStyle(
    () => ({
      fg: t().textMuted,
      fontSize: TypeScale.xs,
      lineHeight: 1.45,
      noWrap: false,
    }),
    props.descriptionStyle
  );
  const contentStyle = mergeStyle(
    () => ({
      fg: t().textSecondary,
      fontSize: TypeScale.sm,
      lineHeight: 1.5,
      noWrap: false,
    }),
    props.contentStyle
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
    <HeadlessAccordion
      {...props}
      style={style}
      headerStyle={headerStyle}
      titleStyle={titleStyle}
      panelStyle={panelStyle}
      descriptionStyle={descriptionStyle}
      contentStyle={contentStyle}
      renderIndicator={renderIndicator}
    />
  );
}
