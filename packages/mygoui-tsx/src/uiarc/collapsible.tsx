import type { StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessCollapsible,
  type HeadlessCollapsibleProps,
} from "../headless/disclosure/index";
import { mergeStyle } from "../shared/style";
import { MotionTokens, TypeScale } from "../theme";
import { ArcChevron } from "./overlay-parts";
import { uiarcTheme } from "./styles";

export interface UIArcCollapsibleProps extends HeadlessCollapsibleProps {}

/** UIArc collapsible: header trigger with rotating chevron and spring-collapsed panel. */
export function UIArcCollapsible(props: UIArcCollapsibleProps): unknown {
  const { t, reduce } = uiarcTheme();
  const inputMotionSpec = (): StyleSpec["animate"] =>
    reduce()
      ? { duration: -1, colors: true }
      : { duration: MotionTokens.duration.fast, easing: MotionTokens.ease.standard, colors: true };
  const panelMotion = (): StyleSpec =>
    reduce()
      ? {
          shrink: 0,
          pt: 4,
          pr: 8,
          pb: 12,
          pl: 8,
          gap: 8,
          fg: t().textSecondary,
          animate: { duration: -1, opacity: true },
          enter: { collapse: true, opacity: 0 },
          exit: { collapse: true, opacity: 0 },
        }
      : {
          shrink: 0,
          pt: 4,
          pr: 8,
          pb: 12,
          pl: 8,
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
    (): StyleSpec => ({ shrink: 0 }),
    props.style
  );
  const triggerStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      justify: "spaceBetween",
      shrink: 0,
      gap: 12,
      minH: 36,
      pt: 6,
      pb: 6,
      pl: 8,
      pr: 8,
      radius: 10,
      borderWidth: 0,
      bg: "#00000000",
      fg: t().foreground,
      fontSize: TypeScale.sm,
      fontWeight: TypeScale.labelWeight,
      cursor: "pointer",
      hover: { bg: t().surfaceMuted },
      disabled: { opacity: 0.45, cursor: "default" },
      animate: inputMotionSpec(),
    }),
    props.triggerStyle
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
  const renderIndicator =
    props.renderIndicator ||
    ((open: () => boolean) => <ArcChevron open={open} reduce={reduce()} size={15} />);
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
