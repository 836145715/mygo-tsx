import { Column } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { useOpenControl } from "../headless/hooks";
import { HeadlessDrawer, type HeadlessDrawerProps } from "../headless/overlays/index";
import { mergeStyle, strOf, tokensOf } from "../headless/utils";
import { TypeScale, alpha } from "../theme";
import { UIArcButton } from "./button";
import { uiarcMotion, uiarcPanelFace } from "./styles";

export interface UIArcDrawerProps extends HeadlessDrawerProps {
  triggerLabel?: Reactive<string>;
  triggerStyle?: StyleSpec | (() => StyleSpec);
}

/** UIArc drawer: edge-anchored modal panel sliding over a dim backdrop. */
export function UIArcDrawer(props: UIArcDrawerProps = {}): unknown {
  const { app, t } = tokensOf();
  const reduce = () => app.reduceMotion.get();
  const ctrl = useOpenControl({
    open: props.open,
    defaultOpen: props.defaultOpen,
    onChange: props.onOpenChange,
  });
  const side = props.side || "right";
  const panelStyle = mergeStyle(
    (): StyleSpec => ({
      ...uiarcPanelFace(t(), reduce()),
      p: 18,
      gap: 12,
      radius: side === "bottom" ? 18 : 0,
      borderWidth: 1,
      borderColor: t().border,
      shadow: t().shadows.floating,
    }),
    props.style
  );
  const backdropStyle = mergeStyle(
    (): StyleSpec => ({
      align: side === "bottom" ? "stretch" : "end",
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
      h: 28,
      minH: 28,
      px: 9,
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
  const triggerStyle = mergeStyle(
    (): StyleSpec => ({
      w: "fit",
      h: 38,
      minH: 38,
      px: 14,
      radius: 10,
      fontSize: TypeScale.sm,
    }),
    props.triggerStyle
  );
  const drawer = (
    <HeadlessDrawer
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
  if (props.triggerLabel === undefined) return drawer;
  return (
    <Column style={{ w: "fill", minW: 0, gap: 8, align: "start" }}>
      <UIArcButton
        label={props.triggerLabel}
        text={() => strOf(props.triggerLabel)}
        variant="secondary"
        style={triggerStyle}
        onClick={() => ctrl.sync(true)}
      />
      {drawer}
    </Column>
  );
}
