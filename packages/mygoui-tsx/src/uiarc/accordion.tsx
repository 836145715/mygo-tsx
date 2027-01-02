import type { StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessAccordion,
  type HeadlessAccordionProps,
} from "../headless/disclosure/index";
import { mergeStyle } from "../shared/style";
import { MotionTokens, TypeScale } from "../theme";
import { ArcChevron } from "./overlay-parts";
import { uiarcTheme } from "./styles";

export interface UIArcAccordionProps extends HeadlessAccordionProps {}

/** UIArc accordion: frameless hairline-separated disclosures with spring height collapse. */
export function UIArcAccordion(props: UIArcAccordionProps): unknown {
  const { t, reduce } = uiarcTheme();
  const inputMotionSpec = (): StyleSpec["animate"] =>
    reduce()
      ? { duration: -1, colors: true }
      : { duration: MotionTokens.duration.fast, easing: MotionTokens.ease.standard, colors: true };
  const panelMotion = (): StyleSpec =>
    reduce()
      ? {
          shrink: 0,
          pt: 0,
          pr: 24,
          pb: 18,
          pl: 0,
          gap: 8,
          fg: t().textSecondary,
          animate: { duration: -1, opacity: true },
          enter: { collapse: true, opacity: 0 },
          exit: { collapse: true, opacity: 0 },
        }
      : {
          shrink: 0,
          pt: 0,
          pr: 24,
          pb: 18,
          pl: 0,
          gap: 8,
          fg: t().textSecondary,
          animate: { spring: "smooth" },
          enter: { collapse: true },
          exit: { collapse: true },
          // Headless disclosure preset runs first: its timed fade/collapse
          // drives Enter while the spring panel face above drives Exit.
          preset: {
            animate: {
              duration: 200,
              easing: "easeOut",
              exitDuration: 160,
              exitEasing: "easeIn",
              opacity: true,
            },
            enter: { collapse: true, opacity: 0 },
            exit: { collapse: true },
          },
        };
  const style = mergeStyle(
    (): StyleSpec => ({
      gap: 0,
      borderTopWidth: 1,
      borderRightWidth: 0,
      borderBottomWidth: 0,
      borderLeftWidth: 0,
      borderColor: t().border,
      shrink: 0,
    }),
    props.style
  );
  const itemStyle = mergeStyle(
    (): StyleSpec => ({
      gap: 0,
      borderTopWidth: 0,
      borderRightWidth: 0,
      borderBottomWidth: 1,
      borderLeftWidth: 0,
      borderColor: t().border,
      shrink: 0,
    }),
    props.itemStyle
  );
  const headerStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      justify: "spaceBetween",
      shrink: 0,
      gap: 20,
      minH: 50,
      py: 8,
      px: 0,
      borderWidth: 0,
      bg: "#00000000",
      fg: t().foreground,
      fontSize: TypeScale.sm,
      fontWeight: TypeScale.labelWeight,
      cursor: "pointer",
      hover: { fg: t().textSecondary },
      disabled: { opacity: 0.45, cursor: "default" },
      animate: inputMotionSpec(),
    }),
    props.headerStyle
  );
  const titleStyle = mergeStyle(
    () => ({
      fontSize: TypeScale.sm,
      fontWeight: TypeScale.labelWeight,
      noWrap: true,
    }),
    props.titleStyle
  );
  const panelStyle = mergeStyle(panelMotion, props.panelStyle);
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
    ((open: () => boolean) => <ArcChevron open={open} reduce={reduce()} size={15} />);
  return (
    <HeadlessAccordion
      {...props}
      style={style}
      itemStyle={itemStyle}
      headerStyle={headerStyle}
      titleStyle={titleStyle}
      panelStyle={panelStyle}
      descriptionStyle={descriptionStyle}
      contentStyle={contentStyle}
      renderIndicator={renderIndicator}
    />
  );
}
