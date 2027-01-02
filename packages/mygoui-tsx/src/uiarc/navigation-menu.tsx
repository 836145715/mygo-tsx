import type { StyleSpec } from "@mygo-tsx/core";
import {
  HeadlessNavigationMenu,
  type HeadlessNavigationMenuProps,
} from "../headless/disclosure/index";
import { mergeStyle } from "../shared/style";
import { MotionTokens, TypeScale } from "../theme";
import { ArcChevron } from "./overlay-parts";
import { arcMenuPanelFace, arcMenuRowFace } from "./overlay-styles";
import { uiarcSpring, uiarcTheme } from "./styles";

export interface UIArcNavigationMenuProps extends HeadlessNavigationMenuProps {}

/** Reference NavigationMenu content layers headless PopupMotion over the
 *  uiarc menu panel face: the timed 160ms EaseOut PopupMotion (opacity 0 /
 *  y -5 / scale .98, flip aware) drives Enter, while the panel face's Smooth
 *  spring with 160ms exit curve and opacity 0 / y -3 / scale .985 drives Exit. */
function navMenuPanelMotion(reduce: boolean): StyleSpec {
  const enter = { opacity: 0, y: -5, scale: 0.97 };
  const exit = { opacity: 0, y: -3, scale: 0.985 };
  if (reduce) {
    return { animate: { duration: -1, opacity: true, pose: true }, enter, exit };
  }
  return {
    animate: {
      spring: { ...MotionTokens.spring.smooth },
      opacity: true,
      pose: true,
      flip: true,
      exitDuration: MotionTokens.duration.fast,
      exitEasing: MotionTokens.ease.exit,
    },
    enter,
    exit,
    preset: {
      animate: {
        duration: MotionTokens.duration.fast,
        easing: "easeOut",
        exitDuration: 110,
        exitEasing: "easeIn",
        opacity: true,
        flip: true,
      },
      enter: { opacity: 0, y: -5, scale: 0.98 },
      exit: { opacity: 0, y: -3, scale: 0.99 },
    },
  };
}

/** UIArc navigation menu: compact ghost trigger row with anchored menu panel. */
export function UIArcNavigationMenu(props: UIArcNavigationMenuProps): unknown {
  const { t, reduce } = uiarcTheme();
  const style = mergeStyle(
    (): StyleSpec => ({}),
    props.style
  );
  const listStyle = mergeStyle(
    (): StyleSpec => ({
      gap: 2,
    }),
    props.listStyle
  );
  const triggerStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      justify: "center",
      shrink: 0,
      gap: 8,
      w: "fit",
      minH: 36,
      px: 12,
      py: 0,
      radius: 18,
      borderWidth: 0,
      bg: "#00000000",
      fg: t().textSecondary,
      fontSize: TypeScale.sm,
      fontWeight: TypeScale.labelWeight,
      cursor: "pointer",
      hover: { bg: t().surfaceMuted, fg: t().foreground },
      pressed: { bg: t().surfaceMuted, fg: t().foreground },
      disabled: { opacity: 1, fg: t().textMuted, cursor: "default" },
      animate: reduce()
        ? { duration: -1, colors: true, pose: true, shadow: true }
        : { spring: uiarcSpring("snappy"), colors: true, pose: true, shadow: true },
    }),
    props.triggerStyle
  );
  const triggerOpenStyle = (): StyleSpec => ({
    bg: t().surfaceMuted,
    fg: t().foreground,
  });
  const labelStyle = mergeStyle(
    () => ({
      fontSize: TypeScale.sm,
      fontWeight: TypeScale.labelWeight,
      noWrap: true,
    }),
    props.labelStyle
  );
  const panelStyle = mergeStyle(
    (): StyleSpec => ({ ...arcMenuPanelFace(t()), ...navMenuPanelMotion(reduce()) }),
    props.panelStyle
  );
  const panelTitleStyle = mergeStyle(
    () => ({
      fg: t().textMuted,
      fontSize: 12,
      fontWeight: TypeScale.labelWeight,
      noWrap: true,
    }),
    props.panelTitleStyle
  );
  const linkStyle = mergeStyle(
    (): StyleSpec => arcMenuRowFace(t()),
    props.linkStyle
  );
  const linkLabelStyle = mergeStyle(
    () => ({
      fontSize: TypeScale.sm,
      noWrap: true,
    }),
    props.linkLabelStyle
  );
  const contentStyle = mergeStyle(
    () => ({
      fg: t().textSecondary,
      fontSize: 13,
      lineHeight: 1.5,
      noWrap: false,
    }),
    props.contentStyle
  );
  const renderIndicator = (open: () => boolean) => (
    <ArcChevron open={open} reduce={reduce()} size={15} />
  );
  return (
    <HeadlessNavigationMenu
      {...props}
      style={style}
      listStyle={listStyle}
      triggerStyle={triggerStyle}
      triggerOpenStyle={triggerOpenStyle}
      labelStyle={labelStyle}
      panelStyle={panelStyle}
      panelTitleStyle={panelTitleStyle}
      linkStyle={linkStyle}
      linkLabelStyle={linkLabelStyle}
      contentStyle={contentStyle}
      renderIndicator={renderIndicator}
    />
  );
}
