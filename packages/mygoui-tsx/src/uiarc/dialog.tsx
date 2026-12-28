import { Column } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { useOpenControl } from "../headless/hooks";
import { HeadlessDialog, type HeadlessDialogProps } from "../headless/overlays/index";
import { mergeStyle, strOf, tokensOf } from "../headless/utils";
import { TypeScale } from "../theme";
import { UIArcButton } from "./button";
import { uiarcPanelFace, uiarcMotion } from "./styles";

export interface UIArcDialogProps extends HeadlessDialogProps {
  triggerLabel?: Reactive<string>;
  triggerStyle?: StyleSpec | (() => StyleSpec);
}

/** UIArc dialog: modal surface with dim backdrop, title/description and actions. */
export function UIArcDialog(props: UIArcDialogProps = {}): unknown {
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
      maxW: 420,
      radius: 18,
      shadow: t().shadows.floating,
    }),
    props.style
  );
  const titleStyle = mergeStyle(
    () => ({
      fg: t().foreground,
      fontSize: TypeScale.lg,
      fontWeight: 600,
      letterSpacing: -0.2,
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
      h: 34,
      minH: 34,
      px: 12,
      radius: 9,
      borderWidth: 1,
      borderColor: t().border,
      bg: t().surface,
      fg: t().foreground,
      fontSize: 13,
      fontWeight: 500,
      cursor: "pointer",
      hover: { bg: t().surfaceMuted },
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
  const trigger =
    props.triggerLabel !== undefined ? (
      <UIArcButton
        label={props.triggerLabel}
        text={() => strOf(props.triggerLabel)}
        variant="secondary"
        style={triggerStyle}
        onClick={() => ctrl.sync(true)}
      />
    ) : null;
  const dialog = (
    <HeadlessDialog
      {...props}
      open={ctrl.read}
      defaultOpen={undefined}
      onOpenChange={(open: boolean) => ctrl.sync(open)}
      style={panelStyle}
      titleStyle={titleStyle}
      descriptionStyle={descriptionStyle}
      closeStyle={closeStyle}
      showClose={props.showClose === undefined ? true : props.showClose}
    />
  );
  if (props.triggerLabel === undefined) return dialog;
  return (
    <Column style={{ w: "fill", minW: 0, gap: 8, align: "start" }}>
      {trigger}
      {dialog}
    </Column>
  );
}
