import { Column, Row, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { useOpenControl } from "../headless/hooks";
import { HeadlessPopover, type HeadlessPopoverProps } from "../headless/overlays/index";
import { strOf } from "../shared/reactive";
import { mergeStyle } from "../shared/style";
import { TypeScale } from "../theme";
import { UIArcButton } from "./button";
import { uiarcAnchorFace, uiarcPanelFace, uiarcTheme } from "./styles";

export interface UIArcPopconfirmProps
  extends Omit<HeadlessPopoverProps, "anchor" | "children"> {
  triggerLabel: Reactive<string>;
  title?: Reactive<string>;
  message?: Reactive<string>;
  confirmLabel?: Reactive<string>;
  cancelLabel?: Reactive<string>;
  destructive?: boolean;
  onConfirm?: () => void;
  onCancel?: () => void;
  bodyStyle?: StyleSpec | (() => StyleSpec);
  titleStyle?: StyleSpec | (() => StyleSpec);
  messageStyle?: StyleSpec | (() => StyleSpec);
  actionsStyle?: StyleSpec | (() => StyleSpec);
  cancelStyle?: StyleSpec | (() => StyleSpec);
  confirmStyle?: StyleSpec | (() => StyleSpec);
}

/** UIArc popconfirm: inline confirmation popover with confirm/cancel actions. */
export function UIArcPopconfirm(props: UIArcPopconfirmProps): unknown {
  const { t, reduce } = uiarcTheme();
  const ctrl = useOpenControl({
    open: props.open,
    defaultOpen: props.defaultOpen,
    onChange: props.onOpenChange,
  });
  const anchorStyle = mergeStyle(
    (): StyleSpec => ({
      ...uiarcAnchorFace(t(), reduce()),
      fg: props.destructive ? t().danger : t().foreground,
      borderColor: props.destructive ? t().danger : t().border,
    }),
    props.anchorStyle
  );
  const panelStyle = mergeStyle(
    (): StyleSpec =>
      uiarcPanelFace(t(), reduce(), {
        p: 14,
        gap: 10,
        minW: 230,
        maxW: 300,
        radius: 14,
        shadow: t().shadows.floating,
      }),
    props.style
  );
  const titleStyle = mergeStyle(
    () => ({
      fg: t().foreground,
      fontSize: TypeScale.sm,
      fontWeight: 600,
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
  const cancelLabel = () => {
    const s = strOf(props.cancelLabel || "");
    return s === "" ? "Cancel" : s;
  };
  const confirmLabel = () => {
    const s = strOf(props.confirmLabel || "");
    return s === "" ? "Confirm" : s;
  };
  const cancel = () => {
    if (props.onCancel) props.onCancel();
    ctrl.sync(false);
  };
  const confirm = () => {
    if (props.onConfirm) props.onConfirm();
    ctrl.sync(false);
  };
  const panelLabel = () => {
    if (props.title !== undefined) return strOf(props.title);
    if (props.message !== undefined) return strOf(props.message);
    return strOf(props.triggerLabel);
  };
  return (
    <HeadlessPopover
      {...props}
      anchor={props.triggerLabel}
      label={panelLabel}
      role="dialog"
      open={ctrl.read}
      defaultOpen={undefined}
      onOpenChange={(open: boolean) => ctrl.sync(open)}
      style={panelStyle}
      anchorStyle={anchorStyle}
    >
      <Column style={mergeStyle((): StyleSpec => ({ w: "fill", minW: 0, gap: 6 }), props.bodyStyle)}>
        {props.title !== undefined ? (
          <Text style={titleStyle}>{() => strOf(props.title)}</Text>
        ) : null}
        {props.message !== undefined ? (
          <Text style={messageStyle}>{() => strOf(props.message)}</Text>
        ) : null}
      </Column>
      <Row style={actionsStyle}>
        <UIArcButton
          label={cancelLabel}
          text={cancelLabel}
          variant="secondary"
          size="small"
          style={props.cancelStyle}
          onClick={cancel}
        />
        <UIArcButton
          label={confirmLabel}
          text={confirmLabel}
          variant={props.destructive ? "danger" : "primary"}
          size="small"
          style={props.confirmStyle}
          onClick={confirm}
        />
      </Row>
    </HeadlessPopover>
  );
}
