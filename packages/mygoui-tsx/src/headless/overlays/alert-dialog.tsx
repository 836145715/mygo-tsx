import { ButtonBase, Dialog, Row, Text } from "@mygo-tsx/core";
import type { EventPayload, Reactive, StyleSpec } from "@mygo-tsx/core";
import { useOpenControl } from "../hooks";
import { strOf } from "../../shared/reactive";

export interface HeadlessAlertDialogProps {
  open?: Reactive<boolean>;
  defaultOpen?: boolean;
  title: Reactive<string>;
  message?: Reactive<string>;
  confirmLabel?: Reactive<string>;
  cancelLabel?: Reactive<string>;
  destructive?: boolean;
  onConfirm?: () => void;
  onCancel?: () => void;
  onOpenChange?: (open: boolean) => void;
  style?: StyleSpec | (() => StyleSpec);
  titleStyle?: StyleSpec | (() => StyleSpec);
  messageStyle?: StyleSpec | (() => StyleSpec);
  actionsStyle?: StyleSpec | (() => StyleSpec);
  cancelStyle?: StyleSpec | (() => StyleSpec);
  confirmStyle?: StyleSpec | (() => StyleSpec);
  hidden?: Reactive<boolean>;
  key?: string | number;
}

/**
 * Alert dialog asking for an explicit decision. It carries role=alertdialog
 * through MyGo's native modal layer, so Escape dismisses (choosing no action)
 * and focus stays inside until confirm/cancel.
 */
export function HeadlessAlertDialog(props: HeadlessAlertDialogProps): unknown {
  const ctrl = useOpenControl({
    open: props.open,
    defaultOpen: props.defaultOpen,
    onChange: props.onOpenChange,
  });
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
  return (
    <Dialog
      open={ctrl.read}
      role="alertdialog"
      label={() => strOf(props.title)}
      style={props.style}
      hidden={props.hidden}
      key={props.key}
      onChange={(e: EventPayload) => ctrl.sync(Boolean(e.value))}
    >
      <Text style={props.titleStyle}>{() => strOf(props.title)}</Text>
      {props.message !== undefined ? (
        <Text style={props.messageStyle}>{() => strOf(props.message)}</Text>
      ) : null}
      <Row style={props.actionsStyle}>
        <ButtonBase
          label={cancelLabel}
          role="button"
          style={props.cancelStyle}
          onClick={cancel}
        >
          <Text>{cancelLabel}</Text>
        </ButtonBase>
        <ButtonBase
          label={confirmLabel}
          role="button"
          style={props.confirmStyle}
          onClick={confirm}
        >
          <Text>{confirmLabel}</Text>
        </ButtonBase>
      </Row>
    </Dialog>
  );
}
