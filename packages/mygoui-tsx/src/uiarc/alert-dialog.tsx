import { Column } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { useOpenControl } from "../headless/hooks";
import {
  HeadlessAlertDialog,
  type HeadlessAlertDialogProps,
} from "../headless/overlays/index";
import { mergeStyle, strOf, tokensOf } from "../headless/utils";
import { TypeScale, type Tokens } from "../theme";
import { UIArcButton } from "./button";
import { uiarcMotion, uiarcPanelFace } from "./styles";

export interface UIArcAlertDialogProps extends HeadlessAlertDialogProps {
  triggerLabel?: Reactive<string>;
  triggerStyle?: StyleSpec | (() => StyleSpec);
}

function arcActionFace(t: Tokens): StyleSpec {
  return {
    direction: "horizontal",
    align: "center",
    justify: "center",
    w: "fit",
    h: 36,
    minH: 36,
    px: 14,
    radius: 10,
    borderWidth: 1,
    borderColor: t.border,
    bg: t.surface,
    fg: t.foreground,
    fontSize: TypeScale.sm,
    fontWeight: 500,
    cursor: "pointer",
    hover: { bg: t.surfaceMuted, borderColor: t.borderStrong },
    pressed: { bg: t.surfacePressed },
  };
}

/** UIArc alert dialog: explicit confirm/cancel decision over a dim backdrop. */
export function UIArcAlertDialog(props: UIArcAlertDialogProps): unknown {
  const { app, t } = tokensOf();
  const reduce = () => app.reduceMotion.get();
  const ctrl = useOpenControl({
    open: props.open,
    defaultOpen: props.defaultOpen,
    onChange: props.onOpenChange,
  });
  const panelStyle = mergeStyle(
    (): StyleSpec => ({
      ...uiarcPanelFace(t(), reduce()),
      p: 20,
      gap: 12,
      minW: 280,
      maxW: 400,
      radius: 18,
      shadow: t().shadows.floating,
    }),
    props.style
  );
  const titleStyle = mergeStyle(
    () => ({
      fg: t().foreground,
      fontSize: 17,
      fontWeight: 600,
      letterSpacing: -0.2,
      noWrap: false,
    }),
    props.titleStyle
  );
  const messageStyle = mergeStyle(
    () => ({
      fg: t().textSecondary,
      fontSize: TypeScale.sm,
      lineHeight: 1.5,
      noWrap: false,
    }),
    props.messageStyle
  );
  const actionsStyle = mergeStyle(
    (): StyleSpec => ({
      direction: "horizontal",
      align: "center",
      justify: "end",
      gap: 8,
      w: "fill",
    }),
    props.actionsStyle
  );
  const cancelStyle = mergeStyle(
    () => arcActionFace(t()),
    props.cancelStyle
  );
  const confirmStyle = mergeStyle(
    (): StyleSpec => {
      const danger = Boolean(props.destructive);
      const base = arcActionFace(t());
      return {
        ...base,
        bg: danger ? t().danger : t().foreground,
        fg: danger ? "#ffffff" : t().background,
        borderColor: danger ? t().danger : t().foreground,
        hover: {
          bg: danger ? t().danger : t().foreground,
          opacity: 0.88,
        },
        animate: uiarcMotion(reduce()),
      };
    },
    props.confirmStyle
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
  const dialog = (
    <HeadlessAlertDialog
      {...props}
      open={ctrl.read}
      defaultOpen={undefined}
      onOpenChange={(open: boolean) => ctrl.sync(open)}
      style={panelStyle}
      titleStyle={titleStyle}
      messageStyle={messageStyle}
      actionsStyle={actionsStyle}
      cancelStyle={cancelStyle}
      confirmStyle={confirmStyle}
    />
  );
  if (props.triggerLabel === undefined) return dialog;
  return (
    <Column style={{ w: "fill", minW: 0, gap: 8, align: "start" }}>
      <UIArcButton
        label={props.triggerLabel}
        text={() => strOf(props.triggerLabel)}
        variant={props.destructive ? "danger" : "secondary"}
        style={triggerStyle}
        onClick={() => ctrl.sync(true)}
      />
      {dialog}
    </Column>
  );
}
