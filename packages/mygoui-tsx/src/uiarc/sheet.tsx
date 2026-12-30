import { Column } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { useOpenControl } from "../headless/hooks";
import {
  HeadlessBottomSheet,
  type BottomSheetSide,
  type HeadlessBottomSheetProps,
} from "../headless/panels/index";
import { strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { TypeScale, alpha } from "../theme";
import { UIArcButton } from "./button";
import { uiarcMotion, uiarcPanelFace, uiarcTheme, uiarcTriggerStyle } from "./styles";

export interface UIArcSheetProps extends HeadlessBottomSheetProps {
  triggerLabel?: Reactive<string>;
  triggerStyle?: StyleSpec | (() => StyleSpec);
}

/** UIArc sheet: edge-anchored modal surface with dim backdrop and close action. */
export function UIArcSheet(props: UIArcSheetProps = {}): unknown {
  const { t, reduce } = uiarcTheme();
  const ctrl = useOpenControl({
    open: props.open,
    defaultOpen: props.defaultOpen,
    onChange: props.onOpenChange,
  });
  const side: BottomSheetSide = props.side || "bottom";
  const panelStyle = mergeStyle(
    (): StyleSpec =>
      uiarcPanelFace(t(), reduce(), {
        p: 20,
        gap: 12,
        w: side === "bottom" ? "fill" : 360,
        maxW: side === "bottom" ? 560 : "fill",
        h: side === "bottom" ? "fit" : "fill",
        minH: 0,
        maxH: "fill",
        radius: side === "bottom" ? 20 : 0,
        shadow: t().shadows.floating,
        borderWidth: 1,
        borderColor: t().border,
      }),
    props.style
  );
  const backdropStyle = mergeStyle(
    (): StyleSpec => ({
      align: side === "bottom" ? "stretch" : "center",
      justify: side === "bottom" ? "end" : "center",
      p: side === "bottom" ? 0 : 16,
      bg: alpha("#000000", t().dark ? 0.5 : 0.32),
    }),
    props.backdropStyle
  );
  const titleStyle = mergeStyle(
    () => ({
      fg: t().foreground,
      fontSize: 17,
      fontWeight: 600,
      grow: 1,
      noWrap: false,
    }),
    props.titleStyle
  );
  const descriptionStyle = mergeStyle(
    () => ({
      fg: t().textSecondary,
      fontSize: TypeScale.sm,
      lineHeight: 1.5,
      noWrap: false,
    }),
    props.descriptionStyle
  );
  const closeStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      justify: "center",
      w: "fit",
      h: 30,
      minH: 30,
      px: 10,
      radius: 8,
      borderWidth: 0,
      bg: "#00000000",
      fg: t().textSecondary,
      fontSize: 12,
      fontWeight: 500,
      cursor: "pointer",
      hover: { bg: t().surfaceHover, fg: t().foreground },
      animate: uiarcMotion(reduce()),
    }),
    props.closeStyle
  );
  const triggerStyle = mergeStyle(() => uiarcTriggerStyle(), props.triggerStyle);
  const sheet = (
    <HeadlessBottomSheet
      {...props}
      open={ctrl.read}
      defaultOpen={undefined}
      onOpenChange={(open: boolean) => ctrl.sync(open)}
      side={side}
      style={panelStyle}
      backdropStyle={backdropStyle}
      titleStyle={titleStyle}
      descriptionStyle={descriptionStyle}
      closeStyle={closeStyle}
      showClose={props.showClose === undefined ? true : props.showClose}
    />
  );
  if (props.triggerLabel === undefined) return sheet;
  return (
    <Column style={{ w: "fill", minW: 0, gap: 8, align: "start" }}>
      <UIArcButton
        label={props.triggerLabel}
        text={() => strOf(props.triggerLabel)}
        variant="secondary"
        style={triggerStyle}
        onClick={() => ctrl.sync(true)}
      />
      {sheet}
    </Column>
  );
}
