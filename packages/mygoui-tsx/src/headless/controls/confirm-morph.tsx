import { ButtonBase, Row, Show, Text } from "@mygo-tsx/core";
import type { Reactive, StyleSpec } from "@mygo-tsx/core";
import { useValueControl } from "../hooks";
import { readReactive, strOf } from "../../shared/reactive";

export interface HeadlessConfirmMorphState {
  armed: () => boolean;
  label: () => string;
  confirmLabel: () => string;
  cancelLabel: () => string;
  arm: () => void;
  cancel: () => void;
  confirm: () => void;
}

export interface HeadlessConfirmMorphProps {
  label?: Reactive<string>;
  confirmLabel?: Reactive<string>;
  cancelLabel?: Reactive<string>;
  armed?: Reactive<boolean>;
  defaultArmed?: boolean;
  disabled?: Reactive<boolean>;
  hidden?: Reactive<boolean>;
  key?: string | number;
  style?: StyleSpec | (() => StyleSpec);
  actionStyle?: StyleSpec | (() => StyleSpec);
  onArm?: () => void;
  onCancel?: () => void;
  onConfirm?: () => void;
  onArmedChange?: (armed: boolean) => void;
  render?: (state: HeadlessConfirmMorphState) => unknown;
}

/**
 * Two-step confirmation action: first activation arms the control, revealing
 * explicit confirm/cancel actions; confirming fires `onConfirm` and disarms.
 * Cancel restores the idle action without invoking `onConfirm`.
 */
export function HeadlessConfirmMorph(props: HeadlessConfirmMorphProps = {}): unknown {
  const ctrl = useValueControl<boolean>({
    value: props.armed,
    defaultValue: Boolean(props.defaultArmed),
    onChange: props.onArmedChange,
  });
  const armed = () => ctrl.read();
  const disabled = () => Boolean(readReactive(props.disabled, false));
  const label = () => strOf(props.label || "Delete");
  const confirmLabel = () => strOf(props.confirmLabel || "Confirm");
  const cancelLabel = () => strOf(props.cancelLabel || "Cancel");
  const arm = () => {
    if (disabled()) return;
    ctrl.sync(true);
    if (props.onArm) props.onArm();
  };
  const cancel = () => {
    ctrl.sync(false);
    if (props.onCancel) props.onCancel();
  };
  const confirm = () => {
    if (disabled()) return;
    ctrl.sync(false);
    if (props.onConfirm) props.onConfirm();
  };
  const state: HeadlessConfirmMorphState = {
    armed,
    label,
    confirmLabel,
    cancelLabel,
    arm,
    cancel,
    confirm,
  };
  if (props.render) return props.render(state);
  return (
    <Row style={props.style} hidden={props.hidden} key={props.key}>
      <Show when={armed}>
        <Row style={{ direction: "horizontal", align: "center", gap: 6 }}>
          <ButtonBase label={confirmLabel} disabled={props.disabled} style={props.actionStyle} onClick={confirm}>
            <Text style={{ noWrap: true }}>{confirmLabel}</Text>
          </ButtonBase>
          <ButtonBase label={cancelLabel} disabled={props.disabled} style={props.actionStyle} onClick={cancel}>
            <Text style={{ noWrap: true }}>{cancelLabel}</Text>
          </ButtonBase>
        </Row>
      </Show>
      <Show when={() => !armed()}>
        <ButtonBase label={label} disabled={props.disabled} style={props.actionStyle} onClick={arm}>
          <Text style={{ noWrap: true }}>{label}</Text>
        </ButtonBase>
      </Show>
    </Row>
  );
}
